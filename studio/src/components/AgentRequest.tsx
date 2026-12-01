import { useState } from "react";
import { Copy, Plus, LoaderCircle } from "lucide-react";
import type { Audition, Project } from "@shared/contracts";
import { editPrompt, type AgentRequest as Request } from "@/lib/agent-prompts";
import { Modal } from "@/components/Modal";
import { useCopy } from "@/components/ui/Toast";
import { useStudioWrite } from "@/lib/api";

const titles = {
  edit: "Pedir ajustes ao agent",
  music: "Pedir música ao agent",
  effect: "Pedir som ao agent",
};
const labels = {
  edit: "O que você quer ajustar?",
  music: "Como deve ser a música?",
  effect: "Como deve ser o efeito?",
};
const placeholders = {
  edit: "Ex.: deixe a abertura mais curta e aumente o texto da última cena.",
  music:
    "Ex.: mais duas opções instrumentais, com ritmo leve e grave no momento de valor.",
  effect:
    "Ex.: mais três opções de clique, suaves e curtas, para comparar com o som atual.",
};

export function AgentRequest({
  project,
  audition,
  request,
  preview,
  onClose,
}: {
  project: Project;
  audition: Audition;
  request: Request;
  preview: string;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);
  const copy = useCopy();
  const layer = audition.effects.find((entry) => entry.id === request.layerId);
  const prompt = editPrompt({ project, audition, request, text });
  const requestHeading = {
    edit: "Pedido de ajuste na composição",
    music: "Pedido de nova música",
    effect: "Pedido de novo efeito sonoro",
  }[request.kind];
  const prefix = [
    requestHeading,
    ...(layer ? [`Camada: ${layer.name} (${layer.id}).`] : []),
  ].join("\n");
  const note = {
    text: request.kind === "edit" ? text.trim() : `${prefix}\n\n${text.trim()}`,
    ...(request.time !== undefined && preview
      ? { time: request.time, file: preview }
      : {}),
  };
  const { mutate: addRequest, isPending } = useStudioWrite({
    path: `/api/projects/${project.manifest.id}/notes`,
    method: "POST",
    message: "Pedido salvo. Use Copiar ajustes para reunir todos os pedidos.",
    onSuccess: onClose,
  });

  return (
    <Modal title={titles[request.kind]} onClose={onClose}>
      <div className="modal-body form-stack">
        <p className="muted">
          Adicione o pedido aos ajustes do projeto. Use Copiar ajustes no
          cabeçalho para reunir comentários e pedidos de som na próxima versão
          HTML.
        </p>
        {layer && (
          <div className="request-target">
            <strong>{layer.name}</strong>
            <span>{layer.hits.length} momentos na composição</span>
          </div>
        )}
        <label>
          {labels[request.kind]}
          <textarea
            autoFocus
            rows={4}
            value={text}
            maxLength={10000 - prefix.length - 2}
            placeholder={placeholders[request.kind]}
            onChange={(event) => {
              setText(event.target.value);
              setCopied(false);
            }}
          />
        </label>
        <details className="prompt-details">
          <summary>Ver prompt completo</summary>
          <pre>{prompt}</pre>
        </details>
      </div>
      <div className="modal-footer">
        <button className="button" onClick={onClose}>
          Fechar
        </button>
        <button
          className="button"
          disabled={isPending || !text.trim()}
          onClick={async () => {
            if (
              await copy(
                prompt,
                "Prompt copiado. Cole na conversa com o agent.",
              )
            ) {
              setCopied(true);
              addRequest(note);
            }
          }}
        >
          <Copy size={16} />
          {copied ? "Copiado" : "Copiar pedido"}
        </button>
        <button
          className="button primary"
          disabled={isPending || !text.trim()}
          onClick={() => addRequest(note)}
        >
          {isPending ? (
            <LoaderCircle size={16} className="spin" />
          ) : (
            <Plus size={16} />
          )}
          {isPending ? "Salvando…" : "Adicionar aos ajustes"}
        </button>
      </div>
    </Modal>
  );
}
