import * as T from "three";
import { at, wrap, lap, hues, symbols, position, paints } from "./race.mjs";
import {
  world,
  sky,
  mesh,
  glowMap,
  halo,
  texture,
  vehicle,
  reflection,
  box,
  basic,
  label,
  batch,
} from "./art.mjs";

function build(canvas) {
  let renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  let scene = new T.Scene(),
    camera = new T.PerspectiveCamera(60, 1, 0.08, 850);
  let flare = glowMap(),
    env = reflection(),
    cars = [],
    city,
    track = -1,
    objects = [],
    names = new Map();
  let light = new T.DirectionalLight("#fff0d9", 2.45);
  light.position.set(-5, 9, 3);
  scene.add(light, new T.HemisphereLight("#ffe8ff", "#aa7abc", 1.45));
  let fill = new T.DirectionalLight("#62aeff", 2.2);
  fill.position.set(6, 2, -3);
  scene.add(fill);
  let sparks = new T.Group();
  scene.add(sparks);
  for (let i = 0; i < 20; i++)
    box(
      sparks,
      basic(i % 2 ? "#ffbf3e" : "#ffedd2"),
      0,
      0,
      0,
      0.028,
      0.028,
      0.23,
    );
  let lamp = basic("#fff9dc", {
    map: flare,
    blending: T.AdditiveBlending,
    opacity: 0.46,
    transparent: true,
    depthWrite: false,
  });
  let pool = new T.Group();
  scene.add(pool);
  for (let sign of [-1, 1])
    mesh(
      pool,
      new T.PlaneGeometry(5, 14),
      lamp,
      sign * 0.91,
      0.115,
      0,
    ).rotation.x = -Math.PI / 2;
  let aura = mesh(
    scene,
    new T.SphereGeometry(1.7, 30, 16),
    basic("#20fbff", {
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      wireframe: true,
    }),
  );
  aura.scale.set(1, 0.75, 1.55);
  let wave = mesh(
    scene,
    new T.TorusGeometry(1, 0.018, 6, 56),
    basic("#c79aff"),
  );
  wave.rotation.x = Math.PI / 2;
  const effects = [];
  aura.visible = wave.visible = false;
  let templates = {};
  for (let i = 0; i < 5; i++) {
    let group = new T.Group();
    let tex = texture(256, 256, (g) => {
      g.fillStyle = "#0c1128";
      g.beginPath();
      g.arc(128, 128, 112, 0, 7);
      g.fill();
      g.strokeStyle = hues[i];
      g.lineWidth = 15;
      g.stroke();
      g.font = "bold 142px sans-serif";
      g.textAlign = "center";
      g.fillStyle = hues[i];
      g.fillText(symbols[i], 128, 176);
    });
    let icon = new T.Sprite(
      new T.SpriteMaterial({ map: tex, transparent: true }),
    );
    icon.position.y = 1.46;
    icon.scale.set(1.75, 1.75, 1);
    group.add(icon);
    halo(group, flare, hues[i], 0, 1.46, 0.04, 4, 4, 0.63);
    mesh(
      group,
      new T.TorusGeometry(0.86, 0.06, 6, 28),
      basic(hues[i]),
      0,
      0.09,
      0,
    ).rotation.x = Math.PI / 2;
    templates["power" + i] = group;
  }
  for (let type of ["tyre", "oil", "barrier", "rock", "shot", "mine"]) {
    let group = new T.Group(),
      dark = new T.MeshPhongMaterial({ color: "#242335" });
    if (type === "tyre") {
      mesh(
        group,
        new T.TorusGeometry(0.74, 0.32, 10, 26),
        dark,
        0,
        1,
        0,
      ).rotation.y = 0.52;
      mesh(
        group,
        new T.TorusGeometry(0.74, 0.08, 8, 26),
        basic("#ffc84c"),
        0.157,
        1,
        0.29,
      ).rotation.y = 0.52;
    } else if (type === "oil") {
      mesh(
        group,
        new T.CylinderGeometry(1.5, 1.5, 0.04, 32),
        basic("#090619"),
        0,
        0.06,
        0,
      );
      mesh(
        group,
        new T.TorusGeometry(1.43, 0.063, 6, 30),
        basic("#c046fc"),
        0,
        0.09,
        0,
      ).rotation.x = Math.PI / 2;
    } else if (type === "rock") {
      mesh(
        group,
        new T.DodecahedronGeometry(1.24, 0),
        new T.MeshStandardMaterial({ color: "#97767a", flatShading: true }),
        0,
        0.72,
        0,
      );
    } else if (type === "barrier") {
      box(group, basic("#c52d15"), 0, 0.72, 0, 2.38, 1.44, 0.58);
      for (let i = -2; i < 3; i++)
        box(
          group,
          basic("#fff4c4"),
          i * 0.47,
          0.75,
          0.32,
          0.22,
          1.27,
          0.05,
        ).rotation.z = -0.29;
    } else {
      let col = type === "mine" ? "#ff2093" : "#ff6117";
      mesh(group, new T.OctahedronGeometry(0.52), basic("#fff7d1"), 0, 0.54, 0);
      halo(group, flare, col, 0, 0.61, 0.53, 4, 4, 1);
      if (type === "mine")
        mesh(
          group,
          new T.TorusGeometry(0.85, 0.11, 6, 32),
          basic(col),
          0,
          0.22,
          0,
        ).rotation.x = Math.PI / 2;
      else box(group, basic(col), 0, 0.52, 1.4, 0.175, 0.175, 3);
    }
    templates[type] = group;
  }
  let bursts = Array.from({ length: 2 }, () =>
    halo(scene, flare, "#29eeff", 0, 0, 0, 1, 1),
  );
  function place(o, t, z, x, dy = 0) {
    let p = at(t, z, x);
    o.position.set(p.x, p.y + dy, p.z);
    o.rotation.order = "YXZ";
    o.rotation.y = -p.yaw;
    o.rotation.x = Math.atan((at(t, z + 2).y - at(t, z - 2).y) / 4);
  }
  function dispose(obj) {
    let materials = new Set();
    obj.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) materials.add(o.material);
    });
    for (let m of materials) {
      m.map?.dispose();
      m.dispose();
    }
  }
  let lastTime = 0,
    slowFrames = 0,
    quality = 1;
  function draw(s, id, color, t, now) {
    if (s && now - lastTime > 40) slowFrames++;
    else slowFrames = Math.max(0, slowFrames - 1);
    lastTime = now;
    const resize = slowFrames >= 24 && quality > 0.7;
    if (resize) {
      quality *= 0.8;
      slowFrames = 0;
    }
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      aspect = w / h,
      mobile = aspect < 1;
    if (
      resize ||
      renderer.domElement.width !== Math.floor(w * renderer.getPixelRatio()) ||
      renderer.domElement.height !== Math.floor(h * renderer.getPixelRatio())
    ) {
      renderer.setPixelRatio(
        quality *
          Math.min(1.55, devicePixelRatio, Math.sqrt(2350000 / (w * h))),
      );
      renderer.setSize(w, h, false);
    }
    let me = s?.cars.find((c) => c.id === id);
    if (s?.survival && me?.done) me = s.cars.find((c) => !c.done) || me;
    t = s?.track ?? t;
    if (track !== t) {
      if (city) {
        scene.remove(city);
        dispose(city);
        scene.background.dispose();
      }
      track = t;
      scene.add((city = world(t)));
      scene.background = sky(t);
      scene.fog = new T.FogExp2(["#543862", "#252458", "#9b545b"][t], 0.0052);
    }
    let z = me?.z ?? 115,
      x = me?.x ?? 0;
    let focus = at(t, z, x);
    camera.aspect = aspect;
    camera.clearViewOffset();
    camera.fov = me
      ? (mobile ? 77 : 62) + me.v * 0.082 + (me.nitro ? 6 : 0)
      : mobile
        ? 52
        : 38;
    if (me) {
      let a = at(t, z - 8.55, x * 0.87),
        b = at(t, z + 13, x * 0.79);
      camera.position.set(a.x, a.y + 3.45, a.z);
      camera.lookAt(b.x, b.y - 1.42, b.z);
      camera.rotateZ(
        -me.steer * 0.027 + (me.hit ? Math.sin(s.t * 71) * 0.02 : 0),
      );
    } else {
      let v = at(t, z + (mobile ? -5.7 : -6.24), mobile ? 2.36 : 4.08);
      camera.position.set(v.x, focus.y + 1.48, v.z);
      camera.lookAt(focus.x, focus.y + 0.64, focus.z);
      camera.setViewOffset(
        w,
        h,
        mobile ? 0 : -w * 0.204,
        mobile ? h * 0.17 : -h * 0.064,
        w,
        h,
      );
    }
    camera.updateProjectionMatrix();
    for (let c of cars) if (c) c.visible = false;
    for (const fx of effects) if (fx) fx.visible = false;
    for (let n of names.values()) n.visible = false;
    let lineup = s?.cars || [{ color, x, z, yaw: 0 }];
    for (let c of lineup) {
      if ((s?.survival && c.done) || (me && c.z < z - 4.1)) continue;
      let model = cars[c.color];
      if (!model) {
        cars[c.color] = model = vehicle(c.color, env, flare);
        scene.add(model);
      }
      model.visible = true;
      if (c !== me && (c.wave || c.shield || c.nitro || c.hit)) {
        if (!effects[c.color]) {
          const fx = (effects[c.color] = new T.Group());
          fx.add(aura.clone(), wave.clone());
          halo(fx, flare, "#56eaff", 0, 0.39, 2.4, 3.8, 1.3);
          scene.add(fx);
        }
        let fx = effects[c.color];
        fx.visible = true;
        place(fx, t, c.z, c.x);
        let [shell, pulse, flame] = fx.children;
        shell.visible = !!c.shield;
        shell.position.set(0, 0.72, 0);
        shell.rotation.y = 0;
        pulse.visible = !!c.wave;
        pulse.position.set(0, 0.56, 0);
        pulse.scale.setScalar((0.56 - c.wave) * 41);
        flame.visible = !!(c.nitro || c.hit);
        flame.material.color.set(c.hit ? "#ff6029" : "#58ebff");
      }
      place(model, t, c.z, c.x, 0.015);
      model.rotation.y -= c.yaw + (c.steer || 0) * 0.055;
      model.rotation.z = (c.steer || 0) * 0.033;
      if (me && me !== c && c.z > z - 2 && c.z - z < 95) {
        let n = names.get(c.id);
        if (!n) {
          let tex = texture(384, 80, (g) => {
            g.fillStyle = "#050a16cc";
            g.fillRect(0, 0, 384, 80);
            g.fillStyle = paints[c.color];
            g.fillRect(0, 0, 12, 80);
            g.fillStyle = "white";
            g.font = "bold 49px sans-serif";
            g.textAlign = "center";
            g.fillText(c.name, 192, 57, 350);
          });
          n = new T.Sprite(
            new T.SpriteMaterial({ map: tex, transparent: true }),
          );
          names.set(c.id, n);
          scene.add(n);
        }
        n.visible = true;
        n.position.copy(model.position);
        n.position.y += 2.23;
        let size = 2.15 + (c.z - z) * 0.064;
        n.scale.set(size, size * 0.21, 1);
      }
    }
    for (let i = 0; i < 2; i++) {
      let b = bursts[i];
      b.visible = !!(me?.nitro || me?.hit);
      if (b.visible) {
        let p = at(t, z - 2.52, x + (i ? 1 : -1) * 0.76);
        b.position.set(p.x, p.y + 0.32, p.z);
        b.material.color.set(me.hit ? "#ff6926" : "#40deff");
        b.scale.setScalar(2.4 + Math.random());
      }
    }
    place(pool, t, z + 6.5, x);
    sparks.visible = !!me?.hit;
    if (sparks.visible) {
      place(sparks, t, z, x);
      sparks.children.forEach((v, i) => {
        let r = (s.t * 2.7 + i * 0.359) % 1;
        v.position.set(
          (i % 2 ? -1 : 1) * (1 + r * 0.75),
          0.18 + Math.sin(r * 3.14) * (0.4 + (i % 4) * 0.19),
          2 + r * 4,
        );
        v.rotation.x = (0.5 - r) * 0.8;
      });
    }
    aura.visible = !!me?.shield;
    wave.visible = !!me?.wave;
    aura.position.set(focus.x, focus.y + 0.73, focus.z);
    aura.rotation.y = -focus.yaw;
    wave.position.copy(aura.position);
    if (me) wave.scale.setScalar((0.56 - me.wave) * 41);
    let count = 0;
    for (let o of s ? [...s.items, ...s.shots] : []) {
      if (o.z < z - 6 || o.z > z + 180) continue;
      let type =
        o.type === "power" ? "power" + o.p : o.type || (o.p ? "mine" : "shot");
      let obj = objects[count];
      if (obj?.name !== type) {
        if (obj) scene.remove(obj);
        objects[count] = obj = templates[type].clone();
        obj.name = type;
        scene.add(obj);
      }
      count++;
      obj.visible = true;
      place(
        obj,
        t,
        o.z,
        position(o, s.t),
        o.type === "power" ? 0.12 + 0.11 * Math.sin(s.t * 4) : 0,
      );
    }
    for (; count < objects.length; count++) objects[count].visible = false;
    renderer.render(scene, camera);
  }
  return {
    draw,
    destroy() {
      dispose(scene);
      scene.background?.dispose();
      env.dispose();
      renderer.dispose();
    },
  };
}
export function draw(canvas, ...params) {
  if (canvas.failed) return;
  if (!canvas.engine) {
    try {
      canvas.engine = build(canvas);
    } catch (err) {
      console.error(err);
      canvas.failed = true;
      canvas.dispatchEvent(new Event("nogl"));
      return;
    }
  }
  canvas.engine.draw(...params);
}
