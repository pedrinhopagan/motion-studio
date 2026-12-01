import { useState } from "react";
import { Play } from "lucide-react";
import type { SoundLayer } from "@shared/contracts";
import { cn, shortTime } from "@/lib/format";
import { Select } from "@/components/ui/Select";
import { Slider } from "@/components/ui/Slider";
import { NewSound } from "@/components/audio/NewSound";
import { SampleButton } from "@/components/audio/SampleButton";

export function EffectCard({
  layer,
  focused,
  position,
  sample,
  onFocus,
  onHit,
  onPick,
  onSample,
  onVolume,
  onNewSound,
}: {
  layer: SoundLayer;
  focused: boolean;
  position?: number;
  sample?: { key: string; playing: boolean; loading: boolean };
  onFocus: () => void;
  onHit: (index: number) => void;
  onPick: (file: string) => void;
  onSample: () => void;
  onVolume: (volume: number) => void;
  onNewSound: (kind: "library" | "agent") => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const hits = layer.hits
    .map((hit, index) => ({ hit, index }))
    .sort((a, b) => a.hit.time - b.hit.time);
  const visible = expanded ? hits : hits.slice(0, 6);
  const active = sample?.key === `effect:${layer.id}:${layer.selected}`;
  const playing = active && sample?.playing;

  return (
    <article
      id={`layer-${layer.id}`}
      className={cn("layer-card", focused && "focused")}
      onFocus={onFocus}
    >
      <header>
        <div>
          <strong>{layer.name}</strong>
          <small>
            {hits.length} {hits.length === 1 ? "momento" : "momentos"}
          </small>
        </div>
        <NewSound
          label={`Novo som para ${layer.name}`}
          onLibrary={() => onNewSound("library")}
          onAgent={() => onNewSound("agent")}
        />
      </header>
      <div className="audio-selection">
        <Select
          label={`Som de ${layer.name}`}
          size="sm"
          value={layer.selected}
          options={[
            { value: "", label: "Sem som" },
            ...layer.options.map((option) => ({
              value: option.file,
              label: option.label,
              ...(option.stem ? { hint: "Som contínuo" } : {}),
            })),
          ]}
          onChange={onPick}
        />
        <SampleButton
          label={`som de ${layer.name}`}
          playing={playing}
          loading={active && sample?.loading}
          disabled={!layer.selected}
          onClick={onSample}
        />
      </div>
      <Slider
        label="Volume do efeito"
        value={layer.volume}
        max={2}
        disabled={!layer.selected}
        onChange={onVolume}
      />
      {!!hits.length && (
        <div className="effect-moments">
          <span>Ouvir na cena</span>
          <div>
            {visible.map(({ hit, index }) => (
              <button
                key={index}
                className={cn("time-chip", position === index && "selected")}
                aria-label={`Ouvir ${layer.name}${hit.label ? `, ${hit.label}` : ""} em ${shortTime(hit.time)}`}
                data-tooltip={hit.label}
                onClick={() => onHit(index)}
              >
                <Play size={10} />
                {shortTime(hit.time)}
              </button>
            ))}
            {hits.length > 6 && (
              <button
                className="text-button"
                aria-expanded={expanded}
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? "Ver menos" : `+${hits.length - 6} momentos`}
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
