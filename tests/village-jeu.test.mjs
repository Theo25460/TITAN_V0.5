// Le jeu du village, emballé pour le site et l'application : à jour, sans adresse, sans texte exécuté, dans une règle qui n'ouvre aucun réseau.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as Textes from "../tools/grand-jeu/village/jeu/textes.mjs";
import { tout } from "../tools/build-village-jeu.mjs";
import { enTetes } from "../tools/lib/en-tetes.mjs";
import { LANGUES } from "../tools/village/langues-jeu.mjs";

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url)), fichiers = await tout(), html = fichiers["mobile/assets/village/jeu.html"], jeu = fichiers["village/jeu.js"], donnees = fichiers["village/donnees.bin"];
const sommaire = JSON.parse(donnees.subarray(4, 4 + donnees.readUInt32LE(0)));

test("les fichiers livrés sont à jour (node tools/build-village-jeu.mjs)", () => {
  for (const [f, corps] of Object.entries(fichiers)) assert.ok(lire(f).equals(Buffer.from(corps)), `${f} : relancer node tools/build-village-jeu.mjs`);
});
test("aucun fichier à part, aucune adresse, aucune porte vers le réseau ou le stockage", () => {
  // Les balises de la page seule : le programme, lui, est lu juste après.
  assert.doesNotMatch(html.replace(/<(script|style)>[\s\S]*?<\/\1>/g, ""), /(?:src|href|action)=/);
  assert.doesNotMatch(html, /@import|WebSocket|EventSource|sendBeacon|sessionStorage|indexedDB|document\.cookie|window\.open|\beval\(|importScripts/);
  assert.doesNotMatch(fichiers["village/jeu.css"], /url\((?!data:)/);
  // three.js sait télécharger et l'essai du jeu gardait des séances inventées ; ici, « fetch » et « localStorage » sont les nôtres.
  assert.match(jeu, /const localStorage = \{ getItem: \(\) => null, setItem\(\) \{\} \};/);
  assert.match(jeu, /const fetch = async \(q\) => \{ const b = PAQUET\.get\(/);
  assert.doesNotMatch(jeu, /(?:window|self|globalThis)\.(?:fetch|localStorage)/);
});
test("l'ancienne attaque est coupée, et ses formes ne sont pas livrées", () => {
  assert.match(jeu, /OUVERTE = false/);
  assert.doesNotMatch(jeu, /OUVERTE = true/);
  assert.deepEqual(Object.keys(sommaire).filter((f) => f.includes("heron")), []);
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
test("le poids reste celui d'une page de jeu : sept mégaoctets et demi de données au plus", () => {
  assert.ok(donnees.length < 7.5e6, `${donnees.length}`);
  assert.ok(html.length < 1.8e6, `${html.length}`);
});
test("chaque phrase que le jeu montre seul existe en anglais et en allemand", () => {
  for (const [langue, l] of Object.entries(LANGUES)) {
    assert.deepEqual(Object.keys(l.VIE).sort(), Object.keys(Textes.VIE).sort(), langue);
    assert.deepEqual(Object.keys(l.label).sort(), Object.keys(Textes.ATTAQUE.label).sort(), langue);
    for (const [k, v] of Object.entries(l.T)) assert.equal(Array.isArray(v), Array.isArray(Textes.T[k]), `${langue} ${k}`);
    assert.match(l.VIE.parle, /\{nom\}/);
  }
});
