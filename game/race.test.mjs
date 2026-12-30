import test from "node:test";
import assert from "node:assert/strict";
import {
  start,
  step,
  finish,
  generate,
  pilot,
  ranking,
  at,
  danger,
  forkAt,
  forks,
  garage,
  half,
  length,
  shift,
  tracks,
  RAIL,
} from "./race.mjs";
import { decode, encode, full } from "./net.mjs";
import { Room } from "./room.mjs";

const race = (survival = false) => {
  const s = start(
    [
      pilot("a", "A", 0, false, { aid: 0 }),
      pilot("b", "B", 1, false, { aid: 0 }),
    ],
    0,
    survival,
  );
  s.t = 1;
  s.items = [{ id: 0, z: 1e6, x: 0, type: "cone", road: 0 }];
  s.cars[0].x = -3;
  s.cars[1].x = 3;
  return s;
};
const tick = (s, n = 1, keys = {}) => {
  for (let i = 0; i < n && !s.end; i++) step(s, keys);
};
const seen = (s, kind, id) =>
  s.events.some((e) => e.kind === kind && (!id || e.c === id));

test("Même tirage pour une partie, passage libre sur chaque voie", () => {
  for (const track of tracks.keys())
    for (const seed of [237, 238, 239]) {
      const race = { seed, track, level: 2 },
        items = generate(race, 0, 3200);
      assert.deepEqual(items, generate(race, 0, 3200));
      assert.equal(new Set(items.map((i) => i.id)).size, items.length);
      for (const item of items) {
        const fork = forkAt(track, item.z);
        assert.equal(!!fork, item.road > 0, `objet mal placé à ${item.z}`);
        assert.ok(Math.abs(item.x) < half(track, item.z, item.road) - 1);
      }
      for (const item of items.filter(danger)) {
        const lanes = new Set(
          items
            .filter(
              (i) =>
                danger(i) && i.road === item.road && Math.abs(i.z - item.z) < 5,
            )
            .map((i) => Math.round(item.road ? i.x / 3.4 : (i.x + 5.4) / 3.6)),
        );
        assert.ok(lanes.size <= (item.road ? 1 : 2));
      }
    }
});

test("Routes divisées : raccords continus, choix par la position", () => {
  for (const track of tracks.keys())
    for (const f of forks[track])
      for (const road of [1, 2]) {
        const jump = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
        assert.ok(
          jump(
            at(track, f.from - 0.01, shift(road)),
            at(track, f.from + 0.01, 0, road),
          ) < 0.1,
        );
        assert.ok(
          jump(
            at(track, f.to - 0.01, 0, road),
            at(track, f.to + 0.01, shift(road)),
          ) < 0.1,
        );
        const s = race();
        s.track = track;
        s.cars[1].z = -300;
        Object.assign(s.cars[0], { z: f.from - 6, x: shift(road), v: 40 });
        tick(s, 30);
        assert.equal(s.cars[0].road, road);
        while (s.cars[0].z < f.to + 5) tick(s);
        assert.equal(s.cars[0].road, 0);
      }
});

test("Deux voitures sur deux voies différentes ne se touchent pas", () => {
  const s = race(),
    f = forks[0][0];
  Object.assign(s.cars[0], { z: f.from + 90, x: 0, road: 1, v: 40 });
  Object.assign(s.cars[1], { z: f.from + 90, x: 0, road: 2, v: 40 });
  tick(s, 30);
  assert.ok(!seen(s, "hit"));
});

test("Conduite assistée : la voiture suit la route sans toucher au volant", () => {
  for (const track of tracks.keys()) {
    const s = start([pilot("a", "A", 0), pilot("b", "B", 1)], track);
    s.items = [{ id: 0, z: 1e6, x: 0, type: "cone", road: 0 }];
    s.cars[1].z = -500;
    let scraped = 0;
    while (s.cars[0].z < 1600) {
      step(s, {});
      if (s.cars[0].scrape) scraped++;
      assert.ok(s.t < 60);
    }
    assert.ok(scraped < 60, `${tracks[track]} : ${scraped} images au contact`);
  }
});

test("Chaque voiture a ses qualités, le 4x4 bouscule le prototype", () => {
  const run = (kind) => {
    const s = race();
    s.cars[0].kind = kind;
    s.cars[1].z = -500;
    tick(s, 900);
    return s.cars[0].z;
  };
  const times = garage.map((_, i) => run(i));
  assert.ok(Math.max(...times) / Math.min(...times) < 1.1);
  const s = race(),
    [a, b] = s.cars;
  Object.assign(a, { x: 0, v: 40, kind: 2 });
  Object.assign(b, { x: 0, z: 4.3, v: 12, kind: 3 });
  tick(s);
  assert.ok(b.v - 12 > 40 - a.v);
});

test("Deux tours et ordre d’arrivée", () => {
  const s = race();
  s.cars[0].z = length - 20;
  s.cars[1].z = length - 10;
  tick(s, 300);
  assert.ok(s.end);
  assert.equal(ranking(s)[0].id, "b");
  assert.ok(seen(s, "finish"));
});

test("Fin de course accélérée après l’arrivée du joueur", () => {
  const s = start([pilot("a", "A", 0), pilot("x", "Bot", 1, true)]);
  s.t = 60;
  s.cars[0].z = length - 1;
  s.cars[0].v = 40;
  s.cars[1].z = length - 400;
  tick(s, 10);
  assert.ok(s.cars[0].done && !s.end);
  finish(s);
  assert.ok(s.end && s.cars[1].done > s.cars[0].done);
});

test("Choc arrière : la vitesse passe d’une voiture à l’autre", () => {
  const s = race(),
    [a, b] = s.cars;
  Object.assign(a, { x: 0, v: 40 });
  Object.assign(b, { x: 0, z: 4.3, v: 12 });
  tick(s);
  assert.ok(b.v > 24 && a.v < 30, `${a.v} ${b.v}`);
  assert.ok(seen(s, "hit", "a") && seen(s, "hit", "b"));
  assert.ok(a.hp < 100 && b.hp < 100);
});

test("Choc latéral : poussée, et tête-à-queue si le contact est décalé", () => {
  let s = race(),
    [a, b] = s.cars;
  Object.assign(a, { x: 0, dx: 10, v: 30 });
  Object.assign(b, { x: 2, dx: 0, v: 30 });
  tick(s);
  assert.ok(b.dx > 3 && b.x - a.x > 2);
  assert.ok(Math.abs(b.spin) < 0.6, "contact centré");
  s = race();
  [a, b] = s.cars;
  Object.assign(a, { x: 0, z: 0, dx: 10, v: 30 });
  Object.assign(b, { x: 2, z: 3.4, dx: 0, v: 30 });
  tick(s);
  assert.ok(b.spin > 0.8 || b.spin < -0.8, "contact sur l’arrière " + b.spin);
});

test("Glissière : un effleurement coûte peu, un choc frontal coûte cher", () => {
  const crash = (yaw) => {
    const s = race(),
      a = s.cars[0];
    Object.assign(a, { x: 6.6, z: 60, v: 45, yaw, dx: Math.sin(yaw) * 45 });
    s.cars[1].z = -200;
    tick(s, 20);
    assert.ok(Math.abs(a.x) < RAIL);
    return a;
  };
  const light = crash(0.06),
    hard = crash(0.7);
  assert.ok(light.v > hard.v + 6, `${light.v} ${hard.v}`);
  assert.ok(light.hp > 97 && hard.hp < 95, `${light.hp} ${hard.hp}`);
});

test("Obstacles : la barrière vole, le rocher arrête, le cône ne coûte rien", () => {
  const run = (type) => {
    const s = race(),
      a = s.cars[0];
    a.v = 48;
    a.z = 400;
    s.items = [{ id: 7, z: 403, x: a.x, type, road: 0 }];
    s.items.push({ id: 8, z: 1e6, x: 0, type: "cone", road: 0 });
    tick(s, 3);
    assert.ok(seen(s, "crash", "a"), type);
    return { v: a.v, hp: a.hp, gone: !!s.gone[7] };
  };
  const wall = run("barrier"),
    rock = run("rock"),
    cone = run("cone");
  assert.ok(wall.gone && cone.gone && !rock.gone);
  assert.ok(rock.v < wall.v - 8 && wall.v < cone.v);
  assert.ok(rock.hp < wall.hp && cone.hp === 100);
});

test("Élimination définitive en survie, réparation en sprint", () => {
  for (const survival of [true, false]) {
    const s = race(survival),
      a = s.cars[0];
    a.hp = 2;
    a.v = 48;
    s.items = [
      { id: 1, z: 3, x: a.x, type: "rock", road: 0 },
      { id: 2, z: 1e6, x: 0, type: "cone", road: 0 },
    ];
    tick(s, 20);
    assert.ok(seen(s, "wreck", "a"));
    if (survival) {
      assert.ok(s.end && a.done);
      assert.equal(ranking(s)[0].id, "b");
    } else assert.ok(!a.done && a.hp === 100 && a.shield > 0);
  }
});

test("Stock limité à trois, sélection et usage unique", () => {
  const s = race(),
    a = s.cars[0];
  a.v = 20;
  s.items = [3, 4, 5, 6].map((z, p) => ({
    id: p,
    x: a.x,
    z,
    type: "power",
    p,
    road: 0,
  }));
  s.items.push({ id: 9, z: 1e6, x: 0, type: "cone", road: 0 });
  tick(s, 40);
  assert.deepEqual(a.stock, [0, 1, 2]);
  tick(s, 2, { a: { fire: 1 } });
  assert.deepEqual(a.stock, [0, 2]);
  assert.equal(s.shots.length, 1);
});

test("Fusée, mine, onde et bouclier", () => {
  for (const p of [0, 1, 2])
    for (const protect of [true, false]) {
      const s = race(),
        [a, b] = s.cars;
      a.stock = [p];
      b.x = a.x;
      b.z = p === 1 ? -9 : 12;
      b.v = 13;
      if (protect) b.stock = [3];
      tick(s, 40, { a: { fire: 0 }, b: { fire: 0 } });
      assert.equal(b.hp === 100, protect, `pouvoir ${p}`);
    }
});

test("Départ canon récompensé, nitro tenu trop tôt sanctionné", () => {
  const go = (from) => {
    const s = start([pilot("a", "A", 0), pilot("b", "B", 1)]);
    s.items = [{ id: 0, z: 1e6, x: 0, type: "cone", road: 0 }];
    while (s.t < 1) step(s, { a: { nitro: s.t > from && s.t < 0.02 } });
    return s.cars[0].z;
  };
  assert.ok(go(-0.4) > go(9) && go(-2) < go(9));
});

test("Messages compacts et fidèles", () => {
  const s = start(
    Array.from({ length: 8 }, (_, i) =>
      pilot("id-" + i, "Pilote " + i, i, true),
    ),
  );
  tick(s, 900);
  const base = full(s).race,
    message = JSON.stringify(encode(s, s.n)),
    copy = decode(base, JSON.parse(message));
  assert.ok(message.length < 1100, "taille " + message.length);
  s.cars.forEach((c, i) => {
    assert.ok(Math.abs(copy.cars[i].z - c.z) < 0.01);
    assert.ok(Math.abs(copy.cars[i].x - c.x) < 0.01);
    assert.deepEqual(copy.cars[i].stock, c.stock);
  });
});

const seats = (n) =>
  Array.from({ length: n }, (_, i) => ({
    id: "c" + i,
    log: [],
    send(data) {
      this.log.push(JSON.parse(data));
    },
    last(k) {
      return this.log.findLast((m) => m.k === k);
    },
  }));

test("Hôte, huit places, lancement et fermeture", () => {
  let empty = false;
  const game = new Room(() => (empty = true)),
    clients = seats(9);
  clients.forEach((c, i) =>
    game.message(c, JSON.stringify({ create: i === 0 })),
  );
  assert.equal(game.members.size, 8);
  assert.equal(clients[8].last("error").error, "Salon complet");
  game.message(clients[1], '{"start":true}');
  assert.ok(!game.race);
  game.message(clients[0], '{"set":{"track":2,"survival":true}}');
  assert.equal(clients[5].last("lobby").track, 2);
  game.message(clients[0], '{"start":true}');
  assert.equal(game.race.cars.length, 8);
  clients.forEach((c) => game.message(c, '{"quit":true}'));
  assert.equal(game.race, null);
  assert.ok(empty);
});

test("Coupure réseau : pilotage automatique puis reprise de la voiture", () => {
  const game = new Room(),
    [a, b, c] = seats(3);
  game.message(a, '{"create":true,"name":"Ada"}');
  game.message(b, '{"name":"Bo"}');
  game.message(a, '{"start":true}');
  const { key, id } = b.last("hi");
  game.drop(b.id);
  assert.ok(game.race.cars.find((x) => x.id === id).auto);
  assert.ok(a.last("lobby").players[1].away);
  game.message(c, JSON.stringify({ resume: key }));
  assert.equal(c.last("hi").id, id);
  assert.equal(c.last("race").race.seed, game.race.seed);
  assert.ok(!game.race.cars.find((x) => x.id === id).auto);
  game.message(a, '{"quit":true}');
  game.message(c, '{"quit":true}');
});

test("Coupure trop longue : la place est libérée", async () => {
  const game = new Room(() => {}, 20),
    [a, b] = seats(2);
  game.message(a, '{"create":true}');
  game.message(b, "{}");
  game.drop(a.id);
  assert.equal(b.last("lobby").host, "c1");
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(game.members.size, 1);
  game.message(b, '{"quit":true}');
});
