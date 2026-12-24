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

/* 1. Aventure : tests/e2e/aventure-etats.e2e.mjs depuis HUMAN DESIGN III (lot L5). */

/* ---------------- 2. Communauté : tests/e2e/communaute.e2e.mjs et communaute-attente.e2e.mjs (lot L6) ---------------- */

/* 3. Atelier : devenu Personnaliser (L7), ces essais sont dans personnaliser.e2e.mjs et personnaliser-compte.e2e.mjs. */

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
  await p.getByRole("tab", { name: "Mon coach", exact: true }).waitFor();
  return f;
}

test("coaching: « Mon coach » names the athlete's side; without an offer or anyone followed, the coach side is « accès limité » with its way out", async () => {
  const { page: p, context, errors, calls } = await coaching({ owner: CO, capacity: 3, plan: null, seatsUsed: 0, invites: [], links: [athleteLink] });
  try {
    assert.equal(await p.getByRole("tab", { name: "Je suis sportif" }).count(), 0);
    assert.equal(await p.getByRole("tab", { name: "Mon coach", exact: true }).getAttribute("aria-selected"), "true");
    assert.equal(await p.locator("[data-co-limited]").count(), 0, "nothing about the coach side on the athlete's side");
    await p.getByRole("tab", { name: "Espace coach", exact: true }).click();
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
    await p.getByRole("tab", { name: "Espace coach", exact: true }).click();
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
    await withPlan.page.getByRole("tab", { name: "Espace coach", exact: true }).click();
    await withPlan.page.locator("[data-co-plan]").waitFor();
    assert.equal(await withPlan.page.locator("[data-co-limited], [data-co-paused-offer]").count(), 0);
    assert.deepEqual(withPlan.errors, []);
  } finally { await withPlan.context.close(); }
  const { page: p, context, errors } = await coaching({ owner: CO, capacity: 3, plan: null, seatsUsed: 1, invites: [], links: [athleteLink, coached(1)] });
  try {
    await p.getByRole("tab", { name: "Espace coach", exact: true }).click();
    await p.locator("[data-propose]").click();
    const dialog = p.getByRole("dialog", { name: "Proposer une séance" });
    await dialog.waitFor();
    assert.equal(await dialog.locator("[data-co-recipient]").innerText(), "Destinataire : Sportif 1 uniquement. Personne d’autre ne la reçoit.");
    assert.equal(await dialog.locator('button[type="submit"]').innerText(), "Envoyer la proposition à Sportif 1");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
