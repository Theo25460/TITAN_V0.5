// Le jeu du village, emballé pour le site et l'application : à jour, sans adresse, sans texte exécuté, dans une règle qui n'ouvre aucun réseau.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import * as Textes from "../tools/grand-jeu/village/jeu/textes.mjs";
import { catalogue } from "../tools/build-atlas-textes.mjs";
import { tout } from "../tools/build-village-jeu.mjs";
import { enTetes } from "../tools/lib/en-tetes.mjs";
import { FICHES } from "../tools/grand-jeu/village/jeu/batiments.mjs";
import { CLOTURE, LANGUES, PARTIE, PIEGE } from "../tools/village/langues-jeu.mjs";

const Messages = createRequire(import.meta.url)("../js/core/village-messages.js");
const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url)), fichiers = await tout(), html = fichiers["mobile/assets/village/jeu.html"], jeu = fichiers["village/jeu.js"], donnees = fichiers["village/donnees.bin"];
const contenu = (b) => Object.keys(JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)))), base = contenu(donnees), places = JSON.parse(fichiers["mobile/assets/village/lots.json"]), entier = fichiers["mobile/assets/village/donnees.bin"];
const lots = Object.fromEntries(Object.entries(fichiers).filter(([f]) => f.startsWith("village/lots/")).map(([f, b]) => [f.slice(13, -4), b])), la = [...base, ...Object.values(lots).flatMap(contenu)];

test("les fichiers livrés sont à jour (node tools/build-village-jeu.mjs)", () => {
  for (const [f, corps] of Object.entries(fichiers)) assert.ok(lire(f).equals(Buffer.from(corps)), `${f} : relancer node tools/build-village-jeu.mjs`);
});
test("le parcours sur émulateur reconnaît la fin d'une attaque à un texte qui y est toujours", () => {
  const attendu = /^AFTER="([^"]+)"$/m.exec(String(lire("mobile/e2e/village-attack.sh")))[1];
  assert.equal(attendu, Textes.ABIME.laisser, "le bouton gratuit, pas la phrase : elle change avec les pièces");
});

test("aucun fichier à part, aucune adresse, aucune porte vers le réseau ou le stockage", () => {
  // Les balises de la page seule : le programme, lui, est lu juste après.
  assert.doesNotMatch(html.replace(/<(script|style)>[\s\S]*?<\/\1>/g, ""), /(?:src|href|action)=/);
  assert.doesNotMatch(html, /@import|WebSocket|EventSource|sendBeacon|sessionStorage|indexedDB|document\.cookie|window\.open|\beval\(|importScripts/);
  assert.doesNotMatch(fichiers["village/jeu.css"], /url\((?!data:)/);
  // three.js sait télécharger et l'essai du jeu gardait des séances inventées ; ici, « fetch » et « localStorage » sont les nôtres.
  assert.match(jeu, /const localStorage = \{ getItem: \(\) => null, setItem\(\) \{\} \};/);
  assert.match(jeu, /const fetch = async \(q\) => \{ const f = String\(q\.url \|\| q\)\.replace\("titan:\/\/jeu\/", ""\); if \(!PAQUET\.has\(f\)\) await reserve\.chercher\?\.\(f\); const b = PAQUET\.get\(f\); return b \?/);
  assert.doesNotMatch(jeu, /(?:window|self|globalThis)\.(?:fetch|localStorage)/);
});
test("tout ce que le jeu va lire est livré, et rien de l'essai : ni héron, ni sons écartés, ni planche d'images", () => {
  const sons = readdirSync(new URL("../tools/grand-jeu/village/sons-attaque/", import.meta.url)).filter((f) => f.endsWith(".mp3"));
  assert.deepEqual(la.filter((f) => /heron|atelier|apercu|IMAGE/.test(f)), []);
  for (const n of [...Object.keys(Textes.NOMS), "renard"]) for (const fin of [".glb", ".ktx2", ...(n === "renard" ? [] : ["-r.ktx2"])]) assert.ok(la.includes(`village/donnees/gens/${n}${fin}`), `${n}${fin}`); // sans le relief d'un seul habitant, le jeu ne s'ouvre pas
  const livres = la.filter((f) => f.startsWith("village/sons-attaque/") && f.endsWith(".mp3"));
  assert.ok(livres.length > 0 && livres.length < sons.length, `${livres.length}`);
  assert.match(jeu, /window\.TitanVignette/);
});
test("les licences des sons suivent le jeu", () => {
  const texte = lire("licenses/village.txt").toString(), dues = lire("tools/grand-jeu/village/sons-attaque/LICENCES.txt").toString().trim();
  assert.ok(texte.includes(dues), "licenses/village.txt : recopier tools/grand-jeu/village/sons-attaque/LICENCES.txt");
  // La page que voient les gens nomme chaque auteur et mène aux textes entiers ; elle reste hors des moteurs tant que le village est fermé.
  const page = lire("credits.html").toString();
  for (const mot of ["Freedoom", "MuseScore General", "Kenney", "MakeHuman", "three.js", "basis_universal", 'href="/licenses/village.txt"', 'content="noindex']) assert.ok(page.includes(mot), `credits.html : ${mot}`);
  assert.ok(contenu(lots.attaque).includes("village/sons-attaque/LICENCES.txt"));
});
test("la règle de l'application n'accepte que ces scripts et ces styles, par leur empreinte, et aucun réseau", () => {
  const regle = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  assert.match(regle, /^default-src 'none'; base-uri 'none'; form-action 'none'; /);
  assert.match(regle, /img-src data:; font-src data:; worker-src blob:; connect-src 'none'$/);
  assert.doesNotMatch(regle, /unsafe-inline|'unsafe-eval'|frame-src|\*|https?:/);
  assert.ok(html.indexOf("Content-Security-Policy") < html.indexOf("<style>") && html.indexOf("Content-Security-Policy") < html.indexOf("<script>"));
  const empreintes = (balise) => [...html.matchAll(new RegExp(`<${balise}>([\\s\\S]*?)</${balise}>`, "g"))].map((m) => `'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`);
  assert.equal(regle.match(/script-src ([^;]+)/)[1], ["'wasm-unsafe-eval'", ...empreintes("script")].join(" "));
  assert.equal(regle.match(/style-src ([^;]+)/)[1], empreintes("style").join(" "));
});
test("le site donne au cadre la même règle", () => {
  const regle = enTetes(lire("netlify.toml").toString("utf8"), "/village/")["content-security-policy"] ?? enTetes(lire("netlify.toml").toString("utf8"), "/village/")["Content-Security-Policy"];
  assert.equal(regle, "sandbox allow-scripts; default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src data:; font-src data:; worker-src blob:; connect-src 'none'");
});
test("le poids reste celui d'une page de jeu : six mégaoctets pour ouvrir un village neuf, dix-sept en tout, un peu plus de deux de programme, au plus", () => {
  assert.ok(donnees.length < 6e6, `${donnees.length}`);
  assert.ok(entier.length < 17e6, `${entier.length}`);
  assert.ok(html.length < 2.25e6, `${html.length}`);
});
test("un village neuf ne reçoit ni niveau plus haut, ni dégât, ni monstre, ni son d'attaque, ni habitant à venir ; chaque lot porte un nom permis et se retrouve à sa place", () => {
  assert.deepEqual(base.filter((f) => /-[23]\.(?:glb|webp)|degats|abime|bord\.webp|monstres|sons-attaque|arbre-[2-4]|-[23]-/.test(f)), []);
  // Le jeu ne les demande pas pour s'ouvrir : ils arrivent ensuite, ou au premier appui.
  assert.deepEqual(base.filter((f) => /\/(?!arbre|puits)[a-z]+-(?:1|ailes)\.glb$|vignette|\/sons\/|feuillage/.test(f)), []);
  assert.ok(!la.some((f) => f.endsWith("/feuillage.ktx2")), "une image que le jeu ne demande plus");
  assert.deepEqual([...new Set(base.map((f) => f.match(/gens\/([a-z]+)/)?.[1]).filter(Boolean))].sort(), ["isaure", "joren"]);
  assert.equal(new Set(la).size, la.length, "un fichier dans deux lots");
  for (const [nom, b] of Object.entries({ base: donnees, ...lots })) { const [de, l] = places[nom]; assert.ok(entier.subarray(de, de + l).equals(b), nom); }
  assert.deepEqual(Object.keys(places).sort(), ["base", ...Object.keys(lots)].sort());
  for (const nom of Object.keys(lots)) assert.deepEqual(Messages.lire(Messages.ecrire("besoin", { lots: [nom] })), { type: "besoin", lots: [nom] }, nom);
});
test("chaque phrase que le jeu montre seul existe en anglais et en allemand", () => {
  for (const [langue, l] of Object.entries(LANGUES)) {
    for (const k of ["VIE", "T", "VAGUE", "PIEGE", "ABIME"]) {
      assert.deepEqual(Object.keys(l[k]).sort(), Object.keys(Textes[k]).sort(), `${langue} ${k}`);
      for (const [q, v] of Object.entries(l[k])) assert.equal(typeof v, typeof Textes[k][q], `${langue} ${k}.${q}`);
    }
    assert.deepEqual(Object.keys(l.FICHES).sort(), Object.keys(FICHES).sort(), langue);
    assert.equal(l.voile.length, 2);
  }
  assert.deepEqual(Object.keys(CLOTURE).sort(), ["de", "en", "fr"]);
  for (const c of Object.values(CLOTURE)) assert.deepEqual(Object.keys(c).sort(), Object.keys(CLOTURE.fr).sort());
  // Sous un piège, le jeu dit la même chose que les deux listes.
  const mots = catalogue("village");
  for (const [l, p] of Object.entries(PIEGE)) assert.deepEqual([p.sauve(1), p.sauve(3), p.avec, p.plusieurs, p.peu], [mots[l]["village.vague.sauve"].one.replace("{count}", 1), mots[l]["village.vague.sauve"].other.replace("{count}", 3), mots[l]["village.vague.avec"], mots[l]["village.vague.plusieurs"], mots[l]["village.vague.peu"]], l);
});
test("ce qui manque pour tout réparer se compte avec le mot du jeu, dans chaque langue", () => {
  for (const [l, T] of [["fr", Textes.T], ["en", LANGUES.en.T], ["de", LANGUES.de.T]]) {
    assert.ok(PARTIE[l].manque(156).includes(T.pieces) && PARTIE[l].manque(156).includes("156"), `${l} : ${PARTIE[l].manque(156)}`);
    assert.ok(PARTIE[l].bouton(5, 7).includes("5") && PARTIE[l].bouton(5, 7).includes("7"), l);
  }
});
test("les prix, les niveaux de forge et le nombre de pièges du jeu sont ceux des règles", async () => {
  const jeu = await import("../tools/grand-jeu/village/jeu/vagues.mjs"), regles = await import("../tools/grand-jeu/progression/regles.mjs");
  assert.equal(jeu.PIEGES_MAX, regles.PIEGES_MAX);
  assert.deepEqual(Object.entries(jeu.PIEGES).map(([id, p]) => [id, p.prix, p.forge]), Object.entries(regles.PIEGES).map(([id, p]) => [id, p.prix, p.forge]));
});
test("le jeu ne demande jamais la taille d'une image à la carte graphique", () => {
  // Dans une branche du sol, cette question faisait tomber l'émulateur Android environ une fois sur deux. three.js la pose ailleurs, hors de toute branche.
  const dossier = new URL("../tools/grand-jeu/village/jeu/", import.meta.url);
  for (const f of readdirSync(dossier).filter((n) => n.endsWith(".mjs"))) assert.doesNotMatch(readFileSync(new URL(f, dossier), "utf8"), /textureSize/, f);
});
