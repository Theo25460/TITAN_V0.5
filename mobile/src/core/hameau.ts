/* F24 — the hamlet that comes alive: the website's rules (js/core/hameau.js) and the place of each picture (js/core/hameau-calques.js), typed. */
import "./index";
import type { AtlasEtatJeu } from "./atlas";
import type { Family } from "./index";
import type { TrainingLog } from "./types";

/* eslint-disable @typescript-eslint/no-require-imports */
require("./web/hameau.js");
require("./web/hameau-calques.js");
/* eslint-enable @typescript-eslint/no-require-imports */

export type HameauStade = "ruine" | "toit" | "puits" | "atelier" | "jardin" | "ponton" | "four" | "maison" | "tour" | "fete";
export type HameauPlace = "source" | "seuil" | "chemin" | "rive";
export type HameauDecor = "banc" | "cairn" | "fleurs" | "lanterne" | "charrette" | "ruche";
export type HameauVillage = { nom: string; decors: Partial<Record<HameauPlace, HameauDecor>> };
export type HameauMemoire = { stade: number; habitants: string[]; vu: number; vus: string[] };
export type HameauEtat = { stade: number; id: HameauStade; /** null while the journal is not complete: no number is announced. */ points: number | null; suivant: HameauStade | null; reste: number | null; habitants: string[]; offerts: HameauDecor[]; village: HameauVillage };
export type HameauOptions = { visiteur?: boolean; now?: Date; entier?: boolean; memoire?: HameauMemoire | null; village?: HameauVillage; atlas?: AtlasEtatJeu | null; parles?: string[] };
export type HameauMouvement = { genre: "stade"; de: number; a: number; id: HameauStade } | { genre: "habitant"; id: string } | { genre: "geste"; id: string };
export type HameauParole = "arrivee" | "sienne" | "seance" | "retour" | "calme";
export type HameauLumiere = { saison: "hiver" | "printemps" | "ete" | "automne"; moment: "matin" | "jour" | "soir" | "nuit" };
export type HameauCouches = { ambiance: string; voile: "" | "matin" | "soir" | "nuit"; images: { etat: number; fichier: string; place: [number, number, number, number] }[] };

export const Hameau = (globalThis as unknown as { TitanHameau: unknown }).TitanHameau as {
  STADES: { id: HameauStade; points: number }[];
  HABITANTS: { id: string; stade: number; tard: number; famille?: Family; fait?: string }[];
  GESTES: { id: string; stade: number; x: number; y: number }[];
  PLACES: { id: HameauPlace; x: number; y: number }[];
  DECORS: { id: HameauDecor; stade: number }[];
  NOM_MAX: number;
  etat(logs: TrainingLog[], o?: HameauOptions): HameauEtat;
  /** How much of the way from this state to the next is done, 0 to 1. */ part(e: HameauEtat): number | null;
  retenir(memoire: HameauMemoire | null | undefined, e: HameauEtat, o?: { vu?: boolean }): HameauMemoire;
  mouvement(log: TrainingLog, logs: TrainingLog[], o?: HameauOptions): HameauMouvement | null;
  parole(id: string, logs: TrainingLog[], o?: HameauOptions): HameauParole;
  lumiere(date?: Date): HameauLumiere;
  couches(stade: number, l: HameauLumiere): HameauCouches | null;
  /** What to keep after the big scene of a session, which showed one thing only: the other news keep their own announcement. */
  apresScene(memoire: unknown, etat: HameauEtat, m: HameauMouvement): HameauMemoire;
  /** Who stands outside, the farthest first; someone hidden by a roof is only in the list. */
  presents(habitants: string[], l: HameauLumiere, stade?: number): { id: string; fichier: string; cadre: [number, number, number, number] }[];
  /** What the person placed; `fichier` is null until the object exists in this light. */
  poses(village: HameauVillage, l: HameauLumiere): { place: string; decor: string; fichier: string | null; cadre: [number, number, number, number] | null }[];
  poser(village: HameauVillage, place: HameauPlace, decor: HameauDecor | "", stade: number): HameauVillage | null;
  accorder(garde: { village?: HameauVillage; attend?: boolean } | null, atlas: { etat?: AtlasEtatJeu; sait: boolean } | null): { village: HameauVillage; envoyer: boolean };
  nomPropre(nom: string): string;
};
