// N8 dans la cloche et l'Accueil : une seule lecture dit ce que la Cordée attend de cette personne. Un serveur qui ne la connaît pas, un
// drapeau fermé ou en retard ne changent rien au reste. Un serveur simulé répond ; aucun hôte externe n'est joint.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ouvrir, demarrer, axe } from "./_aventure.mjs";
demarrer();

const LINA = { id: "22222222-2222-4222-8222-222222222222", name: "Lina" };
const ATTEND = { invites: [{ crew: "c1", name: "Cordée du lac", from: LINA }], outings: [{ id: "55555555-5555-4555-8555-555555555555", who: LINA, sport: "cycling", area: "Tour du lac", startsAt: "2026-12-30T08:00:00Z" }],
  proposals: [{ id: "p1", who: LINA, sport: "running", day: "2026-12-29", minutes: 45 }], defis: [{ id: "d1", who: LINA, format: "jours" }] };
const appels = (page, nom) => page.evaluate((n) => window.__connected.rpcCalls.filter(([x]) => x === n).length, nom);
const lue = (page) => page.waitForFunction(() => document.querySelector("#notifications")?.getAttribute("aria-busy") === "false");
const allumer = (page) => page.evaluate(() => { const vrai = window.titanFlags.enabled; window.titanFlags.enabled = (n, d) => n === "screens.cordee_commune" || vrai.call(window.titanFlags, n, d); window.dispatchEvent(new CustomEvent("titan:flags-updated")); });
async function aller(chemin, { drapeau = true, attend = ATTEND, ...reste } = {}) {
  const f = await ouvrir("regulier", null, { ...reste, changer: (d) => {
    if (drapeau) d.flags["screens.cordee_commune"] = d.rpc.titan_feature_flags_v1.flags["screens.cordee_commune"] = true;
    if (attend) d.rpc.titan_waiting_v1 = attend;
    d.rpc.titan_social_overview = { ...d.rpc.titan_social_overview, me: { ...d.rpc.titan_social_overview?.me, id: d.owner }, requests_in: [], challenges: [] };
  } });
  f.page.setDefaultTimeout(10000);
  await f.aller(chemin);
  return f;
}

test("la cloche dit les quatre choses que la Cordée attend, chacune avec son lien, et l'Accueil compte les mêmes", async () => {
  const f = await aller("/notifications"), { page } = f;
  try {
    await lue(page);
    const lignes = await page.locator("#notifications").innerText();
    for (const mot of ["Lina t’invite dans sa Cordée", "Lina te propose une sortie", "Lina te propose une séance", "Lina te propose un défi"]) assert.ok(lignes.includes(mot), mot);
    const liens = await page.locator("#notifications a[href^='/social']").evaluateAll((a) => a.map((x) => x.getAttribute("href")));
    for (const lien of ["/social?vue=clubs", `/social?vue=sortie&id=${ATTEND.outings[0].id}`, "/social", "/social?vue=defis"]) assert.ok(liens.includes(lien), lien);
    assert.doesNotMatch(lignes, /\b(vite|dépêche|manques?|retard)\b/i, "rien ne presse");
    await axe(page, "cloche de la Cordée");
    assert.equal(await page.evaluate(() => document.scrollingElement.scrollWidth <= document.scrollingElement.clientWidth), true);
    await f.aller("/aujourdhui");
    await page.waitForFunction(() => window.TitanCercle && window.__connected.rpcCalls.some(([n]) => n === "titan_waiting_v1"));
    assert.ok((await page.evaluate(() => window.TitanCercle.lire())).attend >= 4);
    assert.match(await page.locator(".coq-cloche").first().getAttribute("aria-label"), /[4-9]/);
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("un serveur sans la Cordée n'est pas une panne, et un drapeau fermé ne demande rien", async () => {
  for (const [cas, nombre] of [[{ attend: null }, 1], [{ drapeau: false }, 0]]) {
    const f = await aller("/notifications", cas), { page } = f;
    try {
      await lue(page);
      const lignes = await page.locator("#notifications").innerText();
      assert.doesNotMatch(lignes, /Cordée|chargé/);
      assert.equal(await appels(page, "titan_waiting_v1"), nombre);
      assert.deepEqual(f.erreurs, []);
    } finally { await f.context.close(); }
  }
});

test("le drapeau arrive après la page : la cloche relit et montre l'invitation", async () => {
  const f = await aller("/notifications", { drapeau: false }), { page } = f;
  try {
    await lue(page);
    await allumer(page);
    await page.getByText("Lina t’invite dans sa Cordée").waitFor();
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});
