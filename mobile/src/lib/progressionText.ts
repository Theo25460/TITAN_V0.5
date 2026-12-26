/* Les mots de js/core/progression.js (les mesures) dans la langue de l'application. */
import { Progression, type ProgressionItem } from "../core";
import { formatNumber, getLocale, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";

/* C2 — the shared module (src/core/web/progression.js) writes its closed vocabulary in French: measure labels. French shows the module's words, with a comma for its « · »; English and German rebuild them here. */
const FIGURE_LABELS: Record<string, string> = { "Allure": "pace", "Vitesse moyenne": "speed", "Allure aux 100 m": "swimPace", "Meilleure cotation réussie": "grade", "Durée": "duration", "Dénivelé positif": "elevation" };
/** A measure label of the module (« Allure », « Développé couché · meilleure série »…) in the app language. */
export function progressionLabel(brut: string): string {
  const label = brut.replace(/ · sorties comparables$/, "");
  if (getLocale() === "fr") return label.replace(/ · /g, ", ");
  // i18n-dynamic: "progress.figure."
  const id = FIGURE_LABELS[label];
  if (id) return t(`progress.figure.${id}` as MessageKey);
  const m = /^(.*) · (meilleure série|volume|répétitions)$/.exec(label);
  if (m) return t(m[2] === "meilleure série" ? "progress.figure.topSet" : m[2] === "volume" ? "progress.figure.volume" : "progress.figure.reps", { name: m[1] });
  return label;
}
/** Une hausse ou une valeur stable se dit ; une baisse se lit dans les nombres (PRO-18). */
export const sensDit = (d: ProgressionItem["direction"] | undefined): string => (d === "better" ? t("progres.enProgres") : d === "stable" ? t("progres.stable") : "");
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
