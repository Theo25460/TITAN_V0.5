import { Appearance, StyleSheet } from "react-native";

/* Clair ou sombre. Les écrans ne le demandent pas : ils lisent « colors » et leurs styles, qui répondent dans le mode du moment. Le mode
   ne change qu'entre deux dessins complets de l'application (App.tsx) : rien n'est à moitié clair. */
export type Mode = "clair" | "sombre";
export type Apparence = "auto" | Mode;

const duTelephone = (): Mode => (Appearance.getColorScheme() === "dark" ? "sombre" : "clair");
let choix: Apparence = "auto";
let mode: Mode = duTelephone();

export const modeActuel = () => mode;
export const apparenceChoisie = () => choix;
/** Pose le choix de la personne et rend le mode qui en découle. « auto » relit le réglage du téléphone. */
export function poserApparence(voulu: Apparence): Mode {
  choix = voulu;
  mode = voulu === "auto" ? duTelephone() : voulu;
  return mode;
}

/** Deux tables de mêmes clés, lues comme une seule : chaque clé répond dans le mode du moment. */
export function vivant<T extends object>(tables: Record<Mode, T>): Readonly<T> {
  const sortie = {} as T;
  for (const k of Object.keys(tables.clair) as (keyof T)[]) Object.defineProperty(sortie, k, { enumerable: true, get: () => tables[mode][k] });
  return sortie;
}

/** StyleSheet.create pour des styles qui portent une couleur : une feuille par mode, faite à la première lecture. */
export function feuille<T extends StyleSheet.NamedStyles<T> | StyleSheet.NamedStyles<any>>(faire: () => T & StyleSheet.NamedStyles<any>): T {
  const tables = {} as Record<Mode, T>;
  const lire = () => (tables[mode] ??= StyleSheet.create(faire()) as T);
  const sortie = {} as T;
  for (const k of Object.keys(lire()) as (keyof T)[]) Object.defineProperty(sortie, k, { enumerable: true, get: () => lire()[k] });
  return sortie;
}
