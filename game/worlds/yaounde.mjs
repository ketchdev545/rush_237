// Yaoundé : collines, maisons aux toits de tôle, taxis jaunes.
import { helpers } from "./common.mjs";

export function yaounde(ctx) {
  const {
      kit,
      rand,
      pick,
      flag,
      land,
      sector,
      scatter,
      islands,
      ground,
      movers,
    } = ctx,
    { bush, towers, garlands, poles, kiosks, moto, birds, actor } =
      helpers(ctx);

  ground((x, y, z, d) => {
    if (d < 16) return "#b5683c";
    const n = land.ripple(x * 2.2, z * 2.2);
    return n > 0.75
      ? "#b0673c"
      : n > 0.1
        ? "#6f8a3e"
        : n > -0.6
          ? "#557a38"
          : "#446a34";
  });
  // Arbres en boule et manguiers.
  const greens = ["#3f6f34", "#55833a", "#6a9440", "#35602f"];
  scatter(8, 12, 44, 1.8, (x, y, z, j) => {
    if (rand() < 0.25) return bush(x, y, z, j, greens);
    const s = sector(j),
      h = 2 + rand() * 2.4,
      r = 1.5 + rand() * 1.5;
    kit.add(
      "lit",
      s,
      "cyl5",
      "#6b4a34",
      [x, y + h / 2, z],
      [0.22, h + 0.4, 0.22],
    );
    const near = land.near(x, z).d < 22;
    for (let n = 0; n < (near ? 3 : 2); n++)
      kit.add(
        "lit",
        s,
        near ? "ball" : "gem",
        pick(greens),
        [
          x + (rand() - 0.5) * r,
          y + h + r * (0.5 + n * 0.3),
          z + (rand() - 0.5) * r,
        ],
        [r * (1 - n * 0.2), r * 0.8, r * (1 - n * 0.2)],
        [0, rand() * 6, 0],
        { ao: 0.3 },
      );
  });
  // Maisons aux toits de tôle, sur les bords et à flanc de colline.
  const house = (x, y, z, j, side, yaw = rand() * 6) => {
    const s = 40 + sector(j),
      w = 5 + rand() * 4,
      d = 5 + rand() * 3,
      h = 3 + (rand() < 0.3 ? 2.8 : 0),
      turn = -yaw,
      wall = pick([
        "#f2dfc2",
        "#e8b98a",
        "#d99a6c",
        "#c9dcc6",
        "#f0cfa0",
        "#d4e2ea",
      ]),
      roof = pick(["#a8492e", "#8a3c2a", "#6d7f8c", "#b06a3a", "#4a7a9a"]);
    const b = (layer, hex, a, c, e, ww, hh, dd) =>
      kit.box(
        layer,
        s,
        hex,
        x + a * Math.cos(turn) + e * Math.sin(turn),
        y + c,
        z - a * Math.sin(turn) + e * Math.cos(turn),
        ww,
        hh,
        dd,
        turn,
      );
    kit.box("lit", s, wall, x, y + h / 2 - 1, z, w, h + 2, d, turn, {
      ao: 0.3,
    });
    kit.add(
      "lit",
      s,
      rand() < 0.6 ? "gable" : "roof",
      roof,
      [x, y + h + 0.75, z],
      [w * 1.2, 1.7, d * 1.2],
      [0, turn, 0],
    );
    for (const e of [-1, 1]) {
      b("lit", "#4a3a34", -w * 0.1, 1.05, e * (d / 2 + 0.03), 1, 2.1, 0.08);
      b(
        rand() < 0.4 ? "glow" : "lit",
        rand() < 0.4 ? "#ffdf9a" : "#4d6474",
        w * 0.27,
        1.7,
        e * (d / 2 + 0.03),
        1.1,
        1,
        0.08,
      );
    }
  };
  scatter(17, 17, 40, 5, house);
  islands(24, 4.6, house);
  islands(10, 1.2, (x, y, z, i) => bush(x, y, z, i, greens, 0.8));
  scatter(11, 48, 130, 8, (x, y, z, j) => house(x, y, z, j));
  towers(90, 52, 80, 16, 44);
  // Taxis jaunes garés.
  scatter(38, 11.6, 13, 1.2, (x, y, z, j, side, yaw) => {
    const s = sector(j),
      turn = -yaw + (rand() - 0.5) * 0.3,
      b = (layer, hex, a, c, e, w, h, d) =>
        kit.box(
          layer,
          s,
          hex,
          x + a * Math.cos(turn) + e * Math.sin(turn),
          y + c,
          z - a * Math.sin(turn) + e * Math.cos(turn),
          w,
          h,
          d,
          turn,
        );
    b("lit", "#ffc61c", 0, 0.72, 0, 1.75, 0.62, 4.2);
    b("lit", "#ffc61c", 0, 1.26, 0.15, 1.5, 0.56, 2.1);
    b("lit", "#26303c", 0, 1.27, 0.15, 1.56, 0.4, 1.9);
    b("lit", "#ffc61c", 0, 1.56, 0.15, 1.5, 0.06, 2.1);
    b("glow", "#fff6d0", 0, 1.68, 0.1, 0.6, 0.2, 0.24);
    for (const a of [-1, 1])
      for (const e of [-1.35, 1.35])
        b("lit", "#15151c", a * 0.82, 0.34, e, 0.24, 0.66, 0.66);
  });
  garlands([[110], [200], [1536], [560, 2], [960, 1], [1380, 2]], flag, "lit");
  // Antennes sur les collines.
  for (const [a, r] of [
    [0.8, 300],
    [2.5, 320],
    [4.2, 310],
  ]) {
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      y = land.height(x, z);
    for (let n = 0; n < 6; n++)
      kit.box(
        "lit",
        93,
        n % 2 ? "#f4f0e8" : "#d8383a",
        x,
        y + 3 + n * 6,
        z,
        1.6 - n * 0.2,
        6,
        1.6 - n * 0.2,
      );
    kit.box("glow", 93, "#ff4a3a", x, y + 37.5, z, 1, 1, 1);
  }

  poles(-1);
  poles(1, 48);
  kiosks(62, [
    "CALL BOX",
    "BEIGNETS HARICOT",
    "PHARMACIE",
    "COIFFURE",
    "PRESSING",
    "QUINCAILLERIE",
  ]);
  scatter(44, 11.2, 12.4, 1, (x, y, z, j, side, yaw) =>
    moto(x, y, z, j, -yaw + (rand() - 0.5) * 0.8),
  );
  birds(22, "#2b2a33", 46, 240);

  // Cerfs-volants au-dessus des quartiers.
  for (let n = 0; n < 6; n++) {
    const kite = actor((add) => {
      add("roof", flag[n % 3], [0, 0.7, 0], [1.5, 1.4, 0.05]);
      add(
        "roof",
        flag[(n + 1) % 3],
        [0, -0.9, 0],
        [1.5, 1.9, 0.05],
        [Math.PI, 0, 0],
      );
      for (let k = 0; k < 4; k++)
        add(
          "box",
          flag[(n + k) % 3],
          [Math.sin(k) * 0.2, -2.1 - k * 0.5, 0],
          [0.4, 0.12, 0.04],
        );
    });
    const a = n * 1.05 + 0.4,
      x = Math.cos(a) * 170,
      z = Math.sin(a) * 170,
      y = Math.max(8, land.height(x, z)) + 24;
    movers.push((time) => {
      kite.position.set(
        x + Math.sin(time * 0.6 + n) * 5,
        y + Math.sin(time * 0.9 + n * 2) * 2.5,
        z + Math.cos(time * 0.5 + n) * 4,
      );
      kite.rotation.set(
        0.3,
        a + Math.sin(time * 0.8 + n) * 0.5,
        Math.sin(time * 1.7 + n) * 0.3,
      );
    });
  }
}
