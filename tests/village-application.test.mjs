// Le jeu livré dans l'application est celui du site, en un seul texte sans adresse, et sa règle de sécurité n'ouvre rien.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { SORTIE, fichier, page } from "../tools/build-village-app.mjs";

test("le texte livré dans l'application est à jour (node tools/build-village-app.mjs)", () => {
  assert.ok(readFileSync(new URL(`../${SORTIE}`, import.meta.url), "utf8") === fichier(), "relancer node tools/build-village-app.mjs");
});
test("aucun fichier à part, aucune adresse extérieure", () => {
  const html = page();
  assert.doesNotMatch(html, /(?:src|href|action)=/);
  assert.deepEqual(html.match(/(?:https?:)?\/\/[\w.-]+\.\w+[^\s"']*/g) ?? [], ["http://www.w3.org/2000/svg"]);
  assert.doesNotMatch(html, /@import|url\((?!["']?data:)|\bfetch\(|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|document\.cookie|window\.open|\beval\(/);
});
test("la règle n'accepte que ces scripts et ces styles, par leur empreinte", () => {
  const html = page(), regle = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  assert.match(regle, /^default-src 'none'; base-uri 'none'; form-action 'none'; /);
  assert.doesNotMatch(regle, /unsafe|connect-src|frame-src|\*|https?:/);
  assert.ok(html.indexOf("Content-Security-Policy") < html.indexOf("<style>") && html.indexOf("Content-Security-Policy") < html.indexOf("<script>"));
  for (const [balise, nom] of [["script", "script-src"], ["style", "style-src"]]) {
    const textes = [...html.matchAll(new RegExp(`<${balise}>([\\s\\S]*?)</${balise}>`, "g"))].map((m) => `'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`);
    assert.ok(textes.length);
    assert.equal(regle.match(new RegExp(`${nom} ([^;]+)`))[1], textes.join(" "));
  }
});
