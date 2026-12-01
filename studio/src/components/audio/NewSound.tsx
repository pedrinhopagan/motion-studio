import { Library, MessageSquare } from "lucide-react";
import { Select } from "@/components/ui/Select";

export function NewSound({
  label,
  onLibrary,
  onAgent,
}: {
  label: string;
  onLibrary: () => void;
  onAgent: () => void;
}) {
  return (
    <Select
      value=""
      label={label}
      placeholder="Novo som"
      size="sm"
      variant="ghost"
      className="new-sound"
      options={[
        {
          value: "library",
          label: "Selecionar da biblioteca",
          icon: <Library size={14} />,
        },
        {
          value: "agent",
          label: "Pedir ao agent",
          icon: <MessageSquare size={14} />,
        },
      ]}
      onChange={(value) => (value === "library" ? onLibrary() : onAgent())}
    />
  );
}
