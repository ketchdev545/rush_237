"use client";
import { useState, useEffect, useRef } from "react";
import {
  tracks,
  powers,
  hues,
  symbols,
  paths,
  wrap,
  lap,
  paints,
  pilot,
  start,
  step,
  ranking,
  length,
  generate,
} from "../game/race.mjs";
import { draw } from "../game/draw.mjs";

const maps = paths.map((points) =>
  points
    .filter((_, i) => !(i % 8))
    .map((p) => p.x + "," + p.y)
    .join(" "),
);
function Radar({ hud, game }) {
  let path = paths[game.track];
  return (
    <svg className="radar" viewBox="-355 -355 710 710">
      <polygon
        points={maps[game.track]}
        fill="none"
        stroke="#fff9"
        strokeWidth="17"
      />
      {[...game.cars]
        .sort((c) => (c.id === hud.id ? 1 : -1))
        .map((c) => {
          let p = path[wrap(Math.floor(c.z))];
          return (
            <circle
              key={c.id}
              cx={p.x}
              cy={p.y}
              r={c.id === hud.id ? 31 : 21}
              fill={paints[c.color]}
              stroke="black"
              strokeWidth="6"
            />
          );
        })}
    </svg>
  );
}
const fmt = (t) => Math.max(0, t).toFixed(2) + " s";
const icons = {
  sound: "M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14",
  mute: "M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6",
  help: "M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1 M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0",
  play: "M6 4l13 8-13 8z",
  group:
    "M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M1 21v-2q0-5 7-5t7 5v2 M16 4q7 4 0 8m2 3q5 1 4 6",
  next: "M9 5l7 7-7 7",
  back: "M15 5l-7 7 7 7",
  pin: "M12 22S4 14 4 9a8 8 0 1 1 16 0q0 5-8 13 M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  close: "M5 5l14 14m0-14L5 19",
};
function Icon({ i }) {
  return (
    <svg
      width="23"
      height="23"
      viewBox="0 0 24 24"
      fill={i === "play" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[i]} />
    </svg>
  );
}
export default function Game() {
  const canvas = useRef(),
    r = useRef({ keys: {}, id: "self", color: 0, track: 0 }),
    a = r.current;
  const [view, V] = useState("home"),
    [track, T] = useState(0),
    [color, C] = useState(0),
    [name, N] = useState(""),
    [code, K] = useState(""),
    [room, R] = useState(null),
    [hud, H] = useState(null),
    [survival, S] = useState(false),
    [error, E] = useState(""),
    [sound, M] = useState(false),
    [copied, P] = useState(false);
  function engine(on) {
    if (on && !a.ctx && window.AudioContext) {
      let ctx = (a.ctx = new AudioContext()),
        osc = (a.osc = ctx.createOscillator()),
        gain = (a.gain = ctx.createGain());
      osc.type = "triangle";
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.value = 0;
      osc.start();
    }
    a.ctx?.resume();
    a.sound = on;
    if (!on && a.ctx) a.gain.gain.setTargetAtTime(0, a.ctx.currentTime, 0.02);
    M(on);
  }
  function change(n) {
    T((a.track = (track + n + 3) % 3));
  }
  function paint(n) {
    C((a.color = n));
    localStorage.setItem("paint", n);
  }
  function home(msg = "") {
    a.socket?.close();
    a.socket = null;
    a.id = "self";
    a.previous = null;
    a.state = null;
    a.paused = false;
    a.keys = {};
    V("home");
    R(null);
    H(null);
    E(msg);
    P(false);
    K("");
    history.replaceState(null, "", "/");
  }
  function username() {
    let n = name.trim() || "Pilote " + Math.floor(100 + Math.random() * 900);
    N(n);
    localStorage.setItem("pilot", n);
    return n;
  }
  function run() {
    if (canvas.current.failed) return home("WebGL 2 requis.");
    let players = [
      pilot("self", username(), color),
      ...["Ayo", "Nora", "Kimi", "Néo", "Jazz"].map((n, i) =>
        pilot("bot" + i, n, (color + i + 1) % 8, true),
      ),
    ];
    H(null);
    a.state = start(players, track, survival);
    a.keys = {};
    a.paused = false;
    V("race");
    E("");
  }
  function connect(create) {
    if (canvas.current.failed) return home("WebGL 2 requis.");
    const key = create
      ? Array.from(
          crypto.getRandomValues(new Uint8Array(6)),
          (x) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[x % 32],
        ).join("")
      : code;
    if (!/^[A-Z0-9]{6}$/.test(key))
      return E("Entre les 6 caractères du salon.");
    const url =
      process.env.NEXT_PUBLIC_GAME_URL ||
      (process.env.NODE_ENV === "development"
        ? "ws://" + location.hostname + ":8787"
        : "");
    if (!url)
      return E(
        "Serveur absent. Configure NEXT_PUBLIC_GAME_URL comme indiqué dans le README.",
      );
    let ws;
    try {
      ws = new WebSocket(url.replace(/\/$/, "") + "/" + key);
    } catch {
      return E("Adresse du serveur invalide.");
    }
    a.socket = ws;
    E("");
    V("wait");
    K(key);
    let timeout = setTimeout(() => {
      if (a.socket === ws && a.id === "self") home("Serveur indisponible.");
    }, 12000);
    ws.onopen = () =>
      ws.send(
        JSON.stringify({ create, name: username(), track, color, survival }),
      );
    ws.onclose = () => {
      clearTimeout(timeout);
      if (a.socket === ws)
        home("Connexion interrompue. Rejoins un salon pour rejouer.");
    };
    ws.onmessage = (ev) => {
      if (ws !== a.socket) return;
      let data = JSON.parse(ev.data);
      if (data.error) return home(data.error);
      if (data.id) {
        a.id = data.id;
        clearTimeout(timeout);
        return;
      }
      if (data.players) {
        R(data);
        T((a.track = data.track));
        S(data.survival);
        if (!a.state) V("room");
        return;
      }
      if (data.items && !data.end) {
        H(null);
        a.keys = {};
        a.paused = false;
        V("race");
      }
      data.items =
        data.items ||
        a.state?.items ||
        generate(data.seed, data.survival ? 12000 : length);
      if (
        data.survival &&
        data.cars.some((c) => c.z > data.items.at(-1).z - 500 && !c.done)
      ) {
        let last = data.items.at(-1).z;
        data.items.push(
          ...generate(data.seed + last, 12000).map((o) => ({
            ...o,
            z: o.z + last,
          })),
        );
      }
      if (!data.items?.length) return;
      a.previous = a.state?.seed === data.seed ? a.state : null;
      a.received = performance.now();
      a.state = data;
      if (data.end) V("result");
    };
  }
  function pause() {
    if (a.socket || !a.state || a.state.end) return;
    a.paused = !a.paused;
    a.keys = {};
    V(a.paused ? "pause" : "race");
  }
  useEffect(() => {
    const surface = canvas.current;
    const noGL = () =>
      E(
        "WebGL 2 indisponible. Active l’accélération graphique de ton navigateur puis recharge la page.",
      );
    surface.addEventListener("nogl", noGL);
    N(localStorage.getItem("pilot") || "");
    let c = Number(localStorage.getItem("paint"));
    if (paints[c] && c < 6) C((a.color = c));
    let invite = new URLSearchParams(location.search).get("room");
    if (invite && /^[A-Z0-9]{6}$/.test(invite)) {
      K(invite);
      V("multi");
    }
    const key = (e) => {
      if (!a.state || a.state.end) return;
      if (e.code === "Escape" && e.type === "keydown" && !e.repeat)
        return pause();
      if (["Space", "ArrowLeft", "ArrowRight", "ArrowDown"].includes(e.code))
        e.preventDefault();
      if (
        e.type === "keydown" &&
        !e.repeat &&
        /^(Digit|Numpad)[123]$/.test(e.code)
      )
        a.keys.fire = +e.code.at(-1) - 1;
      a.keys[e.code] = e.type === "keydown";
    };
    const reset = () => {
      a.keys = {};
      if (!a.paused && !a.socket && a.state && !a.state.end) pause();
    };
    addEventListener("keydown", key);
    addEventListener("keyup", key);
    addEventListener("blur", reset);
    let frame,
      last = performance.now(),
      update = 0,
      rendered = "",
      sent = "",
      acc = 0;
    function loop(now) {
      let dt = Math.min(0.22, (now - last) / 1000);
      last = now;
      let s = a.state,
        k = a.keys,
        input = {
          dir:
            +!!(k.ArrowRight || k.KeyD) - +!!(k.ArrowLeft || k.KeyQ || k.KeyA),
          fire: k.fire ?? -1,
          nitro: !!(k.Space || k.ShiftLeft),
          brake: !!(k.ArrowDown || k.KeyS),
        };
      if (s && !s.end && !a.paused) {
        if (a.socket) {
          let m = JSON.stringify(input);
          if ((sent !== m || now - update > 65) && a.socket.readyState === 1) {
            a.socket.send(m);
            delete k.fire;
            sent = m;
          }
        } else {
          acc += dt;
          while (acc >= 1 / 60) {
            step(s, { self: input }, 1 / 60);
            delete k.fire;
            acc -= 1 / 60;
          }
          if (s.end) {
            V("result");
            let me = s.cars[0];
            if (!s.survival && me.done) {
              let id = "v2best" + s.track;
              localStorage.setItem(
                id,
                Math.min(+localStorage.getItem(id) || Infinity, me.done),
              );
            }
          }
        }
        if (now - update > 50 || s.end) {
          update = now;
          let me = s.cars.find((c) => c.id === a.id);
          if (me)
            H({
              ...me,
              t: s.t,
              pos: ranking(s).indexOf(me) + 1,
              total: s.cars.length,
              survival: s.survival,
            });
        }
      }
      if (a.ctx && a.sound) {
        let me = s?.cars.find((c) => c.id === a.id);
        a.gain.gain.setTargetAtTime(
          a.sound && me && !a.paused && !s.end ? 0.058 : 0,
          a.ctx.currentTime,
          0.04,
        );
        a.osc.frequency.value =
          50 + (me?.v || 0) * 2 + (me?.hit ? Math.random() * 60 : 0);
      }
      let tag = [a.track, a.color, innerWidth, innerHeight].join("/");
      if (a.socket && s && !s.end && a.previous?.seed === s.seed) {
        let u = Math.min(1, Math.max(0, (now - a.received) / 50));
        s = {
          ...s,
          t: a.previous.t + (s.t - a.previous.t) * u,
          cars: s.cars.map((c) => {
            let old = a.previous.cars.find((o) => o.id === c.id);
            if (!old) return c;
            let car = { ...c };
            for (let key of ["x", "z", "yaw", "steer"])
              car[key] = old[key] + (c[key] - old[key]) * u;
            return car;
          }),
        };
      }
      const display = s ? [tag, s.seed, s.t, s.end].join("/") : tag;
      if (rendered !== display) {
        draw(canvas.current, s, a.id, a.color, a.track, now);
        rendered = display;
      }
      frame = requestAnimationFrame(loop);
    }
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      surface.removeEventListener("nogl", noGL);
      if (canvas.current?.engine) {
        canvas.current.engine.destroy();
        canvas.current.engine = null;
      }
      removeEventListener("keydown", key);
      removeEventListener("keyup", key);
      removeEventListener("blur", reset);
      a.socket?.close();
    };
  }, []);
  const host = room?.players[0]?.id === a.id;
  const mode = (
    <div className="tabs">
      {["Sprint", "Survie"].map((n, i) => (
        <button
          key={i}
          className={+survival === i ? "on" : ""}
          onClick={() => S(!!i)}
        >
          {n}
        </button>
      ))}
    </div>
  );
  const route = (
    <div className="route">
      <button aria-label="Circuit précédent" onClick={() => change(-1)}>
        <Icon i="back" />
      </button>
      <div>
        <small>CIRCUIT 0{track + 1} / 03</small>
        {tracks[track]}
      </div>
      <button aria-label="Circuit suivant" onClick={() => change(1)}>
        <Icon i="next" />
      </button>
    </div>
  );
  const audio = (
    <button aria-label="Son" onClick={() => engine(!sound)}>
      <Icon i={sound ? "sound" : "mute"} />
    </button>
  );
  function touch(key, label) {
    return (
      <button
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          a.keys[key] = true;
        }}
        onLostPointerCapture={() => (a.keys[key] = false)}
      >
        {label}
      </button>
    );
  }
  return (
    <main>
      <canvas ref={canvas} />
      {view === "home" ? (
        <>
          <div className="fade" />
          <header>
            <strong>
              <i /> 237 Racing Club
            </strong>
            <nav>
              {audio}
              <button onClick={() => V("help")}>
                <Icon i="help" /> Règles
              </button>
            </nav>
          </header>
          <section className="hero">
            <small className="eyebrow">
              CAMEROUN &nbsp; / &nbsp; STREET COMBAT
            </small>
            <h1>
              RUSH<span>237</span>
            </h1>
            <div className="menu">
              <input
                maxLength={14}
                placeholder="Ton pseudo"
                aria-label="Ton pseudo"
                value={name}
                onChange={(e) => N(e.target.value)}
              />
              <div className="paints">
                {paints.slice(0, 6).map((p, i) => (
                  <button
                    key={i}
                    aria-label={"Peinture " + (i + 1)}
                    className={color === i ? "chosen" : ""}
                    style={{ background: p }}
                    onClick={() => paint(i)}
                  />
                ))}
              </div>
              <button
                className="cta"
                onClick={() => {
                  E("");
                  V("solo");
                }}
              >
                <Icon i="play" />
                Jouer en solo
                <Icon i="next" />
              </button>
              <button
                className="cta alt"
                onClick={() => {
                  E("");
                  V("multi");
                }}
              >
                <Icon i="group" />
                Multijoueur
                <Icon i="next" />
              </button>
              {error && <p>{error}</p>}
            </div>
          </section>
          <footer>{route}</footer>
        </>
      ) : view === "race" ? (
        <>
          <div className="top">
            {audio}
            <button onClick={a.socket ? () => home() : pause}>
              {a.socket ? "Quitter" : "Pause"}
            </button>
          </div>
          {hud && (
            <>
              <div className="score">
                {hud.pos}
                <em> / {hud.total}</em>
                <small>
                  {hud.survival
                    ? fmt(hud.t)
                    : "TOUR " +
                      Math.min(2, Math.max(1, 1 + Math.floor(hud.z / lap))) +
                      " / 2   •   " +
                      Math.max(0, Math.floor(hud.z)) +
                      " M"}
                </small>
              </div>
              <Radar hud={hud} game={a.state} />
              <div className="loadout">
                {[0, 1, 2].map((i) => {
                  let p = hud.stock[i];
                  return (
                    <button
                      key={i}
                      style={{ "--col": hues[p] || "#bcbed1" }}
                      disabled={p == null || hud.cd > 0}
                      onPointerDown={() => (a.keys.fire = i)}
                    >
                      <small>{i + 1}</small>
                      <strong>{symbols[p] || "+"}</strong>
                      {powers[p] || "Vide"}
                    </button>
                  );
                })}
              </div>
              {hud.flash > 0 && <div className="notice">{hud.notice}</div>}
              <div className="meters">
                {Math.round(hud.v * 3.6)} <em>km/h</em>
                <label>
                  ÉTAT <meter value={hud.hp} max="100" />
                </label>
                <label>
                  NITRO <meter value={hud.boost} max="100" />
                </label>
              </div>
              <div className="banner">
                {hud.t < 0
                  ? Math.ceil(-hud.t)
                  : hud.t < 0.7
                    ? "GO !"
                    : hud.done
                      ? hud.survival
                        ? "Éliminé • Spectateur"
                        : "Arrivée • " + fmt(hud.done)
                      : hud.hit
                        ? "Impact !"
                        : hud.slide
                          ? "Dérapage"
                          : hud.nitro
                            ? "Nitro"
                            : ""}
              </div>
              <div className="controls">
                {touch("ArrowLeft", "‹")}
                {touch("ArrowRight", "›")}
                <b />
                {touch("ArrowDown", "Frein")}
                {touch("Space", "Nitro")}
              </div>
            </>
          )}
        </>
      ) : (
        <div className="overlay">
          <article>
            <button
              aria-label="Fermer"
              className="close"
              onClick={() => home()}
            >
              <Icon i="close" />
            </button>
            <small>RUSH 237 &nbsp; / &nbsp; {tracks[track]}</small>
            <h2>
              {
                {
                  multi: "Multijoueur",
                  solo: "Course solo",
                  help: "Règles",
                  wait: "Connexion…",
                  room: "Salon " + code,
                  pause: "Pause",
                  result: "Classement",
                }[view]
              }
            </h2>
            {["solo", "multi"].includes(view) && (
              <>
                {mode}
                <p>
                  {survival
                    ? "Dernier pilote en piste. La vitesse augmente et les dégâts sont définitifs."
                    : "Deux tours, 3,2 km. Freine en virage et utilise tes pouvoirs avec les touches 1, 2 et 3."}
                </p>
                {route}
                {view === "solo" ? (
                  <>
                    <button className="cta" onClick={run}>
                      Prendre le départ
                    </button>
                    {!survival && localStorage.getItem("v2best" + track) && (
                      <p>
                        Record personnel •{" "}
                        {fmt(+localStorage.getItem("v2best" + track))}
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <button className="cta" onClick={() => connect(true)}>
                      Créer un salon
                    </button>
                    <p>Ou rejoins la course d’un ami avec son code.</p>
                    <div className="row">
                      <input
                        aria-label="Code"
                        maxLength={6}
                        placeholder="CODE"
                        value={code}
                        onChange={(e) => K(e.target.value.toUpperCase())}
                      />
                      <button onClick={() => connect(false)}>Rejoindre</button>
                    </div>
                    {error && <p>{error}</p>}
                  </>
                )}
              </>
            )}
            {view === "room" && room && (
              <>
                <p>
                  {survival ? "Survie" : "Sprint"} · {room.players.length} / 8
                  pilotes
                </p>
                {room.players.map((p, i) => (
                  <div className="line" key={p.id}>
                    <span style={{ color: paints[p.color] }}>●</span> {p.name}{" "}
                    {i === 0 ? " • Hôte" : ""}
                  </div>
                ))}
                <button
                  className="cta alt"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        location.origin + "/?room=" + code,
                      );
                      P(true);
                    } catch {
                      E("Partage le code " + code);
                    }
                  }}
                >
                  {copied ? "Lien copié !" : "Copier l’invitation"}
                </button>
                {error && <p>{error}</p>}
                {host ? (
                  <button
                    disabled={room.players.length < 2}
                    className="cta"
                    onClick={() => a.socket.send('{"start":true}')}
                  >
                    {room.players.length < 2
                      ? "En attente d’un pilote"
                      : "Lancer la course"}
                  </button>
                ) : (
                  <p>En attente du départ donné par l’hôte…</p>
                )}
              </>
            )}
            {view === "help" && (
              <>
                <p>
                  Accélération automatique. Braque avec ← → ou Q/D. Freine avec
                  ↓ ou S avant les épingles. Freiner en tournant déclenche une
                  dérive qui recharge le nitro (Espace).
                </p>
                <p>
                  Les contacts peuvent te déporter. Évite les glissières et
                  obstacles. À zéro de résistance, tu repars au ralenti en
                  sprint ou tu es éliminé en survie.
                </p>
                <p>
                  Traverse les balises colorées pour stocker jusqu’à trois
                  pouvoirs. Appuie sur 1, 2, 3 ou touche une case pour la
                  consommer.
                </p>
                {[
                  "Vise le rival devant toi",
                  "Laisse un piège derrière toi",
                  "Repousse les pilotes dans un rayon de 23 m",
                  "Bloque les dégâts pendant 4 s",
                  "Accélère pendant 2,6 s",
                ].map((desc, i) => (
                  <div className="line" key={i}>
                    <span style={{ color: hues[i] }}>
                      {symbols[i]} {powers[i]}
                    </span>
                    {desc}
                  </div>
                ))}
                <button className="cta" onClick={() => home()}>
                  Compris
                </button>
              </>
            )}
            {view === "pause" && (
              <>
                <button className="cta" onClick={pause}>
                  Reprendre
                </button>
                <button className="cta alt" onClick={() => home()}>
                  Quitter
                </button>
              </>
            )}
            {view === "result" && a.state && (
              <>
                {ranking(a.state).map((p, i) => (
                  <div className="line" key={p.id}>
                    <span style={{ color: paints[p.color] }}>{i + 1}.</span>{" "}
                    {p.name}
                    {p.id === a.id ? " (toi)" : ""}
                    <b>
                      {p.done
                        ? fmt(p.done)
                        : survival
                          ? "En piste"
                          : Math.floor(p.z) + " m"}
                    </b>
                  </div>
                ))}
                <button
                  className="cta"
                  onClick={() => {
                    if (a.socket) {
                      a.previous = null;
                      a.state = null;
                      V("room");
                    } else run();
                  }}
                >
                  {a.socket ? "Retour au salon" : "Rejouer"}
                </button>
                <button className="cta alt" onClick={() => home()}>
                  Accueil
                </button>
              </>
            )}
          </article>
        </div>
      )}
    </main>
  );
}
