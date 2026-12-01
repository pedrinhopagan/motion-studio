import { folderLogoUploadLimits } from "@shared/organization";

export async function prepareFolderLogo(file: File) {
  if (!file.size || file.size > folderLogoUploadLimits.sourceBytes) {
    throw new Error("Escolha uma imagem de até 5 MB.");
  }

  const url = URL.createObjectURL(file);

  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new Error(
        "Não foi possível abrir a imagem. Use PNG, JPG, WebP ou SVG.",
      );
    });

    const scale = Math.min(
      1,
      folderLogoUploadLimits.size /
        Math.max(image.naturalWidth, image.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("O navegador não conseguiu preparar o logo.");
    }

    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => {
        if (result) {
          resolve(result);
          return;
        }

        reject(
          new Error("Não foi possível preparar o logo. Escolha outra imagem."),
        );
      }, "image/png");
    });

    return new File([blob], "logo.png", { type: "image/png" });
  } finally {
    URL.revokeObjectURL(url);
  }
}
