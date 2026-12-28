/* F19 — le même pont, deux histoires : les règles du site (src/core/web/deux-histoires.js), typées. Le serveur décide ; ce module relit sa réponse avec
   la même règle, choisit les textes d'une version et cadre son image. */
import type { AtlasEtatJeu, AtlasPack } from "./atlas";
import "./atlas";
/* eslint-disable @typescript-eslint/no-require-imports */
require("./web/deux-histoires.js");
/* eslint-enable @typescript-eslint/no-require-imports */

export type MotVisite = "bien_ici" | "belle_vue" | "belle_histoire" | "pas_pense" | "merci" | "bonne_route";
/** Une personne de la Cordée qui montre ses choix : le sien ici, et le mot que je lui ai laissé. */
export type Visite = { id: string; nom: string; choix: string; mot: MotVisite | "" };
export type Versions = { /** Le serveur connaît les versions, et la personne est dans une Cordée. */ cordee: boolean; /** Elle montre les siens. */ montre: boolean; choix: Record<string, { visites: Visite[]; mots: { id: string; nom: string; mot: MotVisite }[] }> };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const DeuxHistoires = (globalThis as any).TitanDeuxHistoires as {
  MOTS: readonly MotVisite[];
  bifurcations(pack: AtlasPack): string[];
  options(pack: AtlasPack, id: string): string[];
  lieuDe(pack: AtlasPack, id: string): string;
  duLieu(pack: AtlasPack, lieu: string): string;
  choix(pack: AtlasPack, etat: AtlasEtatJeu, id: string): string;
  signature(pack: AtlasPack, etat: AtlasEtatJeu): string;
  avec(pack: AtlasPack, etat: AtlasEtatJeu, id: string, valeur: string): AtlasEtatJeu;
  recit(pack: AtlasPack, etat: AtlasEtatJeu, id: string, valeur: string): { choix: string; lieu: string[]; suite: string; qui: string };
  cadre(pack: AtlasPack, id: string, vue: { l: number; h: number }): { z: number; x: number; y: number };
  lire(pack: AtlasPack, etat: AtlasEtatJeu, brut: unknown): Versions;
  refus(e: unknown): "partie" | "seul" | "doucement" | "";
  absent(e: unknown): boolean;
};
