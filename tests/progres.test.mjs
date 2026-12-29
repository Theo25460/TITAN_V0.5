// L3 (PRO-03, PRO-05, PRO-12, PRO-13, PRO-14, ACS-02) : ce que les trois vues de Progrès partagent sur le site. Le filtre gardé, la phrase
// de chaque courbe, les courbes elles-mêmes. Les nombres viennent de js/core/reponses.js (tests/reponses.test.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
globalThis.titanIcon = (n, c = "") => `<svg class="t-icon ${c}" data-i="${n}"></svg>`;
const boite = new Map();
globalThis.localStorage = { getItem: (k) => boite.get(k) ?? null, setItem: (k, v) => boite.set(k, String(v)), removeItem: (k) => boite.delete(k) };
require("../js/textes/fr.js");
for (const f of ["base", "commandes", "graphiques"]) require(`../js/ui/${f}.js`);
for (const f of ["core/format", "training-store", "core/effort", "core/sports-catalog", "core/sports", "sport-insights", "core/progress", "core/progression", "core/questions", "core/program-grid", "core/career", "core/reponses"]) require(`../js/${f}.js`);
TitanSports.ensure();
const V = require("../js/app/progres.js");

const NOW = new Date(2026, 11, 23, 20);
const jour = (recul) => { const d = new Date(2026, 11, 23, 12); d.setDate(d.getDate() - recul); return d.toISOString(); };
let n = 0;
const course = (recul, km, min, plus = {}) => ({ id: `c${n++}`, sport: "running", unit: "km", val: km, date: jour(recul), details: { duration: min, ...plus } });
const muscu = (recul, kg) => ({ id: `m${n++}`, sport: "muscu_gym", unit: "kg", val: 1, date: jour(recul), details: { duration: 60, exercises: [{ name: "Squat", setRows: [{ weight: kg, reps: 5 }] }] } });
const yoga = (recul) => ({ id: `y${n++}`, sport: "yoga", unit: "min", val: 40, date: jour(recul), details: { duration: 40, bio: { rpe: 3 } } });
const semaines = (nb, faire) => Array.from({ length: nb }, (_, k) => faire(k * 7 + 1, k)).flat();
const plat = (h) => String(h).replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
const mots = (t) => (plat(t).match(/[\p{L}\p{N}]+(?:[’',.:/][\p{L}\p{N}]+)*/gu) || []).length;
const faits = (logs, o) => TitanReponses.construire(logs, { now: NOW, ...o });
const phrases = (f) => f.reponses.map((r) => plat(V.phrase(r, f).titre));

const REGULIER = [...semaines(12, (r, k) => [course(r, k < 5 ? 10 : 8, k < 5 ? 53 : 46), course(r + 1, k < 5 ? 8 : 5, k < 5 ? 43 : 29), muscu(r + 2, 60 + (12 - k))])];

test("PRO-13 : le titre d'une courbe est la réponse, en douze mots au plus", () => {
  const f = faits(REGULIER, { sport: "running", periode: "3m" });
  const t = phrases(f);
  assert.equal(t[0], "Tu cours plus : 18 km par semaine, contre 13 avant");
  assert.match(t[1], /^Et plus vite : 5:\d\d \/km, contre 5:\d\d avant$/);
  assert.equal(t[2], "Muscu aussi : 11 semaines sur 12");
  for (const sport of [null, "running", "muscu_gym"]) for (const periode of TitanReponses.PERIODES) for (const p of phrases(faits(REGULIER, { sport, periode }))) assert.ok(mots(p) <= 12, `${mots(p)} mots : ${p}`);
});

test("PRO-18 : une baisse se lit en nombres, sans adjectif", () => {
  const moins = semaines(12, (r, k) => [course(r, k < 5 ? 5 : 12, k < 5 ? 32 : 60), course(r + 1, k < 5 ? 4 : 8, 26)]);
  const t = phrases(faits(moins, { sport: "running" }));
  assert.equal(t[0], "9 km par semaine, contre 20 avant");
  assert.ok(t.every((p) => !/moins|lent|baisse|recul|chute|pire|faible/i.test(p)), t.join(" | "));
});

test("sans comparaison possible, la phrase donne la moyenne ou la dernière valeur", () => {
  const t = phrases(faits([course(1, 5, 30), course(8, 10, 55), course(15, 9, 50)], { sport: "running", periode: "4s" }));
  assert.equal(t[0], "9,5 km par semaine en moyenne");
  assert.equal(t[1], "Ton allure : 5:30 /km");
  assert.equal(phrases(faits(REGULIER, { sport: "running", periode: "1a" }))[0].includes("par mois"), true);
});

test("la première semaine donne son total, jamais « 0 km en moyenne »", () => {
  const f = (periode) => phrases(faits([course(0, 5, 30), course(1, 6, 33), course(2, 7, 40)], { sport: "running", periode }))[0];
  assert.equal(f("3m"), "18 km cette semaine");
  assert.equal(f("1a"), "18 km ce mois-ci");
});

test("deux nombres qui s'écrivent pareil ne sont pas une hausse", () => {
  const f = { pas: "semaine", sport: "running", famille: "endurance", forme: "distance" };
  const dit = (recent, avant, mesure = "km") => plat(V.phrase({ id: "volume", forme: "barres", mesure, valeurs: [], moyenne: recent, tendance: { sens: "plus", recent, avant } }, f).titre);
  assert.equal(dit(5.4, 4.6), "Tu cours plus : 5,4 km par semaine, contre 4,6 avant");
  assert.equal(dit(5, 5), "Toujours 5 km par semaine");
});

test("une seule semaine s'accorde au singulier", () => {
  const f = faits([course(1, 8, 44), course(8, 8, 44), course(9, 8, 44), muscu(2, 100)], { sport: "running", periode: "4s" });
  assert.equal(phrases(f).at(-1), "Muscu aussi : 1 semaine sur 2", "le carnet a deux semaines : les deux d'avant ne sont pas des semaines manquées");
});

test("tous les sports : la régularité, le temps par sport, puis le programme", () => {
  const f = faits([...REGULIER, ...semaines(6, (r) => yoga(r + 3))], {});
  assert.equal(phrases(f)[0], "Tu as bougé 12 semaines sur 12");
  assert.equal(phrases(f)[2], "Le plus régulier : Course, 12 semaines sur 12");
  assert.match(phrases(f)[1], /^Course en tête : \d+ % de ton temps$/);
});

test("PRO-14 et ACS-02 : une courbe a un nom, un tableau de valeurs et un bouton pour les voir", () => {
  const f = faits(REGULIER, { sport: "running" });
  const html = V.courbes(f);
  assert.equal((html.match(/<figure/g) || []).length, 3);
  assert.deepEqual([...html.matchAll(/class="gr gr-(\w+)/g)].map((m) => m[1]), ["barres", "ligne", "programme"]);
  assert.equal((html.match(/<table/g) || []).length, 3);
  assert.deepEqual([...html.matchAll(/data-valeurs="(\w+)"/g)].map((m) => m[1]), ["volume", "allure", "programme"]);
  assert.match(html, /<caption>Tu cours plus/);
  const tous = V.courbes(faits(REGULIER, {}));
  assert.deepEqual([...tous.matchAll(/class="gr gr-(\w+)/g)].map((m) => m[1]), ["crete", "parts", "programme"]);
});

test("PRO-07 : les barres partent de zéro, une semaine sans séance reste vide", () => {
  const html = V.courbes(faits(REGULIER, { sport: "running" }));
  assert.match(html, /bottom:0%"><span class="gr-y">0</);
  assert.match(html, /18 km/);
  assert.doesNotMatch(html, /NaN|undefined|null|\{\w+\}/);
});

test("trois repères au plus sous une courbe : des jours, des mois ou des années selon la période", () => {
  const de = (periode, sport = "running") => V.reperes(faits(semaines(60, (r) => course(r, 8, 44)), { sport, periode })).map((r) => r.texte);
  assert.deepEqual(de("4s"), ["30 nov.", "21 déc."]);
  assert.deepEqual(de("3m"), ["oct.", "nov.", "déc."]);
  assert.deepEqual(de("1a"), ["janv.", "juin", "déc."]);
  for (const p of TitanReponses.PERIODES) assert.ok(de(p).length <= 3, p);
});

test("deux mois qui se touchent sous une courbe : le mois presque fini laisse sa place", () => {
  // 12 semaines depuis le lundi 28 septembre : « sept. » et « oct. » étaient à une semaine l'un de l'autre, donc l'un sur l'autre.
  const now = new Date(2026, 11, 16, 20), f = TitanReponses.construire(semaines(20, (r) => course(r + 7, 8, 44)), { now, sport: "running", periode: "3m" });
  assert.equal(f.tranches[0].debut.getMonth(), 8, "la première semaine commence en septembre");
  assert.deepEqual(V.reperes(f).map((r) => r.texte), ["oct.", "nov.", "déc."]);
  for (const r of [V.reperes(f), V.reperes({ ...f, tranches: f.tranches.slice(1) })]) for (let k = 1; k < r.length; k++) assert.ok(r[k].index - r[k - 1].index >= 3, "trois semaines d'écart au moins");
});

test("sous une ligne, deux séances voisines de deux mois ne donnent pas deux noms superposés", () => {
  const le = (m, j) => new Date(2026, m, j, 12);
  const dates = [le(8, 29), le(9, 2), le(9, 9), le(9, 16), le(9, 23), le(9, 30), le(10, 6), le(10, 13), le(10, 20), le(10, 27), le(11, 4), le(11, 11)];
  assert.deepEqual(V.reperesDates(dates).map((r) => r.texte), ["oct.", "nov.", "déc."]);
});

// F39 (changé exprès) : dès la première séance, sa vraie barre et la place des suivantes ; l'exemple reste pour qui n'a rien noté.
test("PRO-05 : trop peu de séances, la vraie barre et ce qu'il manque, au singulier comme au pluriel ; sans séance, un exemple marqué", () => {
  const vide = V.vide(faits([course(2, 5, 30)], { sport: "running" }));
  assert.doesNotMatch(plat(vide), /Exemple/);
  assert.match(plat(vide), /30 min/); assert.equal((vide.match(/class="libre"/g) || []).length, 2, "deux places à remplir");
  assert.match(plat(V.vide(faits([], {}))), /Exemple/);
  assert.match(plat(vide), /Encore 2 séances de course pour ta première courbe/);
  assert.match(plat(V.vide(faits([course(2, 5, 30), course(4, 5, 30)], { sport: "running" }))), /Encore une séance de course pour ta première courbe/);
  assert.match(plat(V.vide(faits([], {}))), /Encore 3 séances pour ta première courbe/);
  assert.equal((vide.match(/<(a|button)\b/g) || []).length, 1, "un bouton");
  // Assez de séances, mais aucune sur la période : on propose la période, pas une séance de plus.
  const ancien = V.vide(faits(semaines(6, (r) => course(r + 200, 8, 44)), { sport: "running", periode: "4s" }));
  assert.match(plat(ancien), /Aucune séance de course sur 4 semaines/);
  assert.match(ancien, /data-periode="tout"/);
});

test("PRO-12 : le sport et la période restent choisis, par compte ; une valeur inconnue revient au départ", () => {
  boite.clear();
  assert.deepEqual(V.lireFiltre("a"), { sport: null, periode: "3m" });
  V.garderFiltre("a", { sport: "running" }); V.garderFiltre("a", { periode: "1a" });
  assert.deepEqual(V.lireFiltre("a"), { sport: "running", periode: "1a" });
  assert.deepEqual(V.lireFiltre("b"), { sport: null, periode: "3m" });
  boite.set("titan_progres_v1:a", '{"sport":"pas-un-sport","periode":"9z"}');
  assert.deepEqual(V.lireFiltre("a"), { sport: null, periode: "3m" });
  boite.set("titan_progres_v1:a", "{");
  assert.deepEqual(V.lireFiltre("a"), { sport: null, periode: "3m" });
  assert.deepEqual(V.lireFiltre("a", "?sport=cycling&periode=tout"), { sport: "cycling", periode: "tout" }, "une adresse passe avant ce qui est gardé");
});

test("les étiquettes : le sport et la période, pleines quand elles filtrent", () => {
  const html = V.etiquettes({ sport: "running", periode: "3m" });
  assert.match(html, /class="puce on"[^>]*data-filtre="sport"/);
  assert.match(plat(html), /^Course 3 mois$/);
  assert.match(html, /aria-haspopup="dialog"/);
  assert.match(plat(V.etiquettes({ sport: null, periode: "tout" })), /^Tous les sports Depuis le début$/);
  assert.doesNotMatch(V.etiquettes({ sport: null, periode: "3m" }, { periode: false }), /data-filtre="periode"/);
});

test("les totaux : quatre chiffres au choix, un zéro ne s'affiche pas d'office, un choix ancien du Profil est repris", () => {
  const f = faits(REGULIER, { sport: "running" });
  assert.deepEqual(V.totauxChoisis(f, null), ["seances", "temps", "distance", "jours"]);
  assert.deepEqual(V.totauxChoisis(faits(REGULIER, { sport: "muscu_gym" }), null), ["seances", "temps", "souleve", "series"]);
  assert.deepEqual(V.totauxChoisis(f, ["jours", "denivele"]), ["jours", "denivele"], "ce que la personne a choisi reste, même à zéro");
  const html = V.totaux(f, ["seances", "temps", "distance", "denivele"]);
  assert.match(plat(html), /24 séances/);
  assert.match(plat(html), /0 m de dénivelé/);
  assert.equal((html.match(/data-total="/g) || []).length, 4);
  boite.clear();
  boite.set("titan_profile_metrics_v13_a", '["time","weeks","sessions"]');
  assert.deepEqual(V.lireTotaux("a"), ["temps", "jours", "seances"], "les trois indicateurs du Profil deviennent le départ");
  V.garderTotaux("a", ["distance", "pas-un-total", "seances", "temps", "jours", "series"]);
  assert.deepEqual(V.lireTotaux("a"), ["distance", "seances", "temps", "jours"]);
  assert.equal(V.lireTotaux("b"), null);
});

test("les valeurs d'une courbe : un tableau visible, la plus récente en haut, une période sans valeur le dit", () => {
  const f = faits(REGULIER, { sport: "running" }), html = V.tableau(f.reponses[0], f);
  assert.match(html, /<table/);
  assert.equal((html.match(/<tr>/g) || []).length, 13);
  assert.match(plat(html), /^\S.*Semaine du 21 déc\. /);
  const programme = V.tableau(f.reponses[2], f);
  assert.match(plat(programme), /Course à pied/);
  assert.match(plat(programme), /Musculation en salle/);
  assert.doesNotMatch(html + programme, /NaN|undefined|null/);
});

test("les courbes de l'écran ne cachent pas un second tableau : leur nom et leur curseur les lisent, le tableau s'ouvre d'un toucher", () => {
  const html = V.courbes(faits(REGULIER, { sport: "running" }), { tableau: false });
  assert.doesNotMatch(html, /class="hors-ecran">/);
  assert.equal((html.match(/class="hors-ecran" hidden><table/g) || []).length, 3, "la bulle du graphique y lit toujours ses valeurs");
  assert.equal((html.match(/type="range"/g) || []).length, 2, "la barre et la ligne se lisent au curseur");
  assert.match(html, /<span class="sp"[^>]*>(?:(?!<\/span>).)*<\/span><div[^>]* role="img" aria-label="Course, 12 semaines sur 12"/, "chaque ligne du programme se lit : le signe du sport, et son nom pour l'oreille");
  const tous = V.courbes(faits(REGULIER, {}), { tableau: false });
  assert.match(tous, /class="parts"(?! aria-hidden)/, "le nom et la valeur de chaque sport sont écrits, donc lus");
});

test("les autres mesures : celles qui ont une valeur, avec leur chiffre et leur adresse", () => {
  const logs = REGULIER.map((l) => ({ ...l })), html = V.autresMesures(logs, { sport: "running", periode: "3m", now: NOW });
  assert.match(html, /href="\/stats\?mesure=distance"/);
  assert.match(plat(html), /Distance/);
  assert.doesNotMatch(html, /mesure=denivele/, "aucun dénivelé noté : pas de ligne vide");
  assert.doesNotMatch(html, /mesure=charge/);
});

test("un nom court ne confond jamais deux sports du même carnet", () => {
  const deux = [...REGULIER, ...semaines(6, (r) => ({ ...muscu(r + 3, 40), sport: "muscu_home" }))];
  const noms = [...V.courbes(faits(deux, {}), { tableau: false }).matchAll(/class="t-etiquette">([^<]+)<\/span><div/g)].map((m) => m[1]);
  assert.deepEqual(noms, ["Course", "Musculation en salle", "Musculation à la maison"]);
});

test("aux deux bouts d'une ligne, l'allure sans son unité ; sous elle, des mois dès que la période en couvre plusieurs", () => {
  const html = V.courbes(faits(REGULIER, { sport: "running" }));
  assert.match(html, /class="gr-fin"[^>]*>5:\d\d</);
  assert.match(html, /class="gr-debut"[^>]*>5:\d\d</);
  assert.match(html, /aria-valuetext="Semaine du 21 déc., 5:\d\d \/km"/, "la valeur lue garde la sienne");
  const ligne = html.slice(html.indexOf("gr-ligne"), html.indexOf("gr-programme"));
  assert.deepEqual([...ligne.slice(ligne.indexOf("gr-x")).matchAll(/%">([^<]+)<\/span>/g)].map((m) => m[1]).slice(0, 3), ["oct.", "nov.", "déc."]);
});

/* ---------- Records (PRO-24, PRO-25, PRO-26) ---------- */
const recordsDe = (logs, sport) => TitanReponses.records(logs, { sport, now: NOW });
test("PRO-25 : chaque marque dit son gain, dans son unité, et depuis quand", () => {
  const { liste } = recordsDe([course(190, 5, 25), course(20, 5, 24.7), course(150, 10, 53), course(3, 10, 51.5), course(80, 14.2, 80), course(2, 15.8, 92)], "running");
  const dit = Object.fromEntries(liste.map((r) => [r.id, plat(V.marque.quandEtGain(r, NOW))]));
  assert.equal(dit["time:running:5"], "3 déc., −18 s depuis juin");
  assert.equal(dit["time:running:10"], "20 déc., −1 min 30 depuis juillet");
  assert.equal(dit["distance:running"], "21 déc., +1,6 km depuis octobre");
  assert.deepEqual(liste.filter((r) => r.valeur !== null).map((r) => plat(V.marque.nom(r))).slice(0, 3), ["5 km", "10 km", "Plus longue distance"]);
  assert.deepEqual([25, 62.24, 180].map((v) => V.marque.ecrire({ kind: "time" }, v)), ["25:00", "1:02:14", "3:00:00"]);
  const seul = recordsDe([course(20, 5, 24.7)], "running").liste.find((r) => r.km === 5);
  assert.equal(plat(V.marque.quandEtGain(seul, NOW)), "premier, 3 déc.");
});

test("PRO-24 : le dernier record dit quand, ce qu'il est, et ce qu'il a battu, en douze mots par phrase", () => {
  const dernier = (logs, sport) => V.marque.dernier(recordsDe(logs, sport).dernier, NOW);
  const d = dernier([course(80, 14.2, 80), course(3, 15.8, 92)], "running");
  assert.equal(plat(d.quand), "Nouveau, dimanche");
  // F39 (changé exprès) : ce que la marque est, puis son gain en plus petit, sur deux lignes.
  assert.deepEqual([plat(d.nom), plat(d.suite)], ["Plus longue distance", "+1,6 km. Avant : 14,2 km en octobre."]);
  assert.equal(plat(dernier([course(80, 14.2, 80), course(0, 15.8, 92)], "running").quand), "Nouveau, aujourd’hui");
  assert.equal(plat(dernier([course(80, 14.2, 80), course(30, 15.8, 92)], "running").quand), "Dernier record, 23 nov.");
  for (const p of d.suite.split(/(?<=\.) /)) assert.ok(mots(p) <= 12, p);
  const charge = dernier([muscu(40, 80), muscu(3, 82.5)], "muscu_gym"); assert.match(plat(charge.nom), /Squat/); assert.equal(plat(charge.suite), "+2,5 kg. Avant : 80 kg le 13 nov.");
});

test("le premier du mois s'écrit « 1er »", () => {
  const now = new Date(2026, 5, 24, 20), f = TitanReponses.construire([course(0, 8, 45)].map((l) => ({ ...l, date: new Date(2026, 5, 23, 12).toISOString() })), { now, sport: "running", periode: "4s" });
  assert.deepEqual(V.reperes(f).map((r) => r.texte), ["1er juin", "22 juin"]);
  assert.match(V.marque.jourLong(new Date(2026, 5, 1, 12)), /^1er juin 2026$/);
  assert.match(V.marque.jourLong(new Date(2026, 5, 11, 12)), /^11 juin 2026$/);
  require("../js/app/moment.js"); require("../js/app/fiche.js");
  assert.deepEqual([1, 21].map((j) => TitanFiche.jour(new Date(2026, 5, j, 12), new Date(2026, 5, 28))), ["Lundi 1er", "Dimanche 21"]);
});

test("« de » ou « d’ » : une voyelle ou un h muet, jamais un y ni un h aspiré", () => {
  const dit = (nom) => V.de(nom);
  for (const nom of ["Yoga", "HIIT", "Hyrox", "Handball", "Hockey sur glace", "Handbike", "Hip-hop", "Hapkido", "Highland games", "Hurling", "Course à pied"]) assert.match(dit(nom), /^de /, nom);
  for (const nom of ["Escalade", "Aviron", "Haltérophilie", "Équitation", "Ultimate"]) assert.match(dit(nom), /^d’/, nom);
});

test("une période plus longue que le programme nomme ses vingt-six semaines", () => {
  const long = semaines(60, (r) => course(r, 8, 44));
  assert.equal(phrases(faits(long, { periode: "1a" })).at(-1), "Le plus régulier : Course, 26 semaines sur les 26 dernières");
  assert.equal(phrases(faits(long, { periode: "6m" })).at(-1), "Le plus régulier : Course, 26 semaines sur 26");
});

test("F38 : « Autres mesures » dit sur quoi elle compte, la semaine en cours comprise, à chaque période", () => {
  const dit = (periode) => plat(V.autresMesures(REGULIER, { sport: "", periode, now: NOW }).match(/<p[^>]*data-compte[^>]*>(.*?)<\/p>/)?.[1] || "");
  assert.deepEqual(["4s", "3m", "6m", "1a", "tout"].map(dit), ["4 semaines, celle en cours comprise", "12 semaines, celle en cours comprise", "26 semaines, celle en cours comprise", "12 mois, celui en cours compris", "Depuis le début"]);
});
