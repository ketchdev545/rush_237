import { powerIcons } from "../game/icons.mjs";

const icons = {
  sound: "M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14",
  mute: "M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6",
  help: "M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1 M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0",
  play: "M6 4l13 8-13 8z",
  pause: "M8 5v14M16 5v14",
  group:
    "M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M1 21v-2q0-5 7-5t7 5v2 M16 4q7 4 0 8m2 3q5 1 4 6",
  next: "M9 5l7 7-7 7",
  back: "M15 5l-7 7 7 7",
  close: "M5 5l14 14m0-14L5 19",
  gear: "M4 7h9m5 0h2M4 17h2m5 0h9 M18 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0 M11 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0",
  exit: "M14 4h5v16h-5 M10 8l-4 4 4 4 M6 12h9",
  turn: "M8 3h8v12H8z M3 14a9 9 0 0 0 8 7m0 0-2.5-2.5M11 21l-2.5 1.5",
  medal: "M8 3l4 6 4-6 M17 15a5 5 0 1 1-10 0 5 5 0 1 1 10 0",
};

export function Icon({ i, size = 23 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={i === "play" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[i]} />
    </svg>
  );
}
export function PowerIcon({ p, size = 26 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d={powerIcons[p]} />
    </svg>
  );
}
