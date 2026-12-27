/* N8 — la Cordée de deux à dix : les règles du site (src/core/web/cordee-commune.js), typées. À ne pas confondre avec core/cordee.ts, « La
   Grande Cordée », que cette Cordée remplace. Le serveur décide ; ce module dit les mêmes règles, choisit l'image et compte les semaines. */
/* eslint-disable @typescript-eslint/no-require-imports */
require("./web/cordee-commune.js");
/* eslint-enable @typescript-eslint/no-require-imports */

export type OuvrageId = "four" | "passerelle" | "salle";
export type Decor = "lanternes" | "fanions" | "bois";
export type Mot = "courage" | "bravo" | "doucement" | "belle_vue" | "bientot" | "merci" | "pause" | "suis_moi";
export type Allure = "tranquille" | "moderee" | "soutenue" | "libre";
export type FormatDefi = "jours" | "parcours" | "epreuve";
export type Motif = "reponse" | "invitation" | "sortie" | "coach" | "ouvrage";
export type Point = { x: number; y: number };
/** Un parcours tel que le serveur le donne : des points en cent-millièmes de degré. */
export type Trace = { v?: number; segs?: [number, number][][] } | null;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Commune = (globalThis as any).TitanCordeeCommune as {
  REGLES: { membresMin: number; membresMax: number; pierresSemaine: number; objectifSemaine: number; objectifMin: number; pauseMax: number; sermentJours: number; relaisRetard: number; inscriptionMax: number; defiSemainesMax: number; sortieJours: number; reponseMax: number };
  OUVRAGES: readonly { id: OuvrageId; region: string; semaines: number }[];
  DECORS: readonly Decor[]; MOTS: readonly Mot[]; ALLURES: readonly Allure[]; FORMATS: readonly FormatDefi[]; MOTIFS: readonly Motif[]; REFUS: readonly string[];
  etape(posees: number, but: number): 0 | 1 | 2 | 3;
  semainesRestantes(o: { reste: number; posees: number; jours: number }): number | null;
  sermentPermis(but: { metric: string; target: number | string; start_date: string; end_date: string } | null | undefined): boolean;
  versants(): { gauche: Point[]; droite: Point[]; sommet: Point };
  surVersant(cote: "gauche" | "droite", part: number): Point;
  tracer(doc: Trace, largeur: number, hauteur: number, marge?: number): { lignes: string[]; depart: Point; /** null : le parcours revient à son départ. */ arrivee: Point | null; /** Le sens de la marche. */ sens: (Point & { angle: number })[]; metres: number; /** Largeur sur hauteur. */ rapport: number } | null;
  refus(e: unknown): string;
};
