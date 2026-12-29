import test from "node:test";
import assert from "node:assert/strict";
import { start, step, generate, pilot, ranking, danger } from "./race.mjs";
import { Room } from "./room.mjs";
test("Même tirage pour une partie, au moins deux voies libres", () => {
  const items = generate(237, 3200);
  assert.deepEqual(items, generate(237, 3200));
  assert.notDeepEqual(items, generate(238, 3200));
  for (const item of items)
    assert.ok(items.filter((i) => i.z === item.z && danger(i)).length <= 2);
});
const race = () => {
  let s = start([pilot("a", "A", 0), pilot("b", "B", 1)]);
  s.t = 1;
  s.items = [];
  return s;
};
function tick(s, n = 1, keys = {}) {
  for (let i = 0; i < n && !s.end; i++) step(s, keys, 1 / 60);
}
test("Deux tours et ordre d’arrivée", () => {
  let s = race();
  s.cars[0].z = 3180;
  s.cars[1].z = 3190;
  tick(s, 200);
  assert.ok(s.end);
  assert.equal(ranking(s)[0].id, "b");
});
test("Collision avec une barrière et élimination en survie", () => {
  let s = race();
  s.survival = true;
  s.cars[0].hp = 18;
  s.items = [{ x: -5.4, z: 3, type: "barrier" }];
  tick(s, 80);
  assert.equal(s.cars[0].hp, 0);
  assert.ok(s.end);
  assert.equal(ranking(s)[0].id, "b");
});
test("Stock limité à trois, sélection du deuxième objet et usage unique", () => {
  let s = race(),
    a = s.cars[0];
  s.items = [1, 2, 3, 4].map((z, p) => ({ x: -5.4, z, type: "power", p }));
  tick(s, 50);
  assert.deepEqual(a.stock, [0, 1, 2]);
  tick(s, 2, { a: { fire: 1 } });
  assert.deepEqual(a.stock, [0, 2]);
  assert.equal(s.shots.length, 1);
});
test("Fusée, mine, onde et bouclier", () => {
  for (let p of [0, 1, 2]) {
    for (let protect of [true, false]) {
      let s = race(),
        [a, b] = s.cars;
      a.stock = [p];
      b.x = a.x;
      b.z = p === 1 ? -8 : 12;
      b.v = 13;
      if (protect) b.stock = [3];
      tick(s, 34, { a: { fire: 0 }, b: { fire: 0 } });
      assert.equal(b.hp === 100, protect);
    }
  }
});
test("Collision arrière et poussée latérale", () => {
  let s = race(),
    [a, b] = s.cars;
  b.x = a.x;
  b.z = 4.4;
  a.v = 40;
  b.v = 12;
  tick(s);
  assert.ok(b.v > 25 && a.v < 30);
  a.z = b.z;
  a.x = 0;
  b.x = 2;
  a.dx = 10;
  b.dx = 0;
  tick(s);
  assert.ok(b.dx > 4 && b.x - a.x > 2);
});
test("Sans braquer la voiture dérive vers le mur en courbe", () => {
  let s = race(),
    a = s.cars[0];
  a.x = 0;
  a.v = 50;
  a.z = 150;
  tick(s, 100);
  assert.ok(Math.abs(a.x) > 1);
});
test("Hôte, huit places, lancement et fermeture", () => {
  let game = new Room(),
    clients = Array.from({ length: 9 }, (_, i) => ({
      id: "c" + i,
      send(data) {
        this.last = JSON.parse(data);
      },
    }));
  clients.forEach((c, i) =>
    game.message(c, JSON.stringify({ create: i === 0 })),
  );
  assert.equal(game.members.size, 8);
  assert.equal(clients[8].last.error, "Salon complet");
  game.message(clients[1], '{"start":true}');
  assert.ok(!game.race);
  game.message(clients[0], '{"start":true}');
  assert.equal(game.race.cars.length, 8);
  clients.forEach((c) => game.leave(c.id));
  assert.equal(game.race, null);
});
