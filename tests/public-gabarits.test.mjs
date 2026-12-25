// L9 (PUB-04, PUB-08, NAV-26) — les gabarits du site public : une liste unique d'images, trois mises en page, un pied de page de seize liens.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { ECRANS, PLACES, ecran } from "../tools/lib/public-images.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const lire = (f) => readFileSync(ROOT + f, "utf8");
const pages = [...readdirSync(ROOT), ...["en", "de"].flatMap((d) => readdirSync(ROOT + d).map((f) => `${d}/${f}`))]
  .filter((f) => f.endsWith(".html")).map((f) => [f, lire(f)]).filter(([, html]) => /<body class="asc pub /.test(html));
const contenu = (html) => html.split('<main id="contenu">')[1].split("</main>")[0];

test("chaque image de la liste existe, pèse peu et se décrit ; chaque place nomme une image de la liste", () => {
  for (const [nom, e] of Object.entries(ECRANS)) {
    const fichier = `${ROOT}image/produit/${nom}.webp`;
    assert.ok(existsSync(fichier), `${nom} : lancer tools/visual/public-images.mjs`);
    assert.ok(statSync(fichier).size < 64 * 1024, `${nom} : ${statSync(fichier).size} octets`);
    assert.ok(e.alt.length > 20, `${nom} : une description`);
  }
  assert.deepEqual(readdirSync(`${ROOT}image/produit`).sort(), Object.keys(ECRANS).map((n) => `${n}.webp`).sort(), "aucune image hors de la liste");
  for (const [place, choix] of Object.entries(PLACES)) {
    if (typeof choix === "string") assert.ok(ECRANS[choix], `${place} : ${choix}`);
    else assert.ok(existsSync(ROOT + choix.fichier.slice(1)), `${place} : ${choix.fichier}`);
    assert.match(ecran(place), /<img [^>]*width="\d+" height="\d+" alt="/);
  }
});

test("chaque page publique suit un des trois gabarits, avec une image réelle du produit prise dans la liste", () => {
  assert.ok(pages.length > 50, `${pages.length} pages`);
  const compte = {};
  for (const [f, html] of pages) {
    const classes = html.match(/<body class="asc pub ([^"]+)"/)[1].split(" "), gabarits = classes.filter((c) => ["pub-vitrine", "pub-guide", "pub-legal"].includes(c));
    // Hors gabarit : la page introuvable (NAV-26), et les deux pages dont le contenu est au lot L7.
    if (["404.html", "service.html", "titan-plus.html", "en/support.html", "de/hilfe.html"].includes(f)) { if (f === "404.html") assert.deepEqual(classes, ["pub-perdu"]); continue; }
    assert.equal(gabarits.length, 1, `${f} : ${classes}`);
    compte[gabarits[0]] = (compte[gabarits[0]] || 0) + 1;
    const images = [...contenu(html).matchAll(/src="\/image\/produit\/([a-z]+)\.webp"[^>]* alt="([^"]*)"/g)];
    assert.ok(images.length, `${f} : une image du produit`);
    for (const [, nom, alt] of images) { assert.ok(ECRANS[nom], `${f} : ${nom}`); assert.ok(alt, `${f} : ${nom} sans description`); }
  }
  assert.deepEqual(Object.keys(compte).sort(), ["pub-guide", "pub-legal", "pub-vitrine"]);
});

test("les pages publiques gardent un titre sans petite étiquette, sans mot isolé en couleur, et ne chargent plus les anciennes feuilles", () => {
  for (const [f, html] of pages) {
    if (["service.html", "titan-plus.html"].includes(f)) continue;
    assert.doesNotMatch(html, /<p class="pub-eyebrow">[^<]*<\/p>\s*<h[12]/, `${f} : étiquette au-dessus d'un titre`);
    assert.doesNotMatch(html, /<h1[^>]*>[^]*?<em>[^]*?<\/h1>/, `${f} : mot isolé en couleur`);
    assert.doesNotMatch(html, /\/css\/(ascension|public)\.css/, `${f} : ancienne feuille`);
    assert.match(html, /\/css\/titan\/jetons\.css[^]*\/css\/titan\/public\.css/, f);
  }
});

test("PUB-08 : quatre groupes de quatre liens en français, trois groupes de quatre dans les autres langues, sans doublon", () => {
  for (const [f, html] of pages) {
    const pied = html.split("</main>")[1];
    if (f === "404.html") { assert.doesNotMatch(pied, /<footer/); continue; }
    const groupes = [...pied.matchAll(/<h2 class="pub-foot-title">([^<]+)<\/h2><nav aria-label="\1">([^]*?)<\/nav>/g)].map((m) => [...m[2].matchAll(/href="([^"]+)"/g)].map((x) => x[1]));
    assert.deepEqual(groupes.map((g) => g.length), f.includes("/") ? [4, 4, 4] : [4, 4, 4, 4], f);
    assert.equal(new Set(groupes.flat()).size, groupes.flat().length, `${f} : un lien en double`);
  }
});

test("PUB-08 : le pied de page ne porte plus que seize liens ; les pages qu'il ne cite plus se trouvent depuis le contenu des pages proches", () => {
  for (const [chemin, minimum] of [["/defis-sportifs", 8], ["/modele-carnet-entrainement", 8], ["/motivation-sport", 8], ["/partenariats", 3]]) {
    const depuis = pages.filter(([f, s]) => `/${f}` !== `${chemin}.html` && new RegExp(`href="${chemin}[#"]`).test(contenu(s))).map(([f]) => f);
    assert.ok(depuis.length >= minimum, `${chemin} : ${depuis.length} page(s), ${depuis.join(", ")}`);
  }
});
