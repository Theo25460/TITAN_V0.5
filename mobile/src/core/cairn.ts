/* F15 — « Pierre après pierre » : les règles du site (src/core/web/cairn.js) et son image (cairn-image.js), typées. Une mesure notée pose une pierre,
   la même pour tous les résultats. Le serveur compte ; ce module dit quelle séance porte la mesure, et le mot que les autres liront. */
import "./index";
import "./hameau";
/* eslint-disable @typescript-eslint/no-require-imports */
require("./web/cairn.js");
require("./web/cairn-calques.js");
require("./web/cairn-image.js");
/* eslint-enable @typescript-eslint/no-require-imports */
import type { TrainingLog } from "./types";

export type MotCairn = "notee" | "egalee" | "amelioree";
/** Ce que l'on peut choisir dans un sport ; « seance » : un jour d'entraînement, sans chiffre. */
export type MesureCairn = { mesure: string; exercice?: string; /** L'exercice, comme la personne l'écrit. */ nom?: string; unite: string };
export type ChoixCairn = { sport: string; mesure: string; exercice?: string; depuis: string };
export type FiguresCairn = { log: string; v: number; text?: string | null };
/** Ma mesure. `days` : les jours déjà comptés ; `shows` : qui peut lire mon chiffre. */
export type MienneCairn = { sport: string; measure: string; exercise: string | null; since: string; word: MotCairn | null; days: string[]; shows: string[]; figure: FiguresCairn | null };
export type PersonneCairn = { id: string; name: string | null; me: boolean; resting?: boolean; sport?: string; measure?: string; word?: MotCairn | null; /** Absent sans l'accord de cette personne. */ figure?: { v: number; text?: string | null } };
export type LeCairn = { id: string; alone: boolean; startsOn: string; endsOn: string; over: boolean; stones: number; before: { endsOn: string; stones: number }[]; mine: MienneCairn | null; people: PersonneCairn[] };
export type VueCairn = { crew: { id: string; name: string } | null; cairn: LeCairn | null };
export type BilanCairn = {
  pierres: number; jours: string[]; etat: MotCairn | null; depart: { pret: boolean; n: number; v?: number; texte?: string } | null; derniere: { jour: string; log: string; v: number | null; texte?: string } | null;
  manque: string[]; enAttente: string[]; entier: boolean;
};
export type EnvoiCairn = { cairn: string; logs: string[]; word: MotCairn | null; figure?: FiguresCairn };
export type PlanCairn = { largeur: number; hauteur: number; fond: string; planche: { fichier: string; l: number; h: number } | null; morceaux: { pierre: number; x: number; y: number; l: number; h: number; dx: number; dy: number; /** Le cairn déjà monté, d'un bloc. */ socle: boolean }[] };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = globalThis as any;
export const Cairn = g.TitanCairn as {
  REGLES: { jours: number; seances: number; retardJours: number }; ETATS: readonly MotCairn[]; SEANCE: string;
  mesures(sport: string, logs: TrainingLog[], o?: { now?: Date | number }): MesureCairn[];
  /** Les champs qu’une séance doit porter pour que cette mesure s’y lise. */
  besoins(choix: { sport: string; mesure: string; exercice?: string | null }): string[];
  suivi(vue: VueCairn | null, logs: TrainingLog[], o?: { now?: Date | number; couvre?: (t: number) => boolean }): { choix: ChoixCairn; bilan: BilanCairn; envoi: EnvoiCairn | null } | null;
};
export const CairnImage = g.TitanCairnImage as { lumiere(d?: Date): "jour" | "soir" | "hiver"; plan(pierres: number, lumiere?: string): PlanCairn | null };
/** L'unité d'une mesure, pour l'écrire : « min/100 m », « cotation ». */
export const uniteCairn = (sport: string, mesure: string): string => (g.TitanRepere.regles(sport) as { id: string; unite: string }[]).find((r) => r.id === mesure)?.unite ?? "";
