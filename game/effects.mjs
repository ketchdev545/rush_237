// Fumée, étincelles, débris, traces de pneus et objets projetés.
import * as T from "three";

const vertex = `
attribute vec4 tint; attribute float size; uniform float scale;
varying vec4 vTint;
void main(){
  vTint = tint;
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = min(size * scale / max(0.3, -p.z), 420.0);
  gl_Position = projectionMatrix * p;
}`;
const fragment = `
uniform sampler2D map; varying vec4 vTint;
void main(){
  float a = texture2D(map, gl_PointCoord).a * vTint.a;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vTint.rgb, a);
  #include <colorspace_fragment>
}`;

class Cloud {
  constructor(scene, map, max, additive) {
    this.max = max;
    this.list = [];
    this.geo = new T.BufferGeometry();
    for (const [name, n] of [
      ["position", 3],
      ["tint", 4],
      ["size", 1],
    ])
      this.geo.setAttribute(
        name,
        new T.BufferAttribute(new Float32Array(max * n), n).setUsage(
          T.DynamicDrawUsage,
        ),
      );
    this.mat = new T.ShaderMaterial({
      uniforms: { map: { value: map }, scale: { value: 400 } },
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      blending: additive ? T.AdditiveBlending : T.NormalBlending,
    });
    this.points = new T.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 6 : 5;
    scene.add(this.points);
  }
  add(p) {
    if (this.list.length >= this.max) this.list.shift();
    p.age = 0;
    this.list.push(p);
  }
  update(dt, scale) {
    const { position, tint, size } = this.geo.attributes;
    this.mat.uniforms.scale.value = scale;
    this.list = this.list.filter((p) => (p.age += dt) < p.life);
    this.list.forEach((p, i) => {
      const u = p.age / p.life;
      p.vy -= (p.fall ?? 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.floor !== undefined && p.y < p.floor) {
        p.y = p.floor;
        p.vy *= -0.4;
      }
      const drag = Math.exp(-dt * (p.drag ?? 0));
      p.vx *= drag;
      p.vz *= drag;
      position.setXYZ(i, p.x, p.y, p.z);
      tint.setXYZW(
        i,
        p.r,
        p.g,
        p.b,
        p.a * (1 - u) * Math.min(1, u * 8 + (p.flash ?? 0)),
      );
      size.setX(i, p.size * (1 + u * (p.grow ?? 0)));
    });
    this.geo.setDrawRange(0, this.list.length);
    for (const a of [position, tint, size]) a.needsUpdate = true;
  }
}

const rnd = (n) => (Math.random() - 0.5) * 2 * n;
const color = new T.Color();

export class Effects {
  constructor(scene, flare) {
    this.scene = scene;
    this.smoke = new Cloud(scene, flare, 200, false);
    this.fire = new Cloud(scene, flare, 260, true);
    this.rate = 1;

    // Débris solides : éclats de peinture, planches, verre.
    this.chips = [];
    this.debris = new T.InstancedMesh(
      new T.BoxGeometry(1, 1, 1),
      new T.MeshLambertMaterial({ color: "white" }),
      130,
    );
    this.debris.frustumCulled = false;
    this.debris.count = 0;
    this.debris.setColorAt(0, color.set("white"));
    scene.add(this.debris);

    // Traces de pneus : anneau de quadrilatères recyclés.
    this.skidMax = 420;
    this.skidNext = 0;
    this.skidLast = new Map();
    const g = new T.BufferGeometry();
    g.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(this.skidMax * 18), 3).setUsage(
        T.DynamicDrawUsage,
      ),
    );
    this.skids = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        color: "#04040a",
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        side: T.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    this.skids.frustumCulled = false;
    scene.add(this.skids);
    this.dummy = new T.Object3D();
  }

  clear() {
    this.smoke.list = [];
    this.fire.list = [];
    this.chips = [];
    this.skidLast.clear();
    this.skids.geometry.attributes.position.array.fill(0);
    this.skids.geometry.attributes.position.needsUpdate = true;
  }

  puff(
    p,
    vel,
    {
      size = 1,
      tint = "#b9b4c4",
      alpha = 0.3,
      life = 0.9,
      grow = 2.4,
      rise = 0.8,
    } = {},
  ) {
    color.set(tint);
    this.smoke.add({
      x: p.x + rnd(0.15),
      y: p.y,
      z: p.z + rnd(0.15),
      vx: vel.x + rnd(0.7),
      vy: rise + Math.random() * 0.5,
      vz: vel.z + rnd(0.7),
      r: color.r,
      g: color.g,
      b: color.b,
      a: alpha,
      size,
      grow,
      life: life * (0.7 + Math.random() * 0.6),
      drag: 1.6,
    });
  }

  sparks(p, vel, n, spread = 4, tint = "#ffb347") {
    n = Math.ceil(n * this.rate);
    for (let i = 0; i < n; i++) {
      color.set(Math.random() < 0.35 ? "#fff3cf" : tint);
      this.fire.add({
        x: p.x,
        y: p.y,
        z: p.z,
        vx: vel.x * (0.5 + Math.random() * 0.5) + rnd(spread),
        vy: 1 + Math.random() * spread,
        vz: vel.z * (0.5 + Math.random() * 0.5) + rnd(spread),
        fall: 13,
        floor: p.floor,
        r: color.r,
        g: color.g,
        b: color.b,
        a: 1,
        flash: 1,
        size: 0.1 + Math.random() * 0.15,
        life: 0.25 + Math.random() * 0.5,
      });
    }
  }

  flame(
    p,
    vel,
    { size = 1, tint = "#58d8ff", life = 0.12, alpha = 0.9, grow = -0.6 } = {},
  ) {
    color.set(tint);
    this.fire.add({
      ...p,
      vx: vel.x,
      vy: 0,
      vz: vel.z,
      r: color.r,
      g: color.g,
      b: color.b,
      a: alpha,
      flash: 1,
      size: size * (0.8 + Math.random() * 0.4),
      grow,
      life,
    });
  }

  blast(p, vel, power = 1) {
    this.flame(p, vel, {
      size: 7 * power,
      tint: "#ffd9a0",
      life: 0.16,
      grow: 0.6,
    });
    for (let i = 0; i < 9 * this.rate; i++)
      this.flame(
        { x: p.x + rnd(0.7), y: p.y + Math.random(), z: p.z + rnd(0.7) },
        { x: vel.x + rnd(5), z: vel.z + rnd(5) },
        {
          size: 2.6 * power,
          tint: i % 2 ? "#ff7a2e" : "#ffb648",
          life: 0.38,
          grow: 0.9,
        },
      );
    for (let i = 0; i < 7 * this.rate; i++)
      this.puff(
        p,
        { x: vel.x * 0.6 + rnd(3), z: vel.z * 0.6 + rnd(3) },
        {
          size: 2.2 * power,
          tint: "#2b2632",
          alpha: 0.55,
          life: 1.5,
          rise: 1.8,
        },
      );
    this.sparks(p, vel, 26 * power, 8);
  }

  shatter(p, vel, colors, n, size = 0.14, spread = 5) {
    n = Math.ceil(n * this.rate);
    for (let i = 0; i < n; i++) {
      if (this.chips.length >= 130) this.chips.shift();
      this.chips.push({
        x: p.x + rnd(0.4),
        y: p.y + rnd(0.2),
        z: p.z + rnd(0.4),
        vx: vel.x * (0.55 + Math.random() * 0.6) + rnd(spread),
        vy: 1.5 + Math.random() * spread,
        vz: vel.z * (0.55 + Math.random() * 0.6) + rnd(spread),
        rx: rnd(9),
        ry: rnd(9),
        ax: rnd(3),
        ay: rnd(3),
        w: size * (0.5 + Math.random() * 1.3),
        h: size * 0.28,
        d: size * (0.5 + Math.random() * 1.6),
        floor: p.floor + 0.04,
        color: colors[i % colors.length],
        life: 1.6 + Math.random() * 1.4,
        age: 0,
      });
    }
  }

  // Prolonge la trace laissée par une roue identifiée par key.
  skid(key, p, yaw, width = 0.24) {
    const c = Math.cos(yaw) * width * 0.5,
      s = Math.sin(yaw) * width * 0.5,
      a = [p.x - c, p.y, p.z - s],
      b = [p.x + c, p.y, p.z + s],
      last = this.skidLast.get(key);
    this.skidLast.set(key, { a, b, x: p.x, z: p.z, age: 0 });
    if (!last || last.age > 0.12) return;
    if (Math.hypot(last.x - p.x, last.z - p.z) < 0.3) {
      this.skidLast.set(key, { ...last, age: 0 });
      return;
    }
    const pos = this.skids.geometry.attributes.position;
    pos.array.set(
      [...last.a, ...last.b, ...b, ...last.a, ...b, ...a],
      this.skidNext * 18,
    );
    this.skidNext = (this.skidNext + 1) % this.skidMax;
    pos.needsUpdate = true;
  }

  update(dt, scale) {
    this.smoke.update(dt, scale);
    this.fire.update(dt, scale);
    for (const s of this.skidLast.values()) s.age += dt;
    this.chips = this.chips.filter((c) => (c.age += dt) < c.life);
    this.chips.forEach((c, i) => {
      c.vy -= 14 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      if (c.y < c.floor) {
        c.y = c.floor;
        c.vy *= -0.35;
        c.vx *= 0.6;
        c.vz *= 0.6;
        c.rx *= 0.5;
        c.ry *= 0.5;
      }
      c.ax += c.rx * dt;
      c.ay += c.ry * dt;
      const fade = Math.min(1, (c.life - c.age) * 3);
      this.dummy.position.set(c.x, c.y, c.z);
      this.dummy.rotation.set(c.ax, c.ay, 0);
      this.dummy.scale.set(c.w * fade, c.h * fade, c.d * fade);
      this.dummy.updateMatrix();
      this.debris.setMatrixAt(i, this.dummy.matrix);
      this.debris.setColorAt(i, color.set(c.color));
    });
    this.debris.count = this.chips.length;
    this.debris.instanceMatrix.needsUpdate = true;
    this.debris.instanceColor.needsUpdate = true;
  }
}
