/* L3 (PRO-08, PRO-12, PRO-13, PRO-18, PRO-31) : la phrase de chaque courbe et le filtre gardé, dans l'application. Les nombres viennent du
   module commun (tests/reponses.test.mjs) ; les mêmes cas sont essayés sur le site (tests/progres.test.mjs). */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { join } from "path";
import { Reponses, type Faits, type Periode } from "../src/core/reponses";
import type { TrainingLog } from "../src/core/types";
import { CATALOGS } from "../src/i18n/messages";
import { formatDate, setLocaleForTests } from "../src/i18n";
import { choisirFiltre, filtreKey, lireFiltre, oublierFiltres } from "../src/lib/progresFiltre";
import { correspond, jourSeance } from "../src/lib/ligneSeance";
import { deSport, ecrireValeur, jourLong, jourMois, libelles, phrase, phraseManque, phraseMesure, reperes, reperesDates, sansUnite, traits } from "../src/lib/progresPhrases";

const NOW = new Date(2026, 11, 23, 20);
const jour = (recul: number) => { const d = new Date(2026, 11, 23, 12); d.setDate(d.getDate() - recul); return d.toISOString(); };
let n = 0;
const log = (l: object) => l as unknown as TrainingLog;
const course = (recul: number, km: number, min: number) => log({ id: `c${n++}`, sport: "running", unit: "km", val: km, date: jour(recul), details: { duration: min } });
const muscu = (recul: number, kg: number) => log({ id: `m${n++}`, sport: "muscu_gym", unit: "kg", val: 1, date: jour(recul), details: { duration: 60, exercises: [{ name: "Squat", setRows: [{ weight: kg, reps: 5 }] }] } });
const yoga = (recul: number) => log({ id: `y${n++}`, sport: "yoga", unit: "min", val: 40, date: jour(recul), details: { duration: 40, bio: { rpe: 3 } } });
const semaines = (nb: number, faire: (r: number, k: number) => TrainingLog | TrainingLog[]) => Array.from({ length: nb }, (_, k) => faire(k * 7 + 1, k)).flat();
const plat = (s: string) => s.replace(/[  ]/g, " ").replace(/⁠/g, "");
const mots = (s: string) => (plat(s).match(/[\p{L}\p{N}]+(?:[’',.:/][\p{L}\p{N}]+)*/gu) || []).length;
const faits = (logs: TrainingLog[], o: { sport?: string | null; periode?: Periode } = {}) => Reponses.construire(logs, { now: NOW, ...o });
const phrases = (f: Faits) => f.reponses.map((r) => plat(phrase(r, f).titre));
const REGULIER = semaines(12, (r, k) => [course(r, k < 5 ? 10 : 8, k < 5 ? 53 : 46), course(r + 1, k < 5 ? 8 : 5, k < 5 ? 43 : 29), muscu(r + 2, 60 + (12 - k))]);

beforeEach(() => setLocaleForTests("fr"));

test("PRO-13 : le titre d'une courbe est la réponse, comme sur le site", () => {
  const t = phrases(faits(REGULIER, { sport: "running", periode: "3m" }));
  expect(t[0]).toBe("Tu cours plus : 18 km par semaine, contre 13 avant");
  expect(t[1]).toMatch(/^Et plus vite : 5:\d\d \/km, contre 5:\d\d avant$/);
  expect(t[2]).toBe("Muscu aussi : 11 semaines sur 12");
  const tous = phrases(faits([...REGULIER, ...semaines(6, (r) => yoga(r + 3))]));
  expect(tous[0]).toBe("Tu as bougé 12 semaines sur 12");
  expect(tous[1]).toMatch(/^\S.* en tête : \d+ % de ton temps$/);
  expect(tous[2]).toBe("Le plus régulier : Course, 12 semaines sur 12");
});

test("PRO-08 et PRO-13 : douze mots au plus dans les trois langues, et jamais une accolade", () => {
  const logs = [...REGULIER, ...semaines(8, (r) => yoga(r + 3))];
  for (const langue of ["fr", "en", "de"] as const) {
    setLocaleForTests(langue);
    for (const sport of [null, "running", "muscu_gym", "yoga"]) for (const periode of Reponses.PERIODES) {
      const f = faits(logs, { sport, periode });
      for (const r of f.reponses) {
        const { titre, detail } = phrase(r, f);
        expect(`${langue} ${mots(titre) <= 12 && mots(detail) <= 12 ? "" : `trop long : ${titre} ${detail}`}`).toBe(`${langue} `);
        expect(`${titre}${detail}${reperes(f).map((m) => m.text)}${libelles(f)}`).not.toMatch(/[{}]|NaN|undefined|null/);
      }
    }
  }
});

test("PRO-18 : une baisse se lit en nombres, sans adjectif, dans les trois langues", () => {
  const moins = semaines(12, (r, k) => [course(r, k < 5 ? 5 : 12, k < 5 ? 32 : 60), course(r + 1, k < 5 ? 4 : 8, 26)]);
  expect(phrases(faits(moins, { sport: "running" }))[0]).toBe("9 km par semaine, contre 20 avant");
  for (const [langue, juge] of [["fr", /moins|lent|baisse|recul|chute|pire|faible/i], ["en", /less|slow|drop|down|worse|weak|fewer/i], ["de", /weniger|langsam|sink|schlecht|schwäch/i]] as const) {
    setLocaleForTests(langue);
    for (const p of phrases(faits(moins, { sport: "running" }))) expect(p).not.toMatch(juge);
  }
});

test("sans comparaison possible, la phrase donne la moyenne ou la dernière valeur", () => {
  const t = phrases(faits([course(1, 5, 30), course(8, 10, 55), course(15, 9, 50)], { sport: "running", periode: "4s" }));
  expect(t.slice(0, 2)).toEqual(["9,5 km par semaine en moyenne", "Ton allure : 5:30 /km"]);
  expect(phrases(faits(REGULIER, { sport: "running", periode: "1a" }))[0]).toContain("par mois");
});

test("trois repères au plus sous une courbe : des jours, des mois ou des années selon la période", () => {
  const de = (periode: Periode) => reperes(faits(semaines(60, (r) => course(r, 8, 44)), { sport: "running", periode })).map((m) => plat(m.text));
  expect(de("4s")).toEqual(["30 nov.", "21 déc."]);
  expect(de("3m")).toEqual(["oct.", "nov.", "déc."]);
  expect(de("1a")).toEqual(["janv.", "juin", "déc."]);
  for (const p of Reponses.PERIODES) expect(de(p).length).toBeLessThanOrEqual(3);
});

test("deux mois qui se touchent sous une courbe : le mois presque fini laisse sa place", () => {
  const f = Reponses.construire(semaines(20, (r) => course(r + 7, 8, 44)), { now: new Date(2026, 11, 16, 20), sport: "running", periode: "3m" });
  expect(f.tranches[0].debut.getMonth()).toBe(8);
  expect(reperes(f).map((m) => plat(m.text))).toEqual(["oct.", "nov.", "déc."]);
  const dates = [[8, 29], [9, 2], [9, 9], [9, 16], [9, 23], [9, 30], [10, 6], [10, 13], [10, 20], [10, 27], [11, 4], [11, 11]].map(([m, j]) => new Date(2026, m, j, 12));
  expect(reperesDates(dates).map((m) => plat(m.text))).toEqual(["oct.", "nov.", "déc."]);
});

test("une ligne donne sa valeur à chaque séance, et son texte propre quand elle en a un", () => {
  const f = faits(REGULIER, { sport: "running" }), allure = f.reponses[1];
  if (allure.forme !== "ligne") throw new Error("une ligne est attendue");
  const t = traits(allure);
  expect(t.labels).toHaveLength(allure.valeurs.length);
  expect(t.texts[0]).toMatch(/^\d:\d\d.\/km$/);
  expect(t.marks.length).toBeGreaterThan(1);
  expect(["5:33 /km", "102,5 kg", "34 reps", "1:52 /100 m", "6B", "1 h 30", "3, facile"].map(sansUnite)).toEqual(["5:33", "102,5", "34", "1:52", "6B", "1 h 30", "3, facile"]);
  expect(plat(ecrireValeur("sur10", 3))).toBe("3, facile");
  expect(plat(ecrireValeur("min", 0))).toBe("0 min");
  setLocaleForTests("de");
  expect(plat(ecrireValeur("min", 90))).toBe("1 Std. 30 Min.");
  expect(plat(ecrireValeur("min", 0))).toBe("0 Min.");
});

test("trop peu de séances : ce qu'il manque, au singulier comme au pluriel ; une période vide le dit autrement", () => {
  expect(plat(phraseManque(faits([course(2, 5, 30)], { sport: "running" })))).toBe("Encore 2 séances de course à pied pour ta première courbe");
  expect(plat(phraseManque(faits([course(2, 5, 30), course(4, 5, 30)], { sport: "running" })))).toBe("Encore une séance de course à pied pour ta première courbe");
  expect(plat(phraseManque(faits([])))).toBe("Encore 3 séances pour ta première courbe");
  expect(plat(phraseManque(faits(semaines(6, (r) => course(r + 200, 8, 44)), { sport: "running", periode: "4s" })))).toBe("Aucune séance de course à pied sur 4 semaines");
  setLocaleForTests("en");
  expect(phraseManque(faits([course(2, 5, 30)], { sport: "running" }))).toBe("2 more sessions of running for your first chart");
  setLocaleForTests("de");
  expect(phraseManque(faits([course(2, 5, 30)], { sport: "running" }))).toMatch(/^Noch 2 Einheiten/);
});

test("PRO-12 : le sport et la période restent choisis, par compte ; une valeur inconnue revient au départ", async () => {
  oublierFiltres();
  await AsyncStorage.clear();
  expect(await lireFiltre("a")).toEqual({ sport: null, periode: "3m" });
  choisirFiltre("a", { sport: "running" });
  choisirFiltre("a", { periode: "1a" });
  expect(await lireFiltre("a")).toEqual({ sport: "running", periode: "1a" });
  expect(await lireFiltre("b")).toEqual({ sport: null, periode: "3m" });
  oublierFiltres(); // l'application a été fermée
  expect(await lireFiltre("a")).toEqual({ sport: "running", periode: "1a" });
  oublierFiltres();
  await AsyncStorage.setItem(filtreKey("a"), '{"sport":"pas-un-sport","periode":"9z"}');
  expect(await lireFiltre("a")).toEqual({ sport: null, periode: "3m" });
  oublierFiltres();
  await AsyncStorage.setItem(filtreKey("a"), "{");
  expect(await lireFiltre("a")).toEqual({ sport: null, periode: "3m" });
});

test("un choix fait pendant la lecture du filtre gardé l'emporte", async () => {
  oublierFiltres();
  await AsyncStorage.setItem(filtreKey("a"), '{"sport":"cycling","periode":"1a"}');
  const lecture = lireFiltre("a");
  choisirFiltre("a", { sport: "running" });
  expect(await lecture).toEqual({ sport: "running", periode: "1a" });
});

test("l'application dit les mêmes phrases que le site", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require(join(__dirname, "../../js/textes/fr.js"));
  const site = (globalThis as unknown as { TITAN_TEXTES: { progres: object } }).TITAN_TEXTES.progres;
  const ecarts: string[] = [];
  const lire = (objet: object, chemin: string) => {
    for (const [cle, v] of Object.entries(objet)) {
      const ici = `${chemin}.${cle}`, natif = CATALOGS.fr[ici];
      if (typeof v === "string") { if (natif !== undefined && natif !== v) ecarts.push(`${ici} : « ${JSON.stringify(natif)} », et sur le site « ${v} »`); }
      else if (v && typeof v === "object" && "un" in v) {
        const { un, plusieurs } = v as { un: string; plusieurs: string }, meme = { one: un.replace("{n}", "{count}"), other: plusieurs.replace("{n}", "{count}") };
        if (natif !== undefined && JSON.stringify(natif) !== JSON.stringify(meme)) ecarts.push(ici);
      } else lire(v as object, ici);
    }
  };
  lire(site, "progres");
  expect(ecarts).toEqual([]);
  expect(CATALOGS.fr["progres.plus"]).toBeDefined();
});

test("PRO-22 : une séance ne parle jamais de serveur, dans aucune langue", () => {
  const { entry, common, progres } = { entry: require("../src/i18n/messages/entry"), common: require("../src/i18n/messages/common"), progres: require("../src/i18n/messages/progres") };
  const dits: string[] = [];
  const lire = (o: unknown, cle = "") => { if (typeof o === "string") dits.push(`${cle} ${o}`); else if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) lire(v, /^(one|other)$/.test(k) ? cle : k); };
  [entry, common, progres].forEach((m) => lire(m));
  const vus = dits.filter((d) => /^(entry\.|progres\.|common\.error\.(patchInvalid|trainingRejected) )/.test(d));
  expect(vus.length).toBeGreaterThan(300);
  expect(vus.filter((d) => /serveur|\bserver\b|officiel|\bofficial\b|offiziell/i.test(d))).toEqual([]);
});

test("le premier du mois s'écrit « 1er »", () => {
  expect(jourMois(new Date(2026, 5, 1, 12))).toBe("1er juin");
  expect(jourMois(new Date(2026, 5, 22, 12))).toBe("22 juin");
  expect(plat(jourLong(new Date(2026, 5, 1, 12)))).toBe("1er juin 2026");
  expect([1, 21].map((j) => plat(jourSeance(new Date(2026, 5, j, 12).toISOString(), new Date(2026, 5, 28))))).toEqual(["Lundi 1er", "Dimanche 21"]);
  setLocaleForTests("en");
  expect(jourSeance(new Date(2026, 5, 1, 12).toISOString(), new Date(2026, 5, 28))).not.toMatch(/1er/);
});

test("F38 : en anglais, le jour de la semaine passe devant son numéro, quel que soit l'anglais du téléphone", () => {
  const jour = new Date(2026, 11, 25, 12), dit = (tag: string) => formatDate(jour, { weekday: "long", day: "numeric" }, tag);
  expect([dit("en-US"), dit("en-GB"), dit("de-DE"), dit("fr-FR")]).toEqual(["Friday 25", "Friday 25", "Freitag, 25.", "vendredi 25"]);
  setLocaleForTests("en");
  expect(jourSeance(jour, new Date(2026, 11, 28))).toBe("Friday 25");
});

test("la première semaine donne son total, jamais « 0 km en moyenne »", () => {
  const trois = [course(0, 5, 30), course(1, 6, 33), course(2, 7, 40)];
  const dit = (periode: Periode) => phrases(faits(trois, { sport: "running", periode }))[0];
  expect(dit("3m")).toBe("18 km cette semaine");
  expect(dit("1a")).toBe("18 km ce mois-ci");
  expect(plat(phraseMesure(Reponses.mesure(trois, "seances", { periode: "3m", now: NOW })!))).toBe("3 séances cette semaine");
  setLocaleForTests("en"); expect(dit("3m")).toBe("18 km this week");
  setLocaleForTests("de"); expect(dit("3m")).toBe("18 km diese Woche");
});

test("deux nombres qui s'écrivent pareil ne sont pas une hausse", () => {
  const f = { pas: "semaine", sport: "running", famille: "endurance", forme: "distance" } as unknown as Faits;
  const barres = (recent: number, avant: number, mesure = "km") => ({ id: "volume", forme: "barres", mesure, valeurs: [], moyenne: recent, tendance: { sens: "plus", recent, avant }, pas: "semaine", tranches: [] }) as never;
  expect(plat(phrase(barres(5.4, 4.6), f).titre)).toBe("Tu cours plus : 5,4 km par semaine, contre 4,6 avant");
  expect(plat(phrase(barres(5, 5), f).titre)).toBe("Toujours 5 km par semaine");
  expect(plat(phraseMesure(barres(3, 3, "seances")))).toBe("Toujours 3 séances par semaine");
});

test("une seule semaine s'accorde au singulier, dans les trois langues", () => {
  const f = faits([course(1, 8, 44), course(8, 8, 44), course(9, 8, 44), yoga(2)], { sport: "running", periode: "4s" });
  expect(phrases(f).at(-1)).toBe("Yoga aussi : 1 semaine sur 2");
  setLocaleForTests("en"); expect(phrases(f).at(-1)).toBe("Yoga too: 1 week out of 2");
  setLocaleForTests("de"); expect(phrases(f).at(-1)).toBe("Auch Yoga: 1 Woche von 2");
});

test("« de » ou « d’ » : une voyelle ou un h muet, jamais un y ni un h aspiré", () => {
  const { Sports } = jest.requireActual("../src/core");
  const tous = Object.keys((globalThis as unknown as { SPORTS_CONFIG: object }).SPORTS_CONFIG).map((id) => [Sports.label(id), deSport(id)] as [string, string]);
  const h = tous.filter(([nom]) => /^[hy]/i.test(nom));
  expect(h.length).toBeGreaterThan(8);
  for (const [nom, dit] of h) expect(`${nom} :${dit}`).toMatch(/^Halt/.test(nom) ? / d’/ : / de /);
  for (const [nom, dit] of tous.filter(([x]) => /^[aeiouéè]/i.test(x))) expect(`${nom} :${dit}`).toMatch(/ d’/);
});

test("un exercice connu porte le nom de la langue, à l'écran comme dans la recherche", () => {
  const banc = (recul: number, kg: number) => log({ id: `d${n++}`, sport: "muscu_gym", unit: "kg", val: 1, date: jour(recul), details: { duration: 60, exercises: [{ name: "Développé couché", setRows: [{ weight: kg, reps: 5 }] }] } });
  const logs = semaines(8, (r, k) => banc(r, k < 4 ? 77.5 : 72.5));
  setLocaleForTests("en");
  expect(phrases(faits(logs, { sport: "muscu_gym" }))[0]).toMatch(/^Bench press: /);
  expect(correspond(logs[0], "bench")).toBe(true);
  expect(correspond(logs[0], "développé")).toBe(true);
});

test("une période plus longue que la grille nomme ses vingt-six semaines, dans les trois langues", () => {
  const f = Reponses.construire(semaines(60, (r) => course(r, 8, 44)), { now: NOW, periode: "1a" });
  expect(phrases(f).at(-1)).toBe("Le plus régulier : Course, 26 semaines sur les 26 dernières");
  setLocaleForTests("en"); expect(phrases(f).at(-1)).toMatch(/26 weeks out of the last 26$/);
  setLocaleForTests("de"); expect(phrases(f).at(-1)).toMatch(/26 Wochen von den letzten 26$/);
});
