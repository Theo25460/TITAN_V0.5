// L5 : les états de l'Aventure et ce qu'ils ne doivent jamais dire. Repris de l'ancienne page (smoke, v131-web-ux, accessibilite-b2,
// activity-hub, b2-aventure-communaute-atelier-coaching) : un monde fermé, une réponse tardive, le clavier, les images et leur texte.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { demarrer, feuille, ouvrir, plat, posee, refermee, visiteur } from "./_aventure.mjs";
demarrer();
const AXE = createRequire(import.meta.url).resolve("axe-core");
const texte = async (l) => plat(await l.innerText());
const mission = (page) => page.locator("[data-mission]");
const large = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test("première visite à 1440 × 900 : le monde, la mission et son bouton se voient sans rien toucher ; la suite se lit dans la balise", async () => {
  const { page, context, erreurs } = await ouvrir(null, "/adventure", { width: 1440, height: 900 });
  try {
    await page.locator('[data-mission="depart"]').waitFor();
    const vus = await page.evaluate(() => Object.fromEntries(["main h1", "[data-mission] h2", "[data-mission] .t-secondaire", "[data-mission] .bt.s", '[data-ouvrir="mondes"]', '[data-vers="carnet"]'].map((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return [s, !!r && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight]; })));
    assert.deepEqual(Object.values(vus), Array(6).fill(true), JSON.stringify(vus));
    assert.match(await texte(mission(page)), /^Le premier signal Ta prochaine séance compte pour la première balise\./);
    // Les quatre mondes, chacun avec son état en mots.
    await page.locator('[data-ouvrir="mondes"]').click();
    assert.deepEqual(await feuille(page).locator(".cr-monde .t-etiquette").allInnerTexts(), ["0 sur 9", "À découvrir", "À découvrir", "À découvrir"]);
    await page.keyboard.press("Escape");
    await refermee(page);
    // Un monde terminé le dit. Sans compte, l'appareil fait foi : la page le relit 150 ms après l'ouverture ou une mise à jour du journal.
    // Le monde fini y est donc écrit, comme le fait la dernière balise ; changé en mémoire seulement, il serait effacé par cette relecture.
    await page.evaluate(() => {
      const cle = `titan_adventure_v1:${window.state.user.id}`, garde = JSON.parse(localStorage.getItem(cle));
      Object.assign(garde.campaigns.find((c) => c.id === "marees"), { chapter: 10, completed_at: new Date().toISOString() });
      localStorage.setItem(cle, JSON.stringify(garde));
      void window.TitanAdventure.refresh();
    });
    await page.locator('[data-ouvrir="mondes"]').click();
    assert.match(await texte(feuille(page).locator('[data-monde="marees"]')), /Terminé/);
    // Une relecture de plus, feuille ouverte puis rouverte : il reste terminé.
    await page.evaluate(() => new Promise((ok) => { addEventListener("titan:adventure-updated", ok, { once: true }); dispatchEvent(new Event("titan:history-updated")); }));
    assert.match(await texte(feuille(page).locator('[data-monde="marees"]')), /Terminé/);
    await page.keyboard.press("Escape");
    await refermee(page);
    await page.locator('[data-ouvrir="mondes"]').click();
    assert.match(await texte(feuille(page).locator('[data-monde="marees"]')), /Terminé/);
    assert.equal(await large(page), true);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("petit téléphone (320 × 640) : la mission et son bouton tiennent dans le premier écran", async () => {
  const { page, context, erreurs } = await ouvrir(null, "/adventure", { width: 320, height: 640 });
  try {
    await page.locator('[data-mission="depart"]').waitFor();
    const { bouton, barre } = await page.evaluate(() => ({ bouton: document.querySelector("[data-mission] .bt.s").getBoundingClientRect().toJSON(), barre: document.querySelector("nav.asc-tabbar, .asc-tabs, body > nav")?.getBoundingClientRect().toJSON() }));
    assert.ok(bouton.top > 0 && bouton.bottom <= (barre?.top || 640), JSON.stringify({ bouton, barre }));
    assert.equal(await large(page), true);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("un monde que le serveur n'ouvre pas : il est nommé, rien ne s'y démarre, un bouton relit", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/adventure?world=forge", { changer: (d) => {
    const s = d.rpc.titan_adventure_snapshot;
    Object.assign(s, { version: 2, plus: false });
    for (const c of s.campaigns) if (c.id === "forge") Object.assign(c, { tier: "plus", chapter: 0, target: 0 });
  } });
  try {
    await posee(page);
    await page.locator('[data-mission="ferme"]').waitFor();
    assert.match(await texte(mission(page)), /Les forges d’Obsidienne Ce monde est fermé pour le moment\./);
    assert.equal(await page.locator("[data-depart], [data-allumer]").count(), 0, "nothing can be started in a closed world");
    await page.locator('[data-ouvrir="mondes"]').click();
    assert.equal(await feuille(page).locator('div.cr-monde[data-etat="ferme"]').count(), 1, "in the list it is not a button");
    await page.keyboard.press("Escape");
    await refermee(page);
    await page.waitForTimeout(300);
    const lus = () => page.evaluate(() => window.srv.appels.filter((a) => a === "snapshot").length), avant = await lus();
    await mission(page).getByRole("button", { name: "Réessayer" }).click();
    await page.waitForFunction((n) => window.srv.appels.filter((a) => a === "snapshot").length > n, avant);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

/* Une balise confirmée pendant qu'une vieille lecture traîne : la lecture ne reprend pas la balise, son échec ne la dit pas ancienne. */
async function confirmation() {
  const f = await ouvrir("nouveau", "/adventure", { serveur: false, changer: (d) => {
    Object.assign(d.rpc.titan_adventure_snapshot, { rewards: [], selected_world: "aube", campaigns: [{ id: "aube", tier: "free", chapter: 1, route: "rhythm", started_at: "2026-10-09T12:00:00Z", target: 2, effort_target: 0, evidence: { days: 0, effort: 0, source_ids: [] }, completed_at: null }] });
  } }), { page } = f;
  await posee(page);
  await page.evaluate(async () => {
    const owner = window.state.user.id;
    window.lecture = (revision = 1, chapter = 1) => ({ ...window.TitanAdventure.snapshot, local: undefined, owner, revision, generated_at: new Date().toISOString(),
      rewards: chapter > 1 ? [{ world: "aube", chapter: 1, source_ids: ["synthetic-session"], earned_at: "2026-10-10T12:00:00Z" }] : [],
      campaigns: [{ id: "aube", tier: "free", chapter, route: "rhythm", started_at: "2026-10-09T12:00:00Z", target: chapter === 1 ? 1 : 2, effort_target: 0, evidence: { days: chapter === 1 ? 1 : 0, effort: 0, source_ids: chapter === 1 ? ["synthetic-session"] : [] }, completed_at: null }] });
    const native = window.fetch;
    let premiere = true;
    window.fetch = (input, init) => {
      const url = new URL(input, location.origin);
      if (!/^\/rest\/v1\/rpc\/titan_adventure_(snapshot|action)$/.test(url.pathname)) return native(input, init);
      const rendre = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
      if (premiere) { premiere = false; return Promise.resolve(rendre(window.lecture(window.TitanAdventure.snapshot.revision + 1))); }
      return new Promise((resolve) => {
        const demande = { nom: url.pathname.split("/").at(-1), params: JSON.parse(init.body), rendre: (data, status) => resolve(rendre(data, status)) };
        if (demande.nom === "titan_adventure_action") (window.actions ||= []).push(demande);
        else if (window.capturer) { window.capturer = false; window.vieille = demande; }
      });
    };
    void window.TitanAdventure.refresh({ force: true });
  });
  // La balise est réunie : elle se demande seule, une fois.
  await page.waitForFunction(() => window.actions?.length === 1);
  assert.deepEqual(await page.evaluate(() => [window.actions[0].params.p_action, window.actions[0].params.p_chapter]), ["claim", 1]);
  await page.evaluate(() => { window.base = window.TitanAdventure.snapshot.revision; window.capturer = true; window.lire = window.TitanAdventure.refresh({ force: true }); });
  await page.waitForFunction(() => window.vieille);
  await page.evaluate(() => window.actions[0].rendre(window.lecture(window.base + 1, 2)));
  await page.locator('[data-test="balise"] [data-continuer]').click();
  await page.locator('[data-etat="allumee"]').waitFor();
  return f;
}
const deuxImages = (page) => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));

test("balise confirmée : une vieille lecture qui arrive ensuite ne l'éteint pas", async () => {
  const { page, context, erreurs } = await confirmation();
  try {
    await page.evaluate(async () => { window.vieille.rendre(window.lecture(window.base)); await window.lire; });
    await deuxImages(page);
    assert.equal(await page.locator('[data-etat="allumee"]').count(), 1);
    assert.equal(await page.locator('[data-etat="ici"]').getAttribute("data-balise"), "2");
    assert.match(await texte(page.locator("[data-compte]")), /^1 balise sur 9$/);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem(`titan_adventure_v1:${window.state.user.id}`)).revision - window.base), 1);
    assert.equal(await page.evaluate(() => window.actions.length), 1, "never claimed twice");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
test("balise confirmée : une lecture qui échoue ensuite ne la dit pas ancienne", async () => {
  const { page, context, erreurs } = await confirmation();
  try {
    await page.evaluate(async () => { window.vieille.rendre({ message: "Synthetic read failure" }, 500); await window.lire; });
    await deuxImages(page);
    assert.equal(await page.locator("[data-ancienne]").count(), 0);
    assert.equal(await page.locator('[data-etat="allumee"]').count(), 1);
    assert.equal(await page.evaluate(() => window.TitanAdventure.status), "ready");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("au clavier : un monde neuf se choisit, sa question se répond, et le clavier arrive sur la mission ; WCAG 2.2 tient avant et après", async () => {
  for (const width of [360, 1280]) {
    const { page, context, erreurs } = await ouvrir("regulier", "/adventure", { width, height: 900, changer: (d) => { const c = d.rpc.titan_adventure_snapshot.campaigns.find((x) => x.id === "aurores"); Object.assign(c, { chapter: 0, target: 0, evidence: { days: 0, effort: 0, source_ids: [] } }); } });
    try {
      await posee(page);
      await page.addScriptTag({ path: AXE });
      const defauts = () => page.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }).then((r) => r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)));
      assert.deepEqual(await defauts(), []);
      await page.locator('[data-ouvrir="mondes"]').focus();
      await page.keyboard.press("Enter");
      await feuille(page).locator('[data-monde="aurores"]').focus();
      await page.keyboard.press("Enter");
      await page.locator('[data-mission="choix"]').waitFor();
      await refermee(page);
      await page.locator('[data-depart="rhythm"]').focus();
      await page.keyboard.press("Enter");
      await page.locator('[data-mission="encours"]').waitFor();
      await page.waitForFunction(() => document.activeElement?.closest("[data-mission]") && document.activeElement.matches("h2"));
      assert.equal(await mission(page).locator(".bt.s").count(), 1, "one primary action in the mission");
      assert.equal(await mission(page).locator(".bt.s").getAttribute("href"), "/training");
      const ordre = await page.evaluate(() => ["[data-mission] h2", "[data-mission] .t-secondaire", "[data-mission] .bt.s"].map((s) => document.querySelector(s).getBoundingClientRect().top));
      assert.ok(ordre[0] < ordre[1] && ordre[1] < ordre[2], "what to do, then the action");
      assert.deepEqual(await defauts(), []);
      assert.equal(await large(page), true);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("un texte posé sur une image a son voile ; le portrait du gardien est centré dans sa feuille", async () => {
  for (const width of [390, 1440]) {
    const { page, context, erreurs } = await visiteur({ chapter: 9, target: 3, effort_target: 150, evidence: { days: 1, effort: 40 } }, { width, height: 900 });
    try {
      // Le titre du monde est sur la carte, sous un voile qui part du haut.
      assert.match(await page.evaluate(() => getComputedStyle(document.querySelector(".cr-main"), "::before").backgroundImage), /^linear-gradient/);
      await page.locator('[data-ouvrir="mondes"]').click();
      const voiles = await feuille(page).locator(".cr-monde").evaluateAll((l) => l.map((e) => getComputedStyle(e, "::after").backgroundImage));
      assert.equal(voiles.length, 4);
      // La nuit de la charte a changé de teinte (F39, 28/12/2026) : le voile est celui de css/titan/jetons.css, toujours sombre au pied.
      for (const v of voiles) assert.match(v, /^linear-gradient\(rgba\(0, 0, 0, 0\) 20%, rgba\(4, 16, 20, 0\.7\)\)$/);
      await page.keyboard.press("Escape");
      await refermee(page);
      await page.locator('[data-balise="9"]').click();
      const img = feuille(page).locator("img").first();
      await img.evaluate((i) => i.decode());
      const ecart = await img.evaluate((el) => { const a = el.getBoundingClientRect(), b = el.closest(".cr-feuille").getBoundingClientRect(); return Math.abs(a.x + a.width / 2 - b.x - b.width / 2); });
      assert.ok(ecart < 1, `portrait décalé de ${ecart} px`);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});
