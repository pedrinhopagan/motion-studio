import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { launchRenderBrowser, openRenderScene } from "./browser.ts";
import { loadSceneSpec, startSceneServer } from "./scene-host.ts";

const [scene, output, ...shots] = process.argv.slice(2);
if (!scene || !output || !shots.length || !/^[a-z\d-]+$/i.test(scene)) {
  throw new Error(
    "Uso: bun tools/still.ts <cena> <saida-dir> <nome=t> [nome=t...]",
  );
}
const captures = shots.map((shot) => {
  const [name, value] = shot.split("=");
  const time = Number(value);
  if (!name || !/^[a-z\d_-]+$/i.test(name) || !value || !Number.isFinite(time)) {
    throw new Error(`Captura inválida: ${shot}`);
  }
  return { name, time };
});

const { width: W, height: H, fps: FPS } = await loadSceneSpec(scene);
const out = resolve(output);
mkdirSync(out, { recursive: true });

const server = startSceneServer();
const browser = await launchRenderBrowser().catch((error) => {
  server.stop(true);
  throw error;
});
try {
  const page = await openRenderScene({
    browser,
    baseURL: server.url.origin,
    scene,
    width: W,
    height: H,
  });
  for (const { name, time } of captures) {
    await page.evaluate(
      async ({ time, fps }) => {
        await window.prepare?.(time);
        window.seekBlur(time, window.subframes(time), fps);
      },
      { time, fps: FPS },
    );
    await page.locator("#c").screenshot({ path: join(out, `${name}.png`) });
    console.log(name, time);
  }
} finally {
  await browser.close();
  server.stop(true);
}
