import { useEffect, useRef } from "react";
import { hues, powers } from "../game/race.mjs";
import { PowerIcon } from "./Icon";

// Les trois pouvoirs, au centre, à portée des deux pouces.
export function Loadout({ hud, fire }) {
  return (
    <div className="loadout">
      {[0, 1, 2].map((i) => {
        const p = hud.stock[i],
          full = p != null;
        return (
          <button
            key={i}
            data-act={"fire" + i}
            className={full ? "full" : ""}
            style={{ "--col": hues[p] || "#bcbed1" }}
            disabled={!full || hud.cd > 0}
            aria-label={full ? powers[p] : "Case vide"}
            onPointerDown={(e) => e.pointerType === "mouse" && fire(i)}
          >
            <small>{i + 1}</small>
            {full && <PowerIcon p={p} />}
            <span>{full ? powers[p] : ""}</span>
          </button>
        );
      })}
    </div>
  );
}

// Pilotage à deux pouces : gauche sous le pouce gauche, droite sous le droit.
// Le doigt peut glisser d’une commande à l’autre sans être levé.
export function Controls({ client, hud, children }) {
  const zone = useRef();
  useEffect(() => {
    const el = zone.current,
      held = new Map();
    const paint = () => {
      const on = new Set(held.values());
      for (const b of el.querySelectorAll("[data-act]"))
        b.classList.toggle("held", on.has(b.dataset.act));
    };
    const under = (e) =>
      document.elementFromPoint(e.clientX, e.clientY)?.closest?.("[data-act]")
        ?.dataset.act;
    const down = (e) => {
      if (e.pointerType === "mouse" && e.button) return;
      const act = under(e);
      if (!act) return;
      e.preventDefault();
      held.set(e.pointerId, act);
      client.touch(e.pointerId, act);
      paint();
    };
    const move = (e) => {
      if (!held.has(e.pointerId)) return;
      const act = under(e);
      if (!act || act.startsWith("fire") || act === held.get(e.pointerId))
        return;
      held.set(e.pointerId, act);
      client.touch(e.pointerId, act);
      paint();
    };
    const up = (e) => {
      if (!held.delete(e.pointerId)) return;
      client.touch(e.pointerId, null);
      paint();
    };
    // Bloque le défilement, le zoom et le retour arrière par glissement.
    const stop = (e) => e.cancelable && e.preventDefault();
    el.addEventListener("pointerdown", down);
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    el.addEventListener("touchstart", stop, { passive: false });
    el.addEventListener("contextmenu", stop);
    return () => {
      el.removeEventListener("pointerdown", down);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      el.removeEventListener("touchstart", stop);
      el.removeEventListener("contextmenu", stop);
      for (const id of held.keys()) client.touch(id, null);
    };
  }, [client]);
  return (
    <div className="controls" ref={zone}>
      <div className="zone left" data-act="left">
        <b aria-label="Gauche">
          <svg viewBox="0 0 24 24">
            <path d="M15.5 4 7 12l8.5 8" />
          </svg>
        </b>
      </div>
      <div className="zone right" data-act="right">
        <b aria-label="Droite">
          <svg viewBox="0 0 24 24">
            <path d="M8.5 4 17 12l-8.5 8" />
          </svg>
        </b>
      </div>
      <div className="pedal brake" data-act="brake">
        Frein
      </div>
      <div
        className="pedal nitro"
        data-act="nitro"
        style={{ "--fill": hud.boost + "%" }}
      >
        Nitro
      </div>
      {children}
    </div>
  );
}
