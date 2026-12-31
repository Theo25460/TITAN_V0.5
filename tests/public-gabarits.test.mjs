// L9 (PUB-04, PUB-08, NAV-26) — les gabarits du site public : une liste unique d'images, trois mises en page, un pied de page de seize liens.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { ECRANS, EXEMPLES, GRANDE, JOUR, LARGEUR, MONTAGE, PETITE, PLACES, USAGES, ecran } from "../tools/lib/public-images.mjs";
import { PROFILS, profil } from "../tools/visual/profils.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const lire = (f) => readFileSync(ROOT + f, "utf8");
const pages = [...readdirSync(ROOT), ...["en", "de"].flatMap((d) => readdirSync(ROOT + d).map((f) => `${d}/${f}`))]
  .filter((f) => f.endsWith(".html")).map((f) => [f, lire(f)]).filter(([, html]) => /<body class="asc pub /.test(html));
const contenu = (html) => html.split('<main id="contenu">')[1].split("</main>")[0];

test("chaque image de la liste existe, pèse peu et se décrit ; chaque place nomme une image de la liste", () => {
  for (const [nom, e] of Object.entries(ECRANS)) {
    assert.ok(e.alt.length > 20, `${nom} : une description`);
    if (e.interne) continue; // il ne sert qu'à un montage
    const [grande, petite] = ["", "-petite"].map((s) => `${ROOT}image/produit/${nom}${s}.webp`);
    for (const f of [grande, petite]) assert.ok(existsSync(f), `${f} : lancer tools/visual/public-images.mjs`);
    assert.ok(statSync(grande).size <= 60 * 1024, `${nom} : ${statSync(grande).size} octets`);
    assert.ok(statSync(petite).size < statSync(grande).size * 0.8, `${nom} : la petite n'est pas plus légère`);
  }
  assert.deepEqual(readdirSync(`${ROOT}image/produit`).sort(), Object.keys(ECRANS).filter((n) => !ECRANS[n].interne).flatMap((n) => [`${n}.webp`, `${n}-petite.webp`]).sort(), "aucune image hors de la liste");
  for (const [place, choix] of Object.entries(PLACES)) {
    assert.ok(ECRANS[choix], `${place} : ${choix}`);
    // Largeur et hauteur écrites (rien ne bouge au chargement), deux tailles, et la place qu'elle prend.
    const [petite, grande] = ECRANS[choix].montage ? [PETITE.montage, MONTAGE.largeur * GRANDE] : [PETITE.ecran, LARGEUR * GRANDE], i = `/image/produit/${choix}`;
    assert.ok(ecran(place).includes(` src="${i}.webp" srcset="${i}-petite.webp ${petite}w, ${i}.webp ${grande}w" sizes="`), place);
    assert.match(ecran(place), /<img [^>]* sizes="[^"]+" width="\d+" height="\d+" alt="[^"]+" loading="lazy"/);
    assert.match(ecran(place, { tot: true }), / fetchpriority="high" /);
  }
});

test("la première image du produit se charge sans attendre, les autres à l'approche ; elles parlent la langue de la page", () => {
  for (const [f, html] of pages) {
    const images = [...html.matchAll(/<img [^>]*src="\/image\/produit\/([a-zA-Z]+)\.webp"[^>]*>/g)];
    const tot = images.filter((m) => m[0].includes('fetchpriority="high"'));
    assert.ok(tot.length <= 1 && (!tot.length || tot[0] === images[0]), `${f} : ${tot.length} image(s) sans attendre`);
    for (const m of images) {
      assert.ok(m[0].includes('fetchpriority="high"') !== m[0].includes('loading="lazy"'), `${f} : ${m[1]}`);
      const e = ECRANS[m[1]], langues = new Set((e.montage || [m[1]]).map((n) => ECRANS[n].langue || "fr"));
      assert.deepEqual([...langues], [f.includes("/") ? f.slice(0, 2) : "fr"], `${f} : ${m[1]}`);
    }
    // Les captures viennent de profils inventés : la page le dit.
    if (images.length) assert.match(html.split("</main>")[1], /Captures\s: données fictives|Screenshots with sample data|Screenshots mit Beispieldaten/, f);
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

test("PUB-01, PUB-05, PUB-07 : Progrès devant sur l'accueil, six usages et leurs six captures, et le tableau des sportifs pour les coachs", () => {
  for (const [nom, e] of Object.entries(ECRANS)) {
    assert.match(e.alt, /TITAN/, nom);
    if (e.montage) { for (const n of e.montage) assert.ok(ECRANS[n]?.chemin || ECRANS[n]?.application, `${nom} : ${n}`); continue; }
    // Le site connecté n'est qu'en français : une image anglaise ou allemande vient de l'application. Une image française peut en venir aussi, sa langue écrite.
    if (e.application) { assert.ok(["fr", "en", "de"].includes(e.langue), nom); continue; }
    assert.ok(!e.langue && PROFILS.includes(e.profil), `${nom} : profil ${e.profil}`);
    assert.ok(existsSync(`${ROOT}${e.chemin.split(/[?#]/)[0].slice(1)}.html`), `${nom} : ${e.chemin}`);
  }
  assert.equal(new Set(Object.values(ECRANS).map((e) => e.alt)).size, Object.keys(ECRANS).length, "une description par écran");
  for (const [place, devant] of [["/", "progresTous"], ["/en/", "progressEn"], ["/de/", "fortschrittDe"]]) {
    // F12 : Progrès tous sports devant, sans paysage ni portrait peint.
    const { montage } = ECRANS[PLACES[place]];
    assert.equal(montage[0], devant, `${place} : Progrès devant`);
    for (const n of montage) assert.ok(ECRANS[n].montagne, `${n} : un portrait de montagne`);
  }
  // /fonctionnalites : noter, comprendre, prévoir, partir à l'aventure, partager, être coaché, puis la confidentialité. Plus un paysage à la place d'un écran.
  const chapitres = contenu(lire("fonctionnalites.html")).split('<section class="pub-section pub-chapitre"').slice(1), images = chapitres.map((c) => [...c.split("</section>")[0].matchAll(/<img [^>]*src="([^"]+)"/g)].map((m) => m[1]));
  assert.equal(USAGES.length, 6);
  assert.deepEqual(images, [...USAGES, "/fonctionnalites#confiance"].map((u) => [`/image/produit/${PLACES[u]}.webp`]));
  assert.equal(new Set(images.flat()).size, 7, "chaque chapitre a son écran");
  // L'offre coach montre l'espace du coach, « être coaché » montre ce que voit le sportif.
  assert.match(contenu(lire("pour-les-coachs.html")), /<img [^>]*src="\/image\/produit\/coach\.webp"[^>]*fetchpriority="high"/);
  assert.deepEqual([ECRANS.coach.profil, ECRANS.coach.chemin, PLACES["/fonctionnalites#coach"]], ["coach", "/coaching?vue=coach", "monCoach"]);
  // Une image ne montre jamais une fonction dont le drapeau est fermé : l'outil lit les drapeaux relevés en production, réseau coupé.
  const outil = lire("tools/visual/public-images.mjs");
  assert.match(outil, /flags: "production"/);
  assert.match(outil, /r\.abort\("internetdisconnected"\)/);
  assert.doesNotMatch(outil, /drapeaux=tous/);
});

test("les images de statistiques montrent un progrès, et la courbe dit la même chose que sa phrase", () => {
  const require = createRequire(import.meta.url), monde = globalThis;
  monde.window = monde;
  for (const f of ["core/format", "training-store", "core/effort", "core/sports-catalog", "core/sports", "sport-insights", "core/progress", "core/progression", "core/questions", "core/program-grid", "core/career", "core/reponses"]) require(`../js/${f}.js`);
  monde.TitanSports.ensure();
  const now = new Date(JOUR), avant = JSON.stringify(profil("regulier", { now }).history);
  const reponses = (nom) => {
    const e = ECRANS[nom], { history } = profil(e.profil, { now, flags: "production" });
    return monde.TitanReponses.construire(e.exemple ? EXEMPLES[e.exemple](history, now) : history, { now, sport: new URLSearchParams(e.chemin.split("?")[1]).get("sport") }).reponses;
  };
  for (const nom of ["course", "velo", "muscu", "escalade"]) for (const r of reponses(nom).slice(0, 2)) assert.notEqual(r.tendance?.sens, "moins", `${nom} : ${r.id}`);
  const charge = reponses("muscu").find((r) => r.id === "charge"), cotation = reponses("escalade").find((r) => r.id === "cotation");
  assert.equal(charge.nom, "Développé couché");
  for (const [nom, r] of [["musculation", charge], ["escalade", cotation]]) {
    const vues = r.valeurs.map((v) => v?.v ?? v).filter((v) => typeof v === "number");
    assert.equal(r.tendance.sens, "mieux", `${nom} : la phrase`);
    assert.ok(vues.at(-1) > vues[0] && vues.at(-1) === Math.max(...vues), `${nom} : la courbe ${vues}`);
    assert.equal(r.tendance.recent, vues.at(-1), `${nom} : la phrase finit où finit la courbe`);
  }
  assert.equal(JSON.stringify(profil("regulier", { now }).history), avant, "les profils partagés ne changent pas");
});

test("les réglages de confidentialité se montrent comme un compte neuf les trouve, dans les trois langues", () => {
  for (const nom of ["reglages", "reglagesEn", "reglagesDe"]) assert.equal(ECRANS[nom].ferme, true, nom);
  // Le site, l'application et la base ouvrent un compte avec les quatre choix éteints.
  const eteints = /publicProfile"?: ?false, "?showStats"?: ?false, "?socialPresence"?: ?false, "?friendRankings"?: ?false/;
  for (const f of ["js/state.js", "mobile/src/data/api.ts", "supabase/migrations/20261005180000_ascension_private_by_default.sql"]) assert.match(lire(f), eteints, f);
});

test("DES-01 : l'ambre veut dire « un record » ; aucune page publique ne s'en sert pour une offre, un bouton ou un filet", () => {
  for (const f of ["offre", "public", "aide"]) assert.doesNotMatch(lire(`css/titan/${f}.css`), /var\(--(?:sur-)?ambre|--am\b/, `${f}.css`);
  for (const [f, html] of pages) assert.doesNotMatch(html, /ambre|--am\b|#F4BB54/i, f);
});

// Restent : le titre de sept calculs (le même que dans les résultats de recherche), le fil d'Ariane, qui dit la même chose que la donnée structurée, et la ligne de version des textes juridiques, lue mot pour mot par
// tests/v13-legal-assets.test.mjs.
test("DES-10 : dans le texte des pages publiques, deux informations se séparent par une virgule ou un point, jamais par un point médian", () => {
  const fautes = [];
  for (const [f, html] of pages) {
    const texte = html.slice(html.indexOf("<body")).replace(/<(script|style)\b.*?<\/\1>/gs, "").replace(/<span aria-current="page">[^<]*<\/span>|<h1>[^<]*<\/h1>/g, "")
      .replace(/<p class="pub-fine">[^<]* · (?:mise à jour le|updated on|aktualisiert am) [^<]*<\/p>/g, "");
    for (const m of texte.matchAll(/.{0,40}·.{0,40}/g)) fautes.push(`${f} : ${m[0]}`);
  }
  assert.deepEqual(fautes.slice(0, 12), [], `${fautes.length} faute(s)`);
  for (const f of ["public-sports-tools", "public-volume", "public-grade"]) assert.doesNotMatch(lire(`js/${f}.js`), /·/, `${f}.js écrit aussi dans la page`);
  assert.match(lire("titan-plus.html"), />Comparaisons sur 12 ou 26 semaines, tous sports ou un sport</);
});

test("TXT-03 : la dernière section dit un fait, pas un slogan", () => {
  for (const [f, html] of pages) assert.doesNotMatch(html, /compte déjà\.|already counts\.|zählt schon\./, f);
});
