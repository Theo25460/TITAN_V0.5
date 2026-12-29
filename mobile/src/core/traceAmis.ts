/* F41 — le tracé d'un ami : les règles du site (src/core/web/trace-amis.js), typées. Un dessin préparé par le serveur : ni lieu, ni échelle, ni heure, ni altitude. */
/* eslint-disable @typescript-eslint/no-require-imports */
require("./web/trace-amis.js");
/* eslint-enable @typescript-eslint/no-require-imports */

/** Des nombres entiers : x vers l'est, y vers le bas, le plus grand côté à 1 000 ; une ligne est [x, y, x, y…]. */
export type DessinTrace = { v: 1; w: number; h: number; lines: number[][] };
/** Un dessin et les chiffres que les mots diront : ceux de la partie visible, ou null quand rien n'est caché. */
export type VueTrace = { dessin: DessinTrace; km: number | null; s: number | null };
/** Pour l'auteur : ce que ses amis verraient, départ caché (`cache`) ou non (`entier`), et ses vrais chiffres. `ailleurs` : un groupe ou un défi les montre. */
export type ApercuTrace = { cache: VueTrace; entier: VueTrace; reelKm: number[]; reelMin: number[]; ailleurs: boolean };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const TraceAmisRegles = (globalThis as any).TitanTraceAmis as {
  BORNES: { cote: number; points: number; lignes: number; page: number };
  valide(d: unknown): DessinTrace | null;
  chemin(d: DessinTrace): string;
  cadre(d: DessinTrace, L: number, H: number): { boite: string; k: number };
  lire(reponse: unknown): Record<string, DessinTrace>;
  apercu(reponse: unknown): ApercuTrace | null;
  dire(texte: string | null | undefined, dit: Pick<VueTrace, "km" | "s">, reel: Pick<ApercuTrace, "reelKm" | "reelMin">): string;
};
