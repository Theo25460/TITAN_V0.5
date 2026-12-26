/* N4 : le drapeau serveur « screens.carte », lu une fois pour toute l'application (App.tsx). Fermé, rien ne change : le tracé nu reste, aucune
   carte ne se charge et l'hôte de la carte n'est jamais appelé. */
import { useEffect, useSyncExternalStore } from "react";
import { useAuth } from "./auth";
import { useServerFlag } from "./flags";

let ouverte = false;
const ecoutes = new Set<() => void>();
export const openCarte = (v: boolean) => { if (v !== ouverte) { ouverte = v; ecoutes.forEach((l) => l()); } };
export const carteOpen = () => ouverte;
export const useCarte = () => useSyncExternalStore((l) => { ecoutes.add(l); return () => { ecoutes.delete(l); }; }, carteOpen);

export function CarteSync() {
  const { owner } = useAuth();
  return owner ? <Compte key={owner} /> : null;
}
function Compte() {
  const drapeau = useServerFlag("screens.carte");
  useEffect(() => { openCarte(drapeau); }, [drapeau]);
  useEffect(() => () => openCarte(false), []);
  return null;
}
