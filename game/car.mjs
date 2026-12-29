// Modèle de voiture : carrosserie déformable, roues mobiles, feux.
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

let shared;
function parts() {
  if (shared) return shared;
  const body = [],
    glass = [],
    trim = [],
    lamps = [],
    tail = [];
  const cube = (list, hex, x, y, z, w, h, d, rx, ry, rz) =>
    list.push(part(new T.BoxGeometry(w, h, d), hex, x, y, z, rx, ry, rz));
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
    const p = (list, hex, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) =>
      cube(list, hex, x * side, y, z, w, h, d, rx, ry * side, rz);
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
    for (const z of [-1.451, 1.439]) {
      trim.push(
        part(
          new T.TorusGeometry(0.432, 0.036, 5, 18, Math.PI),
          CARBON,
          side * 1.05,
          0.36,
          z,
          0,
          Math.PI / 2,
        ),
        part(
          new T.CylinderGeometry(0.415, 0.415, 0.1, 18),
          "#030306",
          side * 0.96,
          0.386,
          z,
          0,
          0,
          Math.PI / 2,
        ),
      );
    }
  }
  // Roue : pneu, jante à rayons, disque et étrier.
  const wheel = [
    part(
      new T.CylinderGeometry(0.388, 0.388, 0.3, 26),
      RUBBER,
      0,
      0,
      0,
      0,
      0,
      Math.PI / 2,
    ),
    part(
      new T.CylinderGeometry(0.3, 0.3, 0.02, 24),
      ALLOY,
      0.151,
      0,
      0,
      0,
      0,
      Math.PI / 2,
    ),
    part(
      new T.CylinderGeometry(0.272, 0.272, 0.02, 24),
      DARK,
      0.157,
      0,
      0,
      0,
      0,
      Math.PI / 2,
    ),
    part(
      new T.CylinderGeometry(0.066, 0.066, 0.05, 12),
      ALLOY,
      0.175,
      0,
      0,
      0,
      0,
      Math.PI / 2,
    ),
  ];
  for (let j = 0; j < 5; j++)
    for (const k of [-0.13, 0.13]) {
      const a = (j * Math.PI * 2) / 5 + k;
      wheel.push(
        part(
          new T.BoxGeometry(0.03, 0.24, 0.036),
          ALLOY,
          0.176,
          0.165 * Math.cos(a),
          0.165 * Math.sin(a),
          a,
        ),
      );
    }
  shared = Object.fromEntries(
    Object.entries({ body, glass, trim, lamps, tail, wheel }).map(
      ([k, list]) => [k, mergeGeometries(list)],
    ),
  );
  return shared;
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
  constructor(index, flare) {
    const g = parts(),
      f = finishes();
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
    for (const z of [-1.451, 1.439])
      for (const side of [-1, 1]) {
        const w = mesh(this.group, g.wheel, f.trim, side * 0.94, 0.386, z);
        w.rotation.order = "YXZ";
        w.userData = { side, front: z < 0 };
        this.wheels.push(w);
      }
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
  update(c, dt) {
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
    this.frame.position.y =
      Math.max(-0.07, clamp(this.lift, 0.5)) + Math.sin(c.z * 1.7) * 0.004;
    // Une voiture bousculée décolle un peu de la route.
    const air = Math.max(0, this.lift - 0.06);
    this.turned -= (c.v / 0.388) * dt * (c.brake && c.v < 26 ? 0.35 : 1);
    for (const w of this.wheels) {
      const { side, front } = w.userData;
      w.rotation.y = (side < 0 ? Math.PI : 0) - (front ? c.steer * 0.3 : 0);
      w.rotation.x = side < 0 ? -this.turned : this.turned;
      w.position.y = 0.386 + air * 0.8;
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
  reset() {
    this.repair();
    this.roll = this.rollSpeed = this.pitch = this.pitchSpeed = 0;
    this.lift = this.liftSpeed = 0;
    this.last = null;
  }
}
