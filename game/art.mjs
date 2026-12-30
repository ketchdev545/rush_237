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
// Panneau du séparateur : une flèche vers chaque voie.
export const splitter = () =>
  basic("white", {
    map: texture(256, 128, (g) => {
      g.fillStyle = "#ffcf2e";
      g.fillRect(0, 0, 256, 128);
      g.strokeStyle = "#15161f";
      g.lineWidth = 8;
      g.strokeRect(8, 8, 240, 112);
      g.lineWidth = 17;
      for (const d of [-1, 1]) {
        const x = 128 + d * 26;
        g.beginPath();
        g.moveTo(x, 64);
        g.lineTo(x + d * 66, 64);
        g.moveTo(x + d * 36, 32);
        g.lineTo(x + d * 70, 64);
        g.lineTo(x + d * 36, 96);
        g.stroke();
      }
    }),
  });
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
// lanes : quatre voies sur la route principale, deux sur les voies séparées.
export function roadMap({
  tint,
  left,
  right,
  wet,
  dust,
  sand = [168, 118, 78],
  lanes = 4,
}) {
  const four = lanes === 4,
    tyres = four
      ? [0.1, 0.19, 0.31, 0.4, 0.6, 0.69, 0.81, 0.9]
      : [0.17, 0.33, 0.67, 0.83];
  return texture(four ? 512 : 384, 1024, (g, w, h) => {
    const data = g.createImageData(w, h),
      d = data.data;
    for (let i = 0; i < w; i++) {
      const u = i / w,
        grain = Math.random() * 7,
        // Bandes de roulement polies par les pneus dans chacune des voies.
        wear =
          9 *
          tyres.reduce((a, c) => a + Math.exp(-(((u - c) / 0.018) ** 2)), 0),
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
            sand[k] * e +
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
        40 + Math.random() * (w - 130),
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
    paint(w - 18, 5, 0, h, "#f4f1e4d8");
    if (four) {
      for (const x of [126, 383]) paint(x, 4, 0, 430, "#f4f1e4c4");
      paint(251, 3.5, 0, h, "#ffd45fcc");
      paint(258, 3.5, 0, h, "#ffd45fcc");
    } else paint(w / 2 - 2, 5, 0, 430, "#f4f1e4d8");
  });
}

// Route de l’espace : verre sombre semé d’étoiles et quadrillé de lumière.
export function starRoad(lanes) {
  return texture(lanes === 4 ? 512 : 384, 1024, (g, w, h) => {
    const base = g.createLinearGradient(0, 0, w, 0);
    base.addColorStop(0, "#3a1f86");
    base.addColorStop(0.25, "#1a1450");
    base.addColorStop(0.5, "#120f38");
    base.addColorStop(0.75, "#142458");
    base.addColorStop(1, "#1d4b94");
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      const x = Math.random() * w,
        y = Math.random() * h,
        r = 30 + Math.random() * 90,
        hue = ["#7a4aff", "#2f8fff", "#d25cff"][i % 3];
      for (const dy of [-h, 0, h]) {
        const a = g.createRadialGradient(x, y + dy, 0, x, y + dy, r);
        a.addColorStop(0, hue + "30");
        a.addColorStop(1, hue + "00");
        g.fillStyle = a;
        g.fillRect(x - r, y + dy - r, r * 2, r * 2);
      }
    }
    for (let i = 0; i < 520; i++) {
      g.fillStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.8})`;
      const r = Math.random() < 0.06 ? 2.4 : 1.1;
      g.fillRect(Math.random() * w, Math.random() * h, r, r);
    }
    g.strokeStyle = "#7fd8ff2e";
    g.lineWidth = 1.5;
    for (let y = 0; y < h; y += 64) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    const line = (x, width, color, y = 0, height = h) => {
      g.fillStyle = color + "44";
      g.fillRect(x - width, y, width * 3, height);
      g.fillStyle = color;
      g.fillRect(x, y, width, height);
    };
    line(10, 6, "#d08bff");
    line(w - 16, 6, "#6fe6ff");
    if (lanes === 4) {
      for (const x of [126, 383]) line(x, 3, "#dfe6ff", 0, 430);
      line(254, 5, "#ffd45f");
    } else line(w / 2 - 2, 4, "#dfe6ff", 0, 430);
  });
}

// Voie lactée : bande de poussière d’étoiles qui fait le tour du ciel.
export function galaxyMap() {
  return texture(2048, 1024, (g, w, h) => {
    gradient(g, w, h, ["#070518", "#0d0a2c", "#160f42", "#0d0a2c", "#060414"]);
    const band = (x) =>
        h * (0.46 + 0.17 * Math.sin((x / w) * Math.PI * 2 + 0.6)),
      gauss = () =>
        (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 2;
    const cloud = (n, spread, size, colors, alpha) => {
      for (let i = 0; i < n; i++) {
        const x = Math.random() * w,
          y = band(x) + gauss() * spread * h,
          r = size * (0.35 + Math.random());
        for (const dx of [-w, 0, w]) {
          if (x + dx + r < 0 || x + dx - r > w) continue;
          const a = g.createRadialGradient(x + dx, y, 0, x + dx, y, r),
            c = colors[i % colors.length];
          a.addColorStop(0, c + alpha);
          a.addColorStop(1, c + "00");
          g.fillStyle = a;
          g.fillRect(x + dx - r, y - r, r * 2, r * 2);
        }
      }
    };
    cloud(150, 0.3, 190, ["#4a2aa8", "#2a4ab8", "#7a2a98"], "1c");
    cloud(260, 0.13, 100, ["#b06ae0", "#ff9ad0", "#8fb0ff", "#ffd9a8"], "26");
    cloud(200, 0.055, 52, ["#fff0d8", "#ffe0f0", "#e0e8ff"], "30");
    // Veines sombres de poussière.
    cloud(150, 0.04, 60, ["#0a0618", "#160a26"], "66");
    for (let i = 0; i < 9000; i++) {
      const near = Math.random() < 0.72,
        x = Math.random() * w,
        y = near ? band(x) + gauss() * h * 0.2 : Math.random() * h;
      g.fillStyle = `rgba(${230 + Math.random() * 25},${225 + Math.random() * 30},255,${0.15 + Math.random() * 0.6})`;
      g.fillRect(x, y, 1, 1);
    }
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
