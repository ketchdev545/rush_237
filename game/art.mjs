// Textures dessinées sur canvas et petits utilitaires Three.js.
import * as T from "three";

export function texture(w, h, paint) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"), w, h);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
export function gradient(g, w, h, stops, top = 0) {
  const fill = g.createLinearGradient(0, top, 0, h);
  stops.forEach((s, i) => {
    const [at, color] = Array.isArray(s) ? s : [i / (stops.length - 1), s];
    fill.addColorStop(at, color);
  });
  g.fillStyle = fill;
  g.fillRect(0, top, w, h - top);
}
export const basic = (color, opts) =>
  new T.MeshBasicMaterial({ color, ...opts });
export function mesh(group, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}
export const box = (g, m, x, y, z, w, h, d) =>
  mesh(g, new T.BoxGeometry(w, h, d), m, x, y, z);

export function label(text, bg, fg, ratio = 512 / 96) {
  const w = 512,
    h = Math.round(w / ratio);
  return basic("white", {
    map: texture(w, h, (g) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = fg;
      g.font = `italic 900 ${Math.round(h * 0.68)}px "Barlow Condensed", sans-serif`;
      g.fillText(text, w / 2, h * 0.54, w * 0.93);
    }),
  });
}
// Panneau de virage : chevrons orientés à gauche (−1) ou à droite (1).
export const chevrons = (dir) =>
  basic("white", {
    map: texture(256, 64, (g) => {
      g.fillStyle = "#15161f";
      g.fillRect(0, 0, 256, 64);
      g.strokeStyle = "#ffe25a";
      g.lineWidth = 15;
      for (let i = 0; i < 4; i++) {
        const x = 38 + i * 60 - dir * 9;
        g.beginPath();
        g.moveTo(x, 8);
        g.lineTo(x + dir * 20, 32);
        g.lineTo(x, 56);
        g.stroke();
      }
    }),
  });
export const glowMap = () =>
  texture(128, 128, (g) => {
    const a = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [p, c] of [
      [0, "#fff"],
      [0.12, "#ffffffaa"],
      [0.4, "#ffffff32"],
      [1, "#ffffff00"],
    ])
      a.addColorStop(p, c);
    g.fillStyle = a;
    g.fillRect(0, 0, 128, 128);
  });
export function halo(g, map, col, x, y, z, w, h, opacity = 0.78) {
  const s = new T.Sprite(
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

// Revêtement : grain, fissures, traces de pneus, reflets propres à la ville.
export function roadMap({ tint, left, right, wet, dust }) {
  return texture(512, 1024, (g, w, h) => {
    const data = g.createImageData(w, h),
      d = data.data;
    for (let i = 0; i < w; i++) {
      const u = i / w,
        grain = Math.random() * 7,
        // Bandes de roulement polies par les pneus dans chacune des voies.
        wear =
          9 *
          [0.1, 0.19, 0.31, 0.4, 0.6, 0.69, 0.81, 0.9].reduce(
            (a, c) => a + Math.exp(-(((u - c) / 0.018) ** 2)),
            0,
          ),
        el = Math.exp(-u * 8.5) * wet,
        er = Math.exp(-(1 - u) * 8.5) * wet,
        edge = (Math.exp(-u * 26) + Math.exp(-(1 - u) * 26)) * dust;
      for (let j = 0; j < h; j++) {
        const p = (j * w + i) * 4,
          noise = Math.random(),
          wave =
            4 * Math.sin(i * 0.05 + j * 0.0368) +
            3 * Math.sin(j * 0.0245 - i * 0.02),
          n = noise * noise * noise * 34 + grain - wear + wave,
          gl = el * (55 + noise * 70) * (1 + 0.4 * Math.sin(j * 0.049)),
          gr = er * (55 + noise * 70) * (1 + 0.4 * Math.sin(j * 0.049 + 2)),
          e = edge * (0.55 + noise * 0.45);
        for (let k = 0; k < 3; k++)
          d[p + k] =
            (tint[k] + n) * (1 - e) +
            [168, 118, 78][k] * e +
            gl * left[k] +
            gr * right[k];
        d[p + 3] = 255;
      }
    }
    g.putImageData(data, 0, 0);
    // Réparations et fissures.
    for (let i = 0; i < 5; i++) {
      g.fillStyle = "#0000002e";
      g.fillRect(
        40 + Math.random() * 380,
        Math.random() * h,
        30 + Math.random() * 60,
        40 + Math.random() * 90,
      );
    }
    g.strokeStyle = "#00000070";
    for (let i = 0; i < 16; i++) {
      g.lineWidth = 0.6 + Math.random();
      g.beginPath();
      let x = Math.random() * w,
        y = Math.random() * h;
      g.moveTo(x, y);
      for (let j = 0; j < 7; j++)
        g.lineTo((x += Math.random() * 26 - 13), (y += Math.random() * 26 - 6));
      g.stroke();
    }
    // Marquage au sol légèrement usé.
    const paint = (x, width, y, height, color) => {
      g.fillStyle = color;
      g.fillRect(x, y, width, height);
      g.fillStyle = "#10101a55";
      for (let i = 0; i < height / 5; i++)
        g.fillRect(
          x + Math.random() * width,
          y + Math.random() * height,
          1.5,
          3,
        );
    };
    paint(13, 5, 0, h, "#f4f1e4d8");
    paint(494, 5, 0, h, "#f4f1e4d8");
    for (const x of [126, 383]) paint(x, 4, 0, 430, "#f4f1e4c4");
    paint(251, 3.5, 0, h, "#ffd45fcc");
    paint(258, 3.5, 0, h, "#ffd45fcc");
  });
}

// Voûte céleste enroulée autour de la piste. sun : position horizontale (0 à 1).
export function skyMap({ stops, stars, clouds, sun }) {
  return texture(2048, 512, (g, w, h) => {
    gradient(g, w, h, stops);
    for (let i = 0; i < stars; i++) {
      const y = Math.random() ** 1.4 * h * 0.72;
      g.fillStyle = `rgba(255,250,235,${0.25 + Math.random() * 0.6})`;
      g.fillRect(Math.random() * w, y, 1 + Math.random() * 0.9, 1.1);
    }
    for (const shift of [-w, 0, w]) {
      const x = sun.x * w + shift,
        y = sun.y * h,
        glow = g.createRadialGradient(x, y, 0, x, y, sun.glow);
      glow.addColorStop(0, sun.color);
      glow.addColorStop(0.1, sun.color + "cc");
      glow.addColorStop(0.35, sun.color + "44");
      glow.addColorStop(1, sun.color + "00");
      g.fillStyle = glow;
      g.fillRect(x - sun.glow, y - sun.glow, sun.glow * 2, sun.glow * 2);
      g.fillStyle = "#fffdf0";
      g.beginPath();
      g.arc(x, y, sun.r, 0, 7);
      g.fill();
    }
    for (const { n, color, y, spread, size } of clouds)
      for (let i = 0; i < n; i++) {
        const cx = Math.random() * w,
          cy = (y + (Math.random() - 0.5) * spread) * h,
          rx = size * (0.4 + Math.random());
        for (const wrap of [-w, 0, w]) {
          if (cx + wrap + rx < 0 || cx + wrap - rx > w) continue;
          g.fillStyle = color;
          g.beginPath();
          g.ellipse(cx + wrap, cy, rx, 3 + rx * 0.09 * Math.random(), 0, 0, 7);
          g.fill();
        }
      }
  });
}

// Environnement reflété par la carrosserie.
export function reflection({ sky, ground, flash, lights }) {
  const m = texture(512, 256, (g, w, h) => {
    gradient(g, w, h / 2, sky);
    gradient(g, w, h, ground, h / 2);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = lights[i % lights.length];
      g.fillRect(
        Math.random() * w,
        h * 0.36 + Math.random() * h * 0.14,
        1 + Math.random() * 15,
        Math.random() * h * 0.12,
      );
    }
    g.fillStyle = flash;
    g.fillRect(0, h * 0.3, w, 7);
  });
  m.mapping = T.EquirectangularReflectionMapping;
  return m;
}
