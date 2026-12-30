// Salon de jeu : membres, reconnexion et simulation côté serveur.
import { clamp, pilot, start, step, tracks, TICK } from "./race.mjs";
import { encode, full } from "./net.mjs";

const GRACE = 20000; // délai pour revenir après une coupure
const MAX_RATE = 80; // messages acceptés par seconde et par joueur

export class Room {
  members = new Map(); // idPilote -> { client, player, key, timer }
  links = new Map(); // idConnexion -> idPilote
  keys = {};
  race = null;
  constructor(onEmpty = () => {}, grace = GRACE) {
    this.onEmpty = onEmpty;
    this.grace = grace;
  }

  post(client, data) {
    try {
      client?.send(typeof data === "string" ? data : JSON.stringify(data));
    } catch {}
  }
  send(data, droppable = false) {
    const str = JSON.stringify(data);
    for (const { client } of this.members.values()) {
      // Réseau saturé : on saute un instantané plutôt que d’empiler du retard.
      if (droppable && client?.bufferedAmount > 32768) continue;
      this.post(client, str);
    }
  }
  host() {
    for (const [id, m] of this.members) if (m.client) return id;
    return null;
  }
  lobby(only) {
    const data = {
      k: "lobby",
      host: this.host(),
      track: this.track,
      survival: this.survival,
      racing: !!this.race,
      players: [...this.members.values()].map(({ player, client }) => ({
        id: player.id,
        name: player.name,
        color: player.color,
        kind: player.kind,
        away: !client,
      })),
    };
    if (only) this.post(only, data);
    else this.send(data);
  }

  message(client, str) {
    if (typeof str !== "string" || str.length > 512) return;
    const second = Math.floor(Date.now() / 1000);
    if (client.rushSecond !== second) {
      client.rushSecond = second;
      client.rushCount = 0;
    }
    if (++client.rushCount > MAX_RATE) return;
    let m;
    try {
      m = JSON.parse(str);
    } catch {
      return;
    }
    if (!m || typeof m !== "object") return;
    const id = this.links.get(client.id);
    if (!id)
      return m.resume ? this.resume(client, m.resume) : this.join(client, m);
    if (m.quit) return this.leave(id);
    if (this.race) return this.input(id, m);
    if (id !== this.host()) return;
    if (m.set && typeof m.set === "object") {
      if (tracks[m.set.track]) this.track = m.set.track;
      if (typeof m.set.survival === "boolean") this.survival = m.set.survival;
      this.lobby();
    } else if (m.start && this.members.size > 1) this.launch();
  }

  join(client, m) {
    const error =
      this.members.size >= 8
        ? "Salon complet"
        : this.race
          ? "Course en cours"
          : m.create && this.members.size
            ? "Code déjà utilisé"
            : !m.create && !this.members.size
              ? "Salon introuvable"
              : null;
    if (error) return this.post(client, { k: "error", error });
    if (!this.members.size) {
      this.track = tracks[m.track] ? m.track : 0;
      this.survival = !!m.survival;
    }
    let color =
      Number.isInteger(m.color) && m.color >= 0 && m.color < 8 ? m.color : 0;
    while ([...this.members.values()].some((p) => p.player.color === color))
      color = (color + 1) % 8;
    const id = client.id,
      key = crypto.randomUUID(),
      name =
        String(m.name || "Pilote")
          .trim()
          .slice(0, 14) || "Pilote";
    this.members.set(id, {
      client,
      key,
      player: pilot(id, name, color, false, m),
    });
    this.links.set(client.id, id);
    this.post(client, { k: "hi", id, key });
    this.lobby();
  }

  // Un joueur coupé par le réseau retrouve sa voiture avec sa clé.
  resume(client, key) {
    const found = [...this.members].find(([, m]) => m.key === key);
    if (!found)
      return this.post(client, { k: "error", error: "Salon introuvable" });
    const [id, member] = found;
    clearTimeout(member.timer);
    for (const [link, owner] of this.links)
      if (owner === id) this.links.delete(link);
    member.client = client;
    this.links.set(client.id, id);
    this.post(client, { k: "hi", id, key });
    const car = this.race?.cars.find((c) => c.id === id);
    if (car) car.auto = false;
    this.lobby();
    if (this.race) this.post(client, full(this.race));
  }

  launch() {
    this.keys = {};
    this.race = start(
      [...this.members.values()].map((x) => x.player),
      this.track,
      this.survival,
    );
    for (const c of this.race.cars) c.auto = !this.members.get(c.id).client;
    this.send(full(this.race));
    let count = 0,
      last = Date.now(),
      acc = 0,
      sent = 0;
    this.timer = setInterval(() => {
      const now = Date.now();
      acc += Math.min(0.25, (now - last) / 1000);
      last = now;
      while (acc >= TICK) {
        for (const c of this.race.cars) {
          const key = this.keys[c.id];
          if (!key) continue;
          c.age = key.n === c.ack ? c.age + 1 : 1;
          c.ack = key.n;
        }
        step(this.race, this.keys, TICK);
        acc -= TICK;
      }
      if (++count % 2 === 0 || this.race.end) {
        const end = this.race.end;
        this.send(encode(this.race, sent), !end);
        sent = this.race.n;
        if (end) {
          this.stop();
          this.lobby();
        }
      }
    }, 25);
  }

  input(id, m) {
    const old = this.keys[id];
    this.keys[id] = {
      n: Number.isInteger(m.n) ? m.n : 0,
      dir: Number.isFinite(m.dir) ? clamp(m.dir, -1, 1) : 0,
      fire: [0, 1, 2].includes(m.fire) ? m.fire : (old?.fire ?? -1),
      nitro: !!m.nitro,
      brake: !!m.brake,
    };
  }

  stop() {
    clearInterval(this.timer);
    this.race = null;
  }

  // Coupure réseau : la voiture passe en pilotage automatique en attendant.
  drop(link) {
    const id = this.links.get(link),
      member = this.members.get(id);
    this.links.delete(link);
    if (!member) {
      if (!this.members.size) this.onEmpty();
      return;
    }
    member.client = null;
    delete this.keys[id];
    const car = this.race?.cars.find((c) => c.id === id);
    if (car) car.auto = true;
    member.timer = setTimeout(() => this.leave(id), this.grace);
    member.timer.unref?.();
    this.lobby();
  }

  leave(id) {
    const member = this.members.get(id);
    if (!member) return;
    clearTimeout(member.timer);
    this.members.delete(id);
    for (const [link, owner] of this.links)
      if (owner === id) this.links.delete(link);
    delete this.keys[id];
    if (!this.members.size) {
      this.stop();
      return this.onEmpty();
    }
    if (this.race) {
      this.race.cars = this.race.cars.filter((c) => c.id !== id);
      if (this.members.size === 1) {
        this.race.end = true;
        this.send(encode(this.race));
        this.stop();
      }
    }
    this.lobby();
  }
}
