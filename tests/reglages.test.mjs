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
// R6 : la règle sert aussi à la fin de session des autres onglets, elle vit dans js/training-store.js.
require("../js/training-store.js");
const uniques = (memoire, id) => globalThis.titanDeviceOnlyKeys(Array.from({ length: memoire.length }, (_, i) => memoire.key(i)), memoire.getItem, id);
const compte = { invite: false, sports: ["running", "muscu_gym"], jours: 4, sources: { etat: "pret", valeur: "Garmin" }, animations: false, envois: 0, prive: false, nom: "Camille", plus: false };
const noms = (g) => g.map((x) => x.lignes.map((l) => l.id));

test("trois groupes, dans l'ordre de la mission, une valeur en face de chaque réglage", () => {
  const g = groupes(compte);
  assert.deepEqual(g.map((x) => x.id), ["sport", "donnees", "compte"], "changé exprès (29/12/2026) : un groupe « Application » d'une seule ligne, rangée avec le compte");
  assert.deepEqual(noms(g), [["sports", "cadence", "sources"], ["importer", "exporter", "confidentialite"],
    ["identite", "motdepasse", "abonnement", "animations", "aide", "legal", "deconnexion", "supprimer"]]);
  const v = Object.fromEntries(g.flatMap((x) => x.lignes).map((l) => [l.id, l.valeur]));
  assert.deepEqual([v.sports, v.cadence, v.sources, v.confidentialite, v.identite, v.abonnement], ["2 sports", "4 jours", "Garmin", "Avec mes amis", "Camille", "Gratuit"]);
});

test("les envois en attente n'apparaissent que s'il y en a", () => {
  const ligne = (envois) => groupes({ ...compte, envois })[1].lignes.find((l) => l.id === "envois");
  assert.equal(ligne(0), undefined);
  assert.equal(ligne(1).valeur, "1 séance");
  assert.equal(ligne(3).valeur, "3 séances");
});

test("sans compte : créer un compte d'abord, ni mot de passe, ni abonnement, ni suppression de compte", () => {
  const g = groupes({ ...compte, invite: true });
  assert.deepEqual(noms(g)[2], ["creer", "connexion", "animations", "aide", "legal", "effacer"]);
  assert.ok(!noms(g).flat().some((id) => ["sources", "motdepasse", "abonnement", "supprimer", "deconnexion", "identite"].includes(id)));
});

test("l'abonnement ne dit « Gratuit » que si le serveur l'a confirmé", () => {
  const valeur = (plus) => groupes({ ...compte, plus })[2].lignes.find((l) => l.id === "abonnement").valeur;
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

/* « Vider le cache » et « Se déconnecter » effacent des copies. Ce qui n'existe que sur cet appareil n'est pas une copie. */
test("ce qui n'existe que sur cet appareil est gardé : points et parcours pas encore envoyés, sortie, séance en direct, file mise de côté", () => {
  const { keyOf } = require("../js/app/lieux.js"), { recKey, followKey } = require("../js/app/sortie-model.js");
  const memoire = (o) => ({ getItem: (k) => (k in o ? o[k] : null), get length() { return Object.keys(o).length; }, key: (i) => Object.keys(o)[i] ?? null });
  const parcours = (id, items) => ({ [`titan.routes.offline.v1:${id}`]: JSON.stringify({ v: 1, items, declined: [] }), ...Object.fromEntries(items.map((i) => [`titan.routes.offline.v1:${id}:${i.id}`, "{}"])) });
  const unique = { [keyOf("moi")]: JSON.stringify([{ id: "a", serverId: "s" }, { id: "b", dirty: true }]), ...parcours("moi", [{ id: "x", queued: true }, { id: "y" }]),
    "titan.routes.meta.v1:moi": "{}", [recKey("moi")]: "{}", [followKey("moi")]: "{}", "titan.gps.marker.v1:moi": "{}", "titan_live_v1:moi": "{}", "titan_live_settle_v1:moi": "[]", titan_pending_training_logs_v1_aside_17: "[]" };
  const copie = { "titan_goals_v1:moi": "[]", "titan_adventure_v1:moi": "{}", "titan.gps.prefs.v1:moi": "{}", titan_data_cache_v2: "{}", [keyOf("autre")]: '[{"id":"c","dirty":true}]', "titan_live_v1:autre": "{}" };
  assert.deepEqual(uniques(memoire({ ...copie, ...unique }), "moi").sort(), Object.keys(unique).sort());
  // Tout est déjà envoyé, ou illisible : ce ne sont que des copies.
  assert.deepEqual(uniques(memoire({ [keyOf("moi")]: '[{"id":"a","serverId":"s"}]', ...parcours("moi", [{ id: "y" }]) }), "moi"), []);
  assert.deepEqual(uniques(memoire({ [keyOf("moi")]: "{", "titan.routes.offline.v1:moi": "[" }), "moi"), []);
  // La découverte n'a pas de serveur : ses objectifs et son aventure ne sont que là.
  assert.deepEqual(uniques(memoire({ "titan_goals_v1:guest_1": "[]", "titan_adventure_v1:guest_1": "{}", ...copie }), "guest_1").sort(), ["titan_adventure_v1:guest_1", "titan_goals_v1:guest_1"]);
});
