/* F19 — the words of a visit (messages/versions.ts), by their short key. */
// i18n-dynamic: "versions."
import { t } from "./index";
import type { MessageKey } from "./messages";

export const ditVersions = (key: string, params?: Record<string, string | number>) => t(`versions.${key}` as MessageKey, params as { count: number });
