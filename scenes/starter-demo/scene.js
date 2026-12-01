import { W, H, DUR } from "./core.js";

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function easeOutCubic(t) {
  const k = 1 - clamp01(t);
  return 1 - k * k * k;
}

function easeInOutCubic(t) {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - ((-2 * x + 2) ** 3) / 2;
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

export async function load() {}

export function subframes(t) {
  const inTransition =
    (t > 1.75 && t < 2.45) || (t > 4.0 && t < 4.7) || t < 0.45 || t > 5.55;
  return inTransition ? 6 : 2;
}

export function draw(ctx, t) {
  const loop = (t % DUR) / DUR;
  const angle = loop * Math.PI * 2;

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#10121a");
  bg.addColorStop(1, "#1a1e2e");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glowX = W * 0.5 + Math.cos(angle) * 180;
  const glowY = H * 0.5 + Math.sin(angle) * 90;
  const glow = ctx.createRadialGradient(glowX, glowY, 20, glowX, glowY, 440);
  glow.addColorStop(0, "rgba(139, 92, 246, 0.28)");
  glow.addColorStop(0.55, "rgba(56, 189, 248, 0.10)");
  glow.addColorStop(1, "rgba(16, 18, 26, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(
      W * 0.5,
      H * 0.5,
      260 + i * 95,
      140 + i * 55,
      angle * (i % 2 === 0 ? 0.5 : -0.5) + i * 0.6,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }
  ctx.restore();

  const introIn = easeOutCubic(t / 0.8);
  const introOut = easeInOutCubic((t - 1.7) / 0.6);
  const introAlpha = clamp01(introIn * (1 - introOut));

  if (introAlpha > 0.005) {
    ctx.save();
    ctx.globalAlpha = introAlpha;
    const offsetY = (1 - introIn) * 32 - introOut * 28;
    ctx.translate(W * 0.5, H * 0.5 + offsetY);

    ctx.fillStyle = "#c4b5fd";
    ctx.font = "600 18px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("MOTION STUDIO", 0, -48);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 68px system-ui, -apple-system, sans-serif";
    ctx.fillText("Vídeos em código", 0, 18);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "400 24px system-ui, -apple-system, sans-serif";
    ctx.fillText("Prévia ao vivo, áudio em contexto e render portátil", 0, 66);
    ctx.restore();
  }

  const cardIn = easeOutCubic((t - 1.95) / 0.65);
  const cardOut = easeInOutCubic((t - 4.0) / 0.55);
  const cardAlpha = clamp01(cardIn * (1 - cardOut));

  if (cardAlpha > 0.005) {
    const scale = 0.94 + cardIn * 0.06 - cardOut * 0.05;
    const progress = easeInOutCubic((t - 2.35) / 1.45);
    ctx.save();
    ctx.globalAlpha = cardAlpha;
    ctx.translate(W * 0.5, H * 0.5);
    ctx.scale(scale, scale);

    roundRect(ctx, -360, -155, 720, 310, 24);
    ctx.fillStyle = "rgba(22, 26, 39, 0.92)";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
    ctx.stroke();

    ctx.fillStyle = "#38bdf8";
    ctx.font = "600 16px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("CENA 02 · DESTAQUE", -312, -98);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 40px system-ui, -apple-system, sans-serif";
    ctx.fillText("60 fps · Render determinístico", -312, -44);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "400 20px system-ui, -apple-system, sans-serif";
    ctx.fillText("Cada quadro nasce de draw(ctx, t) no navegador.", -312, -2);

    roundRect(ctx, -312, 48, 624, 18, 9);
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctx.fill();

    const barGrad = ctx.createLinearGradient(-312, 0, 312, 0);
    barGrad.addColorStop(0, "#8b5cf6");
    barGrad.addColorStop(1, "#38bdf8");
    roundRect(ctx, -312, 48, Math.max(18, 624 * progress), 18, 9);
    ctx.fillStyle = barGrad;
    ctx.fill();

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "600 18px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText(`${Math.round(progress * 100)}%`, -312, 106);
    ctx.textAlign = "right";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(`${t.toFixed(2)} s / ${DUR.toFixed(2)} s`, 312, 106);
    ctx.restore();
  }

  const outroIn = easeOutCubic((t - 4.35) / 0.65);
  const outroOut = easeInOutCubic((t - 5.45) / 0.55);
  const outroAlpha = clamp01(outroIn * (1 - outroOut));

  if (outroAlpha > 0.005) {
    ctx.save();
    ctx.globalAlpha = outroAlpha;
    const offsetY = (1 - outroIn) * 24 - outroOut * 20;
    ctx.translate(W * 0.5, H * 0.5 + offsetY);

    ctx.fillStyle = "#34d399";
    ctx.font = "600 17px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PRONTO PARA CRIAR", 0, -34);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 54px system-ui, -apple-system, sans-serif";
    ctx.fillText("Crie seu próximo vídeo", 0, 26);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "400 22px system-ui, -apple-system, sans-serif";
    ctx.fillText("Windows e Linux · Bun + FFmpeg + Playwright", 0, 72);
    ctx.restore();
  }

  ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
  ctx.fillRect(0, H - 4, W * loop, 4);
}
