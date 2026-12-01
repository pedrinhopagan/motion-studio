import { useCallback, useEffect, useRef, useState } from "react";
import { livePreviewStatusSchema, type Audition } from "@shared/contracts";
import { AuditionMixer } from "@/lib/audio";
import type { Clock } from "@/lib/clock";

export type StageMode = "video" | "live";

export function useStagePlayback({
  mode,
  clock,
  fps,
  duration: fallbackDuration,
  origin,
  revision,
  enabled,
  audition,
  mutedLanes,
  musicBuffer,
  effectBuffers,
  beforePlay,
}: {
  mode: StageMode;
  clock: Clock;
  fps: number;
  duration: number;
  origin: string;
  revision: string;
  enabled: boolean;
  audition: Audition;
  mutedLanes: Set<string>;
  musicBuffer: AudioBuffer | undefined;
  effectBuffers: Map<string, AudioBuffer>;
  beforePlay?: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const iframe = useRef<HTMLIFrameElement>(null);
  const mixer = useRef<AuditionMixer>(undefined);
  const pendingSeek = useRef<number | undefined>(undefined);
  const active = useRef(false);
  const prepare = useRef(beforePlay);
  prepare.current = beforePlay;

  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState(true);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [mediaDuration, setMediaDuration] = useState(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  const duration = mode === "video" ? mediaDuration || fallbackDuration : fallbackDuration;
  const available = enabled && (mode === "video" || ready);

  const syncMixer = useCallback(
    (time: number, isPlaying: boolean, rate: number) => {
      mixer.current?.sync(time, duration, isPlaying, rate);
    },
    [duration],
  );

  const publishLive = useCallback(
    (time: number, isPlaying: boolean, rate: number) => {
      clock.set(time);
      iframe.current?.contentWindow?.postMessage(
        { type: "motion-studio:seek", time },
        origin,
      );
      syncMixer(time, isPlaying, rate);
    },
    [clock, origin, syncMixer],
  );

  const publishVideo = useCallback(() => {
    const element = video.current;
    if (element) {
      clock.set(element.currentTime);
      syncMixer(
        element.currentTime,
        !element.paused && !element.ended,
        element.playbackRate,
      );
    }
  }, [clock, syncMixer]);

  useEffect(() => {
    const instance = new AuditionMixer();
    mixer.current = instance;
    return () => {
      instance.dispose();
      mixer.current = undefined;
    };
  }, []);

  useEffect(() => {
    const element = video.current;
    if (mode === "video" && element) {
      mixer.current?.attach(element);
    }
  }, [mode, revision]);

  useEffect(() => {
    mixer.current?.setBuffers(
      audition.track ? musicBuffer : undefined,
      effectBuffers,
    );
    mixer.current?.configure(audition, mutedLanes);
    mixer.current?.setOutput(volume, muted);
    mixer.current?.sync(clock.get(), duration, playing, speed);
  }, [
    audition,
    mutedLanes,
    musicBuffer,
    effectBuffers,
    volume,
    muted,
    duration,
    playing,
    speed,
    clock,
  ]);

  useEffect(() => {
    if (mode !== "live") {
      return;
    }

    setReady(false);
    setError("");
    setPlaying(false);
    active.current = false;

    if (!enabled) {
      return;
    }

    const deadline = setTimeout(() => {
      setError(
        "A composição não ficou pronta. Abra a fonte em outra aba para conferir o carregamento.",
      );
    }, 18000);

    const receive = (event: MessageEvent<unknown>) => {
      if (
        event.origin !== origin ||
        event.source !== iframe.current?.contentWindow
      ) {
        return;
      }

      const result = livePreviewStatusSchema.safeParse(event.data);
      if (!result.success) {
        return;
      }

      clearTimeout(deadline);
      setReady(result.data.ready);
      setError(result.data.error ?? "");

      if (result.data.ready) {
        publishLive(clock.get(), false, 1);
      } else {
        active.current = false;
        setPlaying(false);
      }
    };

    addEventListener("message", receive);
    return () => {
      clearTimeout(deadline);
      active.current = false;
      removeEventListener("message", receive);
      mixer.current?.sync(clock.get(), duration, false, 1);
    };
  }, [mode, enabled, revision, origin, clock, duration, publishLive]);

  useEffect(() => {
    if (mode === "live") {
      if (!enabled || !ready) {
        return;
      }
      if (!playing) {
        publishLive(clock.get(), false, speed);
        return;
      }
      let previous = performance.now();
      let handle = requestAnimationFrame(function tick(now) {
        const next = clock.get() + ((now - previous) / 1000) * speed;
        previous = now;
        if (next >= duration && !loop) {
          active.current = false;
          publishLive(duration, false, speed);
          setPlaying(false);
          return;
        }
        publishLive(next >= duration ? next % duration : next, true, speed);
        handle = requestAnimationFrame(tick);
      });
      return () => cancelAnimationFrame(handle);
    }

    if (!playing) {
      publishVideo();
      return;
    }
    let handle = requestAnimationFrame(function tick() {
      publishVideo();
      handle = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(handle);
  }, [
    mode,
    enabled,
    ready,
    playing,
    speed,
    loop,
    duration,
    clock,
    publishLive,
    publishVideo,
  ]);

  useEffect(() => {
    if (mode === "video" && video.current) {
      video.current.playbackRate = speed;
      publishVideo();
    }
  }, [mode, speed, publishVideo]);

  const pause = useCallback(() => {
    active.current = false;
    if (mode === "video") {
      video.current?.pause();
      return;
    }
    setPlaying(false);
    syncMixer(clock.get(), false, speed);
  }, [mode, clock, speed, syncMixer]);

  const seek = useCallback(
    (value: number) => {
      const next = Math.max(0, Math.min(value, duration));
      if (mode === "live") {
        publishLive(next, playing, speed);
        return;
      }
      const element = video.current;
      if (element && element.readyState > 0) {
        element.currentTime = next;
        publishVideo();
      } else {
        pendingSeek.current = next;
      }
      clock.set(next);
    },
    [mode, duration, playing, speed, clock, publishLive, publishVideo],
  );

  const toggle = useCallback(async () => {
    if (mode === "live") {
      if (!ready) {
        return;
      }
      if (active.current) {
        pause();
        return;
      }
      if (clock.get() >= duration) {
        seek(0);
      }
      active.current = true;
      try {
        prepare.current?.();
        await mixer.current?.resume();
        if (active.current) {
          setPlaying(true);
        }
      } catch {
        active.current = false;
        setError(
          "Não foi possível iniciar o áudio da composição. Recarregue a prévia.",
        );
      }
      return;
    }

    const element = video.current;
    if (!element) {
      return;
    }
    if (element.paused || element.ended) {
      prepare.current?.();
      void mixer.current?.resume();
      element.play().catch((reason: unknown) => {
        if (!(reason instanceof DOMException && reason.name === "AbortError")) {
          setError(
            "Não foi possível reproduzir este vídeo. Baixe o arquivo para abri-lo em outro player.",
          );
        }
      });
    } else {
      element.pause();
    }
  }, [mode, ready, pause, clock, duration, seek]);

  const step = useCallback(
    (seconds: number) => {
      pause();
      const next = Math.max(0, Math.min(clock.get() + seconds, duration));
      if (mode === "live") {
        publishLive(next, false, speed);
      } else {
        seek(next);
      }
    },
    [mode, pause, clock, duration, publishLive, speed, seek],
  );

  const load = useCallback(
    (time = 0) => {
      active.current = false;
      setPlaying(false);
      setMediaDuration(0);
      setError("");
      pendingSeek.current = time;
      clock.set(time);
    },
    [clock],
  );

  const videoProps = {
    ref: video,
    loop,
    playsInline: true,
    preload: "auto",
    crossOrigin: "anonymous" as const,
    onLoadedMetadata() {
      const element = video.current!;
      element.playbackRate = speed;
      setMediaDuration(Number.isFinite(element.duration) ? element.duration : 0);
      if (pendingSeek.current !== undefined) {
        element.currentTime = pendingSeek.current;
        pendingSeek.current = undefined;
      }
      publishVideo();
    },
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onEnded: () => setPlaying(false),
    onSeeked: publishVideo,
    onTimeUpdate() {
      if (video.current?.paused) {
        publishVideo();
      }
    },
    onError: () =>
      setError(
        "O navegador não conseguiu abrir este render. Baixe o arquivo ou escolha outra versão.",
      ),
  };

  return {
    mode,
    iframe,
    videoProps,
    ready: available,
    playing,
    duration,
    frameLength: 1 / fps,
    error,
    speed,
    setSpeed,
    loop,
    setLoop,
    muted,
    setMuted,
    volume,
    setVolume,
    toggle,
    seek,
    step,
    pause,
    load,
  };
}

export type StagePlayback = ReturnType<typeof useStagePlayback>;
