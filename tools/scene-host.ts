import { existsSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

export const MOTION_ROOT = resolve(import.meta.dir, "..");
const isWindows = process.platform === "win32";

function isWithinRoot(root: string, candidate: string) {
  const prefix = root.endsWith(sep) ? root : `${root}${sep}`;
  return isWindows
    ? candidate.toLowerCase().startsWith(prefix.toLowerCase())
    : candidate.startsWith(prefix);
}

export interface SceneSpec {
  scene: string;
  width: number;
  height: number;
  fps: number;
  duration: number;
}

export async function loadSceneSpec(scene: string): Promise<SceneSpec> {
  if (!scene || !/^[a-z\d-]+$/i.test(scene)) {
    throw new Error(`Cena inválida: ${scene || "(vazio)"}`);
  }
  const corePath = join(MOTION_ROOT, "scenes", scene, "core.js");
  if (!existsSync(corePath)) {
    throw new Error(`Cena não encontrada: scenes/${scene}/core.js`);
  }
  const mod = (await import(pathToFileURL(corePath).href)) as {
    DUR?: number;
    FPS?: number;
    S?: number;
    W?: number;
    H?: number;
  };
  const width = mod.W ?? mod.S ?? 0;
  const height = mod.H ?? mod.S ?? 0;
  const fps = mod.FPS ?? 0;
  const duration = mod.DUR ?? 0;

  if (
    ![width, height].every(
      (size) =>
        Number.isSafeInteger(size) && size >= 64 && size <= 7680 && size % 2 === 0,
    )
  ) {
    throw new Error(
      "A resolução deve ter dimensões pares entre 64 e 7680 pixels.",
    );
  }
  if (!Number.isFinite(fps) || fps <= 0 || !Number.isFinite(duration) || duration <= 0) {
    throw new Error("A cena precisa exportar FPS e DUR válidos em core.js.");
  }

  return { scene, width, height, fps, duration };
}

function serveStatic(req: Request): Response {
  const url = new URL(req.url);
  const relative = decodeURIComponent(url.pathname).replace(/^\/+/, "");
  const path = resolve(MOTION_ROOT, relative);
  if (!isWithinRoot(MOTION_ROOT, path)) {
    return new Response("Caminho inválido.", { status: 400 });
  }
  return new Response(Bun.file(path));
}

export function startSceneServer<T = undefined>(options?: {
  upgradeFrameStream?: (req: Request, server: Bun.Server<T>) => Response | undefined;
  websocket?: Bun.WebSocketHandler<T>;
}) {
  if (options?.websocket) {
    return Bun.serve<T>({
      hostname: "127.0.0.1",
      port: 0,
      idleTimeout: 60,
      fetch(req, server) {
        const url = new URL(req.url);
        if (url.pathname === "/__frames" && options.upgradeFrameStream) {
          return options.upgradeFrameStream(req, server);
        }
        return serveStatic(req);
      },
      websocket: options.websocket,
    });
  }

  return Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    idleTimeout: 60,
    fetch: serveStatic,
  });
}
