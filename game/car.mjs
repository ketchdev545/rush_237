// Six voitures : carrosserie déformable, roues mobiles, feux.
// Repère du modèle : +x à droite, −z vers l’avant.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { halo, mesh, basic, texture } from "./art.mjs";
import { tone } from "./kit.mjs";
import { paints } from "./race.mjs";

const CARBON = "#0b0d17",
  RUBBER = "#0c0c12",
  ALLOY = "#9a9dad",
  DARK = "#1b1e2b";

// Ajoute à une géométrie une couleur par sommet puis la place.
function part(geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo,
    n = g.attributes.position.count,
    c = new Float32Array(n * 3),
    rgb = tone(hex);
  for (let i = 0; i < n; i++) c.set(rgb, i * 3);
  g.setAttribute("color", new T.BufferAttribute(c, 3));
  if (!g.attributes.uv)
    g.setAttribute("uv", new T.BufferAttribute(new Float32Array(n * 2), 2));
  g.applyMatrix4(
    new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(rx, ry, rz))
      .setPosition(x, y, z),
  );
  return g;
}

// Coque lissée à partir de sections [z, demi-largeur, bas, arête, sommet].
function shell(rows, steps = 3) {
  const fine = [];
  for (let i = 0; i < rows.length - 1; i++)
    for (let s = 0; s < steps; s++)
      fine.push(rows[i].map((a, k) => a + ((rows[i + 1][k] - a) * s) / steps));
  fine.push(rows.at(-1));
  const v = [],
    ix = [],
    W = 13;
  for (const [z, w, b, edge, top] of fine)
    for (const [x, y] of [
      [-w * 0.92, b],
      [-w * 0.985, b + (edge - b) * 0.35],
      [-w, edge - 0.13],
      [-w * 0.992, edge - 0.04],
      [-w * 0.92, edge],
      [-w * 0.67, top - 0.012],
      [0, top],
      [w * 0.67, top - 0.012],
      [w * 0.92, edge],
      [w * 0.992, edge - 0.04],
      [w, edge - 0.13],
      [w * 0.985, b + (edge - b) * 0.35],
      [w * 0.92, b],
    ])
      v.push(x, y, z);
  for (let j = 1; j < fine.length; j++)
    for (let i = 0; i < W - 1; i++) {
      const a = (j - 1) * W + i;
      ix.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
    }
  for (const j of [0, (fine.length - 1) * W])
    for (let i = 1; i < W - 1; i++) ix.push(j, j + i, j + i + 1);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

// Outils de modelage communs. Chaque modèle remplit cinq groupes de pièces.
function bench() {
  const set = { body: [], glass: [], trim: [], lamps: [], tail: [] };
  const cube = (list, hex, x, y, z, w, h, d, rx, ry, rz) =>
    list.push(part(new T.BoxGeometry(w, h, d), hex, x, y, z, rx, ry, rz));
  const pair = (side, list, hex, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) =>
    cube(list, hex, x * side, y, z, w, h, d, rx, ry * side, rz * side);
  const both = (...a) => [-1, 1].forEach((side) => pair(side, ...a));
  const rod = (list, hex, a, b, r) => {
    // Tube tendu entre deux points.
    const v = new T.Vector3(...b).sub(new T.Vector3(...a)),
      g = new T.CylinderGeometry(r, r, v.length(), 7),
      q = new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        v.clone().normalize(),
      ),
      e = new T.Euler().setFromQuaternion(q);
    list.push(
      part(
        g,
        hex,
        (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2,
        (a[2] + b[2]) / 2,
        e.x,
        e.y,
        e.z,
      ),
    );
  };
  const hull = (list, rows, steps) =>
    list.push(part(shell(rows, steps), "#ffffff"));
  const pipes = (z, y, xs) => {
    for (const x of xs)
      set.trim.push(
        part(
          new T.CylinderGeometry(0.075, 0.075, 0.14, 12),
          ALLOY,
          x,
          y,
          z,
          Math.PI / 2,
        ),
        part(
          new T.CylinderGeometry(0.055, 0.055, 0.14, 12),
          "#050507",
          x,
          y,
          z + 0.03,
          Math.PI / 2,
        ),
      );
  };
  return { ...set, set, cube, pair, both, rod, hull, pipes };
}
const PLATE = (b, y, z) => {
  b.cube(b.lamps, "#e9ebf2", 0, y, z, 0.46, 0.126, 0.02);
  b.cube(b.lamps, "#15182a", 0, y, z + 0.011, 0.36, 0.05, 0.004);
};

// Panthère : coupé sportif.
function coupe(b) {
  const { body, glass, trim, lamps, tail, cube, pair } = b;
  body.push(
    part(
      shell([
        [-2.29, 0.79, 0.24, 0.46, 0.49],
        [-2.12, 0.97, 0.18, 0.59, 0.56],
        [-1.88, 1.02, 0.16, 0.71, 0.64],
        [-1.42, 1.04, 0.18, 0.78, 0.71],
        [-0.91, 0.982, 0.18, 0.76, 0.76],
        [0, 0.943, 0.16, 0.728, 0.78],
        [0.85, 1.016, 0.17, 0.81, 0.82],
        [1.37, 1.068, 0.17, 0.88, 0.84],
        [1.84, 1.044, 0.18, 0.84, 0.83],
        [2.12, 0.98, 0.25, 0.81, 0.81],
        [2.18, 0.92, 0.4, 0.76, 0.76],
      ]),
      "#ffffff",
    ),
    part(
      shell(
        [
          [-0.27, 0.737, 1.133, 1.168, 1.259],
          [0.02, 0.735, 1.174, 1.216, 1.308],
          [0.5, 0.75, 1.168, 1.211, 1.294],
          [0.72, 0.778, 1.093, 1.157, 1.244],
        ],
        2,
      ),
      "#ffffff",
    ),
  );
  glass.push(
    part(
      shell(
        [
          [-1.02, 0.829, 0.704, 0.8, 0.812],
          [-0.35, 0.725, 0.736, 1.127, 1.204],
          [-0.08, 0.706, 0.735, 1.19, 1.28],
          [0.49, 0.714, 0.744, 1.18, 1.263],
          [0.72, 0.77, 0.75, 1.108, 1.208],
          [1.51, 0.886, 0.79, 0.869, 0.891],
        ],
        2,
      ),
      "#ffffff",
    ),
  );
  // Bas de caisse, diffuseur, face arrière, calandre.
  cube(trim, CARBON, 0, 0.172, 0.03, 1.96, 0.14, 4.52);
  cube(trim, CARBON, 0, 0.59, 2.14, 1.928, 0.255, 0.123);
  cube(trim, CARBON, 0, 0.255, 2.11, 1.84, 0.23, 0.26);
  cube(trim, CARBON, 0, 0.33, -2.2, 1.3, 0.17, 0.2);
  cube(trim, ALLOY, 0, 0.33, -2.305, 1.12, 0.016, 0.02);
  cube(trim, CARBON, 0, 0.17, -2.26, 1.7, 0.05, 0.34);
  cube(trim, CARBON, 0, 0.798, -1.32, 0.5, 0.03, 0.46, 0.1);
  for (let j = 0; j < 4; j++)
    cube(
      trim,
      CARBON,
      0,
      0.901 + j * 0.048,
      1.491 - j * 0.105,
      1.37,
      0.036,
      0.088,
      0.41,
    );
  // Aileron.
  cube(trim, CARBON, 0, 1.093, 1.96, 2.163, 0.05, 0.3, -0.13);
  cube(body, "#ffffff", 0, 1.128, 2.1, 2.14, 0.026, 0.036);
  cube(lamps, "#e9ebf2", 0, 0.407, 2.226, 0.46, 0.126, 0.02);
  cube(lamps, "#15182a", 0, 0.407, 2.237, 0.36, 0.05, 0.004);
  for (let i = -4; i <= 4; i++)
    cube(trim, CARBON, i * 0.138, 0.198, 2.234, 0.024, 0.166, 0.3);
  cube(tail, "#ffffff", 0, 0.66, 2.207, 1.78, 0.045, 0.02);
  for (const side of [-1, 1]) {
    const p = (...a) => pair(side, ...a);
    p(trim, CARBON, 0.525, 0.95, 1.92, 0.048, 0.29, 0.16, 0.23);
    p(trim, CARBON, 1.076, 1.09, 1.96, 0.04, 0.2, 0.38);
    p(body, "#ffffff", 0.796, 1.018, 1.08, 0.125, 0.095, 0.978, 0.426);
    p(body, "#ffffff", 0.763, 0.987, -0.62, 0.067, 0.082, 0.905, -0.534);
    p(trim, CARBON, 0.75, 0.977, 0.456, 0.058, 0.438, 0.064);
    p(trim, CARBON, 1.0, 0.5, 0.72, 0.05, 0.2, 0.34, 0.2);
    p(trim, ALLOY, 0.949, 0.658, 0.245, 0.023, 0.032, 0.21);
    p(trim, CARBON, 0.949, 0.419, 0.43, 0.015, 0.422, 0.012, 0.19);
    p(trim, CARBON, 0.946, 0.188, 0, 0.134, 0.128, 2.2);
    p(body, "#ffffff", 0.986, 0.247, 0, 0.063, 0.035, 2.15);
    p(trim, CARBON, 0.92, 0.877, -0.54, 0.25, 0.045, 0.05);
    p(body, "#ffffff", 1.02, 0.917, -0.55, 0.21, 0.091, 0.149);
    p(glass, "#ffffff", 1.025, 0.915, -0.47, 0.18, 0.069, 0.014);
    // Phares, feux, sorties d’échappement.
    p(lamps, "#eaffff", 0.726, 0.613, -2.092, 0.427, 0.051, 0.097, 0, -0.22);
    p(lamps, "#bfeaff", 0.8, 0.52, -2.13, 0.2, 0.03, 0.06, 0, -0.3);
    for (let i = 0; i < 3; i++)
      p(
        tail,
        "#ffffff",
        0.615 + i * 0.113,
        0.597,
        2.211,
        0.073,
        0.131,
        0.021,
        0,
        0,
        -0.49,
      );
    for (let i = 0; i < 2; i++) {
      const x = side * (0.703 + i * 0.154);
      trim.push(
        part(
          new T.CylinderGeometry(0.084, 0.084, 0.096, 16),
          ALLOY,
          x,
          0.292,
          2.235,
          Math.PI / 2,
        ),
        part(
          new T.CylinderGeometry(0.064, 0.064, 0.096, 16),
          "#050507",
          x,
          0.292,
          2.26,
          Math.PI / 2,
        ),
      );
    }
  }
}

// Taxi 237 : berline à bande damier et lumineux de toit.
function taxi(b) {
  const { body, glass, trim, lamps, tail, cube, both, hull, pipes } = b;
  hull(body, [
    [-2.2, 0.82, 0.32, 0.62, 0.66],
    [-2.05, 0.93, 0.24, 0.74, 0.73],
    [-1.3, 0.97, 0.22, 0.84, 0.88],
    [-0.75, 0.96, 0.22, 0.88, 0.92],
    [0.2, 0.96, 0.2, 0.9, 0.93],
    [1.35, 0.97, 0.22, 0.9, 0.94],
    [2.05, 0.93, 0.26, 0.87, 0.9],
    [2.2, 0.84, 0.36, 0.8, 0.82],
  ]);
  hull(
    glass,
    [
      [-1.0, 0.8, 0.84, 0.9, 0.92],
      [-0.32, 0.73, 0.86, 1.34, 1.38],
      [0.72, 0.73, 0.86, 1.36, 1.4],
      [1.36, 0.8, 0.86, 0.95, 0.98],
    ],
    2,
  );
  hull(
    body,
    [
      [-0.38, 0.71, 1.32, 1.37, 1.42],
      [0.15, 0.73, 1.34, 1.41, 1.46],
      [0.78, 0.71, 1.32, 1.38, 1.42],
    ],
    2,
  );
  both(body, "#ffffff", 0.765, 1.12, -0.66, 0.06, 0.07, 0.9, -0.62);
  both(body, "#ffffff", 0.755, 1.1, 0.2, 0.05, 0.5, 0.09);
  both(body, "#ffffff", 0.765, 1.14, 1.08, 0.08, 0.09, 0.84, 0.62);
  // Bande damier.
  for (let n = 0; n < 16; n++)
    for (const row of [0, 1])
      both(
        trim,
        (n + row) % 2 ? "#f6f3e6" : "#101116",
        0.968,
        0.6 + row * 0.1,
        -1.0 + n * 0.13,
        0.02,
        0.1,
        0.13,
      );
  cube(lamps, "#ffe27a", 0, 1.56, 0.12, 0.72, 0.2, 0.26);
  cube(trim, "#101116", 0, 1.455, 0.12, 0.82, 0.05, 0.34);
  cube(lamps, "#15182a", 0, 1.56, 0.255, 0.5, 0.09, 0.01);
  for (const z of [-2.2, 2.18])
    cube(trim, "#8d93a0", 0, 0.38, z, 1.72, 0.18, 0.16);
  cube(trim, CARBON, 0, 0.57, -2.2, 0.9, 0.16, 0.06);
  cube(trim, CARBON, 0, 0.2, 0, 1.84, 0.12, 4);
  both(lamps, "#fff3d0", 0.64, 0.6, -2.17, 0.34, 0.17, 0.08);
  both(lamps, "#ffa53a", 0.86, 0.6, -2.08, 0.1, 0.15, 0.1);
  both(tail, "#ffffff", 0.68, 0.66, 2.19, 0.34, 0.17, 0.05);
  both(trim, ALLOY, 0.965, 0.8, -0.1, 0.03, 0.035, 0.2);
  both(trim, ALLOY, 0.965, 0.8, 0.82, 0.03, 0.035, 0.2);
  both(body, "#ffffff", 0.98, 0.98, -0.62, 0.2, 0.12, 0.13);
  PLATE(b, 0.6, 2.21);
  pipes(2.24, 0.24, [0.6]);
}

// Lion : 4x4 haut sur roues, galerie et roue de secours.
function lion(b) {
  const { body, glass, trim, lamps, tail, cube, both, rod, hull, pipes } = b;
  hull(body, [
    [-2.2, 0.9, 0.52, 0.98, 1.02],
    [-2.02, 0.97, 0.46, 1.1, 1.1],
    [-1.2, 0.99, 0.44, 1.14, 1.18],
    [-0.75, 0.99, 0.43, 1.16, 1.2],
    [0.9, 0.99, 0.43, 1.16, 1.2],
    [2.0, 0.99, 0.46, 1.14, 1.18],
    [2.16, 0.95, 0.52, 1.08, 1.12],
  ]);
  hull(
    glass,
    [
      [-0.92, 0.86, 1.1, 1.16, 1.2],
      [-0.5, 0.84, 1.14, 1.66, 1.7],
      [1.9, 0.84, 1.14, 1.66, 1.7],
      [2.08, 0.86, 1.12, 1.2, 1.24],
    ],
    2,
  );
  hull(
    body,
    [
      [-0.56, 0.84, 1.64, 1.7, 1.75],
      [0.6, 0.86, 1.65, 1.73, 1.78],
      [1.96, 0.84, 1.64, 1.7, 1.75],
    ],
    2,
  );
  for (const z of [-0.42, 0.42, 1.24, 1.9])
    both(body, "#ffffff", 0.86, 1.42, z, 0.05, 0.56, 0.11);
  // Galerie de toit et rampe de phares.
  both(trim, CARBON, 0.72, 1.92, 0.7, 0.05, 0.05, 2.5);
  for (let n = 0; n < 6; n++)
    cube(trim, CARBON, 0, 1.9, -0.45 + n * 0.46, 1.44, 0.04, 0.06);
  cube(trim, CARBON, 0, 1.93, -0.62, 1.3, 0.14, 0.1);
  for (let n = 0; n < 4; n++)
    cube(lamps, "#fff6d8", -0.48 + n * 0.32, 1.93, -0.68, 0.24, 0.1, 0.03);
  cube(trim, "#a8602a", 0.2, 2.06, 1.0, 0.8, 0.3, 0.7);
  cube(trim, "#3f6f4a", -0.42, 2.04, 1.25, 0.34, 0.26, 0.5);
  // Pare-buffle, élargisseurs, marchepieds.
  for (const y of [0.62, 0.92])
    rod(trim, ALLOY, [-0.72, y, -2.36], [0.72, y, -2.36], 0.045);
  both(trim, ALLOY, 0.5, 0.76, -2.36, 0.07, 0.62, 0.07);
  cube(trim, CARBON, 0, 0.82, -2.19, 1.05, 0.26, 0.06);
  for (const z of [-2.18, 2.14]) cube(trim, CARBON, 0, 0.5, z, 1.9, 0.24, 0.2);
  for (const z of [-1.42, 1.42])
    both(trim, CARBON, 1.0, 1.0, z, 0.12, 0.12, 1.12);
  both(trim, CARBON, 1.02, 0.42, 0, 0.18, 0.07, 1.7);
  both(lamps, "#eaffff", 0.7, 0.84, -2.19, 0.3, 0.24, 0.05);
  both(tail, "#ffffff", 0.86, 0.94, 2.17, 0.16, 0.36, 0.05);
  trim.push(
    part(
      new T.CylinderGeometry(0.42, 0.42, 0.24, 20),
      RUBBER,
      0,
      1.02,
      2.28,
      Math.PI / 2,
    ),
    part(
      new T.CylinderGeometry(0.2, 0.2, 0.26, 14),
      ALLOY,
      0,
      1.02,
      2.29,
      Math.PI / 2,
    ),
  );
  both(body, "#ffffff", 1.02, 1.28, -0.62, 0.2, 0.2, 0.12);
  PLATE(b, 0.52, 2.25);
  pipes(2.24, 0.4, [-0.62]);
}

// Flèche : prototype d’endurance, très bas.
function arrow(b) {
  const { body, glass, trim, lamps, tail, cube, both, hull, pipes } = b;
  hull(
    body,
    [
      [-2.3, 0.72, 0.15, 0.27, 0.3],
      [-2.0, 1.0, 0.13, 0.46, 0.4],
      [-1.45, 1.04, 0.13, 0.7, 0.5],
      [-0.95, 0.96, 0.13, 0.5, 0.52],
      [-0.1, 0.9, 0.13, 0.46, 0.58],
      [0.8, 0.98, 0.13, 0.6, 0.66],
      [1.42, 1.05, 0.14, 0.78, 0.68],
      [2.0, 1.0, 0.2, 0.7, 0.66],
      [2.24, 0.9, 0.32, 0.58, 0.58],
    ],
    4,
  );
  hull(
    glass,
    [
      [-0.85, 0.42, 0.5, 0.54, 0.57],
      [-0.35, 0.5, 0.5, 0.84, 0.95],
      [0.3, 0.47, 0.52, 0.88, 1.02],
      [0.85, 0.34, 0.58, 0.8, 0.9],
    ],
    3,
  );
  hull(
    body,
    [
      [0.25, 0.33, 0.6, 0.94, 1.06],
      [0.8, 0.28, 0.6, 0.86, 0.96],
      [1.9, 0.14, 0.6, 0.7, 0.74],
    ],
    2,
  );
  cube(body, "#ffffff", 0, 0.98, 1.35, 0.045, 0.52, 1.5, 0.06);
  cube(trim, CARBON, 0, 0.11, -2.3, 2.06, 0.03, 0.36);
  cube(trim, CARBON, 0, 0.12, 0, 1.9, 0.08, 4.2);
  cube(trim, CARBON, 0, 1.18, 2.02, 2.08, 0.04, 0.36, -0.16);
  cube(trim, CARBON, 0, 1.28, 2.2, 2.08, 0.03, 0.16, -0.4);
  both(trim, CARBON, 1.04, 1.12, 2.06, 0.035, 0.44, 0.5);
  both(trim, CARBON, 0.4, 0.92, 2.02, 0.04, 0.5, 0.22);
  both(trim, CARBON, 0.72, 0.52, 0.42, 0.34, 0.16, 0.5);
  both(lamps, "#f0ffff", 0.78, 0.45, -1.98, 0.26, 0.05, 0.16, 0.2, -0.35);
  both(lamps, "#8fe6ff", 0.84, 0.36, -2.02, 0.2, 0.03, 0.12, 0.2, -0.35);
  both(tail, "#ffffff", 0.76, 0.6, 2.22, 0.3, 0.05, 0.03);
  cube(tail, "#ffffff", 0, 0.4, 2.3, 0.1, 0.16, 0.04);
  for (let n = -4; n <= 4; n++)
    cube(trim, CARBON, n * 0.17, 0.24, 2.18, 0.02, 0.2, 0.36);
  both(lamps, "#f6f6fb", 0.99, 0.4, -0.35, 0.02, 0.26, 0.4);
  PLATE(b, 0.47, 2.26);
  pipes(2.2, 0.62, [-0.1, 0.1]);
}

// Clando : minibus chargé jusqu’au toit.
function clando(b) {
  const { body, glass, trim, lamps, tail, cube, both, rod, hull, pipes } = b;
  hull(body, [
    [-2.2, 0.88, 0.4, 0.9, 1.0],
    [-2.06, 0.96, 0.33, 1.08, 1.14],
    [-1.5, 0.98, 0.3, 1.18, 1.22],
    [2.08, 0.98, 0.3, 1.18, 1.22],
    [2.18, 0.94, 0.38, 1.1, 1.14],
  ]);
  hull(
    glass,
    [
      [-1.86, 0.88, 1.12, 1.2, 1.24],
      [-1.42, 0.89, 1.18, 1.84, 1.88],
      [1.98, 0.89, 1.18, 1.84, 1.88],
      [2.12, 0.89, 1.16, 1.24, 1.28],
    ],
    2,
  );
  hull(
    body,
    [
      [-1.5, 0.9, 1.8, 1.9, 1.96],
      [0.3, 0.92, 1.82, 1.94, 2.0],
      [2.06, 0.9, 1.8, 1.9, 1.96],
    ],
    2,
  );
  for (const z of [-1.3, -0.52, 0.28, 1.08, 1.94])
    both(body, "#ffffff", 0.905, 1.52, z, 0.06, 0.74, 0.11);
  // Bandes aux couleurs du pays.
  for (const [n, hex] of ["#1c9a4b", "#d8262f", "#ffcf2e"].entries())
    both(trim, hex, 0.985, 0.94 - n * 0.085, 0.2, 0.02, 0.08, 3.7);
  // Bagages arrimés.
  both(trim, ALLOY, 0.78, 2.1, 0.4, 0.04, 0.04, 2.9);
  for (const [x, z, w, h, d, hex] of [
    [-0.36, -0.5, 0.8, 0.34, 0.7, "#a8602a"],
    [0.44, -0.42, 0.6, 0.44, 0.6, "#2f7fa8"],
    [0.1, 0.34, 1.2, 0.3, 0.6, "#c9b48a"],
    [-0.4, 1.02, 0.62, 0.5, 0.62, "#c8443a"],
    [0.36, 1.12, 0.7, 0.36, 0.74, "#3f6f4a"],
  ])
    cube(trim, hex, x, 2.02 + h / 2, z, w, h, d, 0, x * 0.2, 0);
  for (const x of [-0.3, 0.05])
    trim.push(
      part(
        new T.CylinderGeometry(0.13, 0.15, 0.4, 10),
        "#ffcf2e",
        x,
        2.2,
        1.66,
      ),
    );
  for (const x of [0.42, 0.72])
    rod(trim, ALLOY, [x, 0.7, 2.22], [x, 1.98, 2.18], 0.025);
  for (let n = 0; n < 5; n++)
    cube(trim, ALLOY, 0.57, 0.8 + n * 0.26, 2.22, 0.3, 0.03, 0.03);
  for (const z of [-2.2, 2.17])
    cube(trim, "#7d828f", 0, 0.42, z, 1.86, 0.2, 0.16);
  cube(trim, CARBON, 0, 0.76, -2.2, 0.96, 0.2, 0.05);
  both(lamps, "#fff3d0", 0.68, 0.76, -2.17, 0.26, 0.24, 0.07);
  both(tail, "#ffffff", 0.84, 0.86, 2.19, 0.15, 0.32, 0.05);
  both(trim, CARBON, 1.04, 1.36, -1.62, 0.16, 0.34, 0.1);
  PLATE(b, 0.62, 2.2);
  pipes(2.24, 0.28, [-0.6]);
}

// Baroudeur : buggy à arceaux, pilote apparent.
function buggy(b) {
  const { body, glass, trim, lamps, tail, cube, both, rod, hull, pipes } = b;
  hull(body, [
    [-2.05, 0.42, 0.46, 0.66, 0.7],
    [-1.5, 0.56, 0.4, 0.82, 0.86],
    [-0.8, 0.68, 0.36, 0.92, 0.92],
    [-0.3, 0.72, 0.34, 0.74, 0.74],
    [0.9, 0.72, 0.34, 0.74, 0.74],
    [1.5, 0.6, 0.4, 0.94, 0.98],
  ]);
  cube(glass, "#ffffff", 0, 1.18, -0.62, 1.16, 0.46, 0.03, -0.5);
  // Arceaux.
  const tube = (a, c, r = 0.042) => {
    rod(trim, "#dfe4ee", a, c, r);
    rod(trim, "#dfe4ee", [-a[0], a[1], a[2]], [-c[0], c[1], c[2]], r);
  };
  tube([0.66, 0.86, -0.86], [0.56, 1.56, -0.2]);
  tube([0.56, 1.56, -0.2], [0.56, 1.6, 0.86]);
  tube([0.56, 1.6, 0.86], [0.66, 0.6, 1.0]);
  tube([0.56, 1.6, 0.86], [0.5, 0.86, 1.86]);
  tube([0.5, 0.86, 1.86], [0.6, 0.5, 1.2]);
  tube([0.44, 0.62, -2.0], [0.4, 0.42, -2.34]);
  for (const [y, z] of [
    [1.56, -0.2],
    [1.6, 0.86],
    [0.86, 1.86],
  ])
    rod(trim, "#dfe4ee", [-0.56, y, z], [0.56, y, z], 0.042);
  rod(trim, "#dfe4ee", [-0.4, 0.42, -2.34], [0.4, 0.42, -2.34], 0.05);
  cube(body, "#ffffff", 0, 1.63, 0.33, 1.06, 0.035, 0.98);
  // Moteur, bras de suspension, amortisseurs.
  cube(trim, "#3a3d48", 0, 0.78, 1.72, 0.62, 0.42, 0.5);
  for (let n = 0; n < 4; n++)
    cube(trim, ALLOY, 0, 0.66 + n * 0.09, 1.98, 0.66, 0.03, 0.06);
  for (const z of [-1.45, 1.45]) {
    tube([0.4, 0.5, z - 0.2], [0.86, 0.48, z], 0.035);
    tube([0.4, 0.5, z + 0.2], [0.86, 0.48, z], 0.035);
    both(trim, "#e2362a", 0.62, 0.78, z, 0.09, 0.5, 0.09, 0, 0, 0.5);
    both(body, "#ffffff", 0.96, 1.04, z, 0.34, 0.045, 0.86);
  }
  // Pilote.
  cube(trim, "#15161f", -0.3, 0.86, 0.62, 0.5, 0.72, 0.14, -0.15);
  cube(trim, "#15161f", 0.3, 0.86, 0.62, 0.5, 0.72, 0.14, -0.15);
  cube(trim, "#d8262f", -0.3, 0.96, 0.4, 0.44, 0.5, 0.28);
  trim.push(
    part(new T.IcosahedronGeometry(0.19, 2), "#f4f1e6", -0.3, 1.36, 0.36),
    part(
      new T.TorusGeometry(0.17, 0.025, 6, 16),
      CARBON,
      -0.3,
      0.98,
      -0.16,
      -0.5,
    ),
  );
  cube(trim, "#10141c", -0.3, 1.37, 0.2, 0.28, 0.1, 0.1);
  // Phares longue portée.
  for (const x of [-0.42, -0.14, 0.14, 0.42]) {
    trim.push(
      part(
        new T.CylinderGeometry(0.11, 0.09, 0.1, 12),
        CARBON,
        x,
        1.74,
        -0.22,
        Math.PI / 2,
      ),
    );
    lamps.push(
      part(
        new T.CylinderGeometry(0.09, 0.09, 0.02, 12),
        "#fff6d8",
        x,
        1.74,
        -0.28,
        Math.PI / 2,
      ),
    );
  }
  both(lamps, "#fff6d8", 0.34, 0.72, -2.02, 0.2, 0.14, 0.06);
  both(tail, "#ffffff", 0.5, 0.92, 1.92, 0.18, 0.1, 0.06);
  cube(trim, CARBON, 0, 0.36, 0, 1.3, 0.07, 3);
  PLATE(b, 0.56, 2.02);
  pipes(2.0, 1.1, [-0.28, 0.28]);
}

// Forme, rayon et position des roues : [rayon, largeur, écart, avant, arrière].
const catalog = [
  {
    make: coupe,
    wheel: [0.388, 0.3, 0.94, -1.451, 1.439],
    arch: true,
    exhaust: [0.78, 0.3],
  },
  {
    make: taxi,
    wheel: [0.36, 0.24, 0.87, -1.38, 1.36],
    arch: true,
    exhaust: [0.6, 0.24],
  },
  {
    make: lion,
    wheel: [0.47, 0.32, 0.95, -1.42, 1.42],
    arch: true,
    exhaust: [0.62, 0.4],
  },
  {
    make: arrow,
    wheel: [0.37, 0.34, 0.93, -1.46, 1.44],
    arch: false,
    exhaust: [0.1, 0.62],
  },
  {
    make: clando,
    wheel: [0.39, 0.26, 0.88, -1.4, 1.38],
    arch: true,
    exhaust: [0.6, 0.28],
  },
  {
    make: buggy,
    wheel: [0.5, 0.36, 0.96, -1.45, 1.45],
    arch: false,
    exhaust: [0.28, 1.1],
  },
];

const ready = [];
function parts(kind) {
  if (ready[kind]) return ready[kind];
  const { make, wheel: spec, arch } = catalog[kind],
    [radius, width, span, front, rear] = spec,
    b = bench();
  make(b);
  for (const z of [front, rear])
    for (const side of [-1, 1]) {
      if (arch)
        b.trim.push(
          part(
            new T.TorusGeometry(radius * 1.11, 0.036, 5, 18, Math.PI),
            CARBON,
            side * (span + 0.11),
            radius - 0.02,
            z,
            0,
            Math.PI / 2,
          ),
        );
      if (kind !== 5)
        b.trim.push(
          part(
            new T.CylinderGeometry(radius * 1.07, radius * 1.07, 0.1, 18),
            "#030306",
            side * (span + 0.02),
            radius,
            z,
            0,
            0,
            Math.PI / 2,
          ),
        );
    }
  // Roue : pneu, jante à rayons et moyeu.
  const half = width / 2,
    wheel = [
      part(
        new T.CylinderGeometry(radius, radius, width, 26),
        RUBBER,
        0,
        0,
        0,
        0,
        0,
        Math.PI / 2,
      ),
      part(
        new T.CylinderGeometry(radius * 0.77, radius * 0.77, 0.02, 24),
        ALLOY,
        half + 0.001,
        0,
        0,
        0,
        0,
        Math.PI / 2,
      ),
      part(
        new T.CylinderGeometry(radius * 0.7, radius * 0.7, 0.02, 24),
        DARK,
        half + 0.007,
        0,
        0,
        0,
        0,
        Math.PI / 2,
      ),
      part(
        new T.CylinderGeometry(radius * 0.17, radius * 0.17, 0.05, 12),
        ALLOY,
        half + 0.025,
        0,
        0,
        0,
        0,
        Math.PI / 2,
      ),
    ];
  for (let j = 0; j < 5; j++)
    for (const k of kind === 2 || kind === 5 ? [0] : [-0.13, 0.13]) {
      const a = (j * Math.PI * 2) / 5 + k;
      wheel.push(
        part(
          new T.BoxGeometry(0.03, radius * 0.62, k ? 0.036 : 0.11),
          ALLOY,
          half + 0.026,
          radius * 0.425 * Math.cos(a),
          radius * 0.425 * Math.sin(a),
          a,
        ),
      );
    }
  // Crampons des pneus tout-terrain.
  if (kind === 2 || kind === 5)
    for (let j = 0; j < 18; j++) {
      const a = (j * Math.PI) / 9;
      wheel.push(
        part(
          new T.BoxGeometry(width, 0.05, 0.08),
          RUBBER,
          0,
          radius * Math.cos(a),
          radius * Math.sin(a),
          a,
        ),
      );
    }
  return (ready[kind] = {
    spec,
    exhaust: catalog[kind].exhaust,
    ...Object.fromEntries(
      Object.entries({ ...b.set, wheel }).map(([k, list]) => [
        k,
        mergeGeometries(list),
      ]),
    ),
  });
}

// Ombre portée sous la voiture : rectangle aux bords fondus.
let shade;
const shadowMap = () =>
  (shade ??= texture(64, 128, (g) => {
    // Couches superposées : un flou lisible par tous les navigateurs.
    g.fillStyle = "#ffffff1c";
    for (let i = 2; i < 24; i++) {
      g.beginPath();
      g.roundRect(i * 0.9, i, 64 - i * 1.8, 128 - i * 2, 24 - i * 0.7);
      g.fill();
    }
  }));

let materials;
function finishes() {
  return (materials ??= {
    glass: new T.MeshStandardMaterial({
      color: "#0a1020",
      metalness: 0.92,
      roughness: 0.1,
      envMapIntensity: 1.1,
    }),
    trim: new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.35,
      roughness: 0.55,
    }),
    lamps: basic("white", { vertexColors: true }),
  });
}

// Valeur pseudo-aléatoire stable selon la position : les sommets confondus
// bougent ensemble, la tôle ne se déchire pas.
const hash = (x, y, z) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

export class Car {
  constructor(index, kind, flare) {
    const g = parts(kind),
      f = finishes();
    this.kind = kind;
    this.exhaust = g.exhaust;
    const [radius, , span, front, rear] = g.spec;
    this.radius = radius;
    this.group = new T.Group();
    this.frame = new T.Group(); // caisse suspendue : roulis, tangage, sursauts
    this.group.add(this.frame);
    this.paint = new T.MeshStandardMaterial({
      color: paints[index],
      vertexColors: true,
      metalness: 0.42,
      roughness: 0.3,
      envMapIntensity: 1.05,
      side: T.DoubleSide,
    });
    this.tail = basic("#ff1238");
    this.soft = [
      [g.body.clone(), this.paint],
      [g.glass.clone(), f.glass],
      [g.trim.clone(), f.trim],
    ].map(([geo, mat]) => {
      mesh(this.frame, geo, mat);
      return {
        geo,
        origin: geo.attributes.position.array.slice(),
        normal: geo.attributes.normal.array.slice(),
        color: geo.attributes.color.array.slice(),
      };
    });
    mesh(this.frame, g.lamps, f.lamps);
    mesh(this.frame, g.tail, this.tail);
    this.wheels = [];
    for (const z of [front, rear])
      for (const side of [-1, 1]) {
        const w = mesh(this.group, g.wheel, f.trim, side * span, radius, z);
        w.rotation.order = "ZYX";
        w.userData = { side, front: z < 0 };
        this.wheels.push(w);
      }
    // Coussins de lumière du mode spatial, sous chaque roue couchée.
    this.pads = this.wheels.map((w) =>
      halo(
        this.group,
        flare,
        "#6fd8ff",
        w.position.x,
        0.12,
        w.position.z,
        1.7,
        0.9,
        0.95,
      ),
    );
    this.glow = halo(this.frame, flare, "#ff1739", 0, 0.62, 2.28, 3.1, 0.7);
    const flat = (color, w, h, z, opacity, blending, y, map = flare) => {
      const m = mesh(
        this.group,
        new T.PlaneGeometry(w, h),
        basic(color, {
          map,
          transparent: true,
          opacity,
          depthWrite: false,
          blending,
        }),
        0,
        y,
        z,
      );
      m.rotation.x = -Math.PI / 2;
      return m;
    };
    this.shadow = flat(
      "#000006",
      3.5,
      6,
      0,
      0.82,
      T.NormalBlending,
      0.05,
      shadowMap(),
    );
    this.pool = flat("#ff1239", 3.4, 4, 2.7, 0.55, T.AdditiveBlending, 0.07);
    this.beam = flat("#fff3cf", 5.4, 13, -8.6, 0.26, T.AdditiveBlending, 0.08);
    this.roll = this.rollSpeed = this.pitch = this.pitchSpeed = 0;
    this.lift = this.liftSpeed = 0;
    this.turned = 0;
    this.last = null;
    this.bent = false;
  }

  // Suspension : ressorts amortis excités par les accélérations et les chocs.
  // hover : dans l’espace, les roues se couchent et la voiture flotte.
  update(c, dt, now = 0, hover = false) {
    const last = this.last ?? { v: c.v, dx: c.dx },
      push = dt > 0 ? (c.v - last.v) / dt : 0,
      sway = dt > 0 ? (c.dx - last.dx) / dt : 0;
    this.last = { v: c.v, dx: c.dx };
    const clamp = (x, l) => Math.max(-l, Math.min(l, x));
    const steps = Math.max(1, Math.ceil(dt / 0.012)),
      h = dt / steps,
      roll = clamp(c.steer * c.v * 0.0011 - sway * 0.0007, 0.085),
      pitch = clamp(push * 0.0011, 0.05);
    for (let i = 0; i < steps; i++) {
      this.rollSpeed += ((roll - this.roll) * 150 - this.rollSpeed * 13) * h;
      this.roll += this.rollSpeed * h;
      this.pitchSpeed +=
        ((pitch - this.pitch) * 170 - this.pitchSpeed * 13) * h;
      this.pitch += this.pitchSpeed * h;
      this.liftSpeed += (-this.lift * 190 - this.liftSpeed * 11) * h;
      this.lift += this.liftSpeed * h;
    }
    this.frame.rotation.set(clamp(this.pitch, 0.16), 0, clamp(this.roll, 0.2));
    const float = hover ? 0.24 + Math.sin(now * 0.0024 + c.color) * 0.05 : 0;
    this.frame.position.y =
      Math.max(-0.07, clamp(this.lift, 0.5)) +
      Math.sin(c.z * 1.7) * 0.004 +
      float;
    // Une voiture bousculée décolle un peu de la route.
    const air = Math.max(0, this.lift - 0.06);
    this.turned -= (c.v / this.radius) * dt * (c.brake && c.v < 26 ? 0.35 : 1);
    for (const w of this.wheels) {
      const { side, front } = w.userData;
      w.rotation.y = (side < 0 ? Math.PI : 0) - (front ? c.steer * 0.3 : 0);
      w.rotation.x = side < 0 ? -this.turned : this.turned;
      w.rotation.z = hover ? side * -1.32 : 0;
      w.position.y = (hover ? 0.34 + float : this.radius) + air * 0.8;
    }
    for (const pad of this.pads) {
      pad.visible = hover;
      pad.position.y = 0.16 + float * 0.5;
      pad.material.opacity = 0.65 + 0.35 * Math.min(1, c.v / 50);
    }
    const on = c.brake ? 1 : 0;
    this.tail.color.set(on ? "#ff4a5c" : "#c80e2c");
    this.glow.material.opacity = on ? 1 : 0.45;
    this.glow.scale.set(on ? 4 : 3, on ? 1.1 : 0.62, 1);
    this.pool.material.opacity = on ? 0.85 : 0.4;
  }

  jolt(power, x, z) {
    this.rollSpeed += x * power * 0.075;
    this.pitchSpeed += -z * power * 0.022;
    this.liftSpeed += Math.min(4.2, power * 0.13);
  }

  // Enfonce la tôle autour du point de choc (x à droite, z vers l’avant).
  dent(x, z, power) {
    if (power < 3) return;
    const depth = Math.min(0.24, power * 0.013),
      radius = 0.62 + Math.min(0.75, power * 0.035),
      px = x,
      py = 0.52,
      pz = -z,
      side = Math.abs(x) / 1.02 > Math.abs(z) / 2.22,
      ix = side ? -Math.sign(x) : -x * 0.35,
      iz = side ? z * 0.06 : Math.sign(z);
    for (const { geo, origin, color } of this.soft) {
      const p = geo.attributes.position,
        c = geo.attributes.color,
        a = p.array,
        moved = new Set();
      for (let i = 0; i < a.length; i += 3) {
        const d = Math.hypot(
          origin[i] - px,
          (origin[i + 1] - py) * 0.62,
          origin[i + 2] - pz,
        );
        if (d > radius) continue;
        const h = hash(origin[i], origin[i + 1], origin[i + 2]),
          w = (1 - d / radius) ** 1.4 * depth * (0.45 + h),
          total = Math.hypot(a[i] - origin[i], a[i + 2] - origin[i + 2]);
        if (total < 0.3) {
          a[i] += ix * w;
          a[i + 1] -= w * 0.3 * (h - 0.3);
          a[i + 2] += iz * w;
        }
        const scratch =
          1 - Math.min(0.5, (w / 0.24) * 1.3) * (h > 0.42 ? 1 : 0.3);
        for (let k = 0; k < 3; k++)
          c.array[i + k] = Math.max(
            color[i + k] * 0.28,
            c.array[i + k] * scratch,
          );
        moved.add(Math.floor(i / 9));
      }
      if (!moved.size) continue;
      // Facettes froissées : normales plates sur les triangles touchés.
      const n = geo.attributes.normal,
        A = new T.Vector3(),
        B = new T.Vector3(),
        C = new T.Vector3();
      for (const f of moved) {
        A.fromArray(a, f * 9);
        B.fromArray(a, f * 9 + 3).sub(A);
        C.fromArray(a, f * 9 + 6).sub(A);
        B.cross(C);
        if (B.lengthSq() < 1e-12) continue;
        B.normalize();
        for (let k = 0; k < 3; k++) {
          A.fromArray(n.array, f * 9 + k * 3);
          A.lerp(B, 0.75)
            .normalize()
            .toArray(n.array, f * 9 + k * 3);
        }
        A.fromArray(a, f * 9);
      }
      p.needsUpdate = n.needsUpdate = c.needsUpdate = true;
    }
    this.bent = true;
  }

  repair() {
    if (!this.bent) return;
    for (const { geo, origin, normal, color } of this.soft) {
      geo.attributes.position.array.set(origin);
      geo.attributes.normal.array.set(normal);
      geo.attributes.color.array.set(color);
      for (const k of ["position", "normal", "color"])
        geo.attributes[k].needsUpdate = true;
    }
    this.bent = false;
  }
  dispose() {
    this.group.removeFromParent();
    for (const { geo } of this.soft) geo.dispose();
    this.paint.dispose();
    this.tail.dispose();
  }
  reset() {
    this.repair();
    this.roll = this.rollSpeed = this.pitch = this.pitchSpeed = 0;
    this.lift = this.liftSpeed = 0;
    this.last = null;
  }
}
