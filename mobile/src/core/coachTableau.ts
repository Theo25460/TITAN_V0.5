/* What a coach sees first, and which session of the coach an athlete may just have done (F3): the website's own rules, read from an exact copy
   (js/app/coach-tableau.js and, for candidates(), js/app/coach-apres.js). Nothing is decided or asked here. */
import "./index";

/* eslint-disable @typescript-eslint/no-require-imports */
require("./web/coach-tableau.js");
require("./web/coach-apres.js");
/* eslint-enable @typescript-eslint/no-require-imports */

export type BoardAction = "repondre" | "decision" | "nouvelles" | "proposer" | "";
export type PlannedTask = { link_id: string; title: string; sport: string; planned_date: string; status: string };
export type Planned = { sur: number; faites: number; avenir?: boolean };
export type Week = { minutes: number; seances: number; sansDuree: number };
type BoardLink = { id: string; athlete_name?: string | null; paused?: boolean; accepted_at?: string };
type Ranked = { lien: BoardLink; action: BoardAction; jours: number | null; refus?: PlannedTask[] };
type Done = { sport: string; date: string };
type Waiting = { id: string; status: string; sport: string; planned_date: string; moved_date?: string | null; created_at: string };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = globalThis as any;
export const CoachBoard = g.TitanCoachTableau as {
  SILENCE: number;
  /** From Monday morning to Tuesday evening, the coach looks at the week that is over. */
  passee(now?: Date): boolean;
  /** The Monday of the oldest week shown. */
  debut(now?: Date): string;
  semaineDe(rows: readonly object[], back?: number, now?: Date): Week;
  prevu(tasks: readonly PlannedTask[], now?: Date): Planned;
  prevuPasse(tasks: readonly PlannedTask[], now?: Date): Planned;
  refus(tasks: readonly PlannedTask[] | null, now?: Date): PlannedTask[];
  /** derniere: the date the server gives for everybody at once; null: there is none; undefined: no answer, and silence is not guessed. */
  silence(o: { derniere?: string | null }, now?: Date): { su: boolean; jours: number | null };
  action(o: { lien: BoardLink; nonLus?: number; decision?: boolean; prevues?: Planned | null; lu?: boolean; jours?: number | null }, now?: Date): BoardAction;
  ranger<L extends Ranked>(lines: readonly L[]): L[];
};
export const AfterSession = g.TitanCoachApres as { /** The accepted sessions of the coach this one may have been, the closest first. */ candidates<T extends Waiting>(rows: readonly T[], session: Done, now?: Date): T[] };
