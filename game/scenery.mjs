// Construction d’un circuit : route, divisions, signalisation, public.
// Le décor propre à chaque lieu se trouve dans le dossier worlds.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Kit } from "./kit.mjs";
import {
  at,
  forkAt,
  forks,
  half,
  lap,
  node,
  paths,
  smooth,
  spine,
  wrap,
} from "./track.mjs";
import {
  basic,
  chevrons,
  halo,
  label,
  mesh,
  reflection,
  roadMap,
  skyMap,
  splitter,
  starRoad,
  texture,
} from "./art.mjs";
import { moods } from "./moods.mjs";
import { kribi } from "./worlds/kribi.mjs";
import { douala } from "./worlds/douala.mjs";
import { yaounde } from "./worlds/yaounde.mjs";
import { ocean } from "./worlds/ocean.mjs";
import { galaxy } from "./worlds/galaxy.mjs";

// Tirage reproductible, pour un décor identique à chaque visite.
const seeded = (n) => () =>
  (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
// Relief doux sans texture : somme de sinus.
const ripple = (x, z) =>
  Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.024) +
  0.5 * Math.sin(x * 0.047 - z * 0.038) +
  0.25 * Math.sin(x * 0.11 + z * 0.09);

// Hauteur du terrain loin de la route, par circuit.
const reliefs = [
  (x, z) => -17 + ripple(x, z) * 1.5,
  (x, z) => -13 + ripple(x, z) * 0.4,
  (x, z, d) =>
    -9 +
    (12 + 26 * (0.5 + 0.5 * ripple(x * 0.7, z * 0.7))) * smooth(40, 210, d) +
    46 * smooth(150, 330, d) * (0.45 + 0.4 * ripple(x * 0.6 + 40, z * 0.6)),
  (x, z, d) =>
    -11 +
    ripple(x * 1.6, z * 1.6) * 4 +
    26 * smooth(90, 260, d) * (0.4 + 0.5 * ripple(x, z)),
  () => -400,
];

// Relief autour de la route. Le sol reste toujours sous la chaussée ; les voies
// surélevées passent en pont au-dessus de lui.
function terrain(t) {
  const samples = [],
    far = reliefs[t];
  const put = (p, h) => samples.push([p.x, -p.y, h]);
  for (let i = 0; i < lap; i += 4)
    if (!forkAt(t, i)) put(paths[t][i], paths[t][i].h);
  for (const f of forks[t])
    for (const road of [1, 2])
      for (let i = 0; i < f.roads[road].length; i += 4) {
        const p = f.roads[road][i];
        put(p, Math.min(p.h, paths[t][wrap(f.from + i)].h));
      }
  function near(x, z) {
    // Repérage grossier d’abord : loin de la route, il suffit.
    let best = Infinity,
      low = Infinity,
      closest = 0;
    for (let i = 0; i < samples.length; i += 4) {
      const [a, b, h] = samples[i],
        d = (a - x) ** 2 + (b - z) ** 2;
      if (d < best) {
        best = d;
        closest = h;
      }
    }
    if (best > 4900) return { d: Math.sqrt(best), h: closest };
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
  return { near, height, ripple };
}

function ground(group, land, material, paint, half = 470, cell = 10) {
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
  return mesh(group, g, material);
}

// Reflets de l’eau ondulante projetés sur un matériau, en coordonnées du monde.
function caustics(material, clock) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.clock = clock;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPlace;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vPlace; uniform float clock;
float caustic(vec2 p){
  vec2 q = p; float v = 0.0;
  for (int i = 0; i < 3; i++) {
    float n = float(i);
    q += 0.55 * vec2(sin(q.y * 1.6 + clock * 1.1 + n * 1.7), cos(q.x * 1.4 - clock * 0.9 + n * 2.3));
    v += 0.09 / (abs(sin(q.x + q.y * 0.6 + n)) + 0.09);
  }
  return v / 3.0;
}`,
      )
      .replace(
        "#include <opaque_fragment>",
        "outgoingLight += outgoingLight * vec3(0.75, 1.15, 1.2) * pow(caustic(vPlace.xz * 0.34 + vPlace.y * 0.2), 1.5) * 1.5;\n#include <opaque_fragment>",
      );
  };
  return material;
}
// Lumière additive : dans la brume, elle s’éteint au lieu d’en prendre la couleur.
function fading(material) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <fog_fragment>",
      `#ifdef USE_FOG
gl_FragColor.rgb *= exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
#endif`,
    );
  };
  return material;
}
// Balancement des algues : uv.y vaut 0 au pied et 1 à la pointe.
function swaying(material, clock) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader) => {
    before?.(shader);
    shader.uniforms.clock = clock;
    shader.vertexShader =
      (shader.vertexShader.includes("uniform float clock")
        ? ""
        : "uniform float clock;\n") +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
float bend = uv.y * uv.y;
transformed.x += bend * (0.75 * sin(clock * 1.3 + position.x * 0.35 + position.z * 0.2) + 0.25 * sin(clock * 2.9 + position.z));
transformed.z += bend * 0.6 * cos(clock * 1.1 + position.z * 0.3);`,
      );
  };
  return material;
}

const flag = ["#1c9a4b", "#d8262f", "#ffcf2e"];
const perks = {
  boost: ["#c2ff30", "TURBO"],
  stock: ["#35d3ff", "POUVOIRS"],
  calm: ["#ffffff", "SANS OBSTACLE"],
};

export function world(t, flare) {
  const mood = moods[t],
    night = t === 1,
    sub = t === 3,
    space = t === 4,
    group = new T.Group(),
    kit = new Kit(),
    rand = seeded(237 + t * 91),
    pick = (list) => list[Math.floor(rand() * list.length)],
    signs = new Map(),
    sector = (i) => Math.floor(wrap(i) / 200),
    clock = { value: 0 },
    movers = [], // fonctions (temps, dt, caméra) qui animent le décor
    land = terrain(t);

  // ---------- Matériaux ----------
  const surfaces = [4, 2].map((lanes) => {
    const m = space ? starRoad(lanes) : roadMap({ ...mood.road, lanes });
    m.wrapT = T.RepeatWrapping;
    m.anisotropy = 8;
    return m;
  });
  const windows = texture(256, 512, (g, w, h) => {
    g.fillStyle = night ? "#0f1428" : "#b8a48c";
    g.fillRect(0, 0, w, h);
    const panes = night
      ? [
          "#10142a",
          "#171c36",
          "#0a0e20",
          "#2c3558",
          "#ffcf9e",
          "#9fd8ff",
          "#ffe6b8",
        ]
      : ["#4a5a70", "#5d6d80", "#3b4658", "#7d8b98", "#ffe2a6"];
    for (let x = 4; x < w; x += 16)
      for (let y = 5; y < h; y += 16) {
        g.fillStyle = pick(panes);
        g.fillRect(x, y, 10, 9);
      }
  });
  windows.wrapS = windows.wrapT = T.RepeatWrapping;
  const wet = (m) => (sub ? caustics(m, clock) : m),
    additive = (opts) =>
      fading(
        basic("#ffffff", {
          vertexColors: true,
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
          side: T.DoubleSide,
          ...opts,
        }),
      );
  const materials = {
    road: wet(basic("#ffffff", { map: surfaces[0] })),
    slim: wet(basic("#ffffff", { map: surfaces[1] })),
    lit: wet(
      new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    ),
    glow: basic("#ffffff", { vertexColors: true, fog: true }),
    tower: night
      ? basic("#ffffff", { map: windows, vertexColors: true })
      : new T.MeshLambertMaterial({ map: windows, vertexColors: true }),
    pool: additive({ map: flare, opacity: 0.34 }),
    beam: additive({ opacity: 0.3 }),
    glass: new T.MeshStandardMaterial({
      color: "#ffffff",
      vertexColors: true,
      transparent: true,
      opacity: 0.32,
      metalness: 0.2,
      roughness: 0.1,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    sway: swaying(
      wet(
        new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
      ),
      clock,
    ),
  };

  // ---------- Placement ----------
  // Tronçons : route principale entre les divisions, puis chaque voie.
  const strips = [];
  let last = 0;
  for (const f of forks[t]) {
    strips.push([0, last, f.from], [1, f.from, f.to, f], [2, f.from, f.to, f]);
    last = f.to;
  }
  strips.push([0, last, lap]);
  const wide = (i, road) => half(t, road ? Math.min(i, forkEnd(i)) : i, road);
  const forkEnd = (i) => (forkAt(t, i - 1)?.to ?? i + 1) - 0.01;

  // Ruban le long de la route. xa et xb reçoivent la demi-largeur du tronçon.
  function ribbon(layer, xa, ha, xb, hb, hex, step = 4, uv = false) {
    for (const [road, from, to] of strips)
      for (let i = from; i < to; i += step) {
        const j = Math.min(i + step, to),
          c = typeof hex === "function" ? hex(i, road) : hex;
        if (!c) continue;
        const wi = wide(i, road),
          wj = road && j === to ? half(t, j - 0.01, road) : wide(j, road),
          a = at(t, i, xa(wi), road),
          b = at(t, i, xb(wi), road),
          d = at(t, j - 0.001, xa(wj), road),
          e = at(t, j - 0.001, xb(wj), road);
        kit.quad(
          uv && road ? "slim" : layer,
          sector(i),
          c,
          [a.x, a.y + ha, a.z],
          [b.x, b.y + hb, b.z],
          [e.x, e.y + hb, e.z],
          [d.x, d.y + ha, d.z],
          uv && [
            [0, i / 16],
            [1, i / 16],
            [1, j / 16],
            [0, j / 16],
          ],
        );
      }
  }
  // Point situé à d mètres au-delà du bord extérieur, division comprise.
  function rim(i, side, d) {
    const road = forkAt(t, i) ? (side < 0 ? 1 : 2) : 0;
    return at(t, i, side * (half(t, i, road) + d), road);
  }
  // Volume posé près de la piste et orienté comme elle. x se mesure depuis
  // l’axe ; au-delà du bord, il suit la voie extérieure d’une division.
  const reach = (i, x) =>
    !forkAt(t, i)
      ? at(t, i, x)
      : Math.abs(x) > 8.25
        ? rim(i, Math.sign(x), Math.abs(x) - 8.2)
        : null;
  function along(layer, i, x, y, w, h, d, hex, turn = 0, opts) {
    const p = reach(i, x);
    if (p)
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
  // Volume posé sur une voie précise.
  function upon(layer, i, road, x, y, w, h, d, hex, turn = 0, opts) {
    const p = at(t, i, x, road);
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
  function board(p, i, y, w, h, text, bg, fg, turn = 0) {
    const g = new T.PlaneGeometry(w, h);
    g.rotateY(-p.yaw + turn);
    g.translate(p.x, p.y + y, p.z);
    const key = text + bg + fg;
    if (!signs.has(key))
      signs.set(key, {
        list: [],
        mat: bg
          ? label(text, bg, fg, w / h)
          : text === "<>"
            ? splitter()
            : chevrons(text[0] === ">" ? 1 : -1),
      });
    signs.get(key).list.push(g);
    const a = p.yaw - turn;
    kit.box(
      "lit",
      sector(i),
      "#7d828f",
      p.x + Math.sin(a) * 0.09,
      p.y + y,
      p.z - Math.cos(a) * 0.09,
      w,
      h,
      0.14,
      -a,
    );
  }
  function sign(i, x, ...rest) {
    const p = reach(i, x);
    if (p) board(p, i, ...rest);
  }
  // Appelle fn(x, y, z, i, side, yaw) pour des points libres au bord de la route.
  function scatter(step, min, max, room, fn, sides = [-1, 1]) {
    for (let i = 0; i < lap; i += step)
      for (const side of sides) {
        const j = i + rand() * step,
          off = min + rand() * (max - min),
          p = rim(j, side, off - 8.2);
        if (
          land.near(p.x, p.z).d <
          Math.max(room + 9.2, Math.min(off, room + 9.6) - 1.4)
        )
          continue;
        const start = Math.min(wrap(j + 60), 110);
        if (start < 104 && off < 18) continue; // tribunes
        fn(p.x, land.height(p.x, p.z), p.z, j, side, p.yaw);
      }
  }
  // Points libres sur l’îlot central d’une division.
  function islands(step, room, fn) {
    for (const f of forks[t])
      for (let i = f.from + 20; i < f.to - 20; i += step) {
        const a = f.roads[1][Math.floor(i - f.from)],
          b = f.roads[2][Math.floor(i - f.from)],
          low = a.off + a.w + room,
          high = b.off - b.w - room;
        if (high <= low) continue;
        const p = spine(t, i, low + rand() * (high - low));
        if (land.near(p.x, p.z).d > room + 6.6)
          fn(p.x, land.height(p.x, p.z), p.z, i, 0, p.yaw);
      }
  }

  // ---------- Chaussée ----------
  ribbon(
    "road",
    (w) => -w - 0.1,
    0,
    (w) => w + 0.1,
    0,
    "#ffffff",
    2,
    true,
  );
  const belly = ["#7d5a40", "#151a2c", "#7d5a40", "#2f5560", "#15123e"][t],
    hull = space ? 0.5 : 1;
  ribbon(
    "lit",
    (w) => -w - 0.8,
    -hull,
    (w) => w + 0.8,
    -hull,
    belly,
    6,
  );
  for (const side of [-1, 1]) {
    const e = (d) => (w) => side * (w + d),
      put = (layer, a, ha, b, hb, hex, step = 4) =>
        ribbon(layer, e(a), ha, e(b), hb, hex, step);
    if (t === 0) {
      // Glissière métallique ondulée sur poteaux.
      put("lit", 0.1, -1, 0.1, 0.16, "#cbb79c");
      put("lit", 0.1, 0.16, 0.7, 0.16, "#e2cfb0");
      for (const [a, b, o] of [
        [0.42, 0.56, 0.07],
        [0.56, 0.7, -0.07],
        [0.7, 0.84, 0.07],
      ])
        put("lit", 0.1 + o, a, 0.1 - o, b, "#dfe6ee");
    } else if (night) {
      const neon = side < 0 ? "#ff2562" : "#42eaff";
      put("lit", 0.1, -1, 0.1, 1.02, "#3a4060");
      put("glow", 0.07, 0.82, 0.07, 1, neon);
      put("glow", 0.07, 0.14, 0.07, 0.2, neon);
      put("lit", 0.1, 1.02, 0.7, 1.02, "#4c5272");
    } else if (t === 2) {
      // Muret peint aux couleurs du drapeau.
      put("lit", 0.1, -1, 0.1, 0.72, "#efe6d6");
      put("lit", 0.09, 0.72, 0.09, 1.02, (i) => flag[Math.floor(i / 4) % 3]);
      put("lit", 0.1, 1.02, 0.7, 1.02, "#cfc2ac");
    } else if (sub) {
      // Bordure de pierre moussue surmontée d’un filet lumineux.
      put(
        "lit",
        0.1,
        -1,
        0.1,
        0.62,
        (i) => ["#5f8a86", "#6d9a90", "#527a7c"][Math.floor(i / 4) % 3],
      );
      put("lit", 0.1, 0.62, 0.8, 0.5, "#83b3a2");
      put("glow", 0.07, 0.5, 0.07, 0.6, side < 0 ? "#ffb14a" : "#4affd4");
    } else {
      // Champ d’énergie translucide.
      const ray = side < 0 ? "#b36bff" : "#3fe0ff";
      put("lit", 0.1, -0.5, 0.1, 0.12, "#2a2466");
      put("glow", 0.06, 0.1, 0.06, 0.2, ray);
      put("beam", 0.08, 0.2, 0.08, 0.95, ray);
      put("glow", 0.08, 0.95, 0.08, 1.01, ray);
      put("glow", 0.72, -0.52, 0.8, -0.42, ray);
    }
    // Vibreurs à l’intérieur des virages.
    ribbon(
      "lit",
      e(-0.65),
      0.035,
      e(0.04),
      0.05,
      (i, road) =>
        node(t, i + 1, road).k * side > 0.01 &&
        (Math.floor(i / 2) % 2
          ? "#f3efe6"
          : ["#e2322c", "#e2322c", "#e2322c", "#ff8a4a", "#7a4aff"][t]),
      2,
    );
    for (const [road, from, to] of strips)
      for (let i = Math.ceil(from / 8) * 8; i < to; i += 8) {
        const p = node(t, i, road),
          x = side * (p.w + 0.2);
        if (t === 0) {
          upon("lit", i, road, x, 0.4, 0.12, 0.95, 0.14, "#8d949e");
          upon(
            "glow",
            i,
            road,
            x - side * 0.18,
            0.63,
            0.03,
            0.1,
            0.16,
            i % 16 ? "#ffffff" : "#ff5a3c",
          );
        } else if (!space)
          upon(
            "glow",
            i,
            road,
            x - side * 0.15,
            sub ? 0.7 : 0.56,
            0.08,
            0.1,
            0.22,
            "#fff9dc",
          );
        // Chevrons avant les virages.
        if (Math.abs(p.k) > 0.0095 && side * p.k < 0 && i % 16 === 0) {
          upon(
            "lit",
            i,
            road,
            side * (p.w + 0.55),
            1.3,
            0.12,
            2.6,
            0.14,
            "#3a3d48",
          );
          board(
            at(t, i, side * (p.w + 0.55), road),
            i,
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

  // ---------- Divisions de la route ----------
  const hatch = (from, to, grow) => {
    // Zone hachurée peinte avant et après le séparateur.
    for (let i = from; i < to; i += 2) {
      const u = (i - from) / (to - from),
        w = 0.25 + 1.5 * (grow ? u : 1 - u);
      along("glow", i, 0, 0.025, w * 2, 0.02, 0.6, "#f6f1dc");
    }
  };
  for (const f of forks[t]) {
    hatch(f.from - 40, f.from - 1, true);
    hatch(f.to + 1, f.to + 24, false);
    // Portique de choix, 60 m avant : un panneau par voie.
    const i = f.from - 60;
    for (const side of [-1, 1]) {
      const road = side < 0 ? 1 : 2,
        [hex, perk] = perks[f.perks[road - 1]],
        name = f.names[road - 1].toUpperCase();
      along(
        "lit",
        i,
        side * 8.75,
        3.7,
        0.4,
        9.4,
        0.5,
        space ? "#4a42a8" : "#4a5064",
      );
      sign(
        i,
        side * 4.3,
        7.4,
        8.1,
        1.55,
        side < 0 ? "‹  " + name : name + "  ›",
        "#10142a",
        hex,
      );
      sign(i, side * 4.3, 6.15, 8.1, 0.78, perk, hex, "#0d0b1c");
    }
    along("lit", i, 0, 8.35, 17.6, 0.24, 0.4, space ? "#4a42a8" : "#4a5064");
    // Nez du séparateur : fûts amortisseurs et panneau.
    const nose = spine(t, f.from + 5.5);
    for (let n = 0; n < 3; n++)
      for (let h = 0; h < 3; h++) {
        const p = spine(t, f.from + 1.4 + n * 1.15);
        kit.add(
          "lit",
          sector(f.from),
          "cyl8",
          h % 2 ? "#f4f1e6" : "#ff7a1f",
          [p.x, p.y + 0.25 + h * 0.42, p.z],
          [0.3 + n * 0.08, 0.42, 0.3 + n * 0.08],
        );
      }
    kit.box(
      "lit",
      sector(f.from),
      "#3a3d48",
      nose.x,
      nose.y + 1.5,
      nose.z,
      0.16,
      3,
      0.16,
    );
    board(nose, f.from, 2.7, 2.5, 1.25, "<>", null, null);
    halo(group, flare, "#ffb03a", nose.x, nose.y + 3.7, nose.z, 3, 3, 0.9);
    // Piliers sous les ponts.
    if (!space)
      for (const road of [1, 2])
        for (let j = 24; j < f.to - f.from; j += 26) {
          const p = f.roads[road][j],
            y = land.height(p.x, -p.y);
          if (p.h - y < 3) continue;
          kit.box(
            "lit",
            sector(f.from + j),
            t === 1 ? "#4a5072" : sub ? "#6d8f8a" : "#c2ab8c",
            p.x,
            (p.h - 1 + y) / 2,
            -p.y,
            2.4,
            p.h - y,
            1.4,
            -p.a,
            { ao: 0.4 },
          );
          kit.box(
            "lit",
            sector(f.from + j),
            t === 1 ? "#5a6188" : sub ? "#7fa49a" : "#d8c3a4",
            p.x,
            p.h - 1.3,
            -p.y,
            11,
            0.7,
            1.8,
            -p.a,
          );
        }
  }

  // ---------- Éclairage ----------
  const lamp = ["#ffd7a0", "#fff3d6", "#ffe9c0"][t],
    lampStep = [64, 32, 64, 0, 0][t],
    post = night ? "#394060" : "#6a6d74";
  for (const [road, from, to] of lampStep ? strips : [])
    for (
      let i = Math.ceil((from - 16) / lampStep) * lampStep + 16;
      i < to;
      i += lampStep
    )
      for (const side of night
        ? [-1, 1]
        : [Math.floor(i / lampStep) % 2 ? 1 : -1]) {
        const w = node(t, i, road).w;
        upon("lit", i, road, side * (w + 0.55), 3.8, 0.15, 8, 0.15, post);
        upon("lit", i, road, side * (w - 0.6), 7.8, 2.5, 0.12, 0.2, post);
        upon("glow", i, road, side * (w - 1.6), 7.7, 1, 0.1, 0.34, lamp);
        if (t === 2) continue;
        const p = at(t, i, side * (w - 2.6), road),
          s = 6.2,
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
    [
      "RUSH 237 • DÉPART",
      "GRAND BLEU • -200 M",
      "CITÉ ENGLOUTIE",
      "GOLFE DE GUINÉE",
    ],
    ["RUSH 237 • DÉPART", "VOIE LACTÉE", "SECTEUR 237", "ORBITE DU CAMEROUN"],
  ][t];
  const tones = [
    ["#ff8f4a", "#35c8c0"],
    ["#ff2562", "#42eaff"],
    ["#1c9a4b", "#d8262f"],
    ["#ff9a4a", "#3fe0c8"],
    ["#b36bff", "#3fe0ff"],
  ][t];
  for (let n = 0; n < 4; n++) {
    const i = [0, 345, 765, 1165][n];
    for (const side of [-1, 1])
      along(
        night || space ? "glow" : "lit",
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
    ],
    crowds = [new Kit(), new Kit()];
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
    const head = [p.x, p.y + y + 1.56 * s, p.z];
    part("#23283a", 0, 0.4, 0.32, 0.8, 0.24);
    part(shirt, 0, 1.08, 0.44, 0.6, 0.28);
    k.add("lit", 0, "gem", pick(skins), head, [0.16, 0.19, 0.16]);
    // Casque à bulle sous l’eau et dans l’espace.
    if (t > 2) k.add("glass", 0, "gem", "#cfefff", head, [0.3, 0.32, 0.3]);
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
        const x = side * (10.6 + row * 1.5);
        along(
          "lit",
          i,
          x,
          -0.6 + row * 0.75,
          1.5,
          1.6 + row * 0.75,
          4.05,
          ["#aeb4c2", "#c2c7d2", "#d5d9e2"][row],
          0,
          { ao: 0.5 },
        );
        for (let j = 0; j < 3; j++)
          if (rand() < 0.68) fan(i - 1.4 + j * 1.35, x, 0.2 + row * 1.12);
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

  // ---------- Décor du lieu ----------
  const ctx = {
    t,
    group,
    kit,
    rand,
    pick,
    flare,
    flag,
    clock,
    movers,
    land,
    mood,
    materials,
    sector,
    along,
    upon,
    sign,
    board,
    rim,
    scatter,
    islands,
    ribbon,
    strips,
    crowds,
    ground: (paint, half, cell) =>
      ground(
        group,
        land,
        wet(new T.MeshLambertMaterial({ vertexColors: true })),
        paint,
        half,
        cell,
      ),
  };
  [kribi, douala, yaounde, ocean, galaxy][t](ctx);

  kit.build(group, materials);
  for (const { list, mat } of signs.values())
    mesh(group, mergeGeometries(list), mat);
  crowds.forEach((k, i) => {
    const g = new T.Group();
    k.build(g, materials);
    g.children.forEach((m) => (m.matrixAutoUpdate = true));
    group.add(g);
    movers.push(
      (time) => (g.position.y = Math.abs(Math.sin(time * 5 + i * 1.6)) * 0.13),
    );
  });

  // ---------- Ciel ----------
  let dome;
  if (!mood.dome.space) {
    const [sx, , sz] = mood.light.dir,
      turn = Math.atan2(sz, -sx) / (Math.PI * 2),
      domeMap = skyMap({
        ...mood.dome,
        sun: { ...mood.dome.sun, x: (turn + 1) % 1 },
      });
    domeMap.wrapS = T.RepeatWrapping;
    dome = new T.Mesh(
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
  }

  return {
    group,
    mood,
    height: land.height,
    env: reflection(mood.env),
    update(time, dt, camera) {
      clock.value = time % 1000;
      dome?.position.set(
        camera.position.x,
        camera.position.y - 40,
        camera.position.z,
      );
      for (const move of movers) move(time, dt, camera);
    },
    dispose() {
      group.traverse((o) => {
        if (o.isSprite) return o.material.dispose();
        o.geometry?.dispose();
        for (const m of [o.material].flat().filter(Boolean)) {
          m.map?.dispose();
          m.dispose();
        }
      });
      for (const m of [windows, ...surfaces]) m.dispose();
    },
  };
}
