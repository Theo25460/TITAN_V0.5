/* N9: who waits for the coach, for one reason, and where it comes from: the website's own rules, read from an exact copy
   (js/core/coach-traiter.js) of what one server read says of every athlete (titan_coach_board_v1). No words, no advice, no server here; how hard a
   session felt never enters it. */
import "./coachTableau";
import type { Week } from "./coachTableau";

/* eslint-disable-next-line @typescript-eslint/no-require-imports */
require("./web/coach-traiter.js");

export type ReasonName = "message" | "decision" | "refus" | "manquees" | "silence" | "charge" | "fin" | "nouveau";
/** cle: what is remembered when the coach has seen it; empty, the reason leaves only when its fact does. */
export type Reason = {
  quoi: ReasonName; geste: "repondre" | "decision" | "proposer" | "nouvelles" | "ecrire"; cle: string; n?: number; at?: string | null; id?: string; seance?: string;
  jour?: string; jours?: string[]; derniere?: string | null; minutes?: number; habitude?: number; depuis?: string;
};
export type BoardRow = { days: unknown[]; last: object | null; planned?: object[]; until?: string | null; unread?: { n: number; at?: string | null } | null; seen?: string[] | null };
type BoardLink = { id: string; athlete_name?: string | null; paused?: boolean; accepted_at?: string };
export type Known<L> = { lien: L; /** false: the server said nothing of this one, and nothing is guessed. */ lu: boolean; semaine: Week | null; habitude: number | null; silence: number | null; nonLus: number; raisons: Reason[] };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const CoachToDo = (globalThis as any).TitanCoachTraiter as {
  /** The midnights of this phone: the server puts each session between two of them. */
  bornes(now?: Date): string[];
  lire<L extends BoardLink>(o: { lien: L; ligne?: BoardRow; now?: Date; decision?: { id: string; title: string } | null }): Known<L>;
  /** One person, one reason, the most pressing first. */
  traiter<L>(all: readonly Known<L>[]): (Known<L> & { raison: Reason })[];
  ranger<L>(all: readonly Known<L>[]): Known<L>[];
};
