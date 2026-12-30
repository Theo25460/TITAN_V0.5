// TITAN+ is available on Android. No purchase takes place on the website.
// Nothing public may name Paddle as seller, state a price for a paid plan other than TITAN+ in France, or lead to a web checkout.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("../", import.meta.url);
const pages = readdirSync(root).filter((f) => f.endsWith(".html") && !/^(admin|sys_core_override_99|googleb8fedd43e28cf7d4)\.html$/.test(f));

test("no public page names Paddle as seller or payment processor, or states a price for a paid plan, except TITAN+ in France", () => {
  for (const file of pages) {
    const brut = readFileSync(new URL(file, root), "utf8");
    const text = brut.replace(/<script[\s\S]*?<\/script>/g, (m) => (m.includes("ld+json") ? m : "")); // the sport "Paddle" is a sport, not the vendor
    assert.ok(!/(opérés? par|vendeur officiel|reçu Paddle|par Paddle|via Paddle|Paddle,? vendeur|chez Paddle|relève de Paddle)/i.test(text), `${file} names Paddle as vendor`);
    // Changed on purpose (owner's written agreement, 29/12/2026): the price of TITAN+ in France, the one of js/app/titan-plus.js, on two pages.
    const html = ["index.html", "titan-plus.html"].includes(file) ? brut.replaceAll('"price":"4.99"', "").replace(/<p class="pub-price(?: tp-prix)?">4,99\u00a0€ <small>par mois<\/small><\/p>/g, "") : brut;
    assert.ok(!/TITAN\+[^<]{0,40}\b[1-9]\d*([,.]\d+)?\s?(€|euros?)|\b[1-9]\d*([,.]\d+)?\s?(€|euros?)\s?(\/|par)\s?mois|"price":"[1-9]/i.test(html), `${file} states a paid plan price`);
    assert.ok(!/href="\/boutique#plus"/.test(brut), `${file} leads to a web purchase`);
  }
});

test("the web checkout is switched off in the configuration and refused by the code", () => {
  const config = readFileSync(new URL("js/config.js", root), "utf8");
  assert.match(config, /window\.TITAN_PAYMENTS = \{\s*webCheckout: false\s*\}/);
  assert.match(readFileSync(new URL("js/main.js", root), "utf8"), /window\.openEliteCheckout = async function[^\n]*\n[^\n]*\n\s*if \(window\.TITAN_PAYMENTS\?\.webCheckout !== true\) return false;/);
  // L7 : l'offre est dans le Profil (js/app/titan-plus.js) ; Personnaliser n'a plus aucun bouton d'achat.
  const atelier = readFileSync(new URL("js/app/atelier.js", root), "utf8"), offre = readFileSync(new URL("js/app/titan-plus.js", root), "utf8"), phrases = readFileSync(new URL("js/textes/fr.js", root), "utf8");
  assert.ok(!/data-checkout|data-play-checkout|openEliteCheckout/.test(atelier), "no purchase from Personnaliser");
  const buttons = [...offre.matchAll(/"data-checkout": true/g)];
  assert.equal(buttons.length, 1, "one dormant web checkout button remains in the code");
  assert.match(offre, /const sitePossible = \(\) => root\.TITAN_PAYMENTS\?\.webCheckout === true && !root\.titanInAndroidApp\?\.\(\);/, "the switch, and never in the Android app");
  assert.match(offre, /if \(sitePossible\(\)\) return bouton\(\{[^}]*attrs: \{ "data-checkout": true \}/, "and it is only rendered when the switch is on");
  assert.match(offre, /https:\/\/play\.google\.com\/store\/apps\/details\?id=fr\.titanapp\.app/, "on the web the button leads to Google Play");
  assert.match(phrases, /play: "Continuer sur Google Play"/);
  assert.match(phrases, /prixPlay: "Prix affiché par Google Play\."/);
  assert.ok(!/Paddle/.test(phrases), "no sentence names the dormant seller or its receipt");
});

test("the legal texts describe Google Play, not a web seller", () => {
  const cgu = readFileSync(new URL("legal_cgu.html", root), "utf8");
  assert.match(cgu, /TITAN\+ et les offres Coach s’achètent uniquement dans l’application Android native, avec Google Play Billing/);
  assert.match(cgu, /Aucun paiement n’est accepté sur le site/);
  assert.match(cgu, /quatre campagnes/);
  assert.ok(!/deux campagnes/.test(cgu), "all four campaigns are free");
});

test("TITAN+ has one canonical Android subscription page and every old pricing route leads to it", () => {
  const page = readFileSync(new URL("titan-plus.html", root), "utf8");
  assert.match(page, /<title>TITAN\+ : abonnement, avantages et comparatif des offres/);
  assert.match(page, /<h1>TITAN\+<\/h1>/);
  assert.match(page, /Abonne-toi dans l’application Android/);
  for (const file of ["index", "titan-plus", "service", "legal_cgu", "pour-les-coachs", "boutique", "en/support", "de/hilfe"]) {
    assert.doesNotMatch(readFileSync(new URL(file + ".html", root), "utf8"), /TITAN\+ · bientôt|bientôt disponible|pas encore en vente|ComingSoon|not on sale yet|bald verfügbar|noch nicht im Verkauf/i, file);
  }
  assert.match(page, /rel="canonical" href="https:\/\/titan-app\.fr\/titan-plus"/);
  assert.ok(!/<(button|a)[^>]*(checkout|paddle|data-play-checkout)/i.test(page), "no purchase control on the page");
  const toml = readFileSync(new URL("netlify.toml", root), "utf8");
  for (const from of ["/tarifs", "/tarifs.html", "/titan-plus.html"]) {
    assert.match(toml, new RegExp(`from = "${from.replace(".", "\\.")}"\\nto = "/titan-plus"\\nstatus = 301`), `${from} redirects to /titan-plus`);
  }
  const readme = [...pages, "js/app/atelier.js", "js/app/titan-plus.js", "js/app/profil.js", "js/app/vues.js", "js/app/analyses.js", "tools/lib/public-template.mjs", "tools/build-public-site.mjs"];
  for (const file of readme) assert.ok(!/["'(=]\/tarifs\b/.test(readFileSync(new URL(file, root), "utf8")), `${file} still links to /tarifs`);
});

test("V1 has no advertising and says nothing false about it (LEG12), and virtual goods are described as having no monetary value (LEG07)", () => {
  const config = readFileSync(new URL("js/config.js", root), "utf8");
  assert.match(config, /adsEnabled:\s*false/);
  const adsTxt = readFileSync(new URL("ads.txt", root), "utf8");
  // 29/10/2026 (owner): the file may carry the single AdSense line of the publisher so that the site can be verified. Declaring a seller shows
  // nothing: ads stay off (adsEnabled false above) and no advertising code ships (checked below). Any other seller line is refused.
  const sellers = adsTxt.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  assert.ok(sellers.every((l) => /^google\.com, pub-\d{10,20}, DIRECT, f08c47fec0942fa0$/.test(l)) && sellers.length <= 1, "ads.txt authorises at most the owner's single AdSense line, nothing else");
  const everything = [...pages.map((f) => readFileSync(new URL(f, root), "utf8")), ...readdirSync(new URL("js/", root), { recursive: true }).filter((f) => String(f).endsWith(".js")).map((f) => readFileSync(new URL(`js/${f}`, root), "utf8"))].join("\n");
  // 02/11/2026 (owner decision): AdMob ships in the ANDROID app. The privacy policy and terms name it in prose ("Google AdMob") as the law requires;
  // that disclosure is the only allowed mention. Any ad network code, other network or publisher id on the web is still refused.
  const withoutDisclosure = everything.replace(/Google AdMob/g, "");
  assert.ok(!/(doubleclick|googlesyndication|adservice\.google|pagead2|applovin|admob|ca-pub-\d)/i.test(withoutDisclosure), "no advertising network code or publisher id ships");
  const cgu = readFileSync(new URL("legal_cgu.html", root), "utf8");
  assert.match(cgu, /sans valeur monétaire[\s\S]{0,120}ne s’achètent pas, ne se vendent pas, ne s’échangent pas et ne sont pas remboursables/);
  // L7 : l'écran dit d'où viennent les crédits ; la règle « ne s'achètent pas » est dans les conditions, contrôlées ci-dessus.
  assert.match(readFileSync(new URL("js/textes/fr.js", root), "utf8"), /credits: "Il te manque des crédits\. Ils viennent de tes séances\."/);
  assert.doesNotMatch(readFileSync(new URL("js/textes/fr.js", root), "utf8"), /ache(?:ter|tez?) des crédits/i);
});

test("V1.1 (V11-10): no public page or app screen still talks about a pending server update, and the four campaigns are never presented as unavailable", () => {
  const sources = [...pages.map((f) => [f, readFileSync(new URL(f, root), "utf8")]),
    ...readdirSync(new URL("js/", root), { recursive: true }).filter((f) => String(f).endsWith(".js") && !String(f).startsWith("vendor")).map((f) => [`js/${f}`, readFileSync(new URL(`js/${f}`, root), "utf8")]),
    ["tools/build-public-site.mjs", readFileSync(new URL("tools/build-public-site.mjs", root), "utf8")]];
  for (const [file, text] of sources) {
    assert.ok(!/(prochaine mise à jour du serveur|mise à jour (du )?serveur|attend la mise à jour|après mise à jour)/i.test(text.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "")), `${file} still mentions a pending server update`);
  }
  const index = readFileSync(new URL("index.html", root), "utf8");
  assert.ok(!/campagnes complètes et les nouvelles analyses sont en préparation/.test(index));
  assert.match(index, /Quatre mondes/);
});

test("app-ads.txt declares exactly the owner's AdMob seller line, is built into the site, and is served as plain text (the web itself shows no advertising)", () => {
  const body = readFileSync(new URL("app-ads.txt", root), "utf8");
  assert.equal(body, "google.com, pub-8126986266950187, DIRECT, f08c47fec0942fa0\n");
  assert.ok(readFileSync(new URL("tools/build-public.mjs", root), "utf8").includes("'app-ads.txt'"), "copied to dist");
  const toml = readFileSync(new URL("netlify.toml", root), "utf8");
  assert.match(toml, /for = "\/app-ads\.txt"\s*\n\s*\[headers\.values\]\s*\n\s*Content-Type = "text\/plain; charset=utf-8"/);
  assert.ok(!/from = "\/app-ads\.txt"/.test(toml), "no redirect of the file");
});
