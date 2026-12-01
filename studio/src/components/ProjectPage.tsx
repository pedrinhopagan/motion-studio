import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Plus,
  ArrowLeft,
  Settings2,
  MonitorPlay,
  Files,
  FileText,
  Layers,
  LoaderCircle,
  Download,
  Clapperboard,
  Copy,
} from "lucide-react";
import {
  applyAuditionChoices,
  auditionChoices,
  type AuditionChoices,
  type Library,
  type Manifest,
  type ProjectFile,
} from "@shared/contracts";
import { projectOptions } from "@/lib/api";
import { statusLabels, cn } from "@/lib/format";
import { Workspace } from "@/components/Workspace";
import { FilesBrowser, type FileEntry } from "@/components/FilesBrowser";
import { Context } from "@/components/Context";
import { Versions } from "@/components/Versions";
import { AddMaterial } from "@/components/AddMaterial";
import { ProjectSettings } from "@/components/project-settings/ProjectSettings";
import { videoTypes } from "@shared/project-settings";
import { ExportFile } from "@/components/ExportFile";
import { projectHref, type ProjectTab } from "@/lib/route";
import { adjustmentsPrompt, renderPrompt } from "@/lib/agent-prompts";
import { createClock } from "@/lib/clock";
import type { ReviewNoteDraft } from "@/components/ReviewNotes";
import { useCopy, useToast } from "@/components/ui/Toast";

export function ProjectPage({
  id,
  tab,
  library,
  search,
  onOpen,
}: {
  id: string;
  tab: ProjectTab;
  library: Library;
  search: string;
  onOpen: (entry: FileEntry) => void;
}) {
  const {
    data: project,
    isPending,
    error,
    isRefetchError,
  } = useQuery(projectOptions(id));
  const [adjustmentBaseline, setAdjustmentBaseline] = useState<Manifest>();

  useEffect(() => {
    if (project) {
      setAdjustmentBaseline((current) => current ?? project.manifest);
    }
  }, [project]);

  const [add, setAdd] = useState<"files" | "text" | "link">();
  const [exporting, setExporting] = useState(false);
  const [preview, setPreview] = useState<string>();
  const [choices, setChoices] = useState<AuditionChoices>();
  const [noteDraft, setNoteDraft] = useState<ReviewNoteDraft>({
    text: "",
    timestamp: true,
  });
  const clock = useMemo(createClock, []);
  const copy = useCopy();
  const toast = useToast();
  if (isPending) {
    return (
      <div className="loading-panel">
        <LoaderCircle size={28} className="spin" />
        <span>Lendo os arquivos do projeto…</span>
      </div>
    );
  }
  if (!project || (error && !isRefetchError)) {
    return (
      <div className="error-page">
        <h1>Não foi possível abrir o projeto</h1>
        <p>{error?.message}</p>
        <a href="#/" className="button">
          <ArrowLeft size={16} />
          Voltar aos projetos
        </a>
      </div>
    );
  }
  const open = (file: ProjectFile) => onOpen({ file, project });
  const selected =
    preview ??
    project.source ??
    project.manifest.approvedFile ??
    project.latestVideo ??
    "";
  const selectedFile = project.files.find((file) => file.path === selected);
  const currentChoices = choices ?? auditionChoices(project.manifest.audition);
  const audition = applyAuditionChoices(
    project.manifest.audition,
    currentChoices,
  );

  const handleCopyAdjustments = async () => {
    const prompt = adjustmentsPrompt({
      project,
      audition,
      baseline: adjustmentBaseline ?? project.manifest,
      ...(noteDraft.text.trim()
        ? {
            draftNote: {
              text: noteDraft.text.trim(),
              ...(noteDraft.timestamp && selected
                ? { time: Math.round(clock.get() * 100) / 100, file: selected }
                : {}),
            },
          }
        : {}),
    });

    if (!prompt) {
      toast("Não há ajustes pendentes para copiar.", "info");
      return;
    }

    await copy(prompt, "Ajustes copiados. Cole na conversa com o agent.");
  };

  return (
    <div className="project-page">
      <header className="project-header">
        <div className="project-heading">
          <div>
            <div className="project-title-row">
              <h1 title={project.manifest.name}>{project.manifest.name}</h1>
              <span className={`status status-${project.manifest.status}`}>
                <i />
                {statusLabels[project.manifest.status]}
              </span>
              <span className="video-type-badge">
                {
                  videoTypes.find(
                    (item) =>
                      item.value === project.manifest.settings.videoType,
                  )?.label
                }
              </span>
              <a
                className="icon-button"
                aria-label="Configurações do projeto"
                data-tooltip="Configurações do projeto"
                href={projectHref(id, "settings")}
              >
                <Settings2 size={15} />
              </a>
            </div>
          </div>
          <div className="project-actions">
            <button
              className="button"
              data-tooltip="Copiar ajustes pendentes para a próxima versão HTML"
              onClick={handleCopyAdjustments}
            >
              <Copy size={17} />
              Copiar ajustes
            </button>
            <button
              className="button primary"
              data-tooltip="Copiar pedido de renderização com todas as decisões"
              onClick={() =>
                void copy(
                  renderPrompt({ project, root: library.root, audition }),
                  "Pedido de renderização copiado. Cole na conversa com o agent.",
                )
              }
            >
              <Clapperboard size={17} />
              Renderizar
            </button>
            <button
              className="button"
              disabled={!project.files.length}
              onClick={() => setExporting(true)}
            >
              <Download size={17} />
              Exportar
            </button>
            <button
              className="icon-button"
              aria-label="Adicionar material"
              data-tooltip="Adicionar material"
              onClick={() => setAdd("files")}
            >
              <Plus size={17} />
            </button>
          </div>
        </div>
      </header>
      {isRefetchError && (
        <div className="inline-error">
          Não foi possível atualizar os arquivos: {error?.message}
        </div>
      )}
      <nav className="project-tabs" aria-label="Seções do projeto">
        {(
          [
            { id: "workspace", label: "Composição", icon: MonitorPlay },
            { id: "settings", label: "Configurações", icon: Settings2 },
            {
              id: "context",
              label: "Contexto",
              icon: FileText,
              count:
                project.files.filter((file) => file.kind === "document")
                  .length + project.manifest.references.length,
            },
            {
              id: "files",
              label: "Arquivos",
              icon: Files,
              count: project.files.length,
            },
            {
              id: "versions",
              label: "Versões",
              icon: Layers,
              count: project.versions.length,
            },
          ] satisfies {
            id: ProjectTab;
            label: string;
            icon: typeof MonitorPlay;
            count?: number;
          }[]
        ).map((item) => (
          <a
            className={cn(tab === item.id && "selected")}
            aria-current={tab === item.id ? "page" : undefined}
            key={item.id}
            href={projectHref(id, item.id)}
          >
            <item.icon size={16} />
            {item.label}
            {item.count !== undefined && <span>{item.count}</span>}
          </a>
        ))}
        <div className="project-tabs-status">
          <span className="connection-dot" />
          Acompanhando arquivos
        </div>
      </nav>
      {tab === "workspace" && (
        <Workspace
          key={id}
          project={project}
          origin={library.previewOrigin}
          library={library}
          audition={audition}
          choices={currentChoices}
          onChoices={setChoices}
          selected={selected}
          onSelect={setPreview}
          clock={clock}
          noteDraft={noteDraft}
          onNoteDraftChange={setNoteDraft}
        />
      )}
      {tab === "settings" && (
        <ProjectSettings key={id} project={project} root={library.root} />
      )}
      {tab === "context" && (
        <Context project={project} onOpen={open} onAdd={setAdd} />
      )}
      {tab === "files" && (
        <FilesBrowser
          entries={project.files.map((file) => ({ project, file }))}
          origin={library.previewOrigin}
          onOpen={onOpen}
          query={search}
        />
      )}
      {tab === "versions" && (
        <Versions
          project={project}
          origin={library.previewOrigin}
          root={library.root}
          onOpen={open}
        />
      )}
      {add && (
        <AddMaterial
          project={project}
          initial={add}
          onClose={() => setAdd(undefined)}
        />
      )}
      {exporting && (
        <ExportFile
          project={project}
          initialFile={selectedFile}
          origin={library.previewOrigin}
          root={library.root}
          onClose={() => setExporting(false)}
        />
      )}
    </div>
  );
}
