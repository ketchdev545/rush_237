import { paths, paints, tracks, wrap } from "../game/race.mjs";
import { Icon } from "./Icon";

const outlines = paths.map((points) =>
  points
    .filter((_, i) => !(i % 8))
    .map((p) => p.x.toFixed(1) + "," + (-p.y).toFixed(1))
    .join(" "),
);

// Tracé du circuit, avec les voitures pendant la course.
export function CircuitMap({ track, cars = [], me }) {
  const path = paths[track],
    line = path[0];
  return (
    <svg className="map" viewBox="-355 -355 710 710" aria-hidden="true">
      <polygon
        points={outlines[track]}
        fill="none"
        stroke="#0008"
        strokeWidth="38"
      />
      <polygon
        points={outlines[track]}
        fill="none"
        stroke="#fffc"
        strokeWidth="17"
      />
      <circle
        cx={line.x}
        cy={-line.y}
        r="17"
        fill="#0a081a"
        stroke="#fff"
        strokeWidth="9"
      />
      {[...cars]
        .sort((a, b) => (a.id === me) - (b.id === me))
        .map((c) => {
          const p = path[wrap(Math.floor(c.z))],
            mine = c.id === me;
          return (
            <circle
              key={c.id}
              cx={p.x}
              cy={-p.y}
              r={mine ? 36 : 24}
              fill={paints[c.color]}
              stroke={mine ? "#fff" : "#0a081a"}
              strokeWidth={mine ? 11 : 7}
            />
          );
        })}
    </svg>
  );
}

export function CircuitPicker({ track, change, map }) {
  return (
    <div className="route">
      {change && (
        <button aria-label="Circuit précédent" onClick={() => change(-1)}>
          <Icon i="back" />
        </button>
      )}
      {map && <CircuitMap track={track} />}
      <div>
        <small>
          Circuit {track + 1} / {tracks.length}
        </small>
        {tracks[track]}
      </div>
      {change && (
        <button aria-label="Circuit suivant" onClick={() => change(1)}>
          <Icon i="next" />
        </button>
      )}
    </div>
  );
}
