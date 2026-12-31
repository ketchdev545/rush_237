// Règles de la course : départ, objets, pouvoirs, dégâts, adversaires, arrivée.
import {
  clamp,
  curve,
  forkAhead,
  forks,
  gapX,
  half,
  lap,
  laps,
  length,
  settle,
  shift,
  wrap,
} from "./track.mjs";
import {
  aids,
  collide,
  cornerSpeed,
  drive,
  feels,
  garage,
  hold,
  obstacles,
  strike,
  HALF_L,
  HALF_W,
} from "./physics.mjs";
export * from "./track.mjs";
export {
  aids,
  drive,
  feels,
  garage,
  obstacles,
  HALF_L,
  HALF_W,
} from "./physics.mjs";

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
export const powers = ["Fusée", "Mine", "Onde", "Bouclier", "Turbo"];
export const hues = ["#ff543b", "#ff46a1", "#b991ff", "#29fcf5", "#ffcf43"];
export const TICK = 1 / 60;

// tempo : vitesse générale, pace : écart de vitesse des adversaires,
// push et ease : rattrapage, harm : dégâts subis par le joueur, miss : part
// d’obstacles mal vus, delay : temps moyen avant un tir, block : envie de
// fermer la porte au joueur, trap, pair et rows : probabilité d’un obstacle,
// d’un second à côté, et nombre de rangées entre deux lignes de pouvoirs.
export const levels = [
  {
    name: "Facile",
    tempo: 0.92,
    pace: -3.4,
    push: 3,
    ease: 3,
    harm: 0.55,
    miss: 0.14,
    delay: 7,
    block: 0,
    trap: 0.8,
    pair: 0.15,
    rows: 1,
  },
  {
    name: "Normal",
    tempo: 1,
    pace: -3.7,
    push: 3.5,
    ease: 3.2,
    harm: 0.6,
    miss: 0.07,
    delay: 4.5,
    block: 0.2,
    trap: 0.95,
    pair: 0.35,
    rows: 1,
  },
  {
    name: "Difficile",
    tempo: 1.07,
    pace: -3.4,
    push: 3.5,
    ease: 3,
    harm: 0.72,
    miss: 0.03,
    delay: 3,
    block: 0.45,
    trap: 0.9,
    pair: 0.45,
    rows: 2,
  },
  {
    name: "Expert",
    tempo: 1.14,
    pace: -2.8,
    push: 4,
    ease: 2.4,
    harm: 0.8,
    miss: 0.01,
    delay: 2.2,
    block: 0.7,
    trap: 1,
    pair: 0.6,
    rows: 2,
  },
];

export const danger = (o) => o.type !== "power" && o.type !== "boost";
export const position = (o, t) =>
  o.x +
  (o.type === "tyre" ? Math.sin(t * 1.6 + o.z) * (o.road ? 1.1 : 1.7) : 0);

const hazards = [
  "barrier",
  "barrier",
  "tyre",
  "rock",
  "oil",
  "hole",
  "cone",
  "cone",
];

// Objets posés sur la piste entre deux distances. Même graine, même tirage :
// le serveur et les joueurs obtiennent la même course sans échanger la liste.
export function generate({ seed, track = 0, level = 1 }, from, to, first = 0) {
  let n = (seed + from) >>> 0;
  const rand = () =>
      (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296,
    items = [],
    { trap, pair, rows } = levels[level] ?? levels[1];
  const add = (z, x, type, road, more) => {
    if (z < to - 25) items.push({ z, x, type, road, ...more });
  };
  const gifts = (z, road, lanes) => {
    for (const x of lanes)
      add(z, x, "power", road, { p: Math.floor(rand() * 5) });
  };
  // Le passage reste libre sur au moins la moitié de la largeur.
  const hurdles = (z, road, lanes, count) => {
    const col = Math.floor(rand() * lanes.length);
    for (let i = 0; i < count; i++) {
      const type = hazards[Math.floor(rand() * hazards.length)],
        x = lanes[(col + i) % lanes.length];
      if (type === "cone")
        for (let j = 0; j < 3; j++)
          add(z - 2 + j * 2, x - 0.9 + j * 0.9, type, road);
      else add(z, x, type, road);
    }
  };
  const wide = [-5.4, -1.8, 1.8, 5.4],
    slim = [-3.4, 0, 3.4];

  let z = from + 60;
  while (z < to - 30) {
    const base = Math.floor(z / lap) * lap,
      f = forks[track].find(
        (f) => z - base > f.from - 34 && z - base < f.to + 22,
      );
    if (f) {
      for (const road of [1, 2]) {
        const perk = f.perks[road - 1],
          a = base + f.from + 52,
          span = f.to - f.from - 104,
          spot = (u) => Math.round(a + span * u);
        if (perk === "boost") {
          for (const u of [0.02, 0.5, 0.95])
            add(spot(u), slim[Math.floor(rand() * 3)], "boost", road);
          if (rand() < trap) hurdles(spot(0.27), road, slim, 1);
          if (rand() < trap) hurdles(spot(0.74), road, slim, 1);
        } else if (perk === "stock") {
          gifts(spot(0.12), road, slim);
          if (rand() < trap) hurdles(spot(0.5), road, slim, 1);
          gifts(spot(0.85), road, slim);
        } else {
          gifts(spot(0.2), road, slim);
          add(spot(0.65), 0, "boost", road);
        }
      }
      z = base + f.to + 40;
      continue;
    }
    gifts(z, 0, wide);
    const next = forkAhead(track, z, 130),
      room = next ? next.from - wrap(z) : 999;
    if (room > 100) {
      for (let i = 0; i < rows; i++)
        if (rand() < trap)
          hurdles(z + 62 + i * 38, 0, wide, rand() < pair ? 2 : 1);
      if (rand() < 0.4) add(z + 30, wide[Math.floor(rand() * 4)], "boost", 0);
    }
    z += Math.floor(122 + rand() * 40);
  }
  return items
    .sort((a, b) => a.z - b.z || a.road - b.road || a.x - b.x)
    .map((o, i) => ({ id: first + i, ...o }));
}

const STRETCH = lap * 8;
export const supply = (s) => generate(s, 0, s.survival ? STRETCH : length);
// En survie, la piste se prolonge avant que le premier pilote n’arrive au bout.
export function extend(s) {
  if (!s.survival) return;
  s.reach ??= STRETCH;
  while (s.cars.some((c) => c.z > s.reach - 600 && !c.done)) {
    s.items.push(...generate(s, s.reach, s.reach + STRETCH, s.items.length));
    s.reach += STRETCH;
  }
}

// Indice du premier objet situé au-delà de z (recherche dichotomique).
export function seek(items, z) {
  let low = 0,
    high = items.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (items[mid].z <= z) low = mid + 1;
    else high = mid;
  }
  return low;
}

// setup : { kind, aid, feel }, soit la voiture, l’aide et la direction choisies.
export function pilot(id, name, color, bot = false, setup = {}) {
  const pick = (value, list, fallback) => (list[value] ? value : fallback);
  return {
    id,
    name,
    color,
    bot,
    kind: pick(setup.kind, garage, 0),
    aid: pick(setup.aid, aids, 1),
    feel: pick(setup.feel, feels, 1),
    road: 0,
    x: 0,
    z: 0,
    v: 0,
    dx: 0,
    yaw: 0,
    spin: 0,
    steer: 0,
    boost: 65,
    hp: 100,
    hit: 0,
    shield: 0,
    slide: 0,
    scrape: 0,
    stall: 0,
    turbo: 0,
    wave: 0,
    cd: 0,
    flash: 0,
    draft: 0,
    rev: 0,
    done: 0,
    nitro: false,
    brake: false,
    drift: false,
    stock: [],
    notice: "",
  };
}

export function start(players, track = 0, survival = false, level = 1) {
  const seed = Math.floor(Math.random() * 4294967296);
  return {
    seed,
    track,
    survival,
    level,
    tempo: levels[level].tempo,
    t: -3,
    end: false,
    items: supply({ seed, track, survival, level }),
    gone: {},
    shots: [],
    events: [],
    n: 0,
    cars: players.map((p, i) => ({
      ...pilot(p.id, p.name, p.color, p.bot, p),
      slot: i,
      x: ((i % 4) - 1.5) * 3.6,
      z: i >= 4 ? -7.5 : 0,
    })),
  };
}

export function ranking(s) {
  return [...s.cars].sort((a, b) => {
    const diff = (a.done || Infinity) - (b.done || Infinity);
    return (Number.isNaN(diff) ? 0 : s.survival ? -diff : diff) || b.z - a.z;
  });
}

function notify(c, text) {
  c.notice = text;
  c.flash = 1.1;
}

// Les évènements alimentent les effets, le son et les vibrations.
function emitter(s) {
  return (kind, c, power = 0, x = 0, z = 0, extra) =>
    s.events.push({
      n: ++s.n,
      t: s.t,
      kind,
      c: c.id,
      p: Math.round(power * 10) / 10,
      x: Math.round(x * 100) / 100,
      z: Math.round(z * 100) / 100,
      ...extra,
    });
}

function damage(s, c, amount, label, emit) {
  if (c.shield || c.done || amount < 0.5) return;
  // En survie les dégâts sont définitifs : ils sont adoucis d’autant.
  const scale =
    ((c.bot ? 0.8 : levels[s.level].harm) * (s.survival ? 0.5 : 1)) /
    garage[c.kind].armor;
  c.hp = Math.max(0, c.hp - amount * scale);
  if (label) notify(c, label);
  if (c.hp <= 0) wreck(s, c, emit);
}

// Voiture détruite : éliminée en survie, réparée en sprint.
function wreck(s, c, emit) {
  c.hp = 0;
  emit("wreck", c, 20);
  if (s.survival) {
    c.done = s.t;
    return;
  }
  c.hp = 100;
  c.v = Math.min(c.v, 4);
  c.shield = 3;
  c.stall = 1.1;
  notify(c, "Réparation");
}

function fire(s, c, index, emit) {
  if (c.cd || !Number.isInteger(index) || index < 0 || index >= c.stock.length)
    return;
  const [p] = c.stock.splice(index, 1);
  c.cd = 0.45;
  notify(c, powers[p]);
  emit("fire", c, 0, 0, 0, { w: p });
  if (p === 3) c.shield = 4;
  if (p === 4) c.turbo = 2.6;
  if (p === 2) {
    c.wave = 0.55;
    for (const b of s.cars) {
      const x = gapX(c, b),
        z = b.z - c.z,
        d = Math.hypot(x, z);
      if (b === c || b.done || b.shield || d >= 23) continue;
      const force = 1 - d / 34,
        side = x >= 0 ? 1 : -1;
      b.dx += side * 13 * force;
      b.spin = clamp(b.spin + side * 2.4 * force, -3.6, 3.6);
      b.v *= 1 - 0.32 * force;
      b.hit = 0.5;
      emit("boom", b, 12 * force, -side, 0, { w: 2 });
      damage(s, b, 18, "Onde de choc", emit);
    }
  }
  if (p <= 1) {
    const shot = {
      id: ++s.n,
      owner: c.id,
      x: c.x,
      z: c.z + (p ? -3.4 : 2.6),
      road: c.road,
      p,
      life: p ? 16 : 2.4,
    };
    settle(shot, s.track);
    s.shots.push(shot);
  }
}

// Pilotage automatique : anticipe les virages, contourne les obstacles,
// double, ramasse et utilise les pouvoirs au moment utile.
function autopilot(s, c, dt) {
  const level = levels[s.level] || levels[1],
    ahead = (d) => curve(s.track, c.z + d, c.road),
    k = ahead(c.v * 0.1);
  if (c.done)
    return { dir: hold(c, k, 0), brake: c.v > 17, nitro: false, fire: -1 };

  c.think = (c.think ?? 0) - dt;
  if (c.think <= 0 || c.lane === undefined) {
    c.think = 0.14 + Math.random() * 0.08;
    // Division en vue : chaque pilote choisit sa voie et s’y prépare.
    const split = c.road ? null : forkAhead(s.track, c.z, 85);
    if (split) c.way ??= Math.random() < 0.5 ? 1 : 2;
    else c.way = undefined;
    const reach = half(s.track, c.z + 12, c.road) - 2.2,
      from = seek(s.items, c.z + 3),
      chaser =
        c.bot &&
        s.cars.find(
          (b) =>
            !b.bot &&
            !b.done &&
            b.road === c.road &&
            c.z - b.z > 5 &&
            c.z - b.z < 30,
        );
    let best = Infinity;
    for (let i = 0; i <= 10; i++) {
      const x = reach * (i / 5 - 1);
      let cost =
        Math.abs(x - c.x) * 0.5 +
        Math.abs(x - ((c.color % 4) - 1.5) * (c.road ? 1.5 : 2.4)) * 0.12 -
        x * clamp(ahead(26) * 40, -0.5, 0.5);
      // Au départ, chacun garde sa ligne le temps que le peloton s’étire.
      if (s.t < 4) cost += 1.2 * Math.abs(x - ((c.slot % 4) - 1.5) * 3.6);
      if (split) cost += 5 * Math.abs(x - shift(c.way));
      for (let j = from; j < s.items.length; j++) {
        const o = s.items[j],
          far = o.z - c.z;
        if (far > 62) break;
        if (s.gone[o.id] || o.road !== c.road) continue;
        const gap = Math.abs(position(o, s.t + far / Math.max(20, c.v)) - x);
        if (o.type === "power") {
          if (c.stock.length < 3 && gap < 1.5) cost -= 1.1;
        } else if (o.type === "boost") {
          if (gap < 1.4) cost -= 1.6;
        } else if (
          gap < obstacles[o.type].half + 1.5 &&
          ((o.id * 7919 + c.color * 104729) % 1000) / 1000 > level.miss
        )
          cost += 13 * (1 - far / 90);
      }
      for (const b of s.cars) {
        const far = b.z - c.z,
          aside = Math.abs(far) < 6;
        if (b === c || b.done || far < -6 || far > 26) continue;
        if (!aside && b.v > c.v + 2) continue;
        // Ni dans la voiture de devant, ni dans celle d’à côté.
        const gap = Math.abs(c.x + gapX(c, b) - x);
        if (gap < 2.7) cost += aside ? 9 : 7 * (1 - far / 32);
      }
      // Un joueur arrive derrière : on se place devant lui.
      if (chaser)
        cost += level.block * 1.1 * Math.abs(c.x + gapX(c, chaser) - x);
      for (const shot of s.shots)
        if (
          shot.p &&
          shot.road === c.road &&
          shot.z > c.z &&
          shot.z < c.z + 45 &&
          Math.abs(shot.x - x) < 2.4
        )
          cost += 9;
      if (cost < best) {
        best = cost;
        c.lane = x;
      }
    }
  }

  // Freinage : vitesse tenable dans chaque virage à venir.
  let brake = false;
  for (let d = 0; d <= 84; d += 12) {
    const limit = cornerSpeed(c, ahead(d)) * (0.93 + s.level * 0.035);
    if (c.v > limit && c.v * c.v - limit * limit > 58 * d) brake = true;
  }

  // Écart avec le meilleur joueur : la course reste serrée sans être truquée.
  const human = s.cars.reduce(
    (z, b) => (!b.bot && !b.done ? Math.max(z, b.z) : z),
    -Infinity,
  );
  const gap = Number.isFinite(human) ? c.z - human : 0;
  c.pace = c.bot
    ? level.pace +
      ((c.color * 37) % 5) * 0.35 +
      clamp(-gap * 0.03, -level.ease, level.push)
    : -4;

  // Un pouvoir se déclenche quand il sert à quelque chose.
  let shot = -1;
  if (c.stock.length && s.t > (c.ready ?? 0)) {
    const near = (min, max, wide) =>
      s.cars.some(
        (b) =>
          b !== c &&
          !b.done &&
          b.z - c.z > min &&
          b.z - c.z < max &&
          Math.abs(gapX(c, b)) < wide,
      );
    const useful = [
      near(9, 105, 7),
      near(-38, -5, 6),
      near(-17, 17, 18),
      c.hp < 45 || s.shots.some((b) => !b.p && b.to === c.id),
      Math.abs(ahead(20)) < 0.008 && Math.abs(ahead(60)) < 0.013,
    ];
    shot = c.stock.findIndex((p) => useful[p]);
    if (shot < 0 && c.stock.length === 3 && s.t > (c.ready ?? 0) + 6) shot = 0;
    if (shot >= 0) c.ready = s.t + level.delay * (0.7 + Math.random() * 0.8);
  }
  return {
    dir: hold(c, k, clamp((c.lane - c.x) * 0.05, -0.2, 0.2)),
    brake,
    nitro:
      s.level > 0 &&
      !brake &&
      Math.abs(ahead(30)) < 0.004 + s.level * 0.003 &&
      c.boost > 30 - s.level * 8,
    fire: shot,
  };
}
// Un pas de simulation. inputs : { idPilote: { dir, brake, nitro, fire } }.
export function step(s, inputs, dt = TICK) {
  if (s.end) return;
  const emit = emitter(s),
    before = s.t;
  s.t += dt;
  while (s.events.length && s.events[0].t < s.t - 1.2) s.events.shift();
  if (s.t < 0) {
    // Départ canon : nitro enfoncé juste avant le feu vert.
    for (const c of s.cars) c.rev = inputs[c.id]?.nitro ? c.rev + dt : 0;
    return;
  }
  if (before < 0)
    for (const c of s.cars) {
      if (c.rev > 0 && c.rev < 0.65) {
        c.turbo = 1;
        notify(c, "Départ parfait");
      } else if (c.rev) {
        c.stall = 0.8;
        notify(c, "Patinage");
        emit("spin", c, 6);
      }
    }
  extend(s);

  const live = s.cars.filter((c) => !(s.survival && c.done));
  // Boucliers prioritaires pour les actions du même pas de simulation.
  for (const c of live) {
    const key = inputs[c.id];
    if (!c.done && key && c.stock[key.fire] === 3) {
      fire(s, c, key.fire, emit);
      key.fire = -1;
    }
  }
  for (const c of live) {
    const auto = c.bot || c.auto || c.done,
      input = auto ? autopilot(s, c, dt) : inputs[c.id] || {};
    if (!auto) c.pace = 0;
    if (input.fire >= 0 && !c.done) {
      fire(s, c, input.fire, emit);
      input.fire = -1;
    }
    // Aspiration derrière une voiture proche.
    const lead = live.some(
      (b) =>
        b !== c &&
        b.z - c.z > 5 &&
        b.z - c.z < 19 &&
        Math.abs(gapX(c, b)) < 1.6 &&
        b.v > 24,
    );
    c.draft = clamp(c.draft + (lead ? 1.1 : -2) * dt, 0, 1);

    const nose = c.z + HALF_L;
    drive(c, input, s, dt, (kind, car, power, x, z) => {
      emit(kind, car, power, x, z);
      if (c.done) return;
      car.hit = Math.max(car.hit, clamp(power * 0.028, 0.08, 0.45));
      if (power > 6)
        damage(s, car, Math.min(20, (power - 6) * 1.5), "Glissière", emit);
    });
    if (c.done) continue;
    touch(s, c, nose, emit);
    if (c.z >= lap && c.z - c.v * dt * 1.4 < lap && !c.split) {
      c.split = s.t;
      emit("lap", c);
      if (!s.survival && laps === 2) notify(c, "Dernier tour");
    }
    if (!s.survival && c.z >= length) {
      c.done = s.t;
      emit("finish", c);
    }
  }
  advance(s, dt, emit);

  // Survie : traîner derrière ne protège pas. Le dernier surchauffe dès 12 s et,
  // passé 45 s, tout le monde chauffe de plus en plus. Les pouvoirs ramassés
  // rendent un peu d’état.
  if (s.survival && s.t > 12) {
    const racers = live.filter((c) => !c.done),
      last = racers.reduce((a, b) => (b.z < a.z ? b : a), racers[0]);
    for (const c of racers) {
      const late = c === last && racers.length > 1;
      c.hp -= ((late ? 2.4 : 0) + Math.max(0, s.t - 45) * 0.022) * dt;
      if (late && !c.bot && !c.flash) notify(c, "Dernier : accélère !");
      if (c.hp <= 0) wreck(s, c, emit);
    }
  }

  // Deux passes : un choc peut pousser une voiture contre une troisième.
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < live.length; i++)
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i],
          b = live[j];
        if (Math.abs(a.z - b.z) > 5) continue;
        const forces = collide(a, b, emit);
        if (forces && forces[0] + forces[1] > 2.4)
          for (const [c, force] of [
            [a, forces[0]],
            [b, forces[1]],
          ]) {
            c.hit = Math.max(c.hit, clamp(force * 0.03, 0.08, 0.45));
            if (force > 3.5)
              damage(
                s,
                c,
                Math.min(17, (force - 3.5) * 1.35),
                "Collision",
                emit,
              );
          }
      }
  for (const c of live) {
    const edge = half(s.track, c.z, c.road) - HALF_W;
    c.x = clamp(c.x, -edge, edge);
  }

  const racing = s.cars.filter((c) => !c.done);
  if (
    s.survival
      ? racing.length <= 1 || !racing.some((c) => !c.bot)
      : !racing.length || s.cars.some((c) => c.done && s.t - c.done > 35)
  )
    s.end = true;
}

// Objets franchis par l’avant de la voiture pendant ce pas.
function touch(s, c, nose, emit) {
  const front = c.z + HALF_L;
  for (let i = seek(s.items, nose); i < s.items.length; i++) {
    const o = s.items[i];
    if (o.z > front) break;
    if (o.road !== c.road) continue;
    const off = position(o, s.t) - c.x;
    if (o.type === "boost") {
      if (Math.abs(off) > 2) continue;
      c.turbo = Math.max(c.turbo, 0.85);
      emit("boost", c);
      continue;
    }
    if (o.type === "power") {
      if (Math.abs(off) > 1.77) continue;
      if (c.stock.length < 3) {
        c.stock.push(o.p);
        if (s.survival) c.hp = Math.min(100, c.hp + 3);
        notify(c, "+ " + powers[o.p]);
        emit("pick", c, 0, 0, 0, { i: o.id, w: o.p });
        if (c.bot) c.ready = Math.max(c.ready ?? 0, s.t + 1.5);
      } else notify(c, "Stock plein");
      continue;
    }
    const kind = obstacles[o.type],
      reach = Math.cos(c.yaw) * HALF_W + Math.abs(Math.sin(c.yaw)) * 0.8;
    if (s.gone[o.id] || Math.abs(off) > kind.half + reach * 0.94) continue;
    if (o.type === "hole" && Math.abs(Math.abs(off) - 0.85) > 0.95) continue;
    const speed = c.v,
      loss = strike(c, o.type, off);
    if (kind.loose) s.gone[o.id] = 1;
    emit(
      "crash",
      c,
      Math.max(loss, o.type === "cone" ? 1 : 2),
      clamp(off, -1, 1),
      HALF_L,
      {
        i: o.id,
        w: o.type,
      },
    );
    if (o.type === "cone") continue;
    c.hit = Math.max(c.hit, clamp(loss * 0.03, 0.12, 0.5));
    if (kind.harm)
      damage(
        s,
        c,
        kind.harm * clamp(speed / 48, 0.25, 1.15),
        o.type === "hole" ? "Nid-de-poule" : "Impact",
        emit,
      );
    if (o.type === "oil") notify(c, "Flaque d’huile");
  }
}

// Fusées et mines.
function advance(s, dt, emit) {
  for (const shot of s.shots) {
    shot.life -= dt;
    const rivals = s.cars.filter((c) => !c.done && c.id !== shot.owner);
    if (!shot.p) {
      const ahead = rivals
          .filter((c) => c.z >= shot.z - 1 && c.z < shot.z + 135)
          .sort((a, b) => a.z - b.z),
        target = ahead.find((c) => Number.isFinite(gapX(shot, c)));
      shot.to = target?.id;
      if (target) shot.x += clamp(gapX(shot, target), -20 * dt, 20 * dt);
      shot.z += 99 * dt;
      settle(shot, s.track);
    }
    const victim = rivals.find(
      (c) => Math.abs(c.z - shot.z) < 2.7 && Math.abs(gapX(shot, c)) < 1.9,
    );
    if (!victim) continue;
    shot.life = 0;
    const owner = s.cars.find((c) => c.id === shot.owner),
      side = gapX(shot, victim) > 0 ? 1 : -1;
    if (owner)
      notify(owner, victim.shield ? "Tir bloqué" : "Touché • " + victim.name);
    emit(
      "boom",
      victim,
      victim.shield ? 5 : 18,
      -side * 0.6,
      shot.p ? 0 : -HALF_L,
      {
        w: shot.p,
      },
    );
    if (victim.shield) continue;
    victim.v *= shot.p ? 0.58 : 0.66;
    victim.dx += side * 7;
    victim.spin = clamp(victim.spin + side * 3.1, -3.6, 3.6);
    victim.hit = 0.5;
    damage(s, victim, 24, shot.p ? "Mine" : "Fusée", emit);
  }
  s.shots = s.shots.filter((o) => o.life > 0);
}

// Termine la course en accéléré une fois le joueur arrivé.
export function finish(s) {
  for (let i = 0; i < 60 * 240 && !s.end; i++) step(s, {}, TICK);
}

// Médaille d’après la place et la difficulté : 3 or, 2 argent, 1 bronze.
export const medal = (place) => Math.max(0, 4 - place);