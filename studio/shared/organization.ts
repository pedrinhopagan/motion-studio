import { z } from "zod";

const folderIdSchema = z.uuid();
const parentIdSchema = folderIdSchema.nullable();
const itemKeySchema = z
  .string()
  .regex(/^(folder:[a-f0-9-]+|project:[a-z0-9]+(?:-[a-z0-9]+)*)$/);
const folderNameSchema = z
  .string()
  .trim()
  .min(1, "Informe o nome da pasta.")
  .max(120);

export const folderIconOptions = [
  { value: "folder", label: "Pasta" },
  { value: "megaphone", label: "Promoção" },
  { value: "book-open", label: "Guias" },
  { value: "clapperboard", label: "Vídeos" },
  { value: "play", label: "Demo" },
  { value: "monitor", label: "Produto" },
  { value: "building", label: "Empresa" },
  { value: "briefcase", label: "Trabalho" },
  { value: "package", label: "Assets" },
  { value: "sparkles", label: "Ideias" },
  { value: "palette", label: "Design" },
  { value: "music", label: "Música" },
  { value: "audio-lines", label: "Áudio" },
  { value: "camera", label: "Captação" },
  { value: "star", label: "Favoritos" },
  { value: "archive", label: "Arquivo" },
] as const;

export const folderIconSchema = z.enum(
  folderIconOptions.map((item) => item.value),
);
export type FolderIcon = z.infer<typeof folderIconSchema>;

export const folderLogoPresets: readonly { name: string; path: string }[] = [];

const uploadedFolderLogoPattern =
  /^\/api\/organization\/logos\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.png$/;

export const folderLogoSchema = z
  .string()
  .refine(
    (value) =>
      uploadedFolderLogoPattern.test(value) ||
      folderLogoPresets.some((preset) => preset.path === value),
    "Logo inválido.",
  )
  .nullable();

export const folderLogoUploadLimits = {
  sourceBytes: 5 * 1024 * 1024,
  pngBytes: 2 * 1024 * 1024,
  size: 512,
};

export const organizationItemSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("folder"),
    id: folderIdSchema,
    name: folderNameSchema,
    parentId: parentIdSchema,
    icon: folderIconSchema.default("folder"),
    logo: folderLogoSchema.default(null),
  }),
  z.object({
    kind: z.literal("project"),
    id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    parentId: parentIdSchema,
  }),
]);
export type OrganizationItem = z.infer<typeof organizationItemSchema>;
export type OrganizationFolder = Extract<OrganizationItem, { kind: "folder" }>;

export function organizationKey(item: Pick<OrganizationItem, "kind" | "id">) {
  return `${item.kind}:${item.id}`;
}

export const organizationSchema = z
  .object({
    items: z.array(organizationItemSchema).max(10000),
  })
  .superRefine(({ items }, context) => {
    const keys = new Set(items.map(organizationKey));
    const folders = new Map(
      items
        .filter((item) => item.kind === "folder")
        .map((item) => [item.id, item]),
    );

    if (keys.size !== items.length) {
      context.addIssue({
        code: "custom",
        message: "Cada item deve aparecer uma única vez na organização.",
      });
    }

    for (const item of items) {
      const ancestors = new Set(item.kind === "folder" ? [item.id] : []);
      let parentId = item.parentId;

      while (parentId) {
        const parent = folders.get(parentId);

        if (!parent || ancestors.has(parentId)) {
          context.addIssue({
            code: "custom",
            message: "Escolha uma pasta válida, fora das subpastas deste item.",
          });
          break;
        }

        ancestors.add(parentId);

        if (ancestors.size > 20) {
          context.addIssue({
            code: "custom",
            message: "Use no máximo 20 níveis de pastas.",
          });
          break;
        }

        parentId = parent.parentId;
      }
    }
  });
export type Organization = z.infer<typeof organizationSchema>;

export const folderAppearanceInputSchema = z
  .object({
    action: z.literal("appearance"),
    id: folderIdSchema,
    name: folderNameSchema.optional(),
    icon: folderIconSchema.optional(),
    logo: folderLogoSchema.optional(),
  })
  .refine(
    (input) => !!input.name || !!input.icon || input.logo !== undefined,
    "Informe um nome, ícone ou logo para salvar.",
  );

export const organizationInputSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    name: folderNameSchema,
    parentId: parentIdSchema,
    icon: folderIconSchema.default("folder"),
    logo: folderLogoSchema.default(null),
  }),
  z.object({
    action: z.literal("rename"),
    id: folderIdSchema,
    name: folderNameSchema,
  }),
  z.object({
    action: z.literal("move"),
    key: itemKeySchema,
    parentId: parentIdSchema,
    beforeKey: itemKeySchema.nullable().default(null),
  }),
  z.object({ action: z.literal("delete"), id: folderIdSchema }),
  folderAppearanceInputSchema,
]);
export type OrganizationInput = z.input<typeof organizationInputSchema>;

export function folderOptions(items: OrganizationItem[], excludedId?: string) {
  const options = [{ value: "", label: "Sem pasta" }];

  function visit(parentId: string | null, path: string) {
    for (const item of items) {
      if (
        item.kind !== "folder" ||
        item.parentId !== parentId ||
        item.id === excludedId
      ) {
        continue;
      }

      const label = path ? `${path} / ${item.name}` : item.name;
      options.push({ value: item.id, label });
      visit(item.id, label);
    }
  }

  visit(null, "");
  return options;
}
