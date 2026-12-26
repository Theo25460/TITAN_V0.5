/* Le rappel d'une séance prévue (R8, point 2) : proposé après avoir choisi le jour, jamais avant. Un seul à la fois, à l'heure choisie, gardé sur
   ce téléphone ; il s'en va avec la séance, qu'elle soit faite, déplacée ou retirée (data/ReminderSync.tsx). */
import { queryOptions, useQuery, type QueryClient } from "@tanstack/react-query";
import { planSession } from "./reminders";
import { ownerKey, readJSON, remove, writeJSON } from "./storage";

export type Rappel = { id: string; jour: string; heure: number; minute: number; titre: string };
/** Les mêmes heures que le fichier de calendrier du site. */
export const HEURES = { matin: [8, 0], midi: [12, 30], soir: [18, 0] } as const;
export type Moment = keyof typeof HEURES;

const cle = (owner: string) => ownerKey("session-reminder", owner);
export const rappelQuery = (owner: string) => queryOptions({ queryKey: ["rappel-seance", owner] as const, queryFn: () => readJSON<Rappel | null>(cle(owner), null), staleTime: Infinity, networkMode: "always" });
export const useRappel = (owner: string) => useQuery(rappelQuery(owner)).data ?? null;

export const quand = (r: { jour: string; heure: number; minute: number }) => new Date(`${r.jour}T${String(r.heure).padStart(2, "0")}:${String(r.minute).padStart(2, "0")}:00`);
/** « 18 h », « 12 h 30 » : les heures qui ne sont pas encore passées ce jour-là. */
export const momentsDe = (jour: string, now = new Date()) => (Object.keys(HEURES) as Moment[]).filter((m) => quand({ jour, heure: HEURES[m][0], minute: HEURES[m][1] }).getTime() > now.getTime());

export async function poserRappel(garde: QueryClient, owner: string, r: Rappel) {
  await planSession({ at: quand(r), title: r.titre });
  await writeJSON(cle(owner), r);
  garde.setQueryData(rappelQuery(owner).queryKey, r);
}
export async function retirerRappel(garde: QueryClient, owner: string) {
  await planSession(null);
  await remove(cle(owner));
  garde.setQueryData(rappelQuery(owner).queryKey, null);
}
