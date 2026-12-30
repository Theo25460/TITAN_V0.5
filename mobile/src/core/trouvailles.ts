/* F25 — the notebook of finds (js/core/trouvailles.js) and the companion (js/core/compagnon.js): the website's rules, typed. */
import "./index";
import type { Family } from "./index";
import type { TrainingLog } from "./types";

/* eslint-disable @typescript-eslint/no-require-imports */
require("./web/trouvailles.js");
require("./web/compagnon.js");
/* eslint-enable @typescript-eslint/no-require-imports */

export type Milieu = "chemin" | "clairiere" | "rive" | "pre" | "cretes" | "forge" | "place" | "ruines";
export type ConditionGenre = "familles" | "familles-mois" | "mois" | "repos" | "saisons" | "sports" | "sports-mois";
export type TrouvailleCondition = { genre: ConditionGenre; sur: number };
export type TrouvaillePage = {
  id: Milieu; /** Only with a complete journal. */ journees?: number; eues: number; sur: number; complete: boolean;
  trouvailles: { id: string; eue: boolean; condition: TrouvailleCondition | null; fait?: number }[];
};
export type CarnetMemoire = { eues: string[]; vues: string[] };
export type CarnetAnnonce = { dans: number; page: Milieu; id: string };
/** jours is null and annonces is empty while the journal is not complete: no number is announced. */
export type CarnetEtat = { entier: boolean; jours: number | null; total: number; sur: number; pages: TrouvaillePage[]; annonces: Partial<Record<Milieu, CarnetAnnonce | null>> };
export type CarnetOptions = { visiteur?: boolean; now?: Date; entier?: boolean; memoire?: CarnetMemoire | null };
export type CarnetScene = { trouvailles: string[]; page: Milieu | null; etat: CarnetEtat };

export const Trouvailles = (globalThis as unknown as { TitanTrouvailles: unknown }).TitanTrouvailles as {
  PAGES: { id: Milieu; trouvailles: { id: string; condition: TrouvailleCondition | null }[] }[];
  milieuDe(sport: string): Milieu;
  trouvaille(id: string): { id: string; page: Milieu; condition: TrouvailleCondition | null } | null;
  etat(logs: TrainingLog[], o?: CarnetOptions): CarnetEtat;
  /** How to move this page forward, with its own sports (ici) or through a full page (ailleurs); null once it is complete. */
  versLaPage(e: CarnetEtat, id: Milieu): { ici: { dans: number; id: string } | null; ailleurs: { milieu: Milieu; dans: number; id: string } | null } | null;
  /** Every way to one find: `ici` is a number of active days with the sports of its page; null once it is found. */
  chemins(e: CarnetEtat, id: string): { page: Milieu; ici: number; ailleurs: { milieu: Milieu; dans: number } | null; condition: { genre: ConditionGenre; sur: number; fait?: number } | null } | null;
  /** What to look for now: the next find of each practised place, then a little variety (`dans` and `milieu` are null there). */
  /** How much of the page of the next find is filled, 0 to 1. */ part(e: CarnetEtat): number | null;
  aChercher(e: CarnetEtat): { id: string; dans: number | null; milieu: Milieu | null }[];
  /** Three sports of a place, the person's own first. */
  exemples(milieu: Milieu, logs: TrainingLog[]): string[];
  /** The landscapes one may put behind the companion: dawn, then the one of each complete page. */
  decors(e: CarnetEtat): ("aube" | Milieu)[];
  decor(e: CarnetEtat, choix: unknown): "aube" | Milieu;
  scene(log: TrainingLog, logs: TrainingLog[], o?: CarnetOptions): CarnetScene | null;
  retenir(memoire: CarnetMemoire | null | undefined, e: CarnetEtat, o?: { vue?: boolean }): CarnetMemoire;
};

export type CompagnonAge = "renardeau" | "jeune" | "adulte" | "hiver";
export type CompagnonGeste = "assis" | "couche" | "trotte" | "etire" | "guette" | "bondit" | "porte";
export type CompagnonAutre = "hermine" | "loutre" | "chouette";
export type CompagnonMemoire = { age: number; gestes: string[]; venus: string[]; vuAge: number; vusGestes: string[]; vusVenus: string[] };
export type CompagnonEtat = {
  jours: number | null; rang: number; /** null before the first active day. */ age: CompagnonAge | null; qui: "renard" | CompagnonAutre; geste: CompagnonGeste;
  /** What the fox knows. */ gestes: CompagnonGeste[]; /** What the animal that goes along can show; `geste` is one of them. */ poses: CompagnonGeste[]; venus: CompagnonAutre[]; suivant: { id: CompagnonAge; jours: number; reste: number } | null; prochain: { id: CompagnonAutre; jours: number; reste: number } | null;
};
export type CompagnonOptions = { visiteur?: boolean; now?: Date; entier?: boolean; memoire?: CompagnonMemoire | null; choix?: string };

export const Compagnon = (globalThis as unknown as { TitanCompagnon: unknown }).TitanCompagnon as {
  AGES: { id: CompagnonAge; jours: number }[];
  GESTES: { id: CompagnonGeste; tard: number; famille?: Family }[];
  AUTRES: { id: CompagnonAutre; jours: number; /** the poses that suit it, seated first */ gestes: CompagnonGeste[] }[];
  etat(logs: TrainingLog[], o?: CompagnonOptions): CompagnonEtat;
  /** The name of the picture of this companion, in this gesture. */
  image(e: { qui: CompagnonEtat["qui"]; age: CompagnonAge | null; geste?: CompagnonGeste }, geste?: CompagnonGeste): string;
  nouveau(log: TrainingLog, logs: TrainingLog[], o?: CompagnonOptions): { age: CompagnonAge | null; gestes: CompagnonGeste[]; venus: CompagnonAutre[]; etat: CompagnonEtat } | null;
  /** The fox of the village: grown up, alone, and it knows every trick. */ auVillage(geste?: CompagnonGeste): CompagnonEtat;
  retenir(memoire: CompagnonMemoire | null | undefined, e: CompagnonEtat, o?: { vu?: boolean }): CompagnonMemoire;
};
