import { useState, type FormEvent } from "react";
import { Check, MessageSquare, Clock3, Pencil, Trash2 } from "lucide-react";
import type { Project, Note } from "@shared/contracts";
import { useStudioWrite } from "@/lib/api";
import { useClock, type Clock } from "@/lib/clock";
import { formatTime, cn } from "@/lib/format";

export type ReviewNoteDraft = {
  text: string;
  timestamp: boolean;
};

export function ReviewNotes({
  project,
  clock,
  selected,
  onSeek,
  draft,
  onDraftChange,
}: {
  project: Project;
  clock: Clock;
  selected: string;
  onSeek: (note: Note) => void;
  draft: ReviewNoteDraft;
  onDraftChange: (draft: ReviewNoteDraft) => void;
}) {
  const { text, timestamp } = draft;
  const [showResolved, setShowResolved] = useState(false);
  const { mutate, isPending } = useStudioWrite({
    path: `/api/projects/${project.manifest.id}/notes`,
    method: "POST",
    message: "Anotação salva no projeto.",
    onSuccess: () => onDraftChange({ ...draft, text: "" }),
  });
  const notes = [...project.manifest.notes]
    .filter((note) => showResolved || !note.resolved)
    .reverse();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    mutate({
      text,
      ...(timestamp && selected
        ? { time: Math.round(clock.get() * 100) / 100, file: selected }
        : {}),
    });
  }
  return (
    <div className="review-notes">
      <div className="inspector-section-heading">
        <h3>Direção e ajustes</h3>
        <span>
          {project.manifest.notes.filter((note) => !note.resolved).length}{" "}
          pendentes
        </span>
      </div>
      <form onSubmit={handleSubmit} className="note-form">
        <label>
          Nova anotação
          <textarea
            value={text}
            onChange={(event) =>
              onDraftChange({ ...draft, text: event.target.value })
            }
            required
            rows={4}
            maxLength={10000}
            placeholder="O que você quer ajustar neste momento?"
          />
        </label>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={!!selected && timestamp}
            onChange={(event) =>
              onDraftChange({ ...draft, timestamp: event.target.checked })
            }
            disabled={!selected}
          />
          <Clock3 size={13} />
          {selected ? (
            <CurrentTime clock={clock} />
          ) : (
            "Selecione uma prévia para marcar o tempo"
          )}
        </label>
        <button
          className="button primary small"
          disabled={isPending || !text.trim()}
        >
          <MessageSquare size={14} />
          {isPending ? "Salvando…" : "Adicionar anotação"}
        </button>
      </form>
      <label className="checkbox-label show-resolved">
        <input
          type="checkbox"
          checked={showResolved}
          onChange={(event) => setShowResolved(event.target.checked)}
        />
        Mostrar resolvidas
      </label>
      {!notes.length && (
        <div className="inspector-empty">
          <MessageSquare size={23} />
          <p>
            Suas observações aparecem aqui e ficam disponíveis nos arquivos do
            projeto.
          </p>
        </div>
      )}
      <div className="notes-list">
        {notes.map((note) => (
          <NoteItem
            key={note.id}
            note={note}
            projectId={project.manifest.id}
            onSeek={() => onSeek(note)}
          />
        ))}
      </div>
    </div>
  );
}

function NoteItem({
  note,
  projectId,
  onSeek,
}: {
  note: Note;
  projectId: string;
  onSeek: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(note.text);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { mutate, isPending } = useStudioWrite({
    path: `/api/projects/${projectId}/notes/${note.id}`,
    method: "PATCH",
    message: "",
    onSuccess: () => setEditing(false),
  });
  const { mutate: remove, isPending: isDeleting } = useStudioWrite({
    path: `/api/projects/${projectId}/notes/${note.id}`,
    method: "DELETE",
    message: "Anotação removida do projeto.",
  });
  const busy = isPending || isDeleting;

  function handleEdit() {
    setText(note.text);
    setConfirmDelete(false);
    setEditing(true);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    mutate({ text });
  }

  return (
    <article className={cn("review-note", note.resolved && "resolved")}>
      <div>
        {note.time !== undefined ? (
          <button className="time-chip" onClick={onSeek}>
            <Clock3 size={12} />
            {formatTime(note.time)}
          </button>
        ) : (
          <span className="helper">Projeto</span>
        )}
        <div className="note-actions">
          <button
            className="icon-button"
            aria-label="Editar anotação"
            data-tooltip="Editar anotação"
            disabled={busy || editing || confirmDelete}
            onClick={handleEdit}
          >
            <Pencil size={14} />
          </button>
          <button
            className="icon-button note-delete"
            aria-label="Remover anotação"
            data-tooltip="Remover anotação"
            disabled={busy || editing || confirmDelete}
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 size={14} />
          </button>
          <button
            className={cn("resolve-note", note.resolved && "selected")}
            aria-label={
              note.resolved ? "Reabrir anotação" : "Marcar como resolvida"
            }
            data-tooltip={note.resolved ? "Reabrir" : "Resolver"}
            disabled={busy || editing || confirmDelete}
            onClick={() => mutate({ resolved: !note.resolved })}
          >
            <Check size={14} />
          </button>
        </div>
      </div>
      {editing ? (
        <form className="note-form note-edit" onSubmit={handleSubmit}>
          <label>
            Editar anotação
            <textarea
              autoFocus
              value={text}
              onChange={(event) => setText(event.target.value)}
              required
              rows={4}
              maxLength={10000}
              disabled={busy}
            />
          </label>
          <div className="note-form-actions">
            <button
              type="button"
              className="button small"
              disabled={busy}
              onClick={() => setEditing(false)}
            >
              Cancelar
            </button>
            <button
              className="button primary small"
              disabled={busy || !text.trim()}
            >
              {isPending ? "Salvando…" : "Salvar"}
            </button>
          </div>
        </form>
      ) : (
        <p>{note.text}</p>
      )}
      {note.file && (
        <small title={note.file}>
          {note.file.split("/").slice(-2).join("/")}
        </small>
      )}
      {confirmDelete && (
        <div
          className="note-delete-confirm"
          role="group"
          aria-label="Confirmar remoção"
        >
          <p>Remover esta anotação? Essa ação não pode ser desfeita.</p>
          <div className="note-form-actions">
            <button
              type="button"
              className="button small"
              disabled={busy}
              onClick={() => setConfirmDelete(false)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="button small note-delete"
              disabled={busy}
              onClick={() => remove({})}
            >
              {isDeleting ? "Removendo…" : "Remover"}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

function CurrentTime({ clock }: { clock: Clock }) {
  return <>Marcar em {useClock(clock, formatTime)}</>;
}
