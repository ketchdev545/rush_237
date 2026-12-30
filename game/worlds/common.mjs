// Éléments partagés par plusieurs lieux.
import * as T from "three";
import { half, lap } from "../track.mjs";
import { basic, mesh, texture } from "../art.mjs";
import { solid } from "../kit.mjs";

export function helpers(ctx) {
  const {
    t,
    kit,
    group,
    rand,
    pick,
    sector,
    upon,
    board,
    rim,
    scatter,
    movers,
    land,
  } = ctx;

  function palm(x, y, z, j) {
    const s = sector(j),
      h = 6.5 + rand() * 4.5,
      lean = rand() * 6.28,
      bend = 0.6 + rand() * 1.6;
    let px = x,
      py = y - 0.3,
      pz = z;
    for (let n = 1; n <= 4; n++) {
      const u = n / 4,
        nx = x + Math.cos(lean) * bend * u * u,
        nz = z + Math.sin(lean) * bend * u * u,
        ny = y - 0.3 + h * u,
        len = Math.hypot(nx - px, ny - py, nz - pz);
      kit.add(
        "lit",
        s,
        "cyl5",
        n % 2 ? "#7d5b42" : "#8c6a4e",
        [(px + nx) / 2, (py + ny) / 2, (pz + nz) / 2],
        [0.24 - u * 0.1, len, 0.24 - u * 0.1],
        [Math.atan2(nz - pz, ny - py), 0, -Math.atan2(nx - px, ny - py)],
      );
      px = nx;
      py = ny;
      pz = nz;
    }
    const green = ["#3f7a3a", "#4f8c3c", "#2f6636"];
    for (let n = 0; n < 9; n++) {
      const a = (n / 9) * 6.28 + rand() * 0.4,
        l = 2.6 + rand() * 1.1,
        c = Math.cos(a),
        d = Math.sin(a),
        w = 0.42,
        hex = pick(green);
      const q = (r, up, k) => [
        px + c * l * r - d * w * k,
        py + up,
        pz + d * l * r + c * w * k,
      ];
      kit.quad(
        "lit",
        s,
        hex,
        q(0, 0.1, 0.3),
        q(0.5, 0.62, 1),
        q(0.5, 0.62, -1),
        q(0, 0.1, -0.3),
      );
      kit.quad(
        "lit",
        s,
        hex,
        q(0.5, 0.62, 1),
        q(1, -0.5, 0.15),
        q(1, -0.5, -0.15),
        q(0.5, 0.62, -1),
      );
    }
    for (let n = 0; n < 3; n++)
      kit.add(
        "lit",
        s,
        "gem",
        "#6b4a2a",
        [px + rand() * 0.5 - 0.25, py - 0.15, pz + rand() * 0.5 - 0.25],
        [0.15, 0.17, 0.15],
      );
  }

  function bush(x, y, z, j, greens, size = 1) {
    for (let n = 0; n < 3; n++) {
      const r = (0.6 + rand() * 0.8) * size;
      kit.add(
        "lit",
        sector(j),
        "gem",
        pick(greens),
        [x + rand() * 2 - 1, y + r * 0.4, z + rand() * 2 - 1],
        [r, r * 0.8, r],
        [0, rand() * 6, 0],
        { ao: 0.35 },
      );
    }
  }

  function towers(step, min, max, low, high) {
    scatter(step, min, max, 9, (x, y, z, j) => {
      const w = 10 + rand() * 9,
        d = 10 + rand() * 9,
        h = low + rand() ** 2.2 * (high - low),
        turn = Math.floor(rand() * 3) * 0.4,
        s = 60 + sector(j),
        uv = [
          Math.round(w / 5) / 4,
          Math.round(h / 4) / 8,
          Math.floor(rand() * 8) / 8,
          Math.floor(rand() * 8) / 8,
        ];
      const tint =
        t === 1
          ? pick(["#ffffff", "#d6dcff", "#ffe6f2"])
          : pick(["#fff4e0", "#ffe0c0", "#e6ecf4", "#f4d9c4"]);
      kit.box("tower", s, tint, x, y + h / 2 - 2, z, w, h + 4, d, turn, {
        uv,
        ao: 0.35,
      });
      kit.box(
        "lit",
        s,
        t === 1 ? "#1b2038" : "#a8937c",
        x,
        y + h + 0.4,
        z,
        w * 1.03,
        0.8,
        d * 1.03,
        turn,
      );
      kit.box(
        "lit",
        s,
        "#5a6072",
        x + w * 0.2,
        y + h + 2,
        z,
        w * 0.25,
        2.8,
        d * 0.25,
        turn,
      );
      if (t !== 1) return;
      const hex = rand() < 0.5 ? "#ff2f7a" : "#42d9ff";
      if (rand() < 0.75)
        kit.box("glow", s, hex, x, y + h - 1, z, w * 1.02, 0.4, d * 1.02, turn);
      if (rand() < 0.4)
        kit.box(
          "glow",
          s,
          hex,
          x + Math.cos(turn) * w * 0.5,
          y + h / 2,
          z - Math.sin(turn) * w * 0.5,
          0.3,
          h * 0.8,
          0.5,
          turn,
        );
    });
  }

  // Guirlandes lumineuses ou fanions au-dessus d’une voie : [distance, voie].
  function garlands(spots, hexes, layer = "glow") {
    for (const [from, road = 0] of spots)
      for (let r = 0; r < 4; r++) {
        const i = from + r * 14,
          w = half(t, i, road) + 0.5;
        for (const side of [-1, 1])
          upon("lit", i, road, side * w, 3, 0.13, 6.4, 0.13, "#6d5a48");
        for (let n = -10; n <= 10; n++) {
          const u = n / 10,
            y = 6.1 - 1.15 * (1 - u * u),
            hex = hexes[(n + 30) % hexes.length];
          if (layer === "glow")
            upon("glow", i, road, u * w, y, 0.15, 0.17, 0.15, hex);
          else upon("lit", i, road, u * w, y - 0.24, 0.5, 0.48, 0.03, hex);
          if (n < 10)
            upon(
              "lit",
              i,
              road,
              (u + 0.05) * w,
              y + 0.1,
              w * 0.105,
              0.025,
              0.025,
              "#2b2430",
            );
        }
      }
  }

  // Poteaux électriques et leurs câbles, le long du bord extérieur.
  function poles(side, step = 40) {
    let last = null;
    for (let i = 60; i < lap - 60; i += step) {
      const p = rim(i, side, 3.4),
        y = land.height(p.x, p.z),
        s = sector(i),
        c = Math.cos(p.yaw),
        d = Math.sin(p.yaw);
      kit.box("lit", s, "#6b4f3a", p.x, y + 4.6, p.z, 0.24, 9.6, 0.24);
      kit.box("lit", s, "#5a4231", p.x, y + 8.7, p.z, 2.3, 0.16, 0.16, -p.yaw);
      const tips = [-1, 0, 1].map((e) => [p.x + e * c, y + 8.85, p.z + e * d]);
      for (const q of tips)
        kit.box("lit", s, "#dfe6ee", q[0], q[1], q[2], 0.12, 0.2, 0.12);
      if (last && Math.hypot(last[1][0] - p.x, last[1][2] - p.z) < step * 1.7)
        tips.forEach((b, n) => {
          const a = last[n];
          for (let k = 0; k < 5; k++) {
            const q = (u, h) => [
              a[0] + (b[0] - a[0]) * u,
              a[1] + (b[1] - a[1]) * u - 4.4 * u * (1 - u) + h,
              a[2] + (b[2] - a[2]) * u,
            ];
            kit.quad(
              "lit",
              s,
              "#1d1a22",
              q(k / 5, 0),
              q((k + 1) / 5, 0),
              q((k + 1) / 5, 0.045),
              q(k / 5, 0.045),
            );
          }
        });
      last = tips;
    }
  }

  // Petits commerces de bord de route.
  function kiosks(step, texts) {
    scatter(step, 11.4, 13.4, 1.7, (x, y, z, j, side, yaw) => {
      const s = sector(j),
        a = -yaw,
        hex = pick(["#ffcf2e", "#2f7fd8", "#e2483a", "#1c9a4b"]),
        b = (layer, tint, u, h, v, w, hh, d) =>
          kit.box(
            layer,
            s,
            tint,
            x + u * Math.cos(a) + v * Math.sin(a),
            y + h,
            z - u * Math.sin(a) + v * Math.cos(a),
            w,
            hh,
            d,
            a,
          );
      b("lit", hex, 0, 1.3, 0, 2, 2.6, 2.6);
      b("lit", "#2a2430", -side * 1.02, 1.65, 0, 0.06, 1, 1.9);
      b("lit", "#f4efe2", -side * 1.25, 1.1, 0, 0.5, 0.1, 2.2);
      b("lit", "#e9e2d0", -side * 0.6, 2.75, 0, 3.2, 0.12, 3.2);
      for (let n = 0; n < 5; n++)
        b(
          "glow",
          pick(["#ff8a3a", "#ffe25a", "#7ae05a", "#ff5a7a"]),
          -side * 1.25,
          1.24,
          -0.8 + n * 0.4,
          0.2,
          0.18,
          0.2,
        );
      board(
        {
          x: x - side * 0.2 * Math.cos(a),
          y,
          z: z + side * 0.2 * Math.sin(a),
          yaw,
        },
        j,
        3.25,
        2.9,
        0.75,
        pick(texts),
        "#14172a",
        "#ffe25a",
      );
    });
  }

  // Moto-taxi et son conducteur en chasuble.
  function moto(x, y, z, j, turn) {
    const s = sector(j),
      c = Math.cos(turn),
      d = Math.sin(turn),
      hex = pick(["#e2362a", "#2f6fd8", "#20232e"]),
      b = (kind, tint, u, h, v, size, rot = [0, turn, 0]) =>
        kit.add(
          "lit",
          s,
          kind,
          tint,
          [x + u * c + v * d, y + h, z - u * d + v * c],
          size,
          rot,
        );
    for (const v of [-0.62, 0.62])
      b(
        "cyl8",
        "#17171d",
        0,
        0.32,
        v,
        [0.32, 0.12, 0.32],
        [0, turn, Math.PI / 2],
      );
    b("box", hex, 0, 0.72, -0.18, [0.26, 0.3, 0.62]);
    b("box", "#17171d", 0, 0.82, 0.38, [0.28, 0.14, 0.72]);
    b("box", "#9aa0ac", 0, 0.95, -0.56, [0.68, 0.05, 0.06]);
    b("box", "#26303f", 0, 0.8, 0.12, [0.46, 0.5, 0.5]);
    b("box", pick(["#ffd21f", "#ff8a1f"]), 0, 1.28, 0.16, [0.44, 0.62, 0.28]);
    b(
      "gem",
      pick(["#f4f1e6", "#e2362a", "#20232e"]),
      0,
      1.78,
      0.08,
      [0.18, 0.2, 0.2],
    );
    for (const e of [-1, 1])
      b(
        "box",
        pick(["#5b3a26", "#7a4b30"]),
        e * 0.26,
        1.26,
        -0.2,
        [0.1, 0.1, 0.62],
      );
  }

  // Vol d’oiseaux qui tourne autour d’un point.
  function birds(count, hex, height, radius) {
    const wing = new T.BufferGeometry();
    wing.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [
          0, 0, -0.35, 1.25, 0.55, 0.15, 0, 0, 0.25, 0, 0, -0.35, 0, 0, 0.25,
          -1.25, 0.55, 0.15,
        ],
        3,
      ),
    );
    const flock = new T.InstancedMesh(
        wing,
        basic(hex, { side: T.DoubleSide }),
        count,
      ),
      seed = Array.from({ length: count }, () => [
        rand() * 6.28,
        0.6 + rand() * 0.8,
        rand() * 14 - 7,
        rand() * 6,
      ]),
      o = new T.Object3D();
    flock.frustumCulled = false;
    group.add(flock);
    movers.push((time) => {
      seed.forEach(([phase, pace, up, beat], i) => {
        const a = phase + time * 0.07 * pace,
          r = radius * (0.55 + 0.45 * Math.sin(phase * 3 + time * 0.03));
        o.position.set(
          Math.cos(a) * r,
          height + up + Math.sin(time * 0.4 + phase) * 3,
          Math.sin(a) * r,
        );
        o.rotation.y = -a;
        o.scale.set(1, Math.sin(time * 7 * pace + beat), 1);
        o.updateMatrix();
        flock.setMatrixAt(i, o.matrix);
      });
      flock.instanceMatrix.needsUpdate = true;
    });
  }

  // Étendue d’eau animée, avec une traînée de lumière sous le soleil.
  function sea(y, hex, glint, sunDir) {
    const map = texture(256, 256, (g, w, h) => {
      g.fillStyle = "#8f8f99";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 420; i++) {
        g.strokeStyle = Math.random() < 0.5 ? "#ffffff3a" : "#2a2a3c3a";
        g.lineWidth = 0.6 + Math.random() * 1.6;
        const x = Math.random() * w,
          b = Math.random() * h,
          l = 8 + Math.random() * 30;
        for (const dx of [-w, 0]) {
          g.beginPath();
          g.moveTo(x + dx, b);
          g.quadraticCurveTo(x + dx + l / 2, b - 3, x + dx + l, b);
          g.stroke();
        }
      }
    });
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(46, 46);
    const plane = new T.PlaneGeometry(1500, 1500);
    plane.rotateX(-Math.PI / 2);
    mesh(group, plane, basic(hex, { map }), 0, y, 0);
    const streak = map.clone();
    streak.repeat.set(5, 60);
    streak.needsUpdate = true;
    const g = new T.PlaneGeometry(120, 620);
    g.rotateX(-Math.PI / 2);
    mesh(
      group,
      g,
      basic(glint, {
        map: streak,
        transparent: true,
        opacity: 0.42,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
      sunDir[0] * 330,
      y + 0.12,
      sunDir[1] * 330,
    ).rotation.y = Math.atan2(sunDir[0], sunDir[1]);
    movers.push((time) => {
      map.offset.y = -time * 0.02;
      streak.offset.y = -time * 0.05;
    });
  }

  // Élément animé isolé, éclairé comme le décor.
  function actor(fill, parent = group) {
    return mesh(
      parent,
      solid(fill),
      new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
  }

  return {
    palm,
    bush,
    towers,
    garlands,
    poles,
    kiosks,
    moto,
    birds,
    sea,
    actor,
  };
}
