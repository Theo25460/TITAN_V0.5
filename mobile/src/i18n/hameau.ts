/* F24 — the words of the hamlet. A villager without words is not written yet: the screen waits for them. */
import { CATALOGS, type MessageKey } from "./messages";
import { t } from "./index";

// i18n-dynamic: "hameau."
export const ditHameau = (key: string, params?: Record<string, string | number>) => t(`hameau.${key}` as MessageKey, params as { count: number });
export const existeHameau = (key: string) => CATALOGS.fr[`hameau.${key}`] !== undefined;
