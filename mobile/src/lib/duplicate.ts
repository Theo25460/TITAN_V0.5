import { Format, SessionMatch, Sports, Training, type MatchFacts, type MatchResult } from "../core";
import type { BuildResult } from "../core/session";
import type { TrainingLog } from "../core/types";
import { getLocale, getLocaleTag, hasMessage, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";

/** The words of « same session? » (src/core/web/session-match.js, French). French keeps the module's own sentences and values;
    English and German are rebuilt from its identifiers (sources, reason ids, divergent fields) and the facts it compared. */
// i18n-dynamic: "session.dup."
/** `adding`: what « Compléter la séance » would add, when it is offered. */
export function duplicateText(match: MatchResult, twin: TrainingLog, adding = ""): { title: string; message: string } {
  const fr = getLocale() === "fr";
  const at = Training.shown(twin), when = at.toLocaleString(fr ? "fr-FR" : getLocaleTag(), { weekday: "long", day: "numeric", month: "long", ...(at.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }), hour: "2-digit", minute: "2-digit" });
  const file = !!match.rule?.startsWith("Même fichier");
  const title = file ? t("session.dup.fileTitle") : match.verdict === "ambiguous" ? t("session.dup.ambiguousTitle") : t("session.dup.title");
  const known = (key: string) => (hasMessage(key) ? t(key as MessageKey) : null);
  const source = (id: string) => (fr ? SessionMatch.SOURCES[id] || "Saisie manuelle" : known(`session.dup.source.${id}`) ?? t("session.dup.source.manual"));
  const tag = getLocaleTag();
  const value = (field: string, f: MatchFacts, other: MatchFacts) => {
    if (field === "sport") return Sports.label(f.sport);
    if (field === "start") return Number.isFinite(f.start) ? `${SessionMatch.clock(f, other).toLocaleDateString(tag, { weekday: "short", day: "numeric", month: "short" })}, ${SessionMatch.clock(f, other).toLocaleTimeString(tag, { hour: "2-digit", minute: "2-digit" })}` : "—";
    if (field === "duration") return f.minutes ? Format.duration(f.minutes) : "—";
    return f.km ? Format.distance(f.km) : "—";
  };
  const diffs = match.divergences
    .map((d) => t("session.dup.diff", { label: fr ? d.label : known(`session.dup.field.${d.field}`) ?? d.label, logged: fr ? d.b : value(d.field, match.b, match.a), here: fr ? d.a : value(d.field, match.a, match.b) }))
    .join("\n");
  const reasons = match.reasons.map((r) => (fr ? SessionMatch.REASONS[r] : known(`session.dup.reason.${r}`) ?? SessionMatch.REASONS[r])).join(" ");
  const rule = file ? t("session.dup.sameFile") : fr ? match.rule : t("session.dup.rule");
  const head = t("session.dup.head", { sport: Sports.label(twin.sport), when, logged: source(match.b.source), here: source(match.a.source) });
  return { title, message: [head, rule, reasons, diffs, adding ? t("session.complete.offer", { what: adding }) : t("session.dup.footer")].filter(Boolean).join("\n") };
}

/** The same effort already in the journal (watch or Health Connect import, a GPX imported again, a session typed again): the rules of
    the website (src/core/web/session-match.js). `id` is what the athlete's « these are two sessions » is remembered by. */
export function twinOf(sport: string, b: BuildResult, logs: TrainingLog[]): { match: MatchResult; twin: TrainingLog; id: string } | null {
  const details = b.details as { performedAt?: string; timezone?: string; duration?: number; hasGpx?: boolean; gpxStats?: unknown; gpxFingerprint?: string; extras?: Record<string, unknown> };
  if (!details.performedAt) return null;
  const match = SessionMatch.classify({ sport, unit: b.unit, val: b.val, date: details.performedAt, details: { timezone: details.timezone, duration: details.duration, hasGpx: details.hasGpx, gpxStats: details.gpxStats, gpxFingerprint: details.gpxFingerprint, extras: details.extras } } as never, logs);
  const twin = (match?.b.raw as TrainingLog | undefined) ?? null;
  return match && twin ? { match, twin, id: String(twin.client_event_id || twin.id) } : null;
}
