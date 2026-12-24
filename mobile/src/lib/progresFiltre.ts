/* Le sport et la période de Progrès (PRO-12) : un seul choix pour Séances, Statistiques et Records, gardé par compte sur l'appareil. */
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { Sports } from "../core";
import { Reponses, type Periode } from "../core/reponses";
import { onAccountErased, ownerKey, readJSON, writeJSON } from "./storage";

export type Filtre = { sport: string | null; periode: Periode };
const DEPART: Filtre = { sport: null, periode: "3m" };
export const filtreKey = (owner: string) => ownerKey("progress-filter", owner);

/** Une valeur d'une ancienne version, ou d'un lien mal écrit, revient au départ. */
const valide = (f: { sport?: unknown; periode?: unknown } | null): Filtre => ({
  sport: typeof f?.sport === "string" && Sports.conf(f.sport) ? f.sport : DEPART.sport,
  periode: Reponses.PERIODES.includes(f?.periode as Periode) ? (f!.periode as Periode) : DEPART.periode,
});

type Etat = { filtre: Filtre; /** ce qui a été choisi avant la fin de la lecture */ choix: Partial<Filtre>; lecture: Promise<Filtre> | null; lu: boolean };
const etats = new Map<string, Etat>();
const ecouteurs = new Set<() => void>();
const dire = () => ecouteurs.forEach((f) => f());
function etat(owner: string): Etat {
  let e = etats.get(owner);
  if (!e) etats.set(owner, (e = { filtre: DEPART, choix: {}, lecture: null, lu: false }));
  return e;
}

/** Le choix gardé. Ce qui a été choisi pendant la lecture l'emporte. */
export function lireFiltre(owner: string): Promise<Filtre> {
  const e = etat(owner);
  if (e.lu) return Promise.resolve(e.filtre);
  return (e.lecture ??= readJSON<Partial<Filtre> | null>(filtreKey(owner), null).then((garde) => {
    e.lu = true;
    // Le même choix garde le même objet : ce qui se calcule à partir du filtre ne se refait pas.
    const lu = valide({ ...garde, ...e.choix });
    if (lu.sport !== e.filtre.sport || lu.periode !== e.filtre.periode) { e.filtre = lu; dire(); }
    return e.filtre;
  }));
}

export function choisirFiltre(owner: string, choix: { sport?: string | null; periode?: string }) {
  const e = etat(owner);
  e.filtre = valide({ ...e.filtre, ...choix });
  if ("sport" in choix) e.choix.sport = e.filtre.sport;
  if ("periode" in choix) e.choix.periode = e.filtre.periode;
  dire();
  // La lecture d'abord : écrire un choix seul effacerait l'autre moitié de ce qui était gardé.
  void lireFiltre(owner).then(() => (etats.get(owner) === e ? writeJSON(filtreKey(owner), e.filtre) : undefined)).catch(() => {});
}

/** Tout oublier en mémoire : les essais, et un compte supprimé. */
export function oublierFiltres(owner?: string) {
  if (owner) etats.delete(owner); else etats.clear();
  dire();
}
onAccountErased(oublierFiltres);

const abonner = (f: () => void) => { ecouteurs.add(f); return () => { ecouteurs.delete(f); }; };
export function useFiltre(owner: string): [Filtre, (choix: { sport?: string | null; periode?: string }) => void] {
  const filtre = useSyncExternalStore(abonner, () => etats.get(owner)?.filtre ?? DEPART);
  useEffect(() => { void lireFiltre(owner); }, [owner]);
  return [filtre, useCallback((choix) => choisirFiltre(owner, choix), [owner])];
}
