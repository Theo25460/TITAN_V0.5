/* N2 : une séance sans modèle s'envoie exactement comme avant, sport par sport, champ par champ. L'empreinte ci-dessous vient du code d'avant
   N2 (b0bf15d6) : elle ne change que si une version publiée doit envoyer autre chose. */
import { createHash } from "node:crypto";
import { Sports } from "../src/core";
import { buildSession, freshDraft, toPayload, type SessionDraft } from "../src/core/session";

const NOW = new Date("2026-12-20T18:30:00Z");
/** Une séance remplie, puis la même sans durée ni distance : les deux chemins de chaque forme. */
export function rempli(sport: string, plein = true): SessionDraft {
  const d = freshDraft(sport, NOW), form = Sports.formOf(sport);
  const serie = (weight: string, reps: string, seconds = "") => ({ weight, reps, seconds, rir: reps ? "2" : "" });
  Object.assign(d, { rpe: 6, note: "Test", ...(plein ? { durM: "42", durS: "30" } : {}) });
  if (form === "distance") Object.assign(d, { distance: "8,2", durM: "42" });
  if (form === "swim") Object.assign(d, { meters: "1500" });
  if (form === "practice") d.value = "3";
  if (form === "strength") d.exercises = [{ name: "Squat", variant: "", kind: "weighted", sets: [serie("60", "8"), serie("62,5", "6"), serie("", "")] }, { name: "Presse", variant: "Une jambe", kind: "weighted", sets: [serie("100", "10")] }];
  if (form === "bodyweight") d.exercises = [{ name: "Pompes", variant: "", kind: "bodyweight", sets: [serie("", "12"), serie("5", "8")] }, { name: "Planche", variant: "", kind: "hold", sets: [serie("", "", "45")] }];
  if (form === "climbing") d.climbing = { ...d.climbing, attempts: "9", successes: "6", best: "6A" };
  return d;
}
const envoi = (d: SessionDraft) => { const b = buildSession(d, NOW); return b.errors.length ? { errors: b.errors } : toPayload(b, d.sport, "00000000-0000-4000-8000-000000000001", "Europe/Paris", false, NOW.getTime()); };
export const tous = () => Sports.all().map((s) => s.id).sort();
export const empreinte = (lignes: unknown[]) => createHash("sha256").update(JSON.stringify(lignes)).digest("hex");

test("les 260 sports envoient ce qu'ils envoyaient avant les modèles", () => {
  const ids = tous();
  expect(ids).toHaveLength(260);
  // F2 : hors de la piscine, « 25 m » n'est plus coché d'avance. Rien d'autre ne change : avec ce choix remis, l'empreinte est la même.
  const enPiscine = (d: SessionDraft): SessionDraft => (Sports.formOf(d.sport) === "swim" ? { ...d, pool: "25" } : d);
  // Remplie, une séance est toujours envoyée : l'empreinte compare des envois, pas des refus.
  expect(ids.filter((id) => "errors" in envoi(rempli(id)))).toEqual([]);
  expect(empreinte(ids.flatMap((id) => [envoi(enPiscine(rempli(id))), envoi(enPiscine(rempli(id, false)))]))).toBe("872a57dcdd5185373ef29279023fb456764653b297e733f1de913ade0ccf0bb8");
  const bassins = ids.filter((id) => Sports.formOf(id) === "swim").map((id) => [id, freshDraft(id, NOW).pool]);
  expect(bassins).toEqual([["finswimming", "25"], ["open_water_swimming", "open"], ["para_swimming", "25"], ["swimming", "25"]]);
});
