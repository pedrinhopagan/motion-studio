import { chromium, type Browser } from "playwright-core";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const isWindows = process.platform === "win32";

function playwrightCacheDirs() {
  const dirs: string[] = [];
  if (process.env.PLAYWRIGHT_BROWSERS_PATH) {
    dirs.push(process.env.PLAYWRIGHT_BROWSERS_PATH);
  }
  if (isWindows && process.env.LOCALAPPDATA) {
    dirs.push(join(process.env.LOCALAPPDATA, "ms-playwright"));
  }
  if (process.platform === "darwin") {
    dirs.push(join(homedir(), "Library", "Caches", "ms-playwright"));
  }
  dirs.push(join(homedir(), ".cache", "ms-playwright"));
  return dirs;
}

function findCachedExecutable() {
  const binaryNames = isWindows
    ? ["chrome-headless-shell.exe", "chrome.exe"]
    : ["chrome-headless-shell", "chrome"];

  for (const base of playwrightCacheDirs()) {
    if (!existsSync(base)) {
      continue;
    }
    const entries = readdirSync(base)
      .filter((name) => name.startsWith("chromium_headless_shell") || name.startsWith("chromium-"))
      .sort()
      .reverse();

    for (const directory of entries) {
      const folder = join(base, directory);
      const subdirs = readdirSync(folder).filter((name) => name.startsWith("chrome"));
      for (const subdir of subdirs) {
        for (const binary of binaryNames) {
          const candidate = join(folder, subdir, binary);
          if (existsSync(candidate)) {
            return candidate;
          }
        }
      }
    }
  }

  return undefined;
}

function resolveBrowserExecutable() {
  if (process.env.MOTION_CHROME && existsSync(process.env.MOTION_CHROME)) {
    return process.env.MOTION_CHROME;
  }
  const bundled = chromium.executablePath();
  if (bundled && existsSync(bundled)) {
    return bundled;
  }
  const cached = findCachedExecutable();
  if (cached) {
    return cached;
  }
  throw new Error(
    "Chromium do Playwright não encontrado. Execute: bun run --cwd tools install-browser",
  );
}

function gpuArgs() {
  if (process.platform === "linux") {
    return ["--enable-gpu", "--use-angle=vulkan", "--disable-vulkan-surface"];
  }
  if (isWindows) {
    return ["--enable-gpu", "--use-angle=d3d11"];
  }
  return ["--enable-gpu"];
}

async function inspectGpu(browser: Browser) {
  const session = await browser.newBrowserCDPSession();
  try {
    const { gpu } = await session.send("SystemInfo.getInfo");
    const canvas = gpu.featureStatus?.["2d_canvas"] ?? "";
    const raster = gpu.featureStatus?.rasterization ?? "";
    return {
      canvas,
      raster,
      accelerated: canvas.startsWith("enabled") && raster.startsWith("enabled"),
    };
  } finally {
    await session.detach();
  }
}

export async function launchRenderBrowser() {
  const executablePath = resolveBrowserExecutable();
  const forceSoftware = process.env.MOTION_SOFTWARE === "1";

  if (!forceSoftware) {
    const gpuBrowser = await chromium
      .launch({
        executablePath,
        args: gpuArgs(),
        ignoreDefaultArgs: ["--enable-unsafe-swiftshader"],
      })
      .catch(() => null);

    if (gpuBrowser) {
      try {
        const status = await inspectGpu(gpuBrowser);
        if (status.accelerated) {
          console.log(`[GPU] Canvas: ${status.canvas}; rasterização: ${status.raster}`);
          return gpuBrowser;
        }
      } catch {
      }
      await gpuBrowser.close();
    }
  }

  console.log("[CPU] Aceleração de GPU indisponível; usando renderização por software.");
  return await chromium.launch({
    executablePath,
    args: ["--enable-unsafe-swiftshader"],
  });
}

export async function openRenderScene({
  browser,
  baseURL,
  scene,
  width,
  height,
}: {
  browser: Browser;
  baseURL: string;
  scene: string;
  width: number;
  height: number;
}) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on("pageerror", (error) => console.error("[cena]", error.message));
  const params = process.env.MOTION_PARAMS ? `&${process.env.MOTION_PARAMS}` : "";
  await page.goto(`${baseURL}/scenes/${scene}/index.html?render${params}`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 30_000 });
  const gpu = await page.evaluate(() => window.motionRenderer.gpu);
  console.log(`[WebGL] ${gpu.renderer}`);
  return page;
}
