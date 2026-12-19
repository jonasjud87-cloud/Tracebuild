export type StatusTone = "ok" | "warn" | "error";

const ICON: Record<StatusTone, JSX.Element> = {
  ok: <path d="M3 8.5 6.5 12 13 4.5" />,
  warn: (
    <>
      <path d="M8 2.2 14.2 13H1.8L8 2.2Z" />
      <path d="M8 6.6v3" />
      <path d="M8 11.4v.1" />
    </>
  ),
  error: <path d="m4 4 8 8M12 4l-8 8" />,
};

/**
 * Statuspille. Standard: gross mit Schrift; unter 1100 px Breite nur Kreis mit Symbol.
 * compact erzwingt den Kreis, wide erzwingt die grosse Form.
 */
export default function StatusPill({ tone, label, mode = "auto" }: { tone: StatusTone; label: string; mode?: "auto" | "compact" | "wide" }) {
  const modeCls = mode === "compact" ? "tbs--compact" : mode === "auto" ? "tbs--auto" : "";
  return (
    <span className={`tbs tbs--${tone} ${modeCls}`} title={label}>
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {ICON[tone]}
      </svg>
      <span className="tbs-l">{label}</span>
    </span>
  );
}
