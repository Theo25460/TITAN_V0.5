/* « Mon année » du Profil (L7) : une somme de minutes par semaine, 52 semaines, celle en cours comprise. Les mêmes règles que js/app/profil.js
   sur le site : __tests__/profil.test.tsx compare les deux. */
import { Format, Progress, Training } from "../core";
import type { TrainingLog } from "../core/types";

export const SEMAINES = 52;
export type Annee = { debuts: Date[]; minutes: number[]; seances: number; total: number; actives: number };

export function annee(logs: TrainingLog[], now: Date = new Date()): Annee {
  const lundi = Format.weekStart(now), debuts = Array.from({ length: SEMAINES }, (_, k) => Format.addDays(lundi, 7 * (k + 1 - SEMAINES)));
  const rang = new Map(debuts.map((d, k) => [Format.dateKey(d), k])), minutes = debuts.map(() => 0), pleines = new Set<number>();
  let seances = 0;
  for (const l of Progress.activeLogs(logs, now)) {
    const k = rang.get(Format.dateKey(Format.weekStart(Training.at(l))));
    if (k === undefined) continue;
    seances++;
    pleines.add(k);
    minutes[k]! += Progress.minutesOf(l).minutes || 0;
  }
  return { debuts, minutes: minutes.map(Math.round), seances, total: Math.round(minutes.reduce((a, b) => a + b, 0)), actives: pleines.size };
}

/** Les deux périodes que l'offre TITAN+ met côte à côte (F3) : les plus longues, parmi celles des Statistiques, que cet historique remplit.
    0 : pas encore de quoi comparer. */
const PERIODES = [26, 12, 4];
export function deuxPeriodes(minutes: readonly number[]): number {
  const debut = minutes.findIndex((m) => m > 0), vues = debut < 0 ? 0 : minutes.length - debut;
  return PERIODES.find((n) => vues >= n * 1.5 && minutes.slice(-2 * n, -n).filter((m) => m > 0).length >= Math.max(2, n / 4)) ?? 0;
}

/** Trois mois sous la crête, assez loin l'un de l'autre pour se lire. */
export function reperes(debuts: Date[], mois: (d: Date) => string) {
  const m = debuts.flatMap((d, index) => (index && debuts[index - 1]!.getMonth() !== d.getMonth() ? [{ index, text: mois(d) }] : []));
  return [1, 5, 9].flatMap((k) => (m[k] ? [m[k]!] : []));
}
