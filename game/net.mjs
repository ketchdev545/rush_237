// Format compact des messages de course.
// Les données fixes (nom, couleur, objets) partent une seule fois au départ.
const timers = [
  "hit",
  "shield",
  "slide",
  "turbo",
  "wave",
  "stall",
  "cd",
  "scrape",
];
const r = Math.round;

// Message complet, envoyé au départ et à chaque reconnexion.
export function full(s) {
  const { items, events, ...rest } = s;
  return { k: "race", race: { ...rest, shots: [...s.shots], events: [] } };
}

// Instantané envoyé vingt fois par seconde. since : dernier évènement transmis.
export function encode(s, since = 0) {
  const events = s.events.filter((e) => e.n > since);
  const m = {
    k: "s",
    t: r(s.t * 1000),
    c: s.cars.map((c) => {
      const row = [
        c.slot,
        r(c.x * 100),
        r(c.z * 100),
        r(c.v * 10),
        r(c.dx * 10),
        r(c.yaw * 1000),
        r(c.spin * 100),
        r(c.steer * 100),
        r(c.hp),
        r(c.boost),
        (c.nitro ? 1 : 0) |
          (c.brake ? 2 : 0) |
          (c.drift ? 4 : 0) |
          (c.auto ? 8 : 0) |
          (c.road << 4),
        r(c.draft * 10),
        c.stock.join(""),
        r(c.done * 1000),
        c.ack ?? 0,
        c.age ?? 0,
        timers.some((k) => c[k]) ? timers.map((k) => r(c[k] * 100)) : 0,
      ];
      if (c.flash) row.push(r(c.flash * 100), c.notice);
      return row;
    }),
  };
  if (s.shots.length)
    m.h = s.shots.map((o) => [
      o.id,
      r(o.x * 100),
      r(o.z * 10),
      o.p,
      r(o.life * 10),
      s.cars.find((c) => c.id === o.to)?.slot ?? -1,
      o.road,
    ]);
  if (events.length)
    m.e = events.map(({ t, c, ...e }) => ({
      ...e,
      c: s.cars.find((x) => x.id === c)?.slot ?? -1,
    }));
  if (s.end) m.end = 1;
  return m;
}

// Reconstruit un état de course à partir du message complet et d’un instantané.
export function decode(base, m) {
  const who = (slot) => base.cars.find((c) => c.slot === slot);
  const t = m.t / 1000;
  return {
    ...base,
    t,
    end: !!m.end,
    cars: m.c
      .map((row) => {
        const known = who(row[0]);
        if (!known) return null;
        const car = {
          ...known,
          x: row[1] / 100,
          z: row[2] / 100,
          v: row[3] / 10,
          dx: row[4] / 10,
          yaw: row[5] / 1000,
          spin: row[6] / 100,
          steer: row[7] / 100,
          hp: row[8],
          boost: row[9],
          nitro: !!(row[10] & 1),
          brake: !!(row[10] & 2),
          drift: !!(row[10] & 4),
          auto: !!(row[10] & 8),
          road: row[10] >> 4,
          draft: row[11] / 10,
          stock: [...row[12]].map(Number),
          done: row[13] / 1000,
          ack: row[14],
          age: row[15],
          flash: (row[17] ?? 0) / 100,
          notice: row[18] ?? "",
        };
        timers.forEach((k, i) => (car[k] = row[16] ? row[16][i] / 100 : 0));
        return car;
      })
      .filter(Boolean),
    shots: (m.h ?? []).map(([id, x, z, p, life, to, road]) => ({
      id,
      x: x / 100,
      z: z / 10,
      p,
      life: life / 10,
      to: who(to)?.id,
      road,
    })),
    events: (m.e ?? []).map((e) => ({ ...e, t, c: who(e.c)?.id })),
  };
}
