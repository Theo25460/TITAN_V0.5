/* What a coach's message starts from (F9): at most three facts of a week or of a period, in the words of the website (js/app/coach-reprise.js).
   Facts only, never advice; they land in the field, where the coach changes them, and nothing is sent from here. */
import { Format, Sports, Training } from "../../core";
import { CoachAgain, CoachAnalysis, type Days, type Fact, type WeekName } from "../../core/coachReprise";
import { CoachBoard, type PlannedTask } from "../../core/coachTableau";
import type { TrainingLog } from "../../core/types";
import { t } from "../../i18n";
import { dateDe, jourLong } from "../../lib/prevoir";
import { type CoachLink, dayOf, everyShared, everyTask, measureOf, serverDay, type SharedSession, type Task } from "./coachReads";

/** « du 11 au 17 janvier », « du 28 décembre au 3 janvier ». */
export function between({ du, au }: Days): string {
  const a = dayOf(du), b = dayOf(au), month = b.replace(/^\S+/, "");
  return t("coach.mot.entre", { du: month && a.endsWith(month) ? a.slice(0, -month.length) : a, au: b });
}
/** « 8 sur 10 », « 6,5 sur 10 ». */
export const rated = (n: number) => Format.number(n, 1);

function said(f: Fact<SharedSession>): string {
  switch (f.quoi) {
    case "seances": {
      if (!f.n) return t("coach.mot.aucune");
      const time = f.minutes === null ? "" : f.notees < f.n ? t("coach.mot.dureePartielle", { duree: Format.duration(f.minutes), count: f.notees }) : Format.duration(f.minutes);
      return [t("coach.bilan.seances", { count: f.n }), time].filter(Boolean).join(", ");
    }
    case "prevu": return t("coach.mot.prevu", { dit: t("coach.tableau.faites", { count: f.faites, de: f.sur }) });
    case "effort": return [t(f.n > 1 ? "coach.mot.effortMoyen" : "coach.mot.effort", { note: rated(f.moyenne) }), f.n < f.de ? t("coach.mot.effortNote", { count: f.n }) : ""].filter(Boolean).join(", ");
    case "derniere": return t("coach.mot.derniere", { seance: [Sports.label(f.seance.sport), measureOf(f.seance).split(", ")[0]].filter(Boolean).join(" "), jour: jourLong(Format.dateKey(f.seance.date)) });
    case "jours": return t("coach.mot.jours", { count: f.n });
  }
}
const written = (head: string, facts: Fact<SharedSession>[]) => (facts.length ? [head, ...facts.map((f) => `- ${said(f)}`)].join("\n") : "");

/** The week just sent again. Its sessions may not be readable: then only what is planned is said, and nothing is guessed. */
export async function weekWords(owner: string, link: CoachLink, week: WeekName, tasks: readonly Task[], now = new Date()): Promise<string> {
  const w = CoachAgain.semaines(now)[week], past = week === "passee", start = serverDay(dateDe(w.du).setHours(0, 0, 0, 0)), planned = tasks as readonly unknown[] as readonly PlannedTask[];
  const from = link.since_date && link.since_date > start ? link.since_date : start;
  const read = await everyShared(owner, link.id, from, serverDay(now)).catch(() => null);
  const day = (s: SharedSession) => Format.dateKey(Training.at(s as TrainingLog)), sum = read && CoachBoard.semaineDe(read.rows, past ? 1 : 0, now);
  return written(t(past ? "coach.mot.semaine" : "coach.mot.semaineEnCours", { entre: between(w) }), CoachAgain.faits({
    rows: read?.rows.filter((s) => day(s) >= w.du && day(s) <= w.au) ?? [], seances: sum ? sum.seances : null, minutes: sum?.minutes, sansDuree: sum?.sansDuree,
    ...(past ? CoachBoard.prevuPasse(planned, now) : CoachBoard.prevu(planned, now)),
  }));
}
/** A period of the shared sessions. Everything of it is read first: a fact is about the whole period. */
export async function periodWords(owner: string, link: CoachLink, from: string, to: string): Promise<string> {
  const [sessions, assignments] = [await everyShared(owner, link.id, from, to), await everyTask(owner, link.id)];
  const a = CoachAnalysis.analyse({ sessions, assignments, from, to });
  if (!a.available) return "";
  const whole = a.sessionComplete;
  return written(t("coach.mot.periode", { entre: between({ du: from, au: to }) }), CoachAgain.faits({
    rows: whole ? sessions.rows : [], seances: whole ? a.sessions : null, minutes: a.minutes, sansDuree: a.missingDuration, jours: a.activeDays,
    ...(a.assignmentComplete ? { faites: a.completed, sur: a.due } : {}),
  }));
}
