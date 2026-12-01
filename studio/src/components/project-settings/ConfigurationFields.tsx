import {
  Square,
  RectangleHorizontal,
  RectangleVertical,
  Music2,
  AudioLines,
  Mic,
  Captions,
} from "lucide-react";
import type { ProjectConfiguration } from "@shared/contracts";
import {
  videoTypes,
  visualStyles,
  videoPaces,
  videoTransitions,
  videoFormats,
} from "@shared/project-settings";
import { Select } from "@/components/ui/Select";
import { cn } from "@/lib/format";

export type ConfigurationSection = "purpose" | "visual" | "production";
const audioChoices = [
  {
    key: "music",
    label: "Música",
    description: "Trilha de fundo acompanhando o vídeo.",
    icon: Music2,
  },
  {
    key: "soundEffects",
    label: "Efeitos sonoros",
    description: "Sons de ações, movimentos e transições.",
    icon: AudioLines,
  },
  {
    key: "narration",
    label: "Narração",
    description: "Voz conduzindo a apresentação.",
    icon: Mic,
  },
  {
    key: "captions",
    label: "Legendas",
    description: "Texto para acompanhar a fala ou os passos.",
    icon: Captions,
  },
] as const;

export function ConfigurationFields({
  section,
  value,
  onChange,
}: {
  section: ConfigurationSection;
  value: ProjectConfiguration;
  onChange: (value: ProjectConfiguration) => void;
}) {
  function setting<K extends keyof ProjectConfiguration["settings"]>(
    key: K,
    next: ProjectConfiguration["settings"][K],
  ) {
    onChange({ ...value, settings: { ...value.settings, [key]: next } });
  }

  if (section === "purpose") {
    return (
      <div className="form-stack">
        <label>
          Nome do projeto
          <input
            required
            maxLength={120}
            value={value.name}
            onChange={(event) =>
              onChange({ ...value, name: event.target.value })
            }
            placeholder="Ex.: Guia de primeiros passos"
          />
        </label>
        <label>
          Descrição
          <input
            maxLength={5000}
            value={value.description}
            onChange={(event) =>
              onChange({ ...value, description: event.target.value })
            }
            placeholder="O que esta peça apresenta?"
          />
        </label>
        <fieldset className="configuration-options">
          <legend>Qual é o tipo de vídeo?</legend>
          <div className="choice-grid">
            {videoTypes.map((item) => (
              <button
                type="button"
                key={item.value}
                className={cn(
                  "choice-card",
                  value.settings.videoType === item.value && "selected",
                )}
                aria-pressed={value.settings.videoType === item.value}
                onClick={() => setting("videoType", item.value)}
              >
                <strong>{item.label}</strong>
                <span>{item.description}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <label>
          Público
          <input
            maxLength={2000}
            value={value.settings.audience}
            onChange={(event) => setting("audience", event.target.value)}
            placeholder="Para quem é o vídeo?"
          />
        </label>
        <label>
          Objetivo
          <textarea
            rows={2}
            maxLength={2000}
            value={value.settings.goal}
            onChange={(event) => setting("goal", event.target.value)}
            placeholder="O que a pessoa deve entender ou fazer depois de assistir?"
          />
        </label>
        <label>
          Chamada para ação
          <input
            maxLength={2000}
            value={value.settings.callToAction}
            onChange={(event) => setting("callToAction", event.target.value)}
            placeholder="Opcional. Ex.: Comece seu primeiro projeto"
          />
        </label>
      </div>
    );
  }

  if (section === "visual") {
    return (
      <div className="form-stack">
        <fieldset className="configuration-options">
          <legend>Como o vídeo será apresentado?</legend>
          <div className="choice-grid">
            {visualStyles.map((item) => (
              <button
                key={item.value}
                type="button"
                className={cn(
                  "choice-card",
                  value.settings.visualStyle === item.value && "selected",
                )}
                aria-pressed={value.settings.visualStyle === item.value}
                onClick={() => setting("visualStyle", item.value)}
              >
                <strong>{item.label}</strong>
                <span>{item.description}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <label>
          Direção visual
          <textarea
            rows={3}
            maxLength={5000}
            value={value.settings.visualDirection}
            onChange={(event) => setting("visualDirection", event.target.value)}
            placeholder="Cores, tipografia, movimento, referências e cuidados com a interface…"
          />
        </label>
        <fieldset className="format-field">
          <legend>Formato da composição</legend>
          <div className="format-options">
            {videoFormats.map((item) => {
              const Icon = {
                square: Square,
                horizontal: RectangleHorizontal,
                vertical: RectangleVertical,
              }[item.value];
              const selected =
                value.width === item.width && value.height === item.height;
              return (
                <button
                  key={item.value}
                  type="button"
                  className={cn("format-option", selected && "selected")}
                  aria-pressed={selected}
                  onClick={() =>
                    onChange({
                      ...value,
                      width: item.width,
                      height: item.height,
                    })
                  }
                >
                  <Icon size={24} />
                  <strong>{item.label}</strong>
                  <span>{item.ratio}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="two-fields">
          <label>
            Largura em pixels
            <input
              type="number"
              required
              min={64}
              max={7680}
              step={4}
              value={value.width}
              onChange={(event) =>
                onChange({ ...value, width: Number(event.target.value) })
              }
            />
          </label>
          <label>
            Altura em pixels
            <input
              type="number"
              required
              min={64}
              max={7680}
              step={2}
              value={value.height}
              onChange={(event) =>
                onChange({ ...value, height: Number(event.target.value) })
              }
            />
          </label>
        </div>
      </div>
    );
  }

  return (
    <div className="form-stack">
      <div className="two-fields">
        <label>
          Duração total em segundos
          <input
            required
            type="number"
            min={0.5}
            max={3600}
            step={0.01}
            value={value.duration}
            onChange={(event) =>
              onChange({ ...value, duration: Number(event.target.value) })
            }
          />
        </label>
        <label>
          Quadros por segundo
          <input
            required
            type="number"
            min={1}
            max={120}
            step={1}
            value={value.fps}
            onChange={(event) =>
              onChange({ ...value, fps: Number(event.target.value) })
            }
          />
        </label>
      </div>
      <div className="two-fields">
        <div className="field">
          <span>Ritmo do vídeo</span>
          <Select
            label="Ritmo do vídeo"
            value={value.settings.pace}
            options={[...videoPaces]}
            onChange={(next) => setting("pace", next)}
          />
        </div>
        <label>
          Tempo médio de cada cena (s)
          <input
            required
            type="number"
            min={0.5}
            max={300}
            step={0.5}
            value={value.settings.averageSceneDuration}
            onChange={(event) =>
              setting("averageSceneDuration", Number(event.target.value))
            }
          />
        </label>
      </div>
      <p className="helper">
        O tempo médio orienta a construção das cenas. Os tempos do mapa
        continuam editáveis individualmente.
      </p>
      <div className="field">
        <span>Transições entre cenas</span>
        <Select
          label="Transições entre cenas"
          value={value.settings.transition}
          options={[...videoTransitions]}
          onChange={(next) => setting("transition", next)}
        />
      </div>
      <fieldset className="configuration-options">
        <legend>O que o vídeo terá?</legend>
        <div className="audio-choices">
          {audioChoices.map((item) => (
            <label key={item.key} className="audio-choice">
              <item.icon size={19} />
              <span>
                <strong>{item.label}</strong>
                <small>{item.description}</small>
              </span>
              <input
                type="checkbox"
                checked={value.settings[item.key]}
                onChange={(event) => setting(item.key, event.target.checked)}
              />
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

export function ConfigurationSummary({
  value,
}: {
  value: ProjectConfiguration;
}) {
  const { settings } = value;
  const sound = [
    settings.music && "música",
    settings.soundEffects && "efeitos sonoros",
    settings.narration && "narração",
  ]
    .filter((item) => !!item)
    .join(", ");

  return (
    <dl className="configuration-summary">
      <div>
        <dt>Tipo de vídeo</dt>
        <dd>
          {videoTypes.find((item) => item.value === settings.videoType)?.label}
        </dd>
      </div>
      <div>
        <dt>Estilo visual</dt>
        <dd>
          {
            visualStyles.find((item) => item.value === settings.visualStyle)
              ?.label
          }
        </dd>
      </div>
      <div>
        <dt>Composição</dt>
        <dd>
          {value.width} × {value.height} · {value.fps} fps · {value.duration} s
        </dd>
      </div>
      <div>
        <dt>Ritmo</dt>
        <dd>
          {videoPaces.find((item) => item.value === settings.pace)?.label} ·
          média de {settings.averageSceneDuration} s por cena
        </dd>
      </div>
      <div>
        <dt>Áudio</dt>
        <dd>{sound || "Sem música, efeitos ou narração"}</dd>
      </div>
      <div>
        <dt>Legendas</dt>
        <dd>{settings.captions ? "Sim" : "Não"}</dd>
      </div>
    </dl>
  );
}
