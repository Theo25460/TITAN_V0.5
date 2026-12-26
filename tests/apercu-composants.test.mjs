// La page de démonstration des composants (HUMAN DESIGN III, lot L0) sert à regarder et à toucher, dans les préversions Netlify
// seulement. Une construction de production, locale ou au contexte inconnu ne doit jamais la contenir.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { NON_PRODUCTION_CONTEXTS, previewHeaders } from "../tools/lib/build-context.mjs";

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

test("la démonstration n'est copiée que là où la préversion est aussi exclue des moteurs de recherche", () => {
  const construction = lire("tools/build-public.mjs");
  const debut = construction.indexOf("if (noindexHeaders) {");
  assert.ok(debut > 0);
  const fin = construction.indexOf("\n}\n", debut);
  assert.ok(construction.slice(debut, fin).includes("'apercu'"));
  assert.ok(!(construction.slice(0, debut) + construction.slice(fin)).includes("demonstration"), "aucune autre copie");
  for (const context of ["production", "local", "unknown", ""]) assert.equal(previewHeaders({ context }), null);
  for (const context of NON_PRODUCTION_CONTEXTS) assert.match(previewHeaders({ context }), /noindex/);
});

test("aucune page, aucun plan du site et aucune redirection ne mènent à la démonstration", () => {
  const racine = readdirSync(new URL("../", import.meta.url)).filter((f) => /\.(html|xml|txt|toml|json)$/.test(f));
  for (const f of racine) assert.ok(!/apercu\/composants|design\/demonstration/.test(lire(f)), f);
  assert.match(lire("design/demonstration/index.html"), /name="robots" content="noindex, nofollow"/);
});

test("la démonstration ne charge que les composants : ni réseau, ni compte, ni publicité, ni mesure", () => {
  const page = lire("design/demonstration/index.html");
  assert.ok(!/https?:\/\//.test(page));
  assert.ok(!/supabase|ga4|adsense/i.test(page));
  assert.ok(!/\b(fetch|XMLHttpRequest|localStorage|sessionStorage|supabase)\b/i.test(lire("design/demonstration/demonstration.js")));
});
