// B2 — SIM-12 Aventure, SIM-13 Communauté, Atelier, SIM-14 Coaching (Web), held by what a person sees and does in a real browser.
// Network cut; account data come from synthetic fixtures answered in the page (no live account, no write leaves the browser).
// B1 criteria: § 10.7 (Aventure for a novice), § 10.3 (Communauté: « À traiter » first, badge), § 10.8 (Atelier), § 10.4 / A-3 / A-7
// (Coaching: the coach side only when the server confirms it, an expired offer said with its way out).
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise((resolve) => { const probe = createServer(); probe.listen(0, () => { const p = probe.address().port; probe.close(() => resolve(p)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(BASE + "/")).ok; } catch {} if (!ready) await new Promise((r) => setTimeout(r, 100)); }
  assert.ok(ready);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

async function page(path, { width = 390, height = 844, init } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", timezoneId: "Europe/Paris" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort("internetdisconnected"));
  await context.addInitScript(() => localStorage.setItem("titan_first_run_guide_v2", "done"));
  if (init) await context.addInitScript(init);
  const p = await context.newPage();
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  if (path) await p.goto(BASE + path);
  return { page: p, context, errors };
}
const noSideways = (p) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

/* ---------------- 1. Aventure ---------------- */

test("aventure, new visitor at 1440 px: world, chapter, numbered goal, reward, what follows and « facultative » in the first view, before the path", async () => {
  const { page: p, context, errors } = await page("/adventure", { width: 1440, height: 900 });
  try {
    await p.waitForFunction(() => window.TitanAdventure?.status === "ready");
    await p.locator("[data-start]").waitFor();
    // The four worlds, each with its real state in words.
    assert.deepEqual(await p.locator(".av-world small").allInnerTexts(), Array(4).fill("Découverte · disponible"));
    assert.equal(await p.locator('.av-world [data-world-state="available"]').count(), 4);
    // Everything the criterion asks, seen without scrolling and without any action.
    const start = p.locator("[data-av-start]");
    assert.match(await start.locator(".asc-eyebrow").innerText(), /chapitre 1 \/ 9/);
    assert.equal(await start.locator("h2").innerText(), "Le premier signal");
    const facts = start.locator("[data-av-facts]");
    assert.match(await facts.innerText(), /Objectif\s+1 jour actif après le départ/);
    assert.match(await facts.innerText(), /Récompense\s+L’insigne « Éclaireur », cosmétique/);
    assert.match(await facts.innerText(), /Ensuite\s+Chapitre 2 · Le pont des possibles/);
    assert.match(await start.locator("[data-av-optional]").innerText(), /^Facultative/);
    // Read in one step inside the page: the page redraws twice in the 130 ms after it is ready (measured in E1, 6 runs out of 6), and a
    // locator resolved before a redraw then measured after it reports an empty box for a node that has left the document.
    const seen = await p.evaluate(() => Object.fromEntries(Object.entries({ worlds: ".av-worlds", caption: ".av-map-caption", title: "[data-av-start] h2", facts: "[data-av-start] [data-av-facts]", optional: "[data-av-start] [data-av-optional]" })
      .map(([name, selector]) => { const r = document.querySelector(selector)?.getBoundingClientRect(); return [name, !!r && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight]; })));
    assert.deepEqual(seen, { worlds: true, caption: true, title: true, facts: true, optional: true }, "seen in the first view at 1440 × 900");
    // How it works, in three steps, with the rule that changes the result said before the choice and the start.
    const steps = await start.locator("[data-av-how] li").allInnerTexts();
    assert.equal(steps.length, 3);
    assert.match(steps[0], /avant ta prochaine séance/);
    assert.match(steps[1], /Un jour compte une fois/);
    assert.match(steps[2], /90 minutes comptées au plus par jour/);
    const order = await start.evaluate((s) => ["[data-av-facts]", "[data-av-how]", ".av-routes", "[data-start]"].map((q) => s.querySelector(q)).map((el, i, all) => i === 0 || !!(all[i - 1].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)));
    assert.deepEqual(order, [true, true, true, true], "facts, then how it works, then the path, then the start");
    // Starting: the world says « en cours », and the mission says what comes next.
    await p.locator("[data-start]").click();
    await p.locator(".av-mission").waitFor();
    assert.equal(await p.locator('#av-tab-aube [data-world-state="current"]').innerText(), "Découverte · en cours · 0/9");
    assert.equal(await p.locator(".av-mission [data-av-next]").innerText(), "Ensuite : chapitre 2 · Le pont des possibles");
    // A world walked to its end says so.
    await p.evaluate(() => { window.TitanAdventure.snapshot.campaigns.find((c) => c.id === "marees").chapter = 10; dispatchEvent(new Event("titan:adventure-updated")); });
    await p.locator('#av-tab-marees [data-world-state="done"]').waitFor();
    assert.equal(await p.locator('#av-tab-marees [data-world-state="done"]').innerText(), "Découverte · terminé");
    assert.equal(await noSideways(p), true);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("aventure, phone: the novice panel holds in 320 px; the path still comes after the explanation", async () => {
  const { page: p, context, errors } = await page("/adventure", { width: 320, height: 640 });
  try {
    await p.waitForFunction(() => window.TitanAdventure?.status === "ready");
    await p.locator("[data-av-facts]").waitFor();
    assert.equal(await noSideways(p), true);
    assert.equal(await p.locator("[data-rpg-departure]").count(), 1, "the detailed rules stay one press away");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("aventure, account: a closed world gives the real reason of the access rule and a way to refresh", async () => {
  const { page: p, context, errors } = await page("/adventure", { width: 390 });
  try {
    await p.waitForFunction(() => window.TitanAdventure?.status === "ready");
    await p.evaluate(() => {
      const a = window.TitanAdventure;
      window.state.user.id = "b2-adventure-account";
      window.refreshes = 0;
      a.snapshot = { ...a.snapshot, version: 2, owner: "b2-adventure-account", plus: false, selected_world: "aube", quest_rewards: [],
        campaigns: window.TitanCodex.worlds.map((w) => ({ id: w.id, tier: w.id === "forge" ? "plus" : "free", route: "rhythm", chapter: w.id === "aube" ? 3 : w.id === "marees" ? 10 : 0, target: 2, effort_target: 0, evidence: { days: 0, effort: 0, source_ids: [] } })) };
      a.refresh = async () => { window.refreshes++; };
      dispatchEvent(new Event("titan:adventure-updated"));
    });
    await p.locator('#av-tab-forge [data-world-state="unavailable"]').waitFor();
    assert.deepEqual(await p.locator(".av-world small").allInnerTexts(), ["Gratuit · en cours · 2/9", "Gratuit · terminé", "Indisponible · accès non confirmé", "Gratuit · disponible"]);
    await p.locator('.av-worlds [data-world="forge"]').click();
    const reason = p.locator("[data-access-reason]");
    await reason.waitFor();
    assert.equal(await reason.innerText(), "Raison : L’accès à ce monde n’est pas confirmé par le serveur. Actualise l’aventure ou réessaie plus tard.");
    assert.equal(await p.locator("[data-start]").count(), 0, "nothing can be started in a closed world");
    // The engine may also refresh on its own (a debounced history refresh): the press asks once more than before it.
    await p.waitForTimeout(300);
    const before = await p.evaluate(() => window.refreshes);
    await p.getByRole("button", { name: "Actualiser l’aventure" }).click();
    await p.waitForFunction((n) => window.refreshes > n, before);
    await p.evaluate(() => { window.TitanAdventure.refresh = async () => { window.refreshes += 100; }; });
    await p.getByRole("button", { name: "Actualiser l’aventure" }).click();
    await p.waitForFunction(() => window.refreshes >= 100);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

/* ---------------- 2. Communauté ---------------- */

const OWNER = "00000000-0000-4000-8000-000000000b21";
const CORDEE = {
  id: "k1", title: "La passe des Marées", route: "marees", pace: "reguliere", startsAt: "2026-11-10T10:00:00Z", endsAt: "2999-01-01T10:00:00Z", days: 14,
  status: "active", summitedAt: null, mine: false, myStatus: "invited", share: 0, cap: 15, target: 20, longueurs: 0, variety: 0, total: 0, percent: 0, camps: 0,
  families: [], joined: 1, title_key: "cordee:marees", earned: false, me: { pitches: 0, counted: 0, days: 0, families: [], strand: false },
  members: [{ id: "u-lea", name: "Léa", status: "joined", me: false, pitches: 4, strand: false, families: ["endurance"] }, { id: OWNER, name: "Moi", status: "invited", me: true, pitches: 0, strand: false, families: [] }],
};
const overview = () => ({
  me: { id: OWNER, friend_code: "TN-B2B2", findable: true },
  friends: [{ id: "u-lea", name: "Léa", avatar: "scout", level: 12, week_days: 3, last_active: null }],
  requests_in: [{ id: "u-zoe", name: "Zoé", avatar: "keeper" }], requests_out: [], moments: [], guild: null, expedition: null,
  challenges: [{ id: "c1", title: "Cinq jours actifs", metric: "active_days", target: 5, status: "active", my_status: "invited", ends_at: "2999-01-01T00:00:00Z", members: [{ id: "u-lea", name: "Léa", status: "joined", progress: 2 }] }],
});

async function social({ width = 390, navB1 = true } = {}) {
  const f = await page("/social", { width, height: 900 });
  const { page: p } = f;
  await p.waitForFunction(() => window.state?.user && window.titanClient && window.TitanCordeeView && window.TitanBuddy);
  await p.evaluate(async () => { await window.syncWithSupabase?.(); window.syncWithSupabase = async () => {}; });
  await p.evaluate(({ owner, data, cordees, navB1 }) => {
    window.calls = []; window.social = data;
    window.titanClient.auth.getSession = async () => ({ data: { session: { access_token: "t", user: { id: owner } } }, error: null });
    window.titanClient.rpc = (name, args = {}) => {
      window.calls.push([name, args]);
      let out = { data: null, error: { code: "PGRST202", message: "Could not find" } };
      if (name === "titan_social_overview") out = { data: JSON.parse(JSON.stringify(window.social)), error: null };
      if (name === "titan_cordees_v1") out = { data: { cordees, titles: [] }, error: null };
      if (name === "titan_buddy_v1") out = { data: { status: "pending", id: "b1", role: "invitee", partner: { id: "u-lea", name: "Léa" }, target: 12 }, error: null };
      if (name === "titan_social_respond") { window.social.requests_in = []; out = { data: { status: "ok" }, error: null }; }
      const settle = Promise.resolve(out);
      settle.setHeader = () => settle; return settle;
    };
    let pinned = window.state.user; pinned.id = owner; pinned.privacy = {};
    Object.defineProperty(window.state, "user", { configurable: true, get: () => pinned, set: (next) => { pinned = Object.assign(next || {}, { id: owner, privacy: {} }); } });
    const flags = { enabled: (key, fallback) => (["screens.cordee", "screens.buddy"].includes(key) ? true : key === "screens.nav_b1" ? navB1 : fallback), refresh: async () => {} };
    Object.defineProperty(window, "titanFlags", { configurable: true, get: () => flags, set: () => {} });
    window.dispatchEvent(new CustomEvent("titan:account-changed"));
  }, { owner: OWNER, data: overview(), cordees: [CORDEE], navB1 });
  await p.waitForFunction(() => document.querySelector("#communaute")?.dataset.state === "ready" && document.querySelector("#communaute").getAttribute("aria-busy") === "false");
  return f;
}

test("communauté: « À traiter » first (request, Cordée, Duo and challenge invitations), then « En cours », then the rest; the rules are linked", async () => {
  for (const width of [320, 1280]) {
    const { page: p, context, errors } = await social({ width });
    try {
      const todo = p.locator("#a-traiter");
      await todo.locator('[data-todo="duo"]').waitFor();
      await todo.locator('[data-todo="cordee"]').waitFor();
      assert.equal(await todo.locator("#cm-todo-title").innerText(), "À traiter");
      assert.equal(await todo.locator(".cm-todo-count").innerText(), "4");
      assert.deepEqual(await todo.locator("[data-todo]").evaluateAll((rows) => rows.map((r) => r.dataset.todo)), ["cordee", "duo", "defis"]);
      assert.match(await todo.innerText(), /Une demande d’ami[\s\S]*Zoé/);
      // The order of the page: what waits for me, what is in progress, then Moments and the circle.
      const order = await p.evaluate(() => ["#a-traiter", ".cm-live", "#moments", "#amis"].map((s) => document.querySelector(s)).every((el, i, all) => i === 0 || !!(all[i - 1].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)));
      assert.equal(order, true);
      assert.equal(await p.locator("#cm-live-title").innerText(), "En cours");
      // A scene invitation opens its scene in place, where it is answered.
      await todo.locator('[data-todo="defis"]').click();
      await p.waitForFunction(() => location.hash === "#defis" && document.activeElement?.id === "defis");
      assert.equal(await p.locator('#defis [data-act="join"]').isVisible(), true);
      // FF-12: the rules of the community, where blocking and the circle are managed.
      assert.equal(await p.locator("#amis [data-cm-rules]").getAttribute("href"), "/regles-communaute");
      for (const s of ["[data-todo]", "[data-accept]", "[data-decline]"]) {
        const small = await p.locator(s).evaluateAll((els) => els.filter((el) => el.offsetParent && el.getBoundingClientRect().height < 44).length);
        assert.equal(small, 0, `${s} is at least 44 px high at ${width}`);
      }
      assert.equal(await noSideways(p), true, `no sideways scroll at ${width}`);
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  }
});

test("communauté, navigation A: the Communauté tab wears the number of answers awaited, and it follows an answer", async () => {
  const { page: p, context, errors } = await social({ width: 390 });
  try {
    const tab = p.locator('.asc-tabbar a[href="/social"]');
    await p.waitForFunction(() => document.querySelector('.asc-tabbar a[href="/social"] .asc-tab-badge')?.textContent === "4");
    assert.equal(await tab.getAttribute("aria-label"), "Communauté, 4 actions en attente");
    assert.equal(await tab.locator("span:last-child").innerText(), "Communauté");
    // B2 C2-06: a keyboard is on the Séance tab; the count changes, only the badge changes, the focus and the nodes stay.
    // The nodes are kept once the shell has drawn the live account: its first frame shows the account the device remembers, and the
    // rail (name, level, sync state) is drawn again when the live one arrives, sometimes after the badge (measured in E1, 2 runs in 14).
    await p.waitForFunction(() => document.querySelector(".asc-rail .asc-sync")?.dataset.state === "cloud");
    await p.evaluate(() => {
      window.b2Nodes = { tabs: document.querySelector(".asc-tabbar"), seance: document.querySelector('.asc-tabbar a[href="/training"]'), social: document.querySelector('.asc-tabbar a[href="/social"]'), rail: document.querySelector('.asc-rail a[href="/social"]') };
      window.b2Nodes.seance.focus();
    });
    await p.getByRole("button", { name: "Accepter Zoé", exact: true }).click();
    await p.waitForFunction(() => document.querySelector('.asc-tabbar a[href="/social"] .asc-tab-badge')?.textContent === "3");
    assert.equal(await tab.getAttribute("aria-label"), "Communauté, 3 actions en attente");
    // « À traiter » and the badge give the same number: one counting rule.
    assert.equal(await p.locator("#a-traiter .cm-todo-count").innerText(), "3");
    await p.evaluate(() => { window.b2Nodes.seance.focus(); window.dispatchEvent(new CustomEvent("titan:community-updated")); });
    const kept = () => p.evaluate(() => document.querySelector('.asc-tabbar a[href="/training"]') === window.b2Nodes.seance
      && document.querySelector('.asc-tabbar a[href="/social"]') === window.b2Nodes.social && document.querySelector('.asc-rail a[href="/social"]') === window.b2Nodes.rail);
    assert.equal(await kept(), true, "no link of the navigation was redrawn");
    // Down to nothing awaited, then back: the badge leaves and comes back in place, named in words, without redrawing the bar.
    await p.evaluate(() => { window.b2Nodes.seance.focus(); window.TitanCommunityPending = () => 0; window.dispatchEvent(new CustomEvent("titan:community-updated")); });
    await p.waitForFunction(() => !document.querySelector('.asc-tabbar a[href="/social"] .asc-tab-badge'));
    assert.equal(await tab.getAttribute("aria-label"), null);
    assert.equal(await p.locator('.asc-rail a[href="/social"] .asc-nav-badge').count(), 0);
    assert.equal(await p.evaluate(() => document.activeElement === window.b2Nodes.seance), true, "the focus stays on Séance");
    await p.evaluate(() => { window.TitanCommunityPending = () => 12; window.dispatchEvent(new CustomEvent("titan:community-updated")); });
    await p.waitForFunction(() => document.querySelector('.asc-tabbar a[href="/social"] .asc-tab-badge')?.textContent === "9+");
    assert.equal(await tab.getAttribute("aria-label"), "Communauté, 12 actions en attente");
    assert.equal(await tab.evaluate((a) => a.querySelector(".asc-tab-badge").nextElementSibling?.textContent), "Communauté", "between the icon and the name, as drawn");
    assert.equal(await p.locator('.asc-rail a[href="/social"] .asc-nav-badge').innerText(), "9+");
    assert.equal(await kept(), true);
    assert.equal(await p.evaluate(() => document.activeElement === window.b2Nodes.seance), true, "the focus is still on Séance");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
  // The closed flag: the former navigation, no badge anywhere.
  const closed = await social({ width: 390, navB1: false });
  try {
    await closed.page.locator("#a-traiter").waitFor();
    assert.equal(await closed.page.locator(".asc-tab-badge, .asc-nav-badge").count(), 0);
  } finally { await closed.context.close(); }
});

test("communauté, visitor: a preview without any member, and the rules one press away", async () => {
  const { page: p, context, errors } = await page("/social", { width: 390 });
  try {
    await p.locator(".cm-guest").waitFor();
    assert.equal(await p.locator(".cm-guest .cm-avatar, .cm-guest .cm-face, #cm-circle .cm-face").count(), 0, "no invented member");
    assert.equal(await p.locator(".cm-guest [data-cm-rules]").getAttribute("href"), "/regles-communaute");
    assert.equal(await p.locator("#a-traiter").count(), 0);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

/* ---------------- 3. Atelier ---------------- */

const AT = "00000000-0000-4000-8000-000000000b31";
async function atelier({ width = 390, offline = false } = {}) {
  const f = await page(null, { width });
  const { page: p } = f;
  await p.route("**/js/app/atelier.js?*", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  await p.goto(BASE + "/boutique");
  await p.waitForFunction(() => window.TitanAdventure?.status === "ready");
  await p.evaluate((owner) => {
    window.state.user.id = owner;
    window.at = { purchases: 0, wears: 0 };
    const catalogue = { owner, credits: 861, level: 1, week_credits: 120, week_credit_cap: 960, plus: { active: false }, appearance: {}, items: [
      { id: "cos_frame_standard", cosmetic: "frame-standard", slot: "frame", name: "Standard", unlock: "default", price: 0, owned: true, permanent: true },
      { id: "cos_frame_cuivre", cosmetic: "frame-copper", slot: "frame", name: "Cadre Cuivre", unlock: "credits", price: 300, owned: false, permanent: false },
      { id: "cos_frame_givre", cosmetic: "frame-frost", slot: "frame", name: "Cadre Givre", unlock: "credits", price: 1400, owned: false, permanent: false },
    ] };
    const answer = (value, ms = 0) => { const pr = new Promise((ok) => setTimeout(() => ok(value), ms)); pr.setHeader = () => pr; return pr; };
    window.titanClient = {
      auth: { getSession: async () => ({ data: { session: { access_token: "t", user: { id: owner } } }, error: null }) },
      rpc: (name) => {
        if (name === "titan_atelier") return answer({ data: JSON.parse(JSON.stringify(catalogue)) });
        if (name === "titan_purchase_shop_item") { window.at.purchases++; return answer({ data: [{ credits_after: 561 }] }, 400); }
        if (name === "titan_set_appearance") { window.at.wears++; return answer({ data: { frame: "frame-copper" } }); }
        throw Error("Unexpected call " + name);
      },
    };
  }, AT);
  if (offline) await f.context.setOffline(true);
  await p.addScriptTag({ path: ROOT + "/js/app/atelier.js" });
  await p.getByRole("heading", { name: "Collection", exact: true }).waitFor();
  return f;
}

test("atelier: named in full, tried without spending, the reserve before and after, and a double press never debits twice", async () => {
  const { page: p, context, errors } = await atelier();
  try {
    assert.equal(await p.locator("main h1").innerText(), "Mon Atelier");
    const access = p.getByRole("navigation", { name: "Personnalisation" });
    assert.equal(await access.getByText("Changer mon avatar").getAttribute("href"), "/profile#personnage");
    await access.getByText("Voir la collection").click();
    assert.equal(await p.evaluate(() => document.activeElement.id), "collection");
    assert.doesNotMatch(await p.locator("main").innerText(), /Boutique/);
    // Trying a piece spends nothing and says so; a piece out of reach says what is missing, and that credits are not sold.
    await p.locator('[data-preview="cos_frame_givre"]').click();
    const trial = p.getByRole("dialog", { name: "Cadre Givre" });
    await trial.waitFor();
    assert.match(await trial.innerText(), /il t’en manque 539[\s\S]*Les crédits ne s’achètent pas : ils viennent de tes séances\.[\s\S]*ne dépense aucun crédit/);
    assert.equal(await trial.getByRole("button", { name: /Débloquer|Acheter/ }).count(), 0, "no purchase from the trial");
    await trial.locator("[data-trial-close]").click();
    assert.equal(await p.locator('[data-piece="cos_frame_givre"] [data-buy]').count(), 0, "no purchase offered when the reserve falls short");
    assert.match(await p.locator('[data-piece="cos_frame_givre"] .at-path').last().innerText(), /Encore 539 crédits/);
    assert.equal(await p.locator("main").getByText(/acheter des crédits/i).count(), 0);
    // A double press on « Débloquer » opens one confirmation, which shows the reserve before and after.
    await p.locator('[data-buy="cos_frame_cuivre"]').evaluate((b) => { b.click(); b.click(); });
    const sheet = p.locator("dialog[open]");
    await sheet.waitFor();
    assert.equal(await p.locator("dialog[open]").count(), 1);
    assert.deepEqual((await sheet.locator(".at-ledger div").allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim()), ["Ta réserve 861", "Cadre Cuivre − 300", "Il te restera 561"]);
    // A double press on the confirmation runs the purchase once.
    await sheet.locator("[data-ok]").evaluate((b) => { b.click(); b.click(); });
    await sheet.waitFor({ state: "detached" });
    await p.waitForFunction(() => document.querySelector(".at-balance")?.textContent.trim() === "561");
    assert.equal(await p.evaluate(() => window.at.purchases), 1, "one debit");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("atelier offline: the page says a purchase needs the network, and nothing opens or is sent", async () => {
  const { page: p, context, errors } = await atelier({ offline: true });
  try {
    assert.match(await p.locator("[data-at-offline]").innerText(), /Hors ligne\. Débloquer une pièce demande le réseau\. Rien n’est débité/);
    await p.locator('[data-buy="cos_frame_cuivre"]').click();
    await p.locator(".asc-toast").getByText(/demande le réseau/).waitFor();
    assert.equal(await p.locator("dialog[open]").count(), 0);
    assert.equal(await p.evaluate(() => window.at.purchases), 0);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

/* ---------------- 4. Coaching ---------------- */

const CO = "00000000-0000-4000-8000-000000000b41";
const athleteLink = { id: "link-me", athlete_id: CO, coach_id: "coach-x", coach_name: "Coach Nora", athlete_name: "Moi", since_date: "2026-10-01", accepted_at: "2026-10-01T12:00:00Z", revision: 1, sport: null, share_details: false, share_notes: false };
const coached = (i, paused = false) => ({ ...athleteLink, id: `coached-${i}`, coach_id: CO, athlete_id: `ath-${i}`, coach_name: "Moi", athlete_name: `Sportif ${i}`, paused });
async function coaching(snapshot, { width = 390 } = {}) {
  const f = await page(null, { width });
  const { page: p } = f;
  await p.route("**/js/app/coaching.js?*", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  await p.goto(BASE + "/coaching");
  await p.waitForFunction(() => window.TitanAdventure?.status === "ready");
  await p.evaluate((owner) => {
    window.state.user.id = owner;
    window.titanClient = { auth: { getSession: async () => ({ data: { session: { user: { id: owner }, access_token: "fixture" } } }) } };
  }, CO);
  f.calls = [];
  await p.route("**/rest/v1/rpc/titan_coach_portal", async (route) => {
    const { p_action: action } = route.request().postDataJSON();
    f.calls.push(action);
    const body = action === "snapshot" ? snapshot : action === "sessions" || action === "assignments" ? { revision: 1, total: 0, rows: [] } : {};
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) }).catch(() => {});
  });
  await p.addScriptTag({ path: ROOT + "/js/app/coaching.js" });
  await p.getByRole("tab", { name: "Mes suivis", exact: true }).waitFor();
  return f;
}

test("coaching: « Mes suivis » names the athlete's side; without an offer or anyone followed, the coach side is « accès limité » with its way out", async () => {
  const { page: p, context, errors, calls } = await coaching({ owner: CO, capacity: 3, plan: null, seatsUsed: 0, invites: [], links: [athleteLink] });
  try {
    assert.equal(await p.getByRole("tab", { name: "Je suis sportif" }).count(), 0);
    assert.equal(await p.getByRole("tab", { name: "Mes suivis", exact: true }).getAttribute("aria-selected"), "true");
    assert.equal(await p.locator("[data-co-limited]").count(), 0, "nothing about the coach side on the athlete's side");
    await p.getByRole("tab", { name: "J’accompagne", exact: true }).click();
    const limited = p.locator("[data-co-limited]");
    await limited.waitFor();
    assert.match(await limited.innerText(), /Accès limité[\s\S]*Accompagner un sportif[\s\S]*jusqu’à 3/);
    assert.equal(await limited.getByRole("link", { name: "Les offres Coach" }).getAttribute("href"), "/pour-les-coachs");
    // Nothing is taken away: the free invitation is one press away.
    await limited.getByRole("button", { name: "Accompagner un sportif" }).click();
    await p.waitForFunction(() => true);
    for (let i = 0; i < 100 && !calls.includes("invite"); i++) await p.waitForTimeout(20);
    assert.ok(calls.includes("invite"), "the invitation is asked to the server");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("coaching: an offer that ended pauses the follow-ups beyond the places, says that nothing is deleted, and gives the way out", async () => {
  const links = [athleteLink, coached(1), coached(2), coached(3), coached(4, true)];
  const { page: p, context, errors } = await coaching({ owner: CO, capacity: 3, plan: null, seatsUsed: 4, invites: [], links });
  try {
    await p.getByRole("tab", { name: "J’accompagne", exact: true }).click();
    const note = p.locator("[data-co-paused-offer]");
    await note.waitFor();
    assert.match(await note.innerText(), /1 suivi en pause\.[\s\S]*Sans offre Coach active, tu as 3 places[\s\S]*Rien n’est supprimé/);
    assert.equal(await note.getByRole("link", { name: "Voir les offres Coach" }).getAttribute("href"), "/pour-les-coachs");
    assert.equal(await p.locator("[data-co-limited]").count(), 0, "three active follow-ups: the coach side is active");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("coaching: an active offer is the coach side even before a first athlete; a proposal names its one recipient before sending", async () => {
  const withPlan = await coaching({ owner: CO, capacity: 5, plan: { plan: "coach", seats: 5, endsAt: null }, seatsUsed: 0, invites: [], links: [athleteLink] });
  try {
    await withPlan.page.getByRole("tab", { name: "J’accompagne", exact: true }).click();
    await withPlan.page.locator("[data-co-plan]").waitFor();
    assert.equal(await withPlan.page.locator("[data-co-limited], [data-co-paused-offer]").count(), 0);
    assert.deepEqual(withPlan.errors, []);
  } finally { await withPlan.context.close(); }
  const { page: p, context, errors } = await coaching({ owner: CO, capacity: 3, plan: null, seatsUsed: 1, invites: [], links: [athleteLink, coached(1)] });
  try {
    await p.getByRole("tab", { name: "J’accompagne", exact: true }).click();
    await p.locator("[data-propose]").click();
    const dialog = p.getByRole("dialog", { name: "Proposer une séance" });
    await dialog.waitFor();
    assert.equal(await dialog.locator("[data-co-recipient]").innerText(), "Destinataire : Sportif 1 uniquement. Personne d’autre ne la reçoit.");
    assert.equal(await dialog.locator('button[type="submit"]').innerText(), "Envoyer la proposition à Sportif 1");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
