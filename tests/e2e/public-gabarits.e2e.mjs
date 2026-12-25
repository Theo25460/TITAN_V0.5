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
          if (!e.checkVisibility() || e.closest(".pub-table, .pub-table-wrap, [role=region]")) continue;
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
  const publiques = (dossier) => readdirSync(ROOT + "dist/" + dossier).filter((f) => f.endsWith(".html") && readFileSync(ROOT + "dist/" + dossier + f, "utf8").includes("css/titan/public.css")).map((f) => "/" + dossier + f.replace(/(index)?\.html$/, ""));
  const pages = [...publiques("de/"), ...publiques("en/"), ...publiques("")], trop = [];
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

test("PUB-02 : « Noter ma première séance » est citron et mène au premier écran, Google Play vient en second", async (t) => {
  const { page, context } = await ouvrir("/");
  t.after(() => context.close());
  const boutons = page.locator("#produit .pub-cta a:visible");
  assert.deepEqual(await boutons.allInnerTexts(), ["Noter ma première séance", "Google Play"]);
  assert.equal(await boutons.first().evaluate((b) => getComputedStyle(b).backgroundColor), "rgb(215, 242, 90)");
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
