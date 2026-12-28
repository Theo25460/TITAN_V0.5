/* F25 — the words of the finds and of the companion. Their keys follow the ids of the rules: tests/trouvailles-textes.test.mjs checks that none is missing. */
import type { MessageKey } from "./messages";
import { t } from "./index";

/* i18n-dynamic: "trouvailles." */
export const ditTrouvaille = (key: string, params?: Record<string, string | number>) => t(`trouvailles.${key}` as MessageKey, params as { count: number });
