import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, LoaderCircle, Search, Music2, AudioLines } from "lucide-react";
import {
  auditionChoices,
  manifestSchema,
  type AuditionChoices,
  type AudioLibraryInput,
  type Library,
  type Project,
} from "@shared/contracts";
import { soundCategories } from "@shared/sounds";
import { soundsOf, soundCategoryLabel, type LibrarySound } from "@/lib/sound-library";
import { summaryOptions, useStudioWrite } from "@/lib/api";
import { cn, formatDuration } from "@/lib/format";
import type { AgentRequest } from "@/lib/agent-prompts";
import { useAudioSample } from "@/components/audio/useAudioSample";
import { SampleButton } from "@/components/audio/SampleButton";
import { LibraryPreview } from "@/components/audio/LibraryPreview";
import { Modal } from "@/components/Modal";
import { EmptyState } from "@/components/EmptyState";

export function AudioLibraryPicker({ library, project, choices, request, onChange, onClose }: {
  library: Library;
  project: Project;
  choices: AuditionChoices;
  request: AgentRequest;
  onChange: (choices: AuditionChoices) => void;
  onClose: () => void;
}) {
  const kind = request.kind === "music" ? "music" : "effect";
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<LibrarySound>();
  const [offset, setOffset] = useState(0);
  const [name, setName] = useState("");
  const [time, setTime] = useState(request.time ?? 0);
  const { data: summary } = useQuery(summaryOptions(selected?.url ?? "", kind === "music"));
  const sounds = useMemo(() => soundsOf(library).filter((sound) => sound.kind === kind), [library, kind]);
  const sample = useAudioSample(() => {});
  const { mutate, isPending } = useStudioWrite<AudioLibraryInput>({
    path: `/api/projects/${project.manifest.id}/audition/library`,
    method: "POST",
    message: kind === "music" ? "Música e trecho adicionados ao projeto." : "Efeito adicionado ao projeto.",
    onSuccess: (data) => {
      onChange(auditionChoices(manifestSchema.parse(data).audition));
      onClose();
    },
  });
  const searched = sounds.filter((sound) => `${sound.title} ${sound.description} ${soundCategoryLabel(sound)} ${sound.file.name}`.toLocaleLowerCase().includes(query.toLocaleLowerCase().trim()));
  const visible = searched.filter((sound) => category === "all" || sound.category === category);
  const categories = Object.entries(soundCategories).filter(([, entry]) => entry.kind === kind);
  const groups = [...new Set(categories.map(([, entry]) => entry.group))];
  const layer = project.manifest.audition.effects.find((entry) => entry.id === request.layerId);
  const selectedDuration = summary?.duration ?? selected?.duration;
  const invalidClip = kind === "music" && (!selectedDuration || offset + project.manifest.duration > selectedDuration + 0.05);

  function initialOffset(sound: LibrarySound) {
    const candidate = project.manifest.audition.music.find((entry) => entry.file === sound.file.path);
    const start = choices.track === sound.file.path ? choices.offset : (candidate?.offset ?? sound.offset);
    return Math.min(start, Math.max(0, (sound.duration ?? 86400) - project.manifest.duration));
  }

  function handleSelect(sound: LibrarySound) {
    sample.stop();
    setSelected(sound);
    setOffset(initialOffset(sound));
  }

  async function handleListen(sound: LibrarySound) {
    if (selected?.key !== sound.key) {
      handleSelect(sound);
    }
    const start = selected?.key === sound.key ? offset : initialOffset(sound);
    await sample.play({
      key: sound.key,
      url: sound.url,
      kind,
      volume: 0.5,
      ...(kind === "music" ? { offset: start, end: start + project.manifest.duration } : {}),
      ...(kind === "effect" && sound.option ? { option: sound.option } : {}),
    }, selected?.key === sound.key);
  }

  return (
    <Modal title={kind === "music" ? "Selecionar música" : "Selecionar efeito"} onClose={onClose} wide className="sound-picker-modal">
      <div className="modal-body sound-picker-body">
        <div className="sound-picker-toolbar">
          <div>
            <p>{layer ? `Nova opção para ${layer.name}` : (kind === "music" ? "Escolha a trilha e o trecho do seu vídeo." : "Sons para cada ação e momento do seu vídeo.")}</p>
            <small>{sounds.length} {kind === "music" ? "músicas" : "efeitos"} no acervo</small>
          </div>
          <label className="sound-picker-search">
            <span>Buscar {kind === "music" ? "música" : "efeito"}</span>
            <span className="audio-search"><Search size={16} /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder={kind === "music" ? "Nome, gênero ou clima" : "Clique, pagamento, scanner…"} /></span>
          </label>
        </div>
        <div className="sound-picker-layout">
          <nav className="sound-picker-categories" aria-label="Categorias de sons">
            <button className={cn(category === "all" && "selected")} aria-pressed={category === "all"} onClick={() => setCategory("all")}>Todas <span>{searched.length}</span></button>
            {groups.map((group) => <div key={group}>
              <h3>{group}</h3>
              {categories.filter(([, entry]) => entry.group === group).map(([value, entry]) => {
                const count = searched.filter((sound) => sound.category === value).length;
                return <button key={value} className={cn(category === value && "selected")} aria-pressed={category === value} onClick={() => setCategory(value)}>{entry.label}<span>{count}</span></button>;
              })}
            </div>)}
          </nav>
          <div className="sound-picker-results">
            <div className="field-title"><h4>{category === "all" ? "Todos os sons" : categories.find(([value]) => value === category)?.[1].label}</h4><span>{visible.length}</span></div>
            <div className="audio-library-options" role="group" aria-label="Sons disponíveis">
              {!visible.length && <EmptyState title="Nenhum som encontrado" description="Tente outro nome ou escolha outra categoria." />}
              {visible.map((sound) => {
                const active = sample.state?.key === sound.key;
                return <div key={sound.key} className={cn("audio-library-option", selected?.key === sound.key && "selected")}>
                  <SampleButton label={sound.title} disabled={isPending || (kind === "music" && !!sound.duration && sound.duration < project.manifest.duration)} playing={active && sample.state?.playing} loading={active && sample.state?.loading} onClick={() => void handleListen(sound)} />
                  <button className="audio-library-choice" aria-pressed={selected?.key === sound.key} disabled={isPending} onClick={() => handleSelect(sound)}>
                    <span><strong>{sound.title}</strong><small>{sound.category ? soundCategories[sound.category].label : ""}{sound.duration ? ` · ${formatDuration(sound.duration)}` : ""}</small></span>
                    {selected?.key === sound.key && <Check size={16} />}
                  </button>
                </div>;
              })}
            </div>
          </div>
          <div className="sound-picker-detail">
            {selected ? <LibraryPreview key={selected.key} sound={selected} videoDuration={project.manifest.duration} offset={offset} onOffset={setOffset} disabled={isPending} sample={sample} /> : <div className="sound-picker-placeholder">
              {kind === "music" ? <Music2 size={32} /> : <AudioLines size={32} />}
              <h3>{kind === "music" ? "Encontre o ritmo do vídeo" : "Dê som às ações"}</h3>
              <p>{kind === "music" ? "Selecione uma música para ouvir e escolher o trecho que vai tocar." : "Selecione um efeito para ouvir a prévia e ver onde ele funciona."}</p>
            </div>}
            {kind === "effect" && !layer && <div className="sound-picker-placement form-stack">
              <label>Nome da camada<input value={name} maxLength={120} placeholder={selected?.category ? soundCategories[selected.category].label : "Ex.: Cliques"} onChange={(event) => setName(event.target.value)} disabled={isPending} /></label>
              <label>Momento no vídeo<span className="number-input"><input type="number" min={0} max={project.manifest.duration} step={0.01} value={time} disabled={isPending} onChange={(event) => setTime(Math.max(0, Math.min(project.manifest.duration, Number(event.target.value))))} /><span>s</span></span></label>
            </div>}
          </div>
        </div>
      </div>
      <div className="modal-footer sound-picker-footer">
        <span>{selected ? `${selected.title}${kind === "music" ? ` · início em ${formatDuration(offset)}` : ""}` : "Selecione um som para continuar"}</span>
        <button className="button" onClick={onClose} disabled={isPending}>Cancelar</button>
        <button className="button primary" disabled={!selected || isPending || invalidClip} onClick={() => {
          if (selected) {
            sample.stop();
            mutate({
              ...(selected.project ? { sourceProject: selected.project.manifest.id } : {}),
              file: selected.file.path,
              kind,
              choices,
              time,
              ...(kind === "music" ? { offset } : {}),
              ...(layer ? { layerId: layer.id } : {}),
              ...(kind === "effect" && !layer ? { name: name.trim() || (selected.category ? soundCategories[selected.category].label : selected.title) } : {}),
            });
          }
        }}>{isPending ? <LoaderCircle size={16} className="spin" /> : <Check size={16} />}{isPending ? "Adicionando…" : (kind === "music" ? "Usar música e trecho" : "Usar este efeito")}</button>
      </div>
    </Modal>
  );
}
