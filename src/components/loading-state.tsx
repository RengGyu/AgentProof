import { Loader2 } from "lucide-react";

/** The one loading indicator: spinner above its label. "screen" sits in the middle of the phone screen whatever is
 *  loading, so consecutive steps do not move the text; "block" is centred inside its own card or row. */
export function loadingState(label: string, scope: "screen" | "block" = "screen") {
  return <p role="status" className={`loading-state is-${scope}`}><Loader2 size={20} className="spin" aria-hidden="true" /><span>{label}</span></p>;
}
