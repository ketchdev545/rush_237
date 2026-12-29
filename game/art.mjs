import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { at, lap, paints } from "./race.mjs";
export function texture(w, h, paint) {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"), w, h);
  let tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
export function gradient(g, w, h, colors) {
  let gr = g.createLinearGradient(0, 0, 0, h);
  colors.forEach((c, i) => gr.addColorStop(i / (colors.length - 1), c));
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
}
export const basic = (color, opts) =>
  new T.MeshBasicMaterial({ color, ...opts });
export function mesh(group, geo, mat, x = 0, y = 0, z = 0) {
  let m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}
export const box = (g, m, x, y, z, w, h, d) =>
  mesh(g, new T.BoxGeometry(w, h, d), m, x, y, z);
export function batch(group) {
  let sets = new Map();
  group.traverse((o) => {
    if (o.isMesh) {
      o.updateWorldMatrix(true, false);
      let geo = o.geometry.index
        ? o.geometry.toNonIndexed()
        : o.geometry.clone();
      geo.applyMatrix4(o.matrixWorld);
      if (!sets.has(o.material)) sets.set(o.material, []);
      sets.get(o.material).push(geo);
    }
  });
  group.clear();
  for (let [m, geos] of sets) mesh(group, mergeGeometries(geos), m);
  return group;
}
export function label(text, bg, fg) {
  return basic("white", {
    map: texture(512, 96, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.textAlign = "center";
      g.fillStyle = fg;
      g.font = "italic 900 64px sans-serif";
      g.fillText(text, 256, 72, 486);
    }),
  });
}
export function glowMap() {
  return texture(128, 128, (g) => {
    let a = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (let [p, c] of [
      [0, "#fff"],
      [0.12, "#ffffffaa"],
      [0.4, "#ffffff32"],
      [1, "#ffffff00"],
    ])
      a.addColorStop(p, c);
    g.fillStyle = a;
    g.fillRect(0, 0, 128, 128);
  });
}
export function halo(g, map, col, x, y, z, w, h, opacity = 0.78) {
  let s = new T.Sprite(
    new T.SpriteMaterial({
      map,
      color: col,
      opacity,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  s.scale.set(w, h, 1);
  s.position.set(x, y, z);
  g.add(s);
  return s;
}
export function roadMap(t) {
  return texture(1024, 1024, (g, w, h) => {
    let data = g.createImageData(w, h);
    for (let i = 0; i < w; i++) {
      let a = Math.random() * 12,
        edge =
          Math.exp(-Math.abs(i - 65) / 60) + Math.exp(-Math.abs(i - 958) / 60);
      for (let j = 0; j < h; j++) {
        let p = (j * w + i) * 4;
        let n =
          Math.random() ** 3 * 44 +
          Math.random() * 9 +
          a +
          4 * Math.sin(i * 0.08) +
          3 * Math.sin(i * 0.31) +
          5 * Math.sin(i * 0.04 + j * 0.028);
        let r =
          edge *
          (60 + Math.random() * 90) *
          (1 + 0.45 * Math.sin(j * 0.045 + i * 0.02));
        let v =
          Math.max(0, 1 - Math.abs(j - 300) / 270) *
          Math.exp(-Math.abs(i - 512) / 225) *
          Math.random() *
          56;
        data.data[p] = 14 + n + r * (i < 512 ? 1 : 0.08) + v;
        data.data[p + 1] = 15 + n + r * (i < 512 ? 0.1 : 0.67) + v * 0.73;
        data.data[p + 2] = 25 + n + r * 0.93 + v;
        data.data[p + 3] = 255;
      }
    }
    g.putImageData(data, 0, 0);
    for (let i = 0; i < 2300; i++) {
      g.fillStyle = Math.random() > 0.5 ? "#c5efff24" : "#09091a42";
      g.fillRect(Math.random() * w, Math.random() * h, Math.random() * 8, 1);
    }
    for (let i of [25, 251, 507, 763, 992]) {
      g.fillStyle = "#fffbecbb";
      g.fillRect(i, 0, 8, i === 25 || i === 992 ? 1024 : 430);
      if (i === 507) {
        g.fillStyle = "#ffe194ad";
        g.fillRect(i + 12, 0, 4, 430);
      }
    }
  });
}
export function sky(t) {
  let tex = texture(4096, 1024, (g, w, h) => {
    gradient(
      g,
      w,
      h,
      [
        ["#050c22", "#152756", "#725180", "#ec7e78", "#ffc597"],
        ["#02051b", "#0b1841", "#152f71", "#43377f", "#f25198"],
        ["#080c28", "#302457", "#b24565", "#ff9841", "#ffda86"],
      ][t],
    );
    for (let i = 0; i < 2200; i++) {
      g.fillStyle = "#fff9";
      g.fillRect(
        Math.random() * w,
        Math.random() * 840,
        Math.random() * 2,
        1.3,
      );
    }
    for (let i = 0; i < 700; i++) {
      g.fillStyle = "#140d3811";
      g.beginPath();
      g.ellipse(
        Math.random() * w,
        310 + Math.random() * 630,
        20 + Math.random() * 220,
        Math.random() * 17,
        0,
        0,
        7,
      );
      g.fill();
    }
    let sun = t === 1 ? "#c3eeff" : "#fffaca";
    g.shadowColor = sun;
    g.shadowBlur = 65;
    g.fillStyle = sun;
    g.beginPath();
    g.arc(2200, 382, 56, 0, 7);
    g.fill();
    g.fill();
  });
  return tex;
}
export function world(t) {
  let map = roadMap(t);
  map.wrapT = T.RepeatWrapping;
  let asphalt = basic("#ffffff", { map, side: T.DoubleSide });
  let base = basic("#191c2e"),
    rail = basic("#4c5066"),
    pink = basic("#ff2562"),
    blue = basic("#42eaff"),
    white = basic("#fff9dc"),
    frame = basic("#101524");
  let city = basic("white", {
    map: texture(256, 512, (g, w, h) => {
      gradient(g, w, h, ["#10172b", "#111228", "#24243e"]);
      for (let x = 3; x < w; x += 11)
        for (let y = 0; y < h; y += 12) {
          g.fillStyle = [
            "#121428",
            "#181a31",
            "#090e1f",
            "#313751",
            "#485881",
            "#ffcda5",
            "#97d5ff",
          ][Math.floor(Math.random() ** 2 * 7)];
          g.fillRect(x, y, 8, Math.random() > 0.45 ? 6 : 3);
        }
    }),
  });
  let arrows = [
    label("‹  ‹  ‹  ‹", "#111326", "#fff383"),
    label("›  ›  ›  ›", "#111326", "#fff383"),
  ];
  let sign = label("RUSH   /   237", "#caef31", "#111423");
  let group = new T.Group();
  function strip(l, r, h1, h2, mat) {
    let v = [],
      uv = [],
      ix = [];
    for (let i = 0; i <= lap; i += 2) {
      for (let j = 0; j < 2; j++) {
        let p = at(t, i, j ? r : l);
        v.push(p.x, p.y + (j ? h2 : h1), p.z);
        uv.push(j, i / 16);
      }
      if (i) ix.push(i - 2, i - 1, i, i, i - 1, i + 1);
    }
    let geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(ix);
    geo.computeVertexNormals();
    mat.side = T.DoubleSide;
    mesh(group, geo, mat);
  }
  strip(-8.3, 8.3, 0, 0, asphalt);
  strip(-9, 9, -0.85, -0.85, base);
  box(group, base, 0, -13, 0, 1200, 1, 1200);
  let buildingCells = new Set();
  for (let side of [-1, 1]) {
    let col = side < 0 ? pink : blue;
    strip(side * 8.3, side * 8.3, -1, 1.05, base);
    strip(side * 8.27, side * 8.27, 0.15, 0.29, rail);
    strip(side * 8.26, side * 8.26, 0.84, 1.01, col);
    strip(side * 8.3, side * 8.9, 1, 1, rail);
    for (let i = 0; i < lap; i += 8) {
      let p = at(t, i, side * 8.44);
      function place(m, x, y, w, h, d) {
        let a = at(t, i, x);
        let b = box(group, m, a.x, a.y + y, a.z, w, h, d);
        b.rotation.y = -p.yaw;
        return b;
      }
      place(white, side * 8.25, 0.63, 0.1, 0.13, 0.26);
      if (i % 32 === 0) {
        place(rail, side * 8.58, 4, 0.14, 8, 0.14);
        place(rail, side * 7.26, 8, 2.85, 0.13, 0.27);
        place(white, side * 6.28, 7.88, 1.2, 0.14, 0.34);
        place(col, side * 8.48, 5, 0.06, 3, 0.18);
      }
      if (Math.abs(p.k) > 0.009 && side * p.k < 0 && i % 16 === 0) {
        place(frame, side * 8.5, 1.9, 0.13, 2, 0.15);
        place(
          arrows[p.k > 0 ? 1 : 0],
          side * 8.36,
          2.44,
          5,
          1.12,
          0.15,
        ).rotation.y += side * 0.96;
      }
      if (i % 400 === 0) {
        place(col, side * 8, 3.8, 0.34, 7.6, 0.6);
        if (side === 1) {
          place(sign, 0, 7.5, 16.4, 2, 0.45);
          place(white, 0, 6.42, 16, 0.12, 0.43);
        }
      }
      if (i % 400 >= 240 && i % 400 <= 320) {
        place(frame, side * 8.5, 4, 0.58, 8, 8.12);
        place(col, side * 8.16, 4, 0.18, 7.3, 0.19);
        if (side === 1) {
          place(base, 0, 8.1, 18, 0.48, 8.4);
          place(i % 16 ? blue : pink, 0, 7.79, 16, 0.13, 0.32);
        }
      }
      if (i % 24 === 0) {
        let a = at(t, i, side * (36 + Math.sin(i * 3) * 9)),
          cell = [Math.round(a.x / 18), Math.round(a.z / 18)].join();
        if (buildingCells.has(cell)) continue;
        buildingCells.add(cell);
        let h = 18 + Math.abs(Math.sin(i * 0.97 + side)) ** 3 * 72,
          w = 10 + Math.abs(Math.cos(i * 3)) * 10;
        let near = false;
        for (let j = 0; j < lap; j += 10) {
          let b = at(t, j);
          if (Math.hypot(a.x - b.x, a.z - b.z) < w * 0.72 + 10) near = true;
        }
        if (near) continue;
        box(group, city, a.x, h / 2 - 12, a.z, w, h, w);
        box(group, frame, a.x, h - 11, a.z, w * 0.88, 2, w * 0.88);
        if (i % 48) {
          box(group, col, a.x, h - 12, a.z, w + 0.2, 0.55, w + 0.2);
          box(group, col, a.x + w * 0.501, h / 2 - 11, a.z, 0.33, h, 0.5);
        }
      }
    }
  }
  for (let i = 0; i < 108; i++) {
    let angle = i * 2.4,
      r = 387 + 52 * Math.sin(i * 12),
      h = 30 + Math.sin(i * 0.3) ** 4 * 78;
    box(
      group,
      city,
      r * Math.cos(angle),
      h / 2 - 24,
      r * Math.sin(angle),
      23,
      h,
      26,
    );
  }
  return batch(group);
}
export function reflection() {
  let m = texture(1024, 512, (g, w, h) => {
    gradient(g, w, h, [
      "#9ae6ff",
      "#b095ff",
      "#ff8895",
      "#101635",
      "#0f1026",
      "#302448",
    ]);
    for (let i = 0; i < 80; i++) {
      g.fillStyle = ["#ffffff", "#67dfff", "#171736", "#12122c", "#ff4977"][
        i % 5
      ];
      g.fillRect(
        Math.random() * w,
        100 + Math.random() * 110,
        2 + Math.random() * 32,
        Math.random() * 120,
      );
    }
    g.fillStyle = "#fffded";
    g.fillRect(0, 164, w, 14);
    g.fillRect(0, 241, w, 5);
  });
  m.mapping = T.EquirectangularReflectionMapping;
  return m;
}
export function vehicle(col, env, flare) {
  let group = new T.Group();
  let finish = (color, spec, shine, reflectivity) =>
    new T.MeshPhongMaterial({
      color,
      specular: spec,
      shininess: shine,
      envMap: env,
      combine: T.MixOperation,
      reflectivity,
      side: T.DoubleSide,
    });
  let body = finish(paints[col], "#fff4ef", 60, 0.26),
    carbon = finish("#090b16", "#737792", 32, 0.12),
    glass = finish("#0b1120", "#c7d4ee", 76, 0.29),
    rubber = finish("#090914", "#171722", 12, 0.02),
    alloy = finish("#676a7b", "#ffffff", 80, 0.44),
    tail = basic("#ff1238"),
    light = basic("#ffd8c6"),
    led = basic("#e1fdff");
  function shell(mat, rows) {
    let geo = new T.BufferGeometry(),
      v = [],
      indices = [];
    for (let [z, w, b, edge, top] of rows) {
      let line = [
        [-w * 0.94, b],
        [-w, edge - 0.13],
        [-w * 0.992, edge - 0.04],
        [-w * 0.92, edge],
        [-w * 0.67, top - 0.012],
        [0, top],
        [w * 0.67, top - 0.012],
        [w * 0.92, edge],
        [w * 0.992, edge - 0.04],
        [w, edge - 0.13],
        [w * 0.94, b],
      ];
      for (let [x, y] of line) v.push(x, y, z);
    }
    for (let j = 1; j < rows.length; j++)
      for (let i = 0; i < 10; i++) {
        let a = (j - 1) * 11 + i;
        indices.push(a, a + 11, a + 1, a + 1, a + 11, a + 12);
      }
    for (let j of [0, (rows.length - 1) * 11])
      for (let i = 1; i < 10; i++) indices.push(j, j + i, j + i + 1);
    geo.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    geo.setAttribute(
      "uv",
      new T.Float32BufferAttribute(new Float32Array((v.length / 3) * 2), 2),
    );
    geo.setIndex(indices);
    geo.computeVertexNormals();
    mesh(group, geo, mat);
  }
  shell(body, [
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
  ]);
  shell(glass, [
    [-1.02, 0.829, 0.704, 0.8, 0.812],
    [-0.35, 0.725, 0.736, 1.127, 1.204],
    [-0.08, 0.706, 0.735, 1.19, 1.28],
    [0.49, 0.714, 0.744, 1.18, 1.263],
    [0.72, 0.77, 0.75, 1.108, 1.208],
    [1.51, 0.886, 0.79, 0.869, 0.891],
  ]);
  shell(body, [
    [-0.27, 0.737, 1.133, 1.168, 1.259],
    [0.02, 0.735, 1.174, 1.216, 1.308],
    [0.5, 0.75, 1.168, 1.211, 1.294],
    [0.72, 0.778, 1.093, 1.157, 1.244],
  ]);
  box(group, carbon, 0, 0.172, 0.03, 1.96, 0.14, 4.52);
  box(group, carbon, 0, 0.59, 2.14, 1.928, 0.255, 0.123);
  box(group, carbon, 0, 0.255, 2.11, 1.84, 0.23, 0.26);
  box(group, tail, 0, 0.66, 2.207, 1.78, 0.045, 0.02);
  box(group, light, 0, 0.668, 2.222, 1.73, 0.012, 0.014);
  box(
    group,
    label("RUSH 237", "#e5e6ec", "#131427"),
    0,
    0.407,
    2.226,
    0.46,
    0.126,
    0.024,
  );
  for (let j = 0; j < 4; j++)
    box(
      group,
      carbon,
      0,
      0.901 + j * 0.048,
      1.491 - j * 0.105,
      1.37,
      0.036,
      0.088,
    ).rotation.x = 0.41;
  box(group, carbon, 0, 1.013, 1.94, 2.163, 0.057, 0.243).rotation.x = -0.11;
  box(group, body, 0, 1.042, 2.055, 2.14, 0.026, 0.036);
  for (let i = -4; i <= 4; i++)
    box(group, carbon, i * 0.138, 0.198, 2.234, 0.024, 0.166, 0.3);
  for (let side of [-1, 1]) {
    const part = (m, x, y, z, w, h, d) =>
      box(group, m, x * side, y, z, w, h, d);
    part(carbon, 0.525, 0.919, 1.92, 0.048, 0.224, 0.16).rotation.x = 0.23;
    part(carbon, 1.076, 1.025, 1.94, 0.04, 0.16, 0.34);
    part(body, 0.796, 1.018, 1.08, 0.125, 0.095, 0.978).rotation.x = 0.426;
    part(body, 0.763, 0.987, -0.62, 0.067, 0.082, 0.905).rotation.x = -0.534;
    part(carbon, 0.75, 0.977, 0.456, 0.058, 0.438, 0.064);
    part(carbon, 0.967, 0.473, 0.705, 0.054, 0.25, 0.28).rotation.x = 0.32;
    part(alloy, 0.949, 0.658, 0.245, 0.023, 0.032, 0.21);
    part(carbon, 0.949, 0.419, 0.43, 0.015, 0.422, 0.012).rotation.x = 0.19;
    part(carbon, 0.946, 0.188, 0, 0.134, 0.128, 2.2);
    part(body, 0.986, 0.247, 0, 0.063, 0.035, 2.15);
    part(carbon, 0.92, 0.877, -0.54, 0.25, 0.045, 0.05);
    part(body, 1.02, 0.917, -0.55, 0.21, 0.091, 0.149);
    part(glass, 1.025, 0.915, -0.47, 0.18, 0.069, 0.014);
    part(led, 0.726, 0.613, -2.092, 0.427, 0.051, 0.097).rotation.y =
      -side * 0.22;
    for (let i = 0; i < 3; i++) {
      part(
        tail,
        0.615 + i * 0.113,
        0.597,
        2.211,
        0.073,
        0.131,
        0.021,
      ).rotation.z = -0.49;
      part(
        light,
        0.615 + i * 0.113,
        0.602,
        2.224,
        0.022,
        0.112,
        0.015,
      ).rotation.z = -0.49;
    }
    for (let i = 0; i < 2; i++) {
      let l = side * (0.703 + i * 0.154);
      for (let [mat, r, z] of [
        [alloy, 0.084, 2.235],
        [rubber, 0.064, 2.26],
      ])
        mesh(
          group,
          new T.CylinderGeometry(r, r, 0.096, 24),
          mat,
          l,
          0.292,
          z,
        ).rotation.x = Math.PI / 2;
    }
    for (let z of [-1.451, 1.439]) {
      for (let [mat, r, x, w] of [
        [rubber, 0.388, 0.929, 0.313],
        [alloy, 0.298, 1.09, 0.025],
        [carbon, 0.274, 1.108, 0.019],
        [alloy, 0.18, 1.121, 0.02],
        [carbon, 0.066, 1.145, 0.037],
      ]) {
        mesh(
          group,
          new T.CylinderGeometry(r, r, w, 36),
          mat,
          x * side,
          0.386,
          z,
        ).rotation.z = Math.PI / 2;
      }
      for (let j = 0; j < 10; j++) {
        let a = j * 0.6283;
        part(
          carbon,
          1.134,
          0.386 + 0.155 * Math.cos(a),
          z + 0.155 * Math.sin(a),
          0.04,
          0.284,
          0.032,
        ).rotation.x = a + 0.23;
      }
      let arch = mesh(
        group,
        new T.TorusGeometry(0.426, 0.032, 5, 28, Math.PI),
        carbon,
        side * 1.065,
        0.36,
        z,
      );
      arch.rotation.y = Math.PI / 2;
      part(tail, 1.125, 0.388, z + 0.123, 0.023, 0.24, 0.075);
    }
  }
  batch(group);
  for (let side of [-1, 1])
    halo(group, flare, "#ff1739", side * 0.67, 0.636, 2.26, 1.55, 0.54);
  let shadow = basic("#00000d", {
    map: flare,
    transparent: true,
    opacity: 0.99,
    depthWrite: false,
  });
  mesh(group, new T.PlaneGeometry(5, 9), shadow, 0, 0.055, 0).rotation.x =
    -Math.PI / 2;
  for (let sign of [-1, 1]) {
    let mat = basic("#ff1239", {
      map: flare,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    mesh(
      group,
      new T.PlaneGeometry(1.7, 3.8),
      mat,
      sign * 0.77,
      0.075,
      2.35,
    ).rotation.x = -Math.PI / 2;
  }
  return group;
}
