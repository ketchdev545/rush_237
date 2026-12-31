// Dynamique d’une voiture et résolution des chocs.
//
// Repère de piste : x en travers (vers la droite), z vers l’avant.
//   v    vitesse le long du capot        dx   vitesse latérale sur la piste
//   yaw  cap par rapport à la piste      spin rotation subie après un choc
import { clamp, forkAhead, gapX, node, settle } from "./track.mjs";

export const HALF_W = 1.02;
export const HALF_L = 2.22;
const INERTIA = 2.9; // moment d’inertie divisé par la masse
const MAX_YAW = 1.05;

export const TOP_SPEED = 55;
const NITRO_SPEED = 18;

// Voitures : quelques pour cent d’écart, chacune a son usage.
//   speed vitesse, accel reprise, turn direction, armor solidité, mass masse
export const garage = [
  {
    name: "Panthère",
    type: "Coupé",
    speed: 1,
    accel: 1,
    turn: 1,
    armor: 1,
    mass: 1,
  },
  {
    name: "Taxi 237",
    type: "Berline",
    speed: 0.975,
    accel: 1.04,
    turn: 1.1,
    armor: 1.1,
    mass: 1.1,
  },
  {
    name: "Lion",
    type: "4x4",
    speed: 0.965,
    accel: 1.05,
    turn: 0.96,
    armor: 1.4,
    mass: 1.4,
  },
  {
    name: "Flèche",
    type: "Prototype",
    speed: 1.035,
    accel: 1,
    turn: 1.05,
    armor: 0.75,
    mass: 0.82,
  },
  {
    name: "Clando",
    type: "Minibus",
    speed: 0.955,
    accel: 0.95,
    turn: 0.93,
    armor: 1.6,
    mass: 1.65,
  },
  {
    name: "Baroudeur",
    type: "Buggy",
    speed: 0.98,
    accel: 1.12,
    turn: 1.08,
    armor: 0.9,
    mass: 0.85,
  },
];

// Aides à la conduite, de la plus libre à la plus assistée. Aucune ne conduit
// à la place du joueur, et moins on est aidé, plus la voiture va vite.
//   follow part du virage suivie toute seule   turn  force du volant
//   back   retour en ligne droite              spin  effet des chocs sur le cap
//   guard  retenue avant la glissière          soft  coût des contacts
//   speed  vitesse maximale
export const aids = [
  {
    name: "Libre",
    follow: 0,
    turn: 1.12,
    back: 1.9,
    spin: 1,
    guard: 0,
    soft: 1.1,
    speed: 1.03,
  },
  {
    name: "Normale",
    follow: 0.45,
    turn: 1.02,
    back: 2.4,
    spin: 0.7,
    guard: 0.3,
    soft: 0.85,
    speed: 1,
  },
  {
    name: "Assistée",
    follow: 0.68,
    turn: 0.94,
    back: 2.8,
    spin: 0.55,
    guard: 0.5,
    soft: 0.8,
    speed: 0.97,
  },
];
// Les adversaires tiennent la route comme des pilotes confirmés.
const pro = {
  follow: 0.94,
  turn: 0.86,
  back: 3.3,
  spin: 0.45,
  guard: 1,
  soft: 0.5,
  speed: 1,
};
// Douceur de la direction : vitesse de réponse et amplitude.
export const feels = [
  { name: "Douce", rate: 5.5, gain: 0.8 },
  { name: "Normale", rate: 8, gain: 1 },
  { name: "Vive", rate: 11, gain: 1.15 },
];
const aidOf = (c) => (c.bot ? pro : (aids[c.aid] ?? aids[1]));

// Vitesse que la voiture tient dans un virage de courbure k.
export const cornerSpeed = (c, k) => {
  const aid = aidOf(c);
  return (
    (aid.turn * (garage[c.kind]?.turn ?? 1) * 0.92) /
    Math.max(0.0005, Math.abs(k) * (1 - aid.follow))
  );
};

// Volant à donner pour tenir un cap (yaw) dans un virage de courbure k.
export function hold(c, k, yaw) {
  const aid = aidOf(c),
    spec = garage[c.kind] ?? garage[0];
  return clamp(
    (k * c.v * (1 - aid.follow) +
      aid.back * c.yaw +
      (yaw - c.yaw) * 3.4 -
      c.spin * aid.spin) /
      (aid.turn * spec.turn),
    -1,
    1,
  );
}

// Avance une voiture d’un pas de temps. Fonction pure vis-à-vis des autres
// voitures : le client s’en sert aussi pour prédire sa propre trajectoire.
export function drive(c, input, s, dt, emit = () => {}) {
  for (const timer of [
    "hit",
    "shield",
    "slide",
    "cd",
    "turbo",
    "flash",
    "wave",
    "scrape",
    "stall",
  ])
    c[timer] = Math.max(0, c[timer] - dt);

  const here = node(s.track, c.z, c.road),
    { k, w } = here,
    aid = aidOf(c),
    feel = feels[c.feel] ?? feels[1],
    spec = garage[c.kind] ?? garage[0],
    dir = clamp(input.dir || 0, -1, 1),
    drift = !!(input.brake && Math.abs(dir) > 0.3 && c.v > 21);
  c.brake = !!input.brake;
  c.drift = drift;
  c.nitro =
    !!(c.turbo || (input.nitro && c.boost > 0)) && !c.stall && c.hit < 0.25;
  c.boost = clamp(
    c.boost + dt * (c.nitro && !c.turbo ? -26 : drift ? 21 : 2.4),
    0,
    100,
  );

  // Moteur : couple fort à bas régime, qui s’épuise vers la vitesse maximale.
  const top =
    (s.survival ? Math.min(70, 42 + Math.max(0, s.t) * 0.3) : TOP_SPEED) *
      (s.tempo ?? 1) *
      spec.speed *
      aid.speed +
    (c.nitro ? NITRO_SPEED : 0) +
    (c.draft || 0) * 4 +
    (c.pace || 0);
  let accel;
  if (input.brake) {
    const floor = drift ? 26 : 9;
    accel = c.v > floor ? (drift ? -19 : -34) : 7;
  } else {
    const ratio = c.v / top;
    accel =
      ratio < 1
        ? (c.nitro ? 32 : 20) * spec.accel * (1 - ratio ** 2.2) + 0.6
        : -11 * (ratio - 1) - 4;
    if (c.stall) accel *= 0.25;
  }
  accel -= here.slope * 5;
  c.v = Math.max(0, c.v + accel * dt);

  // Direction progressive : elle monte en douceur et revient vite au centre.
  const easing = Math.abs(dir) > Math.abs(c.steer) ? feel.rate : feel.rate + 3;
  c.steer += (dir - c.steer) * Math.min(1, dt * easing);
  const control = 1 - 0.5 * aid.soft * Math.min(1, c.hit / 0.5);
  const turn =
    c.steer *
    aid.turn *
    spec.turn *
    feel.gain *
    (drift ? 1.4 : 1) *
    Math.min(1, c.v / 11) *
    control;
  const travel =
    (c.v * Math.cos(c.yaw)) / (here.s * clamp(1 - c.x * k, 0.7, 1.35));
  c.spin *= Math.exp(-dt * (c.slide ? 1.5 : 3.6));
  c.yaw +=
    dt *
    (turn -
      k * travel * here.s * (1 - aid.follow) -
      aid.back * c.yaw +
      c.spin * aid.spin);

  if (aid.guard) {
    // Près du bord, la voiture se remet d’elle-même parallèle à la route.
    const side = Math.sign(c.x),
      near = clamp((Math.abs(c.x) - (w - 3.1)) / 1.5, 0, 1) * aid.guard;
    if (near) {
      if (c.yaw * side > 0) c.yaw *= 1 - Math.min(1, near * dt * 13);
      if (dir * side <= 0) c.yaw -= side * near * 0.32 * dt;
    }
    // Avant une division, elle s’écarte du séparateur.
    if (!c.road && Math.abs(c.x) < 2.6 && forkAhead(s.track, c.z, 60)) {
      const way = Math.abs(dir) > 0.3 ? Math.sign(dir) : side || 1;
      c.yaw += way * (2.6 - Math.abs(c.x)) * 0.34 * aid.guard * dt;
    }
  }
  if (Math.abs(c.yaw) > MAX_YAW) {
    c.yaw = Math.sign(c.yaw) * MAX_YAW;
    c.spin *= 0.5;
  }

  // Adhérence : la vitesse latérale rejoint plus ou moins vite le cap.
  const grip = c.slide ? 2.4 : drift ? 3.5 : c.hit ? 5.5 : 9;
  c.dx += (Math.sin(c.yaw) * c.v - c.dx) * Math.min(1, dt * grip);
  c.x += c.dx * dt;
  c.z += travel * dt;
  // Entrée dans une division : trop au milieu, on heurte le séparateur.
  if (settle(c, s.track)) {
    c.lane = undefined;
    const miss = 1.1 - (node(s.track, c.z, c.road).w - Math.abs(c.x));
    if (miss > 0 && c.x * (c.road === 1 ? 1 : -1) > 0) {
      const loss = Math.min(1, miss) * c.v * 0.22 * aid.soft;
      c.v -= loss;
      if (loss > 1)
        emit("rail", c, loss, c.road === 1 ? HALF_W : -HALF_W, HALF_L);
    }
  }
  rail(c, node(s.track, c.z, c.road).w, aid, dt, emit);
}

// Contact avec la glissière. Le coin de la voiture le plus proche touche le
// premier, ce qui la fait pivoter. La violence dépend de l’angle d’arrivée.
function rail(c, width, aid, dt, emit) {
  const side = Math.sign(c.x),
    reach = Math.cos(c.yaw) * HALF_W + Math.abs(Math.sin(c.yaw)) * HALF_L,
    limit = Math.max(0.4, width - reach);
  if (Math.abs(c.x) <= limit) return;
  c.x = side * limit;
  const nose = Math.abs(c.yaw) < 0.03 ? 0 : c.yaw * side > 0 ? 1 : -1,
    rz = nose * HALF_L * Math.cos(c.yaw),
    speed = (c.dx + c.spin * rz) * side;
  c.scrape = 0.12;
  c.v = Math.max(0, c.v - Math.max(0, c.v - 14) * 0.7 * aid.soft * dt);
  if (speed <= 0) return;
  const j = ((speed > 3 ? 1.32 : 1) * speed) / (1 + (rz * rz) / INERTIA);
  c.dx -= side * j;
  c.spin = clamp(c.spin - (side * j * rz) / INERTIA, -4, 4);
  // Le cap se réaligne en partie sur la tôle.
  c.yaw *= 1 - Math.min(0.4, speed * 0.03);
  c.v = Math.max(0, c.v - 0.55 * aid.soft * j);
  if (speed > 2.6) emit("rail", c, speed, side * HALF_W, nose * HALF_L);
}

const support = (c, nx, nz) => {
  // Milieu des coins les plus avancés dans la direction (nx, nz).
  const s = Math.sin(c.yaw),
    o = Math.cos(c.yaw);
  let best = -Infinity,
    list = [];
  for (const w of [-HALF_W, HALF_W])
    for (const l of [-HALF_L, HALF_L]) {
      const x = w * o + l * s,
        z = l * o - w * s,
        d = x * nx + z * nz;
      if (d > best + 0.2) list = [];
      if (d > best - 0.2) list.push({ x, z, w, l });
      best = Math.max(best, d);
    }
  const n = list.length;
  return list.reduce(
    (a, p) => ({
      x: a.x + p.x / n,
      z: a.z + p.z / n,
      w: a.w + p.w / n,
      l: a.l + p.l / n,
    }),
    { x: 0, z: 0, w: 0, l: 0 },
  );
};

// Choc entre deux voitures : boîtes orientées, impulsion au point de contact,
// frottement et mise en rotation. Renvoie la violence subie par chacune ou null.
export function collide(a, b, emit = () => {}) {
  const dx = gapX(a, b),
    dz = b.z - a.z;
  if (Math.abs(dz) > 5 || Math.abs(dx) > 5) return null;
  let depth = Infinity,
    nx = 0,
    nz = 0,
    owner = a;
  for (const c of [a, b]) {
    const s = Math.sin(c.yaw),
      o = Math.cos(c.yaw);
    for (const [ax, az] of [
      [o, -s],
      [s, o],
    ]) {
      let reach = 0;
      for (const p of [a, b]) {
        const ps = Math.sin(p.yaw),
          po = Math.cos(p.yaw);
        reach +=
          HALF_W * Math.abs(po * ax - ps * az) +
          HALF_L * Math.abs(ps * ax + po * az);
      }
      const gap = dx * ax + dz * az,
        over = reach - Math.abs(gap);
      if (over <= 0) return null;
      if (over < depth) {
        depth = over;
        const sign = gap >= 0 ? 1 : -1;
        nx = ax * sign;
        nz = az * sign;
        owner = c;
      }
    }
  }
  // Séparation : la plus légère recule davantage.
  const wa = 1 / (garage[a.kind]?.mass ?? 1),
    wb = 1 / (garage[b.kind]?.mass ?? 1),
    part = wa / (wa + wb);
  a.x -= nx * depth * part;
  b.x += nx * depth * (1 - part);
  a.z -= nz * depth * part;
  b.z += nz * depth * (1 - part);

  // Point de contact, relatif au centre de chaque voiture.
  const tip = owner === a ? support(b, -nx, -nz) : support(a, nx, nz),
    apart = gapX(a, b),
    ra = owner === a ? { x: apart + tip.x, z: b.z - a.z + tip.z } : tip,
    rb = owner === a ? tip : { x: tip.x - apart, z: a.z - b.z + tip.z };
  const speed = (c, r) => [
    c.dx + c.spin * r.z,
    c.v * Math.cos(c.yaw) - c.spin * r.x,
  ];
  const [ax, az] = speed(a, ra),
    [bx, bz] = speed(b, rb),
    vx = bx - ax,
    vz = bz - az,
    closing = -(vx * nx + vz * nz);
  if (closing <= 0) return null;
  const lever = (r, x, z) => x * r.z - z * r.x,
    la = lever(ra, nx, nz),
    lb = lever(rb, nx, nz),
    j =
      ((closing > 6 ? 1.22 : 1.4) * closing) /
      (wa + wb + (la * la * wa + lb * lb * wb) / INERTIA);
  // Frottement des tôles, perpendiculaire au choc.
  const tx = -nz,
    tz = nx,
    slip = vx * tx + vz * tz,
    ta = lever(ra, tx, tz),
    tb = lever(rb, tx, tz),
    f = clamp(
      -slip / (wa + wb + (ta * ta * wa + tb * tb * wb) / INERTIA),
      -0.32 * j,
      0.32 * j,
    );
  const push = (c, weight, r) => {
    const px = weight * (nx * j + tx * f),
      pz = weight * (nz * j + tz * f);
    c.dx += px;
    c.v = Math.max(0, c.v + pz / Math.max(0.5, Math.cos(c.yaw)));
    c.spin = clamp(c.spin + lever(r, px, pz) / INERTIA, -4.2, 4.2);
  };
  push(a, -wa, ra);
  push(b, wb, rb);
  if (j > 1.2)
    for (const [c, r, power] of [
      [a, ra, j * wa],
      [b, rb, j * wb],
    ]) {
      const s = Math.sin(c.yaw),
        o = Math.cos(c.yaw);
      emit(
        "hit",
        c,
        power,
        clamp(r.x * o - r.z * s, -HALF_W, HALF_W),
        clamp(r.x * s + r.z * o, -HALF_L, HALF_L),
      );
    }
  return [j * wa, j * wb];
}

// Obstacles : masse rapportée à une voiture, demi-largeur et dégâts maximaux.
export const obstacles = {
  barrier: { mass: 0.2, half: 1.2, harm: 11, loose: true },
  tyre: { mass: 0.13, half: 0.95, harm: 7, loose: true },
  cone: { mass: 0.008, half: 0.35, harm: 0, loose: true },
  rock: { mass: 1.15, half: 1.15, harm: 24 },
  hole: { half: 0.85, harm: 4 },
  oil: { half: 1.35, harm: 0 },
};

// Choc contre un obstacle situé à « off » mètres du centre de la voiture.
// Renvoie la perte de vitesse brute, avant application des dégâts.
export function strike(c, type, off) {
  const o = obstacles[type],
    { soft } = aidOf(c),
    mass = o.mass / (garage[c.kind]?.mass ?? 1);
  if (type === "oil") {
    c.slide = 0.6 + 0.6 * soft;
    c.spin = clamp(c.spin + (c.steer || (off > 0 ? -1 : 1)) * 2.6, -3.4, 3.4);
    return 0;
  }
  if (type === "hole") {
    const loss = c.v * 0.09 * soft;
    c.v -= loss;
    c.spin += off > 0 ? 0.7 : -0.7;
    return Math.max(2, loss);
  }
  const side = clamp(off / (o.half + HALF_W), -1, 1),
    loss =
      ((1.1 * c.v * mass) / (1 + mass)) *
      (1 - 0.55 * Math.abs(side)) *
      (0.5 + 0.5 * soft);
  c.v = Math.max(0, c.v - loss);
  // Un choc décalé dévie la voiture et la fait pivoter vers l’obstacle.
  c.dx -= side * loss * 0.32;
  c.spin = clamp(c.spin + side * loss * 0.13, -3.6, 3.6);
  return loss;
}