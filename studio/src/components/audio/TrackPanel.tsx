import { useMemo } from "react";
import {
  Copy,
  LoaderCircle,
  Music2,
  Pause,
  Play,
  RotateCcw,
  Save,
} from "lucide-react";
import {
  auditionChoices,
  type Audition,
  type AuditionChoices,
  type Project,
  type SoundLayer,
} from "@shared/contracts";
import type { Clock } from "@/lib/clock";
import type { AgentRequest } from "@/lib/agent-prompts";
import { auditionSummary, musicCandidates } from "@/lib/audio-decisions";
import { useStudioWrite } from "@/lib/api";
import { MusicSettings } from "@/components/audio/MusicSettings";
import { EffectCard } from "@/components/audio/EffectCard";
import { NewSound } from "@/components/audio/NewSound";
import { SampleButton } from "@/components/audio/SampleButton";
import { Select } from "@/components/ui/Select";
import { Slider } from "@/components/ui/Slider";
import { useCopy } from "@/components/ui/Toast";

export function TrackPanel({
  project,
  audition,
  choices,
  onChange,
  clock,
  duration,
  canPreview,
  playing,
  isVideo,
  focused,
  cursor,
  sample,
  onFocus,
  onListen,
  onHit,
  onSample,
  onMusicSample,
  onNewSound,
}: {
  project: Project;
  audition: Audition;
  choices: AuditionChoices;
  onChange: (choices: AuditionChoices) => void;
  clock: Clock;
  duration: number;
  canPreview: boolean;
  playing: boolean;
  isVideo: boolean;
  focused?: string;
  cursor?: { layer: string; index: number };
  sample?: { key: string; playing: boolean; loading: boolean };
  onFocus: (layer?: string) => void;
  onListen: () => void;
  onHit: (layer: string, index: number) => void;
  onSample: (layer: SoundLayer, file: string, toggle?: boolean) => void;
  onMusicSample: (file: string, offset: number, toggle?: boolean) => void;
  onNewSound: (kind: "library" | "agent", request: AgentRequest) => void;
}) {
  const saved = project.manifest.audition;
  const dirty =
    JSON.stringify(auditionChoices(audition)) !==
    JSON.stringify(auditionChoices(saved));
  const copy = useCopy();
  const { mutate: save, isPending: saving } = useStudioWrite<AuditionChoices>({
    path: `/api/projects/${project.manifest.id}/audition`,
    method: "PUT",
    message: "Decisões de áudio salvas.",
  });
  const candidates = useMemo(() => musicCandidates(project), [project]);
  const set = (values: Partial<AuditionChoices>) =>
    onChange({ ...choices, ...values });
  const musicActive = sample?.key === `music:${audition.track}`;

  return (
    <div className="track-panel">
      <header className="panel-heading">
        <div>
          <h3>Áudio da composição</h3>
          <p>Escolha os sons e compare na prévia.</p>
        </div>
        <button
          className="button small"
          disabled={!canPreview}
          onClick={onListen}
        >
          {playing ? <Pause size={14} /> : <Play size={14} />}
          {playing ? "Pausar prévia" : "Ouvir na prévia"}
        </button>
      </header>
      <div className="audio-sections">
        <section
          className="track-section music-section"
          aria-labelledby="music-title"
        >
          <div className="audio-section-heading">
            <h4 id="music-title">
              <Music2 size={16} />
              Música
            </h4>
            <NewSound
              label="Novo som para a música"
              onLibrary={() => onNewSound("library", { kind: "music" })}
              onAgent={() => onNewSound("agent", { kind: "music" })}
            />
          </div>
          <div className="audio-selection">
            <div className="field">
              <span>Música selecionada</span>
              <Select
                label="Música selecionada"
                value={audition.track}
                options={[
                  { value: "", label: "Sem música" },
                  ...candidates.map((candidate) => ({
                    value: candidate.file,
                    label: candidate.label,
                    hint: candidate.description || undefined,
                  })),
                ]}
                onChange={(track) => {
                  const offset =
                    track === audition.track
                      ? audition.offset
                      : (candidates.find((entry) => entry.file === track)
                          ?.offset ?? 0);
                  set({ track, offset });
                  onMusicSample(track, offset);
                }}
              />
            </div>
            <SampleButton
              label="música selecionada"
              playing={musicActive && sample?.playing}
              loading={musicActive && sample?.loading}
              disabled={!audition.track}
              onClick={() =>
                onMusicSample(audition.track, audition.offset, true)
              }
            />
          </div>
          {musicActive && sample?.playing && (
            <small className="sample-status" role="status">
              Ouvindo a música isolada
            </small>
          )}
          {audition.track ? (
            <MusicSettings
              audition={audition}
              clock={clock}
              duration={duration}
              onChange={set}
            />
          ) : (
            <p className="helper">Escolha uma música ou use Novo som.</p>
          )}
        </section>
        <section
          className="track-section effects-section"
          aria-labelledby="effects-title"
        >
          <div className="audio-section-heading">
            <h4 id="effects-title">
              Efeitos<span>{audition.effects.length}</span>
            </h4>
            <NewSound
              label="Novo som para os efeitos"
              onLibrary={() =>
                onNewSound("library", { kind: "effect", time: clock.get() })
              }
              onAgent={() =>
                onNewSound("agent", { kind: "effect", time: clock.get() })
              }
            />
          </div>
          {!audition.effects.length && (
            <p className="helper">
              Adicione um som da biblioteca ou peça opções ao agent.
            </p>
          )}
          <div className="layer-list">
            {audition.effects.map((layer) => (
              <EffectCard
                key={layer.id}
                layer={layer}
                focused={focused === layer.id}
                position={cursor?.layer === layer.id ? cursor.index : undefined}
                sample={sample}
                onFocus={() => onFocus(layer.id)}
                onHit={(index) => onHit(layer.id, index)}
                onPick={(selected) => {
                  set({
                    effects: {
                      ...choices.effects,
                      [layer.id]: { selected, volume: layer.volume },
                    },
                  });
                  onSample(layer, selected);
                }}
                onSample={() => onSample(layer, layer.selected, true)}
                onVolume={(volume) =>
                  set({
                    effects: {
                      ...choices.effects,
                      [layer.id]: { selected: layer.selected, volume },
                    },
                  })
                }
                onNewSound={(kind) =>
                  onNewSound(kind, { kind: "effect", layerId: layer.id })
                }
              />
            ))}
          </div>
        </section>
      </div>
      {isVideo && (
        <details className="audio-advanced">
          <summary>Áudio original do render</summary>
          <Slider
            label="Volume do áudio original"
            value={audition.originalVolume}
            onChange={(originalVolume) => set({ originalVolume })}
          />
        </details>
      )}
      <footer className="panel-actions">
        <button
          className="button small ghost copy-track"
          onClick={() =>
            void copy(
              auditionSummary(audition, candidates),
              "Decisões de áudio copiadas.",
            )
          }
        >
          <Copy size={14} />
          Copiar decisões
        </button>
        {dirty && <span className="dirty-badge">Não salvo</span>}
        <button
          className="button small ghost"
          disabled={!dirty || saving}
          onClick={() => onChange(auditionChoices(saved))}
        >
          <RotateCcw size={14} />
          Descartar
        </button>
        <button
          className="button small"
          disabled={!dirty || saving}
          onClick={() => save(auditionChoices(audition))}
        >
          {saving ? (
            <LoaderCircle size={14} className="spin" />
          ) : (
            <Save size={14} />
          )}
          {saving ? "Salvando…" : "Salvar áudio"}
        </button>
      </footer>
    </div>
  );
}
