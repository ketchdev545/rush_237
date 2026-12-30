// Voie lactée : route de verre suspendue entre planètes, astéroïdes et station.
import * as T from "three";
import { at, forks, lap, node } from "../track.mjs";
import { basic, galaxyMap, halo, mesh, texture } from "../art.mjs";
import { solid } from "../kit.mjs";
import { helpers } from "./common.mjs";

// Surface d’une planète : bandes gazeuses, cratères ou continents.
function crust(kind, colors) {
  return texture(512, 256, (g, w, h) => {
    if (kind === "gas") {
      for (let y = 0; y < h; y++) {
        const u = y / h,
          n =
            Math.sin(u * 34) * 0.5 +
            Math.sin(u * 71 + 2) * 0.3 +
            Math.sin(u * 13) * 0.6;
        g.fillStyle =
          colors[Math.floor(((n + 1.4) / 2.8) * colors.length) % colors.length];
        g.fillRect(0, y, w, 1);
      }
      for (let i = 0; i < 160; i++) {
        g.fillStyle = colors[i % colors.length] + "55";
        g.beginPath();
        g.ellipse(
          Math.random() * w,
          Math.random() * h,
          20 + Math.random() * 60,
          1 + Math.random() * 4,
          0,
          0,
          7,
        );
        g.fill();
      }
      return;
    }
    g.fillStyle = colors[0];
    g.fillRect(0, 0, w, h);
    const blot = (n, r, color) => {
      g.fillStyle = color;
      for (let i = 0; i < n; i++) {
        const x = Math.random() * w,
          y = h * (0.1 + Math.random() * 0.8),
          s = r * (0.3 + Math.random());
        for (const dx of [-w, 0, w]) {
          g.beginPath();
          g.ellipse(x + dx, y, s * 1.3, s * 0.8, Math.random() * 3, 0, 7);
          g.fill();
        }
      }
    };
    if (kind === "earth") {
      for (let i = 0; i < 7; i++) blot(9, 34, colors[1 + (i % 2)]);
      blot(70, 16, "#ffffff44");
      g.fillStyle = "#f4fbff";
      g.fillRect(0, 0, w, 14);
      g.fillRect(0, h - 14, w, 14);
    } else {
      blot(60, 30, colors[1] + "66");
      blot(90, 9, colors[2] + "aa");
      blot(60, 5, colors[1]);
    }
  });
}

export function galaxy(ctx) {
  const { t, kit, group, rand, pick, flare, sector, rim, upon, movers, mood } =
      ctx,
    { actor } = helpers(ctx);

  // ---------- Ciel : voie lactée et étoiles nettes ----------
  const sky = new T.Group();
  group.add(sky);
  const dome = mesh(
    sky,
    new T.SphereGeometry(780, 48, 32),
    basic("#ffffff", {
      map: galaxyMap(),
      side: T.BackSide,
      fog: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  dome.renderOrder = -10;
  const p = [],
    c = [],
    tint = new T.Color();
  for (let i = 0; i < 2600; i++) {
    const a = rand() * 6.283,
      u = rand() * 2 - 1,
      r = Math.sqrt(1 - u * u) * 740;
    p.push(Math.cos(a) * r, u * 740, Math.sin(a) * r);
    tint.setHSL(pick([0.6, 0.08, 0.75, 0.55]), 0.7, 0.72 + rand() * 0.28);
    const f = 0.35 + rand() ** 3 * 0.65;
    c.push(tint.r * f, tint.g * f, tint.b * f);
  }
  for (const [size, from, to] of [
    [1.6, 0, 2100],
    [3.2, 2100, 2600],
  ]) {
    const g = new T.BufferGeometry();
    g.setAttribute(
      "position",
      new T.Float32BufferAttribute(p.slice(from * 3, to * 3), 3),
    );
    g.setAttribute(
      "color",
      new T.Float32BufferAttribute(c.slice(from * 3, to * 3), 3),
    );
    const stars = new T.Points(
      g,
      new T.PointsMaterial({
        size,
        sizeAttenuation: false,
        vertexColors: true,
        fog: false,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        toneMapped: false,
      }),
    );
    stars.renderOrder = -9;
    sky.add(stars);
  }
  const [lx, ly, lz] = mood.light.dir;
  for (const [hex, size, power] of [
    ["#fff0c8", 210, 1],
    ["#ffb35a", 420, 0.55],
  ]) {
    const star = halo(
      sky,
      flare,
      hex,
      lx * 640,
      ly * 640,
      lz * 640,
      size,
      size,
      power,
    );
    star.material.fog = false;
    star.renderOrder = -8;
  }
  movers.push((time, dt, camera) => sky.position.copy(camera.position));

  // ---------- Planètes ----------
  const planet = (x, y, z, r, map, spin, glow, ring) => {
    const g = new T.Group();
    g.position.set(x, y, z);
    const ball = mesh(
      g,
      new T.SphereGeometry(r, 40, 26),
      new T.MeshLambertMaterial({ map, fog: false }),
    );
    halo(g, flare, glow, 0, 0, 0, r * 3.5, r * 3.5, 0.42).material.fog = false;
    if (ring) {
      const flat = new T.RingGeometry(r * 1.3, r * 2.15, 72, 1),
        uv = flat.attributes.uv,
        pos = flat.attributes.position;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(
          i,
          (Math.hypot(pos.getX(i), pos.getY(i)) / r - 1.3) / 0.85,
          0.5,
        );
      const bands = texture(256, 4, (k, w, h) => {
        for (let q = 0; q < w; q++) {
          const f =
            0.25 + 0.6 * Math.abs(Math.sin(q * 0.11) * Math.sin(q * 0.037 + 1));
          k.fillStyle = `rgba(${ring},${q > 150 && q < 166 ? 0.05 : f})`;
          k.fillRect(q, 0, 1, h);
        }
      });
      mesh(
        g,
        flat,
        basic("#ffffff", {
          map: bands,
          transparent: true,
          side: T.DoubleSide,
          depthWrite: false,
          fog: false,
        }),
      ).rotation.set(1.25, 0.35, 0);
    }
    group.add(g);
    movers.push((time) => (ball.rotation.y = time * spin));
  };
  planet(
    -430,
    60,
    -330,
    120,
    crust("gas", ["#e8b47a", "#c9864e", "#f4dcb0", "#a8623a", "#ffe9c8"]),
    0.02,
    "#ffb870",
    "244,214,170",
  );
  planet(
    480,
    110,
    120,
    74,
    crust("earth", ["#2a6fd0", "#3f9a4e", "#c9a45a"]),
    0.03,
    "#6fc4ff",
  );
  planet(
    120,
    -150,
    470,
    92,
    crust("rock", ["#d0603a", "#8a3420", "#f0a070"]),
    0.015,
    "#ff7a4a",
  );
  planet(
    -330,
    150,
    380,
    52,
    crust("gas", ["#7a6aff", "#4a3ad0", "#b0a0ff", "#5fd0ff"]),
    0.04,
    "#8f7aff",
    "170,190,255",
  );
  planet(
    300,
    40,
    -430,
    38,
    crust("rock", ["#c4c8d4", "#8a8f9e", "#e9ecf4"]),
    0.02,
    "#dfe6ff",
  );

  // ---------- Astéroïdes ----------
  const dust = ["#8a7f94", "#6f6680", "#a08c86", "#5a5470"];
  const clear = (x, y, z, r) => {
    // Aucun rocher ne doit frôler une route, quelle que soit sa hauteur.
    for (let i = 0; i < lap; i += 5)
      for (const road of roadsAt(i)) {
        const q = at(t, i, 0, road);
        if (Math.hypot(q.x - x, (q.y - y) * 1.1, q.z - z) < r + 13)
          return false;
      }
    return true;
  };
  const roadsAt = (i) =>
    forks[t].some((f) => i >= f.from && i < f.to) ? [1, 2] : [0];
  const rock = (x, y, z, r, j) => {
    if (!clear(x, y, z, r)) return;
    for (let n = 0; n < 2; n++)
      kit.add(
        "lit",
        sector(j),
        "gem",
        pick(dust),
        [x + n * r * 0.45, y + n * r * 0.2, z],
        [
          r * (1 - n * 0.35),
          r * (0.7 + rand() * 0.3),
          r * (0.8 + rand() * 0.3),
        ],
        [rand() * 3, rand() * 6, rand() * 3],
        { ao: 0.45 },
      );
  };
  for (let i = 0; i < lap; i += 9)
    for (const side of [-1, 1]) {
      const q = rim(i, side, 12 + rand() * 52);
      rock(q.x, q.y + (rand() - 0.45) * 46, q.z, 0.8 + rand() ** 3 * 8, i);
    }
  const field = forks[t][0];
  for (let i = field.from + 30; i < field.to - 30; i += 2.4) {
    const w = node(t, i, 2).w,
      side = rand() < 0.5 ? -1 : 1,
      q = at(t, i, side * (w + 9 + rand() * 18), 2);
    rock(q.x, q.y + (rand() - 0.5) * 24, q.z, 1 + rand() * 3.4, i);
  }
  // Quelques-uns tournent sur eux-mêmes.
  for (let n = 0; n < 16; n++) {
    const q = rim(n * 100 + 40, n % 2 ? 1 : -1, 22 + rand() * 26),
      r = 2.5 + rand() * 3.5,
      y = q.y + (rand() - 0.3) * 30;
    if (!clear(q.x, y, q.z, r * 1.3)) continue;
    const m = actor((add) => {
      add("gem", dust[n % 4], [0, 0, 0], [r, r * 0.8, r * 0.9]);
      add(
        "gem",
        dust[(n + 1) % 4],
        [r * 0.5, r * 0.3, 0],
        [r * 0.6, r * 0.6, r * 0.7],
      );
      add(
        "gem",
        "#3a3450",
        [-r * 0.5, r * 0.5, r * 0.3],
        [r * 0.3, r * 0.3, r * 0.3],
      );
    });
    m.position.set(q.x, y, q.z);
    movers.push((time) => m.rotation.set(time * 0.11 + n, time * 0.17, n));
  }

  // ---------- Anneaux lumineux ----------
  const hoop = (i, road, hex, r = node(t, i, road).w + 3.4) => {
    const q = at(t, i, 0, road);
    kit.add(
      "glow",
      sector(i),
      "ring",
      hex,
      [q.x, q.y + 1.8, q.z],
      [r, r, r * 1.6],
      [0, -q.yaw, 0],
    );
    kit.add(
      "lit",
      sector(i),
      "ring",
      "#4a42a8",
      [q.x, q.y + 1.8, q.z],
      [r + 0.55, r + 0.55, r * 3],
      [0, -q.yaw, 0],
    );
  };
  const rainbow = [
    "#ff5fa8",
    "#ff9a4a",
    "#ffe25a",
    "#6affa0",
    "#4fd8ff",
    "#a57bff",
  ];
  for (let n = 0, i = field.from + 46; i < field.to - 40; i += 17, n++)
    hoop(i, 1, rainbow[n % 6]);
  for (const i of [90, 200, 280, 1190, 1565])
    hoop(i, 0, i % 200 ? "#4fd8ff" : "#ff5fa8");
  // Balises entre les anneaux.
  for (let i = 0; i < lap; i += 20)
    for (const road of roadsAt(i))
      for (const side of [-1, 1]) {
        const w = node(t, i, road).w + 1.5;
        upon("lit", i, road, side * w, -0.2, 0.3, 1, 0.3, "#3a3490");
        upon(
          "glow",
          i,
          road,
          side * w,
          0.45,
          0.34,
          0.34,
          0.34,
          side < 0 ? "#c98bff" : "#5fe6ff",
        );
      }
  // Propulseurs sous la route.
  for (let i = 10; i < lap; i += 40)
    for (const road of roadsAt(i)) {
      upon("lit", i, road, 0, -1.4, 3, 1.6, 5, "#2a2468");
      upon("glow", i, road, 0, -2.3, 2, 0.3, 3.6, "#6f8bff");
    }

  // ---------- Nébuleuse autour de la voie de gauche ----------
  const cloudy = forks[t][1];
  for (let n = 0; n < 26; n++) {
    const i = cloudy.from + 30 + rand() * (cloudy.to - cloudy.from - 60),
      q = at(t, i, (rand() - 0.5) * 70, 1),
      s = 26 + rand() * 38,
      puff = halo(
        group,
        flare,
        pick(["#ff4fc0", "#7a4aff", "#3f8fff", "#ff8a5a"]),
        q.x,
        q.y + (rand() - 0.4) * 26,
        q.z,
        s,
        s * 0.75,
        0.2,
      );
    puff.material.rotation = rand() * 6;
  }

  // ---------- Station spatiale traversée par la voie de droite ----------
  {
    const f = cloudy;
    for (let i = f.from + 66; i < f.to - 66; i += 8) {
      const s = sector(i),
        w = node(t, i, 2).w + 1.2;
      for (const side of [-1, 1]) {
        upon("lit", i, 2, side * (w + 0.3), 2.6, 0.6, 5.2, 1, "#c9cfdf");
        upon("lit", i, 2, side * (w - 0.7), 6, 2.8, 0.6, 1, "#c9cfdf", 0);
        upon("glass", i + 4, 2, side * (w + 0.2), 2.8, 0.12, 4.6, 7, "#8fd8ff");
        upon(
          "glow",
          i,
          2,
          side * (w - 0.1),
          4.8,
          0.1,
          0.2,
          1.04,
          i % 16 ? "#ffcf4a" : "#5fe6ff",
        );
        if (i % 24 < 8) {
          // Modules et panneaux solaires.
          const q = at(t, i, side * (w + 5), 2);
          kit.add(
            "lit",
            s,
            "cyl14",
            "#e4e8f2",
            [q.x, q.y + 2.4, q.z],
            [2.3, 7, 2.3],
            [0, -q.yaw, Math.PI / 2],
          );
          kit.add(
            "lit",
            s,
            "cyl14",
            "#ff8a3a",
            [q.x, q.y + 2.4, q.z],
            [2.36, 0.8, 2.36],
            [0, -q.yaw, Math.PI / 2],
          );
          for (let k = 0; k < 4; k++)
            upon(
              "lit",
              i,
              2,
              side * (w + 12 + k * 3.7),
              2.4,
              3.4,
              0.14,
              7,
              k % 2 ? "#2a4aa8" : "#3560c8",
              0.12 * side,
            );
        }
      }
      upon("lit", i, 2, 0, 6.5, w * 2 - 2, 0.6, 1, "#c9cfdf");
      upon("glow", i, 2, 0, 6.1, w * 1.3, 0.12, 0.3, "#fff6dc");
    }
    // Grande roue habitée qui tourne à côté.
    const q = at(t, (f.from + f.to) / 2, 62, 2),
      wheel = actor((add) => {
        add("ring", "#dfe4f0", [0, 0, 0], [26, 26, 60]);
        add("ring", "#8f97ad", [0, 0, 0], [19, 19, 22]);
        add("cyl14", "#eef1f8", [0, 0, 0], [4.4, 15, 4.4], [Math.PI / 2, 0, 0]);
        for (let k = 0; k < 6; k++)
          add(
            "box",
            "#b9c0d2",
            [Math.cos(k * 1.047) * 13, Math.sin(k * 1.047) * 13, 0],
            [22, 1.4, 1.4],
            [0, 0, k * 1.047],
          );
        for (let k = 0; k < 18; k++)
          add(
            "box",
            k % 3 ? "#ffd98a" : "#7fe0ff",
            [Math.cos(k * 0.349) * 26, Math.sin(k * 0.349) * 26, 0],
            [2.6, 1.1, 5.4],
            [0, 0, k * 0.349 + 1.57],
          );
      });
    wheel.position.set(q.x, q.y + 14, q.z);
    movers.push((time) => wheel.rotation.set(0.35, -q.yaw + 0.6, time * 0.16));
  }

  // ---------- Comète le long de la voie de gauche ----------
  {
    const f = forks[t][2],
      a = at(t, f.from + 30, -46, 1),
      b = at(t, f.to - 30, -58, 1),
      comet = new T.Group(),
      turn = Math.atan2(b.x - a.x, b.z - a.z);
    halo(comet, flare, "#ffffff", 0, 0, 0, 22, 22, 1);
    halo(comet, flare, "#7fe0ff", 0, 0, 0, 58, 58, 0.8);
    for (let n = 1; n < 22; n++) {
      const size = 17 + n * 1.1;
      halo(
        comet,
        flare,
        n % 3 ? "#7fd4ff" : "#ffffff",
        Math.sin(n * 0.5) * n * 0.1,
        0,
        -n * 6.5,
        size,
        size,
        0.55 * (1 - n / 22) ** 1.3,
      );
    }
    group.add(comet);
    comet.rotation.y = turn;
    movers.push((time) => {
      const u = 0.5 + 0.5 * Math.sin(time * 0.12);
      comet.position.set(
        a.x + (b.x - a.x) * u,
        (a.y + b.y) / 2 + 20 + Math.sin(time * 0.3) * 4,
        a.z + (b.z - a.z) * u,
      );
    });
  }

  // ---------- Trou noir près de la voie de droite ----------
  {
    const f = forks[t][2],
      q = at(t, (f.from + f.to) / 2, 78, 2),
      hole = new T.Group();
    hole.position.set(q.x, q.y + 12, q.z);
    halo(hole, flare, "#ff9a4a", 0, 0, 0, 150, 110, 0.5);
    mesh(
      hole,
      new T.SphereGeometry(15, 32, 20),
      basic("#000000", { fog: false }),
    );
    const swirl = texture(512, 512, (g, w) => {
      for (let i = 0; i < 2600; i++) {
        const r = 0.31 + Math.random() ** 1.4 * 0.19,
          a = Math.random() * 6.28,
          heat = 1 - (r - 0.31) / 0.19;
        g.strokeStyle = `hsla(${18 + heat * 30},100%,${45 + heat * 45}%,${0.1 + heat * 0.35})`;
        g.lineWidth = 1 + heat * 2;
        g.beginPath();
        g.arc(w / 2, w / 2, r * w, a, a + 0.3 + Math.random() * 0.9);
        g.stroke();
      }
    });
    const disk = mesh(
      hole,
      new T.PlaneGeometry(104, 104),
      basic("#ffffff", {
        map: swirl,
        transparent: true,
        side: T.DoubleSide,
        depthWrite: false,
        blending: T.AdditiveBlending,
        fog: false,
      }),
    );
    const tilt = new T.Group();
    tilt.rotation.set(-1.28, 0.24, 0);
    hole.add(tilt);
    tilt.add(disk);
    // Lumière courbée au-dessus et au-dessous de l’horizon.
    const lens = mesh(
      hole,
      new T.TorusGeometry(16.4, 0.7, 8, 60),
      basic("#ffd9a0", { fog: false }),
    );
    movers.push((time, dt, camera) => {
      disk.rotation.z = -time * 0.5;
      lens.quaternion.copy(camera.quaternion);
    });
    group.add(hole);
  }

  // ---------- Trafic : navettes, satellites, astronautes ----------
  for (let n = 0; n < 5; n++) {
    const ship = actor((add) => {
      add(
        "cone9",
        "#eef1f8",
        [0, 0, -3.2],
        [1.1, 4, 0.8],
        [-Math.PI / 2, 0, 0],
      );
      add("box", "#eef1f8", [0, 0, 0.8], [2, 1.2, 4]);
      add(
        "box",
        ["#1c9a4b", "#d8262f", "#ffcf2e", "#2f8fff", "#a57bff"][n],
        [0, 0.1, 1.6],
        [6.4, 0.2, 2.2],
      );
      for (const e of [-1, 1])
        add(
          "cyl8",
          "#5a6078",
          [e * 2.2, 0, 2.4],
          [0.5, 2.4, 0.5],
          [Math.PI / 2, 0, 0],
        );
      add("gem", "#5fd8ff", [0, 0.6, -1.2], [0.7, 0.4, 1]);
    });
    for (const e of [-1, 1])
      halo(ship, flare, "#6fc4ff", e * 2.2, 0, 4.2, 4, 4, 1);
    movers.push((time) => {
      const a = n * 1.26 + time * (0.07 + n * 0.012) * (n % 2 ? -1 : 1),
        r = 150 + n * 40;
      ship.position.set(
        Math.cos(a) * r,
        34 + n * 9 + Math.sin(time * 0.5 + n) * 6,
        Math.sin(a) * r,
      );
      ship.rotation.set(0, n % 2 ? -a : Math.PI - a, n % 2 ? 0.3 : -0.3);
      ship.scale.setScalar(1.5);
    });
  }
  for (let n = 0; n < 6; n++) {
    const q = rim(150 + n * 262, n % 2 ? -1 : 1, 7 + rand() * 4),
      man = actor((add) => {
        add("box", "#f4f6fb", [0, 0, 0], [0.9, 1.2, 0.6]);
        add("box", "#c9d2e2", [0, 0.1, 0.5], [0.8, 1.1, 0.5]);
        add("ball", "#f4f6fb", [0, 1, 0], [0.5, 0.5, 0.5]);
        add("ball", "#ffb84a", [0, 1, -0.16], [0.4, 0.34, 0.42]);
        for (const e of [-1, 1]) {
          add(
            "box",
            "#f4f6fb",
            [e * 0.75, 0.3, -0.1],
            [0.32, 0.95, 0.34],
            [0, 0, e * 0.9],
          );
          add(
            "box",
            "#f4f6fb",
            [e * 0.26, -1.05, 0],
            [0.36, 1.1, 0.4],
            [e * 0.25, 0, 0],
          );
          add("box", flagTone(n), [e * 0.75, 0.3, -0.29], [0.2, 0.2, 0.05]);
        }
      });
    man.scale.setScalar(1.3);
    movers.push((time) => {
      man.position.set(
        q.x,
        q.y + 4.4 + Math.sin(time * 0.6 + n * 2) * 1.1,
        q.z,
      );
      man.rotation.set(
        Math.sin(time * 0.3 + n) * 0.5,
        -q.yaw + time * 0.1,
        Math.sin(time * 0.4 + n) * 0.5,
      );
    });
  }
  for (let n = 0; n < 5; n++) {
    const q = rim(60 + n * 320, n % 2 ? 1 : -1, 24 + rand() * 10),
      sat = actor((add) => {
        add("box", "#ffcf6a", [0, 0, 0], [2, 2, 2.6]);
        add("dome", "#eef1f8", [0, 1.8, 0], [1.6, 0.6, 1.6], [Math.PI, 0, 0]);
        for (const e of [-1, 1])
          for (let k = 0; k < 3; k++)
            add(
              "box",
              k % 2 ? "#2a4aa8" : "#3f6ad8",
              [e * (2.6 + k * 2.1), 0, 0],
              [1.9, 0.08, 2.6],
            );
      });
    movers.push((time) => {
      sat.position.set(q.x, q.y + 15 + Math.sin(time * 0.3 + n), q.z);
      sat.rotation.set(0.4, time * 0.14 + n, 0.3);
    });
  }

  // ---------- Étoiles filantes ----------
  const streak = solid((add) =>
    add("cone6", "#ffffff", [0, 0, 0], [0.5, 60, 0.5], [Math.PI / 2, 0, 0]),
  );
  for (let n = 0; n < 4; n++) {
    const m = mesh(
        sky,
        streak,
        basic("#dff4ff", {
          transparent: true,
          fog: false,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      ),
      from = new T.Vector3(),
      way = new T.Vector3();
    let life = 1 + n * 1.7,
      age = 0;
    movers.push((time, dt) => {
      age += dt;
      if (age > life) {
        age = 0;
        life = 2 + Math.random() * 6;
        const a = Math.random() * 6.28;
        from.set(
          Math.cos(a) * 420,
          140 + Math.random() * 170,
          Math.sin(a) * 420,
        );
        way
          .set(
            Math.random() - 0.5,
            -0.25 - Math.random() * 0.3,
            Math.random() - 0.5,
          )
          .normalize();
        m.lookAt(m.getWorldPosition(new T.Vector3()).add(way));
      }
      m.position.copy(from).addScaledVector(way, age * 420);
      m.material.opacity = Math.max(0, Math.min(1, age * 6) * (1 - age / 0.9));
    });
  }
  function flagTone(n) {
    return ["#1c9a4b", "#d8262f", "#ffcf2e"][n % 3];
  }
}
