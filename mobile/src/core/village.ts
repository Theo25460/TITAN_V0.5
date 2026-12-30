/* The village (Aventure tab): the website's rules, untouched (js/core/village-*.js), typed for the application. */
import "./index";
import { Format, Progress, Training } from "./index";
import type { TrainingLog } from "./types";

/* eslint-disable @typescript-eslint/no-require-imports */
require("./web/atlas-moteur.js");
require("./web/village-moteur.js");
require("./web/village-vie.js");
require("./web/village-phrases.js");
require("./web/village-souvenirs.js");
require("./web/village-souvenirs-langues.js");
require("./web/village-arbre.js");
require("./web/village-partie.js");
require("./web/village-liste.js");
require("./web/village-messages.js");
require("./web/village-courrier.js");
/* eslint-enable @typescript-eslint/no-require-imports */

export type VillageAction = { v: string; id?: string; style?: string; piege?: string; pieges?: string[] };
export type VillageEvent = { type: string; id?: string; fini?: boolean; niveau?: number; etape?: number; sur?: number; piege?: string; passent?: number; fuient?: number; n?: number; pieces?: string; vague?: string };
export type VillageSeance = { jour: string; minutes: number; cree: string; avant?: boolean };
/** The whole state is the rules' own: the screens read `ecran()`, never this. */
export type VillageEtatJeu = { ouvert: string; jour: string; pieces: number; degats: { choses: string[] } | null; progres: { etapes: number; habitants: Record<string, string> }; [k: string]: unknown };
export type VillageBase = { etat: VillageEtatJeu; le: string };
export type VillageAttente = { id: string; action: VillageAction; le: string };
export type VillageVu = { memoire: { vues?: Record<string, string>; inedit?: string }; changes: Record<string, string>; dites: string[] };
export type VillagePartieGardee = { base: VillageBase; file: VillageAttente[]; actes: []; vu: VillageVu; montre: unknown; vuAttend?: boolean; arbre?: VillageCaches; memoire?: VillageMemoire; /** The mail already brought in today, and how much of it is unread. */ neufs?: { cle: string; n: number } };
/** What the account received: names and days, never a text. attend: what it does not have yet. plus: TITAN+, as the server says it. vus: the mail opened on this phone. */
export type VillageRecus = { lettres?: { id: string; jour: string; choix?: string }[]; longs?: { id: string; jour: string }[]; pages?: string[]; bilans?: string[] };
export type VillageMemoire = Required<VillageRecus> & { attend: VillageRecus; plus: boolean; lu: boolean; vus: string[] };
/** What the rules of the mail and of the album read. A session gives them no note, no feeling, no heart rate, no place. */
export type VillageDossier = { v: unknown; jour: string; memoire: VillageMemoire | undefined; complet: boolean; seances: unknown[]; annonces: Annonce[]; langue: string };
export type Annonce = { id: string; genre: "annonce"; jour: string; titre: string; texte: string; lien: { href: string; libelle: string } | null; maintenance: boolean; boite: boolean; cloche: boolean; bandeau: boolean };
export type VillageCourrierRecu = { id: string; genre: "annonce" | "mot" | "lettre" | "bilan"; jour: string; qui: string | null; texte: string; neuf: boolean; recent: boolean; titre?: string; lien?: Annonce["lien"]; choix?: { id: string; texte: string }[]; choisi?: string | null; lettre?: string; mois?: string };
export type VillagePage = { jour: string; titre: string; phrase: string; seance: string | null; ouverte: boolean };
export type VillageFicheHabitant = { id: string; nom: string; metier: string; caractere: string; depuis: string; evenements: { jour: string; titre: string }[] };
/** The memory tree: what the person hid there, and what the account has not received yet. */
export type VillageCaches = { masques: string[]; attend: { id: string; cache: boolean }[]; lu: boolean };
export type VillageLigne = { day: string; told: unknown[] };
/** What the tree receives: sentences already written. No note, no feeling, no heart rate, no place. */
export type VillageSouvenirs = { langue: string; attend: boolean; souvenirs: { id: string; jour: string; nom: string; seance: string | null; page: boolean }[]; masques: string[] };
export type VillageBatiment = { id: string; niveau: number; vers: number | null; etape: number; sur: number; phase: number; prix: number; manque: number; commence: boolean; fragile: boolean; non: string | null; attend: { habitant?: boolean; batiment?: string; niveaux?: number } | null };
/** What a trap changes: fewer repairs, fewer monsters, something only with one more trap, or nothing at all (it is not for sale). */
export type VillageEffetPiege = { cle: "sauve" | "plus" | "avec" | "plusieurs" | "peu" | "forge"; n: number };
/** The wave announced, as it will go if nothing changes. offres: the traps, only when they would help. */
export type VillageVague = { arrive: string; la: boolean; grande: boolean; ombres: number; arretees: number; passent: number; fuient: number; choses: string[]; cout: number; pieges: string[]; offres: { id: string; prix: number; manque: number; plus: number; effet: VillageEffetPiege; non: string | null }[]; conseil: { pieges: string[]; prix: number; suffit: boolean } | null; parade: { pieges: string[]; prix: number; manque: number } | null; vente: boolean; sert: Record<string, { arrete: number; affaiblit: boolean; sauve: number; effet: VillageEffetPiege }> };
export type VillagePhrase = { cle: string; n?: number; jour?: string };
export type VillageVerbe = "geste.construire" | "geste.continuer";
export type VillageEcran = {
  pieces: number; etapes: number; geste: { genre: "reprendre" | "defendre" | "batir" | "choisir" | "seance"; id?: string; prix?: number; etape?: number; sur?: number; phase?: number; manque?: number; verbe?: VillageVerbe };
  batiments: VillageBatiment[]; degats: { laisse: boolean; dabord: string | null; tout: { n: number; prix: number; garde: number } | null; aide: number; total: number; plusTard: number; possible: boolean; choses: { id: string; prix: number; manque: number }[] } | null;
  finir: { id: string; prix: number; manque: number }[]; attaque: VillageVague | null;
  quete: { etat: string; but: number; fait: number } | null; expedition: { dehors: number[]; libre: boolean } | null; gens: string[]; moment: { id: string; qui: string; texte: string } | null;
  pause: boolean; sansPieces: string | null; malus: { quoi: string; id: string | null; fin: string | null } | null; pacte: boolean; annuler: boolean;
};
export type VillageVie = { change: { id: string; texte: string; nom?: string } | null; moment: { id: string; texte: string; qui: string[] } | null; surprises: { id: string; texte: string }[] };
export type VillageNouvelles = { arrivees: string[]; gain: number; reparees: string[] };
export type VillageMessageArbre = { type: "arbre"; ouvert: boolean; echec?: true } | { type: "seance"; id: string } | { type: "page"; jour: string } | { type: "masquer"; id: string } | { type: "remettre"; ids: string[] };
export type VillageMessage = VillageMessageArbre | { type: "pret" } | { type: "besoin"; lots: string[] } | { type: "recu" } | { type: "debout"; dessine: string[] } | { type: "parler"; id: string } | { type: "panne" } | { type: "geste"; n: number; action: VillageAction } | { type: "ouvrir"; quoi: string } | { type: "vu"; change?: string; surprises?: string[]; dite?: string; nouvelles?: true };

const g = globalThis as unknown as Record<string, unknown>;
export const VillageMoteur = g.TitanVillageMoteur as { PIEGES: Record<string, { prix: number }>; EXPEDITION_JOURS: number; BATIMENTS: Record<string, { prix: number[] }>; nouvelle(o: { ouvert: string; graine: number; pieces: number }): VillageEtatJeu; nouvelles(avant: unknown, etat: VillageEtatJeu): VillageNouvelles; avancer(e: VillageEtatJeu, s: VillageSeance[], jour: string): { etat: VillageEtatJeu; evenements: VillageEvent[] }; agir(e: VillageEtatJeu, a: VillageAction): { etat: VillageEtatJeu; evenements: VillageEvent[] }; plus(jour: string, n: number): string; nombre(jour: string): number };
export const VillageVies = g.TitanVillageVie as {
  HABITANTS: Record<string, { nom: string; metier: string }>;
  aVoir(o: { partie: VillageEtatJeu; memoire: VillageVu["memoire"]; changes: VillageVu["changes"] }, o2: { jour: string; bouge?: boolean }): VillageVie;
  vu(o: { partie: VillageEtatJeu; memoire: VillageVu["memoire"]; changes: VillageVu["changes"] }, jour: string, vus: { change?: unknown; surprises?: unknown[] }): { memoire: VillageVu["memoire"]; changes: VillageVu["changes"] };
};
export const VillagePhrases = g.TitanVillagePhrases as { seanceDeTitan(l: TrainingLog): unknown; phrase(o: { habitant: string; derniere: unknown; historique: unknown[]; jour: string; dites: string[]; /** Nothing in French; otherwise its pack (screens/village/langues.ts). */ langue?: unknown }): { id: string; texte: string } };
export const VillagePartie = g.TitanVillagePartie as {
  VU(): VillageVu; lisible(e: unknown): boolean; trace(e: VillageEtatJeu): unknown; lireServeur(v: unknown): { base: VillageBase; vu: VillageVu } | null;
  projeter(p: Pick<VillagePartieGardee, "base" | "file">, s: VillageSeance[], jour: string): { etat: VillageEtatJeu; gardees: VillageAttente[]; perdues: VillageAttente[] };
  jouer(p: VillagePartieGardee, a: VillageAction, o: { id: string; le: string; compte: boolean; seances: VillageSeance[] }): { partie: VillagePartieGardee; evenements: VillageEvent[] };
  visiter(p: VillagePartieGardee, o: { id: string; le: string }): VillagePartieGardee; joindre(ici: VillageVu, la: VillageVu): VillageVu; envoi(v: VillageVu): Record<string, unknown>; verdict(e: unknown): "garder" | "jeter" | "ferme"; codeDe(e: unknown): string;
};
export const VillageArbre = g.TitanVillageArbre as {
  changer(a: VillageCaches | undefined, ids: string[], cache: boolean, o: { compte: boolean }): VillageCaches; envoi(a: VillageCaches | undefined): { masquer: string[]; remettre: string[] } | null;
  recu(a: VillageCaches | undefined, reponse: unknown, parti?: { masquer: string[]; remettre: string[] }): VillageCaches; page(lignes: VillageLigne[], reponse: unknown): { lignes: VillageLigne[]; fini: boolean };
  seance(logs: TrainingLog[], id: string): TrainingLog | undefined;
  entree(o: { lignes: VillageLigne[]; etat: VillageEtatJeu; changes: VillageVu["changes"]; seances: TrainingLog[]; complet: boolean; jour: string; masques: string[]; pages?: string[]; langue: string; nomDuSport: (s: string) => string }): VillageSouvenirs;
};
export const VillageListe = g.TitanVillageListe as { ecran(e: VillageEtatJeu, jour: string, o?: { moment: VillageVie["moment"] }): VillageEcran; effet(id: string, niveau: number): string; verbe(b: VillageBatiment): VillageVerbe; presage(a: VillageVague): VillagePhrase; apres(e: VillageEvent, s: VillageEtatJeu): VillagePhrase & { choses?: string[] }; ENTIERS: number; retour(e: VillageEvent, jour: string): VillagePhrase[] };
export const VillageMessages = g.TitanVillageMessages as { lire(d: unknown): VillageMessage | null; ecrire(type: string, corps?: object): object; debit(): (maintenant: number) => boolean };

export const VillageCourrier = g.TitanVillageCourrier as {
  ajouter(m: VillageMemoire | undefined, neufs: VillageRecus, o: { compte: boolean }): VillageMemoire; envoi(m: VillageMemoire | undefined): VillageRecus | null;
  recu(m: VillageMemoire | undefined, reponse: unknown, parti?: VillageRecus | null): VillageMemoire; voir(m: VillageMemoire | undefined, ids: string[]): VillageMemoire; recent(jour: string, auj: string): boolean;
  village(o: { etat: VillageEtatJeu; lignes: VillageLigne[] | null; changes: VillageVu["changes"] }): unknown; duJour(d: VillageDossier & { sansRepos: boolean }): VillageRecus;
  courrier(d: VillageDossier): VillageCourrierRecu[]; album(d: VillageDossier): VillagePage[]; long(d: VillageDossier & { habitant: string }): { id: string; texte: string } | null;
};
type Lettres = { registre(v: unknown, jour: string, langue: string): VillageFicheHabitant[]; tempsDeConstruction(etat: VillageEtatJeu, id: string, seances: unknown[], langue: string): string | null };
/** The letters, the album and the residents' lives: about 170 KB, read the first time something needs them; and the two other languages, 390 KB, only in those. */
export function lireLettres(langue: string): Lettres {
  /* eslint-disable @typescript-eslint/no-require-imports */
  require("./web/village-lettres.js");
  if (langue !== "fr") require("./village-langues.generated.js");
  /* eslint-enable @typescript-eslint/no-require-imports */
  return g.TitanVillageLettres as Lettres;
}

/** The journal as the village counts it: the day of a session, its minutes, and the day it was added, at the person's own hour.
    « avant »: it has already given credits, as the account wrote in it; the village does not pay it again. */
export const seancesVillage = (logs: TrainingLog[]): VillageSeance[] => logs.filter((l) => Training.counted(l)).map((l) => ({
  jour: Training.dayOf(l), minutes: Progress.minutesOf(l).minutes || 0, cree: Format.dateKey(new Date((l as { created_at?: string }).created_at || l.date)),
  ...(Number.isFinite(l.details?.creditRatio) && { avant: Number(l.details?.creditRatio) > 0 }),
})).filter((x) => x.jour);
export const jourVillage = () => Format.dateKey(new Date());
