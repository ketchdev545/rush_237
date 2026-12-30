// Kribi : plage au couchant, cocotiers, paillotes, pirogues.
import { at, lap, spine } from "../track.mjs";
import { halo } from "../art.mjs";
import { helpers } from "./common.mjs";

export function kribi(ctx) {
  const {
      t,
      kit,
      group,
      rand,
      pick,
      flare,
      land,
      sector,
      scatter,
      islands,
      ground,
      movers,
    } = ctx,
    { palm, bush, garlands, poles, kiosks, moto, birds, sea, actor } =
      helpers(ctx);

  ground((x, y, z, d) => {
    if (y < -9.2) return "#8f7259";
    if (d < 15) return "#c79a6b";
    return land.ripple(x * 2, z * 2) > 0.45 && y > -6 ? "#7d8a4c" : "#e0b483";
  });
  sea(-10.2, "#4f7f9c", "#ffb866", [-0.9, 0.44]);
  scatter(9, 11.5, 27, 1.2, (x, y, z, j) => y > -9.8 && palm(x, y, z, j));
  scatter(
    15,
    10.8,
    20,
    1,
    (x, y, z, j) =>
      y > -9.6 && bush(x, y, z, j, ["#4f7d3c", "#6b8f45", "#3d6a38"], 0.8),
  );
  // Paillotes éclairées.
  scatter(46, 15, 26, 3.4, (x, y, z, j, side, yaw) => {
    if (y < -9.3) return;
    const s = sector(j);
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      kit.add(
        "lit",
        s,
        "cyl5",
        "#7a5a40",
        [x + a * 1.7, y + 1.2, z + b * 1.7],
        [0.1, 2.6, 0.1],
      );
    kit.add(
      "lit",
      s,
      "cone9",
      "#c49a5c",
      [x, y + 3.5, z],
      [3.5, 2.2, 3.5],
      [0, rand(), 0],
      { ao: 0.4 },
    );
    kit.add("lit", s, "cone9", "#d9b174", [x, y + 4.2, z], [2.2, 1.7, 2.2]);
    kit.box("lit", s, "#9a6b44", x, y + 0.5, z, 2.6, 1, 0.7, -yaw);
    kit.add("glow", s, "gem", "#ffd98a", [x, y + 2.3, z], [0.17, 0.2, 0.17]);
    kit.box(
      "lit",
      s,
      pick(["#e2483a", "#2f9fb8", "#f4b83a"]),
      x,
      y + 1.06,
      z,
      2.8,
      0.12,
      0.9,
      -yaw,
    );
  });
  // Parasols et serviettes.
  scatter(24, 17, 30, 1.6, (x, y, z, j) => {
    if (y < -9.6) return;
    const s = sector(j),
      hex = pick(["#e2483a", "#f4f1e6", "#2f9fb8", "#f4b83a"]);
    kit.add("lit", s, "cyl5", "#e8e2d4", [x, y + 1.1, z], [0.05, 2.3, 0.05]);
    kit.add("lit", s, "cone9", hex, [x, y + 2.35, z], [1.5, 0.6, 1.5]);
    kit.box(
      "lit",
      s,
      pick(["#ffffff", "#ff9a5a", "#5ac8c0"]),
      x + 1.5,
      y + 0.12,
      z,
      0.9,
      0.08,
      1.9,
      rand() * 3,
    );
  });
  // Pirogues et chalutiers.
  scatter(40, 34, 62, 4, (x, y, z, j) => {
    const s = sector(j),
      a = rand() * 6.28,
      hex = pick(["#c8443a", "#2f7fa8", "#e6b23c", "#3a8f5a"]),
      h = Math.max(y, -10.2) + 0.25;
    kit.add("lit", s, "gem", hex, [x, h, z], [0.75, 0.6, 4.2], [0, a, 0]);
    kit.add(
      "lit",
      s,
      "gem",
      "#5a3f2c",
      [x, h + 0.22, z],
      [0.52, 0.45, 3.5],
      [0, a, 0],
    );
  });
  for (let n = 0; n < 9; n++) {
    const a = n * 0.7 + 0.3,
      r = 330 + rand() * 90,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      turn = rand() * 6;
    kit.box("lit", 90, "#d9dde4", x, -9.3, z, 4, 2.4, 15, turn);
    kit.box("lit", 90, pick(["#c8443a", "#2f7fa8"]), x, -7, z, 3, 3, 4, turn);
    kit.box("glow", 90, "#ffe2a0", x, -2.4, z, 0.4, 0.4, 0.4);
    kit.box("lit", 90, "#8d949e", x, -5, z, 0.16, 6, 0.16);
  }
  garlands(
    [[110], [200], [1536], [560, 1], [960, 1]],
    ["#ffd98a", "#ff8f6a", "#8ff0e0"],
  );
  islands(11, 1.4, (x, y, z, i) => y > -9.6 && palm(x, y, z, i));
  islands(
    9,
    0.8,
    (x, y, z, i) =>
      y > -9.6 && bush(x, y, z, i, ["#4f7d3c", "#6b8f45", "#3d6a38"], 0.8),
  );

  // Phare.
  const p = at(t, 1180, -34),
    x = p.x,
    z = p.z,
    y = land.height(x, z);
  for (let n = 0; n < 6; n++)
    kit.add(
      "lit",
      91,
      "cyl14",
      n % 2 ? "#d8383a" : "#f6f1e6",
      [x, y + 2.4 + n * 3.6, z],
      [2.7 - n * 0.24, 3.6, 2.7 - n * 0.24],
    );
  kit.add("lit", 91, "cyl14", "#3a3d48", [x, y + 22.6, z], [2, 0.4, 2]);
  kit.add("glow", 91, "cyl14", "#fff0b8", [x, y + 23.8, z], [0.95, 2, 0.95]);
  kit.add("lit", 91, "cone9", "#d8383a", [x, y + 25.6, z], [1.6, 1.6, 1.6]);
  halo(group, flare, "#ffe2a0", x, y + 23.8, z, 16, 16, 0.7);

  poles(1);
  kiosks(110, ["POISSON BRAISÉ", "NOIX DE COCO", "CALL BOX", "JUS NATUREL"]);
  scatter(70, 11.2, 12.4, 1, (x, y, z, j, side, yaw) =>
    moto(x, y, z, j, -yaw + (rand() - 0.5)),
  );
  birds(26, "#fff6ea", 26, 210);

  // Ligne d’écume qui va et vient sur le rivage.
  for (let i = 0; i < lap; i += 6)
    for (const side of [-1, 1]) {
      const p = spine(t, i),
        dir = [Math.cos(p.yaw) * side, Math.sin(p.yaw) * side];
      for (let d = 20; d < 60; d += 2) {
        const x = p.x + dir[0] * d,
          z = p.z + dir[1] * d;
        if (land.near(x, z).d < 16) break;
        if (land.height(x, z) > -10.1) continue;
        kit.box(
          "glow",
          sector(i),
          "#fff1e0",
          x,
          -10.06,
          z,
          1.1 + rand() * 1.6,
          0.03,
          7,
          -p.yaw + rand() * 0.3,
        );
        break;
      }
    }

  // Voiliers qui croisent au large.
  for (let n = 0; n < 5; n++) {
    const boat = actor((add) => {
      add(
        "gem",
        pick(["#c8443a", "#f4f1e6", "#2f7fa8"]),
        [0, 0.3, 0],
        [1.3, 0.9, 5],
      );
      add("cyl5", "#6b4f3a", [0, 5, 0], [0.12, 10, 0.12]);
      add("cone6", "#fff4e0", [0, 5.6, 1.6], [0.15, 8.6, 2.6]);
      add("cone6", "#ffd9a0", [0, 4.6, -1.5], [0.12, 6, 1.7]);
    });
    const a = n * 1.27,
      r = 285 + n * 22;
    movers.push((time) => {
      const u = a + time * 0.004 * (n % 2 ? 1 : -1);
      boat.position.set(
        Math.cos(u) * r,
        -10 + Math.sin(time * 0.9 + n) * 0.25,
        Math.sin(u) * r,
      );
      boat.rotation.set(0, -u, Math.sin(time * 0.7 + n) * 0.07);
    });
  }
}
