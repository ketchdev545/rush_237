import { garage, paints } from "../game/race.mjs";
import { Icon } from "./Icon";

const notes = [
  "Équilibrée, à l’aise partout.",
  "Facile à placer, reprend vite.",
  "Encaisse les chocs et bouscule les autres.",
  "La plus rapide, mais fragile.",
  "Lourd et presque indestructible.",
  "Légère et nerveuse, démarre fort.",
];
// Ramène chaque qualité sur une échelle de 0 à 100 parmi les voitures.
const scale = (key) => {
  const list = garage.map((c) => c[key]),
    low = Math.min(...list),
    high = Math.max(...list);
  return (c) => 25 + (75 * (c[key] - low)) / (high - low);
};
const stats = [
  ["Vitesse", scale("speed")],
  ["Reprise", scale("accel")],
  ["Direction", scale("turn")],
  ["Solidité", scale("armor")],
];

// Choix de la voiture : elle tourne en 3D à droite du panneau.
export default function Garage({ kind, setKind, color, setColor, close }) {
  const car = garage[kind],
    move = (n) => setKind((kind + n + garage.length) % garage.length);
  return (
    <>
      <div className="fade" />
      <section className="garage">
        <header>
          <button aria-label="Voiture précédente" onClick={() => move(-1)}>
            <Icon i="back" />
          </button>
          <div>
            <small>
              {car.type} • {kind + 1}/{garage.length}
            </small>
            <h2>{car.name}</h2>
          </div>
          <button aria-label="Voiture suivante" onClick={() => move(1)}>
            <Icon i="next" />
          </button>
        </header>
        <p>{notes[kind]}</p>
        <div className="stats">
          {stats.map(([label, value]) => (
            <div key={label}>
              <span>{label}</span>
              <i>
                <b style={{ width: value(car) + "%" }} />
              </i>
            </div>
          ))}
        </div>
        <div className="paints">
          {paints.slice(0, 6).map((p, i) => (
            <button
              key={p}
              aria-label={"Peinture " + (i + 1)}
              aria-pressed={color === i}
              className={color === i ? "chosen" : ""}
              style={{ "--paint": p }}
              onClick={() => setColor(i)}
            />
          ))}
        </div>
        <button className="cta" onClick={close}>
          Choisir cette voiture
        </button>
      </section>
    </>
  );
}
