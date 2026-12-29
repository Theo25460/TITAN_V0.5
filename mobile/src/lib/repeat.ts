/* « Refaire », at the top of Nouvelle séance: what this person does again and again. Read from the journal already on the phone;
   nothing is computed about the sessions themselves. */
import { Format, Progress, Sports } from "../core";
import type { Routine } from "../core/routines";
import type { Modele } from "../core/structureTypes";
import type { TrainingLog } from "../core/types";
import { sessionHeadline } from "../components/SessionRow";
import { t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import { detailModele, nomSeance, sportModele } from "./structure";

const WEEK = 7 * 86400000;
export const REPEAT_WEEKS = 8;
export const REPEAT_MAX = 3;

/** The latest session of each of the most recent distinct sports (AUD-15): after a run, the leg day stays one tap away. */
export function lastSessionsToRepeat(active: TrainingLog[], max = 3): TrainingLog[] {
  const out: TrainingLog[] = [];
  const seen = new Set<string>();
  for (const l of active) {
    if (out.length >= max) break;
    if (!l.sport || seen.has(l.sport) || !Sports.conf(l.sport)) continue;
    seen.add(l.sport);
    out.push(l);
  }
  return out;
}

export type Repeat = { key: string; sport: string; name: string; detail: string; params: { sport: string; duplicateOf?: string; routine?: string; modele?: string } };

/** A short name when the usual one is long for a tile (« Course », « Muscu ») ; otherwise the name of the catalogue. */
const SHORT: Record<string, MessageKey> = {
  running: "entry.short.running", muscu_gym: "entry.short.muscu_gym", hiking: "entry.short.hiking", bouldering: "entry.short.bouldering", climbing_route: "entry.short.climbing_route", trail: "entry.short.trail", bodyweight: "entry.short.bodyweight", rowing_machine: "entry.short.rowing_machine",
};
export const shortSport = (id: string) => (SHORT[id] ? t(SHORT[id]!) : Sports.label(id));

/** « 15,8 km, 1 h 22 »: a session in two measures at most. */
export function inTwoMeasures(log: TrainingLog): string {
  const minutes = Progress.minutesOf(log);
  const head = sessionHeadline(log);
  const time = minutes.minutes && !minutes.estimated && log.unit !== "min" && log.unit !== "h" ? Format.duration(minutes.minutes) : null;
  return [head, time].filter(Boolean).join(", ");
}
function fromLog(log: TrainingLog): Repeat {
  return { key: `repeat-${log.sport}`, sport: log.sport, name: nomSeance(log, shortSport), detail: inTwoMeasures(log), params: { sport: log.sport, duplicateOf: log.id } };
}

/** Three at most: the sports done most often in the last eight weeks, the latest session of each, then the strength routines. One
    place is kept for a routine. After a longer break the latest sessions take their place: a person who comes back still starts from
    what they know. N2: with templates, the place kept is for the last one used, and the routines leave the tiles. */
export function sessionsToRepeat(active: TrainingLog[], routines: Routine[] = [], now = Date.now(), templates: Modele[] = []): Repeat[] {
  const seen = new Map<string, { log: TrainingLog; n: number }>();
  for (const log of active) {
    const at = Date.parse(log.date);
    if (!log.sport || !Sports.conf(log.sport) || !Number.isFinite(at) || now - at > REPEAT_WEEKS * WEEK) continue;
    const known = seen.get(log.sport);
    if (known) known.n += 1;
    else seen.set(log.sport, { log, n: 1 });
  }
  const often = [...seen.values()].sort((a, b) => b.n - a.n).map((x) => x.log);
  const logs = often.length ? often : lastSessionsToRepeat(active, REPEAT_MAX);
  const kept = logs.slice(0, routines.length || templates.length ? REPEAT_MAX - 1 : REPEAT_MAX).map(fromLog);
  if (templates.length) {
    const used = active.map((l) => l.details?.structure?.from).find((id) => templates.some((m) => m.id === id)), m = templates.find((x) => x.id === used) ?? templates[0]!;
    return [...kept, { key: `template-${m.id}`, sport: sportModele(m.structure), name: m.title, detail: detailModele(m.structure, shortSport), params: { sport: sportModele(m.structure), modele: m.id } }];
  }
  const fill = routines.slice(0, REPEAT_MAX - kept.length).map((r): Repeat => ({ key: `routine-${r.id}`, sport: "muscu_gym", name: r.label, detail: t("session.row.exercises", { count: r.exercises.length }), params: { sport: "muscu_gym", routine: r.id } }));
  return [...kept, ...fill];
}
