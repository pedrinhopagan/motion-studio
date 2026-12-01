import { useEffect, useRef, useState, type ReactNode } from "react";
import { ImagePlus, LoaderCircle } from "lucide-react";
import type {
  OrganizationFolder,
  OrganizationInput,
} from "@shared/organization";
import {
  FolderIdentity,
  type FolderIdentityValue,
} from "@/components/sidebar/FolderIdentity";
import { useStudioWrite } from "@/lib/api";
import { prepareFolderLogo } from "@/lib/folder-logo";

export function FolderAppearance({
  folder,
  onSaved,
  onClose,
  disabled,
  children,
  actions,
}: {
  folder: OrganizationFolder;
  onSaved: () => void;
  onClose: () => void;
  disabled: boolean;
  children: ReactNode;
  actions: ReactNode;
}) {
  const [value, setValue] = useState<FolderIdentityValue>({
    name: folder.name,
    icon: folder.icon,
    logo: folder.logo,
  });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>();
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const {
    mutate,
    isPending,
    error: saveError,
  } = useStudioWrite<OrganizationInput>({
    path: "/api/organization",
    method: "POST",
    message: "Pasta atualizada.",
    onSuccess: onSaved,
  });
  const {
    mutate: uploadLogo,
    isPending: uploading,
    error: uploadError,
  } = useStudioWrite<FormData>({
    path: `/api/organization/folders/${folder.id}/logo`,
    method: "POST",
    message: "Pasta atualizada.",
    onSuccess: onSaved,
  });
  const pending = disabled || isPending || uploading || preparing;
  const dirty =
    value.name.trim() !== folder.name ||
    value.icon !== folder.icon ||
    value.logo !== folder.logo ||
    !!file;
  const shownLogo = preview ?? value.logo;
  const errorMessage = error || saveError?.message || uploadError?.message;

  useEffect(() => {
    if (!file) {
      setPreview(undefined);
      return;
    }

    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function handleFileChange(selected: File) {
    setPreparing(true);
    setError("");

    try {
      setFile(await prepareFolderLogo(selected));
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Não foi possível abrir o logo.",
      );
    } finally {
      setPreparing(false);
      if (input.current) {
        input.current.value = "";
      }
    }
  }

  function handleSave() {
    if (file && folder.parentId === null) {
      const data = new FormData();
      data.set("file", file);
      data.set("icon", value.icon);
      data.set("name", value.name);
      uploadLogo(data);
      return;
    }

    mutate({
      action: "appearance",
      id: folder.id,
      name: value.name,
      icon: value.icon,
      ...(folder.parentId === null ? { logo: value.logo } : {}),
    });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        handleSave();
      }}
    >
      <fieldset
        className="modal-body form-stack organization-fields"
        disabled={pending}
      >
        <FolderIdentity
          value={{ ...value, logo: shownLogo }}
          allowLogo={folder.parentId === null}
          disabled={pending}
          onChange={(next) => {
            if ("logo" in next) {
              setFile(null);
              setError("");
            }
            setValue((current) => ({ ...current, ...next }));
          }}
        >
          <button
            className="folder-logo-option"
            type="button"
            disabled={pending}
            onClick={() => input.current?.click()}
          >
            {preparing ? (
              <LoaderCircle className="spin" size={16} />
            ) : (
              <ImagePlus size={16} />
            )}
            {preparing ? "Preparando…" : "Enviar"}
          </button>
          <p className="helper folder-logo-hint">
            PNG, JPG, WebP ou SVG, até 5 MB.
          </p>
        </FolderIdentity>
        <input
          ref={input}
          className="visually-hidden"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          aria-label="Arquivo do logo"
          disabled={pending}
          onChange={(event) => {
            const selected = event.target.files?.[0];
            if (selected) {
              void handleFileChange(selected);
            }
          }}
        />
        {children}
        {errorMessage && (
          <p className="inline-error" role="alert">
            {errorMessage}
          </p>
        )}
      </fieldset>
      <fieldset className="modal-footer organization-fields" disabled={pending}>
        <div className="organization-secondary-actions">{actions}</div>
        <button className="button ghost" type="button" onClick={onClose}>
          Cancelar
        </button>
        <button
          className="button primary"
          disabled={pending || !dirty || !value.name.trim()}
        >
          {(isPending || uploading) && (
            <LoaderCircle size={14} className="spin" />
          )}
          {isPending || uploading ? "Salvando…" : "Salvar"}
        </button>
      </fieldset>
    </form>
  );
}
