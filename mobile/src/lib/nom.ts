import { useCallback, useEffect, useSyncExternalStore } from "react";
import type { SpaceTheme } from "../theme/tokens";
import { ownerKey, readJSON, writeJSON } from "./storage";

/* ENT-02 — the name an account carries until its owner chooses one: given by the application and the website at the start, or by the
   server. The only list of the application; it is the one of the website (js/app/nom.js), which a test compares. */
export const NOM_PROVISOIRE = "Athlète";
export const NOMS_PROVISOIRES: readonly string[] = [NOM_PROVISOIRE, "Recrue Titan", "Agent"];
export const nomProvisoire = (nom: string | null | undefined) => NOMS_PROVISOIRES.includes(String(nom ?? "").trim());
/** The same rule as Réglages › Nom et e-mail. */
export const nomPropre = (nom: string) => nom.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);

/** « Plus tard » or a name: asked once per account on this phone. Signing out forgets it, like the other answers put off. */
const cle = (owner: string) => ownerKey("nom", owner);
export const dejaDemande = (owner: string) => readJSON<boolean>(cle(owner), false);
export const retenir = (owner: string) => writeJSON(cle(owner), true).catch(() => undefined);

/** `espace`: the colour of the screen the gesture was made on; the root of the application has none of its own. */
export type Demande = { owner: string; espace: SpaceTheme; promesse: Promise<boolean>; repondre: (part: boolean) => void };
let demande: Demande | null = null;
/** Where the sheet can be shown: the root of the application, and the sheets that hold such a gesture. iOS shows a sheet over another one
    only from inside it: the last place that opened has it. */
let places: object[] = [];
const oreilles = new Set<() => void>();
const dire = () => oreilles.forEach((l) => l());

/** true: the gesture may leave. false: the sheet was closed, or the account changed. Without any place to ask, nothing is held back. */
export function demander(owner: string, espace: SpaceTheme): Promise<boolean> {
  if (demande) return demande.owner === owner ? demande.promesse : Promise.resolve(false);
  if (!places.length) return Promise.resolve(true);
  let finir: (part: boolean) => void = () => undefined;
  const promesse = new Promise<boolean>((go) => { finir = go; });
  demande = { owner, espace, promesse, repondre: (part) => { demande = null; dire(); finir(part); } };
  dire();
  return promesse;
}

/** The question this place has to show, if it is the one on top. */
export function useDemande(place: object): Demande | null {
  useEffect(() => {
    places = [...places, place];
    dire();
    return () => { places = places.filter((p) => p !== place); dire(); };
  }, [place]);
  return useSyncExternalStore(useCallback((l) => { oreilles.add(l); return () => { oreilles.delete(l); }; }, []), () => (demande && places[places.length - 1] === place ? demande : null));
}
