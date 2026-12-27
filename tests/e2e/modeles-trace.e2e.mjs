// Une page qui n'atteint pas « load » a déjà fait échouer des essais sans rien expliquer (modeles, world-goal). L'essai reste rouge : son message dit ce que la page
// attendait. La trace vient de _no-consent-banner.mjs : tout page.goto la laisse, avec ou sans l'aide de _modeles.mjs.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { demarrer, ouvrir } from "./_modeles.mjs";
let s;
before(async () => { s = await demarrer(); });
after(async () => { await s?.fermer(); });
const echec = async promesse => { try { await promesse; } catch (e) { return e; } assert.fail("la page aurait dû rester bloquée"); };

test("une réponse retenue : l'essai échoue une seule fois, au même délai, et nomme la requête en attente", async () => {
  const { page, context, aller } = await ouvrir(s); let demandes = 0, lacher; const retenue = new Promise(ok => { lacher = ok; });
  try {
    await aller("/training");
    page.setDefaultNavigationTimeout(2500);
    await context.route(url => url.pathname === "/js/renaissance-catalog.js", async route => { demandes++; await retenue; await route.abort().catch(() => {}); });
    const depart = Date.now(), e = await echec(aller("/training?vue=modeles")), duree = Date.now() - depart;
    assert.equal(e.name, "TimeoutError"); assert.equal(demandes, 1, "aucune nouvelle tentative");
    assert.ok(duree < 6000, `le délai de la page, plus deux secondes au plus pour la lire : ${duree} ms`);
    assert.match(e.message, /^page\.goto: Timeout 2500ms exceeded/);
    assert.match(e.message, /Requêtes en attente : \d+\n(?:.*\n)*  script \/js\/renaissance-catalog\.js\?v=\S+, \d+ ms\n/);
    assert.match(e.message, /\(-\d+ ms\) load\n(?:.*\n)*  \d\d:\d\d:\d\d\.\d{3} \(\d+ ms\) framenavigated \/training\?vue=modeles\n/, "la page d'avant, puis celle-ci, à l'heure");
    assert.match(e.message, /Page : readyState loading, adresse \/training\?vue=modeles, history\.length \d+, loadEventEnd 0$/);
    assert.ok(String(e.stack).includes(e.message), "le rapport de l'essai montre la trace");
  } finally { lacher(); await context.close(); }
});

test("une page qui ne répond plus : « page muette », sans attendre davantage", async () => {
  const { page, context, aller } = await ouvrir(s);
  try {
    page.setDefaultNavigationTimeout(1500);
    await page.addInitScript(() => { const fin = Date.now() + 7000; while (Date.now() < fin); });
    const e = await echec(aller("/training?vue=modeles"));
    assert.equal(e.name, "TimeoutError"); assert.match(e.message, /Page : page muette$/);
  } finally { await context.close(); }
});

test("tout page.goto bloqué laisse la même trace, sans aucune aide ; une autre erreur garde son message", async () => {
  const context = await s.browser.newContext({ serviceWorkers: "block" }), page = await context.newPage(); let demandes = 0, lacher; const retenue = new Promise(ok => { lacher = ok; });
  try {
    await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
    await context.route(url => url.pathname === "/bloquee", route => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Bloquée</title><img src=/jamais.png alt=''>" }));
    await context.route(url => url.pathname === "/jamais.png", async route => { demandes++; await retenue; await route.abort().catch(() => {}); });
    const depart = Date.now(), e = await echec(page.goto(`${s.base}/bloquee`, { timeout: 1500 })), duree = Date.now() - depart;
    assert.equal(e.name, "TimeoutError"); assert.equal(demandes, 1, "aucune nouvelle tentative"); assert.ok(duree >= 1500 && duree < 5000, `le délai demandé, ni plus court ni recommencé : ${duree} ms`);
    assert.match(e.message, /^page\.goto: Timeout 1500ms exceeded[\s\S]*\n\/bloquee n'a pas atteint « load »\. Départ [\s\S]*\nRequêtes en attente : 1\n  image \/jamais\.png, \d+ ms\n[\s\S]*Page : readyState interactive, adresse \/bloquee,/);
    assert.equal((await page.goto(`${s.base}/bloquee`, { waitUntil: "domcontentloaded" })).status(), 200, "une page qui s'ouvre rend sa réponse, comme avant");
    await context.route(url => url.pathname === "/refusee", route => route.abort("connectionrefused"));
    const refus = await echec(page.goto(`${s.base}/refusee`)); assert.match(refus.message, /ERR_CONNECTION_REFUSED/); assert.doesNotMatch(refus.message, /Requêtes en attente/);
  } finally { lacher(); await context.close(); }
});
