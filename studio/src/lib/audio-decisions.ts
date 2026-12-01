import type { Audition, MusicOption, Project } from "@shared/contracts";
import { soundFileKind } from "@shared/sounds";
import { selectedOption } from "@/lib/audio";
import { audioTitle, shortTime } from "@/lib/format";

export function musicCandidates(project: Project): MusicOption[] {
  const { audition } = project.manifest;
  const effects = new Set(
    audition.effects.flatMap((layer) =>
      layer.options.map((option) => option.file),
    ),
  );
  const candidates = [...audition.music];

  for (const file of project.files) {
    if (
      file.kind !== "audio" ||
      (file.path !== audition.track &&
        soundFileKind(file, effects.has(file.path)) !== "music") ||
      candidates.some((candidate) => candidate.file === file.path)
    ) {
      continue;
    }

    candidates.push({
      file: file.path,
      label: audioTitle(file.path),
      description: "Áudio do projeto",
      offset: file.path === audition.track ? audition.offset : 0,
    });
  }

  const hashes = new Map(project.files.map((file) => [file.path, file.contentHash ?? file.path]));
  const seen = new Set<string>();

  return candidates.filter((candidate) => {
    const key = hashes.get(candidate.file) ?? candidate.file;

    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

export function musicLabel(audition: Audition, candidates: MusicOption[]) {
  return (
    candidates.find((candidate) => candidate.file === audition.track)?.label ??
    audioTitle(audition.track)
  );
}

export function auditionSummary(audition: Audition, candidates: MusicOption[]) {
  const percent = (value: number) => `${Math.round(value * 100)}%`;
  const music = audition.track
    ? `${musicLabel(audition, candidates)}, início em ${shortTime(audition.offset)}, volume ${percent(audition.volume)}`
    : "Sem música";
  const effects = audition.effects.map((layer) => {
    const option = selectedOption(layer);
    return `${layer.name}: ${option?.label ?? "sem som"}, volume ${percent(layer.volume)}`;
  });

  return [music, ...effects, JSON.stringify(audition, null, 2)].join("\n");
}
