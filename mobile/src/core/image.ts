/* L'image d'une séance et la lecture d'un partage du Fil : les règles du site (core/web/image-seance.js, core/web/partage.js), typées. Le module
   rend des chemins et des noms de couleur ; components/ImageSeance.tsx les peint avec la charte. */
import "./index";
import type { TrainingLog } from "./types";

/* eslint-disable @typescript-eslint/no-require-imports */
require("./web/image-seance.js");
require("./web/partage.js");
/* eslint-enable @typescript-eslint/no-require-imports */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = globalThis as any;

export type Forme = { d: string; plein?: string; trait?: string; large?: number; opacite?: number; tirets?: number[] };
export type LigneSerie = { nom: string; kg: number; reps: number; secondes: number; part: number; blocs: number[] };
export type Dessin = { L: number; H: number; genre: "bassin" | "distance" | "piste" | "sommet" | "colonnes" | "profil" | "voies" | "cadran" | "series" | "trace" | "depart"; fond: string; formes: Forme[]; /** Une distance : ses kilomètres écrits, en parts de la boîte. */ reperes?: { x: number; y: number; km: number }[]; compte: number; unite: number; reste?: number; lignes?: LigneSerie[] };
type Boite = { L: number; H: number };
export const Images = g.TitanImage as {
  /** Rend null sans mesure utile. */
  dessin(log: Partial<TrainingLog> & { sport: string; trace?: { v: number; w: number; h: number; lines: number[][] } }, o: Boite & { km?: { v: number }[]; minutes?: number; max?: number }): Dessin | null;
  depart(o: Boite & { amis?: boolean }): Dessin;
};
export type MesurePartage = { cle: "distance" | "denivele" | "duree" | "allure" | "vitesse" | "volume" | "exercices" | "series" | "repetitions"; valeur: string; unite: string };
export const Partages = g.TitanPartage as {
  lire(m: { kind?: string; title?: string | null; detail?: string | null; sport?: string | null }): { titre: string; mesures: MesurePartage[]; reste: string; log: (Partial<TrainingLog> & { sport: string }) | null };
};
