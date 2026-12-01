import { z } from "zod";

export const soundCategories = {
  bass: { label: "Future bass", group: "Músicas", kind: "music" },
  house: { label: "House e dance", group: "Músicas", kind: "music" },
  electronic: { label: "Eletrônica e EDM", group: "Músicas", kind: "music" },
  trap: { label: "Trap", group: "Músicas", kind: "music" },
  click: { label: "Clique", group: "Computador e SaaS", kind: "effect" },
  typing: { label: "Digitação", group: "Computador e SaaS", kind: "effect" },
  success: { label: "Confirmação", group: "Computador e SaaS", kind: "effect" },
  alert: { label: "Alerta e erro", group: "Computador e SaaS", kind: "effect" },
  movement: { label: "Movimento", group: "Efeitos de vídeo", kind: "effect" },
  transition: { label: "Transição e impacto", group: "Efeitos de vídeo", kind: "effect" },
  financial: { label: "Financeiro", group: "Vendas", kind: "effect" },
  beep: { label: "Bipe", group: "Vendas", kind: "effect" },
  notification: { label: "Notificação", group: "Vendas", kind: "effect" },
  logistics: { label: "Scanner e expedição", group: "Logística", kind: "effect" },
  technology: { label: "Processamento e integração", group: "Tecnologia", kind: "effect" },
  ambience: { label: "Ambiente", group: "Tecnologia", kind: "effect" },
} as const;

export type SoundCategory = keyof typeof soundCategories;

export const soundCategorySchema = z.enum(
  Object.keys(soundCategories) as [SoundCategory, ...SoundCategory[]],
);

export type SoundKind = "music" | "effect" | "mix";

export function soundFileKind(
  file: { group: string; path: string },
  hasEffects: boolean,
): SoundKind {
  if (file.group === "renders") {
    return "mix";
  }
  if (/\/music\//.test(file.path)) {
    return "music";
  }
  if (hasEffects || /\/(sfx|stems|effects)\//.test(file.path)) {
    return "effect";
  }

  return "music";
}
