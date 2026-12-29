// HUMAN DESIGN III, lot L0 : les composants de js/ui dessinent sans lire de données. Ici, on vérifie ce qu'ils garantissent :
// géométrie des graphiques, noms accessibles, textes échappés, valeurs lisibles sans la couleur.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
require("../js/app/icons.js");
require("../js/app/sport-icons.js");
const { texte } = require("../js/textes/fr.js");
const UI = require("../js/ui/base.js");
Object.assign(UI, require("../js/ui/commandes.js"), require("../js/ui/graphiques.js"));

const compte = (html, motif) => (html.match(motif) || []).length;
const nombres = (chemin) => chemin.match(/-?\d+(?:\.\d+)?/g).map(Number);

test("un texte vient du fichier de textes : valeurs insérées, pluriel, clé inconnue visible", () => {
  assert.equal(texte("commun.fermer"), "Fermer");
  assert.equal(texte("etats.attente", { n: 1 }), "1 séance en attente");
  assert.equal(texte("etats.attente", { n: 3 }), "3 séances en attente");
  assert.equal(texte("etats.attente", { n: 0 }), "0 séance en attente");
  assert.equal(texte("rien.du.tout"), "rien.du.tout");
});

test("chaque texte reçu est échappé, dans le contenu comme dans les attributs", () => {
  const piege = `<img src=x onerror="alert(1)">`;
  const pieces = [
    UI.bouton({ libelle: piege }), UI.boutonIcone({ icone: "plus", nom: piege }), UI.rangee({ titre: piege, detail: piege, valeur: piege }),
    UI.segments({ nom: piege, vues: [{ id: "a", libelle: piege }, { id: "b", libelle: "B" }], actif: "a" }), UI.filtre({ libelle: piege }),
    UI.champ({ id: "x", libelle: piege, valeur: piege, unite: piege }), UI.semaine({ jours: [{ lettre: piege, nom: piege, numero: piege }] }),
    UI.barre({ valeur: 1, max: 2, nom: piege }), UI.bandeau({ texte: piege }), UI.vide({ phrase: piege }),
    UI.barres({ phrase: piege, valeurs: [1, 2], libelles: [piege, "b"], reperes: [{ index: 0, texte: piege }] }),
    UI.crete({ nom: piege, minutes: [1, 2], libelles: [piege, "b"] }), UI.ligne({ phrase: piege, valeurs: [1, 2], libelles: [piege, "b"] }),
    UI.programme({ phrase: piege, lignes: [{ nom: piege, famille: "force", forces: [1] }], libelles: [piege] }),
  ];
  for (const html of pieces) {
    assert.doesNotMatch(html, /<img src=x/);
    assert.doesNotMatch(html, /="[^"]*<img/);
  }
});

test("le bouton principal est citron pour une séance, sinon de la couleur de l'espace", () => {
  assert.match(UI.bouton({ libelle: "Enregistrer la séance", seance: true }), /^<button type="button" class="bt j s">/);
  assert.match(UI.bouton({ libelle: "Prévoir" }), /class="bt j"/);
  assert.match(UI.bouton({ libelle: "Annuler", genre: "second" }), /class="bt c"/);
  assert.match(UI.bouton({ libelle: "Tout voir", genre: "texte", href: "/journal" }), /^<a class="bt t" href="\/journal">/);
});

test("DES-11 : une icône seule a toujours un nom accessible, une icône décorative reste muette", () => {
  assert.match(UI.boutonIcone({ icone: "close", nom: "Fermer" }), /aria-label="Fermer"/);
  assert.throws(() => UI.boutonIcone({ icone: "close" }), /nom/);
  assert.match(UI.bouton({ libelle: "Démarrer", icone: "play" }), /<svg[^>]*aria-hidden="true"/);
});

test("l'interrupteur est une case nommée, son état se lit et sa rangée entière se touche", () => {
  const html = UI.interrupteur({ libelle: "Animations réduites", detail: "Moins de mouvement", coche: true, attrs: { "data-animations": true } });
  assert.match(html, /^<label class="lig inter">/);
  assert.match(html, /<input type="checkbox" role="switch" switch checked data-animations>/);
  assert.match(html, /Animations réduites.*Moins de mouvement/s);
  assert.doesNotMatch(UI.interrupteur({ libelle: "A" }), / checked/);
});

test("le choix en liste : la note se lit sous le titre, jamais à côté", () => {
  const html = UI.choix({ nom: "Partage", liste: true, actif: "a", options: [{ id: "a", libelle: "Mes séances", note: "Dates <et> durées" }, { id: "b", libelle: "Rien" }] });
  assert.match(html, /<span class="c"><span class="t-ligne">Mes séances<\/span><span class="t-secondaire">Dates &lt;et&gt; durées<\/span><\/span>/);
  assert.equal(compte(html, /t-secondaire/g), 1, "sans note, rien dessous");
});
test("le choix sans réponse d'avance : des cercles vides, en dessin seulement ; chaque réponse reste un bouton radio non coché", () => {
  const options = [{ id: "a", libelle: "Mes séances" }, { id: "b", libelle: "Mes séances et mon ressenti" }];
  const html = UI.choix({ nom: "Partage", liste: true, cercles: true, actif: "", options });
  assert.match(html, /^<div class="choix liste cercles" role="radiogroup"/);
  assert.equal(compte(html, /role="radio" data-choix="[ab]" aria-checked="false"/g), 2);
  assert.equal(compte(html, /tabindex="0"/g), 1, "le clavier entre par la première");
  // Le cercle n'est pas dans la page : rien de plus à lire. Une liste qui a déjà sa réponse ne change pas, un choix en ligne non plus.
  assert.equal(html.replace(" cercles", ""), UI.choix({ nom: "Partage", liste: true, actif: "", options }));
  assert.doesNotMatch(UI.choix({ nom: "Partage", cercles: true, actif: "", options }), /cercles/);
});
test("le choix : une seule réponse, une seule dans l'ordre de tabulation", () => {
  const html = UI.choix({ nom: "Jours", options: [1, 2, 3].map((n) => ({ id: n, libelle: n })), actif: 2 });
  assert.match(html, /role="radiogroup" aria-label="Jours"/);
  assert.equal((html.match(/aria-checked="true"/g) || []).length, 1);
  assert.equal((html.match(/tabindex="0"/g) || []).length, 1);
  assert.match(html, /data-choix="2" aria-checked="true" tabindex="0"/);
});

test("les segments : deux ou trois vues, une seule choisie, une seule dans l'ordre de tabulation", () => {
  const vues = [{ id: "a", libelle: "Déjà faite" }, { id: "b", libelle: "En direct" }];
  const html = UI.segments({ nom: "Mode", vues, actif: "b" });
  assert.equal(compte(html, /role="tab"/g), 2);
  assert.equal(compte(html, /aria-selected="true"/g), 1);
  assert.match(html, /data-vue="a" aria-selected="false" tabindex="-1"/);
  assert.throws(() => UI.segments({ nom: "Trop", vues: [1, 2, 3, 4].map((id) => ({ id, libelle: id })), actif: 1 }), /trois/);
  // Des vues qui ont chacune leur adresse sont des liens : le retour et l'ouverture dans un nouvel onglet marchent.
  const liens = UI.segments({ nom: "Progrès", vues: [{ id: "a", libelle: "Séances", href: "/journal" }, { id: "b", libelle: "Records", href: "/records" }], actif: "b" });
  assert.match(liens, /^<nav class="seg" aria-label="Progrès">/);
  assert.match(liens, /href="\/records" aria-current="page"/);
});

test("le ressenti nomme chaque valeur : le curseur se lit et se règle sans voir la couleur", () => {
  const noms = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(UI.ressenti);
  assert.deepEqual(noms, ["très facile", "très facile", "facile", "facile", "soutenu", "soutenu", "dur", "dur", "maximal", "maximal"]);
  const html = UI.curseur({ id: "r", valeur: 6 });
  assert.match(html, /<input type="range"[^>]*min="1" max="10" step="1" value="6"/);
  assert.match(html, /aria-valuetext="6, soutenu"/);
  assert.match(html, /<output[^>]*>6, soutenu<\/output>/);
  assert.match(UI.curseur({ id: "r", valeur: null }), /<output[^>]*>À régler<\/output>/);
});

test("la ligne de série : dernière fois, charge, répétitions, coche nommée", () => {
  const html = UI.serie({ numero: 3, derniere: "80 × 7", charge: "82,5", repetitions: 8, active: true });
  assert.match(html, /aria-label="Charge de la série 3, en kilos"/);
  assert.match(html, /aria-label="Répétitions de la série 3"/);
  assert.match(html, /aria-pressed="false" aria-label="Série 3 faite"/);
  assert.match(UI.serie({ numero: 1, charge: "80", repetitions: 8, faite: true }), /aria-pressed="true"/);
});

test("la semaine : fait, prévu et aujourd'hui se disent avec des mots", () => {
  const html = UI.semaine({ jours: [
    { lettre: "L", nom: "Lundi 21", numero: 21, etat: "fait", famille: "force", sport: "sport-weightlifting", detail: "musculation" },
    { lettre: "M", nom: "Mardi 22", numero: 22, etat: "prevu", famille: "endurance", sport: "sport-running", detail: "course", aujourdhui: true },
    { lettre: "M", nom: "Mercredi 23", numero: 23 },
  ] });
  assert.match(html, /Lundi 21, fait : musculation/);
  assert.match(html, /Mardi 22, aujourd’hui, prévu : course/);
  assert.match(html, /Mercredi 23, repos/);
  assert.equal(compte(html, /<li/g), 3);
});

test("la barre d'avancement donne sa valeur, ne dépasse jamais 100 % et supporte un maximum nul", () => {
  assert.match(UI.barre({ valeur: 72, max: 100, nom: "100 km en décembre" }), /role="progressbar" aria-label="100 km en décembre" aria-valuemin="0" aria-valuemax="100" aria-valuenow="72"/);
  assert.match(UI.barre({ valeur: 150, max: 100, nom: "x" }), /width:100%/);
  assert.match(UI.barre({ valeur: 1, max: 0, nom: "x" }), /width:0%/);
});

test("un zéro est une valeur : la rangée l'affiche", () => {
  assert.match(UI.rangee({ titre: "Séries", valeur: 0 }), />0</);
  assert.doesNotMatch(UI.rangee({ titre: "Séries" }), /class="d"/);
});

test("la ligne : une mesure absente n'est ni dessinée ni lue comme un zéro", () => {
  const html = UI.ligne({ phrase: "Ton poids", valeurs: [null, 70, undefined, 72, ""], libelles: ["a", "b", "c", "d", "e"] });
  assert.equal(compte(html, /class="gr-p/g), 2);
  const xs = nombres(/points="([^"]+)"/.exec(html)[1]).filter((_, i) => !(i % 2));
  assert.deepEqual(xs, [25, 75], "les mesures gardent leur place dans le temps");
  assert.equal(compte(html, /<td>Aucune mesure<\/td>/g), 3);
  assert.match(html, /aria-valuetext="e, Aucune mesure"/);
  assert.match(html, /class="gr-fin"[^>]*>72</);
  assert.match(html, /class="gr-debut"[^>]*>70</);
  const vide = UI.ligne({ phrase: "Rien", valeurs: [null, null], libelles: ["a", "b"] });
  assert.doesNotMatch(vide, /NaN|Infinity|undefined|gr-p/);
});

test("un format reçoit la valeur seule, jamais le rang de la période", () => {
  const recus = [], format = (...a) => { recus.push(a.length); return String(a[0]); };
  UI.crete({ nom: "Temps", minutes: [10, 20], libelles: ["a", "b"], format });
  UI.barres({ phrase: "Volume", valeurs: [1, 2], libelles: ["a", "b"], format });
  UI.ligne({ phrase: "Poids", valeurs: [1, 2], libelles: ["a", "b"], format });
  assert.deepEqual([...new Set(recus)], [1]);
});

test("la crête : une barre fine par semaine, hauteur en minutes, un point pour une semaine de repos, semaine en cours en dernier", () => {
  const minutes = [100, 200, 0, 50];
  const html = UI.crete({ nom: "Temps actif", minutes, libelles: ["s1", "s2", "s3", "s4"] });
  const chemins = [...html.matchAll(/<path class="(m|m ici)" d="([^"]+)"/g)].map((m) => ({ classe: m[1], n: nombres(m[2]) }));
  assert.equal(chemins.length, 3, "une semaine de repos n'a pas de barre");
  assert.equal(compte(html, /<path class="v" /g), 1, "elle garde sa place, avec un point");
  assert.equal(chemins.at(-1).classe, "m ici", "la semaine en cours est la dernière");
  assert.equal(chemins.filter((c) => c.classe === "m ici").length, 1);
  assert.deepEqual(chemins.map((c) => c.n[0]), [125, 375, 875], "chaque barre est au milieu de sa semaine");
  assert.ok(chemins.every((c) => c.n[1] === 100), "toutes partent de zéro");
  assert.equal(chemins[1].n[2], 6, "le maximum prend 94 % de la hauteur : son bout arrondi reste dans le dessin");
  assert.equal(chemins[0].n[2], 53, "la moitié du maximum fait la moitié de la hauteur");
  assert.equal(compte(html, /<tr>/g), 5, "un tableau de valeurs : quatre semaines et l'en-tête");
});

test("la crête d'une première séance montre le premier sommet, et une histoire vide ne casse rien", () => {
  assert.match(UI.crete({ nom: "Temps actif", minutes: [0, 0, 45], libelles: ["a", "b", "c"] }), /class="m ici"/);
  assert.doesNotMatch(UI.crete({ nom: "Temps actif", minutes: [0, 0, 0], libelles: ["a", "b", "c"] }), /NaN|Infinity/);
  assert.doesNotMatch(UI.crete({ nom: "Temps actif", minutes: [], libelles: [] }), /NaN|Infinity/);
});

test("les barres partent de zéro, avec trois repères d'axe ronds au plus", () => {
  const html = UI.barres({ phrase: "Tu cours plus", valeurs: [14, 28, 0, 20], libelles: ["a", "b", "c", "d"], moyenne: 18, unite: "km", famille: "endurance" });
  assert.deepEqual([...html.matchAll(/class="gr-y"[^>]*>([^<]+)</g)].map((m) => m[1]), ["30", "15", "0"]);
  const hauteurs = [...html.matchAll(/class="gr-b[^"]*" style="height:([\d.]+)%/g)].map((m) => Number(m[1]));
  assert.deepEqual(hauteurs, [46.7, 93.3, 0, 66.7]);
  assert.match(html, /<td>28 km<\/td>/);
  assert.equal(compte(html, /class="gr-b ici"/g), 1, "seule la période en cours est pleine");
});

test("l'échelle des barres reste ronde quelle que soit la grandeur", () => {
  assert.deepEqual([28, 7, 104, 0.8, 1180, 0].map((max) => UI.sommet(max)), [30, 8, 120, 0.8, 1200, 1]);
  assert.deepEqual([3, 5, 25].map((max) => UI.sommet(max, true)), [4, 6, 30], "des nombres entiers gardent un repère entier au milieu");
});

test("la ligne : le dernier point est étiqueté, et une allure plus rapide monte", () => {
  const y = (html) => nombres(/points="([^"]+)"/.exec(html)[1]).filter((_, i) => i % 2);
  const allure = UI.ligne({ phrase: "Et un peu plus vite", valeurs: [352, 340, 329], libelles: ["a", "b", "c"], inverse: true, format: (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` });
  const [a, b, c] = y(allure);
  assert.ok(a > b && b > c, "moins de secondes par kilomètre : la courbe monte");
  assert.match(allure, /class="gr-fin"[^>]*>5:29</);
  // La première valeur s'écrit du côté où la courbe ne va pas : sinon la courbe la barre.
  const debut = (valeurs) => /class="(gr-debut[^"]*)"/.exec(UI.ligne({ phrase: "Cotation", valeurs, libelles: valeurs.map(String) }))[1];
  assert.equal(debut([2, 1, 1]), "gr-debut haut", "elle descend : la valeur au-dessus");
  assert.equal(debut([1, 2, 2]), "gr-debut", "elle monte : la valeur en dessous");
  assert.equal(debut([2, 2, 1]), "gr-debut haut", "plate puis descend");
  const poids = y(UI.ligne({ phrase: "Plus lourd", valeurs: [60, 80], libelles: ["a", "b"] }));
  assert.ok(poids[0] > poids[1]);
  assert.doesNotMatch(UI.ligne({ phrase: "Une seule", valeurs: [60], libelles: ["a"] }), /NaN|Infinity/);
  assert.doesNotMatch(UI.ligne({ phrase: "Plate", valeurs: [60, 60], libelles: ["a", "b"] }), /NaN|Infinity/);
});

test("chaque graphique se lit au clavier et au toucher : un curseur nommé, borné au nombre de périodes", () => {
  const html = UI.barres({ phrase: "Tu cours plus", valeurs: [1, 2, 3], libelles: ["a", "b", "c"] });
  assert.match(html, /<input type="range" class="gr-lecture" min="0" max="2" step="1" value="2" aria-label="Tu cours plus" aria-valuetext="c, 3">/);
  assert.match(html, /<h2 class="t-section">Tu cours plus<\/h2>/);
});

test("le programme : une ligne par sport, quatre forces de couleur, et des mots pour le lire", () => {
  const html = UI.programme({ phrase: "Tes sports", lignes: [{ nom: "Course", famille: "endurance", forces: [0, 1, 4, 9] }], libelles: ["a", "b", "c", "d"], valeurs: [["repos", "1 séance", "4 séances", "9 séances"]] });
  assert.deepEqual([...html.matchAll(/data-force="(\d)"/g)].map((m) => m[1]), ["0", "1", "4", "4"]);
  assert.match(html, /<th scope="row">Course<\/th><td>repos<\/td>/);
});

test("un squelette n'a pas de texte visible, et le dit une fois aux lecteurs d'écran", () => {
  const html = UI.squelette({ forme: "rangees", nombre: 3 });
  assert.equal(compte(html, /class="sq-rangee"/g), 3);
  assert.match(html, /class="hors-ecran" role="status">Chargement</);
});

test("les parts : une barre par sport, depuis zéro, son nom et sa valeur écrits, un tableau pour le reste", () => {
  const html = UI.parts({ phrase: "Course en tête : 50 % de ton temps", lignes: [{ nom: "Course", famille: "endurance", valeur: 120, texte: "2 h" }, { nom: "Yoga <b>", famille: "mobilite", valeur: 30, texte: "30 min" }] });
  assert.match(html, /<h2 class="t-section">Course en tête/);
  assert.deepEqual([...html.matchAll(/width:([\d.]+)%/g)].map((m) => m[1]), ["100", "25"]);
  assert.match(html, /data-famille="mobilite"/);
  assert.doesNotMatch(html, /<b>/);
  assert.equal((html.match(/<tr>/g) || []).length, 3);
  assert.match(html, /<caption>Course en tête : 50 % de ton temps<\/caption>/);
});
