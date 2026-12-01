import { join } from "node:path";
import {
  organizationSchema,
  organizationKey,
  type OrganizationInput,
  type OrganizationItem,
} from "../shared/organization";
import { HttpError, type WorkspaceFiles } from "./files";
import type { FolderLogos } from "./folder-logos";

const organizationPath = ".motion-studio/organization.json";

export function applyOrganizationChange(
  items: OrganizationItem[],
  input: OrganizationInput,
): OrganizationItem[] {
  if (input.action === "create" || input.action === "move") {
    if (
      input.parentId &&
      !items.some(
        (item) => item.kind === "folder" && item.id === input.parentId,
      )
    ) {
      throw new HttpError(404, "A pasta de destino não existe mais.");
    }
  }

  if (input.action === "create") {
    if (input.parentId && input.logo) {
      throw new HttpError(
        400,
        "Adicione logos às pastas principais. Nas subpastas, escolha um ícone.",
      );
    }
    return [
      ...items,
      {
        kind: "folder",
        id: crypto.randomUUID(),
        name: input.name,
        parentId: input.parentId,
        icon: input.icon ?? "folder",
        logo: input.logo ?? null,
      },
    ];
  }

  if (input.action === "move") {
    const item = items.find((entry) => organizationKey(entry) === input.key);

    if (!item) {
      throw new HttpError(404, "O item não existe mais.");
    }

    if (input.beforeKey === input.key) {
      return items;
    }

    const remaining = items.filter((entry) => entry !== item);
    const before = input.beforeKey
      ? remaining.findIndex(
          (entry) => organizationKey(entry) === input.beforeKey,
        )
      : remaining.length;

    if (
      before < 0 ||
      (input.beforeKey && remaining[before].parentId !== input.parentId)
    ) {
      throw new HttpError(
        409,
        "A organização mudou. Escolha novamente a posição.",
      );
    }

    return [
      ...remaining.slice(0, before),
      { ...item, parentId: input.parentId },
      ...remaining.slice(before),
    ];
  }

  const folder = items.find(
    (item) => item.kind === "folder" && item.id === input.id,
  );

  if (!folder) {
    throw new HttpError(404, "A pasta não existe mais.");
  }

  if (input.action === "appearance") {
    if (input.logo && folder.parentId) {
      throw new HttpError(
        400,
        "Adicione logos às pastas principais. Nas subpastas, escolha um ícone.",
      );
    }

    return items.map((item) =>
      item === folder
        ? {
            ...folder,
            ...(input.name ? { name: input.name } : {}),
            ...(input.icon ? { icon: input.icon } : {}),
            ...(input.logo !== undefined ? { logo: input.logo } : {}),
          }
        : item,
    );
  }

  if (input.action === "rename") {
    return items.map((item) =>
      item === folder ? { ...item, name: input.name } : item,
    );
  }

  const children = items.filter((item) => item.parentId === folder.id);
  return items.flatMap((item) => {
    if (item === folder) {
      return children.map((child) => ({ ...child, parentId: folder.parentId }));
    }

    if (item.parentId === folder.id) {
      return [];
    }

    return [item];
  });
}

export function createOrganizationStore(
  files: WorkspaceFiles,
  logos: FolderLogos,
) {
  let organizationQueue: Promise<unknown> = Promise.resolve();

  async function readOrganization(projectIds: string[]) {
    const file = Bun.file(join(files.root, organizationPath));
    const organization = (await file.exists())
      ? organizationSchema.parse(await file.json())
      : { items: [] };
    const knownIds = new Set(projectIds);
    const items = organization.items.filter(
      (item) => item.kind === "folder" || knownIds.has(item.id),
    );
    const placed = new Set(
      items.filter((item) => item.kind === "project").map((item) => item.id),
    );

    return {
      items: [
        ...items,
        ...projectIds
          .filter((id) => !placed.has(id))
          .map((id) => ({ kind: "project" as const, id, parentId: null })),
      ],
    };
  }

  async function changeOrganization(
    input: OrganizationInput,
    getProjectIds: () => Promise<string[]>,
  ) {
    const operation = organizationQueue
      .catch(() => {})
      .then(async () => {
        const { items } = await readOrganization(await getProjectIds());
        const updated = applyOrganizationChange(items, input);
        if (
          (input.action === "appearance" || input.action === "create") &&
          input.logo
        ) {
          await logos.assertFolderLogo(input.logo);
        }
        const organization = organizationSchema.parse({ items: updated });
        await files.atomicWrite(
          organizationPath,
          JSON.stringify(organization, null, 2) + "\n",
        );
        const retainedLogos = new Set(
          organization.items.flatMap((item) =>
            item.kind === "folder" && item.logo ? [item.logo] : [],
          ),
        );
        const previousLogos = new Set(
          items.flatMap((item) =>
            item.kind === "folder" &&
            item.logo?.startsWith("/api/organization/logos/")
              ? [item.logo]
              : [],
          ),
        );

        for (const logo of previousLogos) {
          if (!retainedLogos.has(logo)) {
            await logos.removeFolderLogo(logo).catch((error: unknown) =>
              console.error("Não foi possível remover um logo antigo.", error),
            );
          }
        }

        return organization;
      });
    organizationQueue = operation;
    return await operation;
  }

  return {
    readOrganization,
    changeOrganization,
  };
}

export type OrganizationStore = ReturnType<typeof createOrganizationStore>;
