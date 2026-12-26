/* N2 : les types de la séance structurée, des modèles et de la bibliothèque d'exercices. Les règles sont celles des modules partagés avec le
   site (src/core/web/structure.js, modeles.js, exercices.js, schemas.js) : ici, seulement leurs formes. */
import type { Exercice as Fiche, GenreExercice, MaterielExercice, MuscleExercice } from "./exercices.generated";
import type { TrainingLog } from "./types";

export type Genre = GenreExercice;
export type Muscle = MuscleExercice;
export type Materiel = MaterielExercice;
export type FicheExercice = Fiche;
/** Une série : sa cible, ou ce qui a été fait. */
export type Serie = { reps?: number; kg?: number; s?: number; rir?: number; m?: number };
/** Une partie : sa durée, sa distance. */
export type Mesures = { min?: number; km?: number; m?: number };
export type Bloc = { ex?: string; name: string; variant?: string; kind?: Genre | "effort"; rest?: number; swap?: string; sets: { plan?: Serie; done?: Serie }[] };
export type Partie = { sport: string; plan?: Mesures; done?: Mesures; blocks?: Bloc[] };
export type Structuree = { v: 1; from?: string; parts: Partie[] };

export type ExerciceSaisi = { name: string; variant?: string; kind?: Genre; ex?: string; repos?: number; remplace?: string; partie?: number; sets: { weight: string; reps: string; rir: string; seconds: string; prevu?: Serie }[] };
export type PartieSaisie = { sport: string; plan?: Mesures | null; done?: Mesures | null; efforts?: Bloc[] };
export type StructureApi = {
  VERSION: 1; TRANSITION: "transition"; MULTISPORT: readonly string[];
  MAX: Readonly<{ parts: number; blocks: number; sets: number; totalSets: number; octets: number; nom: number; variante: number }>;
  cle(nom: string): string; valide(s: unknown): boolean; nettoyer(s: unknown): Structuree | null; lire(log: Partial<TrainingLog> | null | undefined): Structuree;
  aUnPlan(s: Structuree | null | undefined): boolean; estCombinee(log: Partial<TrainingLog> | null | undefined): boolean;
  bilan(s: Structuree): { prevues: number; faites: number; reps: number; kilos: number; repsPrevues: number; kilosPrevus: number };
  compter(s: Structuree): { parties: number; exercices: number; series: number; min: number };
  groupes(b: Bloc): { n: number; plan: Serie }[];
  versSaisie(p: Partie | undefined): (ExerciceSaisi & { variant: string; kind: Genre })[];
  deSaisie(d: { sport: string; exercices?: ExerciceSaisi[]; parties?: PartieSaisie[] | null; plan?: Mesures | null; efforts?: Bloc[]; origine?: string }): Structuree | null;
  enModele(s: Structuree | null): Structuree | null;
  total(parts: Partie[]): { min: number; km: number }; epreuve(parts: { sport: string }[]): string;
  composer(parts: PartieSaisie[], choisi?: string): { sport: string; val: number; unit: "km" | "min"; minutes: number; extras: Record<string, number> };
  sportsDe(log: Partial<TrainingLog>): string[]; enSeances(log: TrainingLog): TrainingLog[]; duSport<L extends TrainingLog>(logs: L[], sport?: string | null): L[];
  detailler<L extends TrainingLog>(logs: L[]): L[]; partager<L extends TrainingLog>(logs: L[]): L[];
};

export type Modele = { id: string; title: string; structure: Structuree };
/** Un exercice ajouté par la personne. */
export type MonExercice = { id: string; name: string; muscle: Muscle; equipment: Materiel; kind: Genre; note: string };
export type Operation =
  | { do: "template"; id: string; title: string; structure: Structuree; at: number }
  | ({ do: "exercise"; at: number } & MonExercice)
  | { do: "template_remove" | "exercise_remove"; id: string; at: number };
export type Bibliotheque = { v: 1; templates: Modele[]; exercises: MonExercice[]; limits: { templates: number; exercises: number }; attente: Operation[]; /** Refusés par le compte : ils restent sur l'appareil et repartent quand une place se libère. */ gardes: (Operation & { code: string })[] };
export type Refus = "plein" | "sansNom" | "vide" | "pris";
export type ModelesApi = {
  VIDE: Bibliotheque; MUSCLES: readonly Muscle[]; MATERIEL: readonly Materiel[]; TITRE: number; NOTE: number;
  /** retour : « Annuler » remet ce que l'on vient de retirer, même au-delà de la limite. */ refus(etat: Bibliotheque, op: Operation, options?: { retour?: boolean }): Refus | null; /** Il n'est que sur cet appareil. */ enAttente(etat: Bibliotheque, id: string): boolean; appliquer(etat: Bibliotheque, op: Operation): Bibliotheque; aEnvoyer(etat: Bibliotheque): Operation[];
  recu(etat: Bibliotheque, reponse: unknown, envoyees?: Operation[]): { etat: Bibliotheque; refus: { code: string; op: Operation; nom: string }[] };
  relire(v: unknown): Bibliotheque; remplacer(s: Structuree, nomAvant: string, par: { ex?: string; name: string; kind?: Genre }): Structuree | null;
  duPlan(etat: Bibliotheque, prevue: { sport: string; note?: string } | null): Modele | null;
};
export type ExercicesApi = {
  installer(liste: FicheExercice[]): number; tous(): FicheExercice[]; parId(id: string): FicheExercice | null; parNom(nom: string): FicheExercice | null;
  chercher(demande: string, choix?: { muscle?: string; materiel?: string; genre?: string }): FicheExercice[];
};
export type Trait = { x1: number; y1: number; x2: number; y2: number; e: number; o?: number };
export type Rond = { x: number; y: number; r: number; e: number; plein?: boolean; o?: number };
export type SchemasApi = { existe(nom: string): boolean; noms(): string[]; traits(nom: string): { largeur: number; hauteur: number; lignes: Trait[]; cercles: Rond[] } | null };
