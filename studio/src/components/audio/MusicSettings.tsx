import { Timer } from "lucide-react";
import type { Audition, AuditionChoices } from "@shared/contracts";
import type { Clock } from "@/lib/clock";
import { Select } from "@/components/ui/Select";
import { Slider } from "@/components/ui/Slider";

const muffleLevels = [
  { value: "4000", label: "Leve" },
  { value: "2200", label: "Média" },
  { value: "900", label: "Forte" },
];

export function MusicSettings({
  audition,
  clock,
  duration,
  onChange,
}: {
  audition: Audition;
  clock: Clock;
  duration: number;
  onChange: (values: Partial<AuditionChoices>) => void;
}) {
  return (
    <div className="music-settings" aria-label="Ajustes da música selecionada">
      <Slider
        label="Volume da música"
        value={audition.volume}
        max={2}
        onChange={(volume) => onChange({ volume })}
      />
      <label className="inline-field">
        <span>Início do trecho</span>
        <span className="number-input">
          <input
            type="number"
            min={0}
            max={86400}
            step={0.01}
            value={audition.offset}
            onChange={(event) =>
              onChange({
                offset: Math.max(
                  0,
                  Math.min(86400, Number(event.target.value)),
                ),
              })
            }
          />
          <span>s da faixa</span>
        </span>
      </label>
      <details className="audio-advanced">
        <summary>
          Entrada, saída e abafamento
          {audition.muffle.enabled && (
            <span className="badge">Abafamento ativo</span>
          )}
        </summary>
        <div className="field-grid two">
          <label>
            Entrada suave
            <span className="number-input">
              <input
                type="number"
                min={0}
                max={10}
                step={0.1}
                value={audition.fadeIn}
                onChange={(event) =>
                  onChange({ fadeIn: clampFade(event.target.value) })
                }
              />
              <span>s</span>
            </span>
          </label>
          <label>
            Saída suave
            <span className="number-input">
              <input
                type="number"
                min={0}
                max={10}
                step={0.1}
                value={audition.fadeOut}
                onChange={(event) =>
                  onChange({ fadeOut: clampFade(event.target.value) })
                }
              />
              <span>s</span>
            </span>
          </label>
        </div>
        <MuffleField
          audition={audition}
          clock={clock}
          duration={duration}
          onChange={(muffle) => onChange({ muffle })}
        />
      </details>
    </div>
  );
}

function MuffleField({
  audition,
  duration,
  clock,
  onChange,
}: {
  audition: Audition;
  duration: number;
  clock: Clock;
  onChange: (muffle: Audition["muffle"]) => void;
}) {
  const { muffle } = audition;
  return (
    <div className="muffle-field">
      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={muffle.enabled}
          onChange={(event) =>
            onChange({
              ...muffle,
              enabled: event.target.checked,
              until: muffle.until || Math.round(clock.get() * 100) / 100,
            })
          }
        />
        Abafar a música até um momento do vídeo
      </label>
      <div className="muffle-controls">
        <span className="number-input">
          <input
            type="number"
            aria-label="Abafar até, em segundos do vídeo"
            min="0"
            max={duration}
            step="0.01"
            value={muffle.until}
            disabled={!muffle.enabled}
            onChange={(event) =>
              onChange({
                ...muffle,
                until: Math.max(0, Number(event.target.value)),
              })
            }
          />
          <span>s</span>
        </span>
        <button
          className="button small"
          disabled={!muffle.enabled}
          onClick={() =>
            onChange({ ...muffle, until: Math.round(clock.get() * 100) / 100 })
          }
        >
          <Timer size={14} />
          Tempo atual
        </button>
        <div className="field muffle-level">
          <span>Intensidade</span>
          <Select
            label="Intensidade do abafamento"
            size="sm"
            disabled={!muffle.enabled}
            value={nearestLevel(muffle.cutoff)}
            options={muffleLevels}
            onChange={(value) => onChange({ ...muffle, cutoff: Number(value) })}
          />
        </div>
      </div>
      {muffle.again.map((time, index) => (
        <div className="muffle-controls" key={index}>
          <span>{index % 2 === 0 ? "Abafa de novo em" : "Abre de novo em"}</span>
          <span className="number-input">
            <input
              type="number"
              aria-label={index % 2 === 0 ? "Abafar de novo em, em segundos do vídeo" : "Abrir de novo em, em segundos do vídeo"}
              min="0"
              max={duration}
              step="0.01"
              value={time}
              disabled={!muffle.enabled}
              onChange={(event) =>
                onChange({
                  ...muffle,
                  again: muffle.again.map((old, i) => (i === index ? Math.max(0, Number(event.target.value)) : old)),
                })
              }
            />
            <span>s</span>
          </span>
          {index % 2 === 1 && (
            <button
              className="button small"
              disabled={!muffle.enabled}
              onClick={() => onChange({ ...muffle, again: muffle.again.filter((_, i) => i !== index && i !== index - 1) })}
            >
              Tirar
            </button>
          )}
        </div>
      ))}
      <button
        className="button small"
        disabled={!muffle.enabled}
        onClick={() => {
          const now = Math.round(clock.get() * 100) / 100;
          onChange({ ...muffle, again: [...muffle.again, now, Math.min(duration, now + 2)] });
        }}
      >
        <Timer size={14} />
        Abafar de novo no tempo atual
      </button>
    </div>
  );
}

function clampFade(value: string) {
  return Math.max(0, Math.min(10, Number(value) || 0));
}

function nearestLevel(cutoff: number) {
  return muffleLevels.reduce((best, level) =>
    Math.abs(Number(level.value) - cutoff) <
    Math.abs(Number(best.value) - cutoff)
      ? level
      : best,
  ).value;
}
