import { spawn } from "node:child_process";
process.env.RUSH_DEV = "1";
const { listen } = await import("./server.mjs");
listen(8787);
const child = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "dev", ...process.argv.slice(2)],
  { stdio: "inherit" },
);
child.on("exit", (code) => process.exit(code ?? 0));
