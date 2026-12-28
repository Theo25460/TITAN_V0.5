// TITAN · Les pages publiques (L9 : PUB-02, PUB-03, PUB-04, PUB-08, PUB-09, NAV-25, NAV-26). Site construit, Chromium, réseau coupé.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise((res) => { const s = createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let pret = false;
  for (let i = 0; i < 50 && !pret; i++) { try { pret = (await fetch(BASE)).ok; } catch { /* pas encore */ } if (!pret) await new Promise((r) => setTimeout(r, 100)); }
  assert.ok(pret);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

const TAILLES = [[320, 568], [360, 640], [390, 844], [768, 1024], [1440, 900]];
async function ouvrir(chemin, [width, height] = [390, 844], { reponse = "denied" } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", hasTouch: width < 980, isMobile: width < 700 });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  await context.addInitScript((c) => { if (c) localStorage.setItem("titan_ga4_consent_v1", c); else localStorage.removeItem("titan_ga4_consent_v1"); }, reponse);
  const page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(6000);
  await page.goto(BASE + chemin, { waitUntil: "load" });
  return { page, context, errors };
}
// La largeur demandée, pas innerWidth : un téléphone élargit sa page quand elle déborde, et l'écart serait alors nul.
const debord = (page) => page.evaluate((w) => document.documentElement.scrollWidth - w, page.viewportSize().width);
const hauteur = (page) => page.evaluate(() => document.documentElement.scrollHeight);
/** Les pages du site construit qui chargent une des feuilles données : une page ajoutée demain est vérifiée sans toucher aux essais. */
const pagesDe = (dossier, feuilles = ["public"]) => readdirSync(`${ROOT}dist/${dossier}`)
  .filter((f) => f.endsWith(".html") && feuilles.some((n) => readFileSync(`${ROOT}dist/${dossier}${f}`, "utf8").includes(`css/titan/${n}.css`)))
  .map((f) => "/" + dossier + f.replace(/(index)?\.html$/, ""));
const publiques = (feuilles) => ["de/", "en/", ""].flatMap((dossier) => pagesDe(dossier, feuilles));

for (const taille of [[390, 844], [1440, 900]]) {
  test(`PUB-03 : l'accueil a quatre sections et tient en trois écrans et demi à ${taille.join(" × ")}`, async (t) => {
    const { page, context, errors } = await ouvrir("/", taille);
    t.after(() => context.close());
    assert.deepEqual(await page.locator("main > section").evaluateAll((s) => s.map((x) => x.id)), ["produit", "essayer", "aventure", "questions"]);
    const ecrans = (await hauteur(page)) / taille[1];
    assert.ok(ecrans <= 3.5, `${ecrans.toFixed(2)} écrans`);
    // Une version de Chrome à l'autre, un texte peut prendre une ligne de plus : il reste de la marge.
    if (taille[0] === 390) assert.ok(await hauteur(page) <= 2920, `${await hauteur(page)} px`);
    assert.equal((await page.getByRole("heading", { level: 1 }).innerText()).replace(/\s+/g, " "), "Ton sport. Ton ascension.", "le titre ne change pas sans l'accord du propriétaire (D5)");
    assert.deepEqual(errors, []);
  });
}

test("PUB-03 : les textes utiles aux recherches restent dans la page, repliés, et s'ouvrent au clavier sans script", async (t) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  t.after(() => context.close());
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  const page = await context.newPage();
  await page.goto(BASE + "/");
  assert.equal(await page.locator("#questions .pub-faq details").count(), 6);
  for (const id of ["offres", "details"]) {
    assert.equal(await page.locator(`#${id} h3`).first().isVisible(), false);
    await page.locator(`#${id} > summary`).focus();
    await page.keyboard.press("Enter");
    assert.ok(await page.locator(`#${id} h3`).first().isVisible(), id);
  }
});

const PAGES = ["/", "/fonctionnalites", "/sports", "/journal-course-a-pied", "/debuter-titan", "/legal_privacy", "/en/", "/de/", "/de/hilfe", "/calcul-allure-course", "/outils-sport", "/changelog", "/titan-plus", "/service"];
for (const taille of TAILLES) {
  test(`PUB-02 : un seul bouton plein dans le contenu d'un écran, rien ne déborde, à ${taille.join(" × ")}`, async (t) => {
    for (const chemin of PAGES) {
      const { page, context, errors } = await ouvrir(chemin, taille);
      t.after(() => context.close());
      assert.equal(await debord(page), 0, `${chemin} déborde`);
      const pleins = await page.locator("main .asc-btn-primary:visible").evaluateAll((b) => b.map((x) => { const r = x.getBoundingClientRect(); return [r.top + scrollY, r.bottom + scrollY]; }).sort((x, y) => x[0] - y[0]));
      for (let i = 1; i < pleins.length; i++) assert.ok(pleins[i][1] - pleins[i - 1][0] > taille[1], `${chemin} : deux boutons pleins dans le même écran`);
      assert.deepEqual(errors, [], chemin);
      await context.close();
    }
  });
}

for (const taille of [[320, 640], [360, 640], [390, 844]]) {
  test(`PUB-04 : en grand texte (200 %), rien ne déborde et aucun titre ni bouton n'est coupé, à ${taille.join(" × ")}`, async (t) => {
    for (const chemin of PAGES) {
      const { page, context } = await ouvrir(chemin, taille);
      t.after(() => context.close());
      await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
      const coupes = await page.evaluate((w) => {
        const trop = [];
        for (const e of document.querySelectorAll(".pub-header a, .pub-header summary, main :is(h1, h2, h3, a, button, summary, label, p, li), .pub-footer a")) {
          if (!e.checkVisibility() || e.closest(".pub-table, .pub-table-wrap, [role=region], .sr-only")) continue;
          const plage = document.createRange(); plage.selectNodeContents(e);
          const droite = Math.max(...[...plage.getClientRects()].map((r) => r.right), 0);
          if (droite > w + 1) trop.push(`${e.tagName} « ${e.textContent.trim().slice(0, 40)} » ${Math.round(droite)}`);
        }
        return { page: document.documentElement.scrollWidth, trop: trop.slice(0, 6) };
      }, taille[0]);
      assert.deepEqual(coupes, { page: taille[0], trop: [] }, chemin);
      await context.close();
    }
  });
}

test("PUB-04 : à 320 px et 200 %, chaque mot de chaque page publique passe à la ligne, en allemand et en anglais aussi, réponses dépliées", async (t) => {
  const pages = publiques(), trop = [];
  assert.ok(pages.length > 50 && pages.includes("/de/") && pages.includes("/de/datenschutz"), `${pages.length} pages`);
  for (const chemin of pages) {
    const { page, context } = await ouvrir(chemin, [320, 640]);
    t.after(() => context.close());
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    trop.push(...await page.evaluate((chemin) => {
      for (const d of document.querySelectorAll("details")) d.open = true;
      const sortis = [], textes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let x = textes.nextNode(); x; x = textes.nextNode()) {
        const e = x.parentElement;
        if (!x.data.trim() || !e.checkVisibility() || e.closest(".pub-table, .pub-table-wrap, [role=region], .sr-only, .asc-skip")) continue;
        const plage = document.createRange(); plage.selectNodeContents(x);
        const droite = Math.max(...[...plage.getClientRects()].map((r) => r.right), 0);
        if (droite > 321) sortis.push(`${chemin} « ${x.data.trim().slice(0, 40)} » ${Math.round(droite)}`);
      }
      if (document.documentElement.scrollWidth > 320) sortis.push(`${chemin} : page de ${document.documentElement.scrollWidth} px`);
      return sortis;
    }, chemin));
    await context.close();
  }
  assert.deepEqual(trop, []);
});

test("PUB-02 : « Noter ma première séance » a la couleur de la séance et mène au premier écran, Google Play vient en second", async (t) => {
  const { page, context } = await ouvrir("/");
  t.after(() => context.close());
  const boutons = page.locator("#produit .pub-cta a:visible");
  assert.deepEqual(await boutons.allInnerTexts(), ["Noter ma première séance", "Google Play"]);
  // F39 : la charte a deux modes. L'action de la séance est à l'encre le jour et citron la nuit (design/jetons.json, « citron ») ; rien d'autre
  // dans la page n'a le droit à cette couleur en aplat, ce que l'essai « un seul bouton plein » garde.
  for (const [mode, fond] of [["light", "rgb(19, 36, 42)"], ["dark", "rgb(215, 242, 90)"]]) {
    await page.emulateMedia({ colorScheme: mode });
    assert.equal(await boutons.first().evaluate((b) => getComputedStyle(b).backgroundColor), fond, mode);
  }
  assert.match(await boutons.nth(1).getAttribute("href"), /^https:\/\/play\.google\.com\/store\/apps\/details\?id=/);
  await boutons.first().click();
  await page.waitForURL("**/onboarding");
  await page.getByRole("heading", { level: 1, name: /Par quoi commences-tu/ }).waitFor();
});

test("PUB-04 : trois gabarits distincts, chacun avec une vraie image du produit", async (t) => {
  for (const [chemin, gabarit] of [["/", "pub-vitrine"], ["/fonctionnalites", "pub-vitrine"], ["/journal-course-a-pied", "pub-guide"], ["/niveaux-et-xp", "pub-guide"], ["/legal_privacy", "pub-legal"], ["/legal_cgu", "pub-legal"], ["/en/", "pub-vitrine"], ["/de/datenschutz", "pub-legal"]]) {
    const { page, context } = await ouvrir(chemin, [1440, 900]);
    t.after(() => context.close());
    assert.deepEqual(await page.evaluate(() => ["pub-vitrine", "pub-guide", "pub-legal"].filter((c) => document.body.classList.contains(c))), [gabarit], chemin);
    const image = page.locator('main img[src^="/image/produit/"]').first();
    await image.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('main img[src^="/image/produit/"]').naturalWidth > 0);
    assert.ok((await image.getAttribute("alt")).length > 10, `${chemin} : une image du produit se décrit`);
    await context.close();
  }
  // Ce qui les distingue à l'œil : l'image à côté du titre (vitrine, guide) ou à côté du texte, avec les documents voisins (légal).
  const { page, context } = await ouvrir("/legal_privacy", [1440, 900]);
  t.after(() => context.close());
  const [texte, cote] = [await page.locator(".pub-doc").boundingBox(), await page.locator(".pub-doc-cote").boundingBox()];
  assert.ok(cote.x > texte.x + texte.width, "les documents et l'écran sont à côté du texte");
  assert.equal(await page.locator('.pub-doc-cote a[href="/reglages#confidentialite"]').count(), 1);
});

for (const [taille, assez] of [[[390, 844], 180], [[1440, 900], 500]]) {
  test(`PUB-01 : l'écran du produit se voit sans défiler, net et léger, dans la langue de la page, à ${taille[0]} px`, async (t) => {
    for (const [chemin, nom] of [["/", "accueil"], ["/en/", "accueilEn"], ["/de/", "accueilDe"]]) {
      const { page, context } = await ouvrir(chemin, taille);
      t.after(() => context.close());
      const image = page.locator('#produit img[src^="/image/produit/"], .pub-hero img[src^="/image/produit/"]').first();
      await page.waitForFunction(() => document.querySelector('.pub-hero img[src^="/image/produit/"]').naturalWidth > 0);
      const boite = await image.boundingBox(), vue = await image.evaluate(async (i) => { const b = await (await fetch(i.currentSrc)).blob(); return { src: new URL(i.currentSrc).pathname, large: (await createImageBitmap(b)).width, poids: b.size }; });
      assert.match(vue.src, new RegExp(`^/image/produit/${nom}(-petite)?\\.webp$`), chemin);
      assert.ok(Math.min(taille[1], boite.y + boite.height) - boite.y >= assez, `${chemin} : ${Math.round(taille[1] - boite.y)} px visibles`);
      assert.ok(vue.large >= boite.width, `${chemin} : ${vue.large} px pour ${boite.width}`);
      assert.ok(vue.poids > 0 && vue.poids <= 60 * 1024, `${chemin} : ${vue.poids} octets`);
      await context.close();
    }
  });
}

test("PUB-05, PUB-07 : six usages, chacun avec sa capture ; les coachs voient leur espace", async (t) => {
  for (const taille of [[390, 844], [1440, 900]]) {
    const { page, context } = await ouvrir("/fonctionnalites", taille);
    t.after(() => context.close());
    const chapitres = page.locator(".pub-chapitre"), vus = [];
    assert.equal(await chapitres.count(), 7, "six usages, puis la confidentialité");
    for (const c of await chapitres.all()) {
      const image = c.locator("img");
      assert.equal(await image.count(), 1);
      await image.scrollIntoViewIfNeeded();
      await image.evaluate((i) => i.decode());
      vus.push(await image.evaluate((i) => new URL(i.currentSrc).pathname.replace("-petite", "")));
      const [i, h] = [await image.boundingBox(), await c.locator("h2").boundingBox()];
      assert.ok(taille[0] < 980 ? h.y + h.height <= i.y : i.x + i.width <= h.x, "le titre au-dessus de son écran, ou à côté");
    }
    assert.equal(new Set(vus).size, 7, vus.join(" "));
    await page.goto(BASE + "/pour-les-coachs", { waitUntil: "load" });
    const coach = page.locator(".pub-page-head img");
    await coach.evaluate((i) => i.decode());
    assert.match(await coach.evaluate((i) => i.currentSrc), /\/coach(-petite)?\.webp$/);
    await context.close();
  }
});

test("AID-01 : dans l'Aide, la recherche, les questions et le bouton vont du même bord au même bord", async (t) => {
  for (const taille of [[390, 844], [834, 1112], [1440, 900]]) {
    const { page, context } = await ouvrir("/service", taille);
    t.after(() => context.close());
    const bords = await page.evaluate(() => ["#aide-q", "[data-questions]", ".aide-liens", ".aide-contact [data-ecrire]"].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; }));
    for (const b of bords) assert.deepEqual(b, bords[0], `${taille[0]} px : ${JSON.stringify(bords)}`);
    await context.close();
  }
});

test("PUB-08 : le pied de page a quatre groupes de quatre liens, et rien d'autre à parcourir", async (t) => {
  for (const chemin of ["/", "/fonctionnalites", "/journal-course-a-pied", "/legal_cgu", "/service", "/titan-plus"]) {
    const { page, context } = await ouvrir(chemin);
    t.after(() => context.close());
    const groupes = await page.locator(".pub-footer nav:not(.pub-langues)").evaluateAll((n) => n.map((x) => [x.getAttribute("aria-label"), [...x.querySelectorAll("a")].map((a) => a.getAttribute("href"))]));
    assert.deepEqual(groupes.map((g) => g[0]), ["Produit", "Par sport", "Comprendre", "Confiance"], chemin);
    for (const [nom, liens] of groupes) assert.equal(liens.length, 4, `${chemin}, ${nom}`);
    assert.equal(new Set(groupes.flatMap((g) => g[1])).size, 16, "seize destinations différentes");
    for (const lien of await page.locator(".pub-footer nav a").all()) assert.ok((await lien.boundingBox()).height >= 44, `${chemin} : ${await lien.innerText()}`);
    await context.close();
  }
});

test("PUB-09 : les langues sont dans le pied de page et dans le menu, jamais dans le premier écran", async (t) => {
  for (const [chemin, autres] of [["/", ["/en/", "/de/"]], ["/en/", ["/", "/de/"]], ["/de/", ["/", "/en/"]], ["/legal_privacy", ["/en/privacy", "/de/datenschutz"]], ["/service", ["/en/support", "/de/hilfe"]]]) for (const taille of [[390, 844], [1440, 900]]) {
    const { page, context } = await ouvrir(chemin, taille);
    t.after(() => context.close());
    const vues = await page.locator(".pub-langues").evaluateAll((n) => n.filter((x) => x.checkVisibility()).map((x) => x.getBoundingClientRect().top));
    assert.equal(vues.length, 1, `${chemin} ${taille[0]} : une seule liste visible, celle du pied de page`);
    assert.ok(vues[0] > taille[1], `${chemin} ${taille[0]} : hors du premier écran`);
    assert.deepEqual(await page.locator(".pub-footer .pub-langues a").evaluateAll((a) => a.map((x) => x.getAttribute("href"))), autres);
    if (taille[0] < 980) {
      await page.locator(".pub-menu > summary").click();
      const menu = page.locator(".pub-menu .pub-langues a");
      assert.deepEqual(await menu.evaluateAll((a) => a.map((x) => x.getAttribute("href"))), autres);
      for (const lien of await menu.all()) assert.ok((await lien.boundingBox()).height >= 44);
      await menu.first().click();
      await page.waitForURL(BASE + autres[0]);
    }
    await context.close();
  }
  const { page, context } = await ouvrir("/fonctionnalites");
  t.after(() => context.close());
  assert.equal(await page.locator(".pub-langues").count(), 0, "une page sans traduction n'en propose pas");
});

for (const taille of [[320, 568], [390, 844], [768, 1024]]) {
  test(`NAV-25 : l'icône du menu est centrée au pixel près, fermé et ouvert, à ${taille[0]} px`, async (t) => {
    for (const chemin of ["/", "/journal-course-a-pied", "/legal_cgu", "/service", "/titan-plus", "/en/"]) {
      const { page, context } = await ouvrir(chemin, taille);
      t.after(() => context.close());
      for (const etat of ["fermé", "ouvert"]) {
        const [bouton, icone] = [await page.locator(".pub-menu > summary").boundingBox(), await page.locator(".pub-menu > summary svg").boundingBox()];
        assert.ok(bouton.width >= 44 && bouton.height >= 44, `${chemin} : cible ${bouton.width} × ${bouton.height}`);
        for (const [axe, cote] of [["x", "width"], ["y", "height"]]) {
          const ecart = bouton[axe] + bouton[cote] / 2 - (icone[axe] + icone[cote] / 2);
          assert.ok(Math.abs(ecart) <= 0.5, `${chemin}, ${etat} : décalée de ${ecart} px sur ${axe}`);
        }
        if (etat === "fermé") await page.locator(".pub-menu > summary").click();
      }
      const menu = await page.locator(".pub-menu > nav").boundingBox();
      assert.ok(menu.x >= 0 && menu.x + menu.width <= taille[0], `${chemin} : le menu reste dans l'écran`);
      await context.close();
    }
  });
}

for (const taille of TAILLES) for (const reponse of ["denied", null]) {
  test(`NAV-26 : la page introuvable tient en un écran, sans pied de page, à ${taille.join(" × ")}${reponse ? "" : ", question posée"}`, async (t) => {
    const { page, context, errors } = await ouvrir("/404.html", taille, { reponse });
    t.after(() => context.close());
    if (!reponse) await page.locator(".titan-ga4-banner").waitFor();
    assert.equal(await page.getByRole("heading", { level: 1 }).innerText(), "Ce chemin ne mène nulle part.");
    assert.equal(await page.locator("footer").count(), 0);
    assert.ok(await hauteur(page) <= taille[1], `${await hauteur(page)} px pour ${taille[1]}`);
    const accueil = page.locator("main a.asc-btn");
    assert.deepEqual(await accueil.allInnerTexts(), ["Accueil"]);
    const b = await accueil.boundingBox();
    assert.ok(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest("main a.asc-btn"), [b.x + b.width / 2, b.y + b.height / 2]), "rien ne recouvre le bouton");
    await accueil.click();
    await page.waitForURL(BASE + "/");
    assert.deepEqual(errors, []);
  });
}

test("L'accueil public ne demande ni plus de fichiers ni plus d'octets qu'avant le lot L9", async (t) => {
  // Mesuré le 24/12/2026 sur la base du lot, visiteur sans cache : 10 requêtes et 407 Ko au chargement, 14 et 564 Ko jusqu'en bas.
  for (const taille of [[390, 844], [1440, 900]]) {
    const context = await browser.newContext({ viewport: { width: taille[0], height: taille[1] }, deviceScaleFactor: taille[0] < 980 ? 3 : 1, serviceWorkers: "block" });
    t.after(() => context.close());
    await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
    const page = await context.newPage();
    const lus = [];
    page.on("response", (r) => lus.push(r.body().then((b) => b.length, () => 0)));
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    const total = async () => Math.round((await Promise.all(lus)).reduce((a, b) => a + b, 0) / 1024);
    assert.ok(lus.length <= 10, `${lus.length} requêtes au chargement à ${taille[0]} px`);
    assert.ok(await total() <= 407, `${await total()} Ko au chargement à ${taille[0]} px`);
    for (let y = 0; y < await hauteur(page); y += 400) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(60); }
    await page.waitForLoadState("networkidle");
    assert.ok(lus.length <= 14, `${lus.length} requêtes jusqu'en bas à ${taille[0]} px`);
    assert.ok(await total() <= 564, `${await total()} Ko jusqu'en bas à ${taille[0]} px`);
    await context.close();
  }
});

/* ---------- Seconde partie du lot : une seule échelle, aucune majuscule forcée, le grand texte, les mots entiers ---------- */
// Lu dans la page : chaque texte affiché (balises, champs, contenus ajoutés par la feuille), sa taille et sa casse. Le rang identifie l'élément.
const lireTextes = () => {
  const vus = [];
  let rang = 0;
  for (const e of document.querySelectorAll("body *")) {
    rang++;
    const champ = e.matches("input:not([type=checkbox], [type=radio], [type=hidden]), select, textarea");
    if (!champ && ![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) continue;
    const r = e.getBoundingClientRect();
    if (!e.checkVisibility() || r.width < 2 || r.height < 2 || e.closest("svg, option, .sr-only")) continue;
    const nom = `${e.tagName.toLowerCase()}${e.classList.length ? "." + [...e.classList].slice(0, 2).join(".") : ""} « ${(e.textContent || e.placeholder || "").trim().replace(/\s+/g, " ").slice(0, 30)} »`;
    // Ce qui a son propre plafond : la marque et le bouton de l'en-tête, les titres, les boutons.
    const genre = e.closest(".pub-header") ? "en-tête" : e.closest("h1") ? "h1" : e.closest("h2, h3") ? "titre" : e.closest(".asc-btn") ? "bouton" : "texte";
    for (const p of ["", "::before", "::after"]) {
      const s = getComputedStyle(e, p || null);
      if (p && !/[\p{L}\p{N}]/u.test(s.content.replace(/^(none|normal|counter.*)$/, ""))) continue;
      vus.push({ rang: rang + p, comparaison: Boolean(e.closest(".tp-compare")), nom: nom + p, genre, taille: Math.round(parseFloat(s.fontSize) * 100) / 100, casse: s.textTransform });
    }
  }
  return vus;
};
const ouvrirTout = () => { for (const d of document.querySelectorAll("details:not(.pub-menu)")) d.open = true; };
// Une page lue une fois sert aux deux essais : à 100 %, puis à 200 %.
const lus = new Map();
async function relever(taille) {
  if (lus.has(taille[0])) return lus.get(taille[0]);
  const pages = [...publiques(["public", "entree"]), "/reglages"], releve = [];
  assert.ok(pages.length > 55 && ["/titan-plus", "/service", "/outils-sport", "/onboarding", "/login", "/de/hilfe"].every((p) => pages.includes(p)), `${pages.length} pages`);
  for (const chemin of pages) {
    const { page, context } = await ouvrir(chemin, taille);
    await page.evaluate(ouvrirTout);
    await page.waitForTimeout(200);
    const avant = await page.evaluate(lireTextes);
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    const apres = new Map((await page.evaluate(lireTextes)).map((x) => [x.rang, x.taille]));
    releve.push([chemin, avant, apres]);
    await context.close();
  }
  lus.set(taille[0], releve);
  return releve;
}
for (const taille of [[390, 844], [1440, 900]]) {
  test(`DES-05 : sur chaque page publique, chaque texte a une taille de l'échelle et garde sa casse, à ${taille[0]} px`, async () => {
    const { tailles } = JSON.parse(readFileSync(ROOT + "design/jetons.json", "utf8")), fautes = [];
    for (const [chemin, textes] of await relever(taille)) for (const x of textes) {
      if (!tailles.includes(x.taille)) fautes.push(`${chemin} : ${x.taille} px, ${x.nom}`);
      if (x.casse !== "none") fautes.push(`${chemin} : ${x.casse}, ${x.nom}`);
    }
    assert.deepEqual(fautes.slice(0, 12), [], `${fautes.length} faute(s)`);
  });
  test(`DES-05 : sur chaque page publique, tout texte à lire double entre 100 et 200 %, à ${taille[0]} px`, async () => {
    // Un titre, un bouton et l'en-tête grandissent aussi, jusqu'à ce que leur mot le plus long tienne encore sur la ligne (PUB-04).
    const minimum = taille[0] < 980 ? { texte: 1.9, bouton: 1.7, titre: 1.6, h1: 1.5, "en-tête": 1.25 } : { texte: 1.9, bouton: 1.9, titre: 1.9, h1: 1.3, "en-tête": 1.9 };
    const fautes = [];
    for (const [chemin, textes, apres] of await relever(taille)) if (chemin !== "/reglages") for (const x of textes) {
      // En grand texte, le tableau des offres devient une liste : son en-tête et les réponses répétées laissent la place au nom de l'offre.
      if (x.comparaison && !apres.has(x.rang)) continue;
      const fois = apres.get(x.rang) / x.taille;
      if (!(fois >= minimum[x.genre] - 0.005)) fautes.push(`${chemin} : ${x.taille} px × ${fois.toFixed(2)}, ${x.nom}`);
    }
    assert.deepEqual(fautes.slice(0, 12), [], `${fautes.length} faute(s)`);
  });
}

// Un mot coupé l'est avec un trait d'union ; « ? », « ! », « : », « ; » et « » » restent avec le mot qui les précède.
for (const [largeur, zoom] of [[390, 100], [320, 100], [320, 200]]) {
  test(`PUB-04 : aucun mot coupé sans trait d'union, aucun signe seul en début de ligne, aucun bloc sur son voisin, à ${largeur} px et ${zoom} %`, async () => {
    const fautes = [];
    for (const chemin of publiques()) {
      const { page, context } = await ouvrir(chemin, [largeur, 800]);
      await page.evaluate(ouvrirTout);
      if (zoom > 100) await page.addStyleTag({ content: `html { font-size: ${zoom}% !important; }` });
      await page.waitForTimeout(100);
      fautes.push(...await page.evaluate((chemin) => {
        const vues = [], plage = document.createRange(), textes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        const lignes = (n, debut, fin) => { plage.setStart(n, debut); plage.setEnd(n, fin); return new Set([...plage.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size; };
        for (let n = textes.nextNode(); n; n = textes.nextNode()) {
          if (!n.data.trim() || !n.parentElement.checkVisibility() || n.parentElement.closest("script, option, .sr-only, .asc-skip")) continue;
          // Après un trait d'union conditionnel, la première lettre porte aussi le trait dessiné à la fin de la ligne d'avant.
          for (const m of n.data.matchAll(/[\p{L}\p{N}’']{2,}/gu)) if (lignes(n, m.index + (n.data[m.index - 1] === "\u00ad" ? 1 : 0), m.index + m[0].length) > 1) vues.push(`${chemin} : « ${m[0]} » coupé`);
          for (const m of n.data.matchAll(/\S\s+[?!:;»]/g)) if (lignes(n, m.index, m.index + m[0].length) > 1) vues.push(`${chemin} : signe seul après « ${n.data.slice(Math.max(0, m.index - 20), m.index + 1).trim()} »`);
        }
        // Un bloc plus large que sa colonne passerait sur le voisin sans élargir la page.
        for (const e of document.querySelectorAll("main *, .pub-footer *")) if (e.clientWidth > 1 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === "visible" && e.checkVisibility()) vues.push(`${chemin} : ${e.tagName.toLowerCase()}.${e.className} de ${e.scrollWidth} px dans ${e.clientWidth} px`);
        return vues;
      }, chemin));
      await context.close();
    }
    assert.deepEqual([...new Set(fautes)].slice(0, 12), [], `${fautes.length} faute(s)`);
  });
}

test("PUB-04 : le tableau des offres se lit ligne par ligne à 320 px et 200 %, chaque réponse sous le nom de son offre", async (t) => {
  const { page, context, errors } = await ouvrir("/titan-plus", [320, 640]);
  t.after(() => context.close());
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  const ligne = page.locator("#comparer tr", { hasText: "Sportifs suivis dans l’espace coach" }), reponses = ligne.locator("td");
  assert.deepEqual(await reponses.allInnerTexts().then((l) => l.map((x) => x.trim())), ["—", "—", "5 avec Coach, 15 avec Coach Ultra"]);
  const boites = await reponses.evaluateAll((l) => l.map((x) => { const r = x.getBoundingClientRect(), nom = getComputedStyle(x, "::before"); return { x: r.x, largeur: r.width, haut: r.top, bas: r.bottom, nom: nom.content, taille: parseFloat(nom.fontSize) }; }));
  assert.deepEqual(boites.map((b) => b.nom), ['"Classique"', '"TITAN+"', '"Coach"']);
  for (const [i, b] of boites.entries()) {
    assert.ok(b.largeur >= 260, `une réponse a toute la largeur : ${b.largeur} px`);
    assert.ok(b.taille >= 24, `le nom de l'offre grandit : ${b.taille} px`);
    if (i) assert.ok(b.haut >= boites[i - 1].bas, "les réponses se suivent");
  }
  assert.equal(await page.locator("#comparer .pub-table").evaluate((e) => e.scrollWidth <= e.clientWidth + 1), true, "aucun défilement de côté");
  assert.deepEqual(errors, []);
});

// Google compte tout ce qui bouge pendant le chargement. Le script du catalogue arrive ici en retard, comme sur un réseau lent.
// « document.fonts.ready » ne convient pas ici : Chrome le garde parfois jusqu'à la fin du chargement, que ce script retenu empêche. L'essai attendait alors sans fin.
for (const taille of [[320, 640], [390, 844], [768, 1024], [1440, 900]]) test(`le catalogue des sports ne bouge pas quand son script arrive, à ${taille.join(" × ")}`, async (t) => {
  const context = await browser.newContext({ viewport: { width: taille[0], height: taille[1] }, serviceWorkers: "block" }); t.after(() => context.close());
  let livrer; const attente = new Promise((r) => { livrer = r; });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected")); await context.route("**/js/catalogue.js*", async (r) => { await attente; await r.continue(); });
  await context.addInitScript(() => { localStorage.setItem("titan_ga4_consent_v1", "denied"); window.decalage = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.decalage += e.value; }).observe({ type: "layout-shift", buffered: true }); });
  const page = await context.newPage(), duBas = []; page.on("request", (r) => { if (/\/image\/produit\/saisie/.test(r.url())) duBas.push(r.url()); });
  await page.goto(BASE + "/sports", { waitUntil: "commit" });
  const premier = page.locator("#list-endurance a").first(); await premier.waitFor(); await page.waitForFunction(() => [...document.fonts].some((p) => p.status === "loaded")); await page.evaluate(() => new Promise((o) => requestAnimationFrame(() => requestAnimationFrame(o))));
  assert.equal(await page.locator(".catalog-family .pub-prose a:visible").count(), 20, "quatre sports par famille dès le premier affichage");
  assert.deepEqual(duBas, [], "listes repliées, l'image du bas est plus près : elle attend pourtant le défilement, avant comme après le script"); const avant = await premier.boundingBox();
  livrer(); await page.locator("#catalog-q").waitFor(); await page.evaluate(() => new Promise((o) => requestAnimationFrame(() => requestAnimationFrame(o))));
  assert.deepEqual(await premier.boundingBox(), avant); const d = await page.evaluate(() => window.decalage); assert.ok(d < .02, `décalage ${d.toFixed(3)}`); assert.deepEqual(duBas, []);
  await page.getByRole("button", { name: /Voir les 106 sports/ }).click(); assert.equal(await page.locator("#list-endurance a:visible").count(), 106);
});

// La police arrive ici après le texte : un bouton qui passait à la ligne à ce moment-là poussait toute la page (0,12 au téléphone).
for (const route of ["/carnet-musculation", "/suivi-velo"]) for (const largeur of [320, 360, 390, 412]) test(`la page ${route} ne saute pas quand la police arrive, à ${largeur} px`, async (t) => {
  const context = await browser.newContext({ viewport: { width: largeur, height: 844 }, serviceWorkers: "block" }); t.after(() => context.close());
  let livrer; const attente = new Promise((r) => { livrer = r; });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected")); await context.route("**/*.woff2", async (r) => { await attente; await r.continue(); });
  await context.addInitScript(() => { localStorage.setItem("titan_ga4_consent_v1", "denied"); window.decalage = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.decalage += e.value; }).observe({ type: "layout-shift", buffered: true }); });
  const page = await context.newPage(); await page.goto(BASE + route, { waitUntil: "commit" }); await page.locator(".pub-cta .asc-btn").last().waitFor(); await page.waitForFunction(() => performance.getEntriesByName("first-contentful-paint").length);
  await page.evaluate(() => new Promise((o) => requestAnimationFrame(() => requestAnimationFrame(o)))); livrer(); await page.evaluate(() => document.fonts.ready); await page.waitForFunction(() => [...document.fonts].some((p) => p.status === "loaded")); await page.evaluate(() => new Promise((o) => requestAnimationFrame(() => requestAnimationFrame(o))));
  const d = await page.evaluate(() => window.decalage); assert.ok(d < .02, `décalage ${d.toFixed(3)}`);
});

test("le catalogue reste entier sans script, et se déplie seul si le script n'arrive jamais", async (t) => {
  for (const javaScriptEnabled of [false, true]) {
    const context = await browser.newContext({ javaScriptEnabled, viewport: { width: 390, height: 844 }, serviceWorkers: "block" }); t.after(() => context.close());
    await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort()); await context.route("**/js/catalogue.js*", (r) => r.abort());
    const page = await context.newPage(); await page.goto(BASE + "/sports"); await page.locator("#list-endurance a").last().waitFor({ timeout: 8000 });
    assert.equal(await page.locator(".catalog-family .pub-prose a:visible").count(), 260);
    assert.equal(await page.locator(".pub-final img").isVisible(), true, "l'image du bas aussi");
  }
});
