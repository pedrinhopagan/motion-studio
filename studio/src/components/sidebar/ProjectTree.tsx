import { useState, type DragEvent } from "react";
import {
  ChevronDown,
  ChevronRight,
  Film,
  FolderPlus,
  MoreHorizontal,
  Plus,
} from "lucide-react";
import type { Library } from "@shared/contracts";
import {
  folderOptions,
  organizationKey,
  type OrganizationItem,
  type OrganizationInput,
} from "@shared/organization";
import { videoTypes } from "@shared/project-settings";
import { OrganizeItem, CreateFolder } from "@/components/sidebar/OrganizeItem";
import { useStudioWrite } from "@/lib/api";
import { projectHref } from "@/lib/route";
import { cn } from "@/lib/format";
import { folderIconComponents } from "@/components/sidebar/FolderIdentity";

interface DropPosition {
  parentId: string | null;
  beforeKey: string | null;
}
type TreeDialog =
  | { kind: "create"; parentId: string | null }
  | { kind: "organize"; key: string };

export function ProjectTree({
  data,
  currentId,
  collapsed,
  onCreate,
}: {
  data: Library;
  currentId: string;
  collapsed: boolean;
  onCreate: () => void;
}) {
  const items = data.organization.items;
  const [closed, setClosed] = useState<string[]>([]);
  const [dialog, setDialog] = useState<TreeDialog>();
  const [dragged, setDragged] = useState<string>();
  const [drop, setDrop] = useState<DropPosition>();
  const { mutate, isPending } = useStudioWrite<OrganizationInput>({
    path: "/api/organization",
    method: "POST",
    message: "",
    onSuccess: () => setDrop(undefined),
  });
  const visibleItems = collapsed
    ? items
        .filter((item) => item.kind === "project")
        .map((item) => ({ ...item, parentId: null }))
    : items;
  const selectedItem =
    dialog?.kind === "organize"
      ? items.find((item) => organizationKey(item) === dialog.key)
      : undefined;
  const selectedLabel =
    selectedItem?.kind === "folder"
      ? selectedItem.name
      : data.projects.find(
          (project) => project.manifest.id === selectedItem?.id,
        )?.manifest.name;

  function label(item: OrganizationItem) {
    if (item.kind === "folder") {
      return item.name;
    }

    return (
      data.projects.find((project) => project.manifest.id === item.id)?.manifest
        .name ?? item.id
    );
  }

  function handleDragOver(event: DragEvent, position: DropPosition) {
    if (!dragged || isPending) {
      return;
    }

    const source = items.find((item) => organizationKey(item) === dragged);
    const allowed = folderOptions(
      items,
      source?.kind === "folder" ? source.id : undefined,
    );

    if (!allowed.some((option) => option.value === (position.parentId ?? ""))) {
      setDrop(undefined);
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "move";
    setDrop(position);
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();

    if (dragged && drop) {
      mutate({ action: "move", key: dragged, ...drop });
      if (drop.parentId) {
        setClosed((current) => current.filter((id) => id !== drop.parentId));
      }
    }

    setDragged(undefined);
    setDrop(undefined);
  }

  function renderBranch(parentId: string | null, depth: number) {
    const siblings = visibleItems.filter((item) => item.parentId === parentId);

    return siblings.map((item, index) => {
      const key = organizationKey(item);
      const project =
        item.kind === "project"
          ? data.projects.find((entry) => entry.manifest.id === item.id)
          : undefined;

      if (item.kind === "project" && !project) {
        return null;
      }

      const expanded = !closed.includes(item.id);
      const inside = !!dragged && drop?.parentId === item.id && !drop.beforeKey;
      const FolderIcon =
        folderIconComponents[item.kind === "folder" ? item.icon : "folder"];

      return (
        <div key={key} className="project-tree-branch">
          <div
            className={cn(
              "project-tree-row",
              currentId === item.id && "selected",
              dragged === key && "dragging",
              !!dragged && drop?.beforeKey === key && "drop-before",
              inside && "drop-inside",
            )}
            style={{ paddingLeft: 8 + Math.min(depth, 8) * 12 }}
            draggable={!collapsed && !isPending}
            onDragStart={(event) => {
              event.dataTransfer.setData("text/plain", key);
              event.dataTransfer.effectAllowed = "move";
              setDragged(key);
            }}
            onDragEnd={() => {
              setDragged(undefined);
              setDrop(undefined);
            }}
            onDragOver={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              const relative = (event.clientY - rect.top) / rect.height;

              if (item.kind === "folder" && relative > 0.3 && relative < 0.75) {
                handleDragOver(event, { parentId: item.id, beforeKey: null });
                return;
              }

              const before = relative <= 0.5 ? item : siblings[index + 1];
              handleDragOver(event, {
                parentId,
                beforeKey: before ? organizationKey(before) : null,
              });
            }}
            onDrop={handleDrop}
          >
            {item.kind === "folder" ? (
              <button
                className="tree-item-link tree-folder"
                aria-expanded={expanded}
                data-tooltip={item.name}
                onClick={() =>
                  setClosed((current) =>
                    expanded
                      ? [...current, item.id]
                      : current.filter((id) => id !== item.id),
                  )
                }
              >
                {expanded ? (
                  <ChevronDown size={12} />
                ) : (
                  <ChevronRight size={12} />
                )}
                {item.parentId === null && item.logo ? (
                  <img className="tree-folder-logo" src={item.logo} alt="" />
                ) : (
                  <FolderIcon size={16} />
                )}
                <span>{item.name}</span>
              </button>
            ) : (
              <a
                className="tree-item-link"
                draggable={false}
                href={projectHref(item.id)}
                aria-current={currentId === item.id ? "page" : undefined}
                data-tooltip={label(item)}
              >
                <Film size={15} />
                <span>
                  {label(item)}
                  <small>
                    {
                      videoTypes.find(
                        (type) =>
                          type.value === project?.manifest.settings.videoType,
                      )?.label
                    }
                  </small>
                </span>
              </a>
            )}
            <button
              className="icon-button tree-item-menu"
              aria-label={`Organizar ${label(item)}`}
              data-tooltip={`Organizar ${label(item)}`}
              disabled={isPending}
              onClick={() => setDialog({ kind: "organize", key })}
            >
              <MoreHorizontal size={15} />
            </button>
          </div>
          {item.kind === "folder" && expanded && (
            <div className="tree-children">
              {renderBranch(item.id, depth + 1)}
              {!visibleItems.some((child) => child.parentId === item.id) && (
                <p
                  className="tree-folder-empty"
                  style={{ paddingLeft: 24 + Math.min(depth, 8) * 12 }}
                >
                  Pasta vazia
                </p>
              )}
            </div>
          )}
        </div>
      );
    });
  }

  return (
    <>
      <div className="sidebar-section-title">
        <span>Seus projetos</span>
        <div className="tree-heading-actions">
          <button
            className="icon-button"
            aria-label="Criar pasta"
            data-tooltip="Criar pasta"
            onClick={() => setDialog({ kind: "create", parentId: null })}
          >
            <FolderPlus size={16} />
          </button>
          <button
            className="icon-button"
            aria-label="Criar projeto"
            data-tooltip="Criar projeto"
            onClick={onCreate}
          >
            <Plus size={16} />
          </button>
        </div>
      </div>
      <div
        className="project-tree"
        aria-label="Projetos e pastas"
        aria-busy={isPending}
      >
        {renderBranch(null, 0)}
      </div>
      {dragged && (
        <div
          className={cn(
            "tree-root-drop",
            drop?.parentId === null && !drop.beforeKey && "active",
          )}
          onDragOver={(event) =>
            handleDragOver(event, { parentId: null, beforeKey: null })
          }
          onDrop={handleDrop}
        >
          Soltar fora das pastas
        </div>
      )}
      {!items.length && (
        <p className="sidebar-empty">Seu primeiro projeto começa aqui.</p>
      )}
      {dialog?.kind === "create" && (
        <CreateFolder
          items={items}
          initialParentId={dialog.parentId}
          onClose={() => setDialog(undefined)}
        />
      )}
      {selectedItem && selectedLabel && (
        <OrganizeItem
          key={organizationKey(selectedItem)}
          item={selectedItem}
          label={selectedLabel}
          items={items}
          onClose={() => setDialog(undefined)}
          onCreateFolder={(parentId) => setDialog({ kind: "create", parentId })}
        />
      )}
    </>
  );
}
