// L7 : Personnaliser d'un compte connecté : acheter, porter, garder ce que TITAN+ prête, et ne jamais mélanger deux comptes. Ces essais
// viennent de smoke.e2e.mjs (« atelier », « shell: a borrowed cached style », « tab focus: atelier »), réécrits pour le nouvel écran
// (js/app/atelier.js). Les filtres « Acquis » et « À débloquer » ont disparu : chaque objet dit lui-même son état (data-etat).
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { HORS_LIGNE } from "../../tools/lib/hors-ligne.mjs";

const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise((ok) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + "/")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ args: HORS_LIGNE });
});
after(async () => { await browser?.close(); server?.kill(); });

const A = "00000000-0000-4000-8000-000000000123", B = "00000000-0000-4000-8000-000000000124";
async function newPage(width) {
  const context = await browser.newContext({ viewport: { width, height: width > 900 ? 900 : 844 }, serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  const page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return { page, context, errors };
}

/** Un compte connecté devant un catalogue simulé : plus = abonné, legacy = un ancien serveur sans « permanent ». */
async function atelierPage(width, plus = false, legacy = false, gains = null) {
  const fixture = await newPage(width);
  await fixture.page.route("**/js/app/atelier.js?*", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  await fixture.page.goto(BASE + "/boutique", { waitUntil: "load" });
  await fixture.page.waitForFunction(() => window.TitanAdventure?.status === "ready" && window.TitanAdventure.snapshot?.owner === window.state.user.id);
  await fixture.page.evaluate(({ plus, legacy, gains }) => {
    // Le village ouvert : `gains` est ce que le serveur dit donner. false, le serveur ne sait pas encore répondre.
    if (gains !== null) {
      const lus = window.titanFlags.enabled;
      window.titanFlags.enabled = (cle, defaut) => cle === "screens.village" || lus(cle, defaut);
      window.atelierGains = gains;
    }
    window.state.user.id = "00000000-0000-4000-8000-000000000123";
    const items = [
      { id: "cos_frame_standard", cosmetic: "frame-standard", slot: "frame", name: "Standard", unlock: "default", price: 0, owned: true, permanent: true },
      { id: "cos_frame_aegis", cosmetic: "frame-aegis", slot: "frame", name: "Cadre Aegis", unlock: legacy ? "plus" : "credits", price: legacy ? 0 : 1400, owned: plus, permanent: false, plus_access: !legacy },
      { id: "cos_frame_frost", cosmetic: "frame-frost", slot: "frame", name: "Cadre Givre", unlock: legacy ? "plus" : "credits", price: legacy ? 0 : 1400, owned: plus, permanent: false, plus_access: !legacy },
      { id: "cos_map_default", cosmetic: "map-default", slot: "map", name: "Vallée", unlock: "default", price: 0, owned: true, permanent: true },
      { id: "cos_map_aurora", cosmetic: "map-aurora", slot: "map", name: "Aurores", unlock: legacy ? "plus" : "credits", price: legacy ? 0 : 1000, owned: plus, permanent: false, plus_access: !legacy },
      { id: "cos_card_default", cosmetic: "card-default", slot: "card", name: "Classique", unlock: "default", price: 0, owned: true, permanent: true },
      { id: "cos_card_obsidian", cosmetic: "card-obsidian", slot: "card", name: "Obsidienne", unlock: legacy ? "plus" : "credits", price: legacy ? 0 : 800, owned: plus, permanent: false, plus_access: !legacy },
    ];
    if (legacy) {
      items.push({ id: "cos_frame_neon", cosmetic: "frame-neon", slot: "frame", name: "Néon", unlock: "credits", price: 450, owned: true });
      for (const i of items) { delete i.permanent; delete i.plus_access; }
    }
    window.atelierFixture = { credits: 2000, level: 1, week_credits: 0, week_credit_cap: 960, plus: { active: plus }, appearance: {}, items };
    window.atelierCalls = [];
    window.atelierSessionOwner = window.state.user.id;
    const bearer = () => `Bearer atelier-${window.atelierSessionOwner}`;
    const call = async (name, params, authorization) => {
      window.atelierCalls.push({ name, params, authorization });
      const d = window.atelierFixture;
      if (name === "titan_atelier") return { data: structuredClone(d) };
      if (name === "titan_ad_reward_status_v1") return window.atelierGains ? { data: structuredClone(window.atelierGains) } : { error: { code: "PGRST202", message: "Could not find the function" } };
      if (name === "titan_day_coins_claim_v1") {
        if (window.atelierRefus) return { error: { message: window.atelierRefus } };
        const coins = window.atelierGains.ready ? window.atelierGains.bonusCredits : 0;
        d.credits += coins;
        window.atelierGains.ready = false;
        return { data: { coins, balance: d.credits, day: "2027-01-05" } };
      }
      const item = d.items.find((i) => i.id === (params.p_item_id || params.p_item));
      if (name === "titan_purchase_shop_item") {
        if (window.atelierHoldPurchase) await new Promise(resolve => { window.finishAtelierPurchase = resolve; });
        d.credits -= item.price;
        item.owned = item.permanent = true;
        return { data: [{ credits_after: d.credits }] };
      }
      if (name === "titan_set_appearance") {
        d.appearance[params.p_slot] = item.cosmetic;
        return { data: structuredClone(d.appearance) };
      }
      throw new Error("Unexpected fixture RPC: " + name);
    };
    window.titanClient = {
      auth: { getSession: async () => ({ data: { session: { user: { id: window.atelierSessionOwner }, access_token: `atelier-${window.atelierSessionOwner}` } }, error: null }) },
      rpc: (name, params) => ({
        then: (resolve, reject) => call(name, params, bearer()).then(resolve, reject),
        setHeader: (header, value) => call(name, params, header === "Authorization" ? value : bearer()),
      }),
    };
  }, { plus, legacy, gains });
  await fixture.page.addScriptTag({ path: ROOT + "/js/app/atelier.js" });
  await fixture.page.locator("[data-solde]").waitFor();
  return fixture;
}

const objet = (page, id) => page.locator(`[data-objets] [data-choix="${id}"]`);
const etat = (page, id) => objet(page, id).getAttribute("data-etat");
const mention = async (page, id) => (await objet(page, id).evaluate((e) => e.lastElementChild.textContent)).replace(/\s+/g, " ").trim();
const categorie = (page, id) => page.locator(`[data-categories] [data-choix="${id}"]`).click();
const geste = (page, nom) => page.locator(`[data-geste="${nom}"]`);
const oui = (page) => page.locator('dialog[open] [data-reponse="oui"]');
const ferme = (page) => page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille") && !history.state?.titanCouche);
const ecritures = (page) => page.evaluate(() => window.atelierCalls.filter((c) => ["titan_purchase_shop_item", "titan_set_appearance"].includes(c.name)));
const pose = (page) => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
const credits = (page) => page.evaluate(() => window.state.user.credits);
/** Essayer un cadre puis demander à le débloquer : la question est ouverte. */
async function demander(page, id = "cos_frame_aegis") {
  await categorie(page, "frame");
  await objet(page, id).click();
  await geste(page, "debloquer").click();
  await oui(page).waitFor();
}
async function debloquer(page, id = "cos_frame_aegis") {
  await demander(page, id);
  await oui(page).evaluate((b) => { b.click(); b.click(); }); // deux appuis de suite : un seul achat
  await ferme(page);
  await page.waitForFunction((x) => document.querySelector(`[data-objets] [data-choix="${x}"]`)?.dataset.etat === "porte", id);
}

test("session d'une autre personne : l'achat confirmé ne part pas, le solde ne bouge pas, l'écran le dit", async () => {
  const { page, context, errors } = await atelierPage(360);
  await demander(page);
  await page.evaluate((b) => { window.atelierSessionOwner = b; }, B);
  await oui(page).click(); await ferme(page);
  await page.getByText("Le compte a changé. Rouvre cette page.").waitFor();
  assert.deepEqual(await ecritures(page), []);
  assert.equal(await credits(page), 2000);
  assert.equal(await etat(page, "cos_frame_aegis"), "credits");
  assert.deepEqual(errors, []); await context.close();
});

test("session changée en silence après la vérification : l'achat garde le jeton vérifié, rien n'est porté pour l'autre", async () => {
  const { page, context, errors } = await atelierPage(360);
  await demander(page);
  await page.evaluate((b) => {
    const getSession = window.titanClient.auth.getSession;
    window.titanClient.auth.getSession = async () => { const session = await getSession(); window.atelierSessionOwner = b; return session; };
  }, B);
  await oui(page).click(); await ferme(page);
  await page.waitForFunction(() => window.state.user.credits === 600);
  await pose(page);
  assert.deepEqual(await ecritures(page), [{ name: "titan_purchase_shop_item", params: { p_item_id: "cos_frame_aegis" }, authorization: `Bearer atelier-${A}` }]);
  assert.deepEqual(errors, []); await context.close();
});

test("A, B, A pendant l'achat : la réponse de l'ancienne connexion ne porte rien et ne change pas le solde", async () => {
  const { page, context, errors } = await atelierPage(360);
  await page.evaluate(() => { window.atelierHoldPurchase = true; });
  await demander(page);
  await oui(page).click(); await ferme(page);
  await page.waitForFunction(() => window.finishAtelierPurchase);
  await page.evaluate((b) => {
    const adopt = owner => {
      window.titanInvalidateAccountSession(owner);
      window.state.user.id = window.atelierSessionOwner = owner;
      window.titanAccountTransition.active = false;
      window.dispatchEvent(new CustomEvent("titan:account-changed"));
    };
    const owner = window.state.user.id;
    adopt(b);
    window.atelierFixture = { ...structuredClone(window.atelierFixture), credits: 1800 };
    adopt(owner);
  }, B);
  await page.waitForFunction(() => window.state.user.credits === 1800);
  await page.evaluate(() => { window.finishAtelierPurchase(); });
  await pose(page);
  assert.deepEqual(await ecritures(page), [{ name: "titan_purchase_shop_item", params: { p_item_id: "cos_frame_aegis" }, authorization: `Bearer atelier-${A}` }]);
  assert.equal(await credits(page), 1800);
  assert.equal((await page.locator("[data-solde]").innerText()).replace(/\s/g, ""), "1800");
  assert.deepEqual(errors, []); await context.close();
});

test("sans abonnement, un cadre se débloque pour toujours, se voit partout, et une ancienne ambiance prêtée ne revient pas", async () => {
  for (const width of [360, 1280]) {
    const { page, context, errors } = await atelierPage(width);
    await categorie(page, "frame");
    assert.equal(await mention(page, "cos_frame_aegis"), "1 400 crédits");
    await debloquer(page);
    assert.equal(await mention(page, "cos_frame_aegis"), "Choisi");
    assert.equal(await geste(page, "debloquer").count(), 0);
    assert.equal(await credits(page), 600);
    assert.equal(await page.evaluate(() => window.titanShell.look().frame), "frame-aegis", "earned frame reaches the shared shell");
    await page.locator('.asc-avatar[data-frame="frame-aegis"]').first().waitFor({ state: "attached" });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `overflow at ${width}`);
    const resolved = await page.evaluate(() => window.atelierFixture);
    await page.goto(BASE + "/profile", { waitUntil: "load" });
    await page.waitForFunction(() => window.TitanAdventure?.status === "ready");
    await page.evaluate(async ({ resolved, a }) => {
      const u = window.state.user;
      u.id = a; u.is_elite = false;
      // Reconnection restores a raw stored preference containing an old, expired borrowed ambiance.
      u.appearance = { frame: "frame-aegis", map: "map-aurora" };
      delete u.appearanceAccess;
      window.titanClient = { rpc: (name) => { const r = Promise.resolve(name === "titan_atelier" ? { data: resolved } : { error: { code: "PGRST202" } }); r.setHeader = r.abortSignal = () => r; return r; }, auth: { getSession: async () => ({ data: { session: null } }) } };
      await window.titanSyncAppearance();
      window.titanShell.refresh();
      dispatchEvent(new CustomEvent("titan:history-updated"));
    }, { resolved, a: A });
    const portrait = page.locator('main .pf-portrait[data-frame="frame-aegis"]');
    await portrait.waitFor();
    await page.locator("[data-niveau]").click();
    await page.locator("dialog[open]").waitFor(); await page.keyboard.press("Escape"); await ferme(page);
    assert.equal(await portrait.count(), 1, "the acquired frame survives the level sheet and its redraws");
    assert.equal(await page.evaluate(() => window.titanShell.look().map), undefined, "raw expired preference is never reauthorized on navigation");
    assert.equal(await page.evaluate(async (resolved) => {
      let finish;
      window.titanClient.rpc = () => new Promise((resolve) => { finish = resolve; });
      const pending = window.titanSyncAppearance();
      window.state.user.id = "00000000-0000-4000-8000-000000000456";
      window.state.user.appearance = {};
      finish({ data: resolved });
      await pending;
      return window.titanShell.look().frame;
    }, resolved), undefined, "late response from the previous user is ignored");
    assert.deepEqual(errors, []); await context.close();
  }
});

test("abonné : un objet prêté se garde avec des crédits et reste à la fin de TITAN+ ; les autres redeviennent payants", async () => {
  const { page, context, errors } = await atelierPage(360, true);
  await categorie(page, "frame");
  assert.equal(await etat(page, "cos_frame_aegis"), "prete");
  assert.equal(await mention(page, "cos_frame_aegis"), "TITAN+");
  await objet(page, "cos_frame_aegis").click();
  assert.match(await page.locator('[data-zone="geste"]').innerText(), /Prêté par TITAN\+\. À toi pour 1.400 crédits\./);
  assert.equal(await geste(page, "choisir").count(), 1, "a lent piece can be worn without buying it");
  await geste(page, "debloquer").click(); await oui(page).click(); await ferme(page);
  await page.waitForFunction(() => document.querySelector('[data-choix="cos_frame_aegis"]').dataset.etat === "porte");
  await page.evaluate(() => {
    const d = window.atelierFixture;
    d.plus.active = false;
    for (const i of d.items) if (!i.permanent) i.owned = false;
    dispatchEvent(new Event("online"));
  });
  await page.waitForFunction(() => window.state.user.is_elite === false);
  assert.equal(await etat(page, "cos_frame_aegis"), "porte");
  assert.equal(await etat(page, "cos_frame_frost"), "credits", "a lent piece that was not bought goes back to its price");
  assert.equal(await page.evaluate(() => window.state.user.appearance.frame), "frame-aegis");
  assert.equal(await page.evaluate(() => window.titanShell.look().frame), "frame-aegis", "permanent access survives expiry on all shell consumers");
  assert.deepEqual(errors, []); await context.close();
});

test("retirer un cadre, c'est choisir « Standard » : l'achat reste, les crédits aussi, le curseur ne se perd pas", async () => {
  for (const width of [360, 1280]) {
    const { page, context, errors } = await atelierPage(width, true);
    await debloquer(page);
    await objet(page, "cos_frame_standard").click();
    await geste(page, "choisir").focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => window.state.user.appearance.frame === "frame-standard");
    assert.equal(await etat(page, "cos_frame_aegis"), "acquis", "removing does not discard the purchase");
    assert.equal(await mention(page, "cos_frame_aegis"), "À toi");
    await page.waitForFunction(() => document.activeElement?.dataset.choix === "cos_frame_standard");
    assert.equal(await credits(page), 600, "removing never spends credits");
    assert.equal(await page.evaluate(() => window.titanShell.look().frame), undefined, "the base frame removes the visible decoration");
    await page.waitForFunction(() => !document.querySelector('.asc-avatar[data-frame="frame-aegis"]'));
    assert.equal((await ecritures(page)).filter((c) => c.name === "titan_purchase_shop_item").length, 1);
    await objet(page, "cos_frame_aegis").click(); await geste(page, "choisir").click();
    await page.waitForFunction(() => window.titanShell.look().frame === "frame-aegis");
    assert.equal((await ecritures(page)).filter((c) => c.name === "titan_purchase_shop_item").length, 1, "wearing it again is free");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    assert.deepEqual(errors, []); await context.close();
  }
});

test("ancien serveur : un achat passé reste à soi, un objet d'abonnement n'a pas de prix inventé et renvoie à TITAN+", async () => {
  const { page, context, errors } = await atelierPage(360, false, true);
  await categorie(page, "frame");
  assert.equal(await etat(page, "cos_frame_neon"), "acquis");
  for (const id of ["cos_frame_aegis", "cos_frame_frost"]) assert.equal(await mention(page, id), "TITAN+");
  await objet(page, "cos_frame_aegis").click();
  assert.equal(await geste(page, "debloquer").count(), 0);
  assert.equal(await page.locator('[data-zone="geste"] a').getAttribute("href"), "/profile#titan-plus");
  await page.evaluate(() => { const i = window.atelierFixture.items.find((x) => x.id === "cos_map_aurora"); i.owned = true; i.unlock = "credits"; dispatchEvent(new Event("online")); });
  await categorie(page, "map");
  await page.waitForFunction(() => document.querySelector('[data-choix="cos_map_aurora"]')?.dataset.etat === "acquis");
  assert.deepEqual(errors, []); await context.close();
});

test("un style prêté gardé en mémoire tombe à sa date, un style gagné reste", async () => {
  const { page, context, errors } = await atelierPage(360, true);
  await page.evaluate(() => {
    const d = window.atelierFixture;
    d.appearance = { frame: "frame-aegis", map: "map-aurora" };
    d.items.find((i) => i.id === "cos_map_aurora").permanent = true;
    d.plus.ends_at = new Date(Date.now() - 1000).toISOString();
    window.titanApplyAtelierAppearance(d, window.state.user.id);
  });
  assert.equal(await page.evaluate(() => window.titanShell.look().frame), undefined, "stale true flag cannot keep a borrowed style");
  assert.equal(await page.evaluate(() => window.titanShell.look().map), "map-aurora", "date does not remove a permanent acquisition");
  assert.deepEqual(errors, []); await context.close();
});

test("une réponse en retard ne copie ni le solde ni l'apparence de la personne d'avant", async () => {
  const { page, context, errors } = await atelierPage(360);
  assert.equal(await page.evaluate(async () => {
    let finish;
    const previous = structuredClone(window.atelierFixture);
    previous.appearance = { frame: "frame-aegis" };
    window.titanClient.rpc = () => new Promise((resolve) => { finish = resolve; });
    dispatchEvent(new Event("online"));
    window.state.user.id = "00000000-0000-4000-8000-000000000456";
    window.state.user.appearance = {};
    window.state.user.credits = 777;
    finish({ data: previous });
    await new Promise((r) => setTimeout(r, 30));
    return window.state.user.credits === 777 && !window.state.user.appearance.frame;
  }), true, "obsolete response belongs to the previous user");
  assert.deepEqual(errors, []); await context.close();
});

test("clavier : quatre catégories au même arrêt de tabulation, les flèches choisissent sans rien envoyer ; une relecture garde le curseur", async () => {
  for (const width of [360, 1280]) {
    const { page, context, errors } = await atelierPage(width), cats = page.locator("[data-categories] [role=radio]");
    const avant = await page.evaluate(() => window.atelierCalls.length);
    assert.equal(await page.locator("[data-categories] [tabindex='0']").count(), 1);
    await cats.first().focus();
    for (const id of ["frame", "map", "card", "portrait"]) {
      await page.keyboard.press("ArrowRight");
      await page.waitForFunction((x) => document.activeElement?.closest("[data-categories]") && document.activeElement.dataset.choix === x && document.activeElement.getAttribute("aria-checked") === "true", id);
      assert.equal(await page.locator(`[data-objets="${id}"]`).count(), 1);
    }
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.matches('[data-objets] [role="radio"]')), true, "Tab goes to the objects");
    assert.equal(await page.evaluate(() => window.atelierCalls.length), avant, "focus navigation starts no remote action");
    // Une relecture ne prend le curseur ni dans l'écran, ni ailleurs.
    for (const ailleurs of [false, true]) {
      await cats.nth(1).click();
      if (ailleurs) await page.locator(".asc-page-head [data-solde]").focus();
      const place = await page.evaluate(() => document.activeElement.dataset.choix ?? "solde"), solde = ailleurs ? 1001 : 1000;
      await page.evaluate((n) => { window.atelierFixture.credits = n; dispatchEvent(new Event("online")); }, solde);
      await page.waitForFunction((n) => document.querySelector("[data-solde]").textContent.replace(/\D/g, "") === String(n), solde);
      assert.equal(await page.evaluate(() => document.activeElement.dataset.choix ?? ("solde" in document.activeElement.dataset ? "solde" : document.activeElement.tagName)), place);
    }
    assert.deepEqual(errors, []); await context.close();
  }
});

test("catalogue vide : chaque catégorie le dit sans erreur, et reste ouverte au clavier", async () => {
  const { page, context, errors } = await atelierPage(360);
  await page.evaluate(() => { window.atelierFixture.items = []; dispatchEvent(new Event("online")); });
  await categorie(page, "frame");
  await page.locator("[data-aucun]").waitFor();
  assert.equal(await page.locator("[data-aucun]").innerText(), "Aucun objet ici pour le moment.");
  assert.equal(await page.locator("[data-relire], [role=alert]").count(), 0);
  await page.locator('[data-categories] [data-choix="frame"]').focus(); await page.keyboard.press("ArrowRight");
  await page.waitForFunction(() => document.activeElement?.dataset.choix === "map");
  assert.deepEqual(errors, []); await context.close();
});

/* ---------- Le lundi des pièces (v2-44) ---------- */
const GAINS = { today: 0, dailyMax: 1, left: 1, bonusCredits: 12, lastAt: null, lastCredits: null, lastOutcome: null, coins: true, direct: true, ready: true, week: 25 };
const appels = (page, nom) => page.evaluate((n) => window.atelierCalls.filter((c) => c.name === n).length, nom);

test("village fermé : aucun gain n'est demandé, et l'écran dit « crédits »", async () => {
  const { page, context, errors } = await atelierPage(360, true);
  await pose(page);
  assert.equal(await appels(page, "titan_ad_reward_status_v1"), 0);
  assert.equal(await page.locator("[data-du-jour]").count(), 0);
  assert.match(await page.locator("[data-solde]").getAttribute("aria-label"), /crédits/);
  assert.deepEqual(errors, []); await context.close();
});

test("TITAN+, le lundi venu : douze pièces une fois par jour, sans pub ; deux appuis n'en donnent pas plus, puis la ligne s'en va sans un mot", async () => {
  const { page, context, errors } = await atelierPage(360, true, false, GAINS);
  const ligne = page.locator("[data-du-jour]");
  await ligne.waitFor();
  assert.equal((await ligne.innerText()).replace(/\s+/g, " ").trim(), "Les pièces du jour 12 pièces une fois par jour, sans pub avec TITAN+. Prendre 12 pièces");
  await ligne.getByRole("button").evaluate((b) => { b.click(); b.click(); });
  await page.getByText("12 pièces de plus.", { exact: true }).waitFor();
  await ligne.waitFor({ state: "detached" });
  assert.equal(await appels(page, "titan_day_coins_claim_v1"), 1);
  assert.match(await page.locator("[data-solde]").getAttribute("aria-label"), /^2.012 pièces, voir d’où elles viennent$|^2.012 pièces/);
  assert.doesNotMatch(await page.locator("#atelier").innerText(), /demain|reviens|encore \d+ h/i, "ni relance, ni compte à rebours");
  await page.locator("[data-solde]").click();
  const feuille = page.locator("dialog[open]");
  assert.match(await feuille.innerText(), /Mes pièces[\s\S]*Chaque jour actif[\s\S]*Des pièces au village[\s\S]*Une semaine tenue[\s\S]*25.pièces, dans l’application/);
  assert.doesNotMatch(await feuille.innerText(), /crédits|10 %|plafond/i);
  assert.deepEqual(errors, []); await context.close();
});

test("le lundi venu : sans TITAN+, déjà prises, ou avec un serveur plus ancien, rien n'est proposé ni signalé", async () => {
  for (const gains of [{ ...GAINS, direct: false }, { ...GAINS, ready: false }, { ...GAINS, coins: undefined, direct: undefined, ready: undefined }, false]) {
    const { page, context, errors } = await atelierPage(1280, false, false, gains);
    await page.waitForFunction(() => window.atelierCalls.some((c) => c.name === "titan_ad_reward_status_v1"));
    await pose(page);
    assert.equal(await page.locator("[data-du-jour]").count(), 0, JSON.stringify(gains));
    assert.deepEqual(errors, []); await context.close();
  }
});

test("compte gratuit : une ligne dit que l'application donne les pièces du jour, seulement là où sa pub est ouverte et à 15 ans déclarés", async () => {
  const { page, context, errors } = await atelierPage(360, false, false, { ...GAINS, direct: false });
  await page.waitForFunction(() => window.atelierCalls.some((c) => c.name === "titan_ad_reward_status_v1"));
  const poserEtLire = async (drapeaux, age = "15+", parent = null) => {
    await page.evaluate(({ drapeaux, age, parent }) => {
      const meta = { age_band: age, ...(parent === null ? {} : window.TitanAccords.repondreParent(parent)) };
      window.TitanAccordsCompte = { ...window.TitanAccordsCompte, publicitePermise: (ados) => window.TitanAccords.publicitePermise(meta, ados) };
      window.titanFlags.enabled = (cle) => cle === "screens.village" || drapeaux.includes(cle);
      dispatchEvent(new CustomEvent("titan:flags-updated"));
    }, { drapeaux, age, parent });
    await pose(page);
    const la = page.locator("[data-du-jour-ailleurs]");
    return (await la.count()) ? (await la.innerText()).replace(/\s+/g, " ") : null;
  };
  assert.equal(await poserEtLire([]), null);
  assert.equal(await poserEtLire(["ads.ios.rewarded", "ads.android"]), null, "un interrupteur sur deux, ou les autres pubs seules");
  assert.equal(await poserEtLire(["ads.ios", "ads.ios.rewarded"]), "Dans l’application iPhone, gratuite : 12 pièces par jour.");
  assert.equal(await poserEtLire(["ads.android.rewarded"]), "Dans l’application Android, gratuite : 12 pièces par jour.");
  assert.equal(await poserEtLire(["ads.ios", "ads.ios.rewarded", "ads.android.rewarded"]), "Dans l’application, gratuite : 12 pièces par jour.");
  assert.equal(await poserEtLire(["ads.android.rewarded", "ads.teens"], "13-14", true), "Dans l’application Android, gratuite : 12 pièces par jour.", "13 et 14 ans, leur drapeau ouvert et l'accord d'un parent");
  for (const parent of [null, false]) assert.equal(await poserEtLire(["ads.android.rewarded", "ads.teens"], "13-14", parent), null, `parent : ${parent}`);
  assert.equal(await poserEtLire(["ads.teens"], "13-14", true), null, "ce drapeau n'ouvre aucune publicité à lui seul");
  assert.equal(await poserEtLire(["ads.android.rewarded", "ads.teens"], null), null, "sans âge déclaré, rien");
  for (const age of ["13-14", null]) assert.equal(await poserEtLire(["ads.ios", "ads.ios.rewarded"], age), null, `âge : ${age}`);
  assert.equal(await page.locator("[data-du-jour]").count(), 0);
  assert.deepEqual(errors, []); await context.close();
});

test("un refus du serveur ne change rien au solde et se dit en une phrase", async () => {
  const { page, context, errors } = await atelierPage(360, true, false, GAINS);
  await page.evaluate(() => { window.atelierRefus = "PLUS_REQUIRED"; });
  await page.locator("[data-prendre]").click();
  await page.getByText("Rien n’a changé. Réessaie dans un instant.", { exact: true }).waitFor();
  assert.equal(await credits(page), 2000);
  assert.equal(await page.locator("[data-du-jour]").count(), 1);
  assert.deepEqual(errors, []); await context.close();
});

test("un objet trop cher dit ce qu'il manque, sans promettre un nombre de séances", async () => {
  const { page, context } = await atelierPage(360, false, false, GAINS);
  await page.evaluate(() => { window.atelierFixture.credits = 1000; dispatchEvent(new Event("online")); });
  await page.waitForFunction(() => /1.000/.test(document.querySelector("[data-solde]")?.textContent || ""));
  await categorie(page, "frame"); await objet(page, "cos_frame_aegis").click();
  assert.match(await page.locator('[data-zone="geste"]').innerText(), /Il manque 400 pièces\./);
  assert.doesNotMatch(await page.locator('[data-zone="geste"]').innerText(), /séance/);
  await context.close();
});
