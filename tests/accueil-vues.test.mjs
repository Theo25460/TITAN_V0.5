// L4 (ACC-01 à ACC-16, ACC-21) : ce que l'Accueil écrit. Une proposition au plus, aucun zéro, aucune explication, la mission de l'Aventure.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const ROOT = new URL("..", import.meta.url).pathname;
const lire = (p) => readFileSync(ROOT + p, "utf8");
globalThis.titanIcon = (n, c = "") => `<svg class="t-icon ${c}" data-i="${n}"></svg>`;
globalThis.window = globalThis;
require("../js/textes/fr.js");
Object.assign(globalThis.TitanUI = globalThis.TitanUI || {}, require("../js/ui/base.js"), require("../js/ui/commandes.js"), require("../js/ui/graphiques.js"));
for (const f of ["core/sports-catalog", "core/sports", "training-store", "renaissance-catalog"]) vm.runInThisContext(lire(`js/${f}.js`));
globalThis.TitanCime = require("../js/core/cime.js");
globalThis.TitanFormat = require("../js/core/format.js");
globalThis.TitanEffort = require("../js/core/effort.js");
globalThis.TitanProgress = require("../js/core/progress.js");
TitanSports.ensure();
globalThis.TitanProgres = require("../js/app/progres.js");
globalThis.TitanMoment ||= require("../js/app/moment.js");
globalThis.TitanFiche = require("../js/app/fiche.js");
globalThis.TitanNouvelle = require("../js/app/nouvelle-seance.js");
globalThis.TitanCarte = require("../js/app/aventure-carte.js");
globalThis.TitanObjectif = require("../js/app/objectif.js");
globalThis.TitanPrevoir = require("../js/app/prevoir-seance.js");
const V = require("../js/app/accueil.js");
const plat = (h) => h.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const boutons = (h) => [...h.matchAll(/class="bt([^"]*)"/g)];
const course = (plus = {}) => ({ id: "c1", client_event_id: "c1", sport: "running", unit: "km", val: 8, date: new Date(Date.now() - 2 * 86400000).toISOString(), details: { duration: 45 }, ...plus });

test("ACC-10, ACC-11 : la semaine en un chiffre, jamais un zéro présenté comme un résultat", () => {
  assert.equal(plat(V.teteHtml({ etat: "jours", jours: 2, cible: 4, minutes: 127 }, null)), "2 jours sur 4 , régler les jours visés 2 h 07 cette semaine");
  assert.match(plat(V.teteHtml({ etat: "jours", jours: 5, cible: 4, minutes: 300 }, null)), /^5 jours ,/, "au-delà de la cible, la cible ne s'écrit plus");
  assert.match(plat(V.teteHtml({ etat: "cible", jours: 0, cible: 4, minutes: 0 }, null)), /^Objectif : 4 jours ,/);
  assert.match(plat(V.teteHtml({ etat: "pause", jours: 0, cible: 4, minutes: 0 }, null)), /^Semaine en pause ,/);
  for (const etat of ["vide", "attente"]) assert.equal(V.teteHtml({ etat, jours: 0, cible: null, minutes: 0 }, null), "");
  assert.match(plat(V.teteHtml({ etat: "jours", jours: 2, cible: 4, minutes: 127 }, { minutes: 20, sur: "an" })), /À ce stade de la semaine, 20 min de plus que ta moyenne$/);
});

test("ACC-01 : une séance prévue se démarre ou se note ; un seul bouton citron, deux boutons au plus", () => {
  const h = V.aujourdhuiHtml({ etat: "prevue", prevue: { sport: "running", minutes: 45, km: null, note: "Footing" } });
  assert.equal(plat(h), "Footing, 45 min Prévue aujourd’hui, course à pied Démarrer Déjà fait");
  assert.equal(boutons(h).length, 2);
  assert.match(h, /href="\/seance-live\?sport=running"[^>]*data-demarrer="running" data-minutes="45"/);
  assert.match(h, /href="\/training\?sport=running"[^>]*data-deja="running" data-minutes="45"/);
  assert.equal(plat(V.aujourdhuiHtml({ etat: "prevue", prevue: { sport: "running", minutes: null, km: 8, note: "" } })), "Course à pied, 8 km Prévue aujourd’hui Démarrer Déjà fait");
});

test("F36, défaut 4 : l'écart dit qu'il compare le même moment de la semaine", () => {
  const h = plat(V.teteHtml({ etat: "jours", jours: 1, cible: 4, minutes: 82 }, { minutes: 82, sur: "mois" }));
  assert.match(h, /1 h 22 cette semaine À ce stade de la semaine, 1 h 22 de plus que ta moyenne$/);
});

test("F36, défaut 1 : la séance acceptée d'un coach se démarre ou se note, et son jour n'est plus en repos", () => {
  const h = V.aujourdhuiHtml({ etat: "coach", seance: { titre: "Footing en côte", sport: "running", coach: "Hélène" } });
  assert.equal(plat(h), "Footing en côte Prévue aujourd’hui par Hélène, course à pied Démarrer Déjà fait");
  assert.match(h, /data-demarrer="running"/); assert.match(h, /data-deja="running"/);
  assert.match(plat(V.aujourdhuiHtml({ etat: "coach", seance: { titre: "<b>Côte</b>", sport: "running", coach: "" } })), /^&lt;b&gt;Côte&lt;\/b&gt; Prévue aujourd’hui, course à pied/);
  assert.equal(plat(V.coachHtml([{ titre: "Rameur doux", sport: "rowing", coach: "Hélène" }])), "Rameur doux Prévue aujourd’hui par Hélène", "le bloc en propose une autre : elle se dit quand même");
  assert.equal(V.coachHtml([]), "");
  const jours = Array.from({ length: 7 }, (_, i) => ({ jour: `2026-12-${21 + i}`, aujourdhui: i === 0, faites: [], prevues: [] }));
  const coach = new Map([["2026-12-23", [{ sport: "running", etat: "accepted" }]], ["2026-12-24", [{ sport: "rowing", etat: "proposed" }]]]);
  const semaine = V.joursHtml({ jours }, coach);
  assert.equal((semaine.match(/prévu/g) || []).length, 1, "une séance proposée n'est pas encore prévue");
  assert.match(plat(semaine.replace(/aria-label="([^"]*)"/g, ">$1<")), /mercredi 23[^0-9]*[Cc]ourse à pied/);
});

test("ACC-01 : rien de prévu, « Refaire » ; déjà faite, aucun bloc ; une séance commencée passe avant", () => {
  const refaire = V.aujourdhuiHtml({ etat: "refaire", log: course() });
  assert.match(plat(refaire), /^Course à pied Comme \S+ : 8 km, 45 min Refaire Juste 10 min$/);
  assert.equal(boutons(refaire).length, 2);
  // Peu de temps aujourd'hui : la même séance, dix minutes (ordre de mission, table des fonctions).
  assert.match(refaire, /href="\/seance-live\?sport=running"[^>]*data-demarrer="running" data-minutes="10"/);
  assert.match(refaire, /aria-label="Juste 10 minutes, course à pied"/);
  assert.match(plat(V.aujourdhuiHtml({ etat: "refaire", log: course({ date: new Date(Date.now() - 9 * 86400000).toISOString() }) })), /Comme le \d/);
  assert.equal(V.aujourdhuiHtml(null), "");
  assert.equal(plat(V.aujourdhuiHtml({ etat: "reprendre", quoi: "brouillon", statut: null, sport: "running" })), "Séance à terminer Course à pied Reprendre Effacer");
  const sortie = V.aujourdhuiHtml({ etat: "reprendre", quoi: "sortie", statut: "recording", sport: "running" });
  assert.match(sortie, /href="\/sortie\?sport=running"/);
  assert.equal(boutons(sortie).length, 1, "une séance en cours ne s'efface pas d'ici");
});

test("Retour après une absence : une séance courte, aucune mention du temps passé", () => {
  const h = plat(V.aujourdhuiHtml({ etat: "retour", sport: "running", minutes: 20 }));
  assert.equal(h, "Content de te revoir. On reprend doucement ? Course à pied, 20 min Démarrer Déjà fait");
});

test("Première visite : une phrase, un bouton, l'import seulement s'il est ouvert", () => {
  assert.equal(plat(V.aujourdhuiHtml({ etat: "premiere" })), "Commence par ta séance d’aujourd’hui Une sortie d’hier compte aussi. Nouvelle séance");
  assert.match(plat(V.aujourdhuiHtml({ etat: "premiere" }, { importer: "/reglages#importer" })), /Importer mon historique$/);
});

test("ACC-03, ACC-16 : la crête est un seul lien, sans curseur à l'intérieur ; vide, elle n'est qu'un dessin", () => {
  const h = V.creteHtml([{ minutes: 60 }, { minutes: 0 }, { minutes: 90 }], {});
  assert.match(h, /^<a class="ac-crete" href="\/stats" aria-label="Tes 3 dernières semaines, voir les Statistiques">/);
  assert.doesNotMatch(h, /<input|<button|<table|<div|<figure/);
  assert.equal((h.match(/class="m ici"/g) || []).length, 1);
  assert.doesNotMatch(V.creteHtml([], { vide: true }), /<a /);
});

test("ACC-04, ACC-09 : ce qu'il reste à faire ; avec une seule séance, son nombre n'est pas répété", () => {
  const e = (plus) => ({ mesure: "distance", valeur: 72, cible: 100, reste: 28, jours: 8, ...plus });
  const net = (t) => t.replace(/\s/g, " ");
  assert.equal(net(V.resteHtml(e())), "72 km, encore 28 en 8 jours");
  // Le dernier jour, ou quand le reste n'est plus raisonnable : ce qui est fait, sans calcul du reste.
  assert.equal(net(V.resteHtml(e({ jours: 1 }))), "Dernier jour, 72 km parcourus");
  assert.equal(net(V.resteHtml(e({ jours: 3, tenable: false }))), "Encore 3 jours, 72 km parcourus");
  assert.equal(net(V.resteHtml(e({ jours: 1 }), { premier: true })), "Dernier jour");
  assert.equal(net(V.resteHtml(e({ mesure: "days", valeur: 6, jours: 1 }))), "Dernier jour, 6 jours actifs");
  assert.equal(net(V.resteHtml(e({ mesure: "sessions", valeur: 1, reste: 3, jours: 2 }))), "1 séance, encore 3 en 2 jours");
  assert.equal(net(V.resteHtml(e({ mesure: "minutes", valeur: 90, reste: 45, jours: 2 }))), "1 h 30, encore 45 min en 2 jours");
  assert.equal(net(V.resteHtml(e(), { premier: true })), "Encore 28 km en 8 jours");
  const premier = plat(V.teteHtml({ etat: "jours", jours: 1, cible: null, minutes: 82 }, null, { premier: true }));
  assert.match(premier, /Ta première semaine/);
  assert.doesNotMatch(premier, /1 h 22/);
  assert.equal(V.objectifHtml(null), "");
});

test("ACC-07 : l'Accueil cite la même balise que l'Aventure", () => {
  const w = TitanCodex.worlds[0];
  for (const chapter of [1, 2, 4, 9]) {
    const p = { id: w.id, chapter }, m = TitanCarte.mission({ monde: w, p, acces: "open", lancee: true });
    const a = V.aventure({ selected_world: w.id, campaigns: [p] }, TitanCodex), h = V.aventureHtml(a);
    assert.deepEqual(a.mission, m);
    if (m.chapitre) assert.match(h, new RegExp(`data-balise="${m.chapitre}"`));
    // Changé exprès (29/12/2026) : « Aventure », puis ce qu'il reste à faire ; le nom de l'étape se lit sur son écran.
    assert.match(plat(h), /^Aventure \S+/);
    if (m.titre) assert.ok(!plat(h).includes(plat(TitanUI.ecrire(m.titre))));
  }
  assert.equal(V.aventure(null), null);
  assert.equal(V.aventureHtml(null), "");
});

test("N6 : Atlas ouvert, l'Accueil dit les balises de l'Atlas, jamais l'ancienne mission", () => {
  const partie = (faits) => JSON.stringify({ base: { etat: { regions: { aube: { faits } } } }, file: [] });
  const lu = (texte) => V.atlas("moi", { getItem: (cle) => (cle === "titan_atlas_v1:moi" ? texte : null) });
  const deux = V.atlasHtml(lu(partie({ "balise.halte": 1, "balise.pont": 1, "vu.halte": 1, "ouvrage.pont": "ancien" })));
  assert.equal(plat(deux), "La vallée de l’Aube 2 balises allumées");
  assert.match(deux, /href="\/adventure"/);
  assert.match(deux, /src="\/assets\/atlas\/monde\/aube\.webp"/);
  assert.equal(plat(V.atlasHtml(lu(partie({ "balise.halte": 1 })))), "La vallée de l’Aube 1 balise allumée");
  // Rien sur cet appareil, rien d'allumé, ou une copie abîmée : une ligne vraie dans tous les cas, même si le serveur garde encore l'ancienne carte.
  for (const texte of [null, partie({}), "{", "[]", JSON.stringify({ base: null })]) assert.equal(plat(V.atlasHtml(lu(texte))), "Aventure Ouvrir la carte", String(texte));
  assert.equal(plat(V.atlasHtml(V.atlas("moi", { getItem() { throw new Error("refusé"); } }))), "Aventure Ouvrir la carte");
});

test("ACC-08 : au téléphone, la dernière séance racontée puis une rangée (F39) ; un vrai tableau de trois lignes sur un ordinateur, une seule mesure par séance (F39 : pas plus de mots qu'avant)", () => {
  const liste = Array.from({ length: 6 }, (_, i) => course({ id: `c${i}`, client_event_id: `c${i}` }));
  // La page donne ici les séances d'avant : la plus récente a déjà sa publication, avec sa carte ou son dessin. Deux séances en tout, comme avant.
  assert.equal((V.dernieresHtml(liste).match(/data-open/g) || []).length, 1);
  assert.match(V.dernieresHtml(liste), /href="\/journal"[^>]*>Toutes</);
  const h = V.dernieresHtml(liste, { large: true });
  assert.equal((h.match(/<tr>/g) || []).length, 4);
  assert.equal((h.match(/<th scope="col">/g) || []).length, 3);
  assert.equal(V.dernieresHtml([]), "");
  assert.doesNotMatch(plat(V.dernieresHtml(liste.slice(0, 1))), /Toutes/, "une seule séance : sa rangée se suffit");
});

test("Un ami : une rangée et « Bravo », le nom et le titre échappés", () => {
  const h = V.amiHtml({ id: "m1", title: "62 km <b>", detail: "21,3 km · 2 h 04", created_at: new Date().toISOString(), author: { id: "u7", name: "Lucas", avatar: "../x" } });
  assert.match(h, /62\s?km\s?&lt;b&gt;/);
  assert.ok(h.includes(`src="${TitanCime.image("u7")}"`), "un portrait inconnu donne la montagne de cette personne");
  assert.doesNotMatch(h, /\.\.\/x/);
  assert.match(plat(h), /Lucas, 62 .* 21,3 km, 2 h 04 Bravo$/);
  assert.match(h, /aria-label="Bravo à Lucas"/);
  assert.equal(V.amiHtml(null), "");
});

test("ACC-05, ACC-06, ACC-13, ACC-14, ACC-21 : ni volet, ni « Pourquoi ? », ni pas comptés ailleurs, ni règle de calcul, ni bloc de réserve dans l'écran", () => {
  const source = lire("js/app/accueil.js") + lire("aujourdhui.html") + JSON.stringify(globalThis.TITAN_TEXTES.accueil);
  assert.doesNotMatch(source, /<details|<summary|Pourquoi|[^a-z]XP|grade|À jour|TitanStepsCard|TitanSaison|TitanRanking|[Pp]as du jour|[Cc]omptés? par|Android/);
});

test("F3 : un message non lu du coaching se voit à l'Accueil, du côté de chacun, et mène à la conversation", () => {
  const lignes = (m) => [...V.messagesHtml(m).matchAll(/href="([^"]+)"[\s\S]*?class="t-ligne"[^>]*>([^<]+)</g)].map(([, href, dit]) => [dit.replace(/\u00a0/g, " "), href.replace(/&amp;/g, "&")]);
  const COACH = "/coaching?vue=coach&onglet=messages";
  assert.deepEqual(lignes({ coachs: [], sportifs: 1 }), [["Un sportif t’a écrit", COACH]]);
  assert.deepEqual(lignes({ coachs: [], sportifs: 4 }), [["4 sportifs t’ont écrit", COACH]]);
  assert.deepEqual(lignes({ coachs: [{ id: "l1", nom: "Hélène" }], sportifs: 0 }), [["Hélène t’a écrit", "/coaching"]]);
  assert.deepEqual(lignes({ coachs: [{ id: "l1", nom: "" }], sportifs: 2 }), [["2 sportifs t’ont écrit", COACH], ["Ton coach t’a écrit", "/coaching"]]);
  assert.equal(V.messagesHtml(null), ""); assert.equal(V.messagesHtml({ coachs: [], sportifs: 0 }), "");
});
