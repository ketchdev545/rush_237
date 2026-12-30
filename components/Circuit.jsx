import { forks, node, paints, paths, places, tracks } from "../game/race.mjs";
import { Icon } from "./Icon";

const dots = (list) =>
  list
    .filter((_, i) => i % 6 === 0 || i === list.length - 1)
    .map((p) => p.x.toFixed(1) + "," + (-p.y).toFixed(1))
    .join(" ");
// Tronçons de route simple, puis les deux voies de chaque division.
const outlines = paths.map((path, t) => {
  const lines = [];
  let last = 0;
  for (const f of forks[t]) {
    lines.push(
      dots(path.slice(last, f.from + 1)),
      dots(f.roads[1]),
      dots(f.roads[2]),
    );
    last = f.to;
  }
  lines.push(dots([...path.slice(last), path[0]]));
  return lines;
});

// Tracé du circuit, avec les voitures pendant la course.
export function CircuitMap({ track, cars = [], me }) {
  const path = paths[track],
    line = path[0];
  return (
    <svg className="map" viewBox="-365 -365 730 730" aria-hidden="true">
      {[
        ["#0008", 36],
        ["#fffc", 14],
      ].map(([color, width]) =>
        outlines[track].map((points, i) => (
          <polyline
            key={color + i}
            points={points}
            fill="none"
            stroke={color}
            strokeWidth={width}
          />
        )),
      )}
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
          const p = node(track, c.z, c.road),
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
        <small>{places[track]}</small>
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
