/* L4 : les mots d'un objectif et d'une séance prévue (ACC-21, PLA-02, PLA-09). Les mêmes phrases que js/app/objectif.js et
   js/app/prevoir-seance.js, écrites dans la langue de l'application. */
import type { EtatObjectif } from "../src/core/planning";
import type { TrainingLog } from "../src/core/types";
import { setLocaleForTests } from "../src/i18n";
import { reste, resteConcret, valeur } from "../src/lib/objectifPhrases";
import { depart, detailPrevue, habituelle, jourLong, mesureDite, mesures, nomPrevue, phrasePoser, septSports, verifier } from "../src/lib/prevoir";

const plat = (s: string) => s.replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "");
const etat = (e: Partial<EtatObjectif>) => ({ etat: "encours", mesure: "distance", valeur: 72, cible: 100, part: 0.72, reste: 28, jours: 8, seances: 3, tenable: true, ...e }) as EtatObjectif;
const jour = (recul: number) => new Date(Date.now() - recul * 86_400_000).toISOString();
const log = (sport: string, recul: number, km: number | null, minutes: number) => ({ id: `${sport}${recul}`, sport, unit: km ? "km" : "min", val: km ?? minutes, date: jour(recul), details: { duration: minutes } }) as unknown as TrainingLog;
beforeEach(() => setLocaleForTests("fr"));

test("F20 : le dernier jour, ou quand le reste n'est plus raisonnable, la phrase dit seulement où on en est, dans les trois langues", () => {
  const dites = (e: EtatObjectif) => [plat(resteConcret(e)), plat(reste(e)), plat(reste(e, { seul: true }))];
  expect(dites(etat({ valeur: 354, reste: 26, jours: 1 }))).toEqual(["Dernier jour. 354 km parcourus.", "Dernier jour, 354 km parcourus", "Dernier jour"]);
  expect(dites(etat({ jours: 3, tenable: false, seances: null }))).toEqual(["Encore 3 jours. 72 km parcourus.", "Encore 3 jours, 72 km parcourus", "Encore 3 jours"]);
  expect(["distance", "minutes", "days", "sessions"].map((mesure) => plat(resteConcret(etat({ mesure, valeur: 1, jours: 1 } as Partial<EtatObjectif>))))).toEqual(["Dernier jour. 1 km parcouru.", "Dernier jour. 1 min de sport.", "Dernier jour. 1 jour actif.", "Dernier jour. 1 séance faite."]);
  setLocaleForTests("en");
  expect(plat(resteConcret(etat({ valeur: 354, jours: 1 })))).toBe("Last day. 354 km covered.");
  setLocaleForTests("de");
  expect(plat(resteConcret(etat({ valeur: 354, jours: 1 })))).toBe("Letzter Tag. 354 km geschafft.");
});

test("ACC-21, PLA-09 : ce qui est fait, ce qu'il reste, en combien de séances", () => {
  expect(plat(reste(etat({})))).toBe("72 km, encore 28 en 8 jours");
  expect(plat(reste(etat({}), { seul: true }))).toBe("Encore 28 km en 8 jours");
  expect(plat(resteConcret(etat({})))).toBe("Encore 28 km en 8 jours : 3 séances comme d’habitude.");
  expect(plat(resteConcret(etat({ seances: null })))).toBe("Encore 28 km en 8 jours.");
  expect(plat(reste(etat({ mesure: "minutes", valeur: 200, reste: 100 })))).toBe("3 h 20, encore 1 h 40 en 8 jours");
  expect(plat(valeur("distance", 0))).toBe("0 km");
  expect(plat(valeur("days", 1))).toBe("1 jour");
});

test("PLA-02 : trois durées autour de l'habitude, deux distances pour un sport qui se compte en kilomètres", () => {
  const logs = [log("running", 2, 10, 52), log("running", 5, 10, 48), log("running", 9, 8, 45), log("muscu_gym", 1, null, 70)];
  expect(mesures("running", logs).map((m) => plat(m.libelle))).toEqual(["30 min", "45 min", "1 h", "10 km", "15 km"]);
  expect(plat(habituelle(mesures("running", logs)).libelle)).toBe("45 min");
  expect(mesures("muscu_gym", logs).map((m) => plat(m.libelle))).toEqual(["1 h", "1 h 15", "1 h 30"]);
  expect(mesures("yoga", []).map((m) => m.minutes)).toEqual([30, 45, 60]);
});

test("PLA-11 : la feuille part du sport le plus récent, avec la durée d'habitude ; une séance prévue garde la sienne", () => {
  const logs = [log("muscu_gym", 1, null, 60), log("running", 2, 10, 52)];
  expect(depart({ jour: "2026-12-24", logs, favoris: [] })).toMatchObject({ jour: "2026-12-24", sport: "muscu_gym", minutes: 60, km: null, autre: false });
  expect(depart({ jour: "2026-12-24", logs, favoris: [], prevue: { sport: "running", minutes: null, km: 12, note: "Sortie longue" } })).toMatchObject({ sport: "running", minutes: null, km: 12, note: "Sortie longue", autre: true });
  expect(septSports("judo", { logs, favoris: ["yoga"] }).slice(0, 2)).toEqual(["judo", "yoga"]);
  expect(septSports("", { logs, favoris: [] })).toHaveLength(7);
});

test("les mots : le bouton dit ce qu'il fait, la séance dit son nom puis sa mesure", () => {
  expect(plat(phrasePoser({ sport: "running", minutes: 45, km: null }))).toBe("Prévoir 45 min de course");
  expect(plat(phrasePoser({ sport: "escalade_inconnue", minutes: 45, km: null }))).toBe("Prévoir une séance");
  expect(plat(phrasePoser({ sport: "running", minutes: null, km: null }))).toBe("Prévoir : Course");
  expect(plat(mesureDite({ minutes: 45, km: 8 }))).toBe("8 km");
  expect(plat(nomPrevue({ sport: "running", minutes: 45, km: null, note: "" }))).toBe("Course à pied");
  expect(plat(detailPrevue({ sport: "running", minutes: 45, km: null, note: "Fractionné" }))).toBe("45 min, course à pied");
  expect(plat(jourLong("2027-01-01"))).toBe("vendredi 1er janvier");
  setLocaleForTests("en");
  expect(plat(phrasePoser({ sport: "running", minutes: 45, km: null }))).toMatch(/^Plan 45 min of /);
  setLocaleForTests("de");
  expect(plat(phrasePoser({ sport: "running", minutes: 45, km: null }))).toMatch(/^45 Min\.? \S.* planen$/);
});

test("une réponse refusée dit laquelle", () => {
  const v = { sport: "running", minutes: 45, km: null, jour: "2026-12-24", autre: true };
  expect(verifier(v, "2026-12-24")).toBeNull();
  expect(verifier({ ...v, minutes: 900 }, "2026-12-24")?.champ).toBe("minutes");
  expect(verifier({ ...v, minutes: null, km: 0 }, "2026-12-24")?.champ).toBe("km");
  expect(verifier({ ...v, jour: "2026-12-23" }, "2026-12-24")?.champ).toBe("jour");
  expect(verifier({ ...v, sport: "" }, "2026-12-24")?.champ).toBe("sport");
  expect(plat(verifier({ ...v, minutes: NaN }, "2026-12-24")!.phrase)).toBe("Une durée entre 5 et 600 minutes.");
});
