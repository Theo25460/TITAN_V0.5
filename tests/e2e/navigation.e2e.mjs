// L1 — navigation et réglages : les mêmes cinq entrées partout, un seul chemin par écran, les titres au même pixel, la cloche, les
// Réglages et les anciennes adresses. Un compte de démonstration répond à la place du serveur ; aucun hôte externe n'est joint.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { connectedScript } from "../../tools/visual/fixture-connected.mjs";
import { profil } from "../../tools/visual/profils.mjs";
import { completer } from "./_completer.mjs";
const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise(resolve => { const probe = createServer(); probe.listen(0, () => { const p = probe.address().port; probe.close(() => resolve(p)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(BASE + "/")).ok; } catch {} if (!ready) await new Promise(r => setTimeout(r, 100)); }
  assert.ok(ready);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

const CINQ = ["Accueil", "Progrès", "Séance", "Aventure", "Communauté"];
// Changé exprès : la colonne porte les noms du téléphone (« Séances » et « Fil » n'existaient que là), leurs pages rangées dessous.
const COLONNE = ["Nouvelle séance", "Accueil", "Planning", "Progrès", "Statistiques", "Records", "Objectifs", "Aventure", "Communauté", "Défis", "Clubs", "Amis", "Personnaliser", "Réglages"];
const PAGES = ["/aujourdhui", "/journal", "/stats", "/records", "/carriere", "/objectifs", "/prevoir", "/training", "/adventure", "/social", "/profile", "/reglages", "/notifications", "/coaching", "/boutique"];
/** Des pages ouvertes depuis une autre, qui dessinent elles-mêmes leur retour. */
const FILLES = ["/social?vue=amis", "/adventure#carnet", "/adventure#rencontres", "/stats?mesure=pas", "/stats?mesure=discipline", "/stats?mesure=moments", "/stats?mesure=laboratoire", "/seance-live?vue=camp"];

/** Un contexte où le serveur est le compte de démonstration `nom` (null : visiteur). `rpc` : réponses ajoutées ou remplacées. */
async function ouvrir({ nom = "regulier", width = 390, height = 844, rpc = {}, js = true } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce", javaScriptEnabled: js, hasTouch: width < 700 });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  if (nom) {
    const data = profil(nom, { flags: "production" });
    data.rpc = { ...data.rpc, ...rpc };
    const script = connectedScript(data);
    await context.route(url => url.pathname === "/js/config.js", route => completer(route, script));
  }
  const page = await context.newPage();
  const erreurs = [];
  page.on("pageerror", e => erreurs.push(e.message));
  const aller = async chemin => {
    await page.goto(BASE + chemin, { waitUntil: "load" });
    await page.waitForFunction(() => window.state?.user && window.titanShell);
    if (nom) await page.waitForFunction(() => window.titanCloudHistoryLoadedAt, null, { timeout: 8000 });
  };
  return { page, context, aller, erreurs };
}
const calme = page => page.waitForFunction(() => !document.querySelector('main [aria-busy="true"]'), null, { timeout: 8000 }).catch(() => {});
const adresse = page => page.evaluate(() => location.pathname + location.search + location.hash);

test("les cinq mêmes entrées, dans le même ordre, sur le téléphone et la tablette ; la colonne de l'ordinateur les ouvre en groupes", async () => {
  for (const [width, visibles] of [[390, ".asc-tabbar a"], [820, ".asc-rail-nav a"], [1440, ".asc-rail-link, .coq-nouvelle"]]) {
    const { page, context, aller } = await ouvrir({ width, height: 900 });
    try {
      for (const chemin of ["/aujourdhui", "/journal", "/adventure", "/social", "/profile", "/reglages"]) {
        await aller(chemin);
        const noms = await page.locator(visibles).filter({ visible: true }).allInnerTexts();
        const attendu = width === 1440 ? COLONNE : CINQ;
        assert.deepEqual(noms.map(n => n.trim()).filter(n => n !== "Espace coach"), attendu, `${chemin} à ${width}`);
        // F39 : la colonne descend jusqu'au portrait, sans vide et sans rien couper.
        if (width === 1440) assert.deepEqual(await page.evaluate(() => { const r = document.querySelector(".asc-rail"), l = [...r.querySelectorAll(".asc-rail-link, .asc-rail-foot")].map(e => e.getBoundingClientRect()).filter(b => b.height); return [r.scrollHeight <= r.clientHeight, innerHeight - l.at(-1).bottom < 24, Math.max(...l.slice(1).map((e, i) => e.top - l[i].bottom)) < 72]; }), [true, true, true], `${chemin} : la colonne remplie, sans trou`);
        assert.equal(await page.locator('[aria-haspopup="menu"], [data-shell-more], .asc-tabbar button, .asc-rail button, .asc-topbar button').filter({ visible: true }).count(), 0, `${chemin} : aucun menu « Plus »`);
      }
    } finally { await context.close(); }
  }
});

test("la colonne : le bouton, quatre groupes, Espace coach pour un coach, Réglages et le portrait ; l'entrée active se voit sans survol", async () => {
  for (const nom of ["regulier", "coach"]) {
    const { page, context, aller } = await ouvrir({ nom, width: 1440, height: 900 });
    try {
      await aller("/coaching?vue=coach");
      await calme(page);
      const liens = await page.locator(".asc-rail a").filter({ visible: true }).evaluateAll(l => l.map(a => a.getAttribute("href")));
      const coach = await page.locator('.asc-rail a[href="/coaching?vue=coach"]').filter({ visible: true }).count();
      if (nom === "coach") assert.equal(coach, 1);
      assert.deepEqual(liens, ["/aujourdhui", "/training", "/aujourdhui", "/prevoir", "/journal", "/stats", "/records", "/objectifs", "/adventure", "/social", "/social?vue=defis", "/social?vue=clubs", "/social?vue=amis", "/boutique", ...(coach ? ["/coaching?vue=coach"] : []), "/reglages", "/profile"]);
      if (coach) {
        assert.equal(await page.locator('.asc-rail a[aria-current="page"]').innerText(), "Espace coach");
        assert.equal(await page.locator("main h1").innerText(), "Espace coach", "le lien et le titre disent le même mot");
      }
      await aller("/social");
      const [actif, repos] = await page.evaluate(() => ['a[href="/social"]', 'a[href="/journal"]'].map(s => getComputedStyle(document.querySelector(`.coq-groupes ${s}`)).backgroundColor));
      assert.notEqual(actif, repos);
    } finally { await context.close(); }
  }
});

// F39 : « Espace coach » n'a plus qu'une entrée visible. Ses deux portes d'avant, Profil et Mon coach, en font une : le Profil au téléphone, la
// colonne sur ordinateur. La règle tenue reste la même : le lien, le titre et l'adresse disent la même chose, et le retour revient.
test("« Mon coach » d'un côté, « Espace coach » de l'autre : le lien, le titre et l'adresse disent la même chose, et le retour les relie", async () => {
  const { page, context, aller } = await ouvrir({ nom: "regulier" });
  try {
    await aller("/profile");
    await page.getByRole("link", { name: "Mon coach" }).click();
    await page.waitForURL(/\/coaching$/);
    // L8 : deux pages, plus deux onglets.
    await page.locator("[data-co-card]").waitFor();
    assert.equal(await page.locator("main h1").innerText(), "Mon coach");
    assert.equal(await adresse(page), "/coaching");
    const espace = () => page.getByRole("link", { name: "Espace coach", exact: true }).filter({ visible: true });
    const large = page.viewportSize().width >= 1100;
    assert.equal(await espace().count(), large ? 1 : 0, "Mon coach ne la répète pas");
    await page.goBack();
    await page.waitForURL("**/profile");
    await page.locator('[data-rangee="coach"]').waitFor();
    assert.equal(await espace().count(), 1, "une seule entrée visible");
    await espace().click();
    await page.waitForURL("**/coaching?vue=coach");
    await page.waitForFunction(() => document.querySelector("main h1")?.textContent === "Espace coach");
    await page.goBack();
    await page.waitForURL("**/profile");
  } finally { await context.close(); }
});

test("la barre du haut : une cloche et un portrait, 44 px chacun, sans niveau ni écusson", async () => {
  const { page, context, aller } = await ouvrir();
  try {
    for (const chemin of ["/aujourdhui", "/journal", "/social"]) {
      await aller(chemin);
      const cibles = await page.locator(".asc-topbar a, .asc-topbar button").filter({ visible: true }).evaluateAll(l => l.map(a => { const r = a.getBoundingClientRect(); return [a.getAttribute("href"), Math.round(r.width), Math.round(r.height)]; }));
      assert.deepEqual(cibles.map(c => c[0]), ["/profile", "/notifications"], "le portrait à gauche, la cloche à droite (F39)");
      for (const [href, l, h] of cibles) assert.ok(l >= 44 && h >= 44, `${href} ${l}×${h}`);
      assert.equal(await page.locator('.asc-topbar :text("NIV"), .asc-topbar img[src*="/insignes/"], .asc-rail img[src*="/insignes/"]').count(), 0);
    }
  } finally { await context.close(); }
});

test("l'onglet, la barre et le titre disent « Progrès » ; la vue est nommée par le segment", async () => {
  const { page, context, aller } = await ouvrir();
  try {
    await aller("/aujourdhui");
    await page.locator(".asc-tabbar").getByRole("link", { name: "Progrès" }).click();
    await page.waitForURL(/\/journal/);
    for (const [vue, chemin] of [["Séances", "/journal"], ["Statistiques", "/stats"], ["Records", "/records"]]) {
      await page.locator(".asc-page-head nav").getByRole("link", { name: vue, exact: true }).click();
      await page.waitForURL(url => url.pathname === chemin);
      assert.equal(await page.locator("main h1").innerText(), "Progrès");
      assert.equal(await page.locator('main nav a[aria-current="page"]').first().innerText(), vue);
      assert.equal(await page.locator(".asc-tabbar a[aria-current]").innerText(), "Progrès");
    }
  } finally { await context.close(); }
});

test("NAV-20 : les titres de toutes les pages commencent au même pixel, à chaque largeur et à la même hauteur ; aucune ligne de texte au-delà de 75 caractères", async () => {
  for (const width of [390, 820, 1440]) {
    const { page, context, aller, erreurs } = await ouvrir({ width, height: 900 });
    try {
      const gauche = new Map(), longues = [], hauts = new Map();
      for (const chemin of [...PAGES, ...FILLES]) {
        await aller(chemin);
        await calme(page);
        assert.equal(await page.getByRole("heading", { level: 1 }).count(), 1, `${chemin} à ${width} : un titre principal, un seul`);
        const m = await page.evaluate(() => {
          const h1 = [...document.querySelectorAll("main h1")].find(h => h.offsetParent), t = document.createRange(); // le Camp cache le titre de la page qui le porte
          t.selectNodeContents(h1);
          const dit = h1.querySelector(":scope > .hors-ecran:first-child"); // « Planning, » dit à l'oreille, devant le mois que l'on voit
          if (dit) t.setStartAfter(dit);
          // Une ligne : les mots d'un même paragraphe posés à la même hauteur.
          const longues = [];
          for (const el of document.querySelectorAll("main p, main li, main .t-secondaire")) {
            if (!el.offsetParent || el.children.length > 3) continue;
            const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), lignes = new Map();
            // Les mots dits seulement au lecteur d'écran n'allongent aucune ligne.
            for (let n = w.nextNode(); n; n = w.nextNode()) if (!n.parentElement.closest(".hors-ecran")) for (const mot of n.data.matchAll(/\S+/g)) {
              const plage = document.createRange(); plage.setStart(n, mot.index); plage.setEnd(n, mot.index + mot[0].length);
              const b = plage.getClientRects()[0]; if (!b || !b.width) continue;
              const y = Math.round(b.bottom / 6); lignes.set(y, (lignes.get(y) || 0) + mot[0].length + 1);
            }
            for (const [, c] of lignes) if (c > 76) longues.push(`${c} « ${el.textContent.trim().slice(0, 40)} »`);
          }
          const r = t.getClientRects()[0];
          return { vu: h1.getBoundingClientRect().width > 1, x: Math.round(r.left), milieu: Math.round(r.top + r.height / 2), retour: Boolean(h1.closest("header")?.querySelector(".coq-retour, [data-retour], [data-geste=revenir]")?.offsetParent), longues, deborde: document.documentElement.scrollWidth - document.documentElement.clientWidth };
        });
        assert.ok(m.deborde <= 0, `${chemin} à ${width} déborde de ${m.deborde} px`);
        // Règle changée par F39 : le Profil porte le nom de la personne sur la carte de ses sorties. « Profil » reste dit au lecteur d'écran.
        if (chemin === "/profile") { assert.ok(await page.locator(".pf-moi h2").isVisible(), `${chemin} à ${width} : le nom se voit`); continue; }
        assert.ok(m.vu, `${chemin} à ${width} : le titre se voit`);
        hauts.set(chemin, m.milieu);
        const cle = width < 1100 && m.retour ? "avec retour" : "sans retour"; // sous 1 100 px, la flèche de retour précède le titre d'une page fille
        if (!gauche.has(cle)) gauche.set(cle, [m.x, chemin]);
        assert.equal(m.x, gauche.get(cle)[0], `${chemin} à ${width} : le titre commence à ${m.x}, ${gauche.get(cle)[1]} à ${gauche.get(cle)[0]}`);
        longues.push(...m.longues.map(l => `${chemin} ${width} : ${l}`));
      }
      const milieu = [...hauts.values()].sort((a, b) => a - b)[hauts.size >> 1];
      assert.deepEqual([...hauts].filter(([, y]) => Math.abs(y - milieu) > 1).map(([c, y]) => `${c} à ${width} : ${y}, les autres à ${milieu}`), []);
      assert.deepEqual(longues, []);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("mouvement réduit : un changement se voit tout de suite, sans garder l'ancienne place une image de trop", async () => {
  // Une transition « presque nulle » sur toutes les propriétés gardait l'ancienne valeur jusqu'à l'image suivante : la flèche de retour arrivait, le titre bougeait après.
  const { page, context, aller, erreurs } = await ouvrir({ width: 390, height: 900 });
  try {
    const titre = () => page.evaluate(async () => {
      const contenu = document.getElementById("contenu"), h1 = contenu.querySelector("h1"), x = () => { const r = document.createRange(); r.selectNodeContents(h1); return Math.round(r.getClientRects()[0].left); };
      const fille = { vue: "mesure", titre: "Discipline", retour: "/stats" }, vu = [];
      for (const vue of [null, fille]) { window.TitanProgres.entete(contenu, vue); await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f))); vu.push(x()); }
      window.TitanProgres.entete(contenu, null); vu.push(x());
      return vu;
    });
    await aller("/stats"); await calme(page);
    const [simple, avecRetour, aussitot] = await titre();
    assert.deepEqual([simple, avecRetour], [66, 56], "la flèche remplace le portrait, le titre se cale sur elle");
    assert.equal(aussitot, simple, "réglage de l'appareil");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.evaluate(() => { document.documentElement.dataset.motion = "reduced"; });
    assert.equal((await titre())[2], simple, "réglage de TITAN");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("la cloche et le portrait ne recouvrent jamais un titre, un lien ou un bouton de la page", async () => {
  for (const width of [320, 390, 820, 1100, 1440]) {
    const { page, context, aller } = await ouvrir({ nom: "coach", width, height: 900 });
    try {
      for (const chemin of [...PAGES, "/training?sport=running", "/training?sport=strength-training", "/sortie", "/defi", "/seance-live?sport=running"]) {
        await aller(chemin);
        await calme(page);
        const couverts = await page.evaluate(() => {
          const outils = [...document.querySelectorAll(".asc-topbar a")].map(a => a.getBoundingClientRect()).filter(r => r.width);
          const range = document.createRange();
          // Un titre se mesure à son texte : sa boîte réserve justement la place des outils.
          const boite = n => { if (!/^H[12]$/.test(n.tagName)) return [n.getBoundingClientRect()]; range.selectNodeContents(n); return [...range.getClientRects()]; };
          return [...document.querySelectorAll("main :is(h1, h2, a, button, input, select, textarea, summary, [tabindex='0'])")]
            .filter(n => n.checkVisibility({ checkVisibilityCSS: true }) && !n.closest("dialog"))
            .filter(n => boite(n).some(r => r.width && outils.some(o => r.left < o.right - 1 && r.right > o.left + 1 && r.top < o.bottom - 1 && r.bottom > o.top + 1)))
            .map(n => `${n.tagName} ${(n.getAttribute("aria-label") || n.textContent).trim().slice(0, 40)}`);
        });
        assert.deepEqual(couverts, [], `${chemin} à ${width}`);
      }
    } finally { await context.close(); }
  }
});

test("le rail est là de 700 à 1 099 px, la barre du bas seulement en dessous ; deux colonnes à partir de 1 000 px", async () => {
  const { page, context, aller } = await ouvrir({ width: 699, height: 900 });
  try {
    await aller("/aujourdhui");
    await calme(page);
    for (const [width, rail, barre] of [[699, false, true], [700, true, false], [999, true, false], [1099, true, false], [1100, true, false]]) {
      await page.setViewportSize({ width, height: 900 });
      assert.deepEqual([await page.locator(".asc-rail").isVisible(), await page.locator(".asc-tabbar").isVisible()], [rail, barre], `${width} px`);
      assert.equal(await page.locator(".asc-rail").getByRole("link", { name: "Planning", exact: true }).isVisible(), width >= 1100, `Planning à ${width} px`);
      const colonnes = await page.evaluate(() => { return getComputedStyle(document.querySelector("#qg")).gridTemplateColumns.split(" ").length; });
      assert.equal(colonnes, width >= 1000 ? 2 : 1, `colonnes à ${width} px`);
    }
  } finally { await context.close(); }
});

test("une demande d'ami se traite en deux touchers depuis l'Accueil et depuis la Communauté", async () => {
  for (const depart of ["/aujourdhui", "/social"]) {
    const { page, context, aller } = await ouvrir({ rpc: { titan_social_respond: { ok: true } } });
    try {
      await aller("/social"); // la Communauté dit à la cloche ce qui attend
      await page.locator(".coq-cloche .pt").waitFor();
      if (depart !== "/social") await aller(depart);
      await page.getByRole("link", { name: /^Notifications, \d+ en attente$/ }).tap(); // 1
      await page.waitForURL(/\/notifications/);
      const avant = await page.locator('[data-notification^="ami-"]').first().getAttribute("data-notification");
      await page.locator('[data-geste="ami"]').first().tap(); // 2
      await page.locator(`[data-notification="${avant}"]`).waitFor({ state: "detached" });
      const appel = await page.evaluate(() => window.__connected.rpcCalls.filter(c => c[0] === "titan_social_respond"));
      assert.deepEqual(appel.map(c => c[1]), [{ p_user: avant.slice(4), p_accept: true }]);
      await page.locator("[role=status]", { hasText: "fait partie de tes amis" }).waitFor();
    } finally { await context.close(); }
  }
});

test("une réponse refusée garde la ligne et le dit ; une demande déjà traitée ailleurs disparaît", async () => {
  for (const [message, reste] of [["boom", true], ["REQUEST_NOT_FOUND", false]]) {
    const { page, context, aller } = await ouvrir({ rpc: { titan_social_respond: { __error: { message, code: "P0001" } } } });
    try {
      await aller("/notifications");
      const bouton = page.locator('[data-geste="ami"]').first(), cible = await bouton.getAttribute("data-cible");
      await bouton.tap();
      await page.getByText(reste ? "Ta réponse n’est pas partie. Réessaie." : "Cette demande n’existe plus.").waitFor();
      assert.equal(await page.locator(`[data-cible="${cible}"]`).count(), reste ? 1 : 0);
    } finally { await context.close(); }
  }
});

test("Réglages : un toucher depuis le Profil, un titre, aucun volet ; quatre groupes, chaque réglage en trois touchers", async () => {
  const { page, context, aller } = await ouvrir();
  try {
    await aller("/profile");
    await page.locator('.asc-topbar a[href="/reglages"]').tap();
    await page.waitForURL(/\/reglages$/);
    assert.equal(await page.locator("main h1").innerText(), "Réglages");
    assert.equal(await page.locator("main details").count(), 0);
    assert.deepEqual(await page.locator("main h2").filter({ visible: true }).allInnerTexts(), ["Sport", "Application", "Mes données", "Compte"]);
    // Depuis n'importe où : portrait (1), roue (2), la ligne (3) ouvre le réglage ou l'applique.
    const lignes = page.locator("[data-reglage]");
    assert.ok(await lignes.count() >= 12);
    await page.locator('[data-reglage="cadence"]').tap();
    await page.locator("dialog[open]").waitFor();
    assert.match(await page.locator("dialog[open] h2").first().innerText(), /jours/i);
    await page.goBack();
    await page.locator("dialog[open]").waitFor({ state: "detached" });
    const texte = await page.locator("main").innerText();
    assert.doesNotMatch(texte, /téléphone|Android|iPhone|application mobile/i, "aucune mention d'un autre appareil");
  } finally { await context.close(); }
});

// Règle changée par F39 (accord du 28/12/2026) : plus de rubriques à ouvrir l'une après l'autre, les quatre groupes se voient ensemble.
test("sur ordinateur, les Réglages tiennent en deux colonnes dans 1440 × 900", async () => {
  const { page, context, aller } = await ouvrir({ width: 1440, height: 900 });
  try {
    await aller("/reglages");
    await page.locator("[data-groupe] h2").first().waitFor();
    assert.deepEqual(await page.locator("[data-groupe] h2").filter({ visible: true }).allInnerTexts(), ["Sport", "Application", "Mes données", "Compte"], "les quatre groupes, d'un coup d'œil");
    assert.equal(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), true, "rien à faire défiler");
    assert.equal(await page.evaluate(() => new Set([...document.querySelectorAll("[data-groupe]")].map((e) => Math.round(e.getBoundingClientRect().left))).size), 2, "deux colonnes");
  } finally { await context.close(); }
});

// Les redirections du serveur (.html) sont contrôlées par le bouclier SEO, sur netlify.toml.
test("chaque ancienne adresse arrive au bon endroit", async () => {
  const { page, context, aller } = await ouvrir();
  try {
    for (const [ancienne, nouvelle, feuille] of [["/profile#preferences", "/reglages"], ["/profile#reglages", "/reglages", "Confidentialité"], ["/profile#sources", "/reglages", "Sources"], ["/profile#cadence", "/reglages", "Jours visés par semaine"], ["/profile#compte", "/reglages#compte"], ["/profile#aide", "/service"], ["/profile#personnage", "/boutique"], ["/profile#collection", "/adventure#carnet"], ["/boutique#plus", "/profile#titan-plus"]]) {
      await page.goto("about:blank");
      await page.goto(BASE + ancienne);
      await page.waitForURL(url => url.pathname + url.hash === nouvelle, { timeout: 5000 }).catch(async () => assert.fail(`${ancienne} → ${await adresse(page)}, attendu ${nouvelle}`));
      if (feuille) await page.getByRole("dialog", { name: feuille }).waitFor(); // le réglage demandé est déjà ouvert
    }
    await aller("/profile#public");
    assert.equal(await adresse(page), "/profile#public", "ce qui est resté dans le Profil y reste");
  } finally { await context.close(); }
});

test("le retour ramène là d'où l'on vient", async () => {
  const { page, context, aller } = await ouvrir();
  try {
    for (const [depart, lien, arrivee] of [["/journal", 'a.coq-cloche', "/notifications"], ["/adventure", "a.coq-portrait", "/profile"]]) {
      await aller(depart);
      await page.locator(`.asc-topbar ${lien}`).tap();
      await page.waitForURL(url => url.pathname === arrivee);
      await page.waitForFunction(() => window.titanShell);
      const fleche = page.locator(".coq-retour");
      if (await fleche.isVisible()) await fleche.tap(); else await page.goBack();
      await page.waitForURL(url => url.pathname === depart, { timeout: 5000 });
    }
  } finally { await context.close(); }
});

test("sur ordinateur, une page ouverte depuis une autre montre son retour ; une page de la colonne n'en a pas", async () => {
  const { page, context, aller } = await ouvrir({ width: 1440, height: 900 });
  try {
    for (const [chemin, parent] of [["/prevoir?programme=nouveau", "/prevoir"], ["/prevoir?programmes", "/prevoir"], ["/prevoir?comparer=nouveau", "/prevoir"], ["/objectifs", "/prevoir"], ["/boutique", "/profile"], ["/profile#public", "/profile"]]) {
      await aller(chemin); await calme(page);
      const fleche = page.locator(".asc-page-head [data-retour]");
      assert.equal(await fleche.isVisible(), true, chemin);
      assert.equal(await fleche.getAttribute("href"), parent, chemin);
    }
    for (const chemin of ["/prevoir", "/profile", "/reglages"]) { await aller(chemin); await calme(page); assert.equal(await page.locator(".asc-page-head [data-retour]").isVisible(), false, chemin); }
  } finally { await context.close(); }
});

test("les seize parcours se font avec les seuls éléments visibles", async () => {
  // Chaque écran de destination s'atteint depuis l'Accueil par des liens visibles, sans déplier, sans menu, en trois touchers au plus.
  // TITAN+ est une vue du Profil (L7) : son adresse est /profile#titan-plus ; la page publique /titan-plus en garde le détail.
  const DESTINATIONS = { "/training": 1, "/journal": 1, "/adventure": 1, "/social": 1, "/profile": 1, "/notifications": 1, "/stats": 2, "/records": 2, "/objectifs": 2, "/prevoir": 1, "/reglages": 2, "/profile#titan-plus": 2, "/titan-plus": 3, "/coaching": 2, "/boutique": 2, "/service": 3 };
  const { page, context, aller } = await ouvrir();
  try {
    const distance = new Map([["/aujourdhui", 0]]);
    for (const chemin of ["/aujourdhui", "/journal", "/training", "/adventure", "/social", "/profile", "/stats", "/records", "/reglages", "/profile#titan-plus"]) {
      if (!distance.has(chemin)) continue;
      await aller(chemin);
      await calme(page);
      const vus = await page.evaluate(() => [...document.querySelectorAll("a[href]")].filter(a => a.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true }) && a.getBoundingClientRect().width > 1).map(a => new URL(a.href, location.href)).filter(u => u.origin === location.origin).map(u => u.pathname === "/profile" && u.hash ? u.pathname + u.hash : u.pathname));
      for (const v of vus) distance.set(v, Math.min(distance.get(v) ?? 99, distance.get(chemin) + 1));
    }
    const manques = Object.entries(DESTINATIONS).filter(([d, max]) => (distance.get(d) ?? 99) > max).map(([d, max]) => `${d} : ${distance.get(d) ?? "jamais"} au lieu de ${max}`);
    assert.deepEqual(manques, []);
  } finally { await context.close(); }
});
