export const tracks = ["Kribi Sunset", "Douala Neon", "Yaoundé Gold"];
export const paints = [
  "#c2ff30",
  "#ff395b",
  "#34deff",
  "#ad7aff",
  "#ff982e",
  "#ecf5ff",
  "#ff67ca",
  "#30ef9b",
];
export const lap = 1600,
  length = lap * 2;
export const powers = ["Fusée", "Mine", "Onde", "Bouclier", "Turbo"];
export const hues = ["#ff543b", "#ff46a1", "#b991ff", "#29fcf5", "#ffcf43"];
export const symbols = ["➤", "✹", "◎", "⬡", "ϟ"];
const clamp = (x, l, h) => Math.max(l, Math.min(x, h));
export const wrap = (z) => ((z % lap) + lap) % lap;
export const angle = (x) => Math.atan2(Math.sin(x), Math.cos(x));
// Reparamétrage par longueur d’arc. Une unité de piste correspond à un mètre.
function circuit(t) {
  const raw = [];
  let d = 0;
  for (let i = 0; i <= 4096; i++) {
    let a = (i * Math.PI) / 2048 + 0.28;
    let r =
      1 +
      0.22 * Math.cos((t + 3) * a) +
      0.107 * Math.sin((6 - t) * a + 0.7) +
      0.043 * Math.cos(8 * a + 1);
    let x = r * Math.cos(a) * (1.22 - t * 0.1),
      y = r * Math.sin(a);
    if (i) d += Math.hypot(x - raw[i - 1].x, y - raw[i - 1].y);
    raw.push({ x, y, d });
  }
  let list = [],
    j = 1;
  for (let i = 0; i < lap; i++) {
    let u = (i * d) / lap;
    while (raw[j].d < u) j++;
    let a = raw[j - 1],
      b = raw[j],
      p = (u - a.d) / (b.d - a.d);
    list.push({
      x: ((a.x + (b.x - a.x) * p) * lap) / d,
      y: ((a.y + (b.y - a.y) * p) * lap) / d,
      h: 5 * Math.sin((i * Math.PI) / 400) + 3 * Math.sin((i * Math.PI) / 160),
    });
  }
  for (let i = 0; i < lap; i++) {
    let a = list[wrap(i - 2)],
      b = list[wrap(i + 2)];
    list[i].a = Math.atan2(b.x - a.x, b.y - a.y);
  }
  for (let i = 0; i < lap; i++)
    list[i].k = angle(list[wrap(i + 3)].a - list[wrap(i - 3)].a) / 6;
  return list;
}
export const paths = [0, 1, 2].map(circuit);
export function at(t, z, x = 0) {
  let i = Math.floor(z),
    p = z - i,
    l = paths[t],
    a = l[wrap(i)],
    b = l[wrap(i + 1)],
    yaw = a.a + angle(b.a - a.a) * p;
  return {
    x: a.x + (b.x - a.x) * p + x * Math.cos(yaw),
    y: a.h + (b.h - a.h) * p,
    z: -(a.y + (b.y - a.y) * p - x * Math.sin(yaw)),
    yaw,
    k: a.k,
  };
}
export const danger = (o) => o.type !== "power";
export const position = (o, t) =>
  o.x + (o.type === "tyre" ? Math.sin(t * 2 + o.z) * 2 : 0);
export function generate(seed, limit) {
  let n = seed >>> 0;
  const rand = () =>
    (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
  let items = [];
  for (let z = 50; z < limit - 30; z += Math.floor(108 + rand() * 38)) {
    for (let x of [-5.4, -1.8, 1.8, 5.4])
      items.push({ z, x, type: "power", p: Math.floor(rand() * 5) });
    let col = Math.floor(rand() * 4);
    for (let i = 0; i < (rand() < 0.4 ? 2 : 1); i++)
      items.push({
        z: z + 64,
        x: -5.4 + 3.6 * ((col + i) % 4),
        type: ["barrier", "oil", "tyre", "rock"][Math.floor(rand() * 4)],
      });
  }
  return items;
}
export function pilot(id, name, color, bot = false) {
  return {
    id,
    name,
    color,
    bot,
    x: 0,
    z: 0,
    v: 0,
    dx: 0,
    yaw: 0,
    boost: 65,
    hp: 100,
    hit: 0,
    shield: 0,
    slide: 0,
    done: 0,
    nitro: false,
    stock: [],
    cd: 0,
    turbo: 0,
    notice: "",
    flash: 0,
    wave: 0,
    steer: 0,
  };
}
export function start(players, track = 0, survival = false) {
  const seed = Math.floor(Math.random() * 4294967296);
  return {
    seed,
    track,
    survival,
    t: -3,
    end: false,
    items: generate(seed, survival ? 12000 : length),
    shots: [],
    cars: players.map((p, i) => ({
      ...pilot(p.id, p.name, p.color, p.bot),
      x: ((i % 4) - 1.5) * 3.6,
      z: i >= 4 ? -7 : 0,
    })),
  };
}
export function ranking(s) {
  return [...s.cars].sort((a, b) => {
    let diff = (a.done || Infinity) - (b.done || Infinity);
    return (s.survival ? -diff : diff) || b.z - a.z;
  });
}
function notify(c, text) {
  c.notice = text;
  c.flash = 1.05;
}
function damage(s, c, n, label, push) {
  if (c.shield || c.done) return;
  c.hp = Math.max(0, c.hp - n);
  c.v *= 0.64;
  c.hit = 0.38;
  c.dx += push;
  notify(c, label);
  if (c.hp <= 0) {
    if (s.survival) c.done = s.t;
    else {
      c.hp = 100;
      c.v = 3;
      c.shield = 3;
      notify(c, "Réparation");
    }
  }
}
function fire(s, c, index) {
  if (c.cd || !Number.isInteger(index) || index < 0 || index >= c.stock.length)
    return;
  let [p] = c.stock.splice(index, 1);
  c.cd = 0.45;
  notify(c, powers[p]);
  if (p === 3) c.shield = 4;
  if (p === 4) c.turbo = 2.6;
  if (p === 2) {
    c.wave = 0.55;
    for (let b of s.cars)
      if (b !== c && Math.hypot(b.x - c.x, b.z - c.z) < 23)
        damage(s, b, 18, "Onde de choc", b.x >= c.x ? 14 : -14);
  }
  if (p <= 1)
    s.shots.push({
      owner: c.id,
      x: c.x,
      z: c.z + (p ? -3 : 2),
      p,
      life: p ? 16 : 2.4,
    });
}
function ai(s, c, k) {
  const obstacle = s.items.find(
    (o) =>
      o.z > c.z && o.z < c.z + 47 && danger(o) && Math.abs(o.x - c.x) < 2.4,
  );
  let target = obstacle
    ? obstacle.x + (obstacle.x >= 0 ? -3.8 : 3.8)
    : ((c.color % 4) - 1.5) * 3.2;
  let diff = target - c.x;
  return {
    dir: clamp(k * c.v * 0.75 + diff * 0.12 - c.yaw * 1.1, -1, 1),
    brake: Math.abs(k) > 0.016 && c.v > 33,
    nitro: Math.abs(k) < 0.004 && c.boost > 10,
    fire: c.stock.length && s.t > c.nextFire ? 0 : -1,
  };
}
export function step(s, inputs, dt) {
  if (s.end) return;
  s.t += dt;
  if (s.t < 0) return;
  if (
    s.survival &&
    s.cars.some((c) => c.z > s.items.at(-1).z - 500 && !c.done)
  ) {
    let last = s.items.at(-1).z;
    s.items.push(
      ...generate(s.seed + last, 12000).map((o) => ({ ...o, z: o.z + last })),
    );
  }
  // Boucliers prioritaires pour les actions du même pas de simulation.
  for (let c of s.cars) {
    let key = inputs[c.id];
    if (!c.done && key && c.stock[key.fire] === 3) {
      fire(s, c, key.fire);
      key.fire = -1;
    }
  }
  for (let c of s.cars) {
    if (c.done) continue;
    let curvature = paths[s.track][wrap(Math.floor(c.z))].k;
    let k = c.bot ? ai(s, c, curvature) : inputs[c.id] || {};
    for (let a of ["hit", "shield", "slide", "cd", "turbo", "flash", "wave"])
      c[a] = Math.max(0, c[a] - dt);
    if (k.fire >= 0) {
      fire(s, c, k.fire);
      k.fire = -1;
      if (c.bot) c.nextFire = s.t + 3.4 + c.color * 0.3;
    }
    let drift = k.brake && k.dir && c.v > 23;
    c.nitro = !!(c.turbo || (k.nitro && c.boost > 0)) && !c.hit;
    c.boost = clamp(
      c.boost + dt * (c.nitro && !c.turbo ? -30 : drift ? 19 : 1.6),
      0,
      100,
    );
    let max =
      (s.survival ? Math.min(72, 40 + s.t * 0.31) : 54) +
      (c.nitro ? 21 : 0) -
      (c.bot ? 5 : 0);
    if (k.brake) max = drift ? 27 : 13;
    c.v += clamp(max - c.v, -34 * dt, (c.nitro ? 32 : c.bot ? 13 : 15) * dt);
    c.steer += ((k.dir || 0) - c.steer) * Math.min(1, dt * 9);
    // Cap relatif à la tangente, inertie latérale, dérive et correction de rayon.
    let turn = c.steer * (drift ? 1.42 : 1.02) * Math.min(1, c.v / 11);
    let travel =
      (c.v * Math.cos(c.yaw)) / clamp(1 - c.x * curvature, 0.72, 1.32);
    c.yaw = clamp(
      c.yaw + dt * (turn - curvature * travel - 1.95 * c.yaw),
      -0.74,
      0.74,
    );
    c.dx += (Math.sin(c.yaw) * c.v - c.dx) * dt * (drift || c.slide ? 3.5 : 9);
    c.x += dt * c.dx;
    if (Math.abs(c.x) > 7.1) {
      let sign = Math.sign(c.x);
      if (Math.abs(c.dx) > 4 && !c.hit) {
        damage(s, c, 6, "Glissière", 0);
      }
      c.x = sign * 7.09;
      c.dx = -sign * 3;
      c.yaw = -sign * 0.08;
      c.v *= 0.69;
    }
    let before = c.z;
    c.z += travel * dt;
    for (let o of s.items) {
      if (o.z <= before || o.z > c.z || Math.abs(c.x - position(o, s.t)) > 1.77)
        continue;
      if (o.type === "power") {
        if (c.stock.length < 3) {
          c.stock.push(o.p);
          notify(c, "+ " + powers[o.p]);
          if (c.bot && !c.nextFire) c.nextFire = s.t + 2 + c.color * 0.55;
        } else notify(c, "Stock plein");
      } else if (!c.shield) {
        damage(s, c, 18, "Impact", c.x > o.x ? 5 : -5);
        if (o.type === "oil") {
          c.slide = 1.25;
          c.yaw = 0.56;
        }
      }
    }
    if (!s.survival && c.z >= length) c.done = s.t;
  }
  for (let shot of s.shots) {
    shot.life -= dt;
    let rivals = s.cars.filter((c) => !c.done && c.id !== shot.owner);
    if (!shot.p) {
      let target = rivals
        .filter((c) => c.z >= shot.z - 1 && c.z < shot.z + 135)
        .sort((a, b) => a.z - b.z)[0];
      if (target) shot.x += clamp(target.x - shot.x, -20 * dt, 20 * dt);
      shot.z += 99 * dt;
    }
    let victim = rivals.find(
      (c) => Math.abs(c.z - shot.z) < 2.7 && Math.abs(c.x - shot.x) < 1.9,
    );
    if (victim) {
      let owner = s.cars.find((c) => c.id === shot.owner);
      if (owner)
        notify(owner, victim.shield ? "Tir bloqué" : "Impact • " + victim.name);
      damage(
        s,
        victim,
        24,
        shot.p ? "Mine" : "Fusée",
        victim.x > shot.x ? 9 : -9,
      );
      shot.life = 0;
    }
  }
  s.shots = s.shots.filter((o) => o.life > 0);
  let live = s.cars.filter((c) => !c.done);
  for (let i = 0; i < live.length; i++)
    for (let b of live.slice(i + 1)) {
      let a = live[i],
        x = b.x - a.x,
        z = b.z - a.z;
      if (Math.abs(x) >= 2.08 || Math.abs(z) >= 4.45) continue;
      if (2.08 - Math.abs(x) < 4.45 - Math.abs(z)) {
        let sign = x >= 0 ? 1 : -1,
          d = (2.09 - Math.abs(x)) * 0.5;
        a.x -= d * sign;
        b.x += d * sign;
        let impulse = Math.max(0, (a.dx - b.dx) * sign) * 0.78;
        a.dx -= sign * impulse;
        b.dx += sign * impulse;
        if (impulse > 4) {
          a.hit = b.hit = 0.16;
        }
      } else {
        let sign = z >= 0 ? 1 : -1,
          d = (4.46 - Math.abs(z)) * 0.5;
        a.z -= sign * d;
        b.z += sign * d;
        let impulse = Math.max(0, (a.v - b.v) * sign) * 0.77;
        a.v -= sign * impulse;
        b.v += sign * impulse;
        if (impulse > 3) a.hit = b.hit = 0.2;
      }
    }
  if (s.survival ? live.length <= 1 || !live.some((c) => !c.bot) : !live.length)
    s.end = true;
  if (!s.survival && s.cars.some((c) => c.done && s.t - c.done > 35))
    s.end = true;
}
