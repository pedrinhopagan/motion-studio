import {
  LayoutGrid,
  Files,
  Bookmark,
  FolderOpen,
  Copy,
  CircleHelp,
  PanelLeftClose,
  PanelLeftOpen,
  AudioLines,
} from "lucide-react";
import type { Library } from "@shared/contracts";
import { cn, formatBytes } from "@/lib/format";
import { type Route } from "@/lib/route";
import { useCopy } from "@/components/ui/Toast";
import { ProjectTree } from "@/components/sidebar/ProjectTree";

const links = [
  { page: "library", href: "#/", label: "Projetos", icon: LayoutGrid },
  { page: "files", href: "#/files", label: "Todos os arquivos", icon: Files },
  {
    page: "references",
    href: "#/references",
    label: "Referências",
    icon: Bookmark,
  },
  { page: "sounds", href: "#/sounds", label: "Sons", icon: AudioLines },
] as const;

export function Sidebar({
  data,
  route,
  collapsed,
  onCollapse,
  onCreate,
  onHelp,
}: {
  data?: Library;
  route: Route;
  collapsed: boolean;
  onCollapse: () => void;
  onCreate: () => void;
  onHelp: () => void;
}) {
  const copy = useCopy();
  const totalBytes =
    data?.projects.reduce((sum, project) => sum + project.totalSize, 0) ?? 0;
  const currentId = route.page === "project" ? route.id : "";

  return (
    <aside className="sidebar">
      <a className="brand" href="#/" aria-label="Motion Studio, início">
        <img className="brand-symbol" src="/icon.svg" alt="" />
        <span>
          motion<span>studio</span>
        </span>
      </a>
      <nav className="primary-nav" aria-label="Navegação principal">
        {links.map((link) => (
          <a
            key={link.page}
            href={link.href}
            className={cn(route.page === link.page && "selected")}
            aria-current={route.page === link.page ? "page" : undefined}
          >
            <link.icon size={18} />
            <span>{link.label}</span>
            {link.page === "library" && (
              <small>{data?.projects.length ?? 0}</small>
            )}
          </a>
        ))}
      </nav>
      <div className="sidebar-projects">
        {data && (
          <ProjectTree
            data={data}
            currentId={currentId}
            collapsed={collapsed}
            onCreate={onCreate}
          />
        )}
      </div>
      <div className="sidebar-bottom">
        <div className="local-workspace">
          <span>
            <span className="connection-dot" />
            Workspace local
          </span>
          <strong>
            {formatBytes(totalBytes)}
            <small>em arquivos de projeto</small>
          </strong>
          <button
            className="folder-copy"
            disabled={!data}
            onClick={() =>
              data && void copy(data.root, "Caminho do workspace copiado.")
            }
          >
            <FolderOpen size={14} />
            <span title={data?.root}>Motion Studio</span>
            <Copy size={12} />
          </button>
        </div>
        <button className="help-link" onClick={onHelp}>
          <CircleHelp size={17} />
          <span>Sobre o workspace</span>
        </button>
        <div className="sidebar-version">
          <span>Motion Studio</span>
          <span>v{__APP_VERSION__}</span>
        </div>
        <button
          className="sidebar-collapse desktop-collapse"
          aria-label={collapsed ? "Expandir navegação" : "Recolher navegação"}
          data-tooltip={collapsed ? "Expandir navegação" : "Recolher navegação"}
          aria-expanded={!collapsed}
          onClick={onCollapse}
        >
          {collapsed ? (
            <PanelLeftOpen size={16} />
          ) : (
            <PanelLeftClose size={16} />
          )}
          <span>{collapsed ? "Expandir navegação" : "Recolher navegação"}</span>
        </button>
      </div>
    </aside>
  );
}
