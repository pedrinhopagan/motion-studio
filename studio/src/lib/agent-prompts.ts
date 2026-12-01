import { audioRemovalActive } from "@shared/audio-removals";
import {
  type Audition,
  type Manifest,
  type Note,
  type Project,
} from "@shared/contracts";
import { shortTime } from "@/lib/format";

export type AgentRequest = {
  kind: "edit" | "music" | "effect";
  layerId?: string;
  time?: number;
};

interface AuditionChangeEntry {
  text: string;
  removalKey?: string;
}

function percent(value: number) {
  return `${Math.round(value * 100)}%`;
}

function studioBaseUrl() {
  return typeof location === "object" && location.origin
    ? location.origin
    : "http://127.0.0.1:4318";
}

function auditionChangeEntries(
  saved: Audition,
  current: Audition,
): AuditionChangeEntry[] {
  const changes: AuditionChangeEntry[] = [];

  if (saved.track !== current.track) {
    changes.push({
      text: `Música: ${current.track || "sem música"}.`,
      ...(!current.track ? { removalKey: "music" } : {}),
    });
  }

  for (const field of [
    { key: "offset", label: "Início na faixa", format: shortTime },
    { key: "volume", label: "Volume da música", format: percent },
    { key: "originalVolume", label: "Volume do áudio original", format: percent },
    { key: "fadeIn", label: "Entrada suave da música", format: shortTime },
    { key: "fadeOut", label: "Saída suave da música", format: shortTime },
  ] as const) {
    if (saved[field.key] !== current[field.key]) {
      changes.push({
        text: `${field.label}: ${field.format(current[field.key])}.`,
      });
    }
  }

  if (JSON.stringify(saved.muffle) !== JSON.stringify(current.muffle)) {
    changes.push({
      text: current.muffle.enabled
        ? `Música abafada até ${shortTime(current.muffle.until)}${current.muffle.again
            .toSorted((a, b) => a - b)
            .map((time, index) =>
              index % 2 === 0
                ? `, abafa de novo em ${shortTime(time)}`
                : ` e abre em ${shortTime(time)}`,
            )
            .join("")}, em ${current.muffle.cutoff} Hz.`
        : "Abafamento da música: desligado.",
    });
  }

  for (const layer of current.effects) {
    const previous = saved.effects.find((entry) => entry.id === layer.id);

    if (previous?.selected !== layer.selected) {
      changes.push({
        text: `Som de "${layer.name}" (${layer.id}): ${layer.selected || "sem som"}.`,
        ...(!layer.selected ? { removalKey: `effect:${layer.id}` } : {}),
      });
    }

    if (previous?.volume !== layer.volume) {
      changes.push({
        text: `Volume de "${layer.name}" (${layer.id}): ${percent(layer.volume)}.`,
      });
    }

    if (JSON.stringify(previous?.hits) !== JSON.stringify(layer.hits)) {
      changes.push({
        text: `Momentos de "${layer.name}" (${layer.id}): ${JSON.stringify(layer.hits)}.`,
      });
    }
  }

  for (const layer of saved.effects) {
    if (!current.effects.some((entry) => entry.id === layer.id)) {
      changes.push({
        text: `Remova a camada de som "${layer.name}" (${layer.id}).`,
      });
    }
  }

  return changes;
}

export function auditionChanges(saved: Audition, current: Audition) {
  return auditionChangeEntries(saved, current).map((entry) => entry.text);
}

function projectContext(project: Project, root: string, audition: Audition) {
  const { manifest } = project;

  return [
    `Projeto: ${manifest.name} (${manifest.id}).`,
    `Workspace: ${root}`,
    `Manifesto: projects/${manifest.id}/motion.json`,
    `Fonte HTML atual: ${project.source ?? "criar em scenes/" + manifest.id + "/index.html"}`,
    `Studio: ${studioBaseUrl()}/#/projects/${manifest.id}/workspace`,
    "Leia o contexto e as referências indicados abaixo antes de executar o pedido. Trabalhe sobre a composição e os materiais atuais.",
    "Este retrato inclui as escolhas atuais da interface, inclusive ajustes ainda não salvos. Aplique estas escolhas sem substituir candidatas, momentos ou materiais adicionados posteriormente ao manifesto.",
    "Decisões do projeto:",
    "Os recursos ligados em settings fazem parte da produção. Música ou efeitos desligados devem ficar fora da próxima composição e da mixagem, preservando as candidatas e as escolhas já registradas no manifesto.",
    JSON.stringify(
      {
        name: manifest.name,
        description: manifest.description,
        width: manifest.width,
        height: manifest.height,
        fps: manifest.fps,
        duration: manifest.duration,
        settings: manifest.settings,
        approvedFile: manifest.approvedFile,
        contextPaths: manifest.contextPaths,
        references: manifest.references,
        scenes: manifest.scenes,
        audition,
        notes: manifest.notes.filter(
          (note) =>
            !note.resolved &&
            (!note.audioRemoval ||
              audioRemovalActive(note.audioRemoval, audition)),
        ),
      },
      null,
      2,
    ),
    "Materiais disponíveis:",
    ...project.files
      .filter((file) => file.group !== "renders")
      .map((file) => `${file.kind}: ${file.path}`),
  ].join("\n");
}

export function creationPrompt({
  project,
  root,
}: {
  project: Project;
  root: string;
}) {
  return [
    `Crie ou revise ${project.manifest.name} conforme a direção de produção deste projeto.`,
    "Use motion-studio e as skills da etapa necessária. A finalidade do vídeo e sua linguagem visual são escolhas independentes. Respeite o público, o objetivo, o ritmo, a média de tempo por cena, as transições e os recursos de áudio e legendas definidos em settings.",
    "As opções de música e efeitos em settings definem o escopo da produção. Se estiverem desligadas, preserve os materiais existentes e prepare a próxima composição sem essas faixas. Narração e legendas ligadas fazem parte do pedido de produção.",
    projectContext(project, root, project.manifest.audition),
    "Prepare a composição HTML ao vivo para revisão no Studio, preservando as entregas anteriores. A renderização do vídeo é solicitada separadamente pelo botão Renderizar.",
  ].join("\n\n");
}

export function renderPrompt({
  project,
  root,
  audition,
}: {
  project: Project;
  root: string;
  audition: Audition;
}) {
  const id = project.manifest.id;
  const next =
    Math.max(
      0,
      ...project.versions.map((version) =>
        Number(version.name.match(/^v(\d+)$/)?.[1] ?? 0),
      ),
    ) + 1;

  return [
    `Renderize uma nova versão de ${project.manifest.name} com todas as decisões abaixo.`,
    "Use as skills motion-studio e motion-studio-render. Para aplicar as decisões de cena, música e efeitos, consulte motion-studio-scene, motion-studio-music e motion-studio-sound-effects.",
    projectContext(project, root, audition),
    "Aplique as alternativas de cena escolhidas e as anotações pendentes. Leia o código e os documentos indicados para preservar a direção do projeto.",
    "Prepare uma mixagem nova a partir destas decisões: música, trecho, volumes, fades, abafamento e cada efeito com seus momentos, corte, ataque, duração, ganho e pan. Use as referências de normalização das skills; a mixagem e o render devem corresponder à audição no Studio.",
    "Os botões de som ligado/desligado do mapa controlam apenas a escuta da prévia. A mixagem usa as seleções e os volumes registrados acima.",
    `Preserve os renders anteriores e a fonte da última entrega. Confira as versões no disco e use a próxima pasta livre, prevista agora como renders/${id}/v${next}/.`,
    `Entregue ${id}.mp4 e trilha.wav nessa pasta, com a fonte preservada e as checagens exigidas pela skill de render.`,
    "Atualize o manifesto com os tempos efetivos, marque somente as anotações atendidas como resolvidas e defina status como review. Preserve approvedFile para a aprovação final no Studio.",
    "Entregue o link do projeto no Studio, o que mudou e os resultados das checagens.",
  ].join("\n\n");
}

export function adjustmentsPrompt({
  project,
  audition,
  draftNote,
  baseline = project.manifest,
}: {
  project: Project;
  audition: Audition;
  draftNote?: Pick<Note, "text" | "time" | "file">;
  baseline?: Pick<Manifest, "audition" | "scenes" | "duration">;
}) {
  const { manifest } = project;
  const removalKeys = new Set<string>();
  const notes: Pick<Note, "text" | "time" | "file">[] = [
    ...manifest.notes
      .filter(
        (note) =>
          !note.resolved &&
          (!note.audioRemoval || audioRemovalActive(note.audioRemoval, audition)),
      )
      .map((note) => {
        const removal = note.audioRemoval;

        if (removal?.kind === "music") {
          removalKeys.add("music");
          return { ...note, text: "Música: sem música." };
        }

        if (removal?.kind === "effect") {
          removalKeys.add(`effect:${removal.layerId}`);
          const layer = audition.effects.find(
            (entry) => entry.id === removal.layerId,
          );
          return {
            ...note,
            text: `Som de "${layer?.name ?? removal.layerId}" (${removal.layerId}): sem som.`,
          };
        }

        return note;
      }),
    ...(draftNote?.text.trim()
      ? [{ ...draftNote, text: draftNote.text.trim() }]
      : []),
  ];

  const comments = notes.map((note) => {
    const time = note.time === undefined ? "" : `${shortTime(note.time)}: `;
    const file =
      note.file && note.file !== project.source ? ` (${note.file})` : "";
    return `${time}${note.text.trim()}${file}`;
  });

  const changes = auditionChangeEntries(baseline.audition, audition)
    .filter((entry) => !entry.removalKey || !removalKeys.has(entry.removalKey))
    .map((entry) => entry.text);

  if (baseline.duration !== manifest.duration) {
    changes.push(`Duração do vídeo: ${shortTime(manifest.duration)}.`);
  }

  for (const scene of manifest.scenes) {
    const previous = baseline.scenes.find((entry) => entry.id === scene.id);

    if (previous?.start !== scene.start || previous?.end !== scene.end) {
      changes.push(
        `Tempo de "${scene.name}" (${scene.id}): ${shortTime(scene.start)} a ${shortTime(scene.end)}.`,
      );
    }
  }

  for (const scene of baseline.scenes) {
    if (!manifest.scenes.some((entry) => entry.id === scene.id)) {
      changes.push(
        `Remova a cena "${scene.name}" (${scene.id}) do mapa de tempos.`,
      );
    }
  }

  const text = [comments.join("\n\n"), changes.join("\n")]
    .filter((part) => !!part)
    .join("\n\n");

  return text || undefined;
}

export function editPrompt({
  project,
  audition,
  request,
  text,
}: {
  project: Project;
  audition: Audition;
  request: AgentRequest;
  text: string;
}) {
  const layer = audition.effects.find((entry) => entry.id === request.layerId);

  return [
    text.trim(),
    ...(request.kind === "music" ? ["Pedido de nova música."] : []),
    ...(request.kind === "effect" ? ["Pedido de novo efeito sonoro."] : []),
    ...(layer ? [`Camada: ${layer.name} (${layer.id}).`] : []),
    ...(request.time === undefined
      ? []
      : [`Momento: ${shortTime(request.time)}.`]),
    ...auditionChanges(project.manifest.audition, audition),
  ]
    .filter((part) => !!part)
    .join("\n\n");
}
