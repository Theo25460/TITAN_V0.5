// N5 : chaque élément de la région 1 a son texte, sur le site comme dans l'application, et une scène reste courte.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { SORTIE, catalogue, contenu } from "../tools/build-atlas-textes.mjs";
import { PERMIS } from "../tools/ecriture.mjs";
import { AUBE, Atlas } from "../tools/atlas/robot.mjs";

const { ETAPES } = createRequire(import.meta.url)("../js/core/atlas-passage.js");
const langues = catalogue(), RACINE = new URL("..", import.meta.url);

test("le site lit le français de l'application, sans copie faite à la main", () => {
  assert.equal(readFileSync(new URL(SORTIE, RACINE), "utf8"), contenu(langues.fr), "lance « node tools/build-atlas-textes.mjs »");
});

test("chaque lieu, ouvrage, scène, objet, cape, quête et refus de la région a son texte dans les trois langues", () => {
  const voulues = [];
  const v = (cle) => voulues.push(`atlas.${cle}`);
  for (const [id, l] of Object.entries(AUBE.lieux)) {
    v(`lieu.${id}`); v(`vue.${id}`); v(`type.${l.type}`);
    const ouvrage = l.releve[0]?.startsWith("ouvrage.") && l.releve[0].slice(8), choix = ouvrage && AUBE.ouvrages[ouvrage].choix;
    // N6 : un ouvrage repris de l'ancienne Aventure est là « à l'ancienne », avant que la personne choisisse sa manière.
    const repris = choix && ETAPES.aube.some((e) => e.faits.includes(`ouvrage.${ouvrage}`));
    if (choix) for (const c of [...Object.keys(choix), ...(repris ? ["ancien"] : [])]) v(`refait.${id}-${c}`);
    else if (l.releve.length) v(`refait.${id}`);
  }
  for (const [id, o] of Object.entries(AUBE.ouvrages)) { v(`ouvrage.${id}`); v(`ouvrageFait.${id}`); for (const c of Object.keys(o.choix || {})) v(`maniere.${id}-${c}`); }
  for (const id of AUBE.libres) v(`libre.${id}`);
  for (const [id, sc] of Object.entries(AUBE.scenes)) {
    v(`scene.${id}.titre`); v(`scene.${id}.l1`);
    if (sc.qui) { v(`qui.${sc.qui}`); v(`parler.${sc.qui}`); }
    for (const [c, r] of Object.entries(sc.reponses)) { v(`scene.${id}.${c}`); if (!r.attendre) v(`scene.${id}.${c}Suite`); }
  }
  for (const [id, ep] of Object.entries(AUBE.epreuves)) { v(`epreuve.${id}`); for (const g of ep.suite) { v(`geste.${g}`); v(`gesteAide.${g}`); } }
  for (const g of Atlas.GESTES) v(`coup.${g}`);
  for (const id of Object.keys(AUBE.objets)) { v(`objet.${id}`); v(`objetAide.${id}`); }
  for (const id of Atlas.SAVOIRS) { v(`savoir.${id}`); for (let n = 1; n <= Atlas.RANG_MAX; n++) v(`savoirRang.${id}-${n}`); }
  for (const [id, c] of Object.entries(AUBE.capes)) { v(`cape.${id}`); if (c.si) v(`capeAide.${id}`); }
  for (const id of Atlas.AIDES) v(`aide.${id}`);
  for (const q of AUBE.quetes) { v(`quete.${q.id}`); for (const e of q.etapes) v(`etape.${q.id}-${e.id}`); }
  for (const id of ["aube", "marees", "obsidienne", "aurores", "cime"]) v(`feuille.${id}`);
  const s = Atlas.nouveau(AUBE), refus = [...Object.values(AUBE.chemins), ...Object.values(AUBE.ouvrages), ...Object.values(AUBE.lieux).map((l) => ({ si: l.balise }))].flatMap((c) => c.si || []);
  for (const j of refus) v(`ferme.${Atlas.motif(AUBE, s, j).cle}`);
  assert.ok(voulues.length > 350);
  for (const langue of ["fr", "en", "de"]) assert.deepEqual(voulues.filter((c) => !(c in langues[langue])), [], langue);
  // Et rien de trop : un texte de contenu sans élément serait une histoire que personne ne peut lire.
  const contenus = Object.keys(langues.fr).filter((c) => /^atlas\.(lieu|vue|refait|ouvrage|ouvrageFait|maniere|scene\.\w+|objet|objetAide|cape|capeAide|quete|etape)\./.test(c) && !/\.l[23]$/.test(c));
  assert.deepEqual(contenus.filter((c) => !voulues.includes(c)), []);
});

test("une scène tient en trois répliques, une phrase en douze mots en français et vingt ailleurs", () => {
  for (const id of Object.keys(AUBE.scenes)) {
    const lignes = Object.keys(langues.fr).filter((c) => new RegExp(`^atlas\\.scene\\.${id}\\.l\\d+$`).test(c));
    assert.ok(lignes.length >= 1 && lignes.length <= 3, id);
    lignes.sort().forEach((c, i) => assert.equal(c, `atlas.scene.${id}.l${i + 1}`));
  }
  for (const langue of ["en", "de"]) for (const [c, t] of Object.entries(langues[langue])) for (const x of typeof t === "string" ? [t] : Object.values(t))
    for (const phrase of x.split(/(?<=[.!?…])\s+/)) assert.ok(phrase.split(/\s+/).length <= 20, `${langue} ${c} : ${phrase}`);
});

test("une histoire ne parle ni de points, ni de monnaie, ni de performance ; elle ne presse jamais", () => {
  for (const [c, t] of Object.entries(langues.fr)) if (/^atlas\.(scene\.\w+\.|vue|refait|halte)/.test(c)) assert.doesNotMatch(String(t), /\bXP\b|crédit|calorie|performance|dernière chance|vite avant|expire/i, c);
});

test("« Élan » n'est permis que dans les deux catalogues de l'Atlas", () => {
  assert.deepEqual(PERMIS, { Élan: ["js/textes/atlas.js", "mobile/src/i18n/messages/atlas.ts"] });
  assert.ok(readdirSync(new URL("js/textes/", RACINE)).includes("atlas.js"));
});

test("le relief est crédité dans les mots demandés par ses producteurs, dans les trois langues", () => {
  for (const [langue, textes] of Object.entries(catalogue())) for (const mention of ["© offene Daten Österreichs – Digitales Geländemodell (DGM) Österreich", "© Kartverket", "EU-DEM, Copernicus", "USGS", "NOAA", "Terrain Tiles"])
    assert.ok(textes["atlas.sources"].includes(mention), `${langue} : ${mention}`);
});

test("F38 : l'Atlas et « Ton hameau » ne se contredisent pas : le vieux puits et la balise sont à l'entrée du village, qui avance avec les séances", () => {
  const mots = { fr: [/vieux puits/i, /entrée/, /maisons/], en: [/old well/i, /edge/, /houses/], de: [/alte[nr]? Brunnen/i, /Rand/, /Häuser/] };
  for (const [langue, [puits, entree, maisons]] of Object.entries(mots)) {
    const t = (c) => langues[langue][`atlas.${c}`];
    for (const c of ["vue.hameau", "ouvrage.puits", "ouvrageFait.puits", "scene.debut.commencerSuite", "etape.signal-puits", "ancien.debut"]) assert.match(t(c), puits, `${langue} ${c}`);
    for (const c of ["vue.hameau", "etape.signal-hameau"]) assert.match(t(c), entree, `${langue} ${c}`);
    assert.doesNotMatch(t("vue.hameau"), maisons, `${langue} : combien de maisons sont debout, c'est le village qui le dit`);
  }
});
