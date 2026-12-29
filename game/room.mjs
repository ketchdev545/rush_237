import { pilot, step, start } from "./race.mjs";
export class Room {
  members = new Map();
  keys = {};
  send(data) {
    let str = JSON.stringify(data);
    for (const { client } of this.members.values())
      try {
        client.send(str);
      } catch {}
  }
  lobby() {
    this.send({
      players: [...this.members.values()].map((x) => x.player),
      track: this.track,
      survival: this.survival,
    });
  }
  message(client, str) {
    if (typeof str !== "string" || str.length > 512) return;
    let m;
    try {
      m = JSON.parse(str);
    } catch {
      return;
    }
    if (!m || typeof m !== "object") return;
    let id = client.id;
    if (!this.members.has(id)) {
      let error =
        this.members.size >= 8
          ? "Salon complet"
          : this.race
            ? "Course en cours"
            : m.create && this.members.size
              ? "Code déjà utilisé"
              : !m.create && !this.members.size
                ? "Salon introuvable"
                : null;
      if (error) {
        client.send(JSON.stringify({ error }));
        return;
      }
      if (!this.members.size) {
        this.track = [0, 1, 2].includes(m.track) ? m.track : 0;
        this.survival = !!m.survival;
      }
      let color =
        Number.isInteger(m.color) && m.color >= 0 && m.color < 8 ? m.color : 0;
      while ([...this.members.values()].some((p) => p.player.color === color))
        color = (color + 1) % 8;
      this.members.set(id, {
        client,
        player: pilot(id, String(m.name || "Pilote").slice(0, 14), color),
      });
      client.send(JSON.stringify({ id }));
      this.lobby();
      return;
    }
    if (
      m.start &&
      id === this.members.keys().next().value &&
      !this.race &&
      this.members.size > 1
    ) {
      this.keys = {};
      this.race = start(
        [...this.members.values()].map((x) => x.player),
        this.track,
        this.survival,
      );
      this.send(this.race);
      let count = 0,
        last = Date.now(),
        acc = 0;
      this.timer = setInterval(() => {
        let now = Date.now();
        acc += Math.min(0.25, (now - last) / 1000);
        last = now;
        while (acc >= 1 / 60) {
          step(this.race, this.keys, 1 / 60);
          acc -= 1 / 60;
        }
        const { items, ...state } = this.race;
        if (++count % 2 === 0 || state.end) this.send(state);
        if (state.end) {
          this.stop();
          this.lobby();
        }
      }, 25);
    } else if (this.race)
      this.keys[id] = {
        dir: [-1, 1].includes(m.dir) ? m.dir : 0,
        fire: [0, 1, 2].includes(m.fire) ? m.fire : (this.keys[id]?.fire ?? -1),
        nitro: !!m.nitro,
        brake: !!m.brake,
      };
  }
  stop() {
    clearInterval(this.timer);
    this.race = null;
  }
  leave(id) {
    if (!this.members.delete(id)) return;
    delete this.keys[id];
    if (!this.members.size) {
      this.stop();
      return;
    }
    if (this.race) {
      this.race.cars = this.race.cars.filter((c) => c.id !== id);
      if (this.members.size === 1) {
        this.send({ ...this.race, end: true });
        this.stop();
      }
    }
    this.lobby();
  }
}
