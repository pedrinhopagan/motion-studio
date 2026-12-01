import type { Audition, Note } from "./contracts";

export function audioRemovalRequests(saved: Audition, current: Audition) {
  const requests: Pick<Note, "text" | "audioRemoval">[] = [];

  if (saved.track && !current.track) {
    const label = saved.music.find((option) => option.file === saved.track)?.label;

    requests.push({
      text: [
        `Remova a música ${label ? `"${label}" ` : ""}(${saved.track}) da composição e da próxima mixagem.`,
        'A escolha mudou para "Sem música". Preserve as músicas candidatas.',
      ].join("\n"),
      audioRemoval: { kind: "music", file: saved.track },
    });
  }

  for (const layer of current.effects) {
    const previous = saved.effects.find((entry) => entry.id === layer.id);

    if (!previous?.selected || layer.selected) {
      continue;
    }

    requests.push({
      text: [
        `Remova o som da camada "${layer.name}" (id: ${layer.id}) em todos os seus momentos na composição e na próxima mixagem.`,
        `Som anterior: ${previous.selected}.`,
        'A escolha mudou para "Sem som". Preserve os momentos, as opções da camada e os outros sons.',
      ].join("\n"),
      audioRemoval: { kind: "effect", layerId: layer.id, file: previous.selected },
    });
  }

  return requests;
}

export function audioRemovalActive(removal: NonNullable<Note["audioRemoval"]>, audition: Audition) {
  if (removal.kind === "music") {
    return !audition.track;
  }

  const layer = audition.effects.find((entry) => entry.id === removal.layerId);
  return !!layer && !layer.selected;
}

export function recordAudioRemovals({
  saved,
  current,
  notes,
}: {
  saved: Audition;
  current: Audition;
  notes: Note[];
}): Note[] {
  return [
    ...notes.map((note) => {
      if (note.resolved || !note.audioRemoval || audioRemovalActive(note.audioRemoval, current)) {
        return note;
      }

      return { ...note, resolved: true };
    }),
    ...audioRemovalRequests(saved, current).map((request) => ({
      ...request,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      resolved: false,
    })),
  ];
}
