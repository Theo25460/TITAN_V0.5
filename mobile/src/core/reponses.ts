/* Les faits derrière Progrès : courbes choisies selon le sport et la période, records et leur gain, phrase d'une séance, autres
   mesures (js/core/reponses.js sur le site). Le module ne rend que des nombres et des dates : les phrases sont écrites par
   src/i18n/messages, en trois langues. */
import type { Family, RecordEntry, RepereCondition, SportForm } from "./index";
import "./program";
import type { TrainingLog } from "./types";

// eslint-disable-next-line @typescript-eslint/no-require-imports
require("./web/reponses.js");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = globalThis as any;

export type Periode = "4s" | "3m" | "6m" | "1a" | "tout";
export type Pas = "semaine" | "mois" | "annee";
export type Tranche = { debut: Date; fin: Date; enCours: boolean };
export type Tendance = { sens: "plus" | "moins" | "pareil" | "mieux"; recent: number; avant: number; recentTexte?: string | null; avantTexte?: string | null } | null;
export type Barres = { id: "volume" | "temps" | MesureId; forme: "barres"; mesure: string; valeurs: number[]; moyenne: number | null; tendance: Tendance };
export type Ligne = {
  id: "allure" | "charge" | "cotation" | "ressenti"; forme: "ligne"; mesure: string; inverse: boolean; par: "seance" | Pas;
  valeurs: number[]; dates: Date[]; textes: (string | null)[]; tendance: Tendance;
  /** allure : la plus courte et la plus longue des sorties comparées. */ de?: number; a?: number;
  /** charge : l'exercice le plus fait. */ nom?: string; variante?: string | null; echelle?: string;
};
export type Crete = { id: "regularite"; forme: "crete"; mesure: "min"; pas: Pas; valeurs: number[]; actives: number; sur: number };
export type Parts = { id: "temps"; forme: "parts"; mesure: "min"; total: number; parts: { sport: string; nom: string; famille: Family; minutes: number; seances: number; part: number }[] };
export type LigneProgramme = { sport: string; nom: string; famille: Family; forces: number[]; actives: number; sur: number; minutes: number; seances: number };
export type Programme = { id: "programme"; forme: "programme"; semaines: number; lignes: LigneProgramme[]; autres: number; autre: LigneProgramme | null; debuts: string[]; /** la période est plus longue que ces semaines-là */ dernieres: boolean };
/** « Est-ce que je progresse ? » dans ce sport (js/core/repere.js, F6) : des nombres et des noms de champs, jamais une phrase. */
export type Resultat = "gagne" | "nul" | "perdu";
export type Repere = {
  etat: "progresse" | "stable" | "baisse" | "manque" | "sans" | "absent"; /** sans : pourquoi rien ne se compare */ raison?: string;
  mesure: string; sens: 1 | -1; unite: string; recent: number; avant: number; recentTexte?: string; avantTexte?: string; k: number; n: number;
  conditions: RepereCondition[]; prudence: string[]; manque: { quoi: "champs" | "seances"; n: number; champs: string[] } | null; /** l'exercice */ nom?: string;
};
export type RepereMatchs = Omit<Repere, "avant"> & { mesure: "matchs"; derniers: Resultat[]; compte: Record<Resultat, number>; avant: Record<Resultat, number> | null };
export type RepereDit =
  | (Omit<Ligne, "id" | "par"> & { id: "repere"; par: "seance"; repere: Repere })
  | { id: "repere"; forme: "bilan"; repere: RepereMatchs; resultats: Resultat[]; dates: Date[] }
  | { id: "repere"; forme: "mot"; repere: Repere | RepereMatchs };
export type Reponse = Barres | Ligne | Crete | Parts | Programme | RepereDit;
export type Totaux = {
  seances: number; minutes: number; jours: number; sports: number; km: number; metres: number; denivele: number;
  plusLongue: number; plusLongTemps: number; series: number; volume: number; chargeMax: number;
};
export type Faits = {
  sport: string | null; forme: SportForm | null; famille: Family | null; periode: Periode; pas: Pas; tranches: Tranche[];
  seances: number; /** séances du sport encore à noter avant la première courbe */ manque: number; /** Tant qu'il en manque : celles déjà faites, une par une. */ premieres?: { date: Date; minutes: number }[]; periodeVide: boolean; totaux: Totaux; /** minutes estimées, faute de durée notée : comprises dans les sommes */ estimees: number; reponses: Reponse[];
};
/** Les dernières semaines entières et autant d'avant : les longueurs et la règle de « Comparer » sur le site. */
export type Comparaison = { semaines: number; debut: Date; recent: Totaux; avant: Totaux };
export type Marche = { valeur: number | string; points: number; date: Date; log: TrainingLog };
export type RecordLu = {
  id: string; kind: RecordEntry["kind"]; sport: string; nom: string; /** temps sur une distance */ km: number | null; unite: string;
  /** null : la distance n'a pas encore été courue */ valeur: number | string | null; contexte: string; log: TrainingLog | null; date: Date | null;
  avant: Marche | null; gain: number | null; suite: Marche[];
  /** F6 : 1 ou -1 (moins est mieux), la mesure du sport et ses conditions, une distance refaite trois fois. */ sens?: 1 | -1; mesure?: string; conditions?: RepereCondition[]; perso?: boolean;
};
export type PhraseSeance =
  | { id: "meilleure"; mesure: string; sur: number; toutes: boolean; depuis: Date }
  | { id: "mieux"; sens: "mieux"; mesure: string; ecart: number; unite: string; sur: number }
  | { id: "pareil"; sens: "pareil"; mesure: string; sur: number }
  | { id: "charge" | "repetitions"; nom: string; ecart: number; unite: "kg" | "reps"; depuis: Date }
  | { id: "cotation"; valeur: string; avant: string }
  | null;
export type MesureId = "seances" | "temps" | "distance" | "denivele" | "charge" | "series";
type Options = { sport?: string | null; periode?: Periode; now?: Date };

export const Reponses = g.TitanReponses as {
  PERIODES: Periode[];
  SEUIL: number;
  construire(logs: TrainingLog[], options?: Options): Faits;
  /** null : une période sans comparaison, ou un carnet commencé après la période d'avant. */
  comparaison(logs: TrainingLog[], options?: Options): Comparaison | null;
  sports(logs: TrainingLog[], now?: Date): { sport: string; seances: number; nom: string; famille: Family; forme: SportForm }[];
  records(logs: TrainingLog[], options: { sport: string; now?: Date }): { liste: RecordLu[]; dernier: RecordLu | null; /** Sans les distances qui ne parlent qu'à la personne. */ connues: RecordLu[] };
  /** Les records qui se fêtent : une marque battue, un premier temps, une première charge, une première cotation. */
  marques(logs: TrainingLog[], options: { sport: string; now?: Date }): RecordLu[];
  seance(log: TrainingLog, logs: TrainingLog[]): PhraseSeance;
  mesure(logs: TrainingLog[], id: MesureId, options?: Options): (Barres & { pas: Pas; tranches: Tranche[]; /** du temps seulement */ estimees: number }) | null;
  mesures(logs: TrainingLog[], options?: Options): MesureId[];
};
