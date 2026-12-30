"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { garage, paints, tracks } from "../game/race.mjs";
import { Client, store } from "../game/client.mjs";
import { CircuitPicker } from "./Circuit";
import Garage from "./Garage";
import Hud from "./Hud";
import { Icon } from "./Icon";
import {
  Help,
  Multi,
  Options,
  Panel,
  Pause,
  Result,
  Room,
  Solo,
} from "./Panels";

const CODE = /^[A-Z0-9]{6}$/;
const NO_GL =
  "WebGL 2 indisponible. Active l’accélération graphique du navigateur puis recharge la page.";

// Suit une condition CSS, par exemple l’orientation de l’écran.
function useMedia(query) {
  const [on, set] = useState(false);
  useEffect(() => {
    const m = matchMedia(query),
      update = () => set(m.matches);
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, [query]);
  return on;
}

export default function Game() {
  const canvas = useRef(),
    hurt = useRef(),
    ref = useRef(null),
    [client, setClient] = useState(null);
  const [view, setView] = useState("home"),
    [track, setTrack] = useState(0),
    [color, setColor] = useState(0),
    [kind, setKind] = useState(0),
    [aid, setAid] = useState(2),
    [feel, setFeel] = useState(0),
    [name, setName] = useState(""),
    [code, setCode] = useState(""),
    [room, setRoom] = useState(null),
    [hud, setHud] = useState(null),
    [survival, setSurvival] = useState(false),
    [level, setLevel] = useState(0),
    [error, setError] = useState(""),
    [status, setStatus] = useState("ok"),
    [sound, setSound] = useState(true),
    [music, setMusic] = useState(true),
    [vibrate, setVibrate] = useState(true),
    [copied, setCopied] = useState(false),
    [loading, setLoading] = useState(true);

  const coarse = useMedia("(pointer: coarse)"),
    turned = useMedia("(pointer: coarse) and (orientation: portrait)"),
    [finger, setFinger] = useState(false),
    touch = coarse || finger;

  useEffect(() => {
    const surface = canvas.current,
      noGL = () => setError(NO_GL);
    surface.addEventListener("nogl", noGL);
    const c = new Client(surface, {
      view: (v) => {
        if (v === "race" || v === "home") setHud(null);
        setView(v);
      },
      hud: setHud,
      lobby: (data) => {
        setRoom(data);
        setTrack(data.track);
        setSurvival(data.survival);
      },
      error: setError,
      status: setStatus,
      loading: setLoading,
      flash: (power) =>
        hurt.current?.animate(
          [{ opacity: 0.25 + power * 0.65 }, { opacity: 0 }],
          {
            duration: 260 + power * 420,
            easing: "ease-out",
          },
        ),
    });
    ref.current = c;
    setClient(c);
    setName(store.get("pilot", ""));
    setLevel(store.get("level", 0));
    setSound(c.sound.on);
    setMusic(c.sound.music);
    setVibrate(c.vibrate);
    const paint = store.get("paint", 0);
    if (paint >= 0 && paint < 6) setColor((c.color = paint));
    const car = store.get("car", 0);
    if (garage[car]) setKind((c.kind = car));
    setAid(c.aid);
    setFeel(c.feel);
    const invite = new URLSearchParams(location.search).get("room");
    if (CODE.test(invite)) {
      setCode(invite);
      setView("multi");
    }
    const first = (e) => {
      if (e.pointerType === "touch") setFinger(true);
      c.sound.unlock();
    };
    addEventListener("pointerdown", first);
    return () => {
      surface.removeEventListener("nogl", noGL);
      removeEventListener("pointerdown", first);
      c.destroy();
    };
  }, []);

  useEffect(() => {
    if (!client) return;
    client.garage = view === "garage";
    client.calm = !["home", "race", "garage"].includes(view);
  }, [client, view]);

  const change = useCallback((n) => {
    setTrack((t) => {
      const next = (t + n + tracks.length) % tracks.length;
      if (ref.current) ref.current.track = next;
      return next;
    });
  }, []);
  const open = (v) => {
    setError("");
    setView(v);
  };
  const home = () => {
    client.quit();
    setRoom(null);
    setError("");
    setCopied(false);
    setCode("");
    history.replaceState(null, "", location.pathname);
  };
  function pilotName() {
    const n = name.trim() || "Pilote " + Math.floor(100 + Math.random() * 900);
    setName(n);
    store.set("pilot", n);
    return n;
  }
  function run() {
    if (canvas.current.failed) return (setError(NO_GL), setView("home"));
    client.immerse();
    client.solo(pilotName(), track, survival, level);
  }
  function connect(create) {
    if (canvas.current.failed) return (setError(NO_GL), setView("home"));
    const key = create
      ? Array.from(
          crypto.getRandomValues(new Uint8Array(6)),
          (x) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[x % 32],
        ).join("")
      : code;
    if (!CODE.test(key)) return setError("Entre les 6 caractères du salon.");
    const url =
      process.env.NEXT_PUBLIC_GAME_URL ||
      (process.env.NODE_ENV === "development"
        ? "ws://" + location.hostname + ":8787"
        : "");
    if (!url)
      return setError(
        "Serveur absent. Configure NEXT_PUBLIC_GAME_URL comme indiqué dans le README.",
      );
    client.immerse();
    setError("");
    setCode(key);
    setView("wait");
    client.join(url.replace(/\/$/, "") + "/" + key, {
      create,
      name: pilotName(),
      track,
      color,
      survival,
      ...client.setup,
    });
  }
  async function invite() {
    const url = location.origin + "/?room=" + code;
    try {
      if (touch && navigator.share)
        await navigator.share({
          title: "RUSH 237",
          text: "Rejoins ma course, code " + code,
          url,
        });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch (e) {
      if (e?.name !== "AbortError") setError("Partage le code " + code);
    }
  }
  // Quand le jeu est pivoté, le clavier du téléphone resterait de travers :
  // on passe par la boîte de saisie du navigateur.
  const typed = (label, value, set) =>
    turned
      ? {
          readOnly: true,
          onClick: () => {
            const text = window.prompt(label, value);
            if (text !== null) set(text);
          },
        }
      : { onChange: (e) => set(e.target.value) };

  const toggle = (set, apply) => (on) => {
    set(on);
    apply.call(client, on);
  };
  const drive = {
    aid,
    feel,
    tune: (key, value) => {
      client.tune(key, value);
      (key === "aid" ? setAid : setFeel)(value);
    },
  };
  const switches = client && [
    ["Sons", sound, toggle(setSound, client.setSound)],
    ["Musique", music, toggle(setMusic, client.setMusic)],
    ["Vibrations", vibrate, toggle(setVibrate, client.setVibrate)],
  ];
  const chooseLevel = (n) => {
    setLevel(n);
    store.set("level", n);
  };
  const shared = { track, change, survival, setSurvival, error, close: home };

  return (
    <main className={view === "race" ? "racing" : ""}>
      <canvas ref={canvas} />
      <div className="hurt" ref={hurt} />
      {loading && !error && (
        <div className="loading">Chargement du circuit…</div>
      )}

      {view === "home" && (
        <>
          <div className="fade" />
          <header className="bar-top">
            <strong>
              <i /> 237 Racing Club
            </strong>
            <nav>
              <button aria-label="Réglages" onClick={() => open("options")}>
                <Icon i="gear" />
              </button>
              <button onClick={() => open("help")}>
                <Icon i="help" /> Règles
              </button>
            </nav>
          </header>
          <section className="hero">
            <small className="eyebrow">Cameroun / Street combat</small>
            <h1>
              RUSH<span>237</span>
            </h1>
            <div className="menu">
              <input
                maxLength={14}
                placeholder="Ton pseudo"
                aria-label="Ton pseudo"
                autoComplete="off"
                value={name}
                {...typed("Ton pseudo", name, (v) => setName(v.slice(0, 14)))}
              />
              <button className="pick" onClick={() => open("garage")}>
                <i style={{ background: paints[color] }} />
                {garage[kind].name}
                <small>Garage</small>
                <Icon i="next" />
              </button>
              <button className="cta" onClick={() => open("solo")}>
                <Icon i="play" />
                Jouer en solo
                <Icon i="next" />
              </button>
              <button className="cta alt" onClick={() => open("multi")}>
                <Icon i="group" />
                Multijoueur
                <Icon i="next" />
              </button>
              {error && <p className="error">{error}</p>}
            </div>
          </section>
          <footer>
            <CircuitPicker track={track} change={change} />
          </footer>
          {turned && (
            <div className="tilt">
              <Icon i="turn" /> Tourne ton téléphone
            </div>
          )}
        </>
      )}

      {view === "garage" && (
        <Garage
          kind={kind}
          setKind={(k) => {
            setKind((client.kind = k));
            store.set("car", k);
          }}
          color={color}
          setColor={(i) => {
            setColor((client.color = i));
            store.set("paint", i);
          }}
          close={() => open("home")}
        />
      )}

      {view === "race" && hud && (
        <Hud
          hud={hud}
          client={client}
          touch={touch}
          sound={sound}
          setSound={toggle(setSound, client.setSound)}
          status={status}
          skip={() => client.skip()}
          quit={home}
        />
      )}
      {view === "solo" && (
        <Solo {...shared} level={level} setLevel={chooseLevel} run={run} />
      )}
      {view === "multi" && (
        <Multi
          {...shared}
          code={code}
          setCode={setCode}
          typed={typed}
          connect={connect}
        />
      )}
      {view === "wait" && (
        <Panel title="Connexion…" close={home}>
          <section>
            <p>On rejoint le salon {code}.</p>
          </section>
        </Panel>
      )}
      {view === "room" && room && (
        <Room
          room={room}
          code={code}
          me={client.link?.id}
          change={(n) =>
            client.link.send({
              set: { track: (room.track + n + tracks.length) % tracks.length },
            })
          }
          setSurvival={(s) => client.link.send({ set: { survival: s } })}
          invite={invite}
          copied={copied}
          begin={() => client.link.send({ start: true })}
          error={error}
          close={home}
        />
      )}
      {view === "help" && <Help touch={touch} close={() => open("home")} />}
      {view === "options" && switches && (
        <Panel title="Réglages" close={() => open("home")}>
          <section>
            <Options drive={drive} switches={switches} />
          </section>
          <section>
            <p>
              Assistée : la voiture suit la route, tu choisis ta voie. Libre :
              tu tiens chaque virage toi-même.
            </p>
            <p>Les vibrations fonctionnent sur Android, pas sur iPhone.</p>
            <button className="cta" onClick={() => open("home")}>
              Terminé
            </button>
          </section>
        </Panel>
      )}
      {view === "pause" && switches && (
        <Pause
          drive={drive}
          switches={switches}
          resume={() => client.pause()}
          restart={run}
          quit={home}
        />
      )}
      {view === "result" && client?.state && (
        <Result
          state={client.state}
          me={client.id}
          outcome={client.outcome}
          online={!!client.link}
          again={() => (client.link ? client.backToRoom() : run())}
          close={home}
        />
      )}
    </main>
  );
}
