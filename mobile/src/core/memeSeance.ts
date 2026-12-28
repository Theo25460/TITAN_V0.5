/* F18 — la même séance, chacun son sport : les règles du site (src/core/web/meme-seance.js), typées. Une forme d'effort, en durées seulement. */
/* eslint-disable @typescript-eslint/no-require-imports */
require("./web/meme-seance.js");
/* eslint-enable @typescript-eslint/no-require-imports */
import type { Structuree } from "./structureTypes";
import type { TrainingLog } from "./types";

/** `times` à 0 : une séance facile du début à la fin. `seconds` et `rest` : un moment difficile, puis le temps facile avant le suivant. */
export type Forme = { min: number; times: number; seconds: number; rest: number };
export type FaitePar = { id: string; name: string; me: boolean; sport?: string | null };
/** Une séance commune, telle que le serveur la rend. Une personne invitée n'en reçoit que la forme, la date et qui propose. */
export type MemeSeance = Forme & {
  id: string; startsAt: string; endsAt: string; me: "invited" | "joined"; mine: boolean; from: { id: string; name: string; me: boolean } | null;
  done: number; total: number; people: FaitePar[]; /** Le sport dans lequel je l'ai faite. */ iDid: string | null; /** J'ai choisi la séance moi-même. */ linked?: boolean; sent: { id: string; name: string }[];
};
export type Etape = "invitee" | "aFaire" | "encore" | "faite" | "passee";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Meme = (globalThis as any).TitanMemeSeance as {
  REGLES: { inviter: number; enCours: number; jours: number; apres: number; autour: number };
  MINUTES: readonly number[]; FOIS: readonly number[]; CHACUN: readonly number[]; DEPART: Omit<Forme, "rest">;
  forme(f: Omit<Forme, "rest">): Forme;
  tient(f: Omit<Forme, "rest">): boolean;
  regler(f: Omit<Forme, "rest">, touche?: string): Forme;
  plusCourte(f: Forme): Forme;
  pourSport(f: Forme, sport: string): Structuree;
/** Le paysage du dessin, du haut vers le bas. */
  TEINTES: { ciel: readonly [string, string, string]; loin: readonly [string, string, string]; milieu: readonly [string, string, string]; colline: readonly [string, string] };
  /** La forme vue comme un sentier, dans un cadre de L sur H : des tracés, et le sommet de 0 à 1. */
  sentier(f: Forme, L: number, H: number): { chemin: string; durs: string[]; hauts: [number, number][]; sommet: { x: number; y: number }; loin: string; milieu: string; pres: string };
  lire(d: unknown): MemeSeance | null;
  etape(d: MemeSeance, now: number): Etape;
  ranger(l: MemeSeance[], now: number): { carte: MemeSeance | null; rangs: MemeSeance[]; recues: MemeSeance[]; passees: MemeSeance[] };
  joursRestants(d: MemeSeance, now: number): number;
  siennes(logs: readonly TrainingLog[], d: MemeSeance, now: number, max?: number): TrainingLog[];
};
