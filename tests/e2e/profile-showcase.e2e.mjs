// SHOP06: wear an earned title from Profil; the server (mocked here with the same RPC contract) decides what is earned.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise(resolve => {
    const probe = createServer();
    probe.listen(0, () => { const port = probe.address().port; probe.close(() => resolve(port)); });
  });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let attempt = 0; attempt < 50; attempt++) {
    try { if ((await fetch(BASE + "/")).ok) { ready = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, "local athlete server started");
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });
async function newPage(width = 390) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  const page = await context.newPage();
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  return { context, page, errors };
}
const OWNER = "00000000-0000-4000-8000-000000000322";

async function profilePage({ sources = [], garminStatus, chemin = "/profile" } = {}) {
  const f = await newPage(), { page } = f;
  await page.goto(BASE + chemin, { waitUntil: "load" });
  await page.waitForFunction(() => window.TitanAdventure?.status === "ready");
  await page.evaluate(({ owner, sources, garminStatus }) => {
    window.garminStatus = garminStatus;
    window.sourceCalls = [];
    window.sourceRows = sources;
    const realFetch = window.fetch.bind(window);
    window.fetch = (input, init) => { if (String(input).includes("/.netlify/functions/garmin")) window.recordOrder?.(`garmin:${init?.method}:${init?.headers?.Authorization}`); return realFetch(input, init); };
    window.showcaseCalls = [];
    window.showcaseKeys = [];
    const client = window.titanClient;
    client.auth.getSession = async () => ({ data: { session: { user: { id: owner }, access_token: "synthetic-showcase-token" } }, error: null });
    client.rpc = (name, args = {}) => {
      const run = () => {
        if (name === "titan_public_card_settings") return { data: { enabled: false, slug: "abcdefghij", show: { titles: true } }, error: null };
        if (name === "titan_expedition_titles") return { data: [{ id: "automne-2026", title: "Passe-brume", expedition: "La traversée des brumes", ended_at: "2026-11-16" }], error: null };
        if (name === "titan_displayed_title") return { data: { key: null, label: null }, error: null };
        if (name === "delete_own_account") { window.recordOrder?.("delete_own_account"); return { data: { userId: owner, deleted: { auth_users: 1 } }, error: null }; }
        if (name === "titan_sources_v1") return { data: window.sourceRows, error: null };
        if (name === "titan_garmin_status_v1") return window.garminStatus === undefined ? { data: null, error: { code: "PGRST202", message: "Could not find the function" } } : { data: { linked: window.garminStatus }, error: null };
        if (name === "titan_set_source_consent_v1") { window.sourceCalls.push([name, args]); window.sourceRows = window.sourceRows.map(x => ({ ...x, granted: false })); return { data: {}, error: null }; }
        if (name === "titan_archive_imported_v1") { window.sourceCalls.push([name, args]); window.sourceRows = window.sourceRows.map(x => ({ ...x, imported: 0 })); return { data: 4, error: null }; }
        if (name === "titan_showcase_v1") return { data: window.showcaseKeys.map(key => ({ key, label: key === "exp:automne-2026" ? "Passe-brume" : null })), error: null };
        if (name === "titan_set_showcase_v1") {
          window.showcaseCalls.push(args.p_keys);
          if (args.p_keys.includes("chapter:aube:2")) return { data: null, error: { code: "42501", message: "NOT_EARNED" } };
          window.showcaseKeys = args.p_keys;
          return { data: window.showcaseKeys.map(key => ({ key, label: key === "exp:automne-2026" ? "Passe-brume" : null })), error: null };
        }
        return { data: null, error: { code: "PGRST202", message: "Could not find" } };
      };
      const result = Promise.resolve(run());
      result.setHeader = () => result;
      return result;
    };
    window.state.user.id = owner;
    const rewards = [["aube", 1], ["aube", 2], ["forge", 1]].map(([world, chapter]) => ({ world, chapter, earned_at: "2026-10-01T10:00:00Z" }));
    const snapshot = { ...window.TitanAdventure.snapshot, owner, rewards };
    window.TitanAdventure = { snapshot, status: "ready", refresh: async () => snapshot };
    dispatchEvent(new CustomEvent("titan:history-updated"));
  }, { owner: OWNER, sources, garminStatus });
  if (chemin === "/profile") await page.locator('[data-profile-group="identity"] > summary').click();
  return f;
}
/** L1: the sources left the Profil for Réglages, in a sheet of their own. */
async function settingsPage(options) {
  const f = await profilePage({ ...options, chemin: "/reglages" });
  await f.page.locator('[data-reglage="sources"]').click();
  await f.page.locator("dialog[open]").waitFor();
  return f;
}

test("showcase: up to three earned distinctions are chosen, the fourth waits, and a removal frees a place", async () => {
  const { page, context, errors } = await profilePage();
  try {
    const block = page.locator("[data-showcase-block]");
    await block.waitFor();
    assert.match(await block.innerText(), /0 sur 3/);
    const toggles = block.locator("[data-showcase-toggle]");
    assert.equal(await toggles.count(), 4, "three insignias and one expedition title");
    for (const key of ["chapter:aube:1", "exp:automne-2026", "chapter:forge:1"]) {
      await block.locator(`[data-showcase-toggle="${key}"]`).click();
      await page.waitForFunction(k => window.showcaseKeys.includes(k), key);
    }
    assert.deepEqual(await page.evaluate(() => window.showcaseKeys), ["chapter:aube:1", "exp:automne-2026", "chapter:forge:1"], "chosen order kept");
    assert.match(await block.innerText(), /3 sur 3/);
    assert.equal(await block.locator('[data-showcase-toggle="chapter:aube:2"]').isDisabled(), true, "a fourth cannot be added");
    assert.equal(await block.locator('[data-showcase-toggle="exp:automne-2026"]').getAttribute("aria-pressed"), "true");
    await block.locator('[data-showcase-toggle="exp:automne-2026"]').click();
    await page.waitForFunction(() => window.showcaseKeys.length === 2);
    assert.equal(await block.locator('[data-showcase-toggle="chapter:aube:2"]').isDisabled(), false, "a place is free again");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("showcase: a refusal from the server changes nothing and says so", async () => {
  const { page, context, errors } = await profilePage();
  try {
    const block = page.locator("[data-showcase-block]");
    await block.waitFor();
    await block.locator('[data-showcase-toggle="chapter:aube:2"]').click();
    await page.waitForFunction(() => window.showcaseCalls.length === 1);
    assert.deepEqual(await page.evaluate(() => window.showcaseKeys), []);
    assert.equal(await block.locator('[data-showcase-toggle="chapter:aube:2"]').getAttribute("aria-pressed"), "false");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

async function athletePage(showcase) {
  const f = await newPage(), { page } = f;
  await page.route("**/js/app/athlete.js?*", r => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.goto(BASE + "/u/abcd123456", { waitUntil: "load" });
  await page.evaluate(showcase => {
    window.titanClient = { rpc: name => {
      if (name === "titan_public_card") return Promise.resolve({ data: { name: "Athlète test", avatar: "scout", sports: [], titles: [] } });
      if (name === "titan_public_card_title") return Promise.resolve({ data: { key: null, label: null } });
      if (name === "titan_public_card_showcase") return showcase === "throw" ? (() => { throw Error("Network failed"); })() : Promise.resolve(showcase === "missing" ? { error: { code: "PGRST202" } } : { data: showcase });
      throw Error("unexpected athlete RPC");
    } };
  }, showcase);
  await page.addScriptTag({ path: ROOT + "/js/app/athlete.js" });
  await page.waitForFunction(() => document.querySelector("#athlete").getAttribute("aria-busy") === "false");
  return f;
}

test("showcase: the public card shows the chosen distinctions under the name", async () => {
  const { page, context, errors } = await athletePage([{ key: "exp:automne-2026", label: "Passe-brume" }, { key: "chapter:aube:1", label: null }]);
  try {
    const list = page.locator("[data-pf-showcase]");
    await list.waitFor();
    assert.equal(await list.locator("li").count(), 2);
    assert.match(await list.innerText(), /Passe-brume/);
    assert.equal(await page.locator("#athlete h1 + [data-pf-showcase]").count(), 1);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("showcase: nothing, an older server or a failed read leaves a complete card", async () => {
  for (const showcase of [[], "missing", "throw", [{ key: "Champion", label: null }]]) {
    const { page, context, errors } = await athletePage(showcase);
    try {
      assert.match(await page.locator("#athlete h1").innerText(), /Athlète test/);
      await page.waitForTimeout(150);
      assert.equal(await page.locator("[data-pf-showcase]").count(), 0);
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  }
});

test("sources: an account without a connected source reads it, on the row and in the sheet", async () => {
  const { page, context, errors } = await settingsPage();
  try {
    await page.locator("[data-sources-block]").waitFor();
    assert.match(await page.locator("[data-sources-block]").innerText(), /Aucune source n’est reliée/);
    assert.match(await page.locator('[data-reglage="sources"]').innerText(), /Aucune/);
    assert.equal(await page.locator("[data-source]").count(), 0);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("sources: an allowed source can be stopped, and what it brought can be archived", async () => {
  const row = { source: "health_connect", granted: true, granted_at: "2026-10-20T10:00:00Z", revoked_at: null, imported: 4, linked: 1 };
  const { page, context, errors } = await settingsPage({ sources: [row] });
  try {
    const block = page.locator("[data-sources-block]");
    await block.waitFor();
    const text = await block.innerText();
    assert.match(text, /Santé Connect/);
    assert.match(text, /Autorisée/);
    assert.match(text, /4\s+séances reçues/);
    await block.locator("[data-source-revoke]").click();
    // V1.6.5: the withdrawal says what stops and what stays, then asks for confirmation.
    await page.locator("dialog[open] [data-ok]").click();
    await page.waitForFunction(() => window.sourceCalls.length === 1);
    assert.deepEqual(await page.evaluate(() => window.sourceCalls[0]), ["titan_set_source_consent_v1", { p_source: "health_connect", p_granted: false }]);
    await block.locator('[data-source="health_connect"][data-source-state="withdrawn"]').waitFor();
    assert.match(await block.innerText(), /Retirée/);
    assert.equal(await block.locator("[data-source-revoke]").count(), 0, "already stopped");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("garmin return: each result is said once in words and the address is cleaned", async () => {
  for (const [status, text] of [["ok", /confirmation requise/], ["refused", /Liaison annulée/], ["permission", /Accès aux activités manquant/], ["conflict", /déjà relié/], ["consent", /Autorise d’abord/], ["error", /Liaison impossible/], ["unknown-value", /Liaison impossible/]]) {
    const f = await newPage(), { page, context, errors } = f;
    try {
      await page.goto(BASE + `/profile?garmin=${status}`, { waitUntil: "load" });
      await page.waitForFunction(() => window.TitanAdventure?.status === "ready");
      await page.locator(".asc-toast, [role=status]").filter({ hasText: text }).first().waitFor({ timeout: 8000 });
      assert.equal(new URL(page.url()).pathname, "/reglages", "the old return address leads to Réglages");
      assert.equal(new URL(page.url()).search, "", "the address is cleaned");
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  }
});

test("account deletion: a Garmin link is withdrawn first, best effort, and a failure never blocks the deletion", async () => {
  for (const garminStatus of [200, 503]) {
    const row = { source: "garmin", granted: true, granted_at: "2026-10-20T10:00:00Z", revoked_at: null, imported: 1, linked: 0 };
    const { page, context, errors } = await settingsPage({ sources: [row] });
    const order = [];
    await page.exposeFunction("recordOrder", name => order.push(name));
    try {
      await page.route("**/.netlify/functions/garmin*", route => route.fulfill({ status: garminStatus, contentType: "application/json", body: "{}" }));
      await page.locator("[data-sources-block]").waitFor();
      await page.locator("dialog[open] [data-fermer], dialog[open] [data-close]").first().click();
      await page.locator('[data-reglage="supprimer"]').click();
      await page.locator('dialog[open] [name="confirm"]').fill("SUPPRIMER");
      await page.locator('dialog[open] [type="submit"]').click();
      await page.waitForURL(BASE + "/");
      assert.deepEqual(order, ["garmin:POST:Bearer synthetic-showcase-token", "delete_own_account"], `Garmin was asked once, with the player's own session, before the account was deleted (Garmin answered ${garminStatus})`);
    } finally { await context.close(); }
  }
  // Without a Garmin link nothing is asked of Garmin.
  const { page, context } = await profilePage({ sources: [], chemin: "/reglages" });
  const order = [];
  await page.exposeFunction("recordOrder", name => order.push(name));
  try {
    await page.locator('[data-reglage="supprimer"]').click();
    await page.locator('dialog[open] [name="confirm"]').fill("SUPPRIMER");
    await page.locator('dialog[open] [type="submit"]').click();
    await page.waitForURL(BASE + "/");
    assert.deepEqual(order, ["delete_own_account"], "nothing is asked of Garmin");
  } finally { await context.close(); }
});

async function withFlag(flag, sources = [], garminStatus, dailies = false) {
  const f = await settingsPage({ sources, garminStatus });
  const { page } = f;
  await page.evaluate(({ flag, dailies }) => {
    const flags = { "screens.garmin": flag, "screens.garmin_dailies": dailies };
    window.titanFlags = { enabled: (key, fallback) => flags[key] ?? fallback };
    window.garminCalls = [];
    const rpc = window.titanClient.rpc;
    window.titanClient.rpc = (name, args = {}) => { if (name === "titan_set_source_consent_v1") window.garminCalls.push(`rpc:${name}:${args.p_source}:${args.p_granted}`); return rpc(name, args); };
    dispatchEvent(new CustomEvent("titan:history-updated"));
  }, { flag, dailies });
  return f;
}

test("garmin Dailies: an activity link can explicitly add steps without regranting activity access", async () => {
  const row = { source: "garmin", granted: true, granted_at: "2026-11-03T14:33:00Z", imported: 1 };
  const { page, context, errors } = await withFlag(true, [row], true, true);
  const requests = [];
  try {
    await page.route("**/.netlify/functions/garmin*", route => {
      requests.push(route.request().url().split("?")[1]);
      return route.fulfill({ status: 503, body: "" });
    });
    const button = page.getByRole("button", { name: "Autoriser les pas Garmin" });
    await button.waitFor({ timeout: 3000 });
    assert.match(await page.locator("[data-garmin-block]").innerText(), /total de pas par jour/);
    await button.click();
    await page.locator(".asc-toast, [role=status]").filter({ hasText: /Garmin n’est pas disponible/ }).first().waitFor();
    assert.deepEqual(requests, ["action=start&dailies=1"]);
    assert.deepEqual(await page.evaluate(() => window.garminCalls), []);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("garmin connect: hidden while the server flag is off, nothing is sent", async () => {
  const { page, context, errors } = await withFlag(false);
  try {
    await page.locator("[data-sources-block]").waitFor();
    await page.waitForTimeout(300);
    assert.equal(await page.locator("[data-garmin-block]").count(), 0);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("garmin connect: with the flag on, consent first, then the server's consent address opens; an unavailable server says so and changes nothing", async () => {
  const { page, context, errors } = await withFlag(true);
  const calls = [];
  try {
    await page.route("https://garmin.example.test/**", route => route.fulfill({ status: 200, contentType: "text/html", body: "<title>garmin</title>" }));
    await page.route("**/.netlify/functions/garmin*", route => { calls.push(route.request().url() + "|" + route.request().headers().authorization); return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ url: "https://garmin.example.test/authorize?state=x" }) }); });
    const button = page.locator("[data-garmin-connect]");
    await button.waitFor();
    assert.match(await page.locator("[data-garmin-block]").innerText(), /Tu peux tout retirer ici/);
    await button.click();
    await page.waitForURL(/garmin\.example\.test\/authorize/);
    assert.deepEqual(calls, [`${BASE}/.netlify/functions/garmin?action=start|Bearer synthetic-showcase-token`]);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
  for (const answer of [{ status: 503, body: "" }, { status: 200, body: JSON.stringify({ url: "javascript:alert(1)" }) }, { status: 200, body: "not json" }]) {
    const f = await withFlag(true), p = f.page;
    try {
      await p.route("**/.netlify/functions/garmin*", route => route.fulfill({ status: answer.status, contentType: "application/json", body: answer.body }));
      await p.locator("[data-garmin-connect]").click();
      await p.locator(".asc-toast, [role=status]").filter({ hasText: /Garmin n’est pas disponible/ }).first().waitFor({ timeout: 8000 });
      assert.match(p.url(), /\/reglages/, "the player stays on Réglages");
      assert.equal(await p.locator("[data-garmin-connect]").isDisabled(), false, "and can try again");
    } finally { await f.context.close(); }
  }
});

test("garmin connect: once linked, the button gives way to the source line, and leaving goes through the server first", async () => {
  const row = { source: "garmin", granted: true, granted_at: "2026-10-20T10:00:00Z", revoked_at: null, imported: 2, linked: 0 };
  const { page, context, errors } = await withFlag(true, [row]);
  const calls = [];
  try {
    await page.route("**/.netlify/functions/garmin*", route => { calls.push(route.request().url().split("?")[1] + "|" + route.request().headers().authorization); return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ linked: false, provider: "withdrawn" }) }); });
    const block = page.locator("[data-sources-block]");
    await block.waitFor();
    assert.equal(await page.locator("[data-garmin-connect]").count(), 0);
    assert.match(await block.innerText(), /Garmin[\s\S]*Autorisée/);
    await block.locator("[data-source-revoke=garmin]").click();
    // V1.6.5: the withdrawal says what stops and what stays, then asks for confirmation.
    await page.locator("dialog[open] [data-ok]").click();
    await page.waitForFunction(() => window.sourceCalls.length === 1);
    assert.deepEqual(calls, ["action=disconnect|Bearer synthetic-showcase-token"]);
    assert.deepEqual(await page.evaluate(() => window.sourceCalls[0]), ["titan_set_source_consent_v1", { p_source: "garmin", p_granted: false }]);
    const notice = page.locator('[data-garmin-withdrawal="withdrawn"]');
    await notice.waitFor();
    assert.match(await notice.innerText(), /TITAN est retiré de ton compte Garmin/);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

// The link and the tokens are removed on TITAN's side whatever Garmin answers: when Garmin did not confirm, TITAN cannot retry, so the
// player is told to finish the withdrawal in Garmin Connect (lot 2, « Garmin · déconnexion depuis TITAN »).
for (const [label, answer] of [["refused", { status: 200, body: JSON.stringify({ linked: false, provider: "refused" }) }], ["unavailable", { status: 200, body: JSON.stringify({ linked: false, provider: "unavailable" }) }], ["no answer", { status: 503, body: "" }]]) {
  test(`garmin disconnect: Garmin did not confirm (${label}), Réglages says what is left to do`, async () => {
    const row = { source: "garmin", granted: true, granted_at: "2026-10-20T10:00:00Z", revoked_at: null, imported: 2, linked: 0 };
    const { page, context, errors } = await withFlag(true, [row]);
    try {
      await page.route("**/.netlify/functions/garmin*", route => route.fulfill({ status: answer.status, contentType: "application/json", body: answer.body }));
      const block = page.locator("[data-sources-block]");
      await block.waitFor();
      await block.locator("[data-source-revoke=garmin]").click();
      // V1.6.5: the withdrawal says what stops and what stays, then asks for confirmation.
      await page.locator("dialog[open] [data-ok]").click();
      await page.waitForFunction(() => window.sourceCalls.length === 1);
      assert.deepEqual(await page.evaluate(() => window.sourceCalls[0]), ["titan_set_source_consent_v1", { p_source: "garmin", p_granted: false }], "the consent is withdrawn in TITAN in any case");
      const notice = page.locator("[data-garmin-withdrawal]");
      await notice.waitFor();
      assert.notEqual(await notice.getAttribute("data-garmin-withdrawal"), "withdrawn");
      assert.equal(await notice.getAttribute("role"), "status");
      assert.match(await notice.innerText(), /Garmin n’a pas confirmé le retrait/);
      assert.match(await notice.innerText(), /Garmin Connect/);
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });
}


test("garmin connect: authorised but never linked (the player left the Garmin screen), the button stays offered and the source line says so", async () => {
  const row = { source: "garmin", granted: true, granted_at: "2026-11-03T14:33:00Z", revoked_at: null, imported: 0, linked: 0 };
  const { page, context, errors } = await withFlag(true, [row], false);
  try {
    const block = page.locator("[data-sources-block]");
    await block.waitFor();
    await page.locator("[data-garmin-connect]").waitFor({ timeout: 8000 });
    assert.match(await block.innerText(), /La liaison avec Garmin n’est pas terminée/);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("garmin connect: linked (status answers linked), the button gives way to the source line", async () => {
  const row = { source: "garmin", granted: true, granted_at: "2026-11-03T14:33:00Z", revoked_at: null, imported: 1, linked: 0 };
  const { page, context, errors } = await withFlag(true, [row], true);
  try {
    await page.locator("[data-sources-block]").waitFor();
    assert.equal(await page.locator("[data-garmin-connect]").count(), 0);
    assert.doesNotMatch(await page.locator("[data-sources-block]").innerText(), /n’est pas terminée/);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
