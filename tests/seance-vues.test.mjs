// L2 (SEA-03 à SEA-13, ACS-04) : la saisie d'une séance. Deux mesures en grand, le reste sur demande, rien d'expliqué au repos.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
globalThis.titanIcon = (n, c = "") => `<svg class="t-icon ${c}" data-i="${n}"></svg>`;
globalThis.window = globalThis;
require("../js/textes/fr.js");
Object.assign(globalThis.TitanUI = globalThis.TitanUI || {}, require("../js/ui/base.js"), require("../js/ui/commandes.js"));
for (const f of ["sports-catalog", "sports", "sport-contracts"]) vm.runInThisContext(read(`js/core/${f}.js`));
globalThis.TitanFormat = require("../js/core/format.js");
TitanSports.ensure();
const V = require("../js/app/seance-vues.js");

const plat = (html) => html.replace(/<(script|style)[^]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z]+;|&#\d+;/g, " ").replace(/\s+/g, " ").trim();
const mots = (html) => (plat(html).match(/[\p{L}\p{N}]+/gu) || []).length;
// Ce qui est caché (les secondes, tant qu'aucune durée n'est commencée) ne se compte pas.
const commandes = (html) => (html.replace(/<label[^>]* hidden>[^]*?<\/label>/g, "").match(/<(a|button|input|select|textarea)\b/g) || []).length;
const vide = { distance: "", meters: "", value: "", durH: "", durM: "", durS: "", elevation: "", pool: "25", exercises: [], climbing: { discipline: "Bloc", location: "Salle", system: "Fontainebleau bloc", belay: "", attempts: "", successes: "", best: "" }, extras: {}, rpe: null, note: "", when: "now" };
const modele = (sport, plus = {}, m = {}) => ({ S: { ...vide, sport, ...plus }, reference: null, optionnelles: V.optionnelles(sport, { ...vide, ...plus }, m.reference), modes: "fait", quand: "Maintenant", allure: null, ...m });

test("SEA-05 : la saisie de la course au repos tient en 35 mots et 14 commandes", () => {
  const html = V.formulaire(modele("running"));
  assert.ok(commandes(html) <= 14, `${commandes(html)} commandes`);
  assert.ok(mots(html) <= 35, `${mots(html)} mots : ${plat(html)}`);
  assert.doesNotMatch(html, /<select|<details|facultatif/i);
  assert.match(plat(html), /Enregistrer la séance$/);
});

test("R7 : avant 15 ans déclarés une donnée de santé vide ne se propose pas ; sans âge, une seule entrée la remplace ; ce qui est noté reste", () => {
  globalThis.TitanAccords = require("../js/core/accords.js");
  const pour = (droit, extras = {}) => { globalThis.TitanAccordsCompte = { droitSante: () => droit }; return V.optionnelles("running", { ...vide, extras }).map((o) => o.id); };
  const oui = pour("oui"), non = pour("non"), age = pour("age");
  assert.ok(oui.includes("avg_hr"));
  assert.deepEqual(non, oui.filter((id) => !TitanAccords.CHAMPS_SANTE.includes(id)));
  assert.deepEqual(age.filter((id) => id !== V.SANTE), non);
  assert.equal(age.indexOf(V.SANTE), oui.indexOf("avg_hr"), "à la même place");
  assert.ok(pour("non", { avg_hr: 148 }).includes("avg_hr"), "une valeur notée se voit et s'efface");
  delete globalThis.TitanAccordsCompte;
});

test("SEA-05 : Dénivelé, Fréquence cardiaque et Note s'ajoutent d'un toucher ; le reste est derrière « Autre »", () => {
  const ajouts = (html) => [...html.matchAll(/data-ajouter="([^"]*)"/g)].map((x) => x[1]);
  assert.deepEqual(ajouts(V.formulaire(modele("trail"))), ["elevation", "avg_hr", "note", ""]);
  assert.deepEqual(ajouts(V.formulaire(modele("running"))), ["elevation", "avg_hr", "note", ""], "F2 : le dénivelé se note aussi en course à pied");
  assert.deepEqual(ajouts(V.formulaire(modele("treadmill"))).includes("elevation"), false, "un tapis ne monte nulle part");
  assert.match(V.formulaire(modele("running", { elevation: "84" })), /data-k="elevation"/, "un fichier GPX en a mesuré un : il se voit et se corrige");
  const ouvert = V.formulaire(modele("running", { ouverts: ["avg_hr", "note"] }));
  assert.match(ouvert, /data-k="extras\.avg_hr"/);
  assert.match(ouvert, /<textarea[^>]*data-k="note"/);
  assert.doesNotMatch(ouvert, /data-ajouter="(avg_hr|note)"/);
});

test("SEA-05 : une mesure notée la dernière fois est déjà ouverte, et vide", () => {
  const reference = { distance: "10,2", durH: "", durM: "52", durS: "10", elevation: "120", extras: { avg_hr: 152 } };
  const html = V.formulaire(modele("trail", {}, { reference }));
  assert.match(html, /placeholder="0"[^>]*data-k="elevation"/);
  assert.match(html, /placeholder="0"[^>]*data-k="extras\.avg_hr"/);
  // Changé exprès : la distance et la durée restent vides. En gris, on les croyait déjà écrites ; elles sont dites au-dessus, à reprendre d'un appui.
  assert.match(html, /placeholder="0"[^>]*data-k="distance"/);
  assert.match(html, /data-k="durM"[^>]*value=""[^>]*placeholder="0"/);
  assert.match(plat(html), /Dernière fois : 10,2 km, 52 min/);
  assert.doesNotMatch(V.formulaire(modele("trail", { distance: "8" }, { reference })), /data-act="derniere-fois"/, "une mesure écrite : la ligne s'efface");
  assert.match(plat(V.formulaire(modele("muscu_gym", { exercises: [] }, { reference: { durM: "57" } }))), /Dernière fois : 57 min/);
  assert.equal((html.match(/data-ajouter="/g) || []).length, 2, "quatre places en tout : deux ouvertes, il reste la note et « Autre »");
});

test("SEA-06 : aucune borne au repos", () => {
  for (const sport of ["running", "cycling", "swimming", "bouldering", "football", "rowing_machine"]) {
    const html = V.formulaire(modele(sport, { ouverts: V.optionnelles(sport, vide).map((o) => o.id) }));
    assert.doesNotMatch(plat(html), /Entre \d|au moins|au plus|maximum/, sport);
  }
});

test("SEA-03 : « Déjà faite » et « En direct » ; la sélection se dit et se voit sans la couleur", () => {
  const html = V.formulaire(modele("running"));
  assert.match(html, /data-vue="fait" aria-selected="true"[^>]*>Déjà faite</);
  assert.match(html, /data-vue="direct" aria-selected="false"[^>]*>En direct</);
  assert.doesNotMatch(V.formulaire(modele("running", {}, { modes: null })), /data-vue=/, "une correction n'a pas de direct");
});

test("la durée : heures et minutes ; les secondes n'existent que si elles servent, et seulement une fois la durée commencée", () => {
  const secondes = (html) => /<label class="s"( hidden)?><input[^>]*data-k="durS"/.exec(html);
  assert.equal(secondes(V.formulaire(modele("running")))[1], " hidden");
  assert.equal(secondes(V.formulaire(modele("running", { durM: "45" })))[1], undefined);
  assert.equal(secondes(V.formulaire(modele("football"))), null);
  assert.match(V.formulaire(modele("running")), /aria-label="Heures"[^]*aria-label="Minutes"[^]*aria-label="Secondes"/);
});

test("aucun chiffre gris dans une durée : 45 min ne se lit pas 1 h 45", () => {
  const reference = { durH: "1", durM: "22", durS: "" };
  const gris = (html) => [...html.matchAll(/data-k="dur[HMS]"[^>]*placeholder="([^"]*)"/g)].map((x) => x[1]);
  assert.deepEqual(gris(V.formulaire(modele("running", {}, { reference }))), ["0", "0", "0"]);
  assert.deepEqual(gris(V.formulaire(modele("running", { durM: "45" }, { reference }))), ["0", "0", "0"]);
});

test("SEA-07, ACS-04 : la musculation est un vrai tableau, avec la dernière fois sur chaque ligne", () => {
  const exercises = [{ name: "Développé couché", kind: "weighted", ouvert: true, sets: [{ weight: "", reps: "" }, { weight: "80", reps: "8", faite: true }] }, { name: "Tirage", kind: "weighted", sets: [{}, {}] }];
  const precedents = { "Développé couché": [{ weight: 80, reps: 8 }, { weight: 82.5, reps: 7 }], Tirage: [{ weight: 50, reps: 10 }, { weight: 50, reps: 9 }] };
  const html = V.formulaire(modele("muscu_gym", { exercises }, { precedents }));
  assert.match(html, /role="table" aria-label="Développé couché"/);
  assert.equal((html.match(/role="columnheader"/g) || []).length, 5);
  assert.equal((html.match(/role="row"/g) || []).length, 3, "l'exercice suivant est replié");
  assert.match(html, /data-serie="copier"[^>]*aria-label="Série 1, reprendre 80 × 8"/);
  assert.match(html, /placeholder="80"[^>]*data-k="exercises\.0\.sets\.0\.weight"|data-k="exercises\.0\.sets\.0\.weight"[^>]*placeholder="80"/);
  assert.match(html, /data-serie="coche" aria-pressed="true"[^>]*aria-label="Série 2 faite"/);
  assert.match(plat(html), /Tirage Dernière fois 10, 9 2 séries/);
  assert.match(html, /data-act="ouvrir-ex" data-i="1"/);
  assert.match(html, /aria-label="Options de Développé couché"[^>]*data-act="options-ex" data-i="0"/);
  assert.doesNotMatch(plat(html), /RIR|en réserve/, "la réserve est dans les options de l'exercice");
});

test("SEA-10 : sans exercice, la page propose d'en ajouter un ; aucune suggestion ne prend la place du tableau", () => {
  const html = V.formulaire(modele("muscu_gym", {}, { routines: 2 }));
  assert.match(html, /data-act="add-ex"/);
  assert.match(html, /data-act="load-routine"/);
  assert.doesNotMatch(plat(html), /Squat|Tractions/);
});

test("escalade : une réussite sans cotation se voit, se corrige, et ne s'efface jamais en comptant une cotation", () => {
  const systeme = "Fontainebleau bloc", c = { system: systeme, successes: "5", best: "6B" };
  assert.equal(V.sansCotation(c, { "6A": 1, "6B": 1 }), 3);
  assert.equal(V.sansCotation({ successes: "" }, {}), 0);
  assert.deepEqual(V.compterCotation(c, { "6A": 1, "6B": 1 }, "6A", 1), { cotes: { "6A": 2, "6B": 1 }, successes: "6", best: "6B" });
  assert.deepEqual(V.compterCotation(c, { "6A": 1, "6B": 1 }, "6B", -1), { cotes: { "6A": 1, "6B": 0 }, successes: "4", best: "6A" });
  assert.deepEqual(V.compterCotation(c, { "6A": 1, "6B": 1 }, "sans", -1), { cotes: { "6A": 1, "6B": 1 }, successes: "4", best: "6B" });
  // Une meilleure cotation tapée dans l'ancien formulaire, sans compteur, reste la meilleure.
  assert.deepEqual(V.compterCotation({ system: systeme, successes: "", best: "7A" }, {}, "6A", 1), { cotes: { "6A": 1 }, successes: "1", best: "7A" });
  assert.deepEqual(V.compterCotation({ system: systeme, successes: "1", best: "6A" }, { "6A": 1 }, "6A", -1), { cotes: { "6A": 0 }, successes: "", best: "" });
  const m = modele("bouldering", {}, { cotations: [{ cote: "6A", n: 1 }, { cote: "6B", n: 1 }] });
  m.S.climbing = { ...m.S.climbing, successes: "5" }; m.S.cotes = { "6A": 1, "6B": 1 };
  const html = plat(V.formulaire(m));
  assert.match(html, /Sans cotation/);
  assert.match(html, /5 réussis/);
});

test("SEA-11 : l'escalade se note par cotation, avec − et +, et un total", () => {
  const html = V.formulaire(modele("bouldering", {}, { cotations: [{ cote: "6A", n: 4 }, { cote: "6B", n: 3 }, { cote: "6C", n: 0 }] }));
  assert.equal((html.match(/data-cote="/g) || []).length, 6);
  assert.match(html, /aria-label="6A, un de moins"[^>]*data-cote="6A" data-pas="-1"/);
  assert.match(html, /aria-label="6A, un de plus"[^>]*data-cote="6A" data-pas="1"/);
  assert.match(plat(html), /6A 4 6B 3 6C 0/);
  assert.match(plat(html), /7 réussis/);
  assert.match(plat(html), /Salle, Fontainebleau/);
});

test("les cotations proposées : les dernières, sinon autour de la meilleure, sinon les plus courantes", () => {
  assert.deepEqual(V.cotationsProposees("Fontainebleau bloc", {}), ["5", "6A", "6B"]);
  assert.deepEqual(V.cotationsProposees("Français voie", {}), ["5c", "6a", "6b"]);
  assert.deepEqual(V.cotationsProposees("V-scale bloc", {}), ["V1", "V2", "V3"]);
  assert.deepEqual(V.cotationsProposees("Fontainebleau bloc", { best: "6B+" }), ["6A+", "6B", "6B+"]);
  assert.deepEqual(V.cotationsProposees("Fontainebleau bloc", { grades: "6A ×4, 6C ×1" }), ["6A", "6C"]);
  assert.deepEqual(V.cotationsProposees("Fontainebleau bloc", { best: "charabia" }), ["5", "6A", "6B"]);
  assert.ok(V.echelle("Fontainebleau bloc").includes("8C+"));
  assert.ok(V.echelle("Français voie").includes("9a"));
});

test("les cotations comptées donnent le total, la meilleure et une phrase courte ; rien d'autre n'est calculé", () => {
  assert.deepEqual(V.bilanCotations("Fontainebleau bloc", { "6B": 3, "6A": 4, "6C": 0 }), { successes: "7", best: "6B", texte: "6A ×4, 6B ×3" });
  assert.deepEqual(V.bilanCotations("Fontainebleau bloc", {}), { successes: "", best: "", texte: "" });
});

test("un match : la durée, le résultat, le ressenti", () => {
  const html = V.formulaire(modele("tennis"));
  assert.match(plat(html), /Résultat Victoire Défaite Entraînement/);
  assert.match(html, /data-pick="extras\.match_result" data-v="Defaite"/, "la valeur enregistrée ne change pas, seul l'accent s'ajoute à l'écran");
  assert.match(plat(V.formulaire(modele("football"))), /Score de ton équipe.*Score adverse/);
});

test("SEA-13 : le ressenti est un curseur, jamais dix boutons", () => {
  for (const sport of ["running", "muscu_gym", "bouldering", "yoga"]) {
    const html = V.formulaire(modele(sport, { rpe: 6 }));
    assert.equal((html.match(/type="range"/g) || []).length, 1, sport);
    assert.match(html, /aria-valuetext="6, soutenu"/);
  }
});

test("les 260 sports s'affichent, sans libellé vide ni mot anglais oublié dans les choix", () => {
  for (const s of TitanSports.all()) {
    const o = V.optionnelles(s.id, vide);
    const html = V.formulaire(modele(s.id, { ouverts: o.map((x) => x.id) }));
    assert.doesNotMatch(html, /undefined|\[object|NaN/, s.id);
    for (const x of o) assert.ok(x.label && !/\b(Type de seance|Resultat|Denivele|gagnes?|reussi)\b/.test(x.label), `${s.id} : ${x.label}`);
    assert.doesNotMatch(plat(html), /\b(Competition|Defaite|Entrainement|Intensite|Recuperation|Fractionne|Seche|Defenseur)\b/, s.id);
  }
});

test("rien de ce qu'une personne a tapé ne devient du code", () => {
  const html = V.formulaire(modele("muscu_gym", { note: "</textarea><script>x</script>", ouverts: ["note"], exercises: [{ name: '"><img src=x>', ouvert: true, sets: [{ weight: '"><b>', reps: "" }] }] }));
  assert.doesNotMatch(html, /<script>|<img src=x|<b>/);
});
