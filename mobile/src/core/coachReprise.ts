/* F9: the coach sends a week again and writes from facts. The website's own rules, read from an exact copy (js/core/coach-reprise.js and
   js/core/coach-analysis.js): what may leave, what has already left, which three facts are said. No words, no advice, no server here. */
import "./coachTableau";
import type { PlannedTask } from "./coachTableau";

/* eslint-disable @typescript-eslint/no-require-imports */
require("./web/coach-analysis.js");
require("./web/coach-reprise.js");
/* eslint-enable @typescript-eslint/no-require-imports */

export type WeekName = "passee" | "cette";
export type Days = { du: string; au: string };
/** A session of that week, seven days later. deja: the athlete has it; choisie: it leaves; venue: the day it comes from. */
export type Again = { id: string; title: string; sport: string; planned_date: string; instructions: string; venue: string; refusee: boolean; deja: boolean; choisie: boolean };
export type Suggested = Pick<Again, "title" | "sport" | "planned_date" | "instructions">;
type Shared = { date: string; sport: string };
type Proposed = Omit<PlannedTask, "link_id"> & { id: string; instructions?: string | null };
type Message = { id: string; body: string; at: string; mine: boolean };
/** What was tried without an answer: the words, when, and my messages known at that moment. */
export type Attempt = { dit: string; le: number; sus: string[] };
export type Fact<S = Shared> =
  | { quoi: "seances"; n: number; minutes: number | null; notees: number } | { quoi: "prevu"; faites: number; sur: number }
  | { quoi: "effort"; moyenne: number; n: number; de: number } | { quoi: "derniere"; seance: S } | { quoi: "jours"; n: number };
type Read = { rows: readonly object[]; total: number };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = globalThis as any;
export const CoachAgain = g.TitanCoachReprise as {
  semaines(now?: Date): Record<WeekName, Days>;
  /** The week shown first; empty when neither has a session. */
  choisir(rows: readonly Proposed[], now?: Date): WeekName | "";
  passe(s: Again, now?: Date): boolean;
  reprendre(rows: readonly Proposed[], week: WeekName, now?: Date): Again[];
  pointer(list: readonly Again[], rows: readonly Proposed[]): Again[];
  restantes(list: readonly Again[]): Again[];
  changer(list: readonly Again[], id: string, what: Partial<Again>): Again[];
  /** Reads what the server has, then sends only what is missing, one after the other. It never throws: erreur says what stopped it. */
  envoyer(list: readonly Again[], o: { relire: () => Promise<readonly Proposed[]>; assigner: (s: Suggested) => Promise<unknown> }): Promise<{ liste: Again[]; parties: number; erreur: unknown }>;
  dejaParti(attempt: Attempt, rows: readonly Message[]): boolean;
  toutes<R>(page: (from: number) => Promise<{ total?: number; rows?: R[] } | null>, pages?: number): Promise<R[]>;
  /** From 1 to 10; null: not rated, or not shared. */
  effort(s: object | null | undefined): number | null;
  /** Three at most. A number that is not known (null) is not said. */
  faits<S extends Shared>(o: { rows?: readonly S[]; seances?: number | null; minutes?: number | null; sansDuree?: number; faites?: number | null; sur?: number | null; jours?: number | null }): Fact<S>[];
};
type Summary = { available: false } | { available: true; sessions: number; minutes: number | null; missingDuration: number; activeDays: number; sessionComplete: boolean; assignmentComplete: boolean; due: number; completed: number };
export const CoachAnalysis = g.TitanCoachAnalysis as { analyse(o: { sessions: Read; assignments: Read; from: string; to: string }): Summary };
