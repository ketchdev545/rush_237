// Chef d’orchestre côté navigateur : commandes, simulation, rendu, son, records.
import {
  finish,
  forkAhead,
  garage,
  medal,
  node,
  pilot,
  ranking,
  start,
  step,
  TICK,
} from "./race.mjs";
import { draw } from "./draw.mjs";
import { Sound } from "./audio.mjs";
import { Link } from "./online.mjs";

const BOTS = ["Ayo", "Nora", "Kimi", "Néo", "Jazz"];
const HOLDS = ["left", "right", "brake", "nitro"];

export const store = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem("rush:" + key);
      return v === null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem("rush:" + key, JSON.stringify(value));
    } catch {}
  },
};

export class Client {
  state = null;
  link = null;
  id = "self";
  color = 0;
  kind = 0; // voiture choisie
  aid = 2; // aide à la conduite
  feel = 0; // douceur de la direction
  garage = false;
  track = 0;
  paused = false;
  calm = false; // une fenêtre recouvre le décor : inutile de le redessiner
  hold = 0; // compte à rebours de reprise après une pause
  keys = {};
  touches = new Map(); // idPointeur -> { act, since }
  shoot = -1;
  sound = new Sound();
  vibrate = true;

  // on : { view, hud, lobby, error, status, flash, loading }
  constructor(canvas, on) {
    this.canvas = canvas;
    this.on = on;
    this.sound.on = store.get("sound", true);
    this.sound.music = store.get("music", true);
    this.vibrate = store.get("vibrate", true);
    this.aid = store.get("aid", 2);
    this.feel = store.get("feel", 0);
    this.last = performance.now();
    this.listeners = [
      [window, "keydown", (e) => this.key(e, true)],
      [window, "keyup", (e) => this.key(e, false)],
      // Sur téléphone, le passage en plein écran peut retirer le focus : seule
      // la mise en arrière-plan met alors la course en pause.
      [
        window,
        "blur",
        () => this.leaveFocus(!matchMedia("(pointer: coarse)").matches),
      ],
      [document, "visibilitychange", () => this.leaveFocus(document.hidden)],
    ];
    for (const [target, type, fn] of this.listeners)
      target.addEventListener(type, fn);
    this.frame = requestAnimationFrame((t) => this.loop(t));
  }
  destroy() {
    cancelAnimationFrame(this.frame);
    for (const [target, type, fn] of this.listeners)
      target.removeEventListener(type, fn);
    this.link?.close();
    this.sound.ctx?.close?.();
    this.sound.ctx = null;
    this.canvas.engine?.destroy();
    this.canvas.engine = null;
  }

  // ---------- Commandes ----------
  get racing() {
    return !!this.state && !this.state.end;
  }
  key(e, down) {
    if (!this.racing) return;
    if (e.code === "Escape" && down && !e.repeat) return this.pause();
    if (/^(Space|Arrow)/.test(e.code)) e.preventDefault();
    if (down && !e.repeat && /^(Digit|Numpad)[123]$/.test(e.code))
      this.shoot = +e.code.at(-1) - 1;
    this.keys[e.code] = down;
  }
  // Un doigt posé sur une commande ; il peut glisser vers une autre.
  touch(pointer, act) {
    if (!act) return this.touches.delete(pointer);
    if (act.startsWith("fire")) {
      this.shoot = +act.at(-1);
      return;
    }
    if (HOLDS.includes(act) && this.touches.get(pointer)?.act !== act)
      this.touches.set(pointer, { act, since: performance.now() });
  }
  release() {
    this.keys = {};
    this.touches.clear();
    this.shoot = -1;
  }
  read(now) {
    const k = this.keys,
      held = [...this.touches.values()].sort((a, b) => a.since - b.since),
      find = (act) => held.find((h) => h.act === act),
      left = find("left"),
      right = find("right");
    const keyboard =
      +!!(k.ArrowRight || k.KeyD) - +!!(k.ArrowLeft || k.KeyQ || k.KeyA);
    let dir = keyboard,
      brake = !!(k.ArrowDown || k.KeyS || find("brake"));
    if (left && right) {
      // Les deux pouces à la fois : on freine en gardant la première direction,
      // ce qui lance un dérapage.
      dir ||= left.since < right.since ? -1 : 1;
      if (now - Math.max(left.since, right.since) > 90) brake = true;
    } else dir ||= left ? -1 : right ? 1 : 0;
    const fire = this.shoot;
    this.shoot = -1;
    return {
      dir,
      brake,
      nitro: !!(k.Space || k.ShiftLeft || k.ArrowUp || find("nitro")),
      fire,
    };
  }

  get setup() {
    return { kind: this.kind, aid: this.aid, feel: this.feel };
  }

  // ---------- Réglages ----------
  // Aide et direction s’appliquent aussitôt, même en pleine course solo.
  tune(key, value) {
    this[key] = value;
    store.set(key, value);
    const me = !this.link && this.state?.cars.find((c) => c.id === this.id);
    if (me) me[key] = value;
  }
  setSound(on) {
    this.sound.unlock();
    this.sound.setSound(on);
    store.set("sound", on);
  }
  setMusic(on) {
    this.sound.unlock();
    this.sound.setMusic(on);
    store.set("music", on);
  }
  setVibrate(on) {
    this.vibrate = on;
    store.set("vibrate", on);
    if (on) this.buzz(40);
  }
  buzz(pattern) {
    if (this.vibrate) navigator.vibrate?.(pattern);
  }
  // Plein écran et paysage verrouillé là où le navigateur le permet (Android).
  // Ailleurs, la feuille de style fait pivoter le jeu.
  async immerse() {
    this.sound.unlock();
    if (!matchMedia("(pointer: coarse)").matches || !screen.orientation?.lock)
      return;
    try {
      if (!document.fullscreenElement)
        await document.documentElement.requestFullscreen({
          navigationUI: "hide",
        });
      await screen.orientation.lock("landscape");
    } catch {}
    try {
      this.awake = await navigator.wakeLock?.request("screen");
    } catch {}
  }

  // ---------- Déroulé d’une partie ----------
  begin(state) {
    this.state = state;
    this.seen = 0;
    this.count = null;
    this.acc = 0;
    this.hold = 0;
    this.paused = false;
    this.finished = false;
    this.alerted = 0;
    this.release();
    this.on.view("race");
  }
  solo(name, track, survival, level) {
    this.link?.close();
    this.link = null;
    this.id = "self";
    this.level = level;
    this.begin(
      start(
        [
          pilot("self", name, this.color, false, this.setup),
          ...BOTS.map((n, i) =>
            pilot("bot" + i, n, (this.color + i + 1) % 8, true, {
              kind: (this.kind + i + 1) % garage.length,
            }),
          ),
        ],
        track,
        survival,
        level,
      ),
    );
  }
  join(url, hello) {
    this.link?.close();
    this.state = null;
    this.link = new Link(url, hello, {
      status: (s) => this.on.status(s),
      error: (text) => {
        this.quit();
        this.on.error(text);
      },
      lobby: (data) => {
        this.track = data.track;
        this.on.lobby(data);
        if (!data.racing && !this.state) this.on.view("room");
      },
      race: (state) => {
        this.id = this.link.id;
        if (this.state?.seed === state.seed) this.state = state;
        else this.begin(state);
      },
      end: () => {},
    });
  }
  pause() {
    if (this.link || !this.racing || this.finished) return;
    this.paused = !this.paused;
    this.release();
    if (!this.paused) this.hold = 1.5;
    this.on.view(this.paused ? "pause" : "race");
  }
  leaveFocus(hidden) {
    this.release();
    // Le serveur garderait sinon la dernière commande enfoncée.
    this.link?.send({ n: this.link.n, dir: 0, brake: false, nitro: false });
    if (hidden && !this.paused) this.pause();
    this.sound.sleep(document.hidden);
  }
  // Affiche le classement sans attendre les adversaires.
  skip() {
    if (this.link || !this.state) return;
    finish(this.state);
    this.close();
  }
  close() {
    this.on.view("result");
    this.release();
  }
  quit() {
    this.link?.close();
    this.link = null;
    this.state = null;
    this.paused = false;
    this.id = "self";
    this.release();
    this.awake?.release?.().catch(() => {});
    this.on.status("ok");
    this.on.view("home");
  }
  backToRoom() {
    this.state = null;
    this.on.view("room");
  }

  // ---------- Boucle ----------
  loop(now) {
    this.frame = requestAnimationFrame((t) => this.loop(t));
    const real = (now - this.last) / 1000,
      dt = Math.min(this.link ? 0.25 : 0.1, real);
    this.last = now;
    let shown = null;
    if (this.state) {
      const live = this.racing && !this.paused;
      if (live && this.hold > 0) this.hold -= dt;
      else if (live) this.advance(dt, now);
      shown = this.link
        ? this.link.view(dt)
        : this.ahead(live && this.hold <= 0);
      if (this.link) this.state = this.link.state;
      const me = shown?.cars.find((c) => c.id === this.id);
      if (shown) this.pump(shown, me, now);
      const loud = live && me && !(me.done && shown.survival);
      this.sound.frame(loud ? me : null, dt);
      this.sound.play(live ? shown.track : null);
      if (live) this.sound.place(shown.track);
      if (now - (this.updated ?? 0) > 50 || this.state.end) {
        this.updated = now;
        if (me) this.on.hud(this.hud(shown, me));
      }
      if (this.state.end && this.ended !== this.state.seed) {
        this.ended = this.state.seed;
        this.save(shown, me);
        this.close();
      }
    } else {
      this.sound.frame(null, dt);
      this.sound.play(null);
    }
    // En pause et au menu, l’image n’est redessinée que si elle change.
    const { clientWidth: w, clientHeight: h } = this.canvas,
      still = !this.state || this.paused || this.state.end,
      tag =
        still &&
        [
          w,
          h,
          this.color,
          this.kind,
          this.garage,
          this.track,
          this.state?.seed,
          this.paused,
        ].join();
    if (
      still &&
      tag === this.tag &&
      now - (this.painted ?? 0) <
        (this.state || this.calm ? 1e9 : this.garage ? 15 : 48)
    )
      return;
    // Nouveau circuit : on laisse d’abord s’afficher le message de chargement.
    const wanted = shown?.track ?? this.track;
    if (this.canvas.engine?.track !== wanted && !this.canvas.failed) {
      this.wait = (this.wait ?? 0) + 1;
      if (this.wait === 1) this.on.loading(true);
      if (this.wait < 4) return;
    }
    this.tag = tag;
    this.painted = now;
    draw(this.canvas, shown, {
      id: this.id,
      color: this.color,
      kind: this.kind,
      garage: this.garage,
      track: this.track,
      dt: still && this.state ? 0 : dt,
      now,
    });
    if (this.wait) {
      this.wait = 0;
      this.last = performance.now(); // le chargement ne compte pas comme du jeu
      this.on.loading(false);
    }
  }

  advance(dt, now) {
    this.acc += dt;
    while (this.acc >= TICK && this.racing) {
      this.acc -= TICK;
      const input = this.read(now);
      if (this.link) this.link.tick(input);
      else step(this.state, { [this.id]: input });
    }
  }
  // Les écrans à 90 ou 120 Hz affichent des positions entre deux pas de calcul.
  ahead(moving) {
    const s = this.state,
      extra = moving && s.t > 0 && !s.end ? this.acc : 0;
    return {
      ...s,
      cars: s.cars.map((c) => ({
        ...c,
        z: c.z + (c.v * Math.cos(c.yaw) * extra) / node(s.track, c.z, c.road).s,
        x: c.x + c.dx * extra,
      })),
    };
  }

  // Son, vibrations et messages liés aux évènements.
  pump(s, me, now) {
    if (s.t < 0.5 && s.t > -3) {
      const n = Math.ceil(-s.t);
      if (n !== this.count) {
        this.count = n;
        this.sound.jingle(n > 0 ? "count" : "go");
        this.buzz(n > 0 ? 20 : 90);
      }
    }
    for (const e of s.events) {
      if (e.n <= this.seen) continue;
      this.seen = e.n;
      const mine = e.c === this.id,
        c = s.cars.find((x) => x.id === e.c);
      if (!c || !me) continue;
      const near = mine ? 1 : 0.5 * Math.max(0, 1 - Math.abs(c.z - me.z) / 70);
      this.sound.event(e, near);
      if (!mine) continue;
      if (
        ["hit", "rail", "crash", "boom", "wreck"].includes(e.kind) &&
        e.p > 2
      ) {
        this.on.flash(Math.min(1, e.p / 16));
        this.buzz(e.p > 12 ? [90, 30, 120] : Math.round(15 + e.p * 6));
      }
      if (e.kind === "pick") {
        this.sound.jingle("pick");
        this.buzz(18);
      }
      if (e.kind === "boost") {
        this.sound.jingle("boost");
        this.buzz(25);
      }
      if (e.kind === "lap") this.sound.jingle("lap");
      if (e.kind === "finish") this.save(s, me);
    }
    const missile =
      me && s.shots.some((o) => !o.p && o.to === me.id && me.z - o.z < 75);
    if (missile && now - this.alerted > 420) {
      this.alerted = now;
      this.sound.jingle("alert");
      this.buzz(30);
    }
    this.missile = missile;
  }

  hud(s, me) {
    return {
      ...me,
      t: s.t,
      pos: ranking(s).findIndex((c) => c.id === me.id) + 1,
      total: s.cars.length,
      survival: s.survival,
      missile: this.missile,
      fork: me.road ? null : this.choice(s, me),
      hold: Math.max(0, this.hold),
      online: !!this.link,
      track: s.track,
      cars: s.cars
        .filter((c) => !(s.survival && c.done))
        .map((c) => ({ id: c.id, z: c.z, color: c.color, road: c.road })),
    };
  }

  // Division en approche : noms des voies et côté vers lequel on se dirige.
  choice(s, me) {
    const f = s.t > 0 && forkAhead(s.track, me.z, 190);
    return f && { names: f.names, perks: f.perks, side: me.x < 0 ? 0 : 1 };
  }

  // Record et médaille, enregistrés dès l’arrivée du joueur.
  save(s, me) {
    if (this.finished || !me) return;
    this.finished = true;
    const place = ranking(s).findIndex((c) => c.id === me.id) + 1;
    this.sound.jingle(place <= 3 ? "win" : "end");
    this.outcome = { place, record: false, medal: 0 };
    if (this.link) return;
    const time = me.done || s.t,
      key = (s.survival ? "survie" : "chrono") + s.track,
      old = store.get(key, null);
    if (
      (s.survival || me.done) &&
      (old === null || (s.survival ? time > old : time < old))
    ) {
      store.set(key, time);
      this.outcome.record = true;
    }
    const won = medal(place),
      cup = `medal${+s.survival}${s.track}${s.level}`;
    this.outcome.medal = won;
    if (won > store.get(cup, 0)) store.set(cup, won);
  }
}
