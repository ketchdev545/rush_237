// Tout le son est synthétisé : aucun fichier à télécharger.
const VOLUME = 0.8;
const GEARS = [0, 11, 21, 32, 44, 57, 200];

// Accompagnement de chaque circuit. Une case vaut un pas ; les notes sont des
// demi-tons au-dessus de la fondamentale.
const songs = [
  {
    // Kribi : balancement détendu
    steps: 16,
    beat: 0.144,
    root: 196,
    kick: "x.....x.x.......",
    clap: "....x.......x..x",
    shaker: "x.xxx.xxx.xxx.xx",
    bass: [0, , , 0, , , 7, , 5, , , 5, , 7, , ,],
    lead: [
      [12, , 16, , 19, , 16, , 12, , , 14, , 16, , ,],
      [17, , 21, , 24, , 21, , 19, , , 16, , 14, , ,],
    ],
  },
  {
    // Douala : basse makossa
    steps: 16,
    beat: 0.126,
    root: 174.6,
    kick: "x...x...x...x...",
    clap: "....x..x....x...",
    shaker: "xxxxxxxxxxxxxxxx",
    bass: [0, , 0, 3, , 5, , 7, 0, , 0, 10, , 7, 5, 3],
    lead: [
      [, , 12, , 15, , 17, 15, , , 12, , 10, , 12, ,],
      [, , 19, , 17, , 15, 17, , , 15, , 12, , 10, ,],
    ],
  },
  {
    // Yaoundé : bikutsi en six-huit
    steps: 12,
    beat: 0.132,
    root: 220,
    kick: "x..x..x..x..",
    clap: "x.x.xx.x.x.x",
    shaker: "xxxxxxxxxxxx",
    bass: [0, , , 0, , 7, 5, , , 7, , 5],
    lead: [
      [12, , 14, 16, , 19, 16, , 14, 12, , 9],
      [16, , 19, 21, , 19, 16, , 14, 16, , 12],
      [12, , 14, 16, , 19, 24, , 21, 19, , 16],
    ],
  },
  {
    // Grand Bleu : nappes lentes et gouttes
    steps: 16,
    beat: 0.19,
    root: 146.8,
    kick: "x.......x.......",
    clap: "............x...",
    shaker: "....x.......x...",
    bass: [0, , , , , , , , 7, , , , 5, , , ,],
    lead: [
      [12, , , 19, , , 24, , , 22, , , 19, , , ,],
      [15, , , 19, , , 26, , , 24, , , 19, , 17, ,],
    ],
  },
  {
    // Voie lactée : arpège régulier
    steps: 16,
    beat: 0.118,
    root: 164.8,
    kick: "x...x...x...x...",
    clap: "....x.......x...",
    shaker: "..x...x...x...x.",
    bass: [0, , 0, , , 0, , 0, 8, , 8, , , 10, , 10],
    lead: [
      [12, 19, 24, 19, 12, 19, 27, 19, 12, 20, 24, 20, 12, 20, 27, 24],
      [10, 17, 22, 17, 10, 17, 26, 17, 12, 19, 24, 19, 12, 19, 31, 27],
    ],
  },
];

export class Sound {
  on = true;
  music = true;
  ctx = null;

  // Les navigateurs n’autorisent le son qu’après un geste du joueur.
  unlock(ctx) {
    if (!this.ctx) {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!ctx && !Audio) return;
      this.ctx = ctx || new Audio({ latencyHint: "interactive" });
      this.build();
    }
    if (this.ctx.state === "suspended") this.ctx.resume?.().catch(() => {});
  }

  build() {
    const { ctx } = this;
    const gain = (v, to) => {
      const g = ctx.createGain();
      g.gain.value = v;
      g.connect(to);
      return g;
    };
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -16;
    limiter.ratio.value = 9;
    limiter.attack.value = 0.001;
    limiter.connect(ctx.destination);
    // Sous l’eau, un filtre étouffe tous les aigus.
    this.water = ctx.createBiquadFilter();
    this.water.type = "lowpass";
    this.water.frequency.value = 20000;
    this.water.connect(limiter);
    this.out = gain(this.on ? VOLUME : 0, this.water);
    this.fx = gain(0.85, this.out);
    this.band = gain(this.music ? 0.32 : 0, this.out);

    const n = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;

    // Moteur : deux oscillateurs saturés dont le filtre s’ouvre avec le régime.
    const drive = ctx.createWaveShaper();
    drive.curve = Float32Array.from({ length: 257 }, (_, i) =>
      Math.tanh((i / 128 - 1) * 2.6),
    );
    this.tone = ctx.createBiquadFilter();
    this.tone.type = "lowpass";
    this.tone.Q.value = 1.6;
    this.motor = gain(0, this.out);
    drive.connect(this.tone).connect(this.motor);
    this.pistons = [
      ["sawtooth", 1, 0.5],
      ["square", 0.5, 0.34],
      ["sawtooth", 1.505, 0.2],
    ].map(([type, ratio, level]) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.connect(gain(level, drive));
      o.start();
      return { o, ratio };
    });

    // Bruits continus : vent, pneus, tôle qui frotte, nitro.
    const loop = (type, freq, q) => {
      const src = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        g = gain(0, this.fx);
      src.buffer = this.noise;
      src.loop = true;
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      src.connect(filter).connect(g);
      src.start(0, Math.random());
      return { g: g.gain, f: filter.frequency };
    };
    this.wind = loop("bandpass", 500, 0.5);
    this.tyres = loop("bandpass", 1150, 5);
    this.metal = loop("bandpass", 3100, 1.4);
    this.boost = loop("lowpass", 900, 1);
  }

  place(track) {
    this.water?.frequency.setTargetAtTime(
      track === 3 ? 1700 : 20000,
      this.ctx.currentTime,
      0.2,
    );
  }
  setSound(on) {
    this.on = on;
    this.out?.gain.setTargetAtTime(on ? VOLUME : 0, this.ctx.currentTime, 0.03);
  }
  setMusic(on) {
    this.music = on;
    this.band?.gain.setTargetAtTime(on ? 0.32 : 0, this.ctx.currentTime, 0.05);
  }

  hiss(at, length, level, type, from, to, q = 1, bus = this.fx) {
    const { ctx } = this,
      src = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain();
    src.buffer = this.noise;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, to), at + length);
    g.gain.setValueAtTime(level, at);
    g.gain.exponentialRampToValueAtTime(0.0008, at + length);
    src.connect(f).connect(g).connect(bus);
    src.start(at, Math.random(), length + 0.02);
  }
  note(
    at,
    length,
    level,
    type,
    from,
    to = from,
    bus = this.fx,
    attack = 0.004,
  ) {
    const { ctx } = this,
      o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, at);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, at + length);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(level, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, at + length);
    o.connect(g).connect(bus);
    o.start(at);
    o.stop(at + length + 0.02);
  }

  // Réglage continu, à chaque image. me est absent dans les menus.
  frame(me, dt) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime,
      set = (p, v, k = 0.05) => p.setTargetAtTime(v, now, k);
    if (!me) {
      for (const p of [
        this.motor.gain,
        this.wind.g,
        this.tyres.g,
        this.metal.g,
        this.boost.g,
      ])
        set(p, 0, 0.08);
      this.gear = 0;
      return;
    }
    // Passage des rapports : le régime retombe à chaque vitesse.
    let gear = GEARS.findIndex((v, i) => me.v < GEARS[i + 1]);
    if (gear < (this.gear ?? 0) && me.v > GEARS[gear + 1] - 1.6)
      gear = this.gear;
    if (gear > (this.gear ?? 0) && me.v > 8)
      this.hiss(now, 0.09, 0.12, "lowpass", 700, 160);
    this.gear = gear;
    const low = GEARS[gear],
      span = Math.min(24, GEARS[gear + 1] - low),
      rpm = gear
        ? 0.42 + 0.58 * Math.min(1.1, (me.v - low) / span)
        : 0.2 + (me.v / 11) * 0.8,
      idle = me.v < 1 ? 0.03 * Math.sin(now * 9) : 0,
      // Chaque voiture a son timbre : grave pour les lourdes, aigu pour les légères.
      hz =
        (62 + 150 * (rpm + idle) + (me.nitro ? 16 : 0)) *
        ([1, 0.94, 0.8, 1.22, 0.76, 1.1][me.kind] ?? 1);
    this.smooth =
      (this.smooth ?? hz) + (hz - (this.smooth ?? hz)) * Math.min(1, dt * 14);
    for (const { o, ratio } of this.pistons)
      set(o.frequency, this.smooth * ratio, 0.012);
    set(this.tone.frequency, 520 + rpm * 2300 + (me.nitro ? 900 : 0));
    set(this.motor.gain, me.brake ? 0.06 : 0.085 + rpm * 0.04);
    set(this.wind.g, Math.min(0.34, (me.v / 78) ** 2 * 0.34), 0.12);
    set(this.wind.f, 320 + me.v * 11, 0.12);
    const slip =
      me.drift || me.slide
        ? 0.62
        : me.brake && me.v > 24
          ? 0.4
          : Math.abs(me.spin) > 1.2
            ? 0.5
            : 0;
    set(this.tyres.g, me.v > 8 ? slip : 0, 0.04);
    set(this.tyres.f, 950 + me.v * 7 + Math.sin(now * 31) * 60);
    set(this.metal.g, me.scrape && me.v > 6 ? 0.34 : 0, 0.02);
    set(this.boost.g, me.nitro ? 0.26 : 0, 0.06);
    set(this.boost.f, me.nitro ? 1500 : 500, 0.2);
  }

  // Bruitage d’un évènement de course, atténué par la distance.
  event(e, near) {
    if (!this.ctx || near < 0.05) return;
    const t = this.ctx.currentTime,
      p = Math.min(1, e.p / 16),
      v = near;
    if (e.kind === "hit" || e.kind === "rail") {
      const l = (0.18 + p * 0.75) * v;
      this.hiss(
        t,
        0.12 + p * 0.24,
        l * 2.1,
        "bandpass",
        2300 - p * 900,
        420,
        0.7,
      );
      this.note(t, 0.14 + p * 0.2, l * 0.8, "triangle", 190 - p * 50, 46);
      if (e.p > 4)
        this.hiss(t + 0.02, 0.34, l * 0.6, "highpass", 5200, 3000, 0.7); // verre
      if (e.p > 3)
        for (const f of [412, 673, 1130])
          this.note(
            t,
            0.1 + p * 0.2,
            l * 0.16,
            "triangle",
            f * (0.9 + Math.random() * 0.2),
          );
    } else if (e.kind === "crash") {
      if (e.w === "oil") this.hiss(t, 0.35, 0.3 * v, "lowpass", 900, 200);
      else if (e.w === "cone")
        this.note(t, 0.1, 0.32 * v, "triangle", 330, 120);
      else if (e.w === "hole") {
        for (const d of [0, 0.075])
          this.note(t + d, 0.13, 0.75 * v, "sine", 105, 36);
      } else if (e.w === "tyre") {
        this.note(t, 0.22, 0.75 * v, "sine", 150, 48);
        this.hiss(t, 0.14, 0.3 * v, "lowpass", 800, 160);
      } else {
        this.hiss(
          t,
          0.38,
          1.8 * v,
          "bandpass",
          e.w === "rock" ? 1300 : 2300,
          340,
          0.6,
        );
        this.note(t, 0.3, 0.75 * v, "triangle", 170, 38);
      }
    } else if (e.kind === "boom" || e.kind === "wreck") {
      this.hiss(t, 0.95, 0.95 * v, "lowpass", 5200, 110, 0.6);
      this.note(t, 0.55, 0.75 * v, "triangle", 130, 28);
    } else if (e.kind === "fire") {
      if (e.w === 0) this.hiss(t, 0.6, 0.5 * v, "bandpass", 500, 3400, 1.2);
      if (e.w === 1) this.note(t, 0.14, 0.35 * v, "square", 240, 110);
      if (e.w === 2) this.note(t, 0.6, 0.6 * v, "sine", 520, 48);
      if (e.w === 3)
        for (const [i, f] of [392, 587, 784].entries())
          this.note(t + i * 0.05, 0.4, 0.16 * v, "sine", f);
      if (e.w === 4) this.hiss(t, 0.9, 0.42 * v, "lowpass", 400, 3800, 1.4);
    }
  }
  jingle(kind) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (kind === "count") this.note(t, 0.16, 0.42, "square", 440);
    if (kind === "go") this.note(t, 0.55, 0.46, "square", 880);
    if (kind === "pick")
      for (const [i, f] of [660, 990].entries())
        this.note(t + i * 0.06, 0.16, 0.24, "triangle", f);
    if (kind === "boost") {
      this.hiss(t, 0.5, 0.5, "bandpass", 700, 3600, 1.2);
      this.note(t, 0.3, 0.2, "triangle", 420, 1260);
    }
    if (kind === "lap")
      for (const [i, f] of [523, 659, 784].entries())
        this.note(t + i * 0.09, 0.24, 0.28, "triangle", f);
    if (kind === "alert")
      for (const d of [0, 0.12]) this.note(t + d, 0.08, 0.26, "square", 1240);
    if (kind === "win")
      for (const [i, f] of [523, 659, 784, 1047, 784, 1047].entries())
        this.note(t + i * 0.13, 0.4, 0.3, "triangle", f);
    if (kind === "end")
      for (const [i, f] of [523, 440, 392].entries())
        this.note(t + i * 0.17, 0.4, 0.26, "triangle", f);
    if (kind === "tap") this.note(t, 0.05, 0.12, "triangle", 720, 520);
  }

  // Séquenceur : programme les notes un peu en avance sur l’horloge audio.
  play(track) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (track == null) this.place(null);
    if (track == null || !this.music) {
      this.song = null;
      return;
    }
    if (this.song !== track) {
      this.song = track;
      this.place(track);
      this.step = 0;
      this.next = now + 0.08;
    }
    const s = songs[track],
      bus = this.band;
    if (this.next < now - 0.4) this.next = now + 0.05;
    while (this.next < now + 0.25) {
      const t = this.next,
        i = this.step % s.steps,
        bar = Math.floor(this.step / s.steps),
        hz = (n) => s.root * 2 ** (n / 12);
      if (s.kick[i] === "x") this.note(t, 0.2, 0.62, "triangle", 165, 46, bus);
      if (s.clap[i] === "x")
        this.hiss(t, 0.09, 0.85, "bandpass", 1900, 1200, 1.1, bus);
      if (s.shaker[i] === "x")
        this.hiss(
          t,
          0.045,
          i % 2 ? 0.3 : 0.5,
          "highpass",
          6400,
          5200,
          0.8,
          bus,
        );
      if (s.bass[i] != null)
        this.note(
          t,
          0.24,
          0.42,
          "triangle",
          hz(s.bass[i] - 24),
          hz(s.bass[i] - 24),
          bus,
          0.008,
        );
      // Balafon : fondamentale et harmonique aiguë très brève. Il respire
      // une mesure sur quatre.
      const n =
        bar % 4 === 3 ? null : s.lead[Math.floor(bar / 2) % s.lead.length][i];
      if (n != null) {
        this.note(t, 0.32, 0.5, "triangle", hz(n), hz(n), bus);
        this.note(t, 0.08, 0.26, "sine", hz(n) * 3.93, hz(n) * 3.93, bus);
      }
      this.step++;
      this.next += s.beat;
    }
  }
  sleep(hidden) {
    if (hidden) this.ctx?.suspend?.().catch(() => {});
    else this.ctx?.resume?.().catch(() => {});
  }
}
