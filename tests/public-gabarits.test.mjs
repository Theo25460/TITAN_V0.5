// L9 (PUB-04, PUB-08, NAV-26) — les gabarits du site public : une liste unique d'images, trois mises en page, un pied de page de seize liens.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { ECRANS, PLACES, SUITE, USAGES, ecran } from "../tools/lib/public-images.mjs";
import { PROFILS } from "../tools/visual/profils.mjs";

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
    const images = [...contenu(html).matchAll(/src="\/image\/produit\/([a-zA-Z]+)\.webp"[^>]* alt="([^"]*)"/g)];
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

/* ---------- Seconde partie du lot : les mots, l'échelle, les coupures ---------- */
/** Le texte affiché d'une page, sans balise : ce que le visiteur lit entre l'en-tête et le pied de page. */
const lisible = (html) => html.replace(/<script[^]*?<\/script>|<style[^]*?<\/style>/g, " ").replace(/&shy;|<wbr>/g, "").replace(/<\/(?:p|h\d|li|td|th|div|summary|strong|span|a)>/g, " ¶ ").replace(/<[^>]+>/g, "").replace(/&nbsp;|[\u00a0\u202f]/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
/** Hors de ce contrôle : les textes à version suivie (tools/data/legal-versions.json), l'historique des versions, et les réponses reprises
    mot pour mot dans les données structurées, qui ne changent qu'ensemble. */
const VERSIONS = [...Object.keys(JSON.parse(lire("tools/data/legal-versions.json"))).map((f) => `${f}.html`), "changelog.html", "en/privacy.html", "en/delete-account.html", "de/datenschutz.html", "de/konto-loeschen.html"];
const sansReponses = (html) => html.replace(/<div class="pub-faq">(?:\s*<details[^>]*>[^]*?<\/details>)*\s*<\/div>/g, " ");
const PERIMES = {
  fr: /(?<![\p{L}])(?:[Aa]teliers?|[Gg]uildes?|QG|[Ee]xpéditions?|(?<!\d\. )[Mm]aîtrises?|Moments?|Prévoir|[Ss]emaine type|Assistance|(?:[TtSsLl]a|[Uu]ne) cadence|cadence choisie|[Pp]remiers? repères?|repères sportifs|(?:[Ss]ept|[Ll]es?|[Tt]on|[Cc]adres? de) rangs?)(?![\p{L}])/gu,
  en: /\b(?:workshop|guilds?|HQ|expeditions?|mastery|Moments|your cadence|recent cadence|typical week)\b/gi,
  de: /(?<![\p{L}])(?:Werkstatt|Gilden?|Expeditionen?|Expeditionstitel|Meisterschaft|Basis|Momente|(?:deinen|meinen|jüngsten|gewählter|Der) Rhythmus)(?![\p{L}])/gu,
};
// Restent : la cadence d'un vélo, comptée en tours de pédale, et « 8. Maîtrise », le nom d'un palier dans l'application.
test("PUB-04 : les pages publiques nomment les fonctions comme l'application, dans les trois langues", () => {
  const fautes = [];
  for (const [f, html] of pages) {
    if (VERSIONS.includes(f)) continue;
    const texte = lisible(sansReponses(html.split("<body")[1])), langue = f.startsWith("en/") ? "en" : f.startsWith("de/") ? "de" : "fr";
    for (const m of texte.matchAll(PERIMES[langue])) if (!(/cadence/i.test(m[0]) && /velo|braquet|ftp/.test(f))) fautes.push(`${f} : …${texte.slice(Math.max(0, m.index - 30), m.index + m[0].length + 20)}…`);
  }
  assert.deepEqual(fautes, [], `${fautes.length} mot(s)`);
});

test("PUB-04 : en français, aucun signe double ne peut passer seul à la ligne ; les coupures n'entrent ni dans le titre, ni dans la description, ni dans les données structurées", () => {
  const fautes = [];
  for (const [f, html] of pages) {
    const [tete, corps] = html.split("<body");
    if (/&shy;|\u00ad|<wbr>/.test(tete)) fautes.push(`${f} : coupure dans la tête`);
    for (const m of corps.matchAll(/(?:alt|aria-label|placeholder|title|content|href)="[^"]*(?:&shy;|\u00ad)[^"]*"/g)) fautes.push(`${f} : coupure dans ${m[0].slice(0, 60)}`);
    if (f.includes("/")) continue;
    const texte = corps.replace(/<(script|style|pre|code)[^]*?<\/\1>/g, "").replace(/<[^>]+>/g, "\n");
    for (const m of texte.matchAll(/[^\n]{0,24} [?!:;»](?=[\s<]|$)|« [^\n]{0,24}/gm)) fautes.push(`${f} : ${m[0]}`);
  }
  assert.deepEqual(fautes.slice(0, 40), [], `${fautes.length} faute(s)`);
});

test("PUB-01, PUB-05, PUB-07 : la suite des images est prête ; six usages, six captures différentes, et le tableau des sportifs pour les coachs", () => {
  const ecrans = { ...ECRANS, ...SUITE.ecrans }, places = { ...PLACES, ...SUITE.places };
  for (const [nom, e] of Object.entries(ecrans)) {
    assert.ok(e.alt.length > 20 && /TITAN/.test(e.alt), `${nom} : une description`);
    if (e.montage) { for (const n of e.montage) assert.ok(ecrans[n]?.chemin, `${nom} : ${n}`); continue; }
    assert.ok(PROFILS.includes(e.profil), `${nom} : profil ${e.profil}`);
    assert.ok(existsSync(`${ROOT}${e.chemin.split(/[?#]/)[0].slice(1)}.html`), `${nom} : ${e.chemin}`);
  }
  assert.equal(new Set(Object.values(ecrans).map((e) => e.alt)).size, Object.keys(ecrans).length, "une description par écran");
  const captures = USAGES.map((u) => places[u]);
  assert.equal(captures.length, 6);
  for (const [i, c] of captures.entries()) assert.ok(typeof c === "string" && ecrans[c], `${USAGES[i]} : une capture, pas un paysage`);
  assert.equal(new Set(captures).size, 6, `six captures différentes : ${captures}`);
  assert.equal(places["/pour-les-coachs"], "coach");
  assert.equal(ecrans.coach.profil, "coach");
  assert.equal(ecrans.accueil.montage[0], "accueilConnecte", "l'Accueil devant");
  // Une image ne montre jamais une fonction dont le drapeau est fermé : l'outil lit les drapeaux relevés en production, réseau coupé.
  const outil = lire("tools/visual/public-images.mjs");
  assert.match(outil, /flags: "production"/);
  assert.match(outil, /r\.abort\("internetdisconnected"\)/);
});
