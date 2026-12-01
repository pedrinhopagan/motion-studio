import { existsSync } from "node:fs";

const isWindows = process.platform === "win32";

export type EncoderBackend = "vaapi" | "x264";

async function hasFfmpegEncoder(name: string) {
  const child = Bun.spawn(["ffmpeg", "-hide_banner", "-encoders"], {
    stdout: "pipe",
    stderr: "ignore",
  });
  const output = await new Response(child.stdout).text();
  await child.exited;
  return output.includes(name);
}

export async function selectEncoder(): Promise<EncoderBackend> {
  const requested = (process.env.MOTION_ENCODER ?? "auto").toLowerCase();
  if (requested === "x264") {
    return "x264";
  }
  if (requested === "vaapi") {
    return "vaapi";
  }
  if (
    process.platform === "linux" &&
    existsSync("/dev/dri/renderD128") &&
    (await hasFfmpegEncoder("h264_vaapi"))
  ) {
    return "vaapi";
  }
  return "x264";
}

export function killChild(
  child: ReturnType<typeof Bun.spawn>,
  force = false,
) {
  if (child.exitCode !== null) {
    return;
  }
  if (isWindows) {
    child.kill();
    return;
  }
  child.kill(force ? "SIGKILL" : "SIGTERM");
}

export async function spawnVideoEncoder({
  width,
  height,
  fps,
  startFrame,
  frameCount,
  audioPath,
  outputPath,
}: {
  width: number;
  height: number;
  fps: number;
  startFrame: number;
  frameCount: number;
  audioPath: string;
  outputPath: string;
}) {
  if (!Bun.which("ffmpeg")) {
    throw new Error("Instale o FFmpeg antes de renderizar vídeo MP4.");
  }

  const backend = await selectEncoder();
  const inputArgs = [
    "-f", "rawvideo",
    "-pixel_format", "nv12",
    "-video_size", `${width}x${height}`,
    "-framerate", String(fps),
    "-color_range", "tv",
    "-colorspace", "bt709",
    "-color_primaries", "bt709",
    "-color_trc", "bt709",
    "-i", "pipe:0",
    ...(audioPath ? ["-ss", String(startFrame / fps), "-i", audioPath] : []),
  ];
  const mapArgs = [
    "-map", "0:v:0",
    ...(audioPath ? ["-map", "1:a:0", "-c:a", "aac", "-b:a", "192k"] : []),
  ];
  const videoArgs =
    backend === "vaapi"
      ? [
          "-vf", "hwupload",
          "-c:v", "h264_vaapi",
          "-rc_mode", "CQP",
          "-qp", "18",
          "-bf", "0",
          "-g", String(fps * 2),
        ]
      : [
          "-vf", "format=yuv420p",
          "-c:v", "libx264",
          "-preset", "medium",
          "-crf", "16",
          "-bf", "0",
          "-g", String(fps * 2),
        ];

  const args = [
    "ffmpeg",
    "-hide_banner",
    "-loglevel", "warning",
    "-n",
    ...(backend === "vaapi" ? ["-vaapi_device", "/dev/dri/renderD128"] : []),
    ...inputArgs,
    ...mapArgs,
    ...videoArgs,
    "-color_range", "tv",
    "-colorspace", "bt709",
    "-color_primaries", "bt709",
    "-color_trc", "bt709",
    "-t", String(frameCount / fps),
    "-movflags", "+faststart",
    outputPath,
  ];

  const child = Bun.spawn(args, {
    stdin: "pipe",
    stdout: "ignore",
    stderr: "inherit",
  });

  async function stop() {
    if (child.exitCode !== null) {
      return;
    }
    killChild(child, false);
    const forced = setTimeout(() => killChild(child, true), 5_000);
    try {
      await child.exited;
    } finally {
      clearTimeout(forced);
    }
  }

  return {
    backend,
    label:
      backend === "vaapi"
        ? "H.264 VAAPI QP 18"
        : "H.264 libx264 CRF 16",
    process: child,
    stop,
  };
}
