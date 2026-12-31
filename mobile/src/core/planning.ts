/* Ce que l'Accueil et le Planning montrent, et ce qu'ils écrivent : une proposition pour aujourd'hui, la semaine en un chiffre, un objectif
   et ce qu'il lui manque (js/core/accueil.js), une séance prévue un jour précis (js/core/prevision.js), un programme en trois questions
   (js/core/programme.js). Les mêmes règles que le site. Ces modules ne rendent que des nombres et des dates : les phrases sont écrites par
   src/i18n/messages, en trois langues. */
import type { BlockGoalState, BlockInput, Schedule, WeekPlanView } from "./index";
import "./program";
import type { Goal, TrainingLog } from "./types";

/* eslint-disable @typescript-eslint/no-require-imports */
require("./web/prevision.js");
require("./web/programme.js");
require("./web/accueil.js");
require("./web/prochaine.js");
/* eslint-enable @typescript-eslint/no-require-imports */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = globalThis as any;

export type Mesure = { minutes: number | null; km: number | null; note: string };
export type Prevue = Mesure & { id: string; jour: string; sport: string; titre: string; etat: "avenir" | "aujourdhui" | "manquee" | "pause"; /** séances déjà faites qui sont peut-être celle-ci */ candidats: string[] };
export type JourLu = { jour: string; index: number; aujourdhui: boolean; passe: boolean; faites: { log: TrainingLog; /** la séance prévue qu'elle remplit */ prevue: string }[]; prevues: Prevue[] };
export type SemaineLue = { lundi: string; zone: string | null; jours: JourLu[]; faites: number; prevues: number; restantes: number; enPlus: number };
export type MoisLu = { mois: string; semaines: (JourLu & { dehors: boolean })[][]; faites: number; prevues: number };
type Quand = { today: string; at?: string };
export type Demande = { jour: string; sport: string; chaque?: boolean; remplace?: string; remplacer?: boolean } & Partial<Mesure>;
type Lecture = { today: string; zone: string | null };

export const Prevision = g.TitanPrevision as {
  ecrireMesure(m: Partial<Mesure>): { minutes: number | null; note: string };
  lireMesure(p: { minutes?: number | null; note?: string } | null | undefined): Mesure;
  /** Codes d'erreur : PREVISION_JOUR, PREVISION_PASSE, PREVISION_SPORT, PREVISION_PLEINE, PREVISION_SEANCE, PREVISION_OCCUPEE (« chaque semaine » un jour qui a déjà la sienne, sans `remplacer`). */
  prevoir(s: Schedule, p: Demande, o: Quand): { schedule: Schedule; id: string; des: string | null };
  /** La séance habituelle qui tient déjà ce jour, autre que celle qu'on change. */
  occupante(s: Schedule, p: Demande): { sport: string; minutes?: number | null; note?: string } | null;
  retirer(s: Schedule, id: string, o: Quand & { chaque?: boolean }): { schedule: Schedule; des: string | null };
  /** « Annuler » : la séance prévue retrouve la décision qu'elle avait dans `avant`. */
  retablir(s: Schedule, id: string, avant: Schedule, o: Quand): { schedule: Schedule };
  reporter(s: Schedule, id: string, jour: string, o: Quand): { schedule: Schedule; id: string };
  chaqueSemaine(s: Schedule, id: string): boolean;
  /** Ce jour est dans une semaine de programme : ses jours sont écrits, « chaque semaine » n'y change rien. */
  enProgramme(s: Schedule, jour: string): boolean;
  /** Un programme tient une des semaines à partir de ce jour. */
  programmeApres(s: Schedule, jour: string): boolean;
  semaine(vue: WeekPlanView, logs: TrainingLog[], o: Lecture): SemaineLue;
  mois(s: Schedule, logs: TrainingLog[], o: Lecture & { mois: string; pauses?: string[] }): MoisLu;
};

export type Rythme = "endurance" | "routine" | "reprise";
export type But = { metric: NonNullable<BlockGoalState["metric"]>; target: number };
export type Reponses3 = { sport: string; date: string; fois: number; rythme?: Rythme | ""; longue?: number; titre?: string; but?: But | null };
export type Proposition = { input: BlockInput; fois: number; jours: number[]; rythme: Rythme; longue: number | null; /** nom du programme après lequel celui-ci commence */ apres: string; fin: string; minutes: number[] };
type Contexte = { schedule: Schedule; logs: TrainingLog[]; today: string };
export const Programmes = g.TitanProgrammes as {
  rythmes(sport: string): Rythme[];
  foisPossibles(s: Schedule, sport: string): number;
  /** Codes d'erreur : PROGRAMME_SPORT, PROGRAMME_DATE, PROGRAMME_DATE_PROCHE, PROGRAMME_OCCUPE. */
  proposer(r: Reponses3, o: Contexte): Proposition;
  modeles(o: Partial<Contexte> & { favoris?: string[]; today: string }): { rythme: Rythme; sport: string; semaines: number; fois: number; date: string }[];
};

export type Attente = { sport: string; status: string } | null;
export type Aujourdhui =
  | null | { etat: "premiere" } | { etat: "reprendre"; quoi: "sortie" | "direct" | "brouillon"; statut: string; sport: string }
  | { etat: "prevue"; prevue: Prevue; absent?: boolean } | { etat: "coach"; seance: { titre: string; sport: string; coach: string }; absent?: boolean } | { etat: "refaire"; log: TrainingLog } | { etat: "retour"; sport: string; minutes: number };
export type Tete = { etat: "vide" | "attente" | "cible" | "pause" | "jours"; jours: number; cible: number | null; minutes: number };
export type EtatObjectif = { etat: "atteint" | "fini" | "avenir" | "encours"; mesure: Goal["metric"]; valeur: number; cible: number; part: number; reste: number; jours: number; /** séances comme d'habitude ; null quand on ne sait pas */ seances: number | null; /** Faux : ce qu'il reste ne se dit plus, seulement ce qui est fait. */ tenable: boolean };
export type Cumul = { jours: string[]; valeurs: (number | null)[]; attendu: number[]; aujourdhui: number; rythme: "avance" | "dedans" | "apres" };
type Partage = { created_at: string; mine: boolean; cheered: boolean };
/** What the device keeps of the line shown: which one, for how many active days in a row, the count of active days, and the last day of each. */
export type JeuMemoire<T extends string = string> = { id?: T; n?: number; actifs?: number; vues?: Partial<Record<T, string>> };
export const Accueil = g.TitanAccueil as {
  aujourdhui(o: { logs: TrainingLog[]; semaine: SemaineLue | null; sortie?: Attente; direct?: { sport: string; statut: string } | null; brouillon?: { sport: string } | null; /** les séances d'un coach acceptées pour aujourd'hui, sans ligne au planning */ coach?: { titre: string; sport: string; coach: string }[]; now?: Date }): Aujourdhui;
  /** `cible` null : les jours visés ne sont pas choisis ; `choisie` : ils le sont, même sur un compte tout neuf. */
  tete(logs: TrainingLog[], o: { cible: number | null; choisie?: boolean; pauses: string[]; now?: Date }): Tete;
  comparaison(logs: TrainingLog[], o?: { now?: Date }): { minutes: number; sur: "an" | "mois" } | null;
  sommets(logs: TrainingLog[], o?: { now?: Date; semaines?: number }): { lundi: string; minutes: number }[];
  objectif(goal: Goal, logs: TrainingLog[], o?: { now?: Date }): EtatObjectif;
  cumul(goal: Goal, logs: TrainingLog[], o?: { now?: Date }): Cumul;
  avecPrevues(goal: Goal, e: EtatObjectif, prevues: Prevue[], logs?: TrainingLog[]): { seances: number; valeur: number } | null;
  /** Which of the character, the finds and the hamlet Accueil shows: one line. `part`: how much of the way to its next step is done, 0 to 1. */
  jeu<T extends string>(candidats: { id: T; neuf?: boolean; part?: number | null }[], memoire: JeuMemoire<T> | null, o: { jour: string; actifs: number }): { id: T | null; memoire: JeuMemoire<T> };
  prochainObjectif(goals: Goal[], logs: TrainingLog[], o?: { now?: Date }): { objectif: Goal; etat: EtatObjectif } | null;
  ami<M extends Partage>(partages: M[] | null | undefined, o?: { now?: Date }): M | null;
};

/** La première semaine (js/core/prochaine.js) : quelle question se pose après une séance, et ce qui est déjà prévu. */
export const Prochaine = g.TitanProchaine as {
  question(o: { logs: TrainingLog[]; cible: number | null; prevue: boolean; refus?: { jour?: number; but?: number }; vient?: boolean; now?: Date }): "jour" | "but" | null;
  avenir(s: Schedule, logs: TrainingLog[], o: Lecture & { pauses?: string[]; /** à partir de demain */ apres?: boolean }): Prevue[];
  cible(brut: unknown): number | null;
};
