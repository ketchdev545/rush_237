// Douala : port de nuit, conteneurs, grues, tours et néons.
import { at, forks, node } from "../track.mjs";
import { helpers } from "./common.mjs";

export function douala(ctx) {
  const {
      t,
      kit,
      rand,
      pick,
      land,
      sector,
      along,
      upon,
      sign,
      scatter,
      islands,
      ground,
      movers,
    } = ctx,
    { towers, moto, kiosks, sea, actor } = helpers(ctx);

  ground((x, y, z, d) => (d < 60 ? "#262a3f" : "#1b1f33"));
  sea(-13.4, "#1d3566", "#6a5cff", [0.4, 0.9]);
  // Conteneurs empilés.
  const boxes = [
    "#c8443a",
    "#2f6fc8",
    "#e08a2e",
    "#2f9a5a",
    "#b9bfca",
    "#7a3fa8",
  ];
  scatter(20, 14, 27, 4.6, (x, y, z, j, side, yaw) => {
    const s = sector(j),
      turn = -yaw + (rand() < 0.3 ? Math.PI / 2 : 0),
      n = 1 + Math.floor(rand() * 4);
    for (let c = 0; c < 2; c++)
      for (let h = 0; h < n - (c && rand() < 0.6 ? 1 : 0); h++) {
        const px = x + Math.cos(turn) * (c * 2.6 - 1.3),
          pz = z - Math.sin(turn) * (c * 2.6 - 1.3),
          py = y + 1.3 + h * 2.62;
        kit.box("lit", s, pick(boxes), px, py, pz, 2.45, 2.58, 6.6, turn, {
          ao: 0.3,
        });
        for (const e of [-1, 1])
          kit.box(
            "lit",
            s,
            "#1b1f2e",
            px + Math.sin(turn) * e * 3.31,
            py,
            pz + Math.cos(turn) * e * 3.31,
            0.1,
            2.3,
            0.05,
            turn,
          );
      }
  });
  // Portiques du port.
  for (const [i, side] of [
    [250, 1],
    [470, -1],
    [760, 1],
    [1020, -1],
    [1290, 1],
    [1480, -1],
  ]) {
    let off = 36;
    let p = at(t, i, side * off);
    while (land.near(p.x, p.z).d < 24 && off < 90)
      p = at(t, i, side * (off += 8));
    if (land.near(p.x, p.z).d < 24) continue;
    const y = land.height(p.x, p.z),
      turn = -p.yaw,
      c = Math.cos(turn),
      d = Math.sin(turn),
      b = (hex, x, h, z, w, a, l, layer = "lit") =>
        kit.box(
          layer,
          80 + sector(i),
          hex,
          p.x + x * c + z * d,
          y + h,
          p.z - x * d + z * c,
          w,
          a,
          l,
          turn,
        );
    for (const a of [-1, 1])
      for (const e of [-1, 1]) b("#e2522e", a * 5, 13, e * 6, 0.9, 27, 0.9);
    for (const a of [-1, 1]) {
      b("#e2522e", a * 5, 18, 0, 0.7, 0.8, 12);
      b("#f0e6da", 0, 26.5, a * 6, 11, 1, 0.9);
    }
    b("#e2522e", -side * 6, 29, 0, 44, 1.5, 1.6);
    b("#e2522e", 0, 34, 0, 1, 12, 1);
    b("#f0e6da", -side * 14, 27.2, 0, 3, 2.4, 2.4);
    b("#ff3b3b", 0, 40.3, 0, 0.7, 0.7, 0.7, "glow");
    b("#ffd27a", -side * 27, 28, 0, 0.6, 0.6, 0.6, "glow");
  }
  towers(24, 40, 64, 20, 74);
  // Navires amarrés.
  for (let n = 0; n < 6; n++) {
    const a = n * 1.05 + 0.5,
      x = Math.cos(a) * 372,
      z = Math.sin(a) * 372,
      turn = -a;
    kit.box("lit", 92, "#7a2a34", x, -11, z, 14, 7, 78, turn);
    kit.box(
      "lit",
      92,
      "#e8e6ea",
      x - Math.sin(a) * 26,
      -2,
      z + Math.cos(a) * 26,
      11,
      12,
      9,
      turn,
    );
    for (let k = 0; k < 8; k++)
      kit.box(
        "lit",
        92,
        pick(boxes),
        x + Math.sin(a) * (k * 6 - 16),
        -5 + rand() * 4,
        z - Math.cos(a) * (k * 6 - 16),
        11,
        5 + rand() * 5,
        5.6,
        turn,
      );
    kit.box(
      "glow",
      92,
      "#ffe6b0",
      x - Math.sin(a) * 26,
      3,
      z + Math.cos(a) * 26,
      11.2,
      0.8,
      9.2,
      turn,
    );
  }
  // Tunnels de néon : un sur la route principale, un sur la voie de gauche.
  const tunnel = (i, road) => {
    const w = node(t, i, road).w;
    for (const side of [-1, 1]) {
      upon("lit", i, road, side * (w + 0.75), 3.6, 0.5, 9.2, 8.3, "#1a1f36");
      upon(
        "glow",
        i,
        road,
        side * (w + 0.4),
        3.9,
        0.14,
        7,
        0.2,
        side < 0 ? "#ff2562" : "#42eaff",
      );
      upon("glow", i, road, side * (w + 0.46), 2.1, 0.05, 0.12, 8.3, "#fff3cf");
    }
    upon("lit", i, road, 0, 8.4, w * 2 + 2, 0.5, 8.3, "#141830");
    upon(
      "glow",
      i,
      road,
      0,
      8.06,
      w * 2 + 0.4,
      0.12,
      0.26,
      i % 16 ? "#42eaff" : "#ff2562",
    );
  };
  for (let i = 240; i < 320; i += 8) tunnel(i, 0);
  for (let i = 944; i < 1072; i += 8) tunnel(i, 1);
  // Enseignes de rue.
  [
    "MAKOSSA CLUB",
    "NDOLÈ 24H/24",
    "AKWA",
    "BONANJO",
    "BENDSKIN EXPRESS",
    "WOURI RADIO",
  ].forEach((text, n) => {
    const i = 128 + n * 256,
      side = n % 2 ? 1 : -1;
    along("lit", i, side * 9.6, 3, 0.3, 8.5, 0.3, "#2c3350");
    sign(
      i,
      side * 10.4,
      6.6,
      6.4,
      1.5,
      text,
      "#160f2c",
      ["#ff5fa8", "#5ff0ff", "#ffe25a"][n % 3],
      -side * 0.35,
    );
    along("glow", i, side * 10.4, 7.5, 6.5, 0.1, 0.26, "#ff5fa8", -side * 0.35);
    along("glow", i, side * 10.4, 5.7, 6.5, 0.1, 0.26, "#5ff0ff", -side * 0.35);
  });

  // Marché de nuit sur les îlots : étals, parasols et ampoules.
  islands(9, 1.6, (x, y, z, i, side, yaw) => {
    const s = sector(i),
      hex = pick(["#e2483a", "#ffcf2e", "#2f9fb8", "#7a3fa8"]);
    kit.box("lit", s, "#7a5a40", x, y + 0.5, z, 2.3, 1, 1.1, -yaw);
    for (let n = 0; n < 6; n++)
      kit.add(
        "lit",
        s,
        "gem",
        pick(["#ff8a3a", "#ffe25a", "#7ae05a", "#e2483a"]),
        [x + (rand() - 0.5) * 2, y + 1.12, z + (rand() - 0.5) * 0.8],
        [0.17, 0.17, 0.17],
      );
    kit.add("lit", s, "cyl5", "#c9cfdb", [x, y + 1.6, z], [0.05, 3.2, 0.05]);
    kit.add("lit", s, "cone9", hex, [x, y + 3.1, z], [2, 0.7, 2]);
    kit.add("glow", s, "gem", "#ffe6a8", [x, y + 2.5, z], [0.14, 0.16, 0.14]);
  });
  kiosks(84, [
    "CALL BOX",
    "BRAISEUSE",
    "MOBILE MONEY",
    "NDOLÈ",
    "PRÊT-À-PORTER",
  ]);
  scatter(36, 11.2, 12.4, 1, (x, y, z, j, side, yaw) =>
    moto(x, y, z, j, -yaw + (rand() - 0.5) * 0.8),
  );

  // Lignes de lumière au bord des viaducs.
  for (const f of forks[t])
    for (const road of [1, 2])
      for (let i = f.from + 40; i < f.to - 40; i += 12) {
        const w = node(t, i, road).w;
        for (const side of [-1, 1])
          upon(
            "glow",
            i,
            road,
            side * (w + 0.78),
            -0.6,
            0.08,
            0.14,
            11,
            road === 1 ? "#ff5fa8" : "#5ff0ff",
          );
      }

  // Hélicoptère de nuit et son projecteur.
  const heli = actor((add) => {
    add("ball", "#2f6fc8", [0, 0, -0.6], [1.5, 1.4, 2.5]);
    add("ball", "#0e1830", [0, 0.2, -1.9], [1.2, 1, 1.4]);
    add("box", "#2f6fc8", [0, 0.4, 3.6], [0.4, 0.5, 5.4]);
    add("box", "#e2362a", [0, 1.2, 6.1], [0.14, 1.9, 0.9]);
    for (const e of [-1, 1])
      add("box", "#c9cfdb", [e * 1.1, -1.7, -0.3], [0.12, 0.12, 4]);
  });
  const rotor = actor((add) => {
    add("box", "#c9cfdb", [0, 0, 0], [11, 0.06, 0.34]);
    add("box", "#c9cfdb", [0, 0, 0], [0.34, 0.06, 11]);
  }, heli);
  rotor.position.y = 1.7;
  // Avion en approche, feux clignotants.
  const plane = actor((add) => {
    add("cyl8", "#e9edf5", [0, 0, 0], [1.9, 26, 1.9], [Math.PI / 2, 0, 0]);
    add(
      "cone9",
      "#e9edf5",
      [0, 0, -14.6],
      [1.9, 3.4, 1.9],
      [-Math.PI / 2, 0, 0],
    );
    add("box", "#c9d2e2", [0, -0.4, 1], [27, 0.4, 4.4]);
    add("box", "#c9d2e2", [0, 0.8, 12], [9, 0.3, 2.4]);
    add("box", "#1c9a4b", [0, 3.4, 12.4], [0.4, 5, 3.4]);
  });
  movers.push((time) => {
    const a = time * 0.055;
    heli.position.set(
      Math.cos(a) * 190,
      44 + Math.sin(time * 0.5) * 3,
      Math.sin(a) * 190,
    );
    heli.rotation.set(0.12, Math.PI - a, 0.1);
    rotor.rotation.y = time * 26;
    const u = (time * 0.028) % 1;
    plane.position.set(-620 + 1240 * u, 150 - 70 * u, -170);
    plane.rotation.set(-0.05, -Math.PI / 2, 0);
  });
}
