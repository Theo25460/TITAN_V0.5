/* N5 — the Atlas des passeurs: the website's shared modules (src/core/web/atlas-*.js, synchronised by scripts/sync-web-core.mjs), typed.
   They hold every rule and every word key; the server plays the same actions again and has the last word. */
/* eslint-disable @typescript-eslint/no-require-imports */
require("./web/atlas-moteur.js");
require("./web/atlas-aube.js");
require("./web/atlas-passage.js");
require("./web/atlas-partie.js");
/* eslint-enable @typescript-eslint/no-require-imports */
import { Format, Progress, Training } from ".";
import { t } from "../i18n";
import { CATALOGS, type MessageKey } from "../i18n/messages";
import type { TrainingLog } from "./types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = globalThis as any;

export type AtlasAide = "aucune" | "baton" | "bequilles" | "fauteuil" | "lame";
export type AtlasGenre = "outil" | "talisman" | "compagnon" | "trouvaille";
export type AtlasPerso = { nom: string; cape: string; aide: AtlasAide };
export type AtlasEtatJeu = {
  region: string; elan: number; objets: string[]; outil: string | null; talisman: string | null; compagnon: string | null;
  savoirs: Record<string, number>; perso: AtlasPerso; regions: Record<string, { lieu: string; faits: Record<string, string | boolean | number> }>;
  /** F24: the village the person arranged, once its server keeps it. */ hameau?: { nom: string; decors: Record<string, string> };
};
type Condition = unknown;
export type AtlasEpreuve = { tours: number; pas: number; souffle: number; confiance: number; /** Steps needed before being recognised. */ appui: number };
export type AtlasDuel = { tour: number; pas: number; souffle: number; confiance: number };
type Point = [number, number];
export type AtlasPack = {
  id: string; depart: string; porte: string; balisesPorte: number;
  lieux: Record<string, { type: string; balise?: Condition; epreuve?: string }>;
  scenes: Record<string, { lieu: string; image: string; qui?: string; auto?: boolean; si?: Condition; reponses: Record<string, { construire?: [string, string]; attendre?: boolean }> }>;
  ouvrages: Record<string, { lieu: string; cout: number; choix?: Record<string, { si?: Condition }> }>;
  epreuves: Record<string, AtlasEpreuve>;
  objets: Record<string, { genre: AtlasGenre }>;
  capes: Record<string, { couleur: string; motif?: string; si?: Condition }>;
  couts: Record<string, number>; libres: string[];
  carte: { taille: Point; cadres: Record<string, number>; lieux: Record<string, Point>; traces: Record<string, Point[]>; places: Record<string, [number, number, number, number]>; marques: Record<string, { lieu: string; si: Condition; lueurs: [number, number, number][] }> };
};
/** One line of the chronicle: what was done, the day, and what it cost (n). `attend`: played here, not confirmed yet. */
export type AtlasNote = { t: string; le: string; /** The region, or « aube#2 » for a second reading. */ region?: string; n?: number; lieu?: string; id?: string; choix?: string; issue?: string; attend?: boolean };
export type AtlasAction = { v: "voyager" | "allumer" | "construire" | "tenter" | "parler" | "equiper"; [key: string]: unknown };
export type AtlasEvent = { t: string; id?: string; lieu?: string; [key: string]: unknown };
/** What came from the old Adventure (N6): the beacons of each old world, with their days, and the ends of its stories. */
export type AtlasRepris = {
  le: string; /** Given for the chapters already started. */ elan: number; mondes: Record<string, { n: number; dates?: string[]; commence?: boolean }>;
  gardiens?: { monde: string; issue: string; le: string }[]; quetes?: { issue: string; le: string }[]; /** Something was done since, on this phone or another device: its screen has been read. */ vu?: boolean;
};
export type AtlasBase = { etat: AtlasEtatJeu; /** The day the person opened the Atlas. */ ouvert: string; livre: Record<string, number>; journal: AtlasNote[]; /** Null when there was nothing to carry; missing when the server does not have the passage yet. */ passage?: AtlasRepris | null; /** F24: this server keeps the village. */ hameau?: true };
export type AtlasAttente = { id: string; action: AtlasAction; le: string };
export type AtlasPartieGardee = { base: AtlasBase; file: AtlasAttente[]; actes?: AtlasAttente[]; /** The screen of the passage was read on this phone. */ lu?: boolean };
/** What the screen of the passage shows: a title, two sentences, and the numbers. */
export type AtlasGardes = { titre: { cle: string; valeurs?: { count: number } }; phrases: { cle: string; valeurs?: { count: number } }[]; ici: number; total: number; elan: number; chapitres: number; ailleurs: { region: string; n: number; dit: { cle: string; valeurs: { count: number } } }[] };
export type AtlasAvant = { mondes: { monde: string; region: string; n: number; dates: string[] }[]; fins: { issue: string; region: string; le: string }[]; /** Scenes of a place already crossed, never played: they can be read. */ scenes: string[] };
export type AtlasChose = { k: "scene" | "epreuve" | "ouvrage" | "balise" | "libre" | "raccourci" | "serment"; id?: string; qui?: string; cout: number; ok: boolean; riche: boolean; raison: unknown; choix?: string[] | null; refaire?: boolean };
export type AtlasPoint = {
  lieu: string; xy: Point; vu: boolean; ici: boolean; chemin: string; cout: number; relais: boolean; histoire: boolean; boussole: boolean; balise: boolean;
  etat: "ici" | "ouvert" | "suite" | "ferme" | "relais" | "vu" | "boussole" | "loin";
};
export type AtlasChemin = { id: string; etat: "fait" | "suite" | "ferme"; points: Point[]; /** On foot, then by boat over the lake: one stroke each. */ traits: { d: string; eau: boolean }[] };
export type AtlasSeance = { id: string; jour: string; minutes: number; cree: string };
export type AtlasQuete = { id: string; genre: string; etapes: { id: string; fait: boolean }[]; faite: boolean };
type Sortie = { id: string; vers: string; cout: number; ouvert: boolean; ok: boolean; raisons: unknown[] };
export type Dire = (key: string, params?: Record<string, string | number>) => string;

export const Atlas = g.TitanAtlas as {
  SEMAINE: readonly number[]; SAVOIRS: readonly string[]; RANG_MAX: number; AIDES: readonly AtlasAide[]; NOM_MAX: number;
  vrai(pack: AtlasPack, etat: AtlasEtatJeu, fait: string): boolean;
  si(pack: AtlasPack, etat: AtlasEtatJeu, condition: Condition): boolean;
  faits(pack: AtlasPack, etat: AtlasEtatJeu): Record<string, string | boolean | number>;
  balises(pack: AtlasPack, etat: AtlasEtatJeu): number;
  /** The region being played: where the bearer stands, and what was done there. */
  ici(pack: AtlasPack, etat: AtlasEtatJeu): AtlasEtatJeu["regions"][string];
  sorties(pack: AtlasPack, etat: AtlasEtatJeu): Sortie[];
  relais(pack: AtlasPack, etat: AtlasEtatJeu): string[];
  gestes(pack: AtlasPack, etat: AtlasEtatJeu): { raccourcis: string[] };
  scenesDe(pack: AtlasPack, etat: AtlasEtatJeu, lieu: string): string[];
  reponses(pack: AtlasPack, etat: AtlasEtatJeu, scene: string): { id: string; cout: number; construire: [string, string] | null; attendre: boolean }[];
  quetes(pack: AtlasPack, etat: AtlasEtatJeu): AtlasQuete[];
  capes(pack: AtlasPack, etat: AtlasEtatJeu): { id: string; couleur: string; motif?: string; si?: Condition; ouverte: boolean }[];
  rangsLibres(etat: AtlasEtatJeu): number;
  nomPropre(text: string): string;
  epreuveDebut(ep: AtlasEpreuve, outil: string | null): AtlasDuel;
  epreuveTour(ep: AtlasEpreuve, duel: AtlasDuel, geste: string): AtlasDuel;
  annonce(ep: AtlasEpreuve, tour: number): string;
  permis(ep: AtlasEpreuve, duel: AtlasDuel, geste: string): boolean;
  issue(ep: AtlasEpreuve, duel: AtlasDuel): "franchi" | "reconnu" | "rate" | null;
};
export const AtlasPassage = g.TitanAtlasPassage as {
  /** The beacons of each region, in the order of the old chapters. */
  ETAPES: Record<string, readonly { balise: string }[]>;
  poser(pack: AtlasPack, etat: AtlasEtatJeu, repris: AtlasRepris | null): AtlasEtatJeu;
};
export const AtlasPartie = g.TitanAtlasPartie as {
  /** The regions in the order of the journey; one that is not published yet says « soon ». */
  REGIONS: readonly string[];
  publiee(region: string): boolean;
  /** The key of a line of a scene: a player of the old Adventure is not met like a newcomer. */
  parole(pack: AtlasPack, etat: AtlasEtatJeu, scene: string, line: string): string;
  /** Arriving here opens the story of the place. */
  aRaconter(pack: AtlasPack, etat: AtlasEtatJeu, lieu: string): boolean;
  gardes(repris: AtlasRepris, region: string): AtlasGardes;
  /** Where the picture of the passage stands: every light and every path walked whole in `l` × `h` points. */
  cadrer(pack: AtlasPack, etat: AtlasEtatJeu, feux: string[], place: { l: number; h: number }): { z: number; x: number; y: number };
  avant(pack: AtlasPack, etat: AtlasEtatJeu, repris: AtlasRepris | null): AtlasAvant | null;
  gain(base: AtlasBase, seances: AtlasSeance[], id: string, today: string): number | null;
  lisible(etat: unknown): boolean;
  lireServeur(answer: unknown): AtlasBase | null;
  projeter(partie: AtlasPartieGardee): { pack: AtlasPack; etat: AtlasEtatJeu; journal: AtlasNote[]; gardees: AtlasAttente[]; perdues: (AtlasAttente & { code: string })[] };
  jouer(partie: AtlasPartieGardee, action: AtlasAction, how: { id: string; le: string; compte: boolean }): { partie: AtlasPartieGardee; evenements: AtlasEvent[]; cout: number };
  verdict(error: unknown): "jeter" | "ferme" | "garder";
  pieces(pack: AtlasPack, etat: AtlasEtatJeu): string[];
  /** What the paid choices left on the map. */
  marques(pack: AtlasPack, etat: AtlasEtatJeu): { id: string; lieu: string; lueurs: [number, number, number][] }[];
  chemins(pack: AtlasPack, etat: AtlasEtatJeu): AtlasChemin[];
  points(pack: AtlasPack, etat: AtlasEtatJeu): AtlasPoint[];
  choses(pack: AtlasPack, etat: AtlasEtatJeu): AtlasChose[];
  idee(pack: AtlasPack, etat: AtlasEtatJeu): { k: "epreuve" | "ouvrage" | "balise" | "chemin"; id: string } | null;
  halte(seances: AtlasSeance[], today: string): { scene: number; dabord: boolean } | null;
  semaine(base: AtlasBase, seances: AtlasSeance[], today: string): { jours: number; prochain: number };
  dire(pack: AtlasPack, note: AtlasNote, say: Dire): string;
  decrire(pack: AtlasPack, etat: AtlasEtatJeu, lieu: string): string[];
  /** What it takes to win, on the first turn; then the steps still missing once trust is earned. */
  consigne(ep: AtlasEpreuve, duel: AtlasDuel, say: Dire): string;
  effets(ep: AtlasEpreuve, duel: AtlasDuel, geste: string): { pas: number; confiance: number; souffle: number };
  pourquoi(pack: AtlasPack, etat: AtlasEtatJeu, raison: unknown, say: Dire): string;
};

/** The words of the Atlas: the shared modules name them by key, in every language of the app. */
// i18n-dynamic: "atlas."
export const dit: Dire = (key, params) => t(`atlas.${key}` as MessageKey, params as { count: number });

/** What a place looks like now, then what the choices left there. */
export const decrire = (pack: AtlasPack, etat: AtlasEtatJeu, lieu: string) => AtlasPartie.decrire(pack, etat, lieu).map((key) => dit(key)).join(" ");

/** A line of a scene, in the words meant for this person: a player of the old Adventure is not met like a newcomer (N6). */
export const parole = (pack: AtlasPack, etat: AtlasEtatJeu, scene: string, line: string) => dit(AtlasPartie.parole(pack, etat, scene, line));
/** The screen of the passage, written: its title, its two sentences, and the numbers. */
export const gardes = (repris: AtlasRepris, region: string) => {
  const g = AtlasPartie.gardes(repris, region);
  return { ...g, titre: dit(g.titre.cle, g.titre.valeurs), phrases: g.phrases.map((x) => dit(x.cle, x.valeurs)), ailleurs: g.ailleurs.map((m) => ({ region: m.region, combien: dit(m.dit.cle, m.dit.valeurs) })) };
};

/** Some scenes have one line, others three; some answers are followed by a sentence. */
export const existe = (key: string) => CATALOGS.fr[`atlas.${key}`] !== undefined;

/** The name of a session for the Élan: the same before and after the server has answered. */
export const idSeance = (l: TrainingLog) => String(l.client_event_id || l.details?.client_event_id || l.id);
/** The sessions of the phone, as the Élan counts them: the day, the minutes, the moment they were added. */
export const seancesDe = (logs: TrainingLog[]): AtlasSeance[] => logs.filter((l) => Training.counted(l)).map((l) => ({
  id: idSeance(l), jour: Training.dayOf(l), minutes: Progress.minutesOf(l).minutes || 0, cree: String((l as { created_at?: string }).created_at || l.date),
})).filter((x) => x.jour);
export const aujourdhui = () => Format.dateKey(new Date());
