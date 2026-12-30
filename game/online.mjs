// Connexion à un salon et prédiction locale.
//
// Le serveur calcule la course, mais attendre sa réponse retarderait la
// direction du temps d’aller-retour. Chaque navigateur avance donc toutes les
// voitures avec la même physique, puis se recale en douceur sur le serveur.
import {
  clamp,
  drive,
  extend,
  half,
  settle,
  shift,
  supply,
  TICK,
} from "./race.mjs";
import { decode } from "./net.mjs";

const MAX_LEAD = 30; // au plus une demi-seconde d’anticipation
const RETRY = [300, 700, 1500, 2500, 3500, 4000, 4000];

export class Link {
  constructor(url, hello, on) {
    Object.assign(this, { url, hello, on });
    this.n = 0;
    this.history = [];
    this.tries = 0;
    this.open();
  }

  open() {
    const ws = (this.ws = new WebSocket(this.url));
    const timeout = setTimeout(() => ws.close(), 12000);
    ws.onopen = () =>
      ws.send(JSON.stringify(this.key ? { resume: this.key } : this.hello));
    ws.onmessage = (event) => {
      if (ws !== this.ws) return;
      const m = JSON.parse(event.data);
      if (m.k === "hi") {
        clearTimeout(timeout);
        this.id = m.id;
        this.key = m.key;
        this.tries = 0;
        this.on.status("ok");
      } else if (m.k === "error") {
        this.close();
        this.on.error(m.error);
      } else if (m.k === "lobby") this.on.lobby(m);
      else if (m.k === "race") this.begin(m.race);
      else if (m.k === "s") this.receive(m);
    };
    ws.onclose = () => {
      clearTimeout(timeout);
      if (ws !== this.ws) return;
      if (!this.key)
        return this.fail("Serveur indisponible. Réessaie dans un instant.");
      if (this.tries >= RETRY.length)
        return this.fail("Connexion perdue. Rejoins un salon pour rejouer.");
      this.on.status("lost");
      this.retry = setTimeout(() => this.open(), RETRY[this.tries++]);
    };
  }
  fail(text) {
    this.close();
    this.on.error(text);
  }
  send(data) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(data));
  }
  close() {
    clearTimeout(this.retry);
    const ws = this.ws;
    this.ws = null;
    if (ws?.readyState === 1) ws.send('{"quit":true}');
    ws?.close();
  }

  begin(race) {
    const same = this.state?.seed === race.seed;
    this.base = {
      ...race,
      items: same ? this.state.items : supply(race),
    };
    this.state = { ...this.base, reach: undefined };
    this.shown = new Map();
    this.history = [];
    this.lead = 0;
    extend(this.state);
    this.on.race(this.state);
  }

  receive(m) {
    if (!this.base) return;
    const next = decode(this.base, m),
      old = this.state;
    next.gone = old.gone;
    next.reach = old.reach;
    // Plusieurs instantanés peuvent arriver entre deux images affichées.
    next.events = [
      ...old.events.filter((e) => e.t > next.t - 1.2),
      ...next.events,
    ];
    for (const e of next.events) if (e.kind === "crash") next.gone[e.i] = 1;
    extend(next);
    // Commandes que le serveur n’avait pas encore appliquées.
    const me = next.cars.find((c) => c.id === this.id);
    if (me && !me.done && !me.auto) {
      this.history = this.history.filter((h) => h.n > me.ack + me.age);
      if (this.history.length > MAX_LEAD)
        this.history = this.history.slice(-MAX_LEAD);
      this.lead = this.history.length;
    }
    for (let i = 0; i < (this.lead || 0); i++)
      this.advance(next, this.history[i]?.input);
    // L’écart avec ce qui était affiché est résorbé progressivement.
    for (const c of next.cars) {
      const seen = this.shown.get(c.id);
      if (!seen) continue;
      // Comparés dans le même repère, même si la voie a changé entre-temps.
      const apart = seen.road && c.road && seen.road !== c.road,
        x = seen.x + shift(seen.road) - c.x - shift(c.road);
      const gap = {
        x: apart ? 0 : x,
        z: seen.z - c.z,
        yaw: seen.yaw - c.yaw,
      };
      this.shown.set(c.id, {
        ...seen,
        gap: Math.abs(gap.z) > 14 ? { x: 0, z: 0, yaw: 0 } : gap,
      });
    }
    this.state = next;
    if (next.end) this.on.end(next);
  }

  advance(s, input) {
    s.t += TICK;
    if (s.t < 0) return;
    for (const c of s.cars) {
      if (c.done && s.survival) continue;
      drive(
        c,
        c.id === this.id && input
          ? input
          : { dir: c.steer, brake: c.brake, nitro: c.nitro },
        s,
        TICK,
      );
    }
    for (const o of s.shots)
      if (!o.p) {
        o.z += 99 * TICK;
        settle(o, s.track);
      }
  }

  // Un pas local : mémorise la commande, l’envoie, avance la simulation.
  tick(input) {
    this.n++;
    this.history.push({ n: this.n, input });
    if (this.history.length > 90) this.history.shift();
    const key = [input.dir, input.brake, input.nitro].join();
    if (key !== this.last || input.fire >= 0 || this.n % 4 === 0) {
      this.send({ n: this.n, ...input });
      this.last = key;
    }
    if (this.state && !this.state.end) this.advance(this.state, input);
  }

  // État affiché : simulation locale plus l’écart restant à résorber.
  view(dt) {
    const s = this.state;
    if (!s) return null;
    const keep = Math.exp(-dt * 9);
    return {
      ...s,
      cars: s.cars.map((c) => {
        const gap = this.shown.get(c.id)?.gap ?? { x: 0, z: 0, yaw: 0 };
        for (const k in gap) gap[k] *= keep;
        const edge = half(s.track, c.z, c.road) - 1;
        const car = {
          ...c,
          x: clamp(c.x + gap.x, -edge, edge),
          z: c.z + gap.z,
          yaw: c.yaw + gap.yaw,
        };
        this.shown.set(c.id, {
          x: car.x,
          z: car.z,
          yaw: car.yaw,
          road: c.road,
          gap,
        });
        return car;
      }),
    };
  }
}
