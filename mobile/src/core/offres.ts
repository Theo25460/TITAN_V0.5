/* Les offres (N10) : la même matrice, le même exemple et le même essai que le site (js/core/offres.js). Aucun prix ici. */
import "./index";
import type { TrainingLog } from "./types";

// eslint-disable-next-line @typescript-eslint/no-require-imports
require("./web/offres.js");

export type OffreId = "gratuit" | "titan_plus" | "coach" | "coach_pro";
export type Cote = { du: string; au: string; seances: number; minutes: number; estimees: number; semaines: number[]; pleines: number };
export type Exemple = { semaines: 4 | 12 | 26; sport: string | null; recent: Cote; avant: Cote };
export type Changement = { de: OffreId; vers: OffreId; avant: number; apres: number; sens: "monte" | "descend"; suivis: number | null; enPause: number | null };
export type Essai = { id: string; a: number | null };
type Ligne = { id: string; groupe: "ajoute" | "identique"; acces: Record<OffreId, boolean | number>; drapeau?: string };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Offres = (globalThis as any).TitanOffres as {
  SEMAINES: readonly number[];
  lignes(groupe?: Ligne["groupe"] | null, ouvert?: (drapeau: string) => boolean): Ligne[];
  nombre(id: "semaines" | "routines" | "vues" | "sportifs" | "pieces", offre: OffreId): number;
  donne(id: string, offre: OffreId, ouvert?: (drapeau: string) => boolean): boolean;
  changement(de: OffreId, vers: OffreId, suivis?: number | null): Changement | null;
  exemple(logs: TrainingLog[], now?: Date, options?: { couvre?: (depuis: Date) => boolean }): Exemple | null;
  /** Pour le plus court exemple : « actives » semaines avec une séance, au moins, sur chaque période de « semaines ». */
  minimum: Readonly<{ semaines: number; actives: number }>;
  essai: {
    DUREE: number; lire(v: unknown): Essai | null; ouvre(v: unknown, id: string, now?: number): boolean; possible(v: unknown): boolean;
    commencer(v: unknown, id: string): Essai; constater(v: unknown, id: string, now?: number): Essai | null; fin(v: unknown): number | null;
  };
};
