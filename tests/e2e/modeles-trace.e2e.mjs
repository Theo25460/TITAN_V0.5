// Une page des modèles qui n'atteint pas « load » a déjà fait échouer deux essais sans rien expliquer. L'essai reste rouge : son message dit maintenant ce que la page attendait.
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
