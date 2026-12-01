import { terminateProcess } from "../server/platform";

const children = [
  Bun.spawn(["bun", "server/index.ts"], {
    stdout: "inherit",
    stderr: "inherit",
  }),
  Bun.spawn(["bun", "node_modules/vite/bin/vite.js"], {
    stdout: "inherit",
    stderr: "inherit",
  }),
];

let shutdown: Promise<void> | undefined;

function stop() {
  shutdown ??= (async () => {
    for (const child of children) {
      terminateProcess(child, false);
    }
    const timeout = setTimeout(() => {
      for (const child of children) {
        terminateProcess(child, true);
      }
    }, 2000);
    try {
      await Promise.all(children.map((child) => child.exited));
    } finally {
      clearTimeout(timeout);
    }
  })();
  return shutdown;
}

process.once("SIGINT", () => void stop());
process.once("SIGTERM", () => void stop());
const exitCode = await Promise.race(children.map((child) => child.exited));
await stop();
process.exitCode = exitCode;
