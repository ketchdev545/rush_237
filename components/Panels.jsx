import {
  aids,
  feels,
  garage,
  hues,
  levels,
  paints,
  powers,
  ranking,
} from "../game/race.mjs";
import { store } from "../game/client.mjs";
import { CircuitPicker } from "./Circuit";
import { clock } from "./Hud";
import { Icon, PowerIcon } from "./Icon";

export function Panel({ title, tag, close, closeLabel = "Fermer", children }) {
  return (
    <div className="overlay">
      <article>
        <header>
          <h2>{title}</h2>
          <small>{tag}</small>
          <button aria-label={closeLabel} className="close" onClick={close}>
            <Icon i="close" />
          </button>
        </header>
        <div className="cols">{children}</div>
      </article>
    </div>
  );
}

export function Tabs({ list, value, set, label }) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {list.map((n, i) => (
        <button
          key={n}
          className={value === i ? "on" : ""}
          aria-pressed={value === i}
          onClick={() => set(i)}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

const Medal = ({ value }) =>
  value > 0 && (
    <span className={"medal m" + value}>
      <Icon i="medal" size={20} /> {["", "Bronze", "Argent", "Or"][value]}
    </span>
  );

const modes = ["Sprint", "Survie"];
const pitch = [
  "Deux tours, 3,2 km. Une voiture détruite repart après réparation.",
  "Le dernier en piste gagne. La vitesse monte, les dégâts sont définitifs.",
];

export function Solo({
  track,
  change,
  survival,
  setSurvival,
  level,
  setLevel,
  run,
  close,
}) {
  const best = store.get((survival ? "survie" : "chrono") + track, null),
    cup = store.get(`medal${+survival}${track}${level}`, 0);
  return (
    <Panel title="Course solo" close={close}>
      <section>
        <Tabs
          label="Mode"
          list={modes}
          value={+survival}
          set={(i) => setSurvival(!!i)}
        />
        <Tabs
          label="Difficulté"
          list={levels.map((l) => l.name)}
          value={level}
          set={setLevel}
        />
        <p>{pitch[+survival]}</p>
      </section>
      <section>
        <CircuitPicker track={track} change={change} map />
        <p className="record">
          {best !== null
            ? "Record " + clock(best)
            : "Aucun record sur ce circuit"}{" "}
          <Medal value={cup} />
        </p>
        <button className="cta" onClick={run}>
          <Icon i="play" /> Prendre le départ
        </button>
      </section>
    </Panel>
  );
}

export function Multi({
  track,
  change,
  survival,
  setSurvival,
  code,
  setCode,
  typed,
  connect,
  error,
  close,
}) {
  return (
    <Panel title="Multijoueur" close={close}>
      <section>
        <Tabs
          label="Mode"
          list={modes}
          value={+survival}
          set={(i) => setSurvival(!!i)}
        />
        <CircuitPicker track={track} change={change} map />
        <button className="cta" onClick={() => connect(true)}>
          Créer un salon
        </button>
      </section>
      <section>
        <p>Un ami t’attend ? Entre son code de six caractères.</p>
        <div className="row">
          <input
            aria-label="Code du salon"
            maxLength={6}
            placeholder="CODE"
            autoCapitalize="characters"
            autoComplete="off"
            value={code}
            {...typed("Code du salon", code, (v) =>
              setCode(v.toUpperCase().slice(0, 6)),
            )}
          />
          <button onClick={() => connect(false)}>Rejoindre</button>
        </div>
        {error && <p className="error">{error}</p>}
      </section>
    </Panel>
  );
}

export function Room({
  room,
  code,
  me,
  change,
  setSurvival,
  invite,
  copied,
  begin,
  error,
  close,
}) {
  const host = room.host === me,
    ready = room.players.filter((p) => !p.away).length > 1;
  return (
    <Panel
      title={"Salon " + code}
      tag={room.players.length + " / 8 pilotes"}
      close={close}
      closeLabel="Quitter le salon"
    >
      <section className="list">
        {room.players.map((p) => (
          <div className={"line" + (p.away ? " away" : "")} key={p.id}>
            <i style={{ background: paints[p.color] }} />
            {p.name}
            <em>{garage[p.kind]?.name}</em>
            <b>
              {p.away
                ? "Reconnexion…"
                : p.id === room.host
                  ? "Hôte"
                  : p.id === me
                    ? "Toi"
                    : ""}
            </b>
          </div>
        ))}
      </section>
      <section>
        {host ? (
          <Tabs
            label="Mode"
            list={modes}
            value={+room.survival}
            set={(i) => setSurvival(!!i)}
          />
        ) : (
          <p>Mode {modes[+room.survival]}</p>
        )}
        <CircuitPicker track={room.track} change={host ? change : null} map />
        {host ? (
          <button className="cta" disabled={!ready} onClick={begin}>
            {ready ? "Lancer la course" : "En attente d’un pilote"}
          </button>
        ) : (
          <p>L’hôte va donner le départ.</p>
        )}
        <button className="cta alt" onClick={invite}>
          {copied ? "Lien copié" : "Inviter un ami"}
        </button>
        {error && <p className="error">{error}</p>}
      </section>
    </Panel>
  );
}

export function Help({ touch, close }) {
  const rules = touch
    ? [
        [
          "‹ ›",
          "Un pouce de chaque côté pour tourner. L’accélération est automatique.",
        ],
        [
          "‹ + ›",
          "Les deux à la fois : la voiture dérape vers le premier côté pressé et recharge le nitro.",
        ],
        [
          "Frein",
          "Ralentit la voiture. Le pouce peut glisser d’un bouton à l’autre sans se lever.",
        ],
        ["Nitro", "Presse-le juste avant GO pour un départ canon."],
      ]
    : [
        ["← →", "Tourner (Q et D aussi). L’accélération est automatique."],
        [
          "↓ ou S",
          "Freiner. En tournant, la voiture dérape et recharge le nitro.",
        ],
        ["Espace", "Nitro. Presse-le juste avant GO pour un départ canon."],
        ["1 2 3", "Utiliser un pouvoir. Échap met en pause."],
      ];
  const effects = [
    "Poursuit le rival devant toi",
    "Laisse un piège derrière toi",
    "Repousse tout le monde à 23 m",
    "Bloque les dégâts 4 s",
    "Pousse fort pendant 2,6 s",
  ];
  return (
    <Panel title="Règles" close={close}>
      <section className="list">
        {rules.map(([k, text]) => (
          <div className="rule" key={k}>
            <kbd>{k}</kbd>
            <p>{text}</p>
          </div>
        ))}
        <p>
          Quand la route se divise, le panneau annonce ce que chaque voie
          apporte. Colle-toi derrière un rival pour profiter de l’aspiration.
        </p>
      </section>
      <section className="list">
        {effects.map((text, i) => (
          <div className="line" key={i}>
            <span style={{ color: hues[i] }}>
              <PowerIcon p={i} size={20} />
            </span>
            <strong style={{ color: hues[i] }}>{powers[i]}</strong>
            <b>{text}</b>
          </div>
        ))}
        <button className="cta" onClick={close}>
          Compris
        </button>
      </section>
    </Panel>
  );
}

// drive : { aid, feel, tune }, switches : [[nom, actif, changer], …].
export function Options({ drive, switches }) {
  return (
    <>
      <div className="field">
        <small>Aide à la conduite</small>
        <Tabs
          label="Aide à la conduite"
          list={aids.map((a) => a.name)}
          value={drive.aid}
          set={(i) => drive.tune("aid", i)}
        />
      </div>
      <div className="field">
        <small>Direction</small>
        <Tabs
          label="Direction"
          list={feels.map((f) => f.name)}
          value={drive.feel}
          set={(i) => drive.tune("feel", i)}
        />
      </div>
      <div className="field">
        <small>Son et vibrations</small>
        <div className="tabs">
          {switches.map(([label, on, set]) => (
            <button
              key={label}
              className={on ? "on" : ""}
              aria-pressed={on}
              onClick={() => set(!on)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

export function Pause({ drive, switches, resume, restart, quit }) {
  return (
    <Panel title="Pause" close={resume} closeLabel="Reprendre">
      <section>
        <Options drive={drive} switches={switches} />
      </section>
      <section>
        <button className="cta" onClick={resume}>
          <Icon i="play" /> Reprendre
        </button>
        <button className="cta alt" onClick={restart}>
          Recommencer
        </button>
        <button className="cta alt" onClick={quit}>
          Quitter la course
        </button>
      </section>
    </Panel>
  );
}

export function Result({ state, me, outcome, online, again, close }) {
  const list = ranking(state);
  return (
    <Panel
      title="Classement"
      tag={online ? "" : levels[state.level].name}
      close={close}
      closeLabel="Accueil"
    >
      <section className="list">
        {list.map((p, i) => (
          <div className={"line" + (p.id === me ? " me" : "")} key={p.id}>
            <i style={{ background: paints[p.color] }} />
            {i + 1}. {p.name}
            <b>
              {p.done
                ? clock(p.done)
                : state.survival
                  ? "En piste"
                  : Math.floor(p.z) + " m"}
            </b>
          </div>
        ))}
      </section>
      <section>
        {outcome && (
          <p className="outcome">
            <strong>
              {outcome.place === 1 ? "Victoire" : outcome.place + "e place"}
            </strong>
            <Medal value={outcome.medal} />
            {outcome.record && <span className="new">Nouveau record</span>}
          </p>
        )}
        <button className="cta" onClick={again}>
          {online ? "Retour au salon" : "Rejouer"}
        </button>
        <button className="cta alt" onClick={close}>
          Accueil
        </button>
      </section>
    </Panel>
  );
}
