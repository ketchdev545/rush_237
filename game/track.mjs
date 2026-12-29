// Géométrie des circuits. Une unité de piste correspond à un mètre.
export const tracks = ["Kribi Sunset", "Douala Neon", "Yaoundé Gold"];
export const lap = 1600;
export const laps = 2;
export const length = lap * laps;
// Distance entre l’axe de la route et la glissière.
export const RAIL = 8.2;

export const clamp = (x, min, max) => Math.max(min, Math.min(x, max));
export const wrap = (z) => ((z % lap) + lap) % lap;
export const angle = (x) => Math.atan2(Math.sin(x), Math.cos(x));

// Courbe fermée reparamétrée par longueur d’arc : un point par mètre.
function circuit(t) {
  const raw = [];
  let d = 0;
  for (let i = 0; i <= 4096; i++) {
    const a = (i * Math.PI) / 2048 + 0.28;
    const r =
      1 +
      0.22 * Math.cos((t + 3) * a) +
      0.107 * Math.sin((6 - t) * a + 0.7) +
      0.043 * Math.cos(8 * a + 1);
    const x = r * Math.cos(a) * (1.22 - t * 0.1),
      y = r * Math.sin(a);
    if (i) d += Math.hypot(x - raw[i - 1].x, y - raw[i - 1].y);
    raw.push({ x, y, d });
  }
  const list = [];
  let j = 1;
  for (let i = 0; i < lap; i++) {
    const u = (i * d) / lap;
    while (raw[j].d < u) j++;
    const a = raw[j - 1],
      b = raw[j],
      p = (u - a.d) / (b.d - a.d);
    list.push({
      x: ((a.x + (b.x - a.x) * p) * lap) / d,
      y: ((a.y + (b.y - a.y) * p) * lap) / d,
      h: 5 * Math.sin((i * Math.PI) / 400) + 3 * Math.sin((i * Math.PI) / 160),
    });
  }
  for (let i = 0; i < lap; i++) {
    const a = list[wrap(i - 2)],
      b = list[wrap(i + 2)];
    list[i].a = Math.atan2(b.x - a.x, b.y - a.y);
    list[i].slope = (b.h - a.h) / 4;
  }
  for (let i = 0; i < lap; i++)
    list[i].k = angle(list[wrap(i + 3)].a - list[wrap(i - 3)].a) / 6;
  return list;
}
export const paths = tracks.map((_, t) => circuit(t));

export const curve = (t, z) => paths[t][wrap(Math.floor(z))].k;

// Position dans le monde 3D d’un point (z le long de la piste, x en travers).
export function at(t, z, x = 0) {
  const i = Math.floor(z),
    p = z - i,
    a = paths[t][wrap(i)],
    b = paths[t][wrap(i + 1)],
    yaw = a.a + angle(b.a - a.a) * p;
  return {
    x: a.x + (b.x - a.x) * p + x * Math.cos(yaw),
    y: a.h + (b.h - a.h) * p,
    z: -(a.y + (b.y - a.y) * p - x * Math.sin(yaw)),
    yaw,
    k: a.k,
  };
}
