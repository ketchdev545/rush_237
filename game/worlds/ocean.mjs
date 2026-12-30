// Grand Bleu : fond marin du golfe de Guinée, coraux, épave et cité engloutie.
import * as T from "three";
import { at, forkAt, forks, half, lap, node } from "../track.mjs";
import { basic, halo, mesh } from "../art.mjs";
import { solid } from "../kit.mjs";
import { helpers } from "./common.mjs";

const CORAL = [
    "#ff5f7a",
    "#ff8a4a",
    "#ffc04a",
    "#c65fe0",
    "#ff7ac0",
    "#4ad8c0",
  ],
  WEED = ["#2f8a5a", "#4aa860", "#7aa83f", "#1f7a66", "#a85a4a"],
  STONE = ["#5c8583", "#6d9790", "#4d7276"];

export function ocean(ctx) {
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
      rim,
      upon,
      ground,
      movers,
    } = ctx,
    { actor } = helpers(ctx);

  ground((x, y, z, d) => {
    const n = land.ripple(x * 3.1, z * 3.1);
    if (d > 110) return n > 0 ? "#3f7f86" : "#35707a";
    return n > 0.7 ? "#8fae92" : n > -0.5 ? "#d8c794" : "#c4b483";
  });

  // ---------- Flore ----------
  function weeds(x, y, z, j, tall = 1) {
    const hex = pick(WEED);
    for (let n = 0; n < 5; n++) {
      const a = rand() * 6.28,
        r = rand() * 0.8,
        bx = x + Math.cos(a) * r,
        bz = z + Math.sin(a) * r,
        h = (1.6 + rand() * 3.2) * tall,
        w = 0.13 + rand() * 0.12,
        c = Math.cos(a * 3) * w,
        d = Math.sin(a * 3) * w;
      for (let k = 0; k < 3; k++) {
        const u = k / 3,
          v = (k + 1) / 3,
          e = 1 - v * 0.75,
          f = 1 - u * 0.75;
        kit.quad(
          "sway",
          sector(j),
          hex,
          [bx - c * f, y + h * u - 0.2, bz - d * f],
          [bx + c * f, y + h * u - 0.2, bz + d * f],
          [bx + c * e, y + h * v - 0.2, bz + d * e],
          [bx - c * e, y + h * v - 0.2, bz - d * e],
          [
            [0, u * 0.9],
            [1, u * 0.9],
            [1, v * 0.9],
            [0, v * 0.9],
          ],
        );
      }
    }
  }
  function coral(x, y, z, j, size = 1) {
    const s = sector(j),
      hex = pick(CORAL),
      kind = Math.floor(rand() * 5);
    if (kind === 0)
      // Branches qui se ramifient.
      for (let n = 0; n < 6; n++) {
        const a = n * 1.05 + rand(),
          lean = 0.35 + rand() * 0.35,
          h = (0.9 + rand()) * size;
        kit.add(
          "lit",
          s,
          "cone6",
          hex,
          [
            x + Math.sin(a) * lean * h * 0.6,
            y + h * 0.5,
            z + Math.cos(a) * lean * h * 0.6,
          ],
          [0.2 * size, h * 1.3, 0.2 * size],
          [Math.cos(a) * lean, 0, -Math.sin(a) * lean],
        );
      }
    else if (kind === 1)
      kit.add(
        "lit",
        s,
        "ball",
        hex,
        [x, y + 0.3 * size, z],
        [1.1 * size, 0.8 * size, 1.1 * size],
        [0, rand() * 6, 0],
        { ao: 0.5 },
      );
    else if (kind === 2)
      for (let n = 0; n < 5; n++) {
        const h = (0.8 + rand() * 1.4) * size,
          px = x + (rand() - 0.5) * 1.3 * size,
          pz = z + (rand() - 0.5) * 1.3 * size;
        kit.add(
          "lit",
          s,
          "cyl8",
          hex,
          [px, y + h / 2, pz],
          [0.24 * size, h, 0.24 * size],
          [0, 0, 0],
          { ao: 0.5 },
        );
        kit.add(
          "lit",
          s,
          "cyl8",
          "#3a2440",
          [px, y + h, pz],
          [0.17 * size, 0.03, 0.17 * size],
        );
      }
    else if (kind === 3)
      // Corail en table.
      for (let n = 0; n < 3; n++)
        kit.add(
          "lit",
          s,
          "cyl8",
          hex,
          [x + n * 0.3 * size, y + (0.5 + n * 0.55) * size, z],
          [(1.5 - n * 0.35) * size, 0.12, (1.2 - n * 0.3) * size],
          [0.06, n, 0.05],
          { ao: 0.3 },
        );
    else {
      const a = rand() * 3;
      for (let n = -3; n <= 3; n++)
        kit.add(
          "lit",
          s,
          "box",
          hex,
          [
            x + Math.cos(a) * n * 0.2 * size,
            y + 0.8 * size,
            z - Math.sin(a) * n * 0.2 * size,
          ],
          [0.1, 1.8 * size, 0.05],
          [0, a, -n * 0.2],
        );
    }
  }
  function boulder(x, y, z, j, r) {
    kit.add(
      "lit",
      sector(j),
      "gem",
      pick(STONE),
      [x, y + r * 0.3, z],
      [r, r * (0.7 + rand() * 0.5), r * 0.9],
      [rand(), rand() * 6, 0],
      { ao: 0.4 },
    );
  }
  scatter(5, 9.8, 34, 0.7, (x, y, z, j) =>
    weeds(x, y, z, j, 0.8 + rand() * 0.9),
  );
  scatter(8, 10.2, 26, 1, (x, y, z, j) =>
    coral(x, y, z, j, 0.8 + rand() * 1.1),
  );
  scatter(26, 14, 48, 3, (x, y, z, j) => {
    boulder(x, y, z, j, 2 + rand() * 3);
    for (let n = 0; n < 3; n++)
      coral(x + (rand() - 0.5) * 6, y + 0.4, z + (rand() - 0.5) * 6, j, 0.9);
  });
  scatter(58, 52, 130, 12, (x, y, z, j) =>
    boulder(x, y, z, j, 9 + rand() * 11),
  );
  islands(4, 0.8, (x, y, z, i) =>
    rand() < 0.55 ? weeds(x, y, z, i, 1.1) : coral(x, y, z, i, 0.9),
  );

  // ---------- Cité engloutie : colonnes et frontons brisés ----------
  const column = (x, y, z, j, h, broken) => {
    const s = sector(j);
    kit.box("lit", s, "#b9cfc0", x, y + 0.3, z, 2.1, 0.7, 2.1);
    for (let n = 0; n < Math.floor(h / 1.7); n++)
      kit.add(
        "lit",
        s,
        "cyl8",
        n % 2 ? "#c9dccb" : "#b4ccbd",
        [x + (rand() - 0.5) * 0.08, y + 1.5 + n * 1.7, z],
        [0.74 - n * 0.02, 1.68, 0.74 - n * 0.02],
        [0, rand(), 0],
        { ao: 0.2 },
      );
    if (!broken) kit.box("lit", s, "#c9dccb", x, y + h + 0.6, z, 2, 0.6, 2);
  };
  for (const [from, to] of [
    [104, 330],
    [752, 806],
    [1146, 1206],
    [1540, 1580],
  ])
    for (let i = from; i < to; i += 13)
      for (const side of [-1, 1]) {
        const p = rim(i, side, 3.6 + rand());
        const y = land.height(p.x, p.z),
          broken = rand() < 0.45,
          h = broken ? 3 + rand() * 4 : 9.6;
        column(p.x, y, p.z, i, h, broken);
        if (!broken && rand() < 0.5) {
          const q = rim(i + 6.5, side, 4.1);
          kit.box(
            "lit",
            sector(i),
            "#c4d8c8",
            q.x,
            y + 11,
            q.z,
            1.7,
            1.1,
            14,
            -q.yaw + (rand() - 0.5) * 0.12,
            { ao: 0.3 },
          );
        }
      }

  // ---------- Grotte : arches de roche et cristaux sur la voie de gauche ----------
  const cave = forks[t][1];
  for (let i = cave.from + 58; i < cave.to - 58; i += 9) {
    const p = at(t, i, 0, 1),
      s = sector(i);
    for (let n = 0; n <= 10; n++) {
      const a = (n / 10) * Math.PI,
        r = 9.4 + rand() * 0.8,
        x = Math.cos(a) * r,
        h = Math.sin(a) * r * 1.02 - 0.6;
      kit.add(
        "lit",
        s,
        "gem",
        pick(["#2f5a62", "#3a6a6e", "#285058"]),
        [p.x + x * Math.cos(p.yaw), p.y + h, p.z + x * Math.sin(p.yaw)],
        [2.6, 2.4, 5.6],
        [rand() * 0.4, -p.yaw + rand() * 0.4, rand()],
      );
    }
    for (const side of [-1, 1]) {
      const hex = pick(["#4affe0", "#ff6ae0", "#8a7bff"]),
        x = side * (node(t, i, 1).w + 1),
        c = [p.x + x * Math.cos(p.yaw), p.y, p.z + x * Math.sin(p.yaw)];
      for (let n = 0; n < 3; n++)
        kit.add(
          "glow",
          s,
          "cone6",
          hex,
          [
            c[0] + (rand() - 0.5) * 0.8,
            c[1] + 1.4 + n * 0.3,
            c[2] + (rand() - 0.5) * 1.6,
          ],
          [0.2, 1.3 + rand(), 0.2],
          [(rand() - 0.5) * 0.8, 0, side * 0.45],
        );
    }
  }

  // ---------- Épave échouée près de la voie de droite ----------
  {
    const f = forks[t][0],
      i = f.from + 130,
      p = rim(i, 1, 17),
      y = land.height(p.x, p.z) + 3,
      turn = -p.yaw + 0.25,
      s = sector(i),
      c = Math.cos(turn),
      d = Math.sin(turn),
      b = (hex, u, h, v, w, hh, l, tip = 0.22) =>
        kit.add(
          "lit",
          s,
          "box",
          hex,
          [p.x + u * c + v * d, y + h, p.z - u * d + v * c],
          [w, hh, l],
          [0, turn, tip],
          { ao: 0.4 },
        );
    for (let v = -26; v <= 26; v += 2) {
      const taper = 1 - Math.abs(v / 30) ** 2.4;
      for (const e of [-1, 1])
        for (let h = 0; h < 4; h++)
          if (rand() < 0.84)
            b(
              pick(["#a5815c", "#8f7050", "#b8946a"]),
              e * (3 + h * 0.75) * taper,
              h * 1.5 - e * 0.9,
              v,
              0.35,
              1.4,
              1.9,
            );
      if (v % 4 === 0) b("#7d6248", 0, -1.4, v, 7 * taper, 0.4, 0.5);
    }
    for (const v of [-12, 6]) {
      b("#a5815c", -2, 9, v, 0.6, 18, 0.6, 0.32);
      b("#a5815c", -4, 12, v, 9, 0.35, 0.35, 0.32);
      b("#c9b48a", -4, 9.6, v + 0.3, 7.6, 4, 0.08, 0.32);
    }
    for (let n = 0; n < 16; n++)
      coral(
        p.x + (rand() - 0.5) * 26,
        y - 3,
        p.z + (rand() - 0.5) * 46,
        i,
        1.1,
      );
    // Coffre entrouvert et pièces.
    const q = rim(i - 6, 1, 3.4),
      gy = land.height(q.x, q.z);
    kit.box("lit", s, "#7a4a2a", q.x, gy + 0.5, q.z, 1.7, 1, 1.1, -q.yaw);
    kit.add(
      "lit",
      s,
      "box",
      "#8a5a34",
      [q.x, gy + 1.35, q.z + 0.5],
      [1.7, 0.3, 1.1],
      [0.8, -q.yaw, 0],
    );
    for (let n = 0; n < 26; n++)
      kit.add(
        "glow",
        s,
        "cyl8",
        "#ffd84a",
        [
          q.x + (rand() - 0.5) * 2.4,
          gy + 0.2 + rand() * 0.9,
          q.z + (rand() - 0.5) * 2.4,
        ],
        [0.13, 0.04, 0.13],
        [rand() * 3, 0, rand() * 3],
      );
  }

  // ---------- Rayons de lumière venus de la surface ----------
  // Chaque rayon est clair au centre et s’éteint vers les bords et les bouts.
  scatter(30, 13, 50, 1, (x, y, z, j) => {
    const w = 2.5 + rand() * 5,
      a = rand() * 0.9 - 0.45,
      c = Math.cos(a) * w,
      d = Math.sin(a) * w,
      hex = pick(["#8fdfe8", "#74ccdc", "#a8f0f0"]),
      point = (u, e) => [
        x + u * 17 + e * c * (1.7 - u),
        y - 1 + u * 66,
        z + u * 7 + e * d * (1.7 - u),
      ];
    for (const e of [-1, 1])
      for (const [low, high] of [
        [0, 0.55],
        [1, 0.55],
      ])
        kit.quad(
          "beam",
          sector(j),
          ["#000000", "#000000", hex, "#000000"],
          point(low, e),
          point(low, 0),
          point(high, 0),
          point(high, e),
        );
  });

  // ---------- Bulles : colonnes animées dans le shader ----------
  {
    const p = [],
      seed = [];
    for (let i = 0; i < lap; i += 22)
      for (const side of [-1, 1]) {
        const q = rim(i, side, 1.4 + rand() * 7),
          y = land.height(q.x, q.z);
        for (let n = 0; n < 7; n++) {
          p.push(q.x + (rand() - 0.5) * 0.9, y, q.z + (rand() - 0.5) * 0.9);
          seed.push(rand(), 0.5 + rand());
        }
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setAttribute("seed", new T.Float32BufferAttribute(seed, 2));
    const mat = new T.ShaderMaterial({
      uniforms: { clock: ctx.clock, scale: { value: 500 } },
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec2 seed; uniform float clock, scale; varying float vFade;
void main(){
  float u = fract(seed.x + clock * 0.09 * seed.y);
  vec3 p = position + vec3(sin(u * 22.0 + seed.x * 9.0) * 0.35, u * 24.0, cos(u * 18.0) * 0.3);
  vec4 m = modelViewMatrix * vec4(p, 1.0);
  vFade = smoothstep(0.0, 0.08, u) * (1.0 - u) * smoothstep(120.0, 40.0, -m.z);
  gl_PointSize = min(60.0, (0.12 + 0.3 * u) * seed.y * scale / max(1.0, -m.z));
  gl_Position = projectionMatrix * m;
}`,
      fragmentShader: `varying float vFade;
void main(){
  vec2 q = gl_PointCoord * 2.0 - 1.0; float d = length(q);
  if (d > 1.0) discard;
  float rim = smoothstep(0.55, 0.95, d), shine = smoothstep(0.35, 0.0, length(q - vec2(-0.35, -0.4)));
  gl_FragColor = vec4(vec3(0.8, 1.0, 1.0), (rim * 0.7 + shine + 0.08) * vFade);
}`,
    });
    const points = new T.Points(g, mat);
    points.frustumCulled = false;
    group.add(points);
  }

  // ---------- Bancs de poissons ----------
  const fish = solid((add) => {
    add("gem", "#ffffff", [0, 0, 0], [0.16, 0.3, 0.62]);
    add(
      "roof",
      "#e8f4ff",
      [0, 0, 0.78],
      [0.05, 0.5, 0.62],
      [-Math.PI / 2, 0, 0],
    );
    add("roof", "#e8f4ff", [0, 0.28, 0], [0.04, 0.3, 0.5]);
    for (const e of [-1, 1])
      add("gem", "#10141c", [e * 0.12, 0.05, -0.4], [0.05, 0.06, 0.06]);
  });
  const lit = new T.MeshLambertMaterial({
      vertexColors: true,
      side: T.DoubleSide,
    }),
    o = new T.Object3D(),
    ahead = new T.Vector3();
  [
    [150, -1, "#ffb02e", 26],
    [320, 1, "#ff6a8a", 26],
    [600, 1, "#4ad8ff", 34],
    [780, -1, "#ffe25a", 26],
    [1000, 1, "#ff8a4a", 34],
    [1190, -1, "#8affc8", 26],
    [1400, 1, "#d0a0ff", 34],
    [1560, 1, "#ffb02e", 26],
  ].forEach(([i, side, hex, count], n) => {
    const p = rim(i, side, 9),
      school = new T.InstancedMesh(fish, lit, count),
      seeds = Array.from({ length: count }, () => [
        rand() * 6.28,
        rand() * 2 - 1,
        rand() * 2 - 1,
        0.7 + rand() * 0.7,
      ]);
    school.frustumCulled = false;
    const tint = new T.Color();
    seeds.forEach((s, k) =>
      school.setColorAt(
        k,
        tint.set(hex).offsetHSL(s[1] * 0.03, 0, s[2] * 0.08),
      ),
    );
    group.add(school);
    const place = (time, [a, u, v, w], out) => {
      const b = time * 0.42 * (n % 2 ? 1 : -1) + a * 0.42 + n;
      return out.set(
        p.x + Math.cos(b) * (9 + u * 2.4),
        p.y + 3.4 + v * 1.7 + Math.sin(time * 0.8 + a) * 0.5,
        p.z +
          Math.sin(b * 1.0) * (15 + u * 3) +
          Math.sin(time * 1.4 + a * 3) * 0.3 * w,
      );
    };
    movers.push((time, dt, camera) => {
      // Un banc hors de vue n’est pas recalculé.
      school.visible =
        Math.hypot(camera.position.x - p.x, camera.position.z - p.z) < 170;
      if (!school.visible) return;
      seeds.forEach((s, k) => {
        place(time, s, o.position);
        place(time + 0.12, s, ahead);
        o.lookAt(ahead);
        o.rotateY(Math.PI + Math.sin(time * 11 * s[3] + s[0]) * 0.28);
        o.scale.setScalar(s[3] * 1.15);
        o.updateMatrix();
        school.setMatrixAt(k, o.matrix);
      });
      school.instanceMatrix.needsUpdate = true;
    });
  });

  // ---------- Méduses lumineuses ----------
  const bell = new T.SphereGeometry(
      1,
      14,
      8,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.52,
    ),
    strands = solid((add) => {
      for (let n = 0; n < 9; n++) {
        const a = (n / 9) * 6.28,
          r = 0.35 + (n % 3) * 0.2,
          l = 1.6 + (n % 4) * 0.6;
        add(
          "box",
          "#ffffff",
          [Math.cos(a) * r, -l / 2, Math.sin(a) * r],
          [0.035, l, 0.035],
        );
      }
    });
  const drift = (i, road, side, d, up, hex, size) => {
    const p = road
        ? at(t, i, side * (node(t, i, road).w + d), road)
        : rim(i, side, d),
      g = new T.Group(),
      soft = (opacity) =>
        basic(hex, {
          transparent: true,
          opacity,
          side: T.DoubleSide,
          depthWrite: false,
          blending: T.AdditiveBlending,
        });
    const cap = mesh(g, bell, soft(0.55)),
      core = mesh(g, bell, soft(0.5));
    core.scale.set(0.6, 0.5, 0.6);
    const tail = mesh(g, strands, soft(0.6));
    halo(g, flare, hex, 0, 0, 0, 4.4, 4.4, 0.45);
    group.add(g);
    const phase = rand() * 6;
    movers.push((time) => {
      const beat = Math.sin(time * 1.9 + phase);
      cap.scale.set(1 + beat * 0.12, 0.9 - beat * 0.16, 1 + beat * 0.12);
      tail.scale.set(1 - beat * 0.1, 1 + beat * 0.12, 1 - beat * 0.1);
      g.position.set(
        p.x + Math.sin(time * 0.23 + phase) * 1.6,
        p.y + up + Math.sin(time * 0.5 + phase) * 1.2,
        p.z + Math.cos(time * 0.2 + phase) * 1.6,
      );
      g.scale.setScalar(size);
    });
  };
  const glow = ["#ff7ad8", "#7ad8ff", "#a58aff", "#7affd0"];
  for (let n = 0; n < 12; n++)
    drift(
      70 + n * 128,
      0,
      n % 2 ? 1 : -1,
      5 + rand() * 6,
      6 + rand() * 4,
      glow[n % 4],
      1.2 + rand(),
    );
  for (let n = 0; n < 7; n++)
    drift(
      940 + n * 20,
      2,
      n % 2 ? 1 : -1,
      2.6 + rand() * 2,
      3 + rand() * 4,
      glow[n % 4],
      1 + rand(),
    );

  // ---------- Grands animaux ----------
  const swim = (body, radius, height, pace, phase, bank = 0.12) =>
    movers.push((time) => {
      const a = phase + time * pace;
      body.position.set(
        Math.cos(a) * radius,
        height + Math.sin(time * 0.35 + phase) * 4,
        Math.sin(a) * radius * 0.92,
      );
      body.rotation.set(
        Math.cos(time * 0.35 + phase) * 0.08,
        pace > 0 ? Math.PI - a : -a,
        pace > 0 ? -bank : bank,
      );
    });
  for (let n = 0; n < 3; n++) {
    // Raie manta : deux ailes qui battent.
    const ray = actor((add) => {
      add("gem", "#24405a", [0, 0, 0], [1.3, 0.4, 2]);
      add("box", "#24405a", [0, 0, 4], [0.09, 0.09, 5]);
      for (const e of [-1, 1])
        add(
          "cone6",
          "#1a3048",
          [e * 0.6, 0, -2.2],
          [0.2, 1.3, 0.2],
          [-Math.PI / 2, 0, 0],
        );
    });
    const wings = [-1, 1].map((e) => {
      const w = actor((add) => {
        add(
          "roof",
          "#2d5070",
          [e * 2, 0, 0.1],
          [3.3, 4.2, 0.16],
          [Math.PI / 2, 0, (-e * Math.PI) / 2],
        );
        add(
          "roof",
          "#e4f0f4",
          [e * 1.8, -0.1, 0.1],
          [2.4, 3.2, 0.08],
          [Math.PI / 2, 0, (-e * Math.PI) / 2],
        );
      }, ray);
      movers.push(
        (time) => (w.rotation.z = e * Math.sin(time * 1.6 + n * 2) * 0.42),
      );
      return w;
    });
    ray.scale.setScalar(1.3);
    ray.userData = wings;
    swim(ray, 175 + n * 45, 11 + n * 5, 0.045 * (n % 2 ? -1 : 1), n * 2.1);
  }
  const whale = actor((add) => {
    add("ball", "#3a5f7f", [0, 0, 0], [4.4, 4, 13]);
    add("ball", "#c4d6da", [0, -1.4, -1], [3.7, 3.1, 11.4]);
    add("gem", "#3a5f7f", [0, 0.6, 14], [1.7, 1.5, 7]);
    add("roof", "#33546f", [0, 4, 4], [0.5, 2, 2.6]);
    for (const e of [-1, 1]) {
      add(
        "box",
        "#33546f",
        [e * 5.4, -1.6, -3],
        [5.4, 0.4, 2],
        [0, e * 0.5, e * -0.25],
      );
      add("gem", "#0e1620", [e * 3.6, 0.2, -8.6], [0.3, 0.36, 0.36]);
    }
  });
  const fluke = actor((add) => {
    for (const e of [-1, 1])
      add("box", "#33546f", [e * 2.6, 0, 1], [5, 0.35, 2.4], [0, -e * 0.5, 0]);
  }, whale);
  fluke.position.set(0, 0.6, 20);
  movers.push((time) => (fluke.rotation.x = Math.sin(time * 1.1) * 0.35));
  swim(whale, 235, 30, 0.022, 0.6, 0.06);
  for (let n = 0; n < 4; n++) {
    const turtle = actor((add) => {
      add("dome", "#5a7a3a", [0, 0, 0], [1.2, 0.8, 1.5]);
      add("gem", "#c9c48a", [0, -0.05, 0], [1.1, 0.25, 1.4]);
      add("gem", "#8a9a5a", [0, 0.1, -1.8], [0.34, 0.3, 0.5]);
      for (const e of [-1, 1]) {
        add(
          "box",
          "#8a9a5a",
          [e * 1.4, 0, -0.8],
          [1.5, 0.1, 0.55],
          [0, e * 0.5, 0],
        );
        add(
          "box",
          "#8a9a5a",
          [e * 0.9, 0, 1.3],
          [0.8, 0.1, 0.4],
          [0, -e * 0.6, 0],
        );
      }
    });
    swim(turtle, 120 + n * 32, 7 + n * 2.5, 0.05 * (n % 2 ? 1 : -1), n * 1.6);
  }

  // Sous-marin d’exploration et son phare.
  const sub = actor((add) => {
    add("ball", "#ff8a1f", [0, 0, 0], [2.2, 2.2, 5.6]);
    add("cyl8", "#ff8a1f", [0, 2.6, 0.4], [1, 1.8, 1]);
    add("box", "#e9edf5", [0, 0, 5.4], [5, 0.25, 1.2]);
    add("box", "#e9edf5", [0, 0, 5.4], [0.25, 5, 1.2]);
    for (const e of [-1, 1])
      for (let n = 0; n < 3; n++)
        add("ball", "#bff4ff", [e * 1.95, 0.4, -2 + n * 1.9], [0.35, 0.5, 0.5]);
  });
  halo(sub, flare, "#fff4c0", 0, 0, -6, 9, 9, 0.9);
  swim(sub, 150, 15, -0.03, 3.4, 0);

  // Bouées lumineuses qui guident les pilotes.
  for (let i = 8; i < lap; i += 24)
    if (!forkAt(t, i))
      for (const side of [-1, 1]) {
        const w = half(t, i) + 0.6;
        upon(
          "glow",
          i,
          0,
          side * w,
          1.15,
          0.26,
          0.26,
          0.26,
          side < 0 ? "#ffb14a" : "#4affd4",
        );
      }
}
