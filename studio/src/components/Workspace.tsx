import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueries, useQuery } from "@tanstack/react-query";
import {
  MonitorPlay,
  MessageSquare,
  SlidersHorizontal,
  FolderOpen,
  LoaderCircle,
  ExternalLink,
  Check,
  Film,
  Pencil,
  X,
} from "lucide-react";
import {
  auditionChoices,
  type Audition,
  type AuditionChoices,
  type Library,
  type Project,
  type Note,
  type Manifest,
  type OpenFolderInput,
} from "@shared/contracts";
import {
  audioOptions,
  fileUrl,
  mediaUrl,
  thumbnailUrl,
  useStudioWrite,
  write,
} from "@/lib/api";
import type { Clock } from "@/lib/clock";
import { cn, shortTime, statusLabels } from "@/lib/format";
import { Timeline, SceneVariants } from "@/components/Timeline";
import { SceneEditor } from "@/components/SceneEditor";
import { ReviewNotes, type ReviewNoteDraft } from "@/components/ReviewNotes";
import { Player } from "@/components/player/Player";
import { useStagePlayback } from "@/components/player/useStagePlayback";
import { TrackPanel } from "@/components/audio/TrackPanel";
import { musicCandidates, musicLabel } from "@/lib/audio-decisions";
import type { AgentRequest as Request } from "@/lib/agent-prompts";
import { AgentRequest } from "@/components/AgentRequest";
import { AudioLibraryPicker } from "@/components/audio/AudioLibraryPicker";
import { useAudioSample } from "@/components/audio/useAudioSample";
import { SoundLanes } from "@/components/audio/SoundLanes";
import { Select, type SelectOption } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";

type InspectorTab = "project" | "notes";
const inspectorTabs = [
  { id: "project", label: "Projeto", icon: SlidersHorizontal },
  { id: "notes", label: "Anotações", icon: MessageSquare },
] as const;
const hitLead = 0.6;

export function Workspace({
  project,
  origin,
  library,
  audition,
  choices,
  onChoices: setChoices,
  selected,
  onSelect,
  clock,
  noteDraft,
  onNoteDraftChange,
}: {
  project: Project;
  origin: string;
  library: Library;
  audition: Audition;
  choices: AuditionChoices;
  onChoices: (choices: AuditionChoices) => void;
  selected: string;
  onSelect: (path: string) => void;
  clock: Clock;
  noteDraft: ReviewNoteDraft;
  onNoteDraftChange: (draft: ReviewNoteDraft) => void;
}) {
  const { manifest } = project;
  const mainFile =
    project.source ?? manifest.approvedFile ?? project.latestVideo ?? "";
  const [inspector, setInspector] = useState<InspectorTab>("notes");
  const fullscreenTarget = useRef<HTMLDivElement>(null);
  const [fullscreenNotes, setFullscreenNotes] = useState(false);
  const [editScenes, setEditScenes] = useState(false);
  const [mutedLanes, setMutedLanes] = useState(() => new Set<string>());
  const [request, setRequest] = useState<{
    mode: "library" | "agent";
    request: Request;
  }>();
  const [focused, setFocused] = useState<string>();
  const [cursor, setCursor] = useState<{ layer: string; index: number }>();
  const candidates = useMemo(() => musicCandidates(project), [project]);
  const selectedFile = project.files.find((file) => file.path === selected);
  const isVideo = selectedFile?.kind === "video";
  const info = project.media[selected];
  const fps = info?.fps || manifest.fps;
  const audioUrl = (path: string) => {
    const file = project.files.find((entry) => entry.path === path);
    return file ? fileUrl(origin, file) : path ? mediaUrl(origin, path) : "";
  };
  const music = useQuery(audioOptions(audioUrl(audition.track)));
  const effectFiles = useMemo(
    () => [
      ...new Set(
        audition.effects.flatMap((layer) =>
          layer.selected ? [layer.selected] : [],
        ),
      ),
    ],
    [audition.effects],
  );
  const effectBuffers = useQueries({
    queries: effectFiles.map((file) => audioOptions(audioUrl(file))),
    combine: useCallback(
      (results: { data?: AudioBuffer }[]) =>
        new Map(
          results.flatMap((result, index) =>
            result.data ? [[effectFiles[index], result.data] as const] : [],
          ),
        ),
      [effectFiles],
    ),
  });
  const { mutate: chooseVariant, isPending: choosing } = useStudioWrite<{
    scene: string;
    selected: string;
  }>({
    path: ({ scene }) => `/api/projects/${manifest.id}/scenes/${scene}`,
    method: "PATCH",
    message: "Opção da cena escolhida.",
  });

  const sourceRevision = useMemo(
    () =>
      project.files
        .filter((file) => file.group === "source" || file.group === "assets")
        .map((file) => `${file.path}:${file.modifiedAt}:${file.size}`)
        .join("|"),
    [project.files],
  );

  const stageRevision = `${selected}-${sourceRevision}`;
  const sampleStopRef = useRef<() => void>(() => {});
  const playback = useStagePlayback({
    mode: isVideo ? "video" : "live",
    clock,
    fps: isVideo ? fps : manifest.fps,
    duration: isVideo ? info?.duration || manifest.duration : manifest.duration,
    origin,
    revision: stageRevision,
    enabled: !!selected,
    audition,
    mutedLanes,
    musicBuffer: music.data,
    effectBuffers,
    beforePlay: () => sampleStopRef.current(),
  });
  const sample = useAudioSample(() => playback.pause());
  sampleStopRef.current = sample.stop;

  const { seek } = playback;
  const canPreview = !!selected && playback.ready;
  const sourceUrl = `${mediaUrl(origin, selected)}?render&studio=${encodeURIComponent(location.origin)}`;

  useEffect(() => {
    const target = fullscreenTarget.current;

    if (!target || document.fullscreenElement !== target) {
      return;
    }

    target
      .querySelector<HTMLElement>(
        fullscreenNotes
          ? "#preview-notes textarea"
          : '[aria-controls="preview-notes"]',
      )
      ?.focus({ preventScroll: true });
  }, [fullscreenNotes]);

  useEffect(() => {
    const key = sample.state?.key;

    if (!key) {
      return;
    }

    if (key === `music:${audition.track}`) {
      sample.setVolume(audition.volume);
      return;
    }

    const layer = audition.effects.find(
      (entry) => key === `effect:${entry.id}:${entry.selected}`,
    );

    if (layer) {
      sample.setVolume(layer.volume);
    } else {
      sample.stop();
    }
  }, [audition, sample.state?.key]);

  function toggleLane(key: string) {
    setMutedLanes((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  function select(path: string, time = 0) {
    sample.stop();
    if (path !== selected) {
      playback.pause();
      onSelect(path);
      playback.load(time);
    } else {
      playback.seek(time);
    }
  }

  function playHit(layer: string, index: number) {
    const hit = audition.effects.find((entry) => entry.id === layer)?.hits[
      index
    ];
    if (!hit) {
      return;
    }
    setFocused(layer);
    setCursor({ layer, index });
    sample.stop();
    seek(Math.max(0, hit.time - hitLead));
    if (canPreview && !playback.playing) {
      void playback.toggle();
    }
  }

  function editAudio(layer?: string) {
    setFocused(layer);
    document
      .getElementById(layer ? `layer-${layer}` : "music-title")
      ?.scrollIntoView({
        block: "center",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  }

  function newSound(mode: "library" | "agent", request: Request) {
    sample.stop();
    playback.pause();
    setRequest({ mode, request });
  }

  const variantOptions = manifest.scenes.flatMap((scene) =>
    scene.variants.map((variant) => ({
      value: variant.file,
      label: `${scene.name}: ${variant.label}`,
      hint: scene.selected === variant.file ? "Escolhida" : undefined,
      group: "Opções de cena",
    })),
  );
  const previewOptions: SelectOption<string>[] = [
    ...(project.source
      ? [
          {
            value: project.source,
            label: "Composição ao vivo",
            hint: "Fonte atual em HTML",
            group: "Fonte",
          },
        ]
      : []),
    ...[...project.versions].reverse().flatMap((version) =>
      version.videos.map((file) => ({
        value: file.path,
        label: `${version.name} · ${file.name}`,
        hint:
          file.path === manifest.approvedFile ? "Render escolhido" : undefined,
        group: "Renders",
      })),
    ),
    ...variantOptions,
  ];
  const markers = [
    ...manifest.scenes.map((scene) => ({
      time: scene.start,
      label: scene.name,
    })),
    ...(audition.track && audition.muffle.enabled
      ? [audition.muffle.until, ...audition.muffle.again]
          .toSorted((a, b) => a - b)
          .map((time, index) => ({
            time,
            label: index % 2 === 0 ? "A música abre" : "A música abafa",
            kind: "cue" as const,
          }))
      : []),
  ];
  const downloadUrl = `${mediaUrl(origin, selected)}?download`;
  const showLanes =
    !!audition.track || !!candidates.length || !!audition.effects.length;

  function toggleFullscreenNotes() {
    setInspector("notes");
    setFullscreenNotes((open) => !open);
  }

  return (
    <div
      className={cn("workspace", fullscreenNotes && "fullscreen-notes-open")}
      ref={fullscreenTarget}
    >
      <div className="workspace-main">
        <div className="preview-panel">
          <div className="preview-toolbar">
            <div>
              <MonitorPlay size={16} />
              <span>Prévia</span>
              <span
                className={cn("badge", !isVideo && selected && "badge-live")}
              >
                {isVideo ? "Render" : "Fonte ao vivo"}
              </span>
            </div>
            {!!previewOptions.length && (
              <Select
                label="Arquivo da prévia"
                size="sm"
                variant="ghost"
                className="preview-select"
                value={selected}
                options={previewOptions}
                onChange={(path) => select(path)}
              />
            )}
            {!!selected && (
              <a
                className="icon-button"
                href={mediaUrl(origin, selected)}
                target="_blank"
                rel="noreferrer"
                aria-label="Abrir prévia em outra aba"
                data-tooltip="Abrir em outra aba"
              >
                <ExternalLink size={16} />
              </a>
            )}
            <button
              className="button small ghost"
              onClick={() =>
                newSound("agent", { kind: "edit", time: clock.get() })
              }
            >
              <Pencil size={14} />
              Pedir ajustes
            </button>
          </div>
          {!selected && (
            <div className="empty-stage">
              <Film size={40} strokeWidth={1.5} />
              <h3>Sua composição aparece aqui</h3>
              <p>Adicione uma fonte HTML ou um render nas pastas do projeto.</p>
            </div>
          )}
          {!!selected && (
            <Player
              playback={playback}
              clock={clock}
              src={isVideo && selectedFile ? fileUrl(origin, selectedFile) : sourceUrl}
              poster={
                isVideo && selectedFile
                  ? thumbnailUrl(manifest.id, selected, selectedFile.modifiedAt)
                  : undefined
              }
              sourceRevision={!isVideo ? stageRevision : undefined}
              aspectRatio={!isVideo ? manifest.width / manifest.height : undefined}
              downloadUrl={downloadUrl}
              markers={markers}
              fullscreenTarget={fullscreenTarget}
              notesOpen={fullscreenNotes}
              onToggleNotes={toggleFullscreenNotes}
              overlay={
                <span className="stage-dimensions">
                  {isVideo
                    ? `${info?.width || manifest.width} × ${info?.height || manifest.height}`
                    : `${manifest.width} × ${manifest.height} · ${manifest.fps} fps`}
                </span>
              }
            />
          )}
        </div>
        <Timeline
          project={project}
          origin={origin}
          clock={clock}
          previewLabel={
            selected === project.source
              ? "HTML atual"
              : (selectedFile?.name ?? "Prévia")
          }
          preview={selected}
          onSeek={seek}
          onEdit={() => setEditScenes(true)}
        >
          {showLanes && (
            <SoundLanes
              audition={audition}
              duration={manifest.duration}
              music={audition.track ? music.data : undefined}
              musicLabel={musicLabel(audition, candidates)}
              musicError={music.error?.message}
              effects={effectBuffers}
              focused={focused}
              mutedLanes={mutedLanes}
              original={!!isVideo}
              onToggle={toggleLane}
              onFocus={setFocused}
              onEdit={editAudio}
              onSeek={seek}
              onHit={playHit}
              onOffset={(offset) => setChoices({ ...choices, offset })}
              onMuffle={(muffle) => setChoices({ ...choices, muffle })}
            />
          )}
        </Timeline>
        <section className="workspace-tracks" aria-label="Editor de trilha">
          <TrackPanel
            project={project}
            audition={audition}
            choices={choices}
            onChange={setChoices}
            clock={clock}
            duration={playback.duration}
            canPreview={canPreview}
            playing={playback.playing}
            isVideo={!!isVideo}
            focused={focused}
            cursor={cursor}
            sample={sample.state}
            onFocus={setFocused}
            onHit={playHit}
            onListen={() => {
              sample.stop();
              void playback.toggle();
            }}
            onNewSound={newSound}
            onMusicSample={(file, offset, toggle) => {
              if (!file) {
                sample.stop();
                return;
              }
              void sample.play(
                {
                  key: `music:${file}`,
                  url: audioUrl(file),
                  kind: "music",
                  volume: audition.volume,
                  offset,
                },
                toggle,
              );
            }}
            onSample={(layer, file, toggle) => {
              if (!file) {
                sample.stop();
                return;
              }
              const option = layer.options.find((entry) => entry.file === file);
              if (option) {
                void sample.play(
                  {
                    key: `effect:${layer.id}:${file}`,
                    url: audioUrl(file),
                    kind: "effect",
                    volume: layer.volume,
                    option,
                  },
                  toggle,
                );
              }
            }}
          />
        </section>
        <SceneVariants
          scenes={manifest.scenes}
          clock={clock}
          project={project}
          origin={origin}
          preview={selected}
          choosing={choosing}
          onPreview={(file, time) => select(file ?? mainFile, time)}
          onChoose={(scene, file) =>
            chooseVariant({ scene: scene.id, selected: file })
          }
        />
      </div>
      <aside
        className="inspector"
        id="preview-notes"
        aria-label="Anotações e projeto"
      >
        <div className="fullscreen-notes-heading">
          <h2>Anotações</h2>
          <button
            className="icon-button"
            aria-label="Fechar painel de anotações"
            data-tooltip="Fechar anotações"
            onClick={toggleFullscreenNotes}
          >
            <X size={17} />
          </button>
        </div>
        <div className="inspector-tabs" role="tablist">
          {inspectorTabs.map((item) => (
            <button
              key={item.id}
              role="tab"
              aria-selected={inspector === item.id}
              className={cn(inspector === item.id && "selected")}
              onClick={() => setInspector(item.id)}
            >
              <item.icon size={15} />
              {item.label}
            </button>
          ))}
        </div>
        {inspector === "project" && (
          <ProjectInspector project={project} selected={selected} />
        )}
        <div hidden={inspector !== "notes"}>
          <ReviewNotes
            project={project}
            clock={clock}
            selected={selected}
            draft={noteDraft}
            onDraftChange={onNoteDraftChange}
            onSeek={(note: Note) =>
              note.file ? select(note.file, note.time) : seek(note.time ?? 0)
            }
          />
        </div>
      </aside>
      {editScenes && (
        <SceneEditor project={project} onClose={() => setEditScenes(false)} />
      )}
      {request?.mode === "agent" && (
        <AgentRequest
          project={project}
          audition={audition}
          request={request.request}
          preview={selected}
          onClose={() => setRequest(undefined)}
        />
      )}
      {request?.mode === "library" && (
        <AudioLibraryPicker
          library={library}
          project={project}
          choices={auditionChoices(audition)}
          request={request.request}
          onChange={setChoices}
          onClose={() => setRequest(undefined)}
        />
      )}
    </div>
  );
}

function ProjectInspector({
  project,
  selected,
}: {
  project: Project;
  selected: string;
}) {
  const { manifest } = project;
  const { mutate, isPending } = useStudioWrite<Partial<Manifest>>({
    path: `/api/projects/${manifest.id}`,
    method: "PATCH",
    message: "Projeto atualizado.",
  });
  const toast = useToast();
  const {
    mutate: openFolder,
    isPending: openingFolder,
    variables: opening,
  } = useMutation({
    mutationFn: async (folder: OpenFolderInput["folder"]) =>
      await write(`/api/projects/${manifest.id}/open-folder`, "POST", {
        folder,
      }),
    onError: (error) => toast(error.message, "error"),
  });
  const info = project.media[selected];
  const folders = [
    {
      folder: "scenes",
      label: "Código da composição",
      path: `scenes/${manifest.id}`,
    },
    {
      folder: "assets",
      label: "Assets e recursos",
      path: `assets/${manifest.id}`,
    },
    {
      folder: "renders",
      label: "Versões renderizadas",
      path: `renders/${manifest.id}`,
    },
    {
      folder: "projects",
      label: "Contexto e decisões",
      path: `projects/${manifest.id}`,
    },
  ] as const;
  const statusOptions = Object.entries(statusLabels).map(([value, label]) => ({
    value: value as Manifest["status"],
    label,
  }));
  return (
    <div className="project-inspector">
      <div className="inspector-section">
        <h3>Estado do projeto</h3>
        <Select
          label="Estado do projeto"
          value={manifest.status}
          options={statusOptions}
          disabled={isPending}
          onChange={(status) => mutate({ status })}
        />
      </div>
      <div className="inspector-section">
        <h3>{info ? "Render selecionado" : "Composição atual"}</h3>
        <dl className="spec-list">
          <div>
            <dt>Resolução</dt>
            <dd>
              {info?.width || manifest.width} ×{" "}
              {info?.height || manifest.height}
            </dd>
          </div>
          <div>
            <dt>Duração</dt>
            <dd>{shortTime(info?.duration || manifest.duration)}</dd>
          </div>
          <div>
            <dt>Quadros</dt>
            <dd>{Math.round(info?.fps || manifest.fps)} fps</dd>
          </div>
          <div>
            <dt>Cenas mapeadas</dt>
            <dd>{manifest.scenes.length}</dd>
          </div>
        </dl>
      </div>
      <details className="inspector-section inspector-folders">
        <summary>Pastas do projeto</summary>
        <div className="folder-links">
          {folders.map((folder) => (
            <button
              key={folder.path}
              aria-label={`Abrir na pasta: ${folder.label}`}
              data-tooltip="Abrir na pasta"
              disabled={openingFolder}
              onClick={() => openFolder(folder.folder)}
            >
              <span>
                {folder.label}
                <code>{folder.path}</code>
              </span>
              {openingFolder && opening === folder.folder ? (
                <LoaderCircle size={16} className="spin" />
              ) : (
                <FolderOpen size={16} />
              )}
            </button>
          ))}
        </div>
      </details>
      <div className="inspector-section">
        <h3>Versão escolhida</h3>
        {manifest.approvedFile ? (
          <p className="chosen-file">
            <Check size={16} />
            {manifest.approvedFile.split("/").slice(-2).join("/")}
          </p>
        ) : (
          <p className="muted">Nenhum render escolhido como final.</p>
        )}
        {info && manifest.approvedFile !== selected && (
          <button
            className="button small"
            disabled={isPending}
            onClick={() =>
              mutate({ approvedFile: selected, status: "approved" })
            }
          >
            <Check size={14} />
            Escolher este render
          </button>
        )}
      </div>
    </div>
  );
}
