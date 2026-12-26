// N7 : le bilan sur papier. Chaque dessin du laboratoire s'y retrouve, rien ne sort de la page, rien ne se perd.
process.env.TZ = "UTC";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { NOW, SCENES, calculer } from "./fixtures/labo-scenes.mjs";
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
globalThis.titanIcon = () => "";
require("../js/textes/fr.js");
require("../js/textes/laboratoire.js");
for (const f of ["core/format", "training-store", "core/effort", "core/sports-catalog", "core/sports", "sport-insights", "core/progress", "core/progression", "core/structure", "core/week-plan", "core/exercices", "core/exercices-fr", "core/quarters", "core/training-block", "core/reponses", "core/resume-trace", "core/laboratoire", "core/laboratoire-mots", "core/pdf", "core/bilan-pdf", "core/laboratoire-bilan"]) { try { require(`../js/${f}.js`); } catch (e) { if (e.code !== "MODULE_NOT_FOUND") throw e; } }
for (const f of ["base", "commandes", "graphiques", "graphiques-labo"]) require(`../js/ui/${f}.js`);
TitanSports.ensure();
require("../js/app/progres.js");
const L = TitanLaboratoire, M = require("../js/app/laboratoire-mots.js"), B = require("../js/core/bilan-pdf.js");

const latin = (octets) => Buffer.from(octets).toString("latin1");
/** Tout ce que le document écrit, chaque texte à sa place. */
const ecrits = (s) => [...s.matchAll(/\/([NG]) ([\d.]+) Tf (-?[\d.]+) (-?[\d.]+) Td \(((?:\\.|[^\\)])*)\) Tj/g)].map((m) => ({ police: m[1], taille: Number(m[2]), x: Number(m[3]), y: Number(m[4]), t: m[5].replace(/\\(\d{3})/g, (_, o) => new TextDecoder("windows-1252").decode(Uint8Array.of(parseInt(o, 8)))).replace(/\\(.)/g, "$1") }));
/** Chaque point tracé : les traits, les surfaces et les coins des rectangles. */
const traces = (s) => [...[...s.matchAll(/(-?[\d.]+) (-?[\d.]+) [ml]\b/g)].map((m) => [Number(m[1]), Number(m[2])]), ...[...s.matchAll(/(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) re/g)].flatMap((m) => [[Number(m[1]), Number(m[2])], [Number(m[1]) + Number(m[3]), Number(m[2]) + Number(m[4])]])];
const bilan = (sections, o = {}) => latin(B.creer({ langue: "fr", titre: "Bilan de décembre 2026", periode: "Du 1 au 24 décembre 2026", bref: [["Séances", "12"], ["Temps de sport", "9 h 40"]], motTitre: "Ton mot", mot: "", sections, pied: "Créé avec TITAN.", ...o }));
const section = (r, now) => { const d = M.dire(r); return { question: d.question || "Durée dans le temps", detail: d.detail, modele: M.modele(r, { now }), chiffre: d.chiffre, textes: [d.phrase, ...d.suite], discrets: [d.base, d.manque?.phrase, d.detailManque, ...d.prudence], lignes: d.comparaison?.lignes || [], phraseLignes: d.comparaison?.phrase || "" }; };

test("chaque réponse du laboratoire tient dans la page : ni trait ni mot dehors", () => {
  const formes = new Set();
  for (const [nom, quoi, ctx] of SCENES) {
    const r = calculer(L, quoi, ctx), x = section(r, ctx.now || NOW), s = bilan([x]);
    if (x.modele) formes.add(x.modele.forme);
    assert.doesNotMatch(s, /NaN|undefined|Infinity/, nom);
    for (const [px, py] of traces(s)) assert.ok(px >= 47.9 && px <= 547.1 && py >= 40 && py <= 794.1, `${nom} : un trait à ${px}, ${py}`);
    for (const e of ecrits(s)) {
      const l = TitanPdf.largeur(e.t, e.taille, e.police === "G");
      assert.ok(e.x >= 47.9 && e.x + l <= 547.6, `${nom} : « ${e.t} » va de ${e.x} à ${e.x + l}`);
      assert.ok(e.y >= 30 && e.y <= 800, `${nom} : « ${e.t} » à ${e.y}`);
    }
    const dit = ecrits(s).map((e) => e.t).join(" ").replace(/\u00a0/g, " ");
    assert.ok(dit.includes(x.question.replace(/[\u00a0\u202f]/g, " ")), `${nom} : la question manque`);
    if (x.chiffre) assert.ok(dit.includes(x.chiffre.replace(/[\u00a0\u202f−]/g, (c) => (c === "−" ? "–" : " "))), `${nom} : « ${x.chiffre} » manque`);
  }
  assert.deepEqual([...formes].sort(), ["annee", "barres", "charge", "courbes", "croise", "groupes", "ligne", "nuage", "parts"], "toutes les formes sont dessinées");
});

test("deux textes ne se posent jamais l'un sur l'autre", () => {
  for (const [nom, quoi, ctx] of SCENES) {
    const e = ecrits(bilan([section(calculer(L, quoi, ctx), ctx.now || NOW)])).map((x) => ({ ...x, l: TitanPdf.largeur(x.t, x.taille, x.police === "G") }));
    for (let i = 0; i < e.length; i++) for (let k = i + 1; k < e.length; k++) {
      const a = e[i], b = e[k];
      const cote = Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x), haut = Math.min(a.y + a.taille * 0.7, b.y + b.taille * 0.7) - Math.max(a.y, b.y);
      assert.ok(cote <= 0.5 || haut <= 0.5, `${nom} : « ${a.t} » et « ${b.t} » se touchent`);
    }
  }
});

test("le mot de l'athlète est gardé entier, même long ; vide, il ne laisse pas de titre orphelin", () => {
  const mot = `${"Mois chargé au travail, mais j'ai tenu deux séances par semaine. ".repeat(12)}\n\nFin (vraiment).`, long = ecrits(bilan([], { mot }));
  const dit = long.map((e) => e.t).join(" ");
  assert.equal((dit.match(/deux séances par semaine/g) || []).length, 12);
  assert.ok(dit.includes("Fin (vraiment)."));
  assert.ok(long.some((e) => e.t === "Ton mot"));
  assert.ok(!ecrits(bilan([])).some((e) => e.t === "Ton mot"));
});

test("le document porte sa période, ses nombres et son pied, et ne contient ni compte ni auteur", () => {
  const s = bilan([]), dit = ecrits(s).map((e) => e.t);
  for (const t of ["Bilan de décembre 2026", "Du 1 au 24 décembre 2026", "Séances", "12", "Temps de sport", "9 h 40", "Créé avec TITAN."]) assert.ok(dit.some((x) => x.replace(/\u00a0/g, " ") === t), t);
  assert.doesNotMatch(s, /\/Author|\/CreationDate|@/);
});

test("la même période d'avant se reconnaît sans couleur : un pointillé et une légende écrite", () => {
  const [, quoi, ctx] = SCENES.find(([, q, c]) => { const m = M.modele(calculer(L, q, c), { now: NOW }); return m?.forme === "courbes" && m.series.length > 1; });
  const m = M.modele(calculer(L, quoi, ctx), { now: NOW }), s = bilan([section(calculer(L, quoi, ctx), NOW)]);
  assert.match(s, /\[3 3\] 0 d/);
  for (const x of m.series) assert.ok(ecrits(s).some((e) => e.t.replace(/\u00a0/g, " ") === x.nom.replace(/\u00a0/g, " ")), x.nom);
});

test("dix analyses font plusieurs pages, chacune numérotée", () => {
  const dix = SCENES.slice(0, 10).map(([, q, c]) => section(calculer(L, q, c), NOW)), s = bilan(dix), pages = (s.match(/\/Type \/Page /g) || []).length;
  assert.ok(pages >= 3, `${pages} pages`);
  for (let i = 1; i <= pages; i++) assert.ok(ecrits(s).some((e) => e.t === `${i} / ${pages}`), `page ${i}`);
});
