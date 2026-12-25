// L1 (NAV-03, PRF-06, PRF-07) : l'écran Réglages, quatre groupes, la valeur en face de chaque ligne, rien sur un autre appareil.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
globalThis.titanIcon = (n, c = "") => `<svg class="t-icon ${c}" data-i="${n}"></svg>`;
require("../js/textes/fr.js");
Object.assign(globalThis.TitanUI = globalThis.TitanUI || {}, require("../js/ui/base.js"), require("../js/ui/commandes.js"));
const { groupes, valeurSources, sportsHtml } = require("../js/app/reglages.js");
const compte = { invite: false, sports: ["running", "muscu_gym"], jours: 4, sources: { etat: "pret", valeur: "Garmin" }, animations: false, envois: 0, prive: false, nom: "Camille", plus: false };
const noms = (g) => g.map((x) => x.lignes.map((l) => l.id));

test("quatre groupes, dans l'ordre de la mission, une valeur en face de chaque réglage", () => {
  const g = groupes(compte);
  assert.deepEqual(g.map((x) => x.id), ["sport", "application", "donnees", "compte"]);
  assert.deepEqual(noms(g), [["sports", "cadence", "sources"], ["animations"], ["importer", "exporter", "confidentialite"],
    ["identite", "motdepasse", "abonnement", "aide", "legal", "deconnexion", "supprimer"]]);
  const v = Object.fromEntries(g.flatMap((x) => x.lignes).map((l) => [l.id, l.valeur]));
  assert.deepEqual([v.sports, v.cadence, v.sources, v.confidentialite, v.identite, v.abonnement], ["2 sports", "4 jours", "Garmin", "Avec mes amis", "Camille", "Gratuit"]);
});

test("les envois en attente n'apparaissent que s'il y en a", () => {
  const ligne = (envois) => groupes({ ...compte, envois })[2].lignes.find((l) => l.id === "envois");
  assert.equal(ligne(0), undefined);
  assert.equal(ligne(1).valeur, "1 séance");
  assert.equal(ligne(3).valeur, "3 séances");
});

test("sans compte : créer un compte d'abord, ni mot de passe, ni abonnement, ni suppression de compte", () => {
  const g = groupes({ ...compte, invite: true });
  assert.deepEqual(noms(g)[3], ["creer", "connexion", "aide", "legal", "effacer"]);
  assert.ok(!noms(g).flat().some((id) => ["sources", "motdepasse", "abonnement", "supprimer", "deconnexion", "identite"].includes(id)));
});

test("l'abonnement ne dit « Gratuit » que si le serveur l'a confirmé", () => {
  const valeur = (plus) => groupes({ ...compte, plus })[3].lignes.find((l) => l.id === "abonnement").valeur;
  assert.deepEqual([valeur(true), valeur(false), valeur(null)], ["TITAN+", "Gratuit", "Non vérifié"]);
});

test("les sources disent leur état, jamais un accès supposé", () => {
  assert.equal(valeurSources({ lu: false, erreur: false, sources: [] }), "Vérification");
  assert.equal(valeurSources({ lu: false, erreur: true, sources: [] }), "Non vérifiées");
  assert.equal(valeurSources({ lu: true, sources: [] }), "Aucune");
  assert.equal(valeurSources({ lu: true, sources: [{ source: "garmin", granted: false }] }), "Aucune");
  assert.equal(valeurSources({ lu: true, sources: [{ source: "garmin", granted: true }, { source: "health_connect", granted: true }] }), "Garmin, Santé Connect");
  assert.equal(valeurSources({ lu: true, garmin: false, sources: [{ source: "garmin", granted: true }] }), "Garmin, à terminer");
});

test("SEA-33 : « Mes sports » montre les siens d'abord ; un favori sorti du catalogue garde son nom et se retire", () => {
  globalThis.window = globalThis;
  for (const f of ["sports-catalog", "sports"]) vm.runInThisContext(read(`js/core/${f}.js`));
  TitanSports.ensure();
  delete globalThis.SPORTS_CONFIG.padel;
  const lignes = (o) => [...sportsHtml(o).matchAll(/<label class="lig[^]*?<\/label>/g)].map(([l]) => [/data-sport="([^"]+)"/.exec(l)[1], l.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), / checked/.test(l)]);
  assert.deepEqual(lignes({ favoris: ["padel", "vieux_sport", "yoga"], logs: [{ sport: "running" }, { sport: "padel" }] }),
    [["padel", "Padel", true], ["vieux_sport", "vieux sport", true], ["yoga", "Yoga", true], ["running", "Course à pied", false]]);
  assert.deepEqual(lignes({ favoris: [], logs: [{ sport: "padel" }] }), [], "un sport retiré ne se choisit plus");
  assert.equal(lignes({ favoris: ["yoga"], cherche: "footing" })[0][0], "running");
});

test("PRF-07 : aucun réglage ne renvoie à un autre appareil ; NAV-03 : aucun volet ; NAV-19 : les animations sont ici", () => {
  const script = read("js/app/reglages.js"), page = read("reglages.html"), textes = JSON.stringify(globalThis.TITAN_TEXTES.reglages);
  for (const t of [script.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ""), page, textes]) assert.doesNotMatch(t, /application Android|ton téléphone|du téléphone|sur ton iPhone/i);
  assert.doesNotMatch(script + page, /<details|<select/);
  assert.match(script, /titanShell\.motion/);
  assert.match(page, /<h1[^>]*>Réglages<\/h1>/);
  assert.match(page, /<meta name="robots" content="noindex/);
});

test("le Profil ne garde aucun réglage et conduit ses anciennes adresses vers /reglages", () => {
  const profil = read("js/app/profil.js");
  for (const d of ["data-signout", "data-delete", "data-clear-cache", "data-export-json", "data-privacy=", "data-cadence", "data-save-name", "data-motion-toggle"]) assert.ok(!profil.includes(d), d);
  const { vers } = require("../js/app/profil-adresses.js");
  const attendu = { "#preferences": "/reglages", "#notifications": "/reglages", "#reglages": "/reglages#confidentialite", "#sources": "/reglages#sources", "#sources-connectees": "/reglages#sources",
    "#cadence": "/reglages#cadence", "#compte": "/reglages#compte", "#abonnement": "/reglages#compte", "#aide": "/service" };
  for (const [h, u] of Object.entries(attendu)) assert.equal(vers({ hash: h, search: "" }), u, h);
  assert.equal(vers({ hash: "", search: "?garmin=complete&garmin_reason=x" }), "/reglages?garmin=complete&garmin_reason=x");
  assert.equal(vers({ hash: "#personnage", search: "" }), "/boutique", "L7 : le portrait se choisit dans Personnaliser");
  assert.equal(vers({ hash: "#collection", search: "" }), "/adventure#carnet", "L7 : la collection est au Carnet");
  for (const h of ["", "#maitrise", "#public", "#identite", "#titan-plus", "#inconnu"]) assert.equal(vers({ hash: h, search: "" }), "", h);
});
