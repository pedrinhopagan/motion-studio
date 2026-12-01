import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { SoundOption } from "@shared/contracts";
import { audioOptions } from "@/lib/api";
import { audioContext, AudioSamplePlayer } from "@/lib/audio";
import { useToast } from "@/components/ui/Toast";

export interface AudioSample {
  key: string;
  url: string;
  kind: "music" | "effect";
  volume: number;
  option?: SoundOption;
  offset?: number;
  end?: number;
}

export function useAudioSample(onBeforePlay: () => void) {
  const client = useQueryClient();
  const toast = useToast();
  const player = useRef<AudioSamplePlayer>(undefined);
  const current = useRef<{ sample: AudioSample; position: number }>(undefined);
  const generation = useRef(0);
  const [state, setState] = useState<{
    key: string;
    playing: boolean;
    loading: boolean;
  }>();
  const beforePlay = useRef(onBeforePlay);
  beforePlay.current = onBeforePlay;

  useEffect(() => {
    player.current = new AudioSamplePlayer();
    return () => {
      generation.current++;
      player.current?.dispose();
      player.current = undefined;
    };
  }, []);

  function stop() {
    generation.current++;
    player.current?.pause();
    current.current = undefined;
    setState(undefined);
  }

  async function play(sample: AudioSample, toggle = false) {
    if (
      toggle &&
      current.current?.sample.key === sample.key &&
      state?.playing
    ) {
      generation.current++;
      current.current.position = player.current?.pause() ?? 0;
      setState({ key: sample.key, playing: false, loading: false });
      return;
    }

    const position =
      toggle && current.current?.sample.key === sample.key
        ? current.current.position
        : (sample.offset ?? 0);
    const version = ++generation.current;
    player.current?.pause();
    current.current = { sample, position };
    beforePlay.current();
    setState({ key: sample.key, playing: false, loading: true });

    try {
      await audioContext().resume();
      const buffer = await client.fetchQuery(audioOptions(sample.url));

      if (version !== generation.current || !player.current) {
        return;
      }

      player.current.play({
        ...sample,
        buffer,
        position,
        onEnded: () => {
          if (version === generation.current) {
            if (current.current) {
              current.current.position = sample.offset ?? 0;
            }
            setState({ key: sample.key, playing: false, loading: false });
          }
        },
      });

      setState({ key: sample.key, playing: true, loading: false });
    } catch (error) {
      if (version === generation.current) {
        setState(undefined);
        toast(
          error instanceof Error
            ? error.message
            : "Não foi possível ouvir esse som.",
          "error",
        );
      }
    }
  }

  return {
    state,
    play,
    stop,
    getPosition: useCallback(() => player.current?.getPosition() ?? 0, []),
    setVolume: (volume: number) => player.current?.setVolume(volume),
  };
}
