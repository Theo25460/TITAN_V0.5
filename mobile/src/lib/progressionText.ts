/* Les mots de js/core/progression.js (mesures, sens, raisons) dans la langue de l'application. */
import { Progression, type ProgressionItem } from "../core";
import { formatNumber, getLocale, hasMessage, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";

/* C2 — the shared module (src/core/web/progression.js) writes its closed vocabulary in French: measure labels, direction words,
   reasons why a session is set aside. French shows the module's words unchanged; English and German rebuild them here. */
const FIGURE_LABELS: Record<string, string> = { "Allure": "pace", "Vitesse moyenne": "speed", "Allure aux 100 m": "swimPace", "Meilleure cotation réussie": "grade", "Durée": "duration", "Dénivelé positif": "elevation" };
/** A measure label of the module (« Allure », « Développé couché · meilleure série »…) in the app language. */
export function progressionLabel(brut: string): string {
  const label = brut.replace(/ · sorties comparables$/, "");
  if (getLocale() === "fr") return label;
  // i18n-dynamic: "progress.figure."
  const id = FIGURE_LABELS[label];
  if (id) return t(`progress.figure.${id}` as MessageKey);
  const m = /^(.*) · (meilleure série|volume|répétitions)$/.exec(label);
  if (m) return t(m[2] === "meilleure série" ? "progress.figure.topSet" : m[2] === "volume" ? "progress.figure.volume" : "progress.figure.reps", { name: m[1] });
  return label;
}
/** « en progrès », « en retrait », « stable » in the app language (empty for a neutral measure). */
export function directionText(direction: ProgressionItem["direction"] | undefined): string {
  if (!direction) return "";
  const fr = Progression.DIRECTION_TEXT[direction] || "";
  if (getLocale() === "fr" || !fr) return fr;
  // i18n-dynamic: "progress.direction."
  return hasMessage(`progress.direction.${direction}`) ? t(`progress.direction.${direction}` as MessageKey) : fr;
}
/** Why a session is set aside (« autre parcours »…), from the module's reason id. */
export function reasonText(reason: string): string {
  const fr = Progression.REASONS[reason] || reason;
  if (getLocale() === "fr") return fr;
  // i18n-dynamic: "progress.reason."
  return hasMessage(`progress.reason.${reason}`) ? t(`progress.reason.${reason}` as MessageKey) : fr;
}
/** Progression.formatValue with local digits and words (« 5:12 /km », « 12 reps »). */
export function formatProgressionValue(item: Partial<ProgressionItem> & { unit: string }, which: "current" | "previous" = "current"): string {
  if (getLocale() === "fr") return Progression.formatValue(item, which);
  const v = item[which];
  if (v === null || v === undefined) return "—";
  const display = item[`${which}Display` as "currentDisplay"];
  if (display) return display;
  if (item.unit === "min/km" || item.unit === "min/100 m") {
    const total = Math.round(v * 60);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")} ${item.unit === "min/km" ? "/km" : "/100 m"}`;
  }
  const digits = item.unit === "km/h" ? 1 : Number.isInteger(v) ? 0 : 1;
  const unit = item.unit === "rép." ? t("progress.figure.repsUnit") : item.unit;
  return `${formatNumber(Number(v), digits)}${unit ? ` ${unit}` : ""}`;
}
