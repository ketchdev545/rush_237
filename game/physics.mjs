// Dynamique d’une voiture et résolution des chocs.
//
// Repère de piste : x en travers (vers la droite), z vers l’avant.
//   v    vitesse le long du capot        dx   vitesse latérale sur la piste
//   yaw  cap par rapport à la piste      spin rotation subie après un choc
import { clamp, curve, paths, wrap, RAIL } from "./track.mjs";

export const HALF_W = 1.02;
export const HALF_L = 2.22;
const INERTIA = 2.9; // moment d’inertie divisé par la masse
const MAX_YAW = 1.05;

export const TOP_SPEED = 57;
const NITRO_SPEED = 20;

export const cornerSpeed = (k) => 0.98 / Math.max(0.001, Math.abs(k));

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

  const node = paths[s.track][wrap(Math.floor(c.z))],
    k = node.k,
    dir = clamp(input.dir || 0, -1, 1),
    drift = !!(input.brake && Math.abs(dir) > 0.3 && c.v > 21);
  c.brake = !!input.brake;
  c.drift = drift;
  c.nitro =
    !!(c.turbo || (input.nitro && c.boost > 0)) && !c.stall && c.hit < 0.25;
  c.boost = clamp(
    c.boost + dt * (c.nitro && !c.turbo ? -28 : drift ? 21 : 1.8),
    0,
    100,
  );

  // Moteur : couple fort à bas régime, qui s’épuise vers la vitesse maximale.
  const top =
    (s.survival ? Math.min(74, 42 + Math.max(0, s.t) * 0.3) : TOP_SPEED) +
    (c.nitro ? NITRO_SPEED : 0) +
    (c.draft || 0) * 4.5 +
    (c.pace || 0);
  let accel;
  if (input.brake) {
    const floor = drift ? 26 : 9;
    accel = c.v > floor ? (drift ? -21 : -36) : 7;
  } else {
    const ratio = c.v / top;
    accel =
      ratio < 1
        ? (c.nitro ? 34 : 21) * (1 - ratio ** 2.2) + 0.6
        : -11 * (ratio - 1) - 5;
    if (c.stall) accel *= 0.25;
  }
  accel -= node.slope * 6;
  c.v = Math.max(0, c.v + accel * dt);

  // Direction : la réponse est vive à basse vitesse, plus lourde à haute vitesse.
  c.steer +=
    (dir - c.steer) * Math.min(1, dt * (10.5 - Math.min(3.5, c.v / 20)));
  const control = 1 - 0.55 * Math.min(1, c.hit / 0.5);
  const turn =
    c.steer * (drift ? 1.46 : 1.04) * Math.min(1, c.v / 11) * control;
  const travel = (c.v * Math.cos(c.yaw)) / clamp(1 - c.x * k, 0.72, 1.32);
  c.spin *= Math.exp(-dt * (c.slide ? 1.5 : 3.6));
  c.yaw += dt * (turn - k * travel - 1.95 * c.yaw + c.spin);
  if (Math.abs(c.yaw) > MAX_YAW) {
    c.yaw = Math.sign(c.yaw) * MAX_YAW;
    c.spin *= 0.5;
  }

  // Adhérence : la vitesse latérale rejoint plus ou moins vite le cap.
  const grip = c.slide ? 2.2 : drift ? 3.5 : c.hit ? 5.2 : 9;
  c.dx += (Math.sin(c.yaw) * c.v - c.dx) * Math.min(1, dt * grip);
  c.x += c.dx * dt;
  c.z += travel * dt;
  rail(c, dt, emit);
}

// Contact avec la glissière. Le coin de la voiture le plus proche touche le
// premier, ce qui la fait pivoter. La violence dépend de l’angle d’arrivée.
function rail(c, dt, emit) {
  const side = Math.sign(c.x),
    reach = Math.cos(c.yaw) * HALF_W + Math.abs(Math.sin(c.yaw)) * HALF_L,
    limit = RAIL - reach;
  if (Math.abs(c.x) <= limit) return;
  c.x = side * limit;
  const nose = Math.abs(c.yaw) < 0.03 ? 0 : c.yaw * side > 0 ? 1 : -1,
    rz = nose * HALF_L * Math.cos(c.yaw),
    speed = (c.dx + c.spin * rz) * side;
  c.scrape = 0.12;
  c.v = Math.max(0, c.v - Math.max(0, c.v - 14) * 0.42 * dt);
  if (speed <= 0) return;
  const j = ((speed > 3 ? 1.32 : 1) * speed) / (1 + (rz * rz) / INERTIA);
  c.dx -= side * j;
  c.spin = clamp(c.spin - (side * j * rz) / INERTIA, -4, 4);
  // Le cap se réaligne en partie sur la tôle.
  c.yaw *= 1 - Math.min(0.4, speed * 0.03);
  c.v = Math.max(0, c.v - 0.55 * j);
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
// frottement et mise en rotation. Renvoie la violence du choc ou 0.
export function collide(a, b, emit = () => {}) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  if (Math.abs(dz) > 5 || Math.abs(dx) > 5) return 0;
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
      if (over <= 0) return 0;
      if (over < depth) {
        depth = over;
        const sign = gap >= 0 ? 1 : -1;
        nx = ax * sign;
        nz = az * sign;
        owner = c;
      }
    }
  }
  // Séparation des deux voitures, moitié chacune.
  a.x -= nx * depth * 0.5;
  b.x += nx * depth * 0.5;
  a.z -= nz * depth * 0.5;
  b.z += nz * depth * 0.5;

  // Point de contact, relatif au centre de chaque voiture.
  const tip = owner === a ? support(b, -nx, -nz) : support(a, nx, nz),
    ra = owner === a ? { x: b.x - a.x + tip.x, z: b.z - a.z + tip.z } : tip,
    rb = owner === a ? tip : { x: a.x - b.x + tip.x, z: a.z - b.z + tip.z };
  const speed = (c, r) => [
    c.dx + c.spin * r.z,
    c.v * Math.cos(c.yaw) - c.spin * r.x,
  ];
  const [ax, az] = speed(a, ra),
    [bx, bz] = speed(b, rb),
    vx = bx - ax,
    vz = bz - az,
    closing = -(vx * nx + vz * nz);
  if (closing <= 0) return 0;
  const lever = (r, x, z) => x * r.z - z * r.x,
    la = lever(ra, nx, nz),
    lb = lever(rb, nx, nz),
    j =
      ((closing > 6 ? 1.22 : 1.4) * closing) /
      (2 + (la * la + lb * lb) / INERTIA);
  // Frottement des tôles, perpendiculaire au choc.
  const tx = -nz,
    tz = nx,
    slip = vx * tx + vz * tz,
    ta = lever(ra, tx, tz),
    tb = lever(rb, tx, tz),
    f = clamp(-slip / (2 + (ta * ta + tb * tb) / INERTIA), -0.32 * j, 0.32 * j);
  const push = (c, sign, r) => {
    const px = sign * (nx * j + tx * f),
      pz = sign * (nz * j + tz * f);
    c.dx += px;
    c.v = Math.max(0, c.v + pz / Math.max(0.5, Math.cos(c.yaw)));
    c.spin = clamp(c.spin + lever(r, px, pz) / INERTIA, -4.2, 4.2);
  };
  push(a, -1, ra);
  push(b, 1, rb);
  if (j > 1.2)
    for (const [c, r] of [
      [a, ra],
      [b, rb],
    ]) {
      const s = Math.sin(c.yaw),
        o = Math.cos(c.yaw);
      emit(
        "hit",
        c,
        j,
        clamp(r.x * o - r.z * s, -HALF_W, HALF_W),
        clamp(r.x * s + r.z * o, -HALF_L, HALF_L),
      );
    }
  return j;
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
  const o = obstacles[type];
  if (type === "oil") {
    c.slide = 1.25;
    c.spin = clamp(c.spin + (c.steer || (off > 0 ? -1 : 1)) * 2.6, -3.4, 3.4);
    return 0;
  }
  if (type === "hole") {
    const loss = c.v * 0.09;
    c.v -= loss;
    c.spin += off > 0 ? 0.7 : -0.7;
    return Math.max(2, loss);
  }
  const side = clamp(off / (o.half + HALF_W), -1, 1),
    loss = ((1.1 * c.v * o.mass) / (1 + o.mass)) * (1 - 0.55 * Math.abs(side));
  c.v = Math.max(0, c.v - loss);
  // Un choc décalé dévie la voiture et la fait pivoter vers l’obstacle.
  c.dx -= side * loss * 0.32;
  c.spin = clamp(c.spin + side * loss * 0.13, -3.6, 3.6);
  return loss;
}
export { curve };
