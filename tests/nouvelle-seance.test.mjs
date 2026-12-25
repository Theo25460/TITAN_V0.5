// L2 (SEA-01, SEA-02, SEA-26 à SEA-28) : « Nouvelle séance ». Refaire d'abord, huit sports, tous les autres par la recherche, un fichier.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const ROOT = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(ROOT + p, "utf8");
globalThis.titanIcon = (n, c = "") => `<svg class="t-icon ${c}" data-i="${n}"></svg>`;
globalThis.window = globalThis;
require("../js/textes/fr.js");
Object.assign(globalThis.TitanUI = globalThis.TitanUI || {}, require("../js/ui/base.js"), require("../js/ui/commandes.js"));
vm.runInThisContext(read("js/core/sports-catalog.js"));
vm.runInThisContext(read("js/core/sports.js"));
globalThis.TitanFormat = require("../js/core/format.js");
vm.runInThisContext(read("js/training-store.js"));
globalThis.TitanEffort = require("../js/core/effort.js");
globalThis.TitanProgress = require("../js/core/progress.js");
TitanSports.ensure();
const N = require("../js/app/nouvelle-seance.js");

const now = Date.parse("2026-12-24T12:00:00Z");
const log = (sport, jours, val, minutes, plus = {}) => ({ id: `${sport}-${jours}`, sport, unit: "km", val, date: new Date(now - jours * 86400000).toISOString(), details: { duration: minutes }, ...plus });
const muscu = (jours, n = 5) => log("muscu_gym", jours, 4200, 60, { unit: "kg", details: { duration: 60, exercises: Array.from({ length: n }, (_, i) => ({ name: `E${i}`, setRows: [{ weight: 40, reps: 8 }] })) } });
const routine = { id: "r1", label: "Haut du corps", exercises: [1, 2, 3, 4, 5].map((i) => ({ name: `E${i}`, setRows: [{ weight: 40, reps: 8 }] })) };
const plat = (html) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

test("SEA-02 : « Refaire » propose les sports les plus fréquents des huit dernières semaines, chacun avec sa dernière séance", () => {
  const logs = [log("trail", 1, 12, 90), log("running", 2, 8, 45), log("running", 5, 10, 58), muscu(3), muscu(6), muscu(9), log("cycling", 80, 40, 100)];
  const r = N.aRefaire({ logs, now });
  assert.deepEqual(r.map((x) => x.sport), ["muscu_gym", "running", "trail"]);
  assert.deepEqual(r.map((x) => x.log), ["muscu_gym-3", "running-2", "trail-1"]);
  assert.equal(r[1].nom, "Course");
  assert.equal(r[1].detail.replace(/\s/g, " "), "8 km, 45 min");
  assert.equal(r[0].detail.replace(/\s/g, " "), "5 exercices");
});

test("SEA-02 : une routine a toujours sa place, et une longue pause ne vide pas « Refaire »", () => {
  const logs = [log("running", 2, 8, 45), log("trail", 3, 12, 90), log("cycling", 4, 40, 100)];
  const r = N.aRefaire({ logs, routines: [routine], now });
  assert.deepEqual(r.map((x) => x.routine || x.sport), ["running", "trail", "r1"]);
  assert.equal(r[2].nom, "Haut du corps");
  assert.deepEqual(N.aRefaire({ logs: [log("running", 200, 8, 45), log("trail", 210, 12, 90)], now }).map((x) => x.sport), ["running", "trail"]);
  assert.deepEqual(N.aRefaire({ logs: [], now }), []);
  assert.deepEqual(N.aRefaire({ logs: [], routines: [null, { id: "x" }, { ...routine, exercises: [] }], now }), [], "une routine abîmée ou vide ne se montre pas");
});

test("SEA-28 : huit sports, les siens d'abord, puis les plus courants, sans doublon", () => {
  assert.equal(N.huitSports({}).length, 8);
  assert.deepEqual(N.huitSports({}).slice(0, 2), ["running", "walking"]);
  const h = N.huitSports({ favoris: ["yoga", "inconnu"], logs: [log("running", 9, 5, 30), log("judo", 1, 60, 60, { unit: "min" })] });
  assert.deepEqual(h.slice(0, 3), ["yoga", "judo", "running"]);
  assert.equal(new Set(h).size, 8);
});

test("SEA-01 : une seule feuille, sans onglet : Refaire, les sports, Tous, Importer. Chaque choix est une vraie adresse", () => {
  const html = N.contenu({ logs: [log("running", 2, 8, 45)], routines: [routine], favoris: [], importer: true, now });
  assert.doesNotMatch(html, /role="tab|<select|<details/);
  assert.match(html, /href="\/training\?sport=running" data-refaire="running-2"/);
  assert.match(html, /href="\/training\?sport=muscu_gym" data-routine="r1"/);
  assert.equal((html.match(/data-sport="/g) || []).length, 8);
  assert.ok(html.indexOf("data-refaire") < html.indexOf("data-sport="), "Refaire passe avant les sports");
  assert.ok(html.indexOf("data-sport=") < html.indexOf("data-tous"));
  assert.match(html, /type="file"[^>]*accept="\.gpx/);
  assert.doesNotMatch(html, /FIT|TCX|15 Mo/, "SEA-27 : aucune liste de formats refusés au repos");
  assert.ok(plat(html).split(" ").length <= 40, plat(html));
});

test("SEA-01 : sans import ouvert par le serveur, la feuille garde « Tous » seul ; à la première visite, elle n'a pas de rangée « Refaire »", () => {
  const html = N.contenu({ logs: [], importer: false, now });
  assert.doesNotMatch(html, /type="file"|data-refaire|data-routine|class="refaire"/);
  assert.match(html, /data-tous/);
});

test("ce qui attend sur l'appareil passe en premier : une séance en cours, une saisie commencée, un envoi, un refus", () => {
  const html = N.contenu({ now, attente: { sortie: { sport: "running", status: "paused" }, direct: { sport: "muscu_gym", statut: "ended" }, brouillon: { sport: "swimming" }, file: [{ status: "error" }, { status: "pending" }] } });
  const texte = plat(html);
  assert.match(texte, /^Séance en pause Course à pied .*Séance à enregistrer Musculation.* Séance à terminer Natation.* 1 séance à corriger/);
  assert.match(html, /href="\/sortie\?sport=running"/);
  assert.match(html, /href="\/seance-live"/);
  assert.match(html, /href="\/training\?sport=swimming"/);
  assert.match(html, /href="\/journal#attente"/);
  // Loin de sa page, une sortie n'enregistre plus rien : elle se reprend, elle n'est pas « en cours ».
  assert.match(plat(N.contenu({ now, attente: { sortie: { sport: "running", status: "recording" } } })), /^Séance à reprendre Course à pied/);
  assert.match(plat(N.contenu({ now, attente: { file: [{ status: "pending" }, { status: "pending" }] } })), /^2 séances à envoyer/);
});

test("SEA-28 : trois lettres suffisent pour trouver un sport rare ; un nom mal écrit propose les plus proches", () => {
  assert.match(N.resultats("tch"), /data-sport="tchoukball"/);
  assert.match(plat(N.resultats("escalde")), /Aucun sport à ce nom exact\. Voici les plus proches\./);
  assert.match(plat(N.resultats("zzzzqq")), /Aucun sport trouvé\. Essaie un autre mot\./);
  const tous = N.resultats("");
  assert.equal((tous.match(/data-sport="/g) || []).length, TitanSports.all().length, "sans recherche, tous les sports de A à Z");
  assert.match(N.resultats("<img src=x>"), /^(?!.*<img src=x>)/s);
});

test("SEA-28 : « footing » trouve la course, même quand le catalogue en ligne arrive sans ses autres noms", () => {
  const avant = SPORTS_CONFIG.running;
  try {
    SPORTS_CONFIG.running = { name: "Course à pied", label: "Course à pied", unit: "km", balanceProfile: "running", trackingSummary: {} };
    assert.match(N.resultats("footing"), /data-sport="running"/);
  } finally { SPORTS_CONFIG.running = avant; }
});

test("SEA-28 : la recherche d'un fichier ne propose que les sports de distance", () => {
  const html = N.resultats("", { distance: true });
  assert.match(html, /data-sport="running"/);
  assert.doesNotMatch(html, /data-sport="(yoga|muscu_gym|judo)"/);
});

test("une séance en direct laissée sur une autre page se nomme, jamais par le mot du moteur", () => {
  for (const statut of ["active", "paused", "ended"]) {
    const html = N.contenu({ logs: [], attente: { direct: { sport: "running", statut } } });
    assert.match(html, /data-attend="direct"/);
    assert.doesNotMatch(html, /nouvelle\.attente/, statut);
  }
});

test("SEA-26 : le sport d'un fichier vient du fichier, sinon du dernier sport de distance, sinon de la course", () => {
  const gpx = (type) => `<gpx><trk><name>x</name>${type ? `<type>${type}</type>` : ""}<trkseg></trkseg></trk></gpx>`;
  assert.equal(N.sportDuFichier(gpx("running")), "running");
  assert.equal(N.sportDuFichier(gpx("trail_running")), "trail");
  assert.equal(N.sportDuFichier(gpx("Biking")), "cycling");
  assert.equal(N.sportDuFichier(gpx("9")), "running", "Strava écrivait des nombres");
  assert.equal(N.sportDuFichier(gpx("1")), "cycling");
  assert.equal(N.sportDuFichier(gpx("hiking")), "hiking");
  assert.equal(N.sportDuFichier(gpx("<![CDATA[Ride]]>")), "cycling");
  assert.equal(N.sportDuFichier(gpx(""), { logs: [muscu(1), log("trail", 2, 12, 90), log("running", 3, 8, 45)] }), "trail");
  assert.equal(N.sportDuFichier(gpx("yoga"), {}), "running", "un sport sans distance ne reçoit pas de trace");
  assert.equal(N.sportDuFichier(""), "running");
});

test("SEA-01 : la feuille s'ouvre depuis chaque page de l'application ; ses fichiers sont lus dans l'ordre", () => {
  const pages = readdirSync(ROOT).filter((f) => f.endsWith(".html") && /src="\/js\/app\/shell\.js/.test(read(f)) && !read(f).includes('data-shell="none"'));
  assert.ok(pages.length >= 18);
  for (const page of pages) {
    const html = read(page);
    const at = (s) => html.indexOf(`src="/js/${s}.js`);
    const ordre = ["core/sports", "textes/fr", "ui/base", "ui/commandes", "ui/retour", "app/shell", "ui/feuille", "app/nouvelle-seance"].map(at);
    assert.ok(ordre.every((x) => x > 0), `${page} : ${ordre}`);
    assert.ok(at("ui/base") < at("ui/commandes") && at("textes/fr") < at("ui/base") && at("ui/base") < at("ui/feuille") && at("ui/feuille") < at("app/nouvelle-seance"), page);
    for (const css of ["composants", "seance"]) assert.match(html, new RegExp(`/css/titan/${css}\\.css`), `${page} : ${css}.css`);
    assert.ok(html.indexOf("/css/titan/composants.css") < html.indexOf("/css/titan/coquille.css"), page);
  }
});
