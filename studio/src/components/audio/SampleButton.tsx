import { LoaderCircle, Pause, Play } from "lucide-react";

export function SampleButton({
  label,
  playing = false,
  loading = false,
  disabled,
  onClick,
}: {
  label: string;
  playing?: boolean;
  loading?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  function icon() {
    if (loading) {
      return <LoaderCircle size={15} className="spin" />;
    }
    if (playing) {
      return <Pause size={15} />;
    }
    return <Play size={15} />;
  }

  return (
    <button
      className="audio-sample-button icon-button"
      disabled={disabled || loading}
      aria-label={`${playing ? "Pausar" : "Ouvir"} ${label}`}
      data-tooltip={playing ? "Pausar som" : "Ouvir som isolado"}
      onClick={onClick}
    >
      {icon()}
    </button>
  );
}
