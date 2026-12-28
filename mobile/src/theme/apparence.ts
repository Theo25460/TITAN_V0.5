/* Réglages › Apparence : comme le téléphone, claire ou sombre. Le choix reste sur ce téléphone, comme celui de la langue. */
import { useSyncExternalStore } from "react";
import { Appearance } from "react-native";
import { apparenceChoisie, modeActuel, poserApparence, type Apparence, type Mode } from "./mode";

const CLE = "titan.apparence.v1";
export const APPARENCES: readonly Apparence[] = ["auto", "clair", "sombre"];
const ecouteurs = new Set<() => void>();

function poser(p: Apparence) {
  const avant = modeActuel();
  // Le clavier, les alertes et les sélecteurs du système prennent le même mode.
  Appearance.setColorScheme(p === "auto" ? "unspecified" : p === "clair" ? "light" : "dark");
  if (poserApparence(p) !== avant) ecouteurs.forEach((f) => f());
}

export async function loadApparence(): Promise<void> {
  const { readJSON } = await import("../lib/storage");
  const p = await readJSON<Apparence>(CLE, "auto").catch(() => "auto" as const);
  if (p !== "auto" && APPARENCES.includes(p)) poser(p);
}
export async function setApparence(p: Apparence): Promise<void> {
  poser(p);
  const { writeJSON } = await import("../lib/storage");
  await writeJSON(CLE, p);
}
/** Le téléphone a peut-être changé de mode : ne compte que pour « comme le téléphone ». */
export function relireApparence() {
  if (apparenceChoisie() !== "auto") return;
  const avant = modeActuel();
  if (poserApparence("auto") !== avant) ecouteurs.forEach((f) => f());
}
const abonner = (f: () => void) => { ecouteurs.add(f); return () => { ecouteurs.delete(f); }; };
/** Le mode du moment ; l'application se redessine quand il change. */
export const useMode = (): Mode => useSyncExternalStore(abonner, modeActuel, modeActuel);
