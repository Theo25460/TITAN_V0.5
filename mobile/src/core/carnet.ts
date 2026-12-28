/* F21 — the Carnet scellé: the website's shared modules (src/core/web/carnet-*.js and tweetnacl, synchronised by scripts/sync-web-core.mjs),
   typed. The file, its seal and what a carnet can bring back are decided there, the same on the website, in this app and in the reading page. */
import "./atlas";
import type { TrainingLog } from "./types";
/* eslint-disable @typescript-eslint/no-require-imports */
export const nacl: unknown = require("./web/tweetnacl-1.0.3.js");
require("./web/carnet-cles.js");
require("./web/carnet-scelle.js");
require("./web/carnet-cachet.js");
/* eslint-enable @typescript-eslint/no-require-imports */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = globalThis as any;

/** « modifie »: changed since it was sealed. « libre »: never sealed. « cle_inconnue »: this version of TITAN does not know the key. « cle_retiree »: a key TITAN no longer trusts. */
export type CarnetEtat = "scelle" | "modifie" | "libre" | "cle_inconnue" | "cle_retiree";
export type CarnetVerdict = { etat: CarnetEtat; le?: string | null; empreinte?: string; cle?: string; compte?: string };
export type CarnetSeance = { sport: string; debut: string; details?: { extras?: Record<string, unknown> } & Record<string, unknown> } & Record<string, unknown>;
export type CarnetFichier = { titan: string; version: number; sceau: unknown; contenu: Record<string, unknown> };
export type CarnetOutils = { nacl: unknown; cles: CarnetCle[]; /** The SHA-512 of the phone, in hexadecimal: far faster than the one written in JavaScript. */ hacher: ((text: string) => Promise<string>) | null };
export type CarnetCle = { id: string; publique: string; jusque?: string; perdue?: boolean };
type Noms = unknown;
/** What a carnet is written from: the answer of export_own_data, or what this phone holds. */
export type CarnetBrut = { profile?: Record<string, unknown> | null; trainingLogs: Partial<TrainingLog>[] } | Record<string, unknown>;

export const Carnet = g.TitanCarnetScelle as {
  SANTE: readonly string[]; LIMITES: { octets: number; seances: number };
  estCarnet(text: string): boolean;
  /** Throws an error with a code: ABIME, AUTRE_FICHIER, VERSION, TROP_GROS, TROP_PROFOND, TROP_DE_SEANCES. */
  lire(text: string): CarnetFichier;
  ecrire(file: unknown): string;
  verifier(file: CarnetFichier, outils: CarnetOutils): Promise<CarnetVerdict>;
  composer(brut: CarnetBrut, options: { noms: Noms; source?: "compte" | "appareil"; sante?: boolean; le?: number }): Record<string, unknown>;
  fichier(contenu: unknown): CarnetFichier;
  seancesDe(file: CarnetFichier): CarnetSeance[];
  nomsDe(options: { t: ((key: string, values?: Record<string, unknown>) => string) | null }): Noms;
};
/** The public keys of TITAN: empty until the first one exists, and nothing is sealed until then. */
export const CarnetCles = g.TitanCarnetCles as CarnetCle[];
export const CarnetCachet = g.TitanCarnetCachet as { dessin(empreinte: string): { cote: number; morceaux: { traits: string[] }[] } };
