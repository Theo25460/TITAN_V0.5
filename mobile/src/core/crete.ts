/* La crête du plan (F20) : les semaines d'un objectif daté et leur dessin, les mêmes que sur le site (js/core/crete-plan.js et js/core/chaine.js).
   Chargé par la page d'un objectif seulement. */
import type { Schedule } from "./index";
import type { Goal, TrainingLog } from "./types";

/* eslint-disable @typescript-eslint/no-require-imports */
require("./web/crete-plan.js");
require("./web/chaine.js");
/* eslint-enable @typescript-eslint/no-require-imports */

export type Semaine = { n: number; lundi: string; dimanche: string; etat: "passee" | "encours" | "avenir"; prevu: number; fait: number; reste: number; complete: boolean; legere: boolean; seances: string[] };
export type Crete = { semaines: Semaine[]; /** La semaine en cours, -1 avant le départ et après la fin. */ ici: number; fait: number; reste: number; source: "coach" | "plan"; arrete: boolean; liens: string[] };
/** Une phrase : sa clé dans i18n/messages/crete.ts et ses valeurs. Une valeur peut être une autre phrase. */
export type Phrase = [cle: string, valeurs: Record<string, string | number | Phrase>];
/** Ce que le serveur a rendu des séances des coachs : en mémoire seulement, jamais sur le téléphone. */
export type CoachLu = { rows: unknown[]; liens: Record<string, string>; noms: Record<string, string> };
type SeanceLue = { id: string; jour: string; etat: "faite" | "avenir" | "passee"; session: string | null; legere: boolean; arrete: boolean; lien: string };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = globalThis as any;
export const CretePlan = g.TitanCretePlan as {
  lireCoach(appeler: (fonction: string, action: string, data: Record<string, unknown>) => Promise<unknown>, o: { moi: string; suivi: boolean }): Promise<CoachLu>;
  duCoach(rows: unknown[], logs: TrainingLog[], o: { today: string; liens?: Record<string, string>; journalEntier?: boolean }): SeanceLue[];
  duPlan(schedule: Schedule, logs: TrainingLog[], o: { objectif: Goal; today: string; zone: string | null; pauses?: string[] }): SeanceLue[];
  periode(objectif: Goal): { debut: string; fin: string; lundis: string[] } | null;
  crete(objectif: Goal, o: { coach?: SeanceLue[]; plan?: SeanceLue[]; today: string }): Crete | null;
  dire(c: Crete, noms?: Record<string, string>): { titre: Phrase; detail: Phrase; semaines: Phrase[] };
};
export type Forme = { d: string; /** Une encre, ou « fond » : ce qui cache la montagne de derrière. */ plein?: string; trait?: "ici" | "prevu"; epais?: number; pale?: boolean };
export type Dessin = { largeur: number; hauteur: number; sol: number; formes: Forme[]; cimes: { n: number; x: number; h: number; plein: boolean }[] };
export const Chaine = g.TitanChaine as { ENCRES: string[]; dessin(semaines: Semaine[], largeur: number): Dessin };
