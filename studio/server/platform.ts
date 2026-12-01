import { stat } from "node:fs/promises";
import { sep } from "node:path";
import { pathToFileURL } from "node:url";
import { HttpError } from "./files";

export const isWindows = process.platform === "win32";
export const nullDevice = isWindows ? "NUL" : "/dev/null";

export function isSamePath(left: string, right: string) {
  return isWindows
    ? left.toLowerCase() === right.toLowerCase()
    : left === right;
}

export function isWithinRoot(root: string, candidate: string) {
  const prefix = root.endsWith(sep) ? root : `${root}${sep}`;
  return isWindows
    ? candidate.toLowerCase().startsWith(prefix.toLowerCase())
    : candidate.startsWith(prefix);
}

export function terminateProcess(
  child: ReturnType<typeof Bun.spawn>,
  force = false,
) {
  if (child.exitCode !== null) {
    return;
  }
  if (isWindows) {
    child.kill();
    return;
  }
  child.kill(force ? "SIGKILL" : "SIGTERM");
}

export function createPlatform() {
  let clipboardOwner: ReturnType<typeof Bun.spawn> | undefined;

  function stopClipboardProcess() {
    if (clipboardOwner) {
      terminateProcess(clipboardOwner);
      clipboardOwner = undefined;
    }
  }

  async function openFolder(fullPath: string) {
    if (!(await stat(fullPath)).isDirectory()) {
      throw new HttpError(400, "Escolha uma pasta do projeto.");
    }

    if (isWindows) {
      const child = Bun.spawn(["explorer.exe", fullPath], {
        stdout: "ignore",
        stderr: "pipe",
      });
      const timeout = setTimeout(() => terminateProcess(child), 8000);
      try {
        await Promise.race([child.exited, Bun.sleep(1500)]);
        if (child.exitCode !== null && child.exitCode !== 0 && child.exitCode !== 1) {
          const detail = await new Response(child.stderr).text();
          throw new HttpError(
            503,
            `Não foi possível abrir a pasta. ${detail.slice(-300)}`,
          );
        }
      } finally {
        clearTimeout(timeout);
      }
      return;
    }

    const command = process.platform === "darwin" ? "open" : "xdg-open";
    if (!Bun.which(command)) {
      throw new HttpError(
        503,
        "O gerenciador de arquivos não está disponível nesta sessão.",
      );
    }

    const child = Bun.spawn([command, fullPath], {
      stdout: "ignore",
      stderr: "pipe",
    });
    const timeout = setTimeout(() => terminateProcess(child), 8000);
    try {
      const code = await child.exited;
      if (code !== 0) {
        const detail = await new Response(child.stderr).text();
        throw new HttpError(
          503,
          `Não foi possível abrir a pasta. ${detail.slice(-300)}`,
        );
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  async function copyFileToClipboard(fullPath: string) {
    if (isWindows) {
      const shell = Bun.which("powershell.exe") ?? Bun.which("pwsh.exe") ?? Bun.which("powershell");
      if (!shell) {
        throw new HttpError(
          503,
          "A cópia de arquivos no Windows precisa do PowerShell. Você pode baixar o original ou copiar seu caminho.",
        );
      }
      const child = Bun.spawn(
        [
          shell,
          "-NoProfile",
          "-NonInteractive",
          "-STA",
          "-Command",
          "Set-Clipboard -LiteralPath $env:MOTION_CLIPBOARD_PATH",
        ],
        {
          env: { ...process.env, MOTION_CLIPBOARD_PATH: fullPath },
          stdout: "ignore",
          stderr: "pipe",
        },
      );
      const timeout = setTimeout(() => terminateProcess(child, true), 8000);
      try {
        const code = await child.exited;
        if (code !== 0) {
          const detail = await new Response(child.stderr).text();
          throw new HttpError(
            503,
            `Não foi possível copiar o arquivo nesta sessão. ${detail.slice(-300)}`,
          );
        }
      } finally {
        clearTimeout(timeout);
      }
      return;
    }

    if (process.platform === "darwin") {
      if (!Bun.which("osascript")) {
        throw new HttpError(
          503,
          "A cópia de arquivos não está disponível nesta sessão. Você pode baixar o original ou copiar seu caminho.",
        );
      }
      const child = Bun.spawn(
        [
          "osascript",
          "-e",
          "on run argv",
          "-e",
          "set the clipboard to POSIX file (item 1 of argv)",
          "-e",
          "end run",
          fullPath,
        ],
        { stdout: "ignore", stderr: "pipe" },
      );
      const code = await child.exited;
      if (code !== 0) {
        const detail = await new Response(child.stderr).text();
        throw new HttpError(
          503,
          `Não foi possível copiar o arquivo nesta sessão. ${detail.slice(-300)}`,
        );
      }
      return;
    }

    const uri = `${pathToFileURL(fullPath).href}\r\n`;
    const args =
      process.env.WAYLAND_DISPLAY && Bun.which("wl-copy")
        ? ["wl-copy", "--foreground", "--type", "text/uri-list"]
        : ["xclip", "-quiet", "-selection", "clipboard", "-t", "text/uri-list"];

    if (!Bun.which(args[0])) {
      throw new HttpError(
        503,
        "A cópia de arquivos no Linux precisa de wl-copy (Wayland) ou xclip (X11). Você pode baixar o original ou copiar seu caminho.",
      );
    }

    stopClipboardProcess();
    const child = Bun.spawn(args, {
      stdin: new Blob([uri]),
      stdout: "ignore",
      stderr: "pipe",
    });
    clipboardOwner = child;
    const ready = await Promise.race([
      child.exited.then(() => false),
      Bun.sleep(200).then(() => true),
    ]);

    if (!ready) {
      clipboardOwner = undefined;
      const errors = await new Response(child.stderr).text();
      throw new HttpError(
        503,
        `Não foi possível copiar o arquivo nesta sessão. ${errors.slice(-300)}`,
      );
    }
  }

  return {
    openFolder,
    copyFileToClipboard,
    stop: stopClipboardProcess,
  };
}

export type Platform = ReturnType<typeof createPlatform>;
