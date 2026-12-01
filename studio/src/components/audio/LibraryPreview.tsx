import { useCallback, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Music2, AudioLines, RotateCcw, Volume2 } from "lucide-react";
import type { LibrarySound } from "@/lib/sound-library";
import { soundCategoryLabel } from "@/lib/sound-library";
import { summaryOptions } from "@/lib/api";
import { formatDuration } from "@/lib/format";
import { WaveCanvas } from "@/components/audio/WaveCanvas";
import { SampleButton } from "@/components/audio/SampleButton";
import { useAudioSample } from "@/components/audio/useAudioSample";
import { Slider } from "@/components/ui/Slider";

export function LibraryPreview({ sound, videoDuration, offset, onOffset, disabled, sample }: {
  sound: LibrarySound;
  videoDuration: number;
  offset: number;
  onOffset: (value: number) => void;
  disabled: boolean;
  sample: ReturnType<typeof useAudioSample>;
}) {
  const { data: summary, isError } = useQuery(summaryOptions(sound.url));
  const [position, setPosition] = useState(offset);
  const [volume, setVolume] = useState(0.5);
  const duration = summary?.duration ?? sound.duration ?? 0;
  const music = sound.kind === "music";
  const maxOffset = Math.max(0, duration - videoDuration);
  const end = Math.min(duration, offset + videoDuration);
  const tooShort = music && duration > 0 && duration < videoDuration;
  const waveTone = useCallback((value: number) => ({
    color: music && value * duration >= offset && value * duration <= end ? "--accent" : "--faint",
  }), [music, duration, offset, end]);

  useEffect(() => {
    if (!sample.state?.playing) {
      return;
    }
    const timer = window.setInterval(() => setPosition(sample.getPosition()), 50);
    return () => window.clearInterval(timer);
  }, [sample.state?.playing, sample.getPosition]);

  async function handlePlay(toggle = true) {
    await sample.play({
      key: sound.key,
      url: sound.url,
      kind: music ? "music" : "effect",
      volume,
      ...(music ? { offset, end } : {}),
      ...(!music && sound.option ? { option: sound.option } : {}),
    }, toggle);
  }

  function handleOffset(value: number) {
    const next = Math.round(Math.max(0, Math.min(maxOffset, value)) * 100) / 100;
    sample.stop();
    setPosition(next);
    onOffset(next);
  }

  return (
    <section className="library-preview" aria-label={`Prévia de ${sound.title}`}>
      <header>
        <span className="library-preview-icon">{music ? <Music2 size={24} /> : <AudioLines size={24} />}</span>
        <span>
          <small>{soundCategoryLabel(sound)}</small>
          <h3>{sound.title}</h3>
        </span>
      </header>
      <p className="library-preview-description">{sound.description}</p>
      <div className="library-preview-player">
        <div className="library-preview-controls">
          <SampleButton
            label={sound.title}
            playing={sample.state?.key === sound.key && sample.state.playing}
            loading={sample.state?.key === sound.key && sample.state.loading}
            disabled={disabled || !duration || tooShort}
            onClick={() => void handlePlay()}
          />
          <span>{formatDuration(position)} <small>/ {formatDuration(duration)}</small></span>
          <button
            className="icon-button"
            aria-label="Ouvir do início do trecho"
            data-tooltip="Ouvir do início do trecho"
            disabled={disabled || !duration || tooShort}
            onClick={() => { setPosition(offset); void handlePlay(false); }}
          ><RotateCcw size={15} /></button>
        </div>
        <div className="library-preview-wave">
          {summary ? <WaveCanvas
            peaks={summary.peaks}
            from={0}
            to={duration}
            tone={waveTone}
          /> : <span className="lane-status" role="status">{isError ? "Não foi possível carregar o áudio." : "Carregando forma de onda…"}</span>}
          {music && duration > 0 && <>
            <span className="library-preview-region" style={{ left: `${offset / duration * 100}%`, width: `${(end - offset) / duration * 100}%` }} />
            <input
              type="range"
              className="library-wave-input"
              aria-label="Escolher início do trecho na forma de onda"
              min={0}
              max={duration}
              step={0.01}
              value={offset}
              disabled={disabled || tooShort}
              onChange={(event) => handleOffset(Number(event.target.value))}
            />
          </>}
          {duration > 0 && <span className="library-preview-playhead" style={{ left: `${Math.min(100, position / duration * 100)}%` }} />}
        </div>
        <div className="library-preview-scale"><span>0:00</span><span>{formatDuration(duration)}</span></div>
      </div>
      {music && <div className="library-clip-settings">
        <div className="field-title"><h4>Trecho que toca no vídeo</h4><span>{formatDuration(videoDuration)}</span></div>
        <label>
          Início na música
          <span className="number-input">
            <input type="number" min={0} max={maxOffset} step={0.01} value={offset} disabled={disabled || !duration || tooShort} onChange={(event) => handleOffset(Number(event.target.value))} />
            <span>s</span>
          </span>
        </label>
        <input type="range" aria-label="Início do trecho da música" min={0} max={maxOffset} step={0.01} value={Math.min(offset, maxOffset)} disabled={disabled || !duration || tooShort} onChange={(event) => handleOffset(Number(event.target.value))} />
        <p className="helper">De {formatDuration(offset)} a {formatDuration(end)} da faixa. Clique na forma de onda ou arraste para escolher.</p>
        {tooShort && <p className="library-preview-error" role="alert">Esta música é mais curta que o vídeo. Escolha uma faixa com pelo menos {formatDuration(videoDuration)}.</p>}
      </div>}
      <div className="library-preview-volume">
        <Volume2 size={16} />
        <Slider label="Volume da prévia" value={volume} max={1} disabled={disabled} onChange={(value) => { setVolume(value); sample.setVolume(value); }} />
      </div>
      <p className="helper">{sound.projects.length ? `Disponível em ${sound.projects.map((entry) => entry.manifest.name).join(", ")}.` : "Acervo compartilhado, disponível em todos os projetos."}</p>
    </section>
  );
}
