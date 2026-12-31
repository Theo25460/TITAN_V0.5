// Exercise the real public generator in an isolated output directory.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, test } from "node:test";

const root = fileURLToPath(new URL("..", import.meta.url));
const output = mkdtempSync(join(tmpdir(), "titan-public-offer-"));
after(() => rmSync(output, { recursive: true, force: true }));
symlinkSync(join(root, "js"), join(output, "js"), "dir");
execFileSync(process.execPath, [join(root, "tools/build-public-site.mjs")], { cwd: output });
const generated = (name) => readFileSync(join(output, name), "utf8");
// L9: on the page, the space before « ? ! : ; » does not break; in the structured data it is a plain space. The words are the same.
const shows = (html, answer) => html.replace(/\u00a0/g, " ").includes(`<p>${answer.replace(/\u00a0/g, " ")}</p>`);

test("regeneration preserves the permanent inventory policy in visible and structured answers", () => {
  const html = generated("titan-plus.html");
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])["@graph"];
  const faq = graph.find((x) => x["@type"] === "FAQPage");
  const expiry = faq.mainEntity.find((x) => /fin de TITAN\+/.test(x.name)).acceptedAnswer.text;
  assert.match(expiry, /pièces acquises avec tes crédits restent à toi/);
  assert.match(expiry, /seul l’accès temporaire aux pièces non acquises prend fin/);
  assert.ok(shows(html, expiry), "visible FAQ and structured FAQ agree");
  assert.doesNotMatch(expiry, /pièces TITAN\+ reviennent au style d’origine/);
});

test("both generated offers explain temporary access and free acquisition", () => {
  for (const name of ["index.html", "titan-plus.html"]) {
    const html = generated(name);
    assert.ok(/Quatre styles de plus pour ton profil et tes images, le temps de l’abonnement\s; ils se gagnent aussi gratuitement en faisant du sport/.test(html), `${name}: explain the free acquisition path`);
    assert.ok(!/Aegis|Givre|Obsidienne/.test(html), `${name}: a name nobody knows yet explains nothing`);
    assert.ok(!/album|lettres de tes habitants|bilan du mois d/.test(html), `${name}: the village is not promised while its flag is closed`);
    assert.ok(!/4 pièces de collection TITAN\+/.test(html), `${name}: no exclusive collection promise`);
  }
});

test("the real offer distinguishes paid period comparisons from free basic analyses", () => {
  const html = generated("titan-plus.html");
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])["@graph"];
  const answer = graph.find((x) => x["@type"] === "FAQPage").mainEntity.find((x) => /analyses sportives/.test(x.name)).acceptedAnswer.text;
  assert.match(answer, /12 ou 26 semaines/);
  assert.match(answer, /Sur 4 semaines, elle est gratuite/); // F38
  assert.match(answer, /gratuit/);
  assert.doesNotMatch(answer, /mêmes analyses/);
  assert.match(html, /href="\/stats#analyses"/);
});

test("committed landing and prices are reproducible from the offer generator", () => {
  for (const name of ["index.html", "titan-plus.html"]) {
    assert.ok(generated(name) === readFileSync(join(root, name), "utf8"), `${name}: regenerate after editing the source`);
  }
});

test("the price of TITAN+ in France is the one of the offer screen, everywhere the same, with its renewal; Coach states none", () => {
  // Changed on purpose (owner's written agreement, 29/12/2026). One source: PRIX_FRANCE, in js/app/titan-plus.js.
  const source = /const PRIX_FRANCE = (\d+\.\d{2});/.exec(readFileSync(join(root, "js/app/titan-plus.js"), "utf8"))[1], fr = source.replace(".", ",");
  for (const [name, dit, regle, fois] of [
    ["titan-plus.html", `${fr}\u00a0€ <small>par mois</small>`, /Renouvelé chaque mois jusqu’à ce que tu l’arrêtes.*Prix français\. Ailleurs, vois Google Play\./, 2],
    ["index.html", `${fr}\u00a0€ <small>par mois</small>`, /Renouvelé chaque mois jusqu’à ce que tu l’arrêtes/, 1],
    ["en/index.html", `€${source} <small>per month</small>`, /Renews every month until you stop it.*Price in France\. Elsewhere, see Google Play\./, 1],
    ["de/index.html", `${fr}\u00a0€ <small>pro Monat</small>`, /Verlängert sich jeden Monat.*Preis in Frankreich\. Anderswo siehe Google Play\./, 1],
  ]) {
    const html = readFileSync(join(root, name), "utf8");
    assert.equal(html.split(dit).length - 1, fois, name);
    assert.match(html, regle, name);
    for (const carte of html.match(/<article class="pub-card" data-plan="coach">[^]*?<\/article>/g)) assert.doesNotMatch(carte, /€/, `${name}: Coach states no amount`);
  }
  const page = readFileSync(join(root, "titan-plus.html"), "utf8");
  assert.ok(page.indexOf("tp-prix") < page.indexOf('id="concret"'), "the price is in the head of the page");
  const { offers } = JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])["@graph"].find((x) => x["@type"] === "Service");
  assert.deepEqual([offers.price, offers.priceCurrency, offers.eligibleRegion.name], [source, "EUR", "FR"]);
  assert.deepEqual([offers.priceSpecification.price, offers.priceSpecification.priceCurrency, offers.priceSpecification.unitCode], [source, "EUR", "MON"]);
});

test("paid offers defer regional prices to Play on every public entry point", () => {
  for (const name of ["index.html", "titan-plus.html", "pour-les-coachs.html"]) {
    const html = generated(name);
    assert.deepEqual([...new Set(html.match(/\d+[,.]\d{2}\s*€/g) || [])], name === "pour-les-coachs.html" ? [] : ["4,99\u00a0€"], name);
    assert.match(html, /tarif applicable.*Google Play|Tarif affiché par Google Play/, name);
    assert.equal(html, readFileSync(join(root, name), "utf8"), name);
  }
});

test('campaign access offer follows four free regions with an explicit server rollout',()=>{
 for(const name of ['index.html','titan-plus.html','aventures-sportives.html']){
  const html=generated(name);assert.match(html,/quatre campagnes|Quatre campagnes/);
  assert.doesNotMatch(html,/2 campagnes de plus|deux campagnes supplémentaires|campagnes TITAN\+ ne peuvent plus être poursuivies|viennent avec TITAN\+|sont gratuits : 18 chapitres/);
 }
 // L7 : l'offre du Profil ne vend aucune campagne ; les quatre sont gratuites, la page publique le dit.
 const textes=readFileSync(join(root,'js/textes/fr.js'),'utf8'),offre=textes.slice(textes.indexOf('      offre: {'))+['atelier','titan-plus'].map(f=>readFileSync(join(root,`js/app/${f}.js`),'utf8')).join('');
 assert.match(offre,/Aucun avantage dans l’aventure ni dans les défis\./);
 assert.doesNotMatch(offre,/campagnes?/i);
});

test("generated report offer explains aggregated CSV, provisional periods and free journal exports", () => {
  const html = generated("titan-plus.html");
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])["@graph"];
  const answer = graph.find(x => x["@type"] === "FAQPage").mainEntity.find(x => /bilans/.test(x.name))?.acceptedAnswer.text;
  assert.ok(answer, "report FAQ exists");
  assert.match(answer, /mensuel.*annuel/);
  assert.match(answer, /provisoire/);
  assert.match(answer, /CSV agrégé/);
  assert.match(answer, /CSV et JSON.*gratuit/);
  assert.doesNotMatch(answer, /mise à jour/i, "no obsolete server-update caveat once the migrations are live");
  assert.ok(shows(html, answer));
  assert.match(html, /href="\/stats#bilans"/);
  assert.match(generated("index.html"), /Bilans mensuels et annuels détaillés par sport, avec calendrier et CSV agrégé/);
  assert.equal(graph.find(x => x["@type"] === "Service").offers.availability, "https://schema.org/InStock");
});

test("saved views offer describes private parameters, retention, free favorites and unchanged price", () => {
  const html=generated('titan-plus.html');
  const graph=JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
  const answer=graph.find(x=>x['@type']==='FAQPage').mainEntity.find(x=>/garde une comparaison ou un bilan/.test(x.name))?.acceptedAnswer.text;
  assert.ok(answer,'saved views FAQ');assert.match(answer,/en garde 10 pour toi/);assert.match(answer,/réglages, que toi seul vois/);assert.match(answer,/conservés.*supprimés/);
  assert.match(answer,/favoris.*gratuits/);assert.doesNotMatch(answer,/mise à jour/i);assert.ok(shows(html, answer));
  assert.match(html,/href="\/stats#vues"/);assert.match(generated('index.html'),/10 comparaisons ou bilans gardés avec leurs réglages/);
  assert.equal(graph.find(x=>x['@type']==='Service').offers.availability,'https://schema.org/InStock');
});

test("Search Console : TITAN+ est un service au prix écrit sur la page, jamais la fiche d'un marchand", () => {
  const blocs = (html) => [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].flatMap((m) => { const x = JSON.parse(m[1]); return x["@graph"] || [x]; });
  const tout = (x) => (x && typeof x === "object" ? [x, ...Object.values(x).flatMap(tout)] : []);
  const pages = sitemapUrls().map((u) => new URL(u).pathname).map((p) => (p === "/" ? "index.html" : p.endsWith("/") ? `${p.slice(1)}index.html` : `${p.slice(1)}.html`));
  assert.ok(pages.length > 50);
  // Les pages telles qu'elles sont livrées, y compris celles que ce générateur ne produit pas.
  for (const page of pages) for (const x of blocs(readFileSync(join(root, page), "utf8")).flatMap(tout)) {
    assert.ok(!["Product", "ProductGroup", "AggregateRating", "Review", "OfferShippingDetails", "MerchantReturnPolicy"].includes(x["@type"]), `${page} : ${x["@type"]}`);
    if ("availability" in x) assert.equal(x.availability, "https://schema.org/InStock", `${page} : ComingSoon n'existe pas chez schema.org`);
  }
  const html = generated("titan-plus.html"), service = blocs(html).find((x) => x["@type"] === "Service");
  assert.equal(service.provider["@id"], blocs(html).find((x) => x["@type"] === "Organization")["@id"]);
  const affiche = html.match(/<p class="pub-price tp-prix">([\d,]+)\s€/)[1].replace(",", ".");
  const accueil = blocs(generated("index.html")).find((x) => x["@type"] === "WebApplication").offers.find((o) => o.name === "TITAN+");
  for (const o of [service.offers, accueil]) assert.deepEqual([o.price, o.priceCurrency, o.priceSpecification.price, o.priceSpecification.unitCode, o.url], [affiche, "EUR", affiche, "MON", "https://titan-app.fr/titan-plus"]);
});

// These contracts exercise the generated XML and HTML, not the generator's source text.
const sitemapUrls = () => [...generated("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
const headTags = (html, name) => {
  const head = html.replace(/<!--[\s\S]*?-->/g, "").match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] || "";
  return [...head.matchAll(new RegExp(`<${name}\\b[^>]*>`, "gi"))].map(([tag]) =>
    Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/g)].map(match => [match[1].toLowerCase(), match[3]])));
};
const metaDirectives = html => headTags(html, "meta")
  .filter(tag => ["robots", "googlebot", "bingbot"].includes(tag.name?.toLowerCase()))
  .flatMap(tag => (tag.content || "").toLowerCase().split(/[,\s]+/));

test("sitemap regeneration keeps only per-page dates on file and reproduces the committed XML", () => {
  // Each date follows the text of its page (tools/update-page-dates.mjs; tests/seo-meta.test.mjs compares the fingerprints).
  const dates = JSON.parse(readFileSync(join(root, "tools/data/page-dates.json"), "utf8"));
  const listed = [...generated("sitemap.xml").matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map(m => m[1]);
  assert.deepEqual(listed.sort(), Object.values(dates).map(d => d.date).filter(Boolean).sort());
  assert.ok(new Set(listed).size > 1, "not one frozen date for every page");
  assert.equal(generated("sitemap.xml"), readFileSync(join(root, "sitemap.xml"), "utf8"));
});

test("generated sitemap uses each public page's own canonical exactly once", () => {
  const urls = sitemapUrls();
  assert.equal(new Set(urls).size, urls.length, "no duplicate canonical");
  const expected = [];
  // The English and German pages (C2, tools/build-public-i18n.mjs) are public pages too, in their language folder.
  const translated = ["en", "de"].flatMap(dir => readdirSync(join(root, dir)).filter(file => file.endsWith(".html")).map(file => dir + "/" + file));
  for (const file of [...readdirSync(root).filter(file => file.endsWith(".html") && !["sys_core_override_99.html", "googleb8fedd43e28cf7d4.html"].includes(file)), ...translated]) {
    // The generator owns some public pages; the other served pages remain authored files.
    const html = existsSync(join(output, file)) ? generated(file) : readFileSync(join(root, file), "utf8");
    const directives = metaDirectives(html);
    // Indexing is allowed by default even when no robots tag is present.
    if (directives.includes("noindex") || directives.includes("none")) continue;
    const route = "/" + file.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "");
    const canonicals = headTags(html, "link").filter(tag => tag.rel?.toLowerCase() === "canonical").map(tag => tag.href);
    assert.deepEqual(canonicals, ["https://titan-app.fr" + route], file + ": canonical matches its own public route");
    expected.push(canonicals[0]);
  }
  assert.ok(expected.length > 0, "public inventory must not be empty");
  assert.deepEqual([...urls].sort(), expected.sort(), "sitemap and public page inventory agree");
});

test("account, application and shared-card HTML keep noindex and stay out of the generated sitemap", () => {
  const urls = new Set(sitemapUrls());
  const privatePages = ["404", "admin", "adventure", "athlete", "aujourdhui", "boutique", "coaching", "dynamic-page", "journal", "lire-mon-carnet", "login", "network-error", "notifications", "objectifs", "onboarding", "prevoir", "profile", "records", "reglages", "social", "sortie", "stats", "training", "update-password"];
  for (const page of privatePages) {
    const html = readFileSync(join(root, page + ".html"), "utf8");
    const genericRobots = headTags(html, "meta").filter(tag => tag.name?.toLowerCase() === "robots")
      .flatMap(tag => (tag.content || "").toLowerCase().split(/[,\s]+/));
    assert.ok(genericRobots.includes("noindex"), page + ": generic noindex in the initial head, not just a bot-specific exclusion");
    assert.ok(!urls.has("https://titan-app.fr/" + page), page + ": absent from sitemap");
  }
});

test("documented search and social previews match the current homepage metadata", () => {
  const html = generated("index.html");
  const preview = readFileSync(join(root, "PUBLIC_SEARCH_PREVIEW.md"), "utf8");
  const title = html.match(/<title>(.*?)<\/title>/s)[1];
  const meta = headTags(html, "meta");
  const value = key => meta.find(tag => (tag.name || tag.property) === key)?.content;
  for (const current of [title, value("description"), value("og:image")]) {
    assert.ok(preview.includes(current), "preview must reflect current metadata: " + current);
  }
  assert.doesNotMatch(preview, /og-titan-os\.png/, "no retired share image in the release reference");
});

test("all public share heads use current branding and agree with page metadata", () => {
  for (const url of sitemapUrls()) {
    const route = new URL(url).pathname;
    const file = route.endsWith("/") ? route.slice(1) + "index.html" : route.slice(1) + ".html";
    const html = existsSync(join(output, file)) ? generated(file) : readFileSync(join(root, file), "utf8");
    const meta = headTags(html, "meta");
    const value = key => {
      const matches = meta.filter(tag => (tag.name || tag.property) === key);
      assert.equal(matches.length, 1, file + ": one " + key);
      return matches[0].content;
    };
    const title = html.match(/<title>(.*?)<\/title>/s)[1];
    for (const key of ["og:title", "twitter:title"]) assert.equal(value(key), title, file + ": " + key);
    for (const key of ["og:description", "twitter:description"]) assert.equal(value(key), value("description"), file + ": " + key);
    assert.equal(value("og:url"), url, file + ": shared canonical");
    for (const key of ["og:image", "twitter:image"]) assert.equal(value(key), "https://titan-app.fr/image/og-titan.jpg", file + ": current share image");
    assert.equal(value("og:image:width"), "1200", file);
    assert.equal(value("og:image:height"), "630", file);
    assert.ok(value("og:image:alt")?.trim(), file + ": image description");
    const links = headTags(html, "link");
    for (const [rel, href] of [["icon", "/favicon.ico"], ["apple-touch-icon", "/image/apple-touch-icon.png"], ["manifest", "/manifest.json"]]) {
      assert.ok(links.some(link => link.rel === rel && link.href === href), file + ": " + rel);
    }
  }
});
