// Assembleur de géométrie : des milliers de volumes simples sont fondus en
// quelques maillages colorés par sommet, ce qui garde peu d’appels de rendu.
import * as T from "three";

const raw = (geo) => {
  const g = geo.index ? geo.toNonIndexed() : geo;
  return {
    p: g.attributes.position.array,
    n: g.attributes.normal.array,
    u: g.attributes.uv?.array,
  };
};
const cache = {};
const shape = {
  box: () => new T.BoxGeometry(1, 1, 1),
  ball: () => new T.IcosahedronGeometry(1, 1),
  gem: () => new T.IcosahedronGeometry(1, 0),
  dome: () => new T.SphereGeometry(1, 7, 4, 0, 7, 0, 1.6),
  roof: () => {
    const g = new T.CylinderGeometry(0.0001, 0.7072, 1, 4, 1);
    g.rotateY(Math.PI / 4);
    return g;
  },
  gable: () => {
    // Toit à deux pans, unité 1 × 1 × 1.
    const g = new T.BufferGeometry(),
      a = [-0.5, -0.5, 0.5],
      b = [0.5, -0.5, 0.5],
      c = [0, 0.5, 0.5],
      d = [-0.5, -0.5, -0.5],
      e = [0.5, -0.5, -0.5],
      f = [0, 0.5, -0.5];
    g.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [a, b, c, e, d, f, a, c, f, a, f, d, b, e, f, b, f, c].flat(),
        3,
      ),
    );
    g.computeVertexNormals();
    return g;
  },
};
for (const n of [5, 8, 14])
  shape["cyl" + n] = () => new T.CylinderGeometry(1, 1, 1, n, 1);
for (const n of [6, 9])
  shape["cone" + n] = () => new T.CylinderGeometry(0.0001, 1, 1, n, 1);

shape.ring = () => new T.TorusGeometry(1, 0.05, 6, 30);
shape.arc = () => new T.TorusGeometry(1, 0.13, 6, 12, Math.PI);

const color = new T.Color(),
  tones = new Map();
export const tone = (hex) => {
  if (!tones.has(hex)) tones.set(hex, color.set(hex).toArray());
  return tones.get(hex);
};

class Layer {
  p = [];
  n = [];
  c = [];
  u = [];
}

const m = new T.Matrix4(),
  q = new T.Quaternion(),
  e = new T.Euler(0, 0, 0, "YXZ"),
  v = new T.Vector3(),
  scale = new T.Vector3();

export class Kit {
  layers = new Map();
  layer(name, sector = 0) {
    const key = name + "/" + sector;
    if (!this.layers.has(key)) this.layers.set(key, new Layer());
    return this.layers.get(key);
  }
  // Ajoute une forme. ao assombrit le bas, uv répète la texture.
  add(
    name,
    sector,
    kind,
    hex,
    pos,
    size,
    rot = [0, 0, 0],
    { ao = 0, uv } = {},
  ) {
    const s = (cache[kind] ??= raw(shape[kind]())),
      l = this.layer(name, sector),
      [r, g, b] = tone(hex);
    m.compose(
      v.set(...pos),
      q.setFromEuler(e.set(rot[0], rot[1], rot[2])),
      scale.set(...size),
    );
    const k = m.elements,
      [sx, sy, sz] = size;
    for (let i = 0; i < s.p.length; i += 3) {
      const x = s.p[i],
        y = s.p[i + 1],
        z = s.p[i + 2];
      l.p.push(
        k[0] * x + k[4] * y + k[8] * z + k[12],
        k[1] * x + k[5] * y + k[9] * z + k[13],
        k[2] * x + k[6] * y + k[10] * z + k[14],
      );
      const nx = s.n[i] / (sx * sx),
        ny = s.n[i + 1] / (sy * sy),
        nz = s.n[i + 2] / (sz * sz);
      const ax = k[0] * nx + k[4] * ny + k[8] * nz,
        ay = k[1] * nx + k[5] * ny + k[9] * nz,
        az = k[2] * nx + k[6] * ny + k[10] * nz,
        d = Math.hypot(ax, ay, az) || 1;
      l.n.push(ax / d, ay / d, az / d);
      const f = 1 - ao * (0.5 - y);
      l.c.push(r * f, g * f, b * f);
      const j = (i / 3) * 2;
      if (uv)
        l.u.push(
          s.u[j] * uv[0] + (uv[2] ?? 0),
          s.u[j + 1] * uv[1] + (uv[3] ?? 0),
        );
    }
    return this;
  }
  box(name, sector, hex, x, y, z, w, h, d, ry = 0, opts) {
    return this.add(
      name,
      sector,
      "box",
      hex,
      [x, y, z],
      [w, h, d],
      [0, ry, 0],
      opts,
    );
  }
  // Quadrilatère libre a-b-c-d, éclairé selon sa normale. hex peut donner une
  // couleur par sommet.
  quad(name, sector, hex, a, b, c, d, uv) {
    const l = this.layer(name, sector),
      tones = Array.isArray(hex) ? hex.map(tone) : Array(4).fill(tone(hex));
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      wx = d[0] - a[0],
      wy = d[1] - a[1],
      wz = d[2] - a[2];
    let nx = uy * wz - uz * wy,
      ny = uz * wx - ux * wz,
      nz = ux * wy - uy * wx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    for (const [i, p] of [
      [0, a],
      [1, b],
      [2, c],
      [0, a],
      [2, c],
      [3, d],
    ]) {
      l.p.push(p[0], p[1], p[2]);
      l.n.push(nx, ny, nz);
      l.c.push(...tones[i]);
      if (uv) l.u.push(...uv[i]);
    }
  }
  // Transforme chaque couche en maillage. materials : { nomDeCouche: matériau }.
  build(group, materials) {
    for (const [key, l] of this.layers) {
      if (!l.p.length) continue;
      const name = key.split("/")[0],
        g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(l.p, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(l.n, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(l.c, 3));
      if (l.u.length)
        g.setAttribute("uv", new T.Float32BufferAttribute(l.u, 2));
      const mesh = new T.Mesh(g, materials[name]);
      mesh.name = key;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    this.layers.clear();
    return group;
  }
}

// Géométrie isolée, pour les éléments animés ou répétés.
export function solid(fill, layer = "lit") {
  const kit = new Kit();
  fill((...args) => kit.add(layer, 0, ...args), kit);
  return kit.build(new T.Group(), {}).children[0].geometry;
}
