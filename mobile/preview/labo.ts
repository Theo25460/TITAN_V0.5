/* Aperçu seulement : #Laboratoire. Neuf mois de séances inventées, avec les résumés de leurs traces, pour que chaque analyse ait de quoi répondre.
   Aucun lieu réel : le départ est au milieu de l'océan, et le tirage est toujours le même. plus=1 : abonné ; sante=0 : sans accord ; lues=0 : aucune sortie lue. */
import { lireTrace, ResumeTrace } from "../src/core/laboratoire";
import type { TrainingLog } from "../src/core/types";
import { holdAccount } from "../src/data/accords";
import { OWNER, previewState } from "./state";

export const LABO = previewState.route === "Laboratoire" || previewState.params.labo === "1";
const tirage = (graine: number) => () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
const u = tirage(11);
let n = 0;
function seance(recul: number, sport: string, val: number, unit: string, minutes: number, details: Record<string, unknown> = {}): TrainingLog {
  const d = new Date(), id = `labo-${++n}`;
  d.setDate(d.getDate() - recul); d.setHours(8 + (n % 10), 15, 0, 0);
  return { id, client_event_id: id, user_id: OWNER, sport, category: "cardio", val, unit, xp: minutes * 10, date: d.toISOString(), details: { duration: minutes, timezone: "UTC", bio: { rpe: 4 + Math.floor(u() * 4) }, ...details }, revision: 1, syncStatus: "confirmed", created_at: d.toISOString() } as unknown as TrainingLog;
}
/** Deux sorties sur trois sont plates : c'est là que le cœur se compare. */
const cotes = (l: TrainingLog) => Number(String(l.id).slice(5)) % 3 === 0;
function trace(l: TrainingLog, mois: number) {
  const duree = Number(l.details.duration) * 60, base = (l.val * 1000) / duree, seg: number[][] = [], hr: number[] = [];
  let lat = 40, ele = 60, bat = 118;
  for (let s = 0; s <= duree; s += 10) {
    const pente = cotes(l) ? Math.max(0, Math.sin(s / 260)) ** 3 * 0.08 - Math.max(0, Math.sin(s / 260 + Math.PI)) ** 3 * 0.08 : Math.sin(s / 200) * 0.012, v = base * (1 - pente * 3) * (0.98 + u() * 0.04);
    lat += (v * 10) / 111195; ele += v * 10 * pente; bat += (55 + v * 30 + pente * 200 + mois * 1.6 - bat) * 0.12;
    seg.push([Math.round(lat * 1e5), -4000000, s, Math.round(ele * 10)]); hr.push(Math.round(bat));
  }
  return { v: 2, t0: Date.parse(l.date), segs: [seg], hr };
}
const liste: TrainingLog[] = [];
for (let k = 0; LABO && k < 39; k++) {
  const base = k * 7, tours = 60 - k * 0.5;
  for (const j of k % 6 === 4 ? [1] : [1, 3, 6]) { const min = Math.round(38 + u() * 26), v = 11.4 - k * 0.03 + u() * 0.6; liste.push(seance(base + j, "running", Math.round((v * min) / 6) / 10, "km", min)); const l = liste.at(-1)!; l.details.elevation = cotes(l) ? 140 : 25; }
  const series = (kg: number, reps: number) => [0, 1, 2].map(() => ({ weight: Math.round(kg * 2) / 2, reps, rir: 2 }));
  liste.push(seance(base + 2, "muscu_gym", 3000, "kg", 55, { exercises: [{ name: "Développé couché", kind: "weighted", setRows: series(tours, 8) }, { name: "Squat", kind: "weighted", setRows: series(tours + 25, 6) }, { name: "Tractions", kind: "weighted", setRows: series(0, 9) }] }));
  if (k % 2 === 0) liste.push(seance(base + 5, "bouldering", 90, "min", 90, { extras: { grade_system: "Fontainebleau bloc", max_done: k < 10 ? "6b" : "6a", successful_routes: 6 } }));
  if (k % 3 === 0) liste.push(seance(base + 4, "swimming", 1600, "m", 40));
}
export const seancesLabo = liste.sort((a, b) => (a.date < b.date ? 1 : -1));
if (LABO && typeof window !== "undefined") {
  const accord = previewState.params.sante !== "0";
  holdAccount({ id: OWNER, created_at: "2025-01-01T00:00:00Z", user_metadata: accord ? { health_consent: { granted: true, at: "2026-06-01T08:00:00.000Z", version: 1 } } : {} } as unknown as Parameters<typeof holdAccount>[0]);
  const r: Record<string, unknown> = {};
  if (previewState.params.lues !== "0") for (const l of seancesLabo.filter((x) => x.sport === "running")) {
    const lue = lireTrace(trace(l, (Date.now() - Date.parse(l.date)) / (30 * 86_400_000)));
    if (lue) r[String(l.client_event_id)] = ResumeTrace.resumer(lue, { metres: l.val * 1000, vmax: 12 });
  }
  window.localStorage.setItem(`titan.lab-traces.v1:${OWNER}`, JSON.stringify({ r, sans: {} }));
  if (!previewState.params.garde) for (const cle of ["lab", "lab-pending"]) window.localStorage.removeItem(`titan.${cle}.v1:${OWNER}`);
}
/** Une nuit notée par semaine, d'autant meilleure que la semaine a été légère : de quoi voir « Sommeil et ressenti ». Rien d'autre n'est servi. */
export function reponseLabo(nom: string) {
  if (nom !== "titan_lab_state_v1") return null;
  const points = Array.from({ length: 20 }, (_, k) => {
    const lundi = new Date(); lundi.setHours(12, 0, 0, 0); lundi.setDate(lundi.getDate() - ((lundi.getDay() + 6) % 7) - 7 * (k + 1));
    return { week: lundi.toISOString().slice(0, 10), sleep: 2 + ((k * 7) % 4) };
  });
  return { layout: null, revision: 0, points };
}
