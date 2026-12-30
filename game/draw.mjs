// Rendu 3D de la course : caméra, voitures, objets, effets et qualité adaptative.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  at,
  clamp,
  half,
  hues,
  node,
  paints,
  position,
  seek,
  HALF_L,
} from "./race.mjs";
import { world } from "./scenery.mjs";
import { Car } from "./car.mjs";
import { Effects } from "./effects.mjs";
import { powerIcons } from "./icons.mjs";
import { basic, box, glowMap, halo, mesh, texture } from "./art.mjs";

// Emplacement de la voiture présentée au menu, en mètres après le départ.
const STAND = 92;
// Obstacles habillés selon le circuit.
const skins = {
  3: {
    rock: "urchin",
    tyre: "jelly",
    barrier: "crates",
    cone: "buoy",
    oil: "ink",
    hole: "crater",
  },
  4: {
    rock: "asteroid",
    tyre: "drone",
    barrier: "wreckage",
    cone: "beacon",
    oil: "plasma",
    hole: "rift",
  },
};

// Modèles des objets posés sur la piste.
function props(flare) {
  const list = {};
  powerIcons.forEach((path, i) => {
    const g = new T.Group(),
      icon = texture(128, 128, (c) => {
        c.fillStyle = "#0b1026ee";
        c.beginPath();
        c.arc(64, 64, 56, 0, 7);
        c.fill();
        c.strokeStyle = c.fillStyle = hues[i];
        c.lineWidth = 7;
        c.stroke();
        c.translate(28, 28);
        c.scale(3, 3);
        c.fill(new Path2D(path));
      });
    const s = new T.Sprite(
      new T.SpriteMaterial({ map: icon, transparent: true }),
    );
    s.position.y = 1.42;
    s.scale.set(1.6, 1.6, 1);
    g.add(s);
    halo(g, flare, hues[i], 0, 1.42, 0, 3.8, 3.8, 0.5);
    mesh(
      g,
      new T.TorusGeometry(0.86, 0.05, 6, 24),
      basic(hues[i]),
      0,
      0.09,
    ).rotation.x = Math.PI / 2;
    list["power" + i] = g;
  });
  const lit = (color, more) => new T.MeshLambertMaterial({ color, ...more }),
    dark = lit("#24242e"),
    white = lit("#f4f1e6"),
    red = lit("#e2362a"),
    orange = lit("#ff6a1f");

  const tyre = (list.tyre = new T.Group());
  for (let i = 0; i < 2; i++) {
    const m = mesh(
      tyre,
      new T.TorusGeometry(0.6, 0.27, 9, 22),
      dark,
      0,
      0.27 + i * 0.5,
      0,
    );
    m.rotation.x = Math.PI / 2;
    const band = mesh(
      tyre,
      new T.TorusGeometry(0.865, 0.035, 5, 22),
      i ? white : red,
      0,
      0.27 + i * 0.5,
      0,
    );
    band.rotation.x = Math.PI / 2;
  }

  const oil = (list.oil = new T.Group());
  for (const [x, z, r] of [
    [0, 0, 1.35],
    [0.8, 0.5, 0.62],
    [-0.8, -0.6, 0.5],
  ])
    mesh(
      oil,
      new T.CylinderGeometry(r, r, 0.012, 24),
      new T.MeshStandardMaterial({
        color: "#0c0a16",
        metalness: 0.9,
        roughness: 0.12,
      }),
      x,
      0.03,
      z,
    ).scale.z = 1.25;

  const hole = (list.hole = new T.Group());
  for (const x of [-0.85, 0.85]) {
    mesh(
      hole,
      new T.CylinderGeometry(0.62, 0.62, 0.012, 11),
      lit("#6b5442"),
      x,
      0.026,
      x * 0.5,
    ).scale.z = 1.4;
    mesh(
      hole,
      new T.CylinderGeometry(0.47, 0.47, 0.012, 10),
      basic("#17110e"),
      x,
      0.034,
      x * 0.5,
    ).scale.z = 1.4;
  }

  const rock = (list.rock = new T.Group()),
    stone = lit("#8d7f78", { flatShading: true });
  for (const [x, y, z, r] of [
    [0, 0.5, 0, 1],
    [0.75, 0.25, 0.4, 0.55],
    [-0.7, 0.22, -0.3, 0.5],
  ])
    mesh(rock, new T.DodecahedronGeometry(r, 0), stone, x, y, z).rotation.set(
      x * 3,
      y * 5,
      z * 4,
    );

  const barrier = (list.barrier = new T.Group());
  for (const y of [0.55, 1.05])
    for (let i = 0; i < 6; i++)
      box(barrier, i % 2 ? white : red, -1 + i * 0.4, y, 0, 0.4, 0.32, 0.09);
  for (const x of [-0.95, 0.95]) {
    box(barrier, dark, x, 0.62, 0, 0.09, 1.24, 0.12);
    box(barrier, dark, x, 0.05, 0, 0.12, 0.09, 0.85);
    halo(barrier, flare, "#ff9a2e", x, 1.36, 0.02, 0.9, 0.9, 0.9);
    mesh(
      barrier,
      new T.IcosahedronGeometry(0.1, 1),
      basic("#ffb84a"),
      x,
      1.33,
      0,
    );
  }

  const cone = (list.cone = new T.Group());
  box(cone, orange, 0, 0.03, 0, 0.56, 0.06, 0.56);
  mesh(cone, new T.CylinderGeometry(0.05, 0.22, 0.74, 12), orange, 0, 0.42, 0);
  mesh(cone, new T.CylinderGeometry(0.112, 0.155, 0.17, 12), white, 0, 0.47, 0);

  // Accélérateur au sol : chevrons lumineux.
  const boost = (list.boost = new T.Group()),
    arrows = texture(128, 256, (c) => {
      const f = c.createLinearGradient(0, 256, 0, 0);
      f.addColorStop(0, "#c2ff3022");
      f.addColorStop(1, "#c2ff30cc");
      c.fillStyle = f;
      c.fillRect(0, 0, 128, 256);
      c.strokeStyle = "#f6ffd8";
      c.lineWidth = 20;
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(18, 92 + i * 74);
        c.lineTo(64, 42 + i * 74);
        c.lineTo(110, 92 + i * 74);
        c.stroke();
      }
    });
  mesh(
    boost,
    new T.PlaneGeometry(3.3, 6),
    basic("#ffffff", { map: arrows, transparent: true, depthWrite: false }),
    0,
    0.05,
  ).rotation.x = -Math.PI / 2;
  for (const x of [-1.75, 1.75])
    box(boost, basic("#c2ff30"), x, 0.09, 0, 0.12, 0.12, 6);
  halo(boost, flare, "#c2ff30", 0, 0.5, 0, 6, 2.4, 0.45);

  // ---------- Fond marin ----------
  const urchin = (list.urchin = new T.Group()),
    spiky = lit("#3a2458"),
    quill = new T.ConeGeometry(0.07, 0.95, 5);
  mesh(urchin, new T.IcosahedronGeometry(0.72, 2), spiky, 0, 0.62);
  const quills = [];
  for (let i = 0; i < 46; i++) {
    const y = 1 - (i / 45) * 1.7,
      r = Math.sqrt(Math.max(0, 1 - y * y)),
      a = i * 2.4,
      way = new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r),
      q = quill.clone();
    q.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), way),
    );
    q.translate(way.x * 1.02, 0.62 + way.y * 1.02, way.z * 1.02);
    quills.push(q);
  }
  mesh(urchin, mergeGeometries(quills), lit("#7a4ab0"));

  const jelly = (list.jelly = new T.Group()),
    ghost = basic("#ff8ae0", {
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    });
  mesh(jelly, new T.SphereGeometry(0.92, 16, 9, 0, 7, 0, 1.65), ghost, 0, 1.15);
  mesh(jelly, new T.SphereGeometry(0.5, 12, 7, 0, 7, 0, 1.65), ghost, 0, 1.15);
  for (let i = 0; i < 8; i++)
    box(
      jelly,
      ghost,
      Math.cos(i * 0.785) * 0.55,
      0.6,
      Math.sin(i * 0.785) * 0.55,
      0.05,
      1.1,
      0.05,
    );
  halo(jelly, flare, "#ff8ae0", 0, 1.2, 0, 3.6, 3.6, 0.7);

  const crates = (list.crates = new T.Group()),
    wood = lit("#a8794a"),
    brace = lit("#6b4a2c");
  for (const [x, y, s, a] of [
    [-0.62, 0.42, 0.84, 0.1],
    [0.56, 0.46, 0.92, -0.2],
    [-0.05, 1.26, 0.76, 0.3],
  ]) {
    const g = new T.Group();
    g.position.set(x, y, 0);
    g.rotation.y = a;
    box(g, wood, 0, 0, 0, s, s, s);
    for (const e of [-1, 1]) {
      box(g, brace, 0, e * s * 0.42, 0, s * 1.06, 0.1, s * 1.06);
      box(g, brace, e * s * 0.45, 0, 0, 0.1, s, s * 1.05);
    }
    crates.add(g);
  }

  const buoy = (list.buoy = new T.Group());
  mesh(buoy, new T.SphereGeometry(0.3, 12, 8), orange, 0, 0.55);
  mesh(buoy, new T.TorusGeometry(0.3, 0.05, 6, 16), white, 0, 0.55).rotation.x =
    Math.PI / 2;
  box(buoy, dark, 0, 0.14, 0, 0.05, 0.3, 0.05);
  mesh(buoy, new T.SphereGeometry(0.09, 8, 6), basic("#ffe25a"), 0, 0.92);

  const slick = (name, colors, glow) => {
    const g = (list[name] = new T.Group());
    [
      [0, 0, 1.35],
      [0.8, 0.5, 0.7],
      [-0.8, -0.6, 0.6],
    ].forEach(([x, z, r], i) => {
      const m = mesh(
        g,
        new T.CylinderGeometry(r, r, 0.012, 24),
        basic(colors[i], { transparent: true, opacity: 0.85 }),
        x,
        0.03 + i * 0.004,
        z,
      );
      m.scale.z = 1.25;
    });
    if (glow) halo(g, flare, glow, 0, 0.4, 0, 4.6, 2, 0.6);
  };
  slick("ink", ["#120a26", "#1e1040", "#0a0618"]);
  slick("plasma", ["#6a2aff", "#c04aff", "#2f6aff"], "#a56aff");
  const pit = (name, rimColor, core, glow) => {
    const g = (list[name] = new T.Group());
    for (const x of [-0.85, 0.85]) {
      mesh(
        g,
        new T.TorusGeometry(0.5, 0.13, 6, 16),
        lit(rimColor),
        x,
        0.03,
        x * 0.5,
      ).rotation.x = Math.PI / 2;
      mesh(
        g,
        new T.CylinderGeometry(0.47, 0.47, 0.012, 14),
        basic(core),
        x,
        0.036,
        x * 0.5,
      );
      if (glow) halo(g, flare, glow, x, 0.2, x * 0.5, 1.9, 1, 0.8);
    }
  };
  pit("crater", "#a8986e", "#2a4a50");
  pit("rift", "#5a4ad0", "#0a0420", "#7a5aff");

  // ---------- Espace ----------
  const asteroid = (list.asteroid = new T.Group()),
    crusty = lit("#8a7f98", { flatShading: true });
  for (const [x, y, z, r] of [
    [0, 0.8, 0, 1.05],
    [0.7, 0.4, 0.35, 0.55],
    [-0.6, 1.2, -0.2, 0.5],
  ])
    mesh(
      asteroid,
      new T.DodecahedronGeometry(r, 0),
      crusty,
      x,
      y,
      z,
    ).rotation.set(x * 3, y * 5, z * 4);
  halo(asteroid, flare, "#ff8a4a", 0, 0.2, 0, 3.6, 1.6, 0.6);

  const drone = (list.drone = new T.Group());
  mesh(drone, new T.SphereGeometry(0.5, 14, 10), white, 0, 1);
  mesh(drone, new T.TorusGeometry(0.85, 0.09, 6, 24), dark, 0, 1).rotation.x =
    Math.PI / 2;
  mesh(drone, new T.SphereGeometry(0.2, 10, 8), basic("#ff3b5c"), 0, 1.05, 0.4);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.78;
    box(
      drone,
      dark,
      Math.cos(a) * 0.62,
      1,
      Math.sin(a) * 0.62,
      0.14,
      0.14,
      0.14,
    );
    halo(
      drone,
      flare,
      "#5fe6ff",
      Math.cos(a) * 0.85,
      0.72,
      Math.sin(a) * 0.85,
      0.8,
      0.8,
      0.9,
    );
  }

  const wreckage = (list.wreckage = new T.Group()),
    panel = lit("#2f5ac0"),
    steel = lit("#c3c9d8");
  for (const [x, y, a] of [
    [-0.62, 0.72, 0.35],
    [0.6, 0.85, -0.25],
  ]) {
    const m = box(wreckage, panel, x, y, 0, 1.15, 1.2, 0.07);
    m.rotation.z = a;
    for (const e of [-0.28, 0, 0.28]) {
      const l = box(
        wreckage,
        steel,
        x + e * Math.cos(a),
        y + e * Math.sin(a),
        0.045,
        0.03,
        1.2,
        0.03,
      );
      l.rotation.z = a;
    }
  }
  box(wreckage, steel, 0, 0.75, -0.1, 0.5, 0.6, 0.5).rotation.set(
    0.3,
    0.4,
    0.2,
  );
  halo(wreckage, flare, "#ffb04a", 0, 1.2, 0.1, 2, 2, 0.7);

  const beacon = (list.beacon = new T.Group());
  mesh(beacon, new T.OctahedronGeometry(0.3), basic("#ff5fd0"), 0, 0.6);
  box(beacon, dark, 0, 0.1, 0, 0.36, 0.12, 0.36);
  halo(beacon, flare, "#ff5fd0", 0, 0.6, 0, 1.7, 1.7, 0.9);

  const shot = (list.shot = new T.Group());
  mesh(
    shot,
    new T.CylinderGeometry(0.13, 0.16, 1.15, 10),
    white,
    0,
    0.7,
    0,
  ).rotation.x = -Math.PI / 2;
  mesh(shot, new T.ConeGeometry(0.13, 0.4, 10), red, 0, 0.7, -0.77).rotation.x =
    -Math.PI / 2;
  halo(shot, flare, "#ff7a2e", 0, 0.7, 0.85, 2.6, 2.6, 1);

  const mine = (list.mine = new T.Group());
  mesh(mine, new T.CylinderGeometry(0.52, 0.66, 0.26, 14), dark, 0, 0.14, 0);
  mesh(mine, new T.IcosahedronGeometry(0.17, 1), basic("#ff2a5f"), 0, 0.33, 0);
  halo(mine, flare, "#ff2a6f", 0, 0.42, 0, 2.6, 2.6, 0.9);
  return list;
}

// Qualité : la résolution baisse si l’appareil peine et remonte dès que possible.
class Quality {
  scale = 1;
  sum = 0;
  count = 0;
  hold = 0;
  before = 0;
  sample(dt) {
    if (dt <= 0 || dt > 0.25) return false;
    this.sum += dt;
    this.count++;
    this.hold -= dt;
    if (this.sum < 1.2) return false;
    const mean = this.sum / this.count;
    this.sum = this.count = 0;
    if (this.before) {
      // La baisse n’a rien apporté : l’écran est bridé, on rend la netteté.
      const useless = mean > this.before * 0.93;
      this.before = 0;
      if (useless) {
        this.scale = Math.min(1, this.scale / 0.82);
        this.hold = 25;
        return true;
      }
    }
    if (mean > 0.0225 && this.scale > 0.55 && this.hold <= 0) {
      this.before = mean;
      this.scale = Math.max(0.55, this.scale * 0.82);
      return true;
    }
    if (mean < 0.0178 && this.scale < 1 && this.hold <= -8) {
      this.scale = Math.min(1, this.scale / 0.9);
      this.hold = 0;
      return true;
    }
    return false;
  }
}

function build(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.debug.checkShaderErrors = false; // accélère le premier affichage
  // Conserve la saturation des peintures tout en adoucissant les reflets.
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(60, 1, 0.1, 900),
    pmrem = new T.PMREMGenerator(renderer),
    flare = glowMap(),
    models = props(flare),
    fx = new Effects(scene, flare),
    quality = new Quality(),
    cars = [],
    auras = [],
    names = new Map(),
    pool = [],
    flying = [];
  const sun = new T.DirectionalLight("#fff", 2),
    hemi = new T.HemisphereLight("#fff", "#444", 1.4),
    rim = new T.DirectionalLight("#fff", 1);
  scene.add(sun, hemi, rim, sun.target, rim.target);
  let sized = null,
    city = null,
    track = -1,
    seed = null,
    seen = 0,
    shake = 0,
    kick = 0,
    sway = 0,
    drop = 0,
    frame = 0;

  function load(t) {
    if (city) {
      scene.remove(city.group);
      city.dispose();
      scene.environment?.dispose();
    }
    track = t;
    city = world(t, flare);
    scene.add(city.group);
    const { mood } = city;
    scene.fog = new T.FogExp2(...mood.fog);
    scene.background = new T.Color(mood.fog[0]);
    scene.environment = pmrem.fromEquirectangular(city.env).texture;
    city.env.dispose();
    sun.color.set(mood.light.color);
    sun.intensity = mood.light.power;
    hemi.color.set(mood.sky[0]);
    hemi.groundColor.set(mood.sky[1]);
    hemi.intensity = mood.sky[2];
    rim.color.set(mood.rim[0]);
    rim.intensity = mood.rim[1];
  }

  // Voiture d’un pilote ; elle est refaite s’il change de modèle.
  function vehicle({ color, kind = 0 }) {
    if (cars[color]?.kind !== kind) {
      cars[color]?.dispose();
      cars[color] = new Car(color, kind, flare);
      scene.add(cars[color].group);
    }
    return cars[color];
  }
  // Apparence d’un obstacle selon le lieu : méduse, oursin, astéroïde…
  const skin = (type) => skins[track]?.[type] ?? type;

  function place(o, t, z, x, road, dy = 0) {
    const p = at(t, z, x, road);
    o.position.set(p.x, p.y + dy, p.z);
    o.rotation.order = "YXZ";
    o.rotation.y = -p.yaw;
    o.rotation.x = Math.atan(node(t, z, road).slope);
    return p;
  }

  // Convertit un point lié à une voiture (lx à droite, lz devant) en 3D.
  function spot(t, c, lx, ly, lz) {
    const s = Math.sin(c.yaw),
      o = Math.cos(c.yaw),
      p = at(t, c.z + lz * o - lx * s, c.x + lx * o + lz * s, c.road);
    return { x: p.x, y: p.y + ly, z: p.z, floor: p.y, yaw: p.yaw + c.yaw };
  }
  const motion = (t, c, part = 1) => {
    const yaw = at(t, c.z, c.x, c.road).yaw + c.yaw;
    return { x: Math.sin(yaw) * c.v * part, z: -Math.cos(yaw) * c.v * part };
  };

  // Traduit un évènement de course en effets visibles.
  function react(e, s, me) {
    const c = s.cars.find((x) => x.id === e.c);
    if (!c) return;
    const t = s.track,
      mine = c.id === me?.id,
      car = cars[c.color],
      far = me ? Math.abs(c.z - me.z) : 0;
    if (far > 130) return;
    const p = spot(t, c, e.x, 0.5, e.z),
      vel = motion(t, c, 0.75);
    if (["hit", "rail", "crash", "boom", "wreck"].includes(e.kind)) {
      car?.jolt(e.p, e.x, e.z);
      if (mine) shake = Math.min(1.25, shake + e.p * 0.055);
    }
    if (e.kind === "hit" || e.kind === "rail") {
      fx.sparks(p, vel, 6 + e.p * 2.2, 2.5 + e.p * 0.25);
      if (e.p > 4) {
        car?.dent(e.x, e.z, e.p);
        fx.shatter(
          p,
          vel,
          [paints[c.color], "#11131d", "#cfe6ff"],
          e.p * 1.3,
          0.13,
          2 + e.p * 0.22,
        );
        fx.puff(p, vel, { size: 1.6, tint: "#c9c2c2", alpha: 0.3, life: 0.6 });
      }
    }
    if (e.kind === "crash") {
      if (e.w !== "cone" && e.w !== "hole" && e.w !== "oil")
        car?.dent(e.x, e.z, e.p * 1.2);
      if (e.w === "barrier") {
        fx.shatter(
          p,
          vel,
          t === 3
            ? ["#a8794a", "#6b4a2c", "#8a6238"]
            : t === 4
              ? ["#2f5ac0", "#c3c9d8", "#24242e"]
              : ["#e2362a", "#f4f1e6", "#24242e"],
          20,
          0.42,
          6,
        );
        fx.sparks(p, vel, 14, 5, "#ffb04a");
      }
      if (e.w === "rock") {
        fx.shatter(
          p,
          vel,
          ["#8d7f78", "#6b5f5a", paints[c.color]],
          22,
          0.26,
          6,
        );
        fx.sparks(p, vel, 22, 6);
        for (let i = 0; i < 5; i++)
          fx.puff(p, vel, { size: 2, tint: "#a08c80", alpha: 0.42, life: 1.1 });
      }
      if (e.w === "hole")
        for (let i = 0; i < 6; i++)
          fx.puff(
            spot(t, c, i % 2 ? 0.9 : -0.9, 0.1, -1.4),
            motion(t, c, 0.4),
            {
              size: 1.2,
              tint: "#a56a42",
              alpha: 0.42,
              life: 0.8,
            },
          );
      if (e.w === "tyre" || e.w === "cone") launch(e, s, c);
    }
    if (e.kind === "boom") {
      fx.blast(
        spot(t, c, e.x, 0.6, e.z),
        motion(t, c, 0.5),
        e.w === 2 ? 0.5 : 1,
      );
      if (e.p > 10) car?.dent(e.x || 0.4, e.z || HALF_L, 12);
    }
    if (e.kind === "wreck") {
      fx.blast(spot(t, c, 0, 0.7, 0.4), motion(t, c, 0.3), 1.3);
      fx.shatter(
        spot(t, c, 0, 0.7, 0),
        motion(t, c, 0.6),
        [paints[c.color], "#11131d", "#cfe6ff"],
        30,
        0.3,
        8,
      );
    }
    if (e.kind === "boost")
      for (let i = 0; i < 12; i++)
        fx.flame(
          spot(t, c, (Math.random() - 0.5) * 2.4, 0.2, -1 - Math.random() * 2),
          motion(t, c, 0.8),
          { size: 0.9, tint: "#c2ff30", life: 0.35 },
        );
    if (e.kind === "pick" && mine)
      for (let i = 0; i < 10; i++)
        fx.flame(
          spot(t, c, Math.cos(i) * 1.1, 0.4 + Math.random(), 1 + Math.sin(i)),
          motion(t, c, 0.92),
          { size: 0.7, tint: hues[e.w], life: 0.4 },
        );
    if (e.kind === "fire" && e.w === 2)
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * 6.28,
          v = motion(t, c, 1);
        fx.puff(
          spot(t, c, Math.cos(a), 0.3, Math.sin(a)),
          { x: v.x + Math.cos(a) * 15, z: v.z + Math.sin(a) * 15 },
          { size: 1, tint: "#cbb0ff", alpha: 0.3, life: 0.6 },
        );
      }
  }

  // Pneus et cônes projetés par un choc.
  function launch(e, s, c) {
    const item = s.items.find((o) => o.id === e.i);
    if (!item || flying.length > 14) return;
    const o = models[skin(item.type)].clone(),
      p = at(s.track, item.z, position(item, s.t), item.road),
      v = motion(s.track, c, 1.05);
    o.position.set(p.x, p.y, p.z);
    scene.add(o);
    const push = e.x * 7,
      yaw = p.yaw;
    flying.push({
      o,
      x: v.x + Math.cos(yaw) * push,
      y: 5 + Math.random() * 3 + c.v * 0.04,
      z: v.z + Math.sin(yaw) * push,
      rx: -6 - Math.random() * 8,
      rz: e.x * 8 + Math.random() * 4,
      floor: p.y,
      age: 0,
    });
  }

  function trail(s, c, car, me, dt) {
    const t = s.track,
      near = me ? Math.abs(c.z - me.z) : 0;
    if (near > 75 || s.t < 0) return;
    const chance = (rate) => Math.random() < rate * dt * fx.rate,
      sliding =
        c.drift ||
        c.slide > 0 ||
        (c.brake && c.v > 24) ||
        Math.abs(c.spin) > 1.1,
      launchSmoke = c.stall && c.v < 20;
    if (t === 3 && c.v > 6 && chance(8 + c.v * 0.35))
      fx.puff(
        spot(
          t,
          c,
          (Math.random() - 0.5) * 1.6,
          0.3 + Math.random() * 0.4,
          -2.2,
        ),
        motion(t, c, 0.25),
        {
          size: 0.32,
          tint: "#d8fbff",
          alpha: 0.5,
          life: 1.3,
          grow: 0.8,
          rise: 2,
        },
      );
    if (t === 4 && c.v > 6 && chance(26))
      fx.flame(
        spot(t, c, (Math.random() < 0.5 ? -1 : 1) * 0.94, 0.12, -1.5),
        motion(t, c, 0.7),
        { size: 0.6, tint: "#6fd8ff", life: 0.22 },
      );
    if (sliding || launchSmoke)
      for (const x of [-0.94, 0.94]) {
        const p = spot(t, c, x, 0.035, -1.44);
        if (sliding && c.v > 8 && t < 3) fx.skid(c.id + x, p, p.yaw);
        if (chance(34))
          fx.puff({ ...p, y: p.y + 0.25 }, motion(t, c, 0.35), {
            size: 0.95,
            tint: t === 2 ? "#cfa988" : "#cbc6d2",
            alpha: 0.24,
            life: 0.95,
          });
      }
    if (c.scrape && c.v > 9 && chance(75)) {
      const side = Math.sign(c.x);
      fx.sparks(
        spot(t, c, side * 1.02, 0.5, (Math.random() - 0.5) * 4),
        motion(t, c, 0.6),
        2,
        2.6,
      );
    }
    // Une voiture abîmée fume, puis brûle.
    if (c.hp < 45 && chance(c.hp < 22 ? 26 : 12))
      fx.puff(spot(t, c, 0, 0.95, 1.5), motion(t, c, 0.72), {
        size: 1.1,
        tint: c.hp < 22 ? "#1d1a22" : "#77717d",
        alpha: c.hp < 22 ? 0.55 : 0.32,
        life: 1.15,
        rise: 1.7,
      });
    if (c.hp < 22 && chance(34))
      fx.flame(
        spot(t, c, (Math.random() - 0.5) * 0.7, 0.9, 1.4),
        motion(t, c, 0.9),
        {
          size: 1,
          tint: "#ff8a2e",
          life: 0.22,
        },
      );
    if (c.nitro)
      for (const x of [-car.exhaust[0], car.exhaust[0]])
        fx.flame(spot(t, c, x, car.exhaust[1], -2.45), motion(t, c, 0.94), {
          size: 1.05,
          tint: c.turbo ? "#ffb347" : "#4fd0ff",
          life: 0.11,
        });
    if (
      (t === 0 || t === 2) &&
      Math.abs(c.x) > half(t, c.z, c.road) - 2.3 &&
      c.v > 25 &&
      chance(18)
    ) {
      const x = Math.sign(c.x) * 0.95;
      fx.puff(spot(t, c, x, 0.2, -1.6), motion(t, c, 0.3), {
        size: 1.1,
        tint: t ? "#b5744a" : "#d2ab80",
        alpha: 0.26,
        life: 0.9,
      });
    }
  }

  function tag(c, model, gap) {
    let n = names.get(c.id);
    if (!n) {
      const map = texture(256, 56, (g) => {
        g.fillStyle = "#050a16b8";
        g.beginPath();
        g.roundRect(0, 0, 256, 56, 14);
        g.fill();
        g.fillStyle = paints[c.color];
        g.fillRect(14, 14, 8, 28);
        g.fillStyle = "white";
        g.font = "600 32px Barlow, sans-serif";
        g.textAlign = "center";
        g.fillText(c.name, 138, 39, 200);
      });
      n = new T.Sprite(
        new T.SpriteMaterial({ map, transparent: true, depthWrite: false }),
      );
      names.set(c.id, n);
      scene.add(n);
    }
    n.visible = true;
    n.position.copy(model.position);
    n.position.y += 2.1;
    const size = 1.7 + gap * 0.05;
    n.scale.set(size, size * 0.22, 1);
  }

  function aura(i) {
    if (auras[i]) return auras[i];
    const g = new T.Group(),
      shell = mesh(
        g,
        new T.SphereGeometry(1.75, 22, 14),
        basic("#2ff4ff", {
          transparent: true,
          opacity: 0.17,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
        0,
        0.7,
      );
    shell.scale.set(1, 0.75, 1.6);
    const grid = mesh(
      shell,
      new T.IcosahedronGeometry(1.77, 2),
      basic("#8ffaff", {
        wireframe: true,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    );
    grid.name = "maille";
    const ring = mesh(
      g,
      new T.TorusGeometry(1, 0.022, 6, 48),
      basic("#c79aff"),
      0,
      0.5,
    );
    ring.rotation.x = Math.PI / 2;
    scene.add(g);
    return (auras[i] = { g, shell, ring });
  }

  function view(s, me, t, dt, now, w, h, garage) {
    const aspect = w / h;
    camera.aspect = aspect;
    camera.clearViewOffset();
    shake = Math.max(0, shake - dt * (1.5 + shake * 2.4));
    if (me) {
      const wide = clamp((aspect - 1.5) * 4, -4, 5),
        blur = Math.exp(-dt * 7);
      kick = kick * blur + (me.nitro ? 1 : 0) * (1 - blur);
      sway =
        sway * blur + (Math.sin(me.yaw) * 2.3 + me.dx * 0.035) * (1 - blur);
      drop = drop * blur + (me.brake ? 1 : 0) * (1 - blur);
      camera.fov = 63 - wide + me.v * 0.12 + kick * 7;
      const back = 7.7 + kick * 0.9 - drop * 0.7,
        edge = half(t, me.z, me.road) - 0.8,
        a = at(t, me.z - back, clamp(me.x * 0.9 - sway, -edge, edge), me.road),
        b = at(t, me.z + 13, me.x * 0.82 + sway * 0.6, me.road);
      const n = now * 0.001,
        j = shake * shake * 0.5 + (me.scrape ? 0.018 : 0) + kick * 0.012;
      camera.position.set(
        a.x + Math.sin(n * 61) * j * 0.5,
        a.y + 2.95 - drop * 0.12 + Math.sin(n * 73) * j * 0.55,
        a.z + Math.cos(n * 67) * j * 0.5,
      );
      camera.lookAt(b.x, b.y - 0.95, b.z);
      camera.rotateZ(-me.steer * 0.026 + Math.sin(n * 57) * j * 0.07);
    } else {
      const focus = at(t, STAND, 0),
        // Au garage, la caméra tourne lentement autour de la voiture.
        a = garage ? now * 0.00035 : 0,
        v = garage
          ? at(t, STAND - Math.cos(a) * 7.2, Math.sin(a) * 6.8)
          : at(t, STAND - 6.1, 4.15);
      camera.fov = garage ? 42 : 38;
      camera.position.set(
        v.x,
        focus.y + (garage ? 2 : 1.42) + Math.sin(now * 0.0004) * 0.06,
        v.z,
      );
      camera.lookAt(focus.x, focus.y + 0.72, focus.z);
      camera.setViewOffset(w, h, -w * 0.21, -h * 0.05, w, h);
    }
    camera.updateProjectionMatrix();
    for (const [l, d] of [
      [sun, city.mood.light.dir],
      [rim, [-city.mood.light.dir[0], 0.25, -city.mood.light.dir[2]]],
    ]) {
      l.target.position.copy(camera.position);
      l.position.set(
        camera.position.x + d[0] * 50,
        camera.position.y + d[1] * 50,
        camera.position.z + d[2] * 50,
      );
    }
  }

  function draw(s, { id, color, kind, garage, track: chosen, dt, now }) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (s && quality.sample(dt)) sized = null;
    const ratio =
        quality.scale *
        Math.min(2, devicePixelRatio, Math.sqrt(2400000 / (w * h))),
      size = [Math.floor(w * ratio), Math.floor(h * ratio)].join();
    if (sized !== size) {
      sized = size;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      fx.rate = quality.scale < 0.75 ? 0.55 : 1;
    }
    const t = s?.track ?? chosen;
    if (track !== t) load(t);
    if ((s?.seed ?? null) !== seed) {
      seed = s?.seed ?? null;
      seen = 0;
      shake = 0;
      fx.clear();
      for (const c of cars) c?.reset();
      for (const f of flying.splice(0)) scene.remove(f.o);
      for (const n of names.values()) {
        scene.remove(n);
        n.material.map.dispose();
        n.material.dispose();
      }
      names.clear();
    }
    let me = s?.cars.find((c) => c.id === id);
    // Éliminé en survie : on suit le meilleur pilote encore en piste.
    if (s?.survival && me?.done)
      me = s.cars.filter((c) => !c.done).sort((a, b) => b.z - a.z)[0] || me;

    for (const c of cars) if (c) c.group.visible = false;
    for (const a of auras) if (a) a.g.visible = false;
    for (const n of names.values()) n.visible = false;
    const lineup = s?.cars ?? [
      {
        color,
        kind,
        x: 0,
        z: STAND,
        road: 0,
        yaw: 0,
        v: 0,
        dx: 0,
        steer: garage ? 0 : -0.55,
        hp: 100,
        spin: 0,
      },
    ];
    for (const c of lineup) {
      if (s?.survival && c.done && c !== me) continue;
      const gap = me ? c.z - me.z : 0;
      if (gap < -9 || gap > 230) continue;
      const car = vehicle(c);
      car.group.visible = true;
      place(car.group, t, c.z, c.x, c.road, 0.015);
      car.group.rotation.y -= c.yaw;
      car.update(c, s ? dt : 0, now, t === 4);
      car.beam.visible = t !== 2 && !garage;
      car.pool.visible = gap < 70;
      if (c.shield || c.wave) {
        const a = aura(c.color);
        a.g.visible = true;
        a.g.position.copy(car.group.position);
        a.g.rotation.y = car.group.rotation.y;
        a.shell.visible = !!c.shield;
        a.shell.children[0].rotation.y = now * 0.0012;
        a.shell.material.opacity =
          c.shield < 0.8 ? 0.05 + 0.15 * Math.abs(Math.sin(now * 0.02)) : 0.17;
        a.ring.visible = !!c.wave;
        a.ring.scale.setScalar(Math.max(0.1, (0.56 - c.wave) * 41));
      }
      if (s) trail(s, c, car, me, dt);
      if (me && me !== c && gap > 2 && gap < 95) tag(c, car.group, gap);
    }

    if (s)
      for (const e of s.events)
        if (e.n > seen) {
          seen = e.n;
          react(e, s, me);
          if (e.kind === "wreck" && !s.survival) {
            const c = s.cars.find((x) => x.id === e.c);
            if (c) cars[c.color]?.repair();
          }
        }

    // Objets visibles devant le joueur, repris dans une réserve de modèles.
    let count = 0;
    const show = (type, z, x, road, dy = 0) => {
      let o = pool[count];
      if (o?.name !== type) {
        if (o) scene.remove(o);
        pool[count] = o = models[type].clone();
        o.name = type;
        scene.add(o);
      }
      count++;
      o.visible = true;
      place(o, t, z, x, road, dy);
      return o;
    };
    if (s && me) {
      for (let i = seek(s.items, me.z - 7); i < s.items.length; i++) {
        const o = s.items[i];
        if (o.z > me.z + 185) break;
        if (s.gone?.[o.id]) continue;
        const m = show(
          o.type === "power" ? "power" + o.p : skin(o.type),
          o.z,
          position(o, s.t),
          o.road,
          o.type === "power" ? 0.12 + 0.1 * Math.sin(s.t * 4 + o.x) : 0,
        );
        if (o.type === "tyre") m.rotation.y += Math.cos(s.t * 2 + o.z) * 1.5;
        if (o.type === "rock") m.rotation.y += o.id;
      }
      for (const o of s.shots) {
        if (o.z < me.z - 12 || o.z > me.z + 185) continue;
        show(o.p ? "mine" : "shot", o.z, o.x, o.road);
        if (!o.p && Math.random() < 60 * dt) {
          const p = at(t, o.z - 0.8, o.x, o.road);
          fx.puff(
            { ...p, y: p.y + 0.7 },
            { x: 0, z: 0 },
            { size: 0.8, tint: "#d8d2da", alpha: 0.36, life: 0.7, rise: 0.3 },
          );
        }
      }
    }
    for (; count < pool.length; count++) pool[count].visible = false;

    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i];
      f.age += dt;
      f.y -= 15 * dt;
      f.o.position.x += f.x * dt;
      f.o.position.y += f.y * dt;
      f.o.position.z += f.z * dt;
      f.o.rotation.x += f.rx * dt;
      f.o.rotation.z += f.rz * dt;
      if (f.o.position.y < f.floor && f.y < 0) {
        f.o.position.y = f.floor;
        f.y *= -0.45;
        f.x *= 0.7;
        f.z *= 0.7;
        f.rx *= 0.6;
        f.rz *= 0.6;
      }
      if (f.age > 2.6) {
        scene.remove(f.o);
        flying.splice(i, 1);
      }
    }

    view(s, me, t, dt, now, w, h, garage);
    // Au menu, un éclairage plus franc montre la vraie couleur de la peinture.
    hemi.intensity = city.mood.sky[2] * (me ? 1 : 1.7);
    city.update(now / 1000, dt, camera);
    fx.update(
      s ? dt : 0,
      renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360)),
    );
    renderer.render(scene, camera);
    frame++;
  }

  return {
    draw,
    get track() {
      return track;
    },
    info: () => ({ ...renderer.info.render, scale: quality.scale, frame }),
    destroy() {
      city?.dispose();
      scene.environment?.dispose();
      pmrem.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose?.();
      });
      renderer.dispose();
    },
  };
}

export function draw(canvas, state, options) {
  if (canvas.failed) return;
  if (!canvas.engine) {
    try {
      canvas.engine = build(canvas);
    } catch (error) {
      console.error(error);
      canvas.failed = true;
      canvas.dispatchEvent(new Event("nogl"));
      return;
    }
  }
  canvas.engine.draw(state, options);
}
