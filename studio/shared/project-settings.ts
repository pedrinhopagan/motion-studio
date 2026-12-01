import { z } from "zod";

export const videoTypes = [
  {
    value: "promotional",
    label: "Promocional",
    description: "Apresente valor e convide para uma ação.",
  },
  {
    value: "guide",
    label: "Guia / tutorial",
    description: "Ensine um fluxo com passos e tempo para leitura.",
  },
  {
    value: "demo",
    label: "Demonstração",
    description: "Mostre o produto funcionando em um caso real.",
  },
  {
    value: "institutional",
    label: "Institucional",
    description: "Conte a história, a proposta ou os valores da marca.",
  },
  {
    value: "social",
    label: "Conteúdo social",
    description: "Uma mensagem curta para publicar nas redes.",
  },
  {
    value: "custom",
    label: "Livre",
    description: "Defina uma direção própria para esta peça.",
  },
] as const;

export const visualStyles = [
  {
    value: "product",
    label: "Interface de produto",
    description: "Telas, detalhes e movimentos da interface.",
  },
  {
    value: "typographic",
    label: "Tipográfico",
    description: "Texto, números e formas conduzem a história.",
  },
  {
    value: "editorial",
    label: "Editorial",
    description: "Imagens, títulos e composição em blocos.",
  },
  {
    value: "cinematic",
    label: "Cinematográfico",
    description: "Fotografia, enquadramentos e atmosfera.",
  },
  {
    value: "mixed",
    label: "Misto",
    description: "Combine interface, texto e imagens.",
  },
] as const;

export const videoPaces = [
  { value: "calm", label: "Calmo", hint: "Mais tempo para acompanhar e ler" },
  {
    value: "balanced",
    label: "Equilibrado",
    hint: "Alterna explicação e movimento",
  },
  {
    value: "dynamic",
    label: "Dinâmico",
    hint: "Cortes rápidos e destaque para os momentos de valor",
  },
] as const;

export const videoTransitions = [
  { value: "cut", label: "Corte direto" },
  { value: "fade", label: "Dissolução suave" },
  { value: "motion", label: "Movimento contínuo" },
  { value: "mixed", label: "Variadas conforme a cena" },
] as const;

export const projectSettingsSchema = z.object({
  videoType: z.enum(videoTypes.map((item) => item.value)).default("custom"),
  audience: z.string().trim().max(2000).default(""),
  goal: z.string().trim().max(2000).default(""),
  visualStyle: z
    .enum(visualStyles.map((item) => item.value))
    .default("product"),
  visualDirection: z.string().trim().max(5000).default(""),
  pace: z.enum(videoPaces.map((item) => item.value)).default("balanced"),
  averageSceneDuration: z.number().min(0.5).max(300).default(5),
  transition: z
    .enum(videoTransitions.map((item) => item.value))
    .default("motion"),
  music: z.boolean().default(true),
  soundEffects: z.boolean().default(true),
  narration: z.boolean().default(false),
  captions: z.boolean().default(false),
  callToAction: z.string().trim().max(2000).default(""),
});
export type ProjectSettings = z.infer<typeof projectSettingsSchema>;

// Os perfis são pontos de partida. A escolha do usuário continua editável.
export const videoTypePresets: Record<
  ProjectSettings["videoType"],
  Partial<ProjectSettings>
> = {
  promotional: {
    pace: "dynamic",
    averageSceneDuration: 4,
    music: true,
    soundEffects: true,
    narration: false,
    captions: false,
  },
  guide: {
    pace: "calm",
    averageSceneDuration: 8,
    music: false,
    soundEffects: true,
    narration: false,
    captions: true,
  },
  demo: {
    pace: "balanced",
    averageSceneDuration: 6,
    music: true,
    soundEffects: true,
    narration: false,
    captions: true,
  },
  institutional: {
    pace: "calm",
    averageSceneDuration: 7,
    music: true,
    soundEffects: false,
    narration: true,
    captions: true,
  },
  social: {
    pace: "dynamic",
    averageSceneDuration: 3,
    music: true,
    soundEffects: true,
    narration: false,
    captions: true,
  },
  custom: {
    pace: "balanced",
    averageSceneDuration: 5,
    music: true,
    soundEffects: true,
    narration: false,
    captions: false,
  },
};

export const videoFormats = [
  {
    value: "square",
    label: "Quadrado",
    ratio: "1:1",
    width: 1440,
    height: 1440,
  },
  {
    value: "vertical",
    label: "Vertical",
    ratio: "9:16",
    width: 1080,
    height: 1920,
  },
  {
    value: "horizontal",
    label: "Horizontal",
    ratio: "16:9",
    width: 1920,
    height: 1080,
  },
] as const;
