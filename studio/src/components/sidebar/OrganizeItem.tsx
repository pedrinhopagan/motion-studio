import { useState } from "react";
import { FolderPlus, LoaderCircle, Trash2 } from "lucide-react";
import {
  folderOptions,
  organizationKey,
  type OrganizationItem,
  type OrganizationInput,
} from "@shared/organization";
import { Modal } from "@/components/Modal";
import { Select } from "@/components/ui/Select";
import { useStudioWrite } from "@/lib/api";
import { FolderAppearance } from "@/components/sidebar/FolderAppearance";
import {
  FolderIdentity,
  type FolderIdentityValue,
} from "@/components/sidebar/FolderIdentity";

export function OrganizeItem({
  item,
  label,
  items,
  onClose,
  onCreateFolder,
}: {
  item: OrganizationItem;
  label: string;
  items: OrganizationItem[];
  onClose: () => void;
  onCreateFolder: (parentId: string) => void;
}) {
  const [parentId, setParentId] = useState(item.parentId ?? "");
  const { mutate, isPending, error } = useStudioWrite<OrganizationInput>({
    path: "/api/organization",
    method: "POST",
    message: "Organização atualizada.",
    onSuccess: onClose,
  });
  const moveField = (
    <div className="field">
      <span>Mover para</span>
      <div className="organization-move-row">
        <Select
          label="Mover para"
          value={parentId}
          options={folderOptions(
            items,
            item.kind === "folder" ? item.id : undefined,
          )}
          onChange={setParentId}
          disabled={isPending}
          size="sm"
        />
        <button
          className="button"
          type="button"
          disabled={isPending || parentId === (item.parentId ?? "")}
          onClick={() =>
            mutate({
              action: "move",
              key: organizationKey(item),
              parentId: parentId || null,
            })
          }
        >
          {isPending ? <LoaderCircle size={14} className="spin" /> : "Mover"}
        </button>
      </div>
      {error && (
        <p className="inline-error" role="alert">
          {error.message}
        </p>
      )}
    </div>
  );

  if (item.kind === "folder") {
    return (
      <Modal
        title="Editar pasta"
        onClose={onClose}
        className="organization-dialog"
      >
        <FolderAppearance
          folder={item}
          onSaved={onClose}
          onClose={onClose}
          disabled={isPending}
          actions={
            <>
              <button
                className="icon-button"
                type="button"
                aria-label="Criar subpasta"
                data-tooltip="Criar subpasta"
                onClick={() => onCreateFolder(item.id)}
              >
                <FolderPlus size={16} />
              </button>
              <button
                className="icon-button organization-remove"
                type="button"
                aria-label="Remover pasta"
                data-tooltip="Remover pasta e mover seu conteúdo para a pasta acima"
                onClick={() => mutate({ action: "delete", id: item.id })}
              >
                <Trash2 size={16} />
              </button>
            </>
          }
        >
          {moveField}
        </FolderAppearance>
      </Modal>
    );
  }

  return (
    <Modal
      title="Mover projeto"
      onClose={onClose}
      className="organization-dialog"
    >
      <div className="modal-body form-stack">
        <p className="organization-project-name">{label}</p>
        {moveField}
      </div>
      <div className="modal-footer">
        <button
          className="button ghost"
          type="button"
          disabled={isPending}
          onClick={onClose}
        >
          Fechar
        </button>
      </div>
    </Modal>
  );
}

export function CreateFolder({
  items,
  initialParentId,
  onClose,
}: {
  items: OrganizationItem[];
  initialParentId: string | null;
  onClose: () => void;
}) {
  const [parentId, setParentId] = useState(initialParentId ?? "");
  const [value, setValue] = useState<FolderIdentityValue>({
    name: "",
    icon: "folder",
    logo: null,
  });
  const { mutate, isPending, error } = useStudioWrite<OrganizationInput>({
    path: "/api/organization",
    method: "POST",
    message: "Pasta criada.",
    onSuccess: onClose,
  });

  return (
    <Modal
      title={initialParentId ? "Criar subpasta" : "Criar pasta"}
      onClose={onClose}
      className="organization-dialog"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          mutate({
            action: "create",
            ...value,
            parentId: parentId || null,
            logo: parentId ? null : value.logo,
          });
        }}
      >
        <fieldset
          className="modal-body form-stack organization-fields"
          disabled={isPending}
        >
          <FolderIdentity
            value={value}
            onChange={(next) =>
              setValue((current) => ({ ...current, ...next }))
            }
            allowLogo={!parentId}
            disabled={isPending}
          />
          <div className="field">
            <span>Dentro de</span>
            <Select
              label="Dentro de"
              value={parentId}
              options={folderOptions(items)}
              onChange={setParentId}
              disabled={isPending}
              size="sm"
            />
          </div>
          {error && (
            <p className="inline-error" role="alert">
              {error.message}
            </p>
          )}
        </fieldset>
        <div className="modal-footer">
          <button
            className="button ghost"
            type="button"
            disabled={isPending}
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            className="button primary"
            disabled={isPending || !value.name.trim()}
          >
            {isPending && <LoaderCircle size={14} className="spin" />}
            {isPending ? "Criando…" : "Criar pasta"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
