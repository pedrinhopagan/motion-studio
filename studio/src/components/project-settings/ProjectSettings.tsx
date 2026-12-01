import { useState, type FormEvent } from "react";
import { Copy, LoaderCircle, Save } from "lucide-react";
import {
  projectConfigurationSchema,
  type Project,
  type ProjectConfiguration,
} from "@shared/contracts";
import {
  ConfigurationFields,
  ConfigurationSummary,
} from "@/components/project-settings/ConfigurationFields";
import { useStudioWrite } from "@/lib/api";
import { useCopy } from "@/components/ui/Toast";
import { creationPrompt } from "@/lib/agent-prompts";

export function ProjectSettings({
  project,
  root,
}: {
  project: Project;
  root: string;
}) {
  const [draft, setDraft] = useState<ProjectConfiguration | null>(null);
  const [error, setError] = useState("");
  const value = draft ?? projectConfigurationSchema.parse(project.manifest);
  const dirty =
    !!draft &&
    JSON.stringify(draft) !==
      JSON.stringify(projectConfigurationSchema.parse(project.manifest));
  const copy = useCopy();
  const { mutate, isPending } = useStudioWrite({
    path: `/api/projects/${project.manifest.id}/settings`,
    method: "PUT",
    message: "Configurações salvas.",
    onSuccess: () => setDraft(null),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = projectConfigurationSchema.safeParse(value);

    if (!result.success) {
      setError("Revise o nome, o formato e as durações do projeto.");
      return;
    }

    const lastScene = Math.max(
      0,
      ...project.manifest.scenes.map((scene) => scene.end),
    );

    if (value.duration < lastScene) {
      setError(
        `A duração precisa ser de pelo menos ${lastScene} s para conter as cenas atuais. Ajuste o mapa de cenas antes de reduzir esse tempo.`,
      );
      return;
    }

    setError("");
    mutate(result.data);
  }

  return (
    <form className="project-settings" onSubmit={handleSubmit}>
      <div className="settings-heading">
        <div>
          <h2>Direção do projeto</h2>
          <p className="muted">
            Estas escolhas orientam a criação e as próximas revisões. A
            composição atual é atualizada quando o pedido de produção é
            executado.
          </p>
        </div>
        <button
          className="button"
          type="button"
          disabled={dirty || isPending}
          data-tooltip={
            dirty
              ? "Salve as configurações antes de copiar"
              : "Copiar direção e materiais para o agent"
          }
          onClick={() =>
            void copy(
              creationPrompt({ project, root }),
              "Pedido de criação copiado. Cole na conversa com o agent.",
            )
          }
        >
          <Copy size={16} />
          Copiar pedido de criação
        </button>
      </div>
      <div className="settings-layout">
        <fieldset
          className="configuration-form-body settings-sections"
          disabled={isPending}
        >
          <section className="settings-section">
            <header>
              <span>01</span>
              <div>
                <h3>Finalidade</h3>
                <p>Tipo de vídeo, público e resultado esperado.</p>
              </div>
            </header>
            <ConfigurationFields
              section="purpose"
              value={value}
              onChange={setDraft}
            />
          </section>
          <section className="settings-section">
            <header>
              <span>02</span>
              <div>
                <h3>Direção visual</h3>
                <p>Linguagem e formato da composição.</p>
              </div>
            </header>
            <ConfigurationFields
              section="visual"
              value={value}
              onChange={setDraft}
            />
          </section>
          <section className="settings-section">
            <header>
              <span>03</span>
              <div>
                <h3>Ritmo e áudio</h3>
                <p>Tempo, transições, som e legendas.</p>
              </div>
            </header>
            <ConfigurationFields
              section="production"
              value={value}
              onChange={setDraft}
            />
          </section>
        </fieldset>
        <aside className="settings-recap">
          <h3>Esta peça</h3>
          <ConfigurationSummary value={value} />
          <p className="helper">
            O tipo de vídeo e o estilo visual são escolhas independentes. Um
            guia e um promocional podem usar a mesma interface.
          </p>
        </aside>
      </div>
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
      <footer className="settings-footer">
        <span role="status">
          {dirty ? "Há alterações para salvar" : "Configurações salvas"}
        </span>
        <button
          className="button"
          type="button"
          disabled={!dirty || isPending}
          onClick={() => {
            setDraft(null);
            setError("");
          }}
        >
          Descartar alterações
        </button>
        <button className="button primary" disabled={!dirty || isPending}>
          {isPending ? (
            <LoaderCircle size={16} className="spin" />
          ) : (
            <Save size={16} />
          )}
          {isPending ? "Salvando…" : "Salvar configurações"}
        </button>
      </footer>
    </form>
  );
}
