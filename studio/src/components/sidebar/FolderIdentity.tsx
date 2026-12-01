import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  Archive,
  AudioLines,
  BookOpen,
  Briefcase,
  Building2,
  Camera,
  Clapperboard,
  Folder,
  Megaphone,
  Monitor,
  Music2,
  Package,
  Palette,
  Play,
  Sparkles,
  Star,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  folderIconOptions,
  folderLogoPresets,
  type FolderIcon,
  type OrganizationFolder,
} from "@shared/organization";
import { cn } from "@/lib/format";

export const folderIconComponents: Record<FolderIcon, LucideIcon> = {
  folder: Folder,
  megaphone: Megaphone,
  "book-open": BookOpen,
  clapperboard: Clapperboard,
  play: Play,
  monitor: Monitor,
  building: Building2,
  briefcase: Briefcase,
  package: Package,
  sparkles: Sparkles,
  palette: Palette,
  music: Music2,
  "audio-lines": AudioLines,
  camera: Camera,
  star: Star,
  archive: Archive,
};

export type FolderIdentityValue = Pick<
  OrganizationFolder,
  "name" | "icon" | "logo"
>;

export function FolderIdentity({
  value,
  onChange,
  allowLogo,
  disabled,
  children,
}: {
  value: FolderIdentityValue;
  onChange: (value: Partial<FolderIdentityValue>) => void;
  allowLogo: boolean;
  disabled: boolean;
  children?: ReactNode;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const Icon = folderIconComponents[value.icon];
  const shownLogo = allowLogo ? value.logo : null;

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      name.current?.focus();
      name.current?.select();
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handleReposition(event: Event) {
      if (!picker.current?.contains(event.target as Node)) {
        picker.current?.hidePopover();
      }
    }

    addEventListener("resize", handleReposition);
    addEventListener("scroll", handleReposition, true);
    return () => {
      removeEventListener("resize", handleReposition);
      removeEventListener("scroll", handleReposition, true);
    };
  }, [open]);

  function handleOpen() {
    const element = picker.current;
    const anchor = trigger.current?.getBoundingClientRect();

    if (!element || !anchor) {
      return;
    }

    if (element.matches(":popover-open")) {
      element.hidePopover();
      return;
    }

    element.showPopover();
    element.style.maxHeight = `${innerHeight - 16}px`;
    element.style.left = `${Math.max(8, Math.min(anchor.left, innerWidth - element.offsetWidth - 8))}px`;
    const below = innerHeight - anchor.bottom - 8;
    const flip = element.offsetHeight > below && anchor.top > below;
    element.style.maxHeight = `${Math.max(80, flip ? anchor.top - 12 : below)}px`;
    element.style.top = flip
      ? `${Math.max(8, anchor.top - element.offsetHeight - 4)}px`
      : `${anchor.bottom + 4}px`;
  }

  return (
    <div className="folder-identity">
      <label htmlFor={`${id}-name`}>Nome da pasta</label>
      <div className="folder-identity-row">
        <button
          ref={trigger}
          type="button"
          className="folder-identity-symbol"
          aria-label={allowLogo ? "Alterar ícone ou logo" : "Alterar ícone"}
          data-tooltip={allowLogo ? "Alterar ícone ou logo" : "Alterar ícone"}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-controls={`${id}-picker`}
          disabled={disabled}
          onClick={handleOpen}
        >
          {shownLogo ? <img src={shownLogo} alt="" /> : <Icon size={20} />}
        </button>
        <input
          ref={name}
          id={`${id}-name`}
          name="name"
          autoFocus
          required
          maxLength={120}
          value={value.name}
          placeholder="Ex.: Guias de produto"
          disabled={disabled}
          onChange={(event) => onChange({ name: event.target.value })}
        />
      </div>
      <div
        ref={picker}
        id={`${id}-picker`}
        popover="auto"
        role="dialog"
        aria-label={allowLogo ? "Ícone e logo da pasta" : "Ícone da pasta"}
        className="folder-identity-picker"
        onToggle={(event) => setOpen(event.newState === "open")}
      >
        <fieldset className="folder-appearance-options" disabled={disabled}>
          <legend>Ícone</legend>
          <div className="folder-icon-grid">
            {folderIconOptions.map((option) => {
              const OptionIcon = folderIconComponents[option.value];
              return (
                <button
                  key={option.value}
                  type="button"
                  className={cn(
                    "folder-icon-option",
                    value.icon === option.value && !shownLogo && "selected",
                  )}
                  aria-label={`Ícone ${option.label}`}
                  data-tooltip={option.label}
                  aria-pressed={value.icon === option.value && !shownLogo}
                  onClick={() => onChange({ icon: option.value, logo: null })}
                >
                  <OptionIcon size={18} />
                </button>
              );
            })}
          </div>
        </fieldset>
        {allowLogo && (
          <fieldset
            className="folder-appearance-options folder-logo-options"
            disabled={disabled}
          >
            <legend>Logo</legend>
            <div className="folder-logo-presets">
              <button
                type="button"
                className={cn("folder-logo-option", !shownLogo && "selected")}
                aria-pressed={!shownLogo}
                onClick={() => onChange({ logo: null })}
              >
                <X size={16} />
                Usar ícone
              </button>
              {folderLogoPresets.map((logo) => (
                <button
                  key={logo.path}
                  type="button"
                  className={cn(
                    "folder-logo-option",
                    shownLogo === logo.path && "selected",
                  )}
                  aria-pressed={shownLogo === logo.path}
                  onClick={() => onChange({ logo: logo.path })}
                >
                  <img src={logo.path} alt="" />
                  {logo.name}
                </button>
              ))}
              {children}
            </div>
          </fieldset>
        )}
      </div>
    </div>
  );
}
