import { stat } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { catalogSoundSchema } from "../shared/contracts";
import { soundCategories } from "../shared/sounds";
import { HttpError, type WorkspaceFiles } from "./files";

const catalogSchema = z.array(catalogSoundSchema).superRefine((sounds, ctx) => {
  const paths = new Set<string>();

  for (const sound of sounds) {
    if (
      paths.has(sound.path) ||
      soundCategories[sound.category].kind !== sound.kind ||
      !sound.path.startsWith(
        `assets/_sounds/${sound.kind === "music" ? "music" : "effects"}/`,
      ) ||
      (sound.option &&
        (sound.kind !== "effect" || sound.option.file !== sound.path))
    ) {
      ctx.addIssue({
        code: "custom",
        message: `Som duplicado ou categoria incompatível: ${sound.path}`,
      });
    }
    paths.add(sound.path);
  }
});

export function createSoundCatalog(files: WorkspaceFiles) {
  const catalogPath = join(files.root, "assets", "_sounds", "catalog.json");

  async function readSoundCatalog() {
    const file = Bun.file(catalogPath);
    if (!(await file.exists())) {
      return [];
    }

    const result = catalogSchema.safeParse(await file.json());
    if (!result.success) {
      throw new HttpError(
        422,
        `Revise o catálogo de sons: ${result.error.issues[0]?.message}`,
      );
    }

    return result.data;
  }

  async function catalogFiles() {
    const catalog = await readSoundCatalog();
    return await Promise.all(
      catalog.map(async (sound) => {
        const info = await stat(await files.workspacePath(sound.path));
        return {
          ...sound,
          file: await files.withAudioHash({
            path: sound.path,
            name: sound.path.split("/").at(-1)!,
            kind: "audio" as const,
            group: "assets" as const,
            size: info.size,
            modifiedAt: info.mtime.toISOString(),
          }),
        };
      }),
    );
  }

  return {
    readSoundCatalog,
    catalogFiles,
  };
}

export type SoundCatalog = ReturnType<typeof createSoundCatalog>;
