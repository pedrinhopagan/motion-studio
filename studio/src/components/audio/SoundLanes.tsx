import { useCallback, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { Music2, Volume2, VolumeX } from "lucide-react";
import { isMuffled, muffleMarks, type Audition, type Muffle, type SoundLayer } from "@shared/contracts";
import { audioPeaks, selectedOption } from "@/lib/audio";
import { cn, shortTime } from "@/lib/format";
import { WaveCanvas } from "@/components/audio/WaveCanvas";

// Faixas de som alinhadas ao mapa de cenas: a música no trecho que toca com o
// vídeo e uma faixa por camada de efeito, com cada momento em que ela toca.
export function SoundLanes({
  audition,
  duration,
  music,
  musicLabel,
  musicError,
  effects,
  focused,
  mutedLanes,
  original,
  onToggle,
  onFocus,
  onEdit,
  onSeek,
  onHit,
  onOffset,
  onMuffle,
}: {
  audition: Audition;
  duration: number;
  music?: AudioBuffer;
  musicLabel: string;
  musicError?: string;
  effects: Map<string, AudioBuffer>;
  focused?: string;
  mutedLanes: Set<string>;
  original: boolean;
  onToggle: (key: string) => void;
  onFocus: (layer?: string) => void;
  onEdit: (layer?: string) => void;
  onSeek: (time: number) => void;
  onHit: (layer: string, index: number) => void;
  onOffset: (offset: number) => void;
  onMuffle: (muffle: Muffle) => void;
}) {
  const timeAt = (event: { clientX: number }, element: Element) => {
    const rect = element.getBoundingClientRect();
    return Math.max(
      0,
      Math.min(duration, ((event.clientX - rect.left) / rect.width) * duration),
    );
  };

  return (
    <>
      <div
        className={cn(
          "lane lane-music",
          mutedLanes.has("music") && "lane-muted",
        )}
      >
        <div className="lane-controls">
          <button className="lane-head" onClick={() => onEdit()}>
            <strong>
              <Music2 size={12} />
              Música
            </strong>
            <small>{audition.track ? musicLabel : "Sem música"}</small>
          </button>
          <LaneToggle
            label="Música"
            enabled={!mutedLanes.has("music")}
            onToggle={() => onToggle("music")}
          />
        </div>
        {audition.track ? (
          <MusicLane
            audition={audition}
            duration={duration}
            buffer={music}
            error={musicError}
            onSeek={onSeek}
            onOffset={onOffset}
            onMuffle={onMuffle}
          />
        ) : (
          <div
            className="lane-body lane-empty"
            onClick={(event) => onSeek(timeAt(event, event.currentTarget))}
          >
            Escolha uma música no editor abaixo
          </div>
        )}
      </div>
      {audition.effects.map((layer) => (
        <EffectLane
          key={layer.id}
          layer={layer}
          duration={duration}
          buffer={effects.get(layer.selected)}
          focused={focused === layer.id}
          enabled={!mutedLanes.has(`effect:${layer.id}`)}
          onToggle={() => onToggle(`effect:${layer.id}`)}
          onFocus={() => onEdit(layer.id)}
          onSeek={(event, element) => {
            onFocus(layer.id);
            onSeek(timeAt(event, element));
          }}
          onHit={(index) => onHit(layer.id, index)}
        />
      ))}
      {original && (
        <div
          className={cn(
            "lane lane-original",
            mutedLanes.has("original") && "lane-muted",
          )}
        >
          <div className="lane-controls">
            <span className="lane-head">
              <strong>Áudio do render</strong>
              <small>Mixagem original</small>
            </span>
            <LaneToggle
              label="Áudio original"
              enabled={!mutedLanes.has("original")}
              onToggle={() => onToggle("original")}
            />
          </div>
          <div className="lane-body lane-empty">
            Volume original: {Math.round(audition.originalVolume * 100)}%
          </div>
        </div>
      )}
    </>
  );
}

function MusicLane({
  audition,
  duration,
  buffer,
  error,
  onSeek,
  onOffset,
  onMuffle,
}: {
  audition: Audition;
  duration: number;
  buffer?: AudioBuffer;
  error?: string;
  onSeek: (time: number) => void;
  onOffset: (offset: number) => void;
  onMuffle: (muffle: Muffle) => void;
}) {
  const drag = useRef<{ x: number; offset: number; moved: boolean }>(undefined);
  const { offset, muffle, fadeIn, fadeOut } = audition;
  const maxOffset = buffer ? Math.max(0, buffer.duration - 0.01) : 86400;
  const clamp = (value: number) =>
    Math.round(Math.max(0, Math.min(maxOffset, value)) * 100) / 100;

  function handleKey(event: KeyboardEvent) {
    const step = event.shiftKey ? 1 : 0.05;
    const moves: Record<string, number> = {
      ArrowLeft: offset - step,
      ArrowRight: offset + step,
    };
    if (event.key in moves) {
      event.preventDefault();
      event.stopPropagation();
      onOffset(clamp(moves[event.key]));
    }
  }

  function handleMove(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    if (!state) {
      return;
    }
    const delta = event.clientX - state.x;
    if (Math.abs(delta) > 3) {
      state.moved = true;
    }
    if (state.moved) {
      const width = event.currentTarget.getBoundingClientRect().width;
      onOffset(clamp(state.offset - (delta / width) * duration));
    }
  }

  const tone = useCallback((position: number) => {
    const time = position * duration;
    const envelope =
      Math.min(1, fadeIn ? time / fadeIn : 1) *
      Math.min(1, fadeOut ? (duration - time) / fadeOut : 1);
    const muffled = isMuffled(muffle, time);
    return {
      color: muffled ? "--wave-muffled" : "--wave-music",
      gain: Math.max(0.08, envelope),
    };
  }, [duration, fadeIn, fadeOut, muffle]);

  return (
    <div className="lane-body">
      <div
        className="music-lane"
        role="slider"
        tabIndex={0}
        aria-label="Trecho da música: arraste para mudar o início"
        aria-valuemin={0}
        aria-valuemax={Math.round(maxOffset * 100) / 100}
        aria-valuenow={offset}
        aria-valuetext={`Começa em ${shortTime(offset)} da faixa`}
        title="Arraste para mudar o trecho da música. Clique para ir ao tempo."
        onKeyDown={handleKey}
        onPointerDown={(event) => {
          if (event.button === 0) {
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { x: event.clientX, offset, moved: false };
          }
        }}
        onPointerMove={handleMove}
        onPointerUp={(event) => {
          const state = drag.current;
          drag.current = undefined;
          if (state && !state.moved) {
            const rect = event.currentTarget.getBoundingClientRect();
            onSeek(((event.clientX - rect.left) / rect.width) * duration);
          }
        }}
        onPointerCancel={() => (drag.current = undefined)}
      >
        {buffer ? (
          <WaveCanvas
            peaks={audioPeaks(buffer)}
            from={offset}
            to={offset + duration}
            tone={tone}
          />
        ) : (
          <span className={cn("lane-status", error && "failed")}>
            {error ?? "Lendo a faixa…"}
          </span>
        )}
      </div>
      {muffle.enabled &&
        muffleMarks(muffle).map((mark, index, marks) => (
          <MuffleCue
            key={index}
            until={mark}
            opens={marks.toSorted((a, b) => a - b).indexOf(mark) % 2 === 0}
            duration={duration}
            onChange={(time) =>
              onMuffle(
                index === 0
                  ? { ...muffle, until: time }
                  : { ...muffle, again: muffle.again.map((old, i) => (i === index - 1 ? time : old)) },
              )
            }
          />
        ))}
    </div>
  );
}

function MuffleCue({
  until,
  opens,
  duration,
  onChange,
}: {
  until: number;
  opens: boolean;
  duration: number;
  onChange: (until: number) => void;
}) {
  const drag = useRef<{ x: number; until: number }>(undefined);
  const maxTime = Math.min(duration, 3600);
  const clamp = (value: number) =>
    Math.max(0, Math.min(maxTime, Math.round(value * 100) / 100));

  function handleMove(event: PointerEvent<HTMLButtonElement>) {
    const state = drag.current;
    const lane = event.currentTarget.parentElement;

    if (!state || !lane) {
      return;
    }

    const delta = event.clientX - state.x;
    onChange(
      clamp(state.until + (delta / lane.getBoundingClientRect().width) * duration),
    );
  }

  function handleKey(event: KeyboardEvent<HTMLButtonElement>) {
    const step = event.shiftKey ? 1 : 0.05;
    const moves: Record<string, number> = {
      ArrowLeft: until - step,
      ArrowRight: until + step,
      Home: 0,
      End: maxTime,
    };

    if (event.key in moves) {
      event.preventDefault();
      event.stopPropagation();
      onChange(clamp(moves[event.key]));
    }
  }

  return (
    <button
      className="lane-cue"
      style={{ left: `${(Math.min(until, duration) / duration) * 100}%` }}
      role="slider"
      aria-label={opens ? "Fim do som abafado" : "Início do som abafado"}
      aria-valuemin={0}
      aria-valuemax={maxTime}
      aria-valuenow={Math.min(until, maxTime)}
      aria-valuetext={shortTime(until)}
      title={`${opens ? "A música abre" : "A música abafa"} em ${shortTime(until)}. Arraste para ajustar.`}
      onKeyDown={handleKey}
      onPointerDown={(event) => {
        if (event.button !== 0) {
          return;
        }

        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, until: Math.min(until, maxTime) };
      }}
      onPointerMove={handleMove}
      onPointerUp={(event) => {
        handleMove(event);
        drag.current = undefined;
        event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      onPointerCancel={() => (drag.current = undefined)}
      onLostPointerCapture={() => (drag.current = undefined)}
    >
      <span>{opens ? "abre" : "abafa"}</span>
    </button>
  );
}

const effectWaveTone = () => ({ color: "--wave-effect" });

function EffectLane({
  layer,
  duration,
  buffer,
  focused,
  enabled,
  onToggle,
  onFocus,
  onSeek,
  onHit,
}: {
  layer: SoundLayer;
  duration: number;
  buffer?: AudioBuffer;
  focused: boolean;
  enabled: boolean;
  onToggle: () => void;
  onFocus: () => void;
  onSeek: (event: { clientX: number }, element: Element) => void;
  onHit: (index: number) => void;
}) {
  const option = selectedOption(layer);
  return (
    <div
      className={cn(
        "lane lane-effect",
        focused && "focused",
        !enabled && "lane-muted",
      )}
    >
      <div className="lane-controls">
        <button className="lane-head" aria-pressed={focused} onClick={onFocus}>
          <strong>{layer.name}</strong>
          <small>{option?.label ?? "Sem som"}</small>
        </button>
        <LaneToggle label={layer.name} enabled={enabled} onToggle={onToggle} />
      </div>
      <div
        className={cn("lane-body", !option && "muted")}
        onClick={(event) => onSeek(event, event.currentTarget)}
      >
        {option?.stem && buffer && (
          <WaveCanvas
            peaks={audioPeaks(buffer)}
            from={option.start}
            to={option.start + duration}
            tone={effectWaveTone}
          />
        )}
        {layer.hits.map((hit, index) => (
          <button
            key={index}
            className={cn("lane-hit", option?.stem && "peak")}
            style={{ left: `${(hit.time / duration) * 100}%` }}
            aria-label={`${layer.name}${hit.label ? `, ${hit.label}` : ""}: ouvir em ${shortTime(hit.time)}`}
            title={`${hit.label ? `${hit.label} · ` : ""}${shortTime(hit.time)}`}
            onClick={(event) => {
              event.stopPropagation();
              onHit(index);
            }}
          />
        ))}
      </div>
    </div>
  );
}

function LaneToggle({
  label,
  enabled,
  onToggle,
}: {
  label: string;
  enabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      className={cn("lane-toggle", enabled && "enabled")}
      role="switch"
      aria-checked={enabled}
      aria-label={`Som de ${label}`}
      data-tooltip={enabled ? "Silenciar na prévia" : "Ligar som na prévia"}
      onClick={onToggle}
    >
      {enabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
      <span>{enabled ? "On" : "Off"}</span>
    </button>
  );
}
