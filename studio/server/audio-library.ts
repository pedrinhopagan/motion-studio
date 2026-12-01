import {
  applyAuditionChoices,
  type AudioLibraryInput,
} from "../shared/contracts";
import { soundFileKind } from "../shared/sounds";
import { HttpError, type WorkspaceFiles } from "./files";
import type { ProjectLibrary } from "./library";
import type { SoundCatalog } from "./sound-catalog";
import type { MediaTools } from "./media";

export function createAudioLibrary({
  files,
  library,
  catalog,
  media,
}: {
  files: WorkspaceFiles;
  library: ProjectLibrary;
  catalog: SoundCatalog;
  media: MediaTools;
}) {
  async function addLibrarySound(id: string, input: AudioLibraryInput) {
    const catalogEntry = (await catalog.readSoundCatalog()).find(
      (entry) => entry.path === input.file,
    );
    const source = input.sourceProject
      ? await library.getProject(input.sourceProject)
      : undefined;
    const file = source?.files.find((entry) => entry.path === input.file);

    if (!catalogEntry && (!file || file.kind !== "audio")) {
      throw new HttpError(400, "Escolha um áudio da biblioteca.");
    }

    await files.workspacePath(input.file);

    if (
      input.choices.track &&
      (await library.assertProjectFile(id, input.choices.track)).kind !== "audio"
    ) {
      throw new HttpError(
        400,
        "A música escolhida precisa ser um áudio do projeto.",
      );
    }

    const candidate = source?.manifest.audition.music.find(
      (entry) => entry.file === input.file,
    );
    const option =
      catalogEntry?.option ??
      source?.manifest.audition.effects
        .flatMap((layer) => layer.options)
        .find((entry) => entry.file === input.file);
    const actualKind =
      catalogEntry?.kind ?? (file ? soundFileKind(file, !!option) : undefined);

    if (actualKind !== input.kind) {
      throw new HttpError(
        400,
        input.kind === "music"
          ? "Selecione uma música para esta faixa."
          : "Selecione um efeito sonoro para esta camada.",
      );
    }

    const label =
      catalogEntry?.title ??
      candidate?.label ??
      option?.label ??
      input.file.split("/").at(-1)!.replace(/\.[^.]+$/, "");
    const path = input.file;
    const mediaInfo =
      input.kind === "music" ? await media.probeMedia(path) : undefined;

    return await library.updateManifest(id, (manifest) => {
      const audition = applyAuditionChoices(manifest.audition, input.choices);
      const layer = audition.effects.find((entry) => entry.id === input.layerId);

      if (input.kind === "effect" && input.layerId && !layer) {
        throw new HttpError(
          404,
          "Esse efeito não existe mais. Reabra a biblioteca.",
        );
      }

      if (input.kind === "effect" && !layer && audition.effects.length >= 40) {
        throw new HttpError(400, "O projeto já tem 40 camadas de efeito.");
      }

      if (
        input.kind === "effect" &&
        layer &&
        layer.options.length >= 50 &&
        !layer.options.some((entry) => entry.file === path)
      ) {
        throw new HttpError(400, "Esse efeito já tem 50 opções de som.");
      }

      if (
        input.kind === "music" &&
        audition.music.length >= 200 &&
        !audition.music.some((entry) => entry.file === path)
      ) {
        throw new HttpError(400, "O projeto já tem 200 músicas candidatas.");
      }

      if (input.kind === "music") {
        const existing = audition.music.find((entry) => entry.file === path);
        const offset = input.offset ?? existing?.offset ?? candidate?.offset ?? 0;

        if (
          !mediaInfo ||
          offset >= mediaInfo.duration ||
          offset + manifest.duration > mediaInfo.duration + 0.05
        ) {
          throw new HttpError(
            400,
            "Escolha um trecho com duração suficiente para o vídeo.",
          );
        }

        return {
          ...manifest,
          audition: {
            ...audition,
            track: path,
            offset,
            music: existing
              ? audition.music.map((entry) =>
                  entry.file === path ? { ...entry, offset } : entry,
                )
              : [
                  ...audition.music,
                  {
                    file: path,
                    label,
                    description:
                      catalogEntry?.description ??
                      candidate?.description ??
                      "Biblioteca de sons",
                    offset,
                  },
                ],
          },
        };
      }

      const sound = option
        ? { ...option, file: path }
        : { file: path, label, start: 0, attack: 0, gain: 0, stem: false };

      function effectLayer() {
        if (layer) {
          return {
            ...layer,
            selected: path,
            options: layer.options.some((entry) => entry.file === path)
              ? layer.options
              : [...layer.options, sound],
          };
        }

        return {
          id: `effect-${crypto.randomUUID().slice(0, 8)}`,
          name: input.name ?? label,
          description: "",
          selected: path,
          volume: 1,
          options: [sound],
          hits: [
            {
              time: Math.min(
                input.time,
                Math.max(0, manifest.duration - 1 / manifest.fps),
              ),
              gain: 0,
              pan: 0,
            },
          ],
        };
      }

      const updated = effectLayer();

      return {
        ...manifest,
        audition: {
          ...audition,
          effects: layer
            ? audition.effects.map((entry) =>
                entry.id === layer.id ? updated : entry,
              )
            : [...audition.effects, updated],
        },
      };
    });
  }

  return { addLibrarySound };
}
