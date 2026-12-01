import { join } from "node:path";
import { rm } from "node:fs/promises";
import {
  folderLogoPresets,
  folderLogoUploadLimits,
} from "../shared/organization";
import { HttpError, type WorkspaceFiles } from "./files";

const folderLogoDirectory = ".motion-studio/folder-logos";

export function createFolderLogos(files: WorkspaceFiles) {
  async function assertFolderLogo(logo: string) {
    if (folderLogoPresets.some((preset) => preset.path === logo)) {
      return;
    }

    const name = logo.split("/").at(-1)!;

    if (!(await Bun.file(join(files.root, folderLogoDirectory, name)).exists())) {
      throw new HttpError(
        404,
        "O logo enviado não está disponível. Envie a imagem novamente.",
      );
    }
  }

  async function saveFolderLogo(file: File) {
    if (
      file.type !== "image/png" ||
      file.size < 33 ||
      file.size > folderLogoUploadLimits.pngBytes
    ) {
      throw new HttpError(
        400,
        "Escolha uma imagem pelo seletor de logo do Studio.",
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const header = new DataView(bytes.buffer);
    const width = header.getUint32(16);
    const height = header.getUint32(20);
    const valid =
      [137, 80, 78, 71, 13, 10, 26, 10].every(
        (byte, index) => bytes[index] === byte,
      ) &&
      header.getUint32(8) === 13 &&
      header.getUint32(12) === 0x49484452 &&
      width > 0 &&
      height > 0 &&
      width <= folderLogoUploadLimits.size &&
      height <= folderLogoUploadLimits.size;

    if (!valid) {
      throw new HttpError(
        400,
        "A imagem enviada não é um logo PNG válido de até 512 pixels.",
      );
    }

    const name = `${crypto.randomUUID()}.png`;
    await files.writeNew(`${folderLogoDirectory}/${name}`, bytes);
    return `/api/organization/logos/${name}`;
  }

  async function removeFolderLogo(logo: string) {
    await rm(
      join(files.root, folderLogoDirectory, logo.split("/").at(-1)!),
      { force: true },
    );
  }

  async function serveFolderLogo(name: string, method: string) {
    const file = Bun.file(join(files.root, folderLogoDirectory, name));

    if (!(await file.exists())) {
      throw new HttpError(404, "Logo não encontrado.");
    }

    return new Response(method === "HEAD" ? null : file, {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "private, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  return {
    assertFolderLogo,
    saveFolderLogo,
    removeFolderLogo,
    serveFolderLogo,
  };
}

export type FolderLogos = ReturnType<typeof createFolderLogos>;
