import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, LoaderCircle, Plus } from "lucide-react";
import {
  createProjectSchema,
  projectSchema,
  type ProjectConfiguration,
} from "@shared/contracts";
import {
  projectSettingsSchema,
  videoTypePresets,
} from "@shared/project-settings";
import { folderOptions, type Organization } from "@shared/organization";
import { Modal } from "@/components/Modal";
import { Select } from "@/components/ui/Select";
import {
  ConfigurationFields,
  ConfigurationSummary,
} from "@/components/project-settings/ConfigurationFields";
import { useStudioWrite } from "@/lib/api";
import { cn } from "@/lib/format";

const wizardSteps = [
  { id: "purpose", label: "Finalidade" },
  { id: "visual", label: "Direção visual" },
  { id: "production", label: "Ritmo e áudio" },
  { id: "review", label: "Revisão" },
] as const;

export function CreateProject({
  onClose,
  organization,
}: {
  onClose: () => void;
  organization: Organization;
}) {
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [brief, setBrief] = useState("");
  const [folderId, setFolderId] = useState("");
  const [error, setError] = useState("");
  const [value, setValue] = useState<ProjectConfiguration>(() => ({
    name: "",
    description: "",
    width: 1440,
    height: 1440,
    fps: 60,
    duration: 30,
    settings: projectSettingsSchema.parse({
      videoType: "promotional",
      ...videoTypePresets.promotional,
    }),
  }));
  const { mutate, isPending } = useStudioWrite({
    path: "/api/projects",
    method: "POST",
    message: "Projeto criado com sua direção de produção.",
    onSuccess: (data) => {
      const project = projectSchema.parse(data);
      location.hash = `/projects/${project.manifest.id}/settings`;
      onClose();
    },
  });

  function handleChange(next: ProjectConfiguration) {
    if (next.settings.videoType !== value.settings.videoType) {
      setValue({
        ...next,
        settings: {
          ...next.settings,
          ...videoTypePresets[next.settings.videoType],
        },
      });
      return;
    }

    setValue(next);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (step < wizardSteps.length - 1) {
      setReached(Math.max(reached, step + 1));
      setStep(step + 1);
      return;
    }

    const result = createProjectSchema.safeParse({
      ...value,
      brief,
      folderId: folderId || null,
    });

    if (!result.success) {
      setError("Revise o nome, o formato e as durações nas etapas anteriores.");
      return;
    }

    mutate(result.data);
  }

  const current = wizardSteps[step];
  const ActionIcon = step === wizardSteps.length - 1 ? Plus : ArrowRight;
  const actionLabel = isPending
    ? "Criando…"
    : ["Continuar", "Continuar", "Continuar", "Criar projeto"][step];

  return (
    <Modal
      title="Novo projeto"
      onClose={onClose}
      wide
      className="project-wizard"
    >
      <form onSubmit={handleSubmit}>
        <nav className="wizard-steps" aria-label="Etapas da criação">
          {wizardSteps.map((item, index) => (
            <button
              type="button"
              key={item.id}
              disabled={index > reached || isPending}
              aria-current={index === step ? "step" : undefined}
              className={cn(
                index === step && "selected",
                index < step && "complete",
              )}
              onClick={() => setStep(index)}
            >
              <span>{index < step ? <Check size={13} /> : index + 1}</span>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="modal-body wizard-body">
          <fieldset className="configuration-form-body" disabled={isPending}>
            <div className="wizard-intro">
              <h3>{current.label}</h3>
              <p className="muted">
                {
                  [
                    "Separe a finalidade do vídeo da linguagem visual que ele compartilha com os outros projetos.",
                    "Escolha a linguagem da peça e o formato em que ela será produzida.",
                    "Defina o ritmo e quais recursos de áudio e texto entram na produção.",
                    "Confira a direção antes de criar. Tudo poderá ser ajustado nas configurações do projeto.",
                  ][step]
                }
              </p>
            </div>
            {current.id !== "review" && (
              <ConfigurationFields
                section={current.id}
                value={value}
                onChange={handleChange}
              />
            )}
            {current.id === "review" && (
              <div className="form-stack">
                <h2>{value.name}</h2>
                <ConfigurationSummary value={value} />
                <div className="field">
                  <span>Pasta na sidebar</span>
                  <Select
                    label="Pasta na sidebar"
                    value={folderId}
                    options={folderOptions(organization.items)}
                    onChange={setFolderId}
                  />
                </div>
                <label>
                  Contexto inicial
                  <textarea
                    rows={4}
                    maxLength={500000}
                    value={brief}
                    onChange={(event) => setBrief(event.target.value)}
                    placeholder="Materiais, referências, roteiro ou instruções adicionais…"
                  />
                </label>
              </div>
            )}
          </fieldset>
          {error && (
            <p className="inline-error" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="modal-footer">
          <button
            className="button"
            type="button"
            disabled={isPending}
            onClick={() => (step ? setStep(step - 1) : onClose())}
          >
            <ArrowLeft size={16} />
            {step ? "Voltar" : "Cancelar"}
          </button>
          <span className="helper wizard-progress">
            Etapa {step + 1} de {wizardSteps.length}
          </span>
          <button className="button primary" disabled={isPending}>
            {isPending ? (
              <LoaderCircle className="spin" size={16} />
            ) : (
              <ActionIcon size={16} />
            )}
            {actionLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
