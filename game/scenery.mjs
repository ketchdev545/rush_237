// Décors des trois circuits : route, relief, végétation, bâtiments, public.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Kit } from "./kit.mjs";
import { at, lap, paths, wrap } from "./race.mjs";
import {
  basic,
  chevrons,
  halo,
  label,
  mesh,
  reflection,
  roadMap,
  skyMap,
  texture,
} from "./art.mjs";

// Ambiance de chaque ville. Le soleil est placé d’après light.dir.
export const moods = [
  {
    fog: ["#c98679", 0.0042],
    light: { color: "#ffb27a", power: 2.7, dir: [-0.86, 0.3, 0.42] },
    sky: ["#a58fce", "#7a4c4c", 1.55],
    rim: ["#ff9c8a", 0.8],
    road: {
      tint: [52, 45, 50],
      left: [0.5, 0.26, 0.16],
      right: [0.42, 0.24, 0.2],
      wet: 0.42,
      dust: 0.85,
    },
    dome: {
      stops: [
        [0, "#1c2350"],
        [0.3, "#4b4181"],
        [0.55, "#a4597f"],
        [0.74, "#ee8465"],
        [0.88, "#ffbd72"],
        [1, "#ffd99a"],
      ],
      stars: 260,
      clouds: [
        { n: 60, color: "#ffcf9a30", y: 0.72, spread: 0.24, size: 90 },
        { n: 60, color: "#5b356f2c", y: 0.55, spread: 0.4, size: 130 },
      ],
      sun: { y: 0.855, r: 24, glow: 380, color: "#ffd27a" },
    },
    env: {
      sky: ["#4c4f94", "#c2718c", "#ffb27a", "#ffe0ae"],
      ground: ["#6d4348", "#2c2030"],
      flash: "#fff3d6",
      lights: ["#ffd9a4", "#ffb98a", "#5a3a56", "#3a2a44"],
    },
  },
  {
    fog: ["#231f4f", 0.0052],
    light: { color: "#9db4ff", power: 1.5, dir: [0.5, 0.8, 0.2] },
    sky: ["#7480d8", "#5a2a55", 1.7],
    rim: ["#ff5fa8", 1.3],
    road: {
      tint: [20, 21, 34],
      left: [1, 0.12, 0.8],
      right: [0.1, 0.75, 1],
      wet: 1.35,
      dust: 0,
    },
    dome: {
      stops: [
        [0, "#03061c"],
        [0.4, "#0c1743"],
        [0.7, "#2a2a6e"],
        [0.9, "#6b3685"],
        [1, "#b9478f"],
      ],
      stars: 900,
      clouds: [{ n: 70, color: "#1b174030", y: 0.7, spread: 0.4, size: 120 }],
      sun: { y: 0.34, r: 16, glow: 110, color: "#c9e6ff" },
    },
    env: {
      sky: ["#1a2a6b", "#4a3a9c", "#c24a9a"],
      ground: ["#15132e", "#090a18"],
      flash: "#ffffff",
      lights: ["#ff4fa8", "#48e6ff", "#ffffff", "#20204a", "#12122c"],
    },
  },
  {
    fog: ["#e2bd8c", 0.0034],
    light: { color: "#ffd79a", power: 3.1, dir: [0.62, 0.62, -0.5] },
    sky: ["#cfd6ff", "#8a5a38", 1.5],
    rim: ["#ffe2b0", 0.7],
    road: {
      tint: [66, 58, 56],
      left: [0.2, 0.16, 0.1],
      right: [0.2, 0.16, 0.1],
      wet: 0.1,
      dust: 1,
    },
    dome: {
      stops: [
        [0, "#1f5fb4"],
        [0.45, "#4f93d6"],
        [0.7, "#9cc3dd"],
        [0.83, "#f3d3a0"],
        [0.92, "#ffc877"],
        [1, "#ffdca4"],
      ],
      stars: 0,
      clouds: [
        { n: 90, color: "#fff1d640", y: 0.5, spread: 0.36, size: 100 },
        { n: 50, color: "#ffd9a855", y: 0.74, spread: 0.2, size: 70 },
      ],
      sun: { y: 0.52, r: 20, glow: 260, color: "#fff0c0" },
    },
    env: {
      sky: ["#5a8ccc", "#a9c4dc", "#ffdba8"],
      ground: ["#8a5a3a", "#3c2a22"],
      flash: "#fffbe8",
      lights: ["#fff4d8", "#e8c79a", "#6b7f58", "#8a5a3a"],
    },
  },
];

const smooth = (a, b, x) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
// Tirage reproductible, pour un décor identique à chaque visite.
const seeded = (n) => () =>
  (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
// Relief doux sans texture : somme de sinus.
const ripple = (x, z) =>
  Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.024) +
  0.5 * Math.sin(x * 0.047 - z * 0.038) +
  0.25 * Math.sin(x * 0.11 + z * 0.09);

// Relief autour de la route. Le sol reste toujours sous la chaussée.
function terrain(t, far) {
  const samples = [];
  for (let i = 0; i < lap; i += 4) {
    const p = paths[t][i];
    samples.push([p.x, -p.y, p.h]);
  }
  function near(x, z) {
    let best = Infinity,
      low = Infinity,
      closest = 0;
    for (const [a, b, h] of samples) {
      const d = (a - x) ** 2 + (b - z) ** 2;
      if (d < best) {
        best = d;
        closest = h;
      }
      if (d < 576 && h < low) low = h;
    }
    return { d: Math.sqrt(best), h: Math.min(low, closest) };
  }
  function height(x, z) {
    const n = near(x, z);
    return n.h - 1 + (far(x, z, n.d) - n.h + 1) * smooth(13, 46, n.d);
  }
  return { near, height };
}

function ground(group, land, paint, half = 470, cell = 10) {
  const n = Math.round((half * 2) / cell),
    p = [],
    c = [],
    ix = [],
    col = new T.Color();
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= n; j++) {
      const x = -half + i * cell,
        z = -half + j * cell,
        near = land.near(x, z),
        y = land.height(x, z);
      p.push(x, y, z);
      col.set(paint(x, y, z, near.d));
      const f = 0.86 + 0.28 * Math.abs(Math.sin(x * 12.9 + z * 78.2));
      c.push(col.r * f, col.g * f, col.b * f);
      if (i < n && j < n) {
        const a = i * (n + 1) + j;
        ix.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return mesh(group, g, new T.MeshLambertMaterial({ vertexColors: true }));
}

function sea(group, y, hex, glint, sunDir) {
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
  // Traînée de lumière sous le soleil.
  if (glint) {
    const streak = map.clone();
    streak.repeat.set(5, 60);
    streak.needsUpdate = true;
    const g = new T.PlaneGeometry(120, 620);
    g.rotateX(-Math.PI / 2);
    const m = mesh(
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
    );
    m.rotation.y = Math.atan2(sunDir[0], sunDir[1]);
    return [map, streak];
  }
  return [map];
}

export function world(t, flare) {
  const mood = moods[t],
    group = new T.Group(),
    kit = new Kit(),
    rand = seeded(237 + t * 91),
    pick = (list) => list[Math.floor(rand() * list.length)],
    signs = new Map(),
    sector = (i) => Math.floor(wrap(i) / 200),
    animated = [];

  const map = roadMap(mood.road);
  map.wrapT = T.RepeatWrapping;
  map.anisotropy = 8;

  const windows = texture(256, 512, (g, w, h) => {
    const night = t === 1;
    g.fillStyle = night ? "#0f1428" : "#b8a48c";
    g.fillRect(0, 0, w, h);
    for (let x = 4; x < w; x += 16)
      for (let y = 5; y < h; y += 16) {
        g.fillStyle = night
          ? pick([
              "#10142a",
              "#171c36",
              "#0a0e20",
              "#2c3558",
              "#ffcf9e",
              "#9fd8ff",
              "#ffe6b8",
            ])
          : pick(["#4a5a70", "#5d6d80", "#3b4658", "#7d8b98", "#ffe2a6"]);
        g.fillRect(x, y, 10, 9);
      }
  });
  windows.wrapS = windows.wrapT = T.RepeatWrapping;

  const materials = {
    road: basic("#ffffff", { map }),
    lit: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    glow: basic("#ffffff", { vertexColors: true, fog: true }),
    tower:
      t === 1
        ? basic("#ffffff", { map: windows, vertexColors: true })
        : new T.MeshLambertMaterial({ map: windows, vertexColors: true }),
    pool: basic("#ffffff", {
      map: flare,
      vertexColors: true,
      transparent: true,
      opacity: 0.34,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  };

  // Ruban le long du circuit entre deux décalages (x, hauteur).
  function ribbon(layer, xa, ha, xb, hb, hex, step = 4, uv = false) {
    for (let i = 0; i < lap; i += step) {
      const c = typeof hex === "function" ? hex(i) : hex;
      if (!c) continue;
      const a = at(t, i, xa),
        b = at(t, i, xb),
        d = at(t, i + step, xa),
        e = at(t, i + step, xb);
      kit.quad(
        layer,
        sector(i),
        c,
        [a.x, a.y + ha, a.z],
        [b.x, b.y + hb, b.z],
        [e.x, e.y + hb, e.z],
        [d.x, d.y + ha, d.z],
        uv && [
          [0, i / 16],
          [1, i / 16],
          [1, (i + step) / 16],
          [0, (i + step) / 16],
        ],
      );
    }
  }
  // Volume posé au bord de la piste, orienté comme elle.
  function along(layer, i, x, y, w, h, d, hex, turn = 0, opts) {
    const p = at(t, i, x);
    kit.box(
      layer,
      sector(i),
      hex,
      p.x,
      p.y + y,
      p.z,
      w,
      h,
      d,
      -p.yaw + turn,
      opts,
    );
  }
  // Panneau. Ceux qui portent le même texte partagent un seul maillage.
  function sign(i, x, y, w, h, text, bg, fg, turn = 0) {
    const p = at(t, i, x),
      g = new T.PlaneGeometry(w, h);
    g.rotateY(-p.yaw + turn);
    g.translate(p.x, p.y + y, p.z);
    if (!signs.has(text))
      signs.set(text, {
        list: [],
        mat: bg
          ? label(text, bg, fg, w / h)
          : chevrons(text[0] === ">" ? 1 : -1),
      });
    signs.get(text).list.push(g);
    kit.box(
      "lit",
      sector(i),
      "#7d828f",
      p.x + Math.sin(p.yaw - turn) * 0.09,
      p.y + y,
      p.z - Math.cos(p.yaw - turn) * 0.09,
      w,
      h,
      0.14,
      -p.yaw + turn,
    );
  }

  // ---------- Route ----------
  ribbon("road", -8.3, 0, 8.3, 0, "#ffffff", 2, true);
  ribbon("lit", -9, -1, 9, -1, t === 1 ? "#151a2c" : "#7d5a40", 8);
  const flag = ["#1c9a4b", "#d8262f", "#ffcf2e"];
  for (const side of [-1, 1]) {
    const neon = side < 0 ? "#ff2562" : "#42eaff";
    if (t === 1) {
      ribbon("lit", side * 8.3, -1, side * 8.3, 1.02, "#3a4060", 4);
      ribbon("glow", side * 8.27, 0.82, side * 8.27, 1, neon, 4);
      ribbon("glow", side * 8.27, 0.14, side * 8.27, 0.2, neon, 4);
      ribbon("lit", side * 8.3, 1.02, side * 8.9, 1.02, "#4c5272", 4);
    } else if (t === 0) {
      // Glissière métallique ondulée sur poteaux.
      ribbon("lit", side * 8.3, -1, side * 8.3, 0.16, "#cbb79c", 4);
      ribbon("lit", side * 8.3, 0.16, side * 8.9, 0.16, "#e2cfb0", 4);
      for (const [a, b, o] of [
        [0.42, 0.56, 0.07],
        [0.56, 0.7, -0.07],
        [0.7, 0.84, 0.07],
      ])
        ribbon("lit", side * (8.3 + o), a, side * (8.3 - o), b, "#dfe6ee", 4);
    } else {
      // Muret peint aux couleurs du drapeau.
      ribbon("lit", side * 8.3, -1, side * 8.3, 0.72, "#efe6d6", 4);
      ribbon(
        "lit",
        side * 8.29,
        0.72,
        side * 8.29,
        1.02,
        (i) => flag[(i / 4) % 3],
        4,
      );
      ribbon("lit", side * 8.3, 1.02, side * 8.9, 1.02, "#cfc2ac", 4);
    }
    // Vibreurs à l’intérieur des virages serrés.
    ribbon(
      "lit",
      side * 7.55,
      0.035,
      side * 8.24,
      0.05,
      (i) =>
        paths[t][wrap(i + 1)].k * side > 0.012 &&
        ((i / 2) % 2 ? "#f3efe6" : "#e2322c"),
      2,
    );
    for (let i = 0; i < lap; i += 8) {
      const p = paths[t][i];
      if (t === 0) {
        along("lit", i, side * 8.42, 0.4, 0.12, 0.95, 0.14, "#8d949e");
        along(
          "glow",
          i,
          side * 8.24,
          0.63,
          0.03,
          0.1,
          0.16,
          i % 16 ? "#ffffff" : "#ff5a3c",
        );
      } else along("glow", i, side * 8.25, 0.56, 0.08, 0.1, 0.22, "#fff9dc");
      // Chevrons avant les virages.
      if (Math.abs(p.k) > 0.011 && side * p.k < 0 && i % 16 === 0) {
        along("lit", i, side * 8.75, 1.3, 0.12, 2.6, 0.14, "#3a3d48");
        sign(
          i,
          side * 8.75,
          2.45,
          4.2,
          1.05,
          p.k > 0 ? ">>>>" : "<<<<",
          null,
          null,
          side * 0.96,
        );
      }
    }
  }

  // Lampadaires et halos au sol.
  const lamp = ["#ffd7a0", "#fff3d6", "#ffe9c0"][t],
    lampStep = [64, 32, 64][t];
  for (let i = 16; i < lap; i += lampStep)
    for (const side of t === 1 ? [-1, 1] : [(i / lampStep) % 2 < 1 ? -1 : 1]) {
      along(
        "lit",
        i,
        side * 8.75,
        3.8,
        0.15,
        8,
        0.15,
        t === 1 ? "#394060" : "#6a6d74",
      );
      along(
        "lit",
        i,
        side * 7.6,
        7.8,
        2.5,
        0.12,
        0.2,
        t === 1 ? "#394060" : "#6a6d74",
      );
      along("glow", i, side * 6.6, 7.7, 1, 0.1, 0.34, lamp);
      if (t === 2) continue;
      const p = at(t, i, side * 5.6),
        s = 6.5,
        c = Math.cos(p.yaw) * s,
        d = Math.sin(p.yaw) * s;
      kit.quad(
        "pool",
        sector(i),
        lamp,
        [p.x - c - d, p.y + 0.06, p.z - d + c],
        [p.x + c - d, p.y + 0.06, p.z + d + c],
        [p.x + c + d, p.y + 0.06, p.z + d - c],
        [p.x - c + d, p.y + 0.06, p.z - d - c],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
      );
    }

  // ---------- Portiques ----------
  const texts = [
    [
      "RUSH 237 • DÉPART",
      "BIENVENUE À KRIBI",
      "PLAGE • OCÉAN ATLANTIQUE",
      "CHUTES DE LA LOBÉ",
    ],
    [
      "RUSH 237 • DÉPART",
      "DOUALA BY NIGHT",
      "PORT DE DOUALA",
      "LE WOURI NE DORT PAS",
    ],
    ["RUSH 237 • DÉPART", "YAOUNDÉ", "LES SEPT COLLINES", "ONGOLA • 237"],
  ][t];
  for (let n = 0; n < 4; n++) {
    const i = n * 400,
      tones = [
        ["#ff8f4a", "#35c8c0"],
        ["#ff2562", "#42eaff"],
        ["#1c9a4b", "#d8262f"],
      ][t];
    for (const side of [-1, 1])
      along(
        t === 1 ? "glow" : "lit",
        i,
        side * 8.75,
        3.6,
        0.5,
        9,
        0.6,
        tones[side < 0 ? 0 : 1],
      );
    sign(
      i,
      0,
      7.5,
      17.4,
      1.9,
      texts[n],
      n ? "#15182a" : "#c2ff30",
      n ? "#ffffff" : "#111423",
    );
    along("glow", i, 0, 6.42, 17, 0.1, 0.3, "#fff9dc");
  }
  // Damier de la ligne de départ.
  for (let a = 0; a < 16; a++)
    for (let b = 0; b < 3; b++)
      along(
        "lit",
        2.6 + b,
        -7.5 + a,
        0.02,
        1,
        0.03,
        1,
        (a + b) % 2 ? "#f5f5f0" : "#15151c",
      );

  // ---------- Public ----------
  const skins = ["#5b3a26", "#7a4b30", "#3f291c", "#8a5a3a"],
    shirts = [
      "#1c9a4b",
      "#d8262f",
      "#ffcf2e",
      "#f4f4f4",
      "#3f7bff",
      "#ff7a2e",
      "#c2ff30",
    ];
  const crowds = [new Kit(), new Kit()];
  function fan(i, x, y) {
    const p = at(t, i, x),
      k = crowds[Math.floor(rand() * 2)],
      s = 0.92 + rand() * 0.16,
      shirt = pick(shirts),
      up = rand() < 0.45;
    const part = (hex, dx, dy, w, h, d) =>
      k.box(
        "lit",
        0,
        hex,
        p.x + dx * Math.cos(p.yaw),
        p.y + y + dy * s,
        p.z + dx * Math.sin(p.yaw),
        w,
        h * s,
        d,
        -p.yaw,
      );
    part("#23283a", 0, 0.4, 0.32, 0.8, 0.24);
    part(shirt, 0, 1.08, 0.44, 0.6, 0.28);
    k.add(
      "lit",
      0,
      "gem",
      pick(skins),
      [p.x, p.y + y + 1.56 * s, p.z],
      [0.16, 0.19, 0.16],
    );
    for (const a of [-1, 1])
      part(
        up ? pick(skins) : shirt,
        a * 0.29,
        up ? 1.55 : 1.05,
        0.11,
        0.56,
        0.12,
      );
  }
  for (const side of [-1, 1])
    for (let i = -46; i < 34; i += 4) {
      for (let row = 0; row < 3; row++) {
        along(
          "lit",
          i,
          side * (10.6 + row * 1.5),
          -0.6 + row * 0.75,
          1.5,
          1.6 + row * 0.75,
          4.05,
          ["#aeb4c2", "#c2c7d2", "#d5d9e2"][row],
          0,
          { ao: 0.5 },
        );
        for (let j = 0; j < 3; j++)
          if (rand() < 0.68)
            fan(
              i - 1.4 + j * 1.35,
              side * (10.6 + row * 1.5),
              0.2 + row * 1.12,
            );
      }
      along(
        "lit",
        i,
        side * 12.4,
        6.1,
        5.4,
        0.14,
        4.05,
        flag[Math.floor((i + 46) / 4) % 3],
      );
      if ((i + 46) % 16 === 0)
        along("lit", i, side * 14.8, 2.6, 0.2, 7, 0.2, "#70768a");
    }

  // ---------- Décor propre à chaque ville ----------
  const land = terrain(
    t,
    [
      (x, z) => -17 + ripple(x, z) * 1.5,
      (x, z) => -13 + ripple(x, z) * 0.4,
      (x, z, d) =>
        -9 +
        (12 + 26 * (0.5 + 0.5 * ripple(x * 0.7, z * 0.7))) *
          smooth(40, 210, d) +
        46 * smooth(150, 330, d) * (0.45 + 0.4 * ripple(x * 0.6 + 40, z * 0.6)),
    ][t],
  );
  // Appelle fn(x, y, z, i, side) pour des points libres au bord de la piste.
  function scatter(step, min, max, room, fn, sides = [-1, 1]) {
    for (let i = 0; i < lap; i += step)
      for (const side of sides) {
        const j = i + rand() * step,
          off = min + rand() * (max - min),
          p = at(t, j, side * off);
        if (land.near(p.x, p.z).d < Math.min(off, room + 9.6) - 1.4) continue;
        if (land.near(p.x, p.z).d < room + 9.2) continue;
        const start = Math.min(wrap(j + 60), 110);
        if (start < 104 && off < 18) continue; // tribunes
        fn(p.x, land.height(p.x, p.z), p.z, j, side, p.yaw);
      }
  }

  if (t === 0) kribi();
  else if (t === 1) douala();
  else yaounde();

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

  function kribi() {
    ground(group, land, (x, y, z, d) => {
      if (y < -9.2) return "#8f7259";
      if (d < 15) return "#c79a6b";
      return ripple(x * 2, z * 2) > 0.45 && y > -6 ? "#7d8a4c" : "#e0b483";
    });
    animated.push(...sea(group, -10.2, "#4f7f9c", "#ffb866", [-0.9, 0.44]));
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
    lighthouse();
    garlands(["#ffd98a", "#ff8f6a", "#8ff0e0"]);
  }

  function lighthouse() {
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
  }

  // Guirlandes lumineuses ou fanions tendus au-dessus de la route.
  function garlands(hexes, layer = "glow") {
    for (const from of [200, 300, 620, 1020, 1100, 1420])
      for (let r = 0; r < 4; r++) {
        const i = from + r * 14;
        for (const side of [-1, 1])
          along("lit", i, side * 8.75, 3, 0.13, 6.4, 0.13, "#6d5a48");
        for (let n = -10; n <= 10; n++) {
          const u = n / 10,
            y = 6.1 - 1.15 * (1 - u * u);
          if (layer === "glow")
            along(
              "glow",
              i,
              u * 8.7,
              y,
              0.15,
              0.17,
              0.15,
              hexes[(n + 30) % hexes.length],
            );
          else
            along(
              "lit",
              i,
              u * 8.7,
              y - 0.24,
              0.5,
              0.48,
              0.03,
              hexes[(n + 30) % hexes.length],
            );
          if (n < 10)
            along(
              "lit",
              i,
              (u + 0.05) * 8.7,
              y + 0.1,
              0.9,
              0.025,
              0.025,
              "#2b2430",
            );
        }
      }
  }

  function douala() {
    ground(group, land, (x, y, z, d) => (d < 60 ? "#262a3f" : "#1b1f33"));
    animated.push(...sea(group, -13.4, "#1d3566", "#6a5cff", [0.4, 0.9]));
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
    towers(24, 34, 58, 20, 74);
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
    // Tunnels de néon.
    for (let i = 240; i < 320; i += 8) tunnel(i);
    for (let i = 1040; i < 1112; i += 8) tunnel(i);
    function tunnel(i) {
      for (const side of [-1, 1]) {
        along("lit", i, side * 8.95, 3.6, 0.5, 9.2, 8.3, "#1a1f36");
        along(
          "glow",
          i,
          side * 8.6,
          3.9,
          0.14,
          7,
          0.2,
          side < 0 ? "#ff2562" : "#42eaff",
        );
        along("glow", i, side * 8.66, 2.1, 0.05, 0.12, 8.3, "#fff3cf");
      }
      along("lit", i, 0, 8.4, 18.4, 0.5, 8.3, "#141830");
      along(
        "glow",
        i,
        0,
        8.06,
        16.8,
        0.12,
        0.26,
        i % 16 ? "#42eaff" : "#ff2562",
      );
    }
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
      along(
        "glow",
        i,
        side * 10.4,
        7.5,
        6.5,
        0.1,
        0.26,
        "#ff5fa8",
        -side * 0.35,
      );
      along(
        "glow",
        i,
        side * 10.4,
        5.7,
        6.5,
        0.1,
        0.26,
        "#5ff0ff",
        -side * 0.35,
      );
    });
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

  function yaounde() {
    ground(group, land, (x, y, z, d) => {
      if (d < 16) return "#b5683c";
      const n = ripple(x * 2.2, z * 2.2);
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
    scatter(11, 48, 130, 8, (x, y, z, j) => house(x, y, z, j));
    towers(90, 44, 74, 16, 44);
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
    garlands(flag, "lit");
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
  }

  kit.build(group, materials);
  for (const { list, mat } of signs.values())
    mesh(group, mergeGeometries(list), mat);
  crowds.forEach((k, i) => {
    const g = new T.Group();
    k.build(g, { lit: materials.lit });
    g.children.forEach((m) => (m.matrixAutoUpdate = true));
    g.name = "public" + i;
    group.add(g);
    crowds[i] = g;
  });

  // Voûte céleste, centrée sur la caméra.
  const [sx, , sz] = mood.light.dir,
    turn = Math.atan2(sz, -sx) / (Math.PI * 2);
  const domeMap = skyMap({
    ...mood.dome,
    sun: { ...mood.dome.sun, x: (turn + 1) % 1 },
  });
  domeMap.wrapS = T.RepeatWrapping;
  const dome = new T.Mesh(
    new T.SphereGeometry(760, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.56),
    basic("#ffffff", {
      map: domeMap,
      side: T.BackSide,
      fog: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  group.add(dome);

  return {
    group,
    mood,
    height: land.height,
    env: reflection(mood.env),
    update(time, camera) {
      dome.position.set(
        camera.position.x,
        camera.position.y - 40,
        camera.position.z,
      );
      crowds.forEach(
        (g, i) =>
          (g.position.y = Math.abs(Math.sin(time * 5 + i * 1.6)) * 0.13),
      );
      animated.forEach((m, i) => (m.offset.y = -time * (i ? 0.05 : 0.02)));
    },
    dispose() {
      group.traverse((o) => {
        o.geometry?.dispose();
        if (o.material && o.type !== "Sprite") {
          o.material.map?.dispose();
          o.material.dispose();
        }
      });
      windows.dispose();
      map.dispose();
      animated.forEach((m) => m.dispose());
    },
  };
}
