import { ArrowLeft } from "lucide-react";

/** The one back control used across the app: an arrow icon with a spoken label instead of a text button. */
export function BackButton({ onClick, label = "Back", className = "" }: { onClick: () => void; label?: string; className?: string }) {
  return <button type="button" className={`app-back-button${className ? ` ${className}` : ""}`} aria-label={label} title={label} onClick={onClick}><ArrowLeft size={22} aria-hidden="true" /></button>;
}
