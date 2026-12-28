// Mission F21 : la page qui lit un carnet. Ce qu'elle promet (rien ne part, rien n'est gardé, rien du fichier n'est du code) se lit dans ses
// fichiers ; ce qu'elle montre se voit dans tests/e2e/carnet-lecture.e2e.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { COPIE, copie } from "../tools/build-carnet.mjs";

const lire = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8"), require = createRequire(import.meta.url);
const page = lire("lire-mon-carnet.html"), code = lire("js/carnet/lecture.js"), MOTS = require("../js/carnet/textes.js"), G = require("../js/core/carnet-cachet.js");
const plat = (o, avant = "") => Object.entries(o).flatMap(([k, v]) => (typeof v === "string" ? [[avant + k, v]] : plat(v, `${avant}${k}.`)));

test("la page ne peut joindre personne et n'exécute que ses propres fichiers", () => {
  const regles = /Content-Security-Policy" content="([^"]+)"/.exec(page)[1];
  for (const r of ["default-src 'none'", "script-src 'self'", "connect-src 'none'", "form-action 'none'", "base-uri 'none'"]) assert.ok(regles.includes(r), r);
  assert.ok(!/unsafe|https?:|\*/.test(regles));
  assert.ok(!/ga4|analytics|supabase|config\.js|shell|state\.js|<script>/i.test(page), "ni mesure d'audience, ni compte");
  assert.match(lire("tools/build-public.mjs"), /\['network-error\.html', 'lire-mon-carnet\.html'\]\.includes\(entry\)/, "la construction n'y ajoute pas la mesure d'audience");
  assert.match(page, /name="robots" content="noindex/);
});

test("rien du fichier n'est interprété, rien n'est gardé, rien ne part", () => {
  assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|DOMParser|\beval\b|new Function|srcdoc|createContextualFragment/.test(code));
  assert.ok(!/\bfetch\b|XMLHttpRequest|sendBeacon|WebSocket|EventSource|new Image|import\(|localStorage|sessionStorage|indexedDB|document\.cookie|postMessage|window\.open|location\./.test(code));
  assert.deepEqual([...code.matchAll(/href: ("[^"]*"|[^,}]+)/g)].map((m) => m[1]), ['"/assets/carnet/lire-mon-carnet-titan.html"'], "la seule adresse est la nôtre");
});

test("la copie autonome est à jour, tient en un fichier et ne nomme aucune adresse à joindre", () => {
  const c = copie();
  assert.equal(lire(COPIE), c, "relancer node tools/build-carnet.mjs");
  assert.ok(!/<script src|<link [^>]*(?:stylesheet|icon|preload)|url\((?!#)|@import/.test(c), "tout est dedans");
  assert.ok(!/class="maison"|href="\//.test(c.replace(/<script>[\s\S]*?<\/script>/g, "")), "aucun lien vers un site qui n'est pas là");
  assert.equal((c.match(/<script>/g) || []).length, 6);
  assert.match(c, /script-src 'sha256-/); assert.match(c, /connect-src 'none'/);
  assert.ok(Buffer.byteLength(c) < 160 * 1024);
});

test("trois langues, les mêmes phrases, et le sceau ne promet pas plus qu'il ne prouve", () => {
  const cles = plat(MOTS.fr).map(([k]) => k).sort(), trous = (t) => (t.match(/\{\w+\}/g) || []).sort().join();
  for (const l of ["en", "de"]) {
    assert.deepEqual(plat(MOTS[l]).map(([k]) => k).sort(), cles, l);
    const fr = Object.fromEntries(plat(MOTS.fr));
    for (const [k, v] of plat(MOTS[l])) { assert.ok(v.trim(), k); assert.equal(trous(v), trous(fr[k]), `${l} ${k}`); }
  }
  assert.match(MOTS.fr.prouve, /Il ne prouve pas que chaque séance a eu lieu/); assert.match(MOTS.en.prouve, /does not prove/); assert.match(MOTS.de.prouve, /beweist nicht/);
  assert.ok(!/modifié/i.test(MOTS.fr.etat.cle_inconnue.join(" ")), "une clé inconnue n'est pas un fichier modifié");
  for (const [k, v] of plat(MOTS.fr)) for (const p of v.split(/(?<=[.!?…])\s+/)) assert.ok(p.split(/\s+/).filter((m) => /[\p{L}\d{]/u.test(m)).length <= 13, `${k} : ${p}`);
});

test("chaque erreur du format a sa phrase, chaque état aussi", () => {
  const format = lire("js/core/carnet-scelle.js");
  for (const [, c] of format.matchAll(/erreur\("([A-Z_]+)"\)/g)) assert.ok(MOTS.fr.erreur[c], c);
  for (const e of ["scelle", "modifie", "libre", "cle_inconnue", "cle_retiree"]) assert.equal(MOTS.fr.etat[e].length, 2, e);
});

test("le cachet : toujours le même pour le même carnet, un autre pour un autre, et rien ne dépasse du carré", () => {
  const a = "8f3a22c17be04d5596af1d3c20e7b8449a51f6cd3307be92".repeat(3).slice(0, 128), b = a.split("").reverse().join("");
  assert.deepEqual(G.dessin(a), G.dessin(a));
  assert.notDeepEqual(G.dessin(a), G.dessin(b));
  assert.equal(G.dessin(a).morceaux.length, 1); assert.equal(G.dessin(a, { casse: true, contenu: b }).morceaux.length, 2);
  for (const h of [a, b, "0".repeat(128), "f".repeat(128), "<svg onload=alert(1)>", ""]) for (const casse of [false, true]) for (const m of G.dessin(h, { casse, contenu: h }).morceaux) {
    assert.ok(m.traits.every((t) => /^[MLaZ0-9 .,\-]+$/.test(t)), "des nombres seulement");
    for (const t of m.traits.slice(1)) for (const [, x, y] of t.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)) for (const [v, d] of [[Number(x), m.x], [Number(y), m.y]]) { const w = v * m.echelle + d; assert.ok(w >= 1 && w <= 119, `${v} → ${w}`); }
    // Le rond lui-même : le défaut de la première piste, une moitié coupée au bord.
    for (const d of [m.x, m.y]) assert.ok(3 * m.echelle + d - 1 >= 0 && 117 * m.echelle + d + 1 <= 120, `${d}`);
  }
});
