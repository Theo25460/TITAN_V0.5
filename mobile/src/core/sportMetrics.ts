import { Reperes, SportContracts, Sports } from "./index";
import { getLocale, hasMessage, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";

export type MetricField = { id: string; label: string; /** The sport this label belongs to. */ own?: string; type: "number" | "select" | "text" | "checkbox"; unit?: string; min?: number; max?: number; step?: number; priority?: number; eliteOnly?: boolean; options?: string[]; visibleWhen?: { field: string; equals?: unknown; in?: unknown[] } };
export type MetricValues = Record<string, unknown>;

/** Metadata comes from the unchanged, hash-checked web catalog; never a second rule catalog. */
export function metricFields(sport: string, plus = false): MetricField[] {
  const conf = Sports.conf(sport) as { extraFields?: MetricField[] } | null;
  return (conf?.extraFields || []).filter((f) => !f.eliteOnly || plus).sort((a, b) => (a.priority || 99) - (b.priority || 99));
}

const SCORES = ["score_for", "score_against", "sets_won", "sets_lost"];
/** The measures after one of them was typed (F6): two scores choose the result, unless the person chose another one. */
export function withMetric(sport: string, values: MetricValues, id: string, value: unknown): MetricValues {
  if (id === "match_result" && !value && Reperes.confirme(sport, values, values.match_result)) return values;
  const next = { ...values, [id]: value };
  if (!SCORES.includes(id)) return next;
  const result = Reperes.suivre(sport, values, next);
  return result === (next.match_result || "") ? next : { ...next, match_result: result || null };
}

/** Without the F6 migration, the server refuses to correct a result it does not know. When the scores alone gave it, it says nothing more than
    they do (js/core/repere.js reads them): the correction goes without it. `null`: the person chose it, or nothing else is left to send. */
export function withoutFollowedResult(sport: string, before: MetricValues, after: MetricValues, patch: MetricValues): MetricValues | null {
  const { match_result: result, ...rest } = patch;
  if (!result || before.match_result || !Object.keys(rest).length) return null;
  return Reperes.suivre(sport, {}, { ...after, match_result: "" }) === result ? rest : null;
}

export function metricVisible(field: MetricField, values: MetricValues): boolean {
  const rule = field.visibleWhen;
  if (!rule?.field) return true;
  if (Object.prototype.hasOwnProperty.call(rule, "equals")) return values[rule.field] === rule.equals;
  return !rule.in || rule.in.includes(values[rule.field]);
}

export function metricValue(field: MetricField, value: unknown): string | number | boolean | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  if (field.type === "number") {
    if (typeof value !== "string" && typeof value !== "number") return undefined;
    const raw = String(value).trim().replace(",", ".");
    if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(raw)) return undefined;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < (field.min ?? 0) || n > (field.max ?? 1e6)) return undefined;
    return n;
  }
  if (field.type === "select") return typeof value === "string" && field.options?.includes(value) ? value : undefined;
  if (field.type === "checkbox") return typeof value === "boolean" ? value : undefined;
  return typeof value === "string" ? value.trim().slice(0, 120) || undefined : undefined;
}

export function sanitizeMetrics(sport: string, raw: MetricValues = {}, plus = false): MetricValues {
  const clean: MetricValues = {};
  for (const f of metricFields(sport, plus)) {
    if (!metricVisible(f, raw)) continue;
    const value = metricValue(f, raw[f.id]);
    if (value !== undefined) clean[f.id] = value;
  }
  return clean;
}

/** Null means clear in the existing server merge RPC. Unknown historical keys stay untouched. */
export function metricPatch(sport: string, previous: MetricValues, next: MetricValues, plus = false): MetricValues {
  const patch: MetricValues = {};
  const clean = sanitizeMetrics(sport, next, plus);
  for (const field of metricFields(sport, plus)) {
    const value = clean[field.id];
    if (JSON.stringify(value) !== JSON.stringify(previous[field.id]) && !(value === undefined && previous[field.id] === null)) patch[field.id] = value ?? null;
  }
  return patch;
}

/** Avoid two controls for the same structured measure: the keys the entry form itself owns (shared sport contract). */
export function structuredMetricKeys(sport: string): string[] {
  return SportContracts.structuredKeys(sport);
}

/** Fields a form asks for this discipline (shared contract with the website): irrelevant historical catalogue fields are not
    offered for a new entry, a field that already holds a value stays visible and editable. Validation keeps the full catalogue. */
export function entryMetricFields(sport: string, plus = false, values: MetricValues = {}, skip: string[] = structuredMetricKeys(sport)): MetricField[] {
  return SportContracts.entryFields(sport, metricFields(sport, plus), { values, skip }) as MetricField[];
}

/* C2 — display of the website catalogue's measure fields (src/core/web/sports-catalog.js, French, never modified). English and
   German labels are indexed by the field id, options and units by a slug of their French value; the value stored and sent to the
   server stays the French catalogue value. A field, option or unit without a translation shows its French catalogue text. */
// i18n-dynamic: "session.field."
// i18n-dynamic: "session.option."
// i18n-dynamic: "session.unit."
export const catalogSlug = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
/** French words of the catalogue whose accents no message carries (several labels for one id), by slug. */
const ACCENTS: Record<string, string> = {
  amenes_au_sol: "Amenées au sol", repetitions: "Répétitions", series_utiles: "Séries utiles", zone_travaillee: "Zone travaillée", score_equipe: "Score équipe", reussites: "Réussites",
  qualite_des_echanges: "Qualité des échanges", qualite_echanges: "Qualité des échanges", developpe_couche: "Développé couché", souleve_de_terre: "Soulevé de terre", epauler_jete: "Épaulé-jeté", reglage: "Réglage", serie: "Série", libero: "Libéro",
};
function translated(prefix: string, id: string, fallback: string): string {
  const key = `${prefix}${id}`;
  // French: the catalogue's own words, with the accents some of them lack (« Resultat »).
  if (getLocale() === "fr") return hasMessage(key) && catalogSlug(t(key as MessageKey)) === catalogSlug(fallback) ? t(key as MessageKey) : ACCENTS[catalogSlug(fallback)] ?? fallback;
  return hasMessage(key) ? t(key as MessageKey) : fallback;
}
/** The label of a catalogue field in the app language (French: the catalogue's own label for this sport). */
export const metricLabel = (field: Pick<MetricField, "id" | "label"> & { own?: string }) => translated("session.field.", field.own ? `${field.id}_${field.own}` : field.id, field.label);
/** An option of a select field, for display only: the stored value is the French option itself. */
export const metricOptionLabel = (value: string) => translated("session.option.", catalogSlug(value), value);
/** A unit of the catalogue (pas/min, points…), for display only. */
export const metricUnitLabel = (unit: string | undefined) => (unit ? translated("session.unit.", catalogSlug(unit), unit) : "");
/** The same, after its number: « 1 but », « 3 buts ». */
export const metricUnitFor = (unit: string | undefined, n: number) => metricUnitLabel((unit === "buts" || unit === "points") && (getLocale() === "fr" ? Math.abs(n) < 2 : Math.abs(n) === 1) ? unit.slice(0, -1) : unit);
/** The unit a session is stored with (km, m, min, reps, points…), for display only. */
export const storedUnitLabel = (unit: string | undefined) => (unit === "reps" ? translated("session.unit.", "reps", unit) : metricUnitLabel(unit));
