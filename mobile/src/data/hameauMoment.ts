/* F24's place in the end of a session, ready before the hamlet itself. The result screen already hands this moment to the conductor
   (core/web/grande-scene.js) with the beacon and the character: one big scene at most, the rest one line each. Until F24 fills this hook it
   answers null, and nothing changes. The website asks the same thing of `titanHameau()` (js/app/moment.js). */
import type { ComponentType } from "react";
import type { TrainingLog } from "../core/types";

export type MomentHameau = {
  /** What this session changed in the hamlet, in one line, already translated; `detail` under it, optional. */ ligne: string; detail?: string;
  /** The big scene: three seconds at most, set down by a touch, already set when the phone reduces motion. */ Scene: ComponentType<{ onContinue: () => void; /** The back button: the scene closes, nothing else happens. */ onClose: () => void }>;
  /** Called once, when the big scene opens: what it shows is then seen. */ vu?: () => void;
};
/** `log`: null until the server has confirmed the session, and when it is refused or deleted. */
export function useMomentHameau(_log: TrainingLog | null, _logs: TrainingLog[]): MomentHameau | null {
  return null;
}
