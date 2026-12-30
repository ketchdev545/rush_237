import { laps, lap } from "../game/race.mjs";
import { CircuitMap } from "./Circuit";
import { Controls, Loadout } from "./Controls";
import { Icon } from "./Icon";

export const clock = (t) => {
  const s = Math.max(0, t),
    m = Math.floor(s / 60);
  return m + ":" + (s % 60).toFixed(2).padStart(5, "0");
};

function banner(h) {
  if (h.hold > 0) return Math.ceil(h.hold / 0.5);
  if (h.t < 0) return Math.ceil(-h.t);
  if (h.t < 0.8) return "GO !";
  if (h.done)
    return h.survival
      ? "Éliminé"
      : h.pos === 1
        ? "Victoire !"
        : h.pos + "e à l’arrivée";
  return "";
}

export default function Hud({
  hud,
  client,
  touch,
  sound,
  setSound,
  status,
  skip,
  quit,
}) {
  const big = banner(hud),
    turn = Math.min(laps, Math.max(1, 1 + Math.floor(hud.z / lap))),
    hot = hud.survival && hud.t > 45 && !hud.done,
    state = hud.drift
      ? "Dérapage"
      : hud.nitro
        ? "Nitro"
        : hud.draft > 0.5
          ? "Aspiration"
          : hot
            ? "Surchauffe"
            : "";
  const slots = (
    <Loadout hud={hud} fire={(i) => client.touch("mouse", "fire" + i)} />
  );
  return (
    <div className={"hud" + (touch ? " touch" : "")}>
      <div className={"streaks" + (hud.nitro ? " on" : "")} />
      <div className={"danger" + (hud.hp < 28 && !hud.done ? " on" : "")} />

      <div className="score">
        <div className="rank">
          {hud.pos}
          <em>/{hud.total}</em>
        </div>
        <div className="info">
          {!hud.survival && (
            <div>
              Tour {turn}/{laps}
            </div>
          )}
          <div>{clock(hud.t)}</div>
        </div>
      </div>

      <div className="meters">
        <div className="speed">
          {Math.round(hud.v * 3.6)}
          <em>km/h</em>
        </div>
        <div
          className={"bar life" + (hud.hp < 28 ? " low" : "")}
          role="meter"
          aria-label="État"
          aria-valuenow={Math.round(hud.hp)}
        >
          <i style={{ width: hud.hp + "%" }} />
          <span>État</span>
        </div>
        <div
          className="bar boost"
          role="meter"
          aria-label="Nitro"
          aria-valuenow={Math.round(hud.boost)}
        >
          <i style={{ width: hud.boost + "%" }} />
          <span>Nitro</span>
        </div>
      </div>

      <div className="top">
        <button
          aria-label={sound ? "Couper le son" : "Activer le son"}
          onClick={() => setSound(!sound)}
        >
          <Icon i={sound ? "sound" : "mute"} />
        </button>
        <button
          aria-label={hud.online ? "Quitter" : "Pause"}
          onClick={hud.online ? quit : () => client.pause()}
        >
          <Icon i={hud.online ? "exit" : "pause"} />
        </button>
      </div>
      <div className="radar">
        <CircuitMap track={hud.track} cars={hud.cars} me={hud.id} />
      </div>

      {/* Une seule colonne de messages : ils ne se chevauchent jamais. */}
      <div className="messages" aria-live="polite">
        {status === "lost" && <div className="alert">Reconnexion…</div>}
        {hud.missile && <div className="alert">Fusée derrière toi !</div>}
        {big !== "" ? (
          <div className="banner" key={big}>
            {big}
          </div>
        ) : hud.flash > 0 ? (
          <div className="notice">{hud.notice}</div>
        ) : (
          state && <div className="notice soft">{state}</div>
        )}
        {hud.done > 0 && (
          <>
            {!hud.survival && <div className="notice">{clock(hud.done)}</div>}
            {hud.online ? (
              <div className="notice soft">Tu suis la course</div>
            ) : (
              <button className="cta" onClick={skip}>
                Voir le classement
              </button>
            )}
          </>
        )}
      </div>

      {hud.done > 0 ? null : touch ? (
        <Controls client={client} hud={hud}>
          {slots}
        </Controls>
      ) : (
        slots
      )}
    </div>
  );
}
