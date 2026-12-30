// Géométrie des circuits. Une unité de piste correspond à un mètre.
//
// Une position est notée (z, x, road) : z avance le long du tour, x mesure
// l’écart à l’axe, vers la droite. road vaut 0 sur la route principale, 1 sur
// la voie de gauche et 2 sur celle de droite quand la route se divise.
export const tracks = [
  "Kribi Sunset",
  "Douala Neon",
  "Yaoundé Gold",
  "Grand Bleu",
  "Voie Lactée",
];
export const places = [
  "Plage, coucher de soleil",
  "Port de nuit",
  "Collines, fin d’après-midi",
  "Course sous-marine",
  "Course dans l’espace",
];
export const lap = 1600;
export const laps = 2;
export const length = lap * laps;
// Demi-largeur de la route principale et des voies séparées.
export const RAIL = 8.2;
const BRANCH = 6.3;
// Décalage de l’axe de chaque voie à l’endroit où la route se divise.
export const SPLIT = RAIL / 2;
export const shift = (road) => [0, -SPLIT, SPLIT][road];

export const clamp = (x, min, max) => Math.max(min, Math.min(x, max));
export const wrap = (z) => ((z % lap) + lap) % lap;
export const angle = (x) => Math.atan2(Math.sin(x), Math.cos(x));
export const smooth = (a, b, x) => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

// Contour : r = 1 + Σ amplitude · cos(n · angle + phase). Rayon mini : 44 m.
// relief : [amplitude en mètres, nombre de bosses par tour].
const shapes = [
  {
    waves: [
      [4, 0.105, 4.618],
      [3, 0.12, 5.83],
      [6, 0.042, 1.765],
    ],
    wide: 1.168,
    from: 2.85,
    relief: [
      [4, 2],
      [2, 5],
    ],
  },
  {
    waves: [
      [5, 0.115, 6.11],
      [2, 0.116, 3.265],
      [3, 0.047, 0.975],
    ],
    wide: 0.968,
    from: 1.843,
    relief: [
      [5, 2],
      [2, 4],
    ],
  },
  {
    waves: [
      [3, 0.162, 2.094],
      [5, 0.057, 6.072],
      [2, 0.042, 4.991],
    ],
    wide: 1.135,
    from: 2.953,
    relief: [
      [8, 2],
      [3, 5],
    ],
  },
  {
    waves: [
      [2, 0.171, 3],
      [3, 0.131, 2.996],
      [5, 0.05, 4.876],
    ],
    wide: 1.219,
    from: 4.623,
    relief: [
      [6, 3],
      [2, 7],
    ],
  },
  {
    waves: [
      [2, 0.214, 1.297],
      [5, 0.052, 0.276],
      [3, 0.027, 5.215],
    ],
    wide: 1.12,
    from: 1.613,
    relief: [
      [13, 2],
      [5, 5],
    ],
  },
];

// Divisions de la route. gauche et droite : [écart maximal, hauteur, nom, atout].
// Atouts : boost (accélérateurs), stock (pouvoirs), calm (sans obstacle).
const plans = [
  [
    {
      from: 480,
      to: 730,
      left: [22, 0, "Plage", "calm"],
      right: [20, 6, "Corniche", "boost"],
    },
    {
      from: 880,
      to: 1110,
      left: [18, 0, "Village", "stock"],
      right: [24, 0, "Cocotiers", "boost"],
    },
    {
      from: 1270,
      to: 1520,
      left: [20, 6, "Pont", "boost"],
      right: [22, 0, "Déviation", "stock"],
    },
  ],
  [
    {
      from: 480,
      to: 730,
      left: [20, 7, "Viaduc", "boost"],
      right: [20, 0, "Docks", "stock"],
    },
    {
      from: 880,
      to: 1130,
      left: [22, 0, "Tunnel", "boost"],
      right: [20, 0, "Marché", "calm"],
    },
    {
      from: 1270,
      to: 1510,
      left: [18, 0, "Déviation", "stock"],
      right: [22, 7, "Rocade", "boost"],
    },
  ],
  [
    {
      from: 480,
      to: 730,
      left: [24, 7, "Crête", "boost"],
      right: [22, 0, "Vallée", "calm"],
    },
    {
      from: 880,
      to: 1120,
      left: [20, 0, "Quartier", "stock"],
      right: [22, 6, "Échangeur", "boost"],
    },
    {
      from: 1280,
      to: 1520,
      left: [22, 0, "Piste rouge", "stock"],
      right: [20, 0, "Déviation", "boost"],
    },
  ],
  [
    {
      from: 480,
      to: 730,
      left: [22, 9, "Récif", "calm"],
      right: [22, 0, "Épave", "stock"],
    },
    {
      from: 880,
      to: 1130,
      left: [24, 0, "Grotte", "boost"],
      right: [22, 8, "Méduses", "stock"],
    },
    {
      from: 1270,
      to: 1520,
      left: [20, 0, "Abysse", "boost"],
      right: [24, 9, "Lagon", "calm"],
    },
  ],
  [
    {
      from: 460,
      to: 730,
      left: [28, 14, "Anneaux", "boost"],
      right: [26, -9, "Astéroïdes", "stock"],
    },
    {
      from: 870,
      to: 1130,
      left: [26, -10, "Nébuleuse", "stock"],
      right: [28, 12, "Station", "boost"],
    },
    {
      from: 1260,
      to: 1530,
      left: [28, 11, "Comète", "boost"],
      right: [28, -11, "Trou noir", "calm"],
    },
  ],
];

// Oriente une suite de points et calcule pente, courbure et échelle.
function finish(list, looped) {
  const n = list.length,
    get = (i) => (looped ? list[((i % n) + n) % n] : list[clamp(i, 0, n - 1)]);
  for (let i = 0; i < n; i++) {
    const a = get(i - 2),
      b = get(i + 2),
      run = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    list[i].a = Math.atan2(b.x - a.x, b.y - a.y);
    list[i].slope = (b.h - a.h) / run;
  }
  for (let i = 0; i < n; i++) {
    const a = get(i - 3),
      b = get(i + 3);
    list[i].k = angle(b.a - a.a) / (Math.hypot(b.x - a.x, b.y - a.y) || 1);
  }
  return list;
}

function circuit({ waves, wide, from, relief }) {
  const raw = [];
  let d = 0;
  for (let i = 0; i <= 4096; i++) {
    const a = (i * Math.PI) / 2048 + from,
      r = waves.reduce(
        (sum, [n, amp, phase]) => sum + amp * Math.cos(n * a + phase),
        1,
      ),
      x = r * Math.cos(a) * wide,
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
      h: relief.reduce(
        (sum, [amp, n]) => sum + amp * Math.sin((i * 2 * Math.PI * n) / lap),
        0,
      ),
      s: 1, // mètres réels parcourus pour un mètre de progression
      w: RAIL,
    });
  }
  return finish(list, true);
}
export const paths = shapes.map(circuit);

// Voie séparée : elle s’écarte de l’axe, reste parallèle puis revient.
function branch(path, { from, to }, side, [far, high]) {
  const list = [],
    ease = (to - from) * 0.38;
  for (let z = from; z <= to; z++) {
    const u = smooth(from, from + ease, z) * smooth(to, to - ease, z),
      off = SPLIT + (far - SPLIT) * u,
      p = path[wrap(z)];
    list.push({
      x: p.x + side * off * Math.cos(p.a),
      y: p.y - side * off * Math.sin(p.a),
      h: p.h + high * u,
      off: side * off,
      w: Math.min(BRANCH, Math.max(SPLIT, off - 0.15)),
      s: 1,
    });
  }
  list.forEach((p, i) => {
    const a = list[Math.max(0, i - 1)],
      b = list[Math.min(list.length - 1, i + 1)];
    p.s = Math.hypot(b.x - a.x, b.y - a.y) / (i && i < list.length - 1 ? 2 : 1);
  });
  finish(list, false);
  for (const i of [0, list.length - 1]) list[i].a = path[wrap(from + i)].a;
  return list;
}
export const forks = plans.map((plan, t) =>
  plan.map((f) => ({
    from: f.from,
    to: f.to,
    names: [f.left[2], f.right[2]],
    perks: [f.left[3], f.right[3]],
    roads: [
      paths[t],
      branch(paths[t], f, -1, f.left),
      branch(paths[t], f, 1, f.right),
    ],
  })),
);

// Division où se trouve z, ou undefined.
export function forkAt(t, z) {
  const u = wrap(z);
  for (const f of forks[t]) if (u >= f.from && u < f.to) return f;
}
// Prochaine division à moins de « reach » mètres.
export function forkAhead(t, z, reach) {
  const u = wrap(z);
  for (const f of forks[t]) if (f.from > u && f.from - u < reach) return f;
}

// Tronçon à utiliser : [points, indice décimal, x]. Un point situé juste avant
// ou juste après une division est ramené sur la bonne route.
function locate(t, z, x, road) {
  const f = forkAt(t, z);
  if (!f) return [paths[t], wrap(z), x + shift(road)];
  if (!road) {
    road = x < 0 ? 1 : 2;
    x -= shift(road);
  }
  return [f.roads[road], wrap(z) - f.from, x];
}
export function node(t, z, road = 0) {
  const f = road ? forkAt(t, z) : null;
  return f
    ? f.roads[road][Math.floor(wrap(z) - f.from)]
    : paths[t][Math.floor(wrap(z))];
}
export const curve = (t, z, road = 0) => node(t, z, road).k;
export const half = (t, z, road = 0) => node(t, z, road).w;

// Position 3D sur un tronçon donné.
function onto(list, u, x) {
  const i = Math.floor(u),
    p = u - i,
    a = list[i],
    b = list[i + 1] ?? (list.length === lap ? list[0] : a),
    yaw = a.a + angle(b.a - a.a) * p;
  return {
    x: a.x + (b.x - a.x) * p + x * Math.cos(yaw),
    y: a.h + (b.h - a.h) * p,
    z: -(a.y + (b.y - a.y) * p - x * Math.sin(yaw)),
    yaw,
    k: a.k,
  };
}
// Position 3D d’une voiture ou d’un objet.
export const at = (t, z, x = 0, road = 0) => onto(...locate(t, z, x, road));
// Position par rapport à l’axe central, sans tenir compte des divisions.
export const spine = (t, z, x = 0) => onto(paths[t], wrap(z), x);

// Fait passer une voiture ou un tir d’une route à l’autre selon sa position.
export function settle(o, t) {
  const inside = forkAt(t, o.z);
  if (inside && !o.road) {
    o.road = o.x < 0 ? 1 : 2;
    o.x -= shift(o.road);
    return o.road;
  }
  if (!inside && o.road) {
    o.x += shift(o.road);
    o.road = 0;
  }
  return 0;
}
// Écart latéral entre deux mobiles, ou Infinity s’ils sont sur deux voies.
export function gapX(a, b) {
  const ra = a.road ?? 0,
    rb = b.road ?? 0;
  if (ra === rb) return b.x - a.x;
  if (ra && rb) return Infinity;
  return b.x + shift(rb) - a.x - shift(ra);
}
