import type {
  Library,
  Project,
  ProjectFile,
  SoundCategory,
  SoundOption,
} from "@shared/contracts";
import {
  soundCategories,
  soundFileKind,
  type SoundKind,
} from "@shared/sounds";
import { fileUrl } from "@/lib/api";
import { audioTitle } from "@/lib/format";

export type LibrarySoundKind = SoundKind | "stem";
export const soundKindLabels: Record<LibrarySoundKind, string> = {
  music: "Músicas",
  effect: "Efeitos",
  mix: "Mixagens",
  stem: "Faixas da composição",
};
export interface LibrarySound {
  key: string;
  project?: Project;
  projects: Project[];
  file: ProjectFile;
  url: string;
  kind: LibrarySoundKind;
  title: string;
  description: string;
  category?: SoundCategory;
  duration?: number;
  option?: SoundOption;
  offset: number;
  uses: { label: string; chosen: boolean; projectId: string }[];
}

function inferCategory(
  file: ProjectFile,
  kind: LibrarySoundKind,
): SoundCategory | undefined {
  if (kind === "mix") {
    return;
  }
  if (kind === "music") {
    return "electronic";
  }

  const name = file.name.toLocaleLowerCase();
  const categories: [RegExp, SoundCategory][] = [
    [/digit|typing|tecla|key/, "typing"],
    [/clique|click|mouse/, "click"],
    [/movimento|whoosh|sopro|brisa|swoosh/, "movement"],
    [/moeda|coin|pagamento|cash|pay/, "financial"],
    [/scanner|etiqueta|entrega|barcode/, "logistics"],
    [/bipe|beep|tique|tick/, "beep"],
    [/success|confirm|done|complete/, "success"],
    [/notifica|pop|ping|alert/, "notification"],
  ];
  return categories.find(([pattern]) => pattern.test(name))?.[1] ?? "technology";
}

export function soundsOf(data: Library): LibrarySound[] {
  const sounds = new Map<string, LibrarySound>();

  for (const entry of data.sounds) {
    const key = entry.file.contentHash ?? entry.path;
    sounds.set(key, {
      key,
      projects: [],
      file: entry.file,
      url: fileUrl(data.previewOrigin, entry.file),
      kind: entry.kind,
      title: entry.title,
      description: entry.description,
      category: entry.category,
      duration: entry.duration,
      ...(entry.option ? { option: entry.option } : {}),
      offset: 0,
      uses: [],
    });
  }

  for (const project of data.projects) {
    const { audition } = project.manifest;

    for (const file of project.files.filter((entry) => entry.kind === "audio")) {
      const music = audition.music.find((entry) => entry.file === file.path);
      const effects = audition.effects.flatMap((layer) =>
        layer.options
          .filter((option) => option.file === file.path)
          .map((option) => ({ layer, option })),
      );
      const key = file.contentHash ?? file.path;
      const uses = [
        ...(music || audition.track === file.path
          ? [
              {
                label: audition.track === file.path ? "Música" : "Candidata",
                chosen: audition.track === file.path,
                projectId: project.manifest.id,
              },
            ]
          : []),
        ...effects.map(({ layer }) => ({
          label: layer.name,
          chosen: layer.selected === file.path,
          projectId: project.manifest.id,
        })),
      ];
      const existing = sounds.get(key);

      if (existing) {
        if (
          !existing.projects.some(
            (entry) => entry.manifest.id === project.manifest.id,
          )
        ) {
          existing.projects.push(project);
        }
        existing.uses.push(...uses);
        continue;
      }

      const kind =
        effects[0]?.option.stem || /\/stems\//.test(file.path)
          ? "stem"
          : soundFileKind(file, !!effects.length);
      const title =
        kind === "mix"
          ? `Mixagem da ${file.version} · ${project.manifest.name}`
          : (effects[0]?.option.label ?? music?.label ?? audioTitle(file.path));
      sounds.set(key, {
        key,
        project,
        projects: [project],
        file,
        url: fileUrl(data.previewOrigin, file),
        kind,
        title: effects[0]?.option.stem
          ? `${title} · ${project.manifest.name}`
          : title,
        description:
          music?.description ??
          effects[0]?.layer.description ??
          "Áudio do projeto",
        category: inferCategory(file, kind),
        ...(effects[0] ? { option: effects[0].option } : {}),
        offset: music?.offset ?? 0,
        uses,
      });
    }
  }

  return [...sounds.values()].sort((a, b) =>
    a.title.localeCompare(b.title, "pt-BR"),
  );
}

export function soundCategoryLabel(sound: LibrarySound) {
  if (!sound.category) {
    return soundKindLabels[sound.kind];
  }
  const category = soundCategories[sound.category];
  return `${category.group} · ${category.label}`;
}
