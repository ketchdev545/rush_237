import { WebSocketServer } from "ws";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { Room } from "./game/room.mjs";

const MAX_CLIENTS = 400;

export function listen(port) {
  const rooms = new Map();
  const http = createServer((req, res) => res.end("Rush 237 OK"));
  const wss = new WebSocketServer({
    server: http,
    maxPayload: 1024,
    perMessageDeflate: false,
  });
  wss.on("connection", (ws, req) => {
    const code = req.url.split("/")[1];
    if (
      wss.clients.size > MAX_CLIENTS ||
      !/^[A-Z0-9]{6}$/.test(code) ||
      (process.env.GAME_ORIGIN &&
        req.headers.origin !== process.env.GAME_ORIGIN)
    )
      return ws.close();
    ws.id = randomUUID();
    ws.alive = true;
    ws.on("pong", () => (ws.alive = true));
    ws.on("error", () => ws.terminate());
    let room = rooms.get(code);
    if (!room) {
      room = new Room(() => {
        if (rooms.get(code) === room) rooms.delete(code);
      });
      rooms.set(code, room);
    }
    // Une connexion qui ne rejoint aucun salon est fermée.
    const idle = setTimeout(() => {
      if (!room.links.has(ws.id)) ws.close();
    }, 10000);
    ws.on("message", (data) => room.message(ws, data.toString()));
    ws.on("close", () => {
      clearTimeout(idle);
      room.drop(ws.id);
    });
  });
  setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) ws.terminate();
      else {
        ws.alive = false;
        ws.ping();
      }
    }
  }, 10000).unref();
  // Port déjà pris : le solo reste jouable, seul le multijoueur manque.
  const busy = (error) => {
    if (error.code !== "EADDRINUSE") throw error;
    console.error(
      `Port ${port} déjà utilisé : ferme l’autre serveur Rush 237 pour jouer en ligne.`,
    );
    if (!process.env.RUSH_DEV) process.exit(1);
  };
  http.on("error", busy);
  wss.on("error", () => {});
  http.listen(port, () => console.log("Rush 237 • WebSocket", port));
  return { http, wss, rooms };
}
if (!process.env.RUSH_DEV) listen(process.env.PORT || 8787);
