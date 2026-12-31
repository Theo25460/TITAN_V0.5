/* Le laboratoire de performances (mission N7) : les mêmes calculs, les mêmes phrases et le même bilan que le site (js/core/laboratoire*.js,
   resume-trace.js, bilan-pdf.js). L'application apporte ses mots et ses formats : src/lib/laboratoirePhrases.ts. */
import type { Repere as RepereDuSport, RepereMatchs } from "./reponses";
import "./index";
import "./program";
import type { TrainingLog } from "./types";

/* eslint-disable @typescript-eslint/no-require-imports */
require("./web/trace.js");
require("./web/pdf.js");
require("./web/resume-trace.js");
require("./web/laboratoire.js");
require("./web/laboratoire-mots.js");
require("./web/bilan-pdf.js");
require("./web/laboratoire-bilan.js");
/* eslint-enable @typescript-eslint/no-require-imports */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = globalThis as any;

export type AnalyseId = "coeur" | "efforts" | "pente" | "nage" | "force" | "muscles" | "cotations" | "equilibre" | "rythme" | "charge" | "cycle" | "jours" | "sommeil";
export type Semaines = 12 | 26 | 52;
/** Ce qui reste d'une trace, une fois lue : des durées, des pentes et le cœur, jamais une position. */
export type Resume = { v: number; secondes: number; metres: number; coeur?: unknown } & Record<string, unknown>;
export type Cycle = { id: string; title: string; start: string; end: string };
export type Composition = { x: string; y: string; filtres: { sport?: string; duree?: string; terrain?: string; cycle?: string; jour?: number }; semaines: Semaines };
export type Gardee = { id: string; nom: string; def: Composition; quand?: number };
export type Disposition = {
  v: 1; sports: Record<string, { ordre: AnalyseId[]; semaines: Semaines; quand?: number }>; compositions: Gardee[];
  bilan: { question: string; sport: string; commentaire: string; le: string; quand?: number } | null; oubliees: string[];
};
export type Options = Record<string, string | number | undefined>;
export type Contexte = {
  logs: TrainingLog[]; now: Date; sport: string | null; semaines: number; options: Options; comparer: boolean; resumes: Record<string, Resume | null>; sante: boolean | "non";
  points: { week: string; sleep: number }[]; prevu: unknown[]; cycles: Cycle[]; cycle: Cycle | null; exercices: Record<string, string>;
};
/** Ce qu'un écran ou un bilan demande : le contexte se construit à partir de là. */
export type Demande = { sport?: string | null; semaines: number; options?: Options; comparer?: boolean; cycle?: string | null; /** l'analyse demandée : une seule lit le Planning */ pour?: string; now?: Date };
/** Une analyse, telle que le module la rend. dessin : lu par le modèle, jamais par un écran. */
export type Resultat = { id: AnalyseId | "composer"; etat: "net" | "lu" | "peu" | "rien" | "refus" | "exemple"; sport: string | null; n: number; du?: string; manque: { cle: string } | null; dessin: unknown | null; seances: string[]; ecartees: { raison: string; n: number }[]; valeurs: Record<string, unknown> };
export type ALire = { id: string; date: string; km: number | null; sport: string };

type Geste = "epingler" | "monter" | "descendre";
export const Laboratoire = g.TitanLaboratoire as {
  SANS_SANTE: readonly string[]; PERIODES: Semaines[]; ANALYSES: Record<AnalyseId, { acces: "libre" | "plus"; trace?: boolean; comparer?: boolean; sante?: boolean }>;
  MAX: { compositions: number; nom: number; commentaire: number };
  pour(sport: string | null): AnalyseId[];
  sports(logs: TrainingLog[]): string[];
  terrains(logs: TrainingLog[]): string[];
  analyser(id: AnalyseId, contexte: Contexte): Resultat;
  composer(def: Composition, contexte: Contexte): Resultat;
  /** Des séances inventées, les mêmes pour tout le monde : de quoi montrer une analyse fermée. */
  exemple(id: AnalyseId | "composer", o: { sport: string | null; now?: number }): Resultat;
  aLire(contexte: Contexte): ALire[];
  repere(sport: string, logs: TrainingLog[]): RepereDuSport | RepereMatchs | { etat: "absent" };
  enBref(logs: TrainingLog[], p: { du: string; au: string; sport: string | null }): { seances: number; minutes: number; jours: number; sansDuree: number };
  disposition: {
    lire(v: unknown): Disposition;
    ordre(d: Disposition, sport: string | null, o: { plus: boolean }): AnalyseId[];
    trois(d: Disposition, sport: string | null, o: { plus: boolean; calculer: (id: AnalyseId) => Resultat }): Resultat[];
    periodeDe(d: Disposition, sport: string | null): Semaines;
    placer(d: Disposition, sport: string | null, id: AnalyseId, geste: Geste, o: { plus: boolean }): Disposition;
    choisirPeriode(d: Disposition, sport: string | null, semaines: number): Disposition;
    /** Lève TROP_DE_VUES, COMPOSITION_INVALIDE ou CROISEMENT_REFUSE. */
    garder(d: Disposition, c: { id: string; nom: string; def: Composition }, o: { quand: number }): Disposition;
    oublier(d: Disposition, id: string): Disposition;
    noterBilan(d: Disposition, b: { question: string; sport: string; commentaire: string; le: string }): Disposition;
    reunir(compte: unknown, ici: Disposition): Disposition;
  };
  calculs: { gradins(min: number, max: number, unite?: string): number[]; echelle(v: number[], o?: { inverse?: boolean; air?: number }): { min: number; max: number; y(v: number): number }; etiquette(points: { x: number; y: number }[], fin: boolean, portee?: number): { y: number; dessous: boolean }; sommet(max: number, entier?: boolean): number };
};
export const estAnalyse = (id: string): id is AnalyseId => Object.prototype.hasOwnProperty.call(Laboratoire.ANALYSES, id);

export const ResumeTrace = g.TitanResumeTrace as {
  resumer(trace: unknown, o: { metres: number | null; vmax: number }): Resume | null;
  juste(r: unknown): boolean;
  /** Sans la fréquence cardiaque, et sans dire qu'elle n'existe pas. */
  sansSante<R extends Resume | null>(r: R): R;
};
/** La trace d'un parcours du compte, dans la forme que le résumé attend. */
export const lireTrace = (track: unknown): unknown => g.TitanTrace.lire(track);
/** La vitesse qu'un sport ne dépasse pas, en m/s : au-delà, le GPS s'est trompé. */
export const vitesseMax = (sport: string): number => g.TitanGpsEngine.paramsOf(sport).maxSpeedMs;

/* ---------- Les phrases et les dessins ---------- */
export type Repere = { index: number; texte: string };
type Lu = { libelles: string[]; reperes: Repere[] };
type Ecrit = { unite: string; format: (v: number) => string; court: (v: number) => string };
export type Nuage = { forme: "nuage"; points: { t: number; v: number }[]; mediane: { t: number; v: number }[]; bande: number | null; de: number; a: number; mieux: "haut" | "bas"; libelles: string[]; reperes: { t: number; texte: string }[]; jalons: { t: number; texte: string }[] } & Ecrit;
export type Charge = { forme: "charge"; barres: { debut: string; valeur: number; encours?: boolean }[]; bande: ({ bas: number; haut: number } | null)[]; dits: string[]; format: (v: number) => string } & Lu;
export type Annee = { forme: "annee"; semaines: { debut: string; jours: ({ ids: string[]; minutes: number } | null)[] }[]; valeurs: string[] } & Lu;
export type Courbes = { forme: "courbes"; xs: number[]; mieux: "haut" | "bas"; series: { nom: string; valeurs: (number | null)[] }[] } & Lu & Ecrit;
export type Groupes = { forme: "groupes"; mieux: "haut" | "bas"; format: (v: number) => string; groupes: { nom: string; valeurs: number[]; mediane: number; q1: number; q3: number }[] };
export type Croise = { forme: "croise"; points: { x: number; y: number }[]; uniteX: string; unite: string; formatX: (v: number) => string; formatY: (v: number) => string; courtX: (v: number) => string; courtY: (v: number) => string; axes: string };
export type PartsLues = { forme: "parts"; lignes: { nom: string; valeur: number; texte: string; dit?: string }[] };
export type BarresLues = { forme: "barres"; valeurs: number[]; dits: string[]; ici: number; format: (v: number) => string } & Lu;
export type LigneLue = { forme: "ligne"; valeurs: number[]; inverse: boolean } & Lu & Ecrit;
export type Modele = Nuage | Charge | Annee | Courbes | Groupes | Croise | PartsLues | BarresLues | LigneLue;

export type Manque = { cle: string; phrase: string; action: "accord" | "lire" | "noter" | "planning" | "" };
export type Dit = {
  question: string; detail: string; chiffre: string; phrase: string; suite: string[]; base: string; manque: Manque | null; detailManque: string;
  ecartees: { nom: string; n: number }[]; titreEcartees: string; prudence: string[]; comparaison: { lignes: [string, string][]; phrase: string } | null;
};
export type Choix = { id: string; nom?: string; libelle: string; titre: string; options: { id: string; libelle: string; note?: string; sport?: string }[]; actif: string; rempli?: boolean };
/** Ce que l'application apporte : ses textes et ses formats. */
export type Hote = {
  T: (cle: string, v?: Record<string, unknown>) => string; existe: (cle: string) => boolean; aucune: string; nombre: (v: number, d?: number) => string; duree: (min: number) => string;
  valeur: (unite: string, v: number) => string; minuscule: (nom: string) => string; jour: (d: Date, forme: Intl.DateTimeFormatOptions) => string;
  accents: (mot: string) => string; muscle: (m: string) => string; sport: (id: string) => string;
};
export type Mots = {
  dire(r: Resultat): Dit; modele(r: Resultat, o?: { now?: number; cycles?: Cycle[] }): Modele | null; rangs(r: Resultat): [string, string][];
  nomAnalyse(id: string): string; points(r: Resultat): string;
  choix(r: Resultat, o: { cycles: Cycle[]; cycle?: string }): Choix[]; choisir(options: Options, id: string, valeur: string): Options;
  nomPropose(def: Composition): string; champs(def: Composition, o: { sports: string[]; terrains: string[]; cycles: Cycle[] }): Choix[]; remplir(def: Composition, id: string, valeur: string): Composition;
};
export const creerMots = (h: Hote): Mots => g.TitanLaboMotsCommuns.creer(h);

export type Periode = { id: string; du: string; au: string; nom: string; titre: string; cycle: string | null };
export type Bilan = {
  periodes(now?: Date): Periode[]; dates(p: Periode): string; questions(sport: string | null): string[]; questionDe(sport: string | null, p: Periode, ids: string[]): string;
  nomDe(id: string): string; motDe(sport: string | null, p: Periode): string; premiere(sport: string | null, liste: Periode[]): Periode;
  faire(d: { sport: string | null; periode: Periode; question: string; mot: string; ids: string[]; now?: Date }): { nom: string; octets: Uint8Array; seances: number };
};
export type Compte = { logs(): TrainingLog[]; disposition(): Disposition; plus(): boolean; cycles(now: Date): Cycle[]; contexte(d: Demande): Contexte };
export const creerBilan = (x: { h: Hote; M: Mots; c: Compte; langue: string; insecables?: (t: string) => string }): Bilan => g.TitanLaboBilanCommun.creer(x);
