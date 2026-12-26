// Admin dashboard reliability: an unknown figure is never shown as 0, a failed trend is not "seven empty days", and an expired session says so
// instead of showing zeros or a bare refusal. Driven in Chromium with a recording client (nothing real is reached).
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise((ok) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + "/")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

function installFake({ mode, gauge }) {
  const err = (message, code, status) => ({ data: null, error: { message, code, status } });
  const query = (table) => {
    const q = { select: () => q, gte: () => q, limit: () => q, eq: () => q, maybeSingle: async () => ({ data: null, error: null }),
      then: (ok) => ok(mode === "expired" ? err("JWT expired", "PGRST301", 401) : mode === "norpc" ? { data: null, error: { message: "denied", code: "42501" }, count: null } : { data: [], error: null, count: 3 }) };
    return q;
  };
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: "adm", email: "a@example.test" } }, error: null }), signOut: async () => ({ error: null }),
      getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
    from: query,
    rpc: async (name) => {
      if (name === "titan_admin_get_context_v1") return mode === "expired" ? err("JWT expired", "PGRST301", 401) : { data: { isAdmin: true, role: "admin" }, error: null };
      if (name === "titan_admin_dashboard_v1") return mode === "ok" ? { data: { users_total: 12, users_today: 0, users_week: 4 }, error: null } : err("boom", "XX000", 500);
      if (name === "titan_admin_first_weeks_v1") return mode === "ok" ? { data: { signups: Array.from({ length: 12 }, (_, i) => ({ week: new Date(Date.UTC(2026, 11, 21) - i * 7 * 864e5).toISOString().slice(0, 10), accounts: i ? 2 : 4, unconfirmed: i ? 0 : 1 })), activation: { accounts: 26, active: 8 }, first_session: { accounts: 8, median_hours: 0.5, after_24_hours: 2 }, comeback: { accounts: 7, back: 3 }, fourth_week: { accounts: 0, present: 0 }, regular: { accounts: 2 } }, error: null } : err("Could not find the function", "PGRST202", 404);
      if (name === "titan_admin_capacity_v1") return gauge ? { data: gauge, error: null } : err("Could not find the function", "PGRST202", 404);
      return err("unexpected " + name);
    },
  };
  Object.defineProperty(window, "waitForTitanSupabase", { configurable: true, get: () => async () => client, set() {} });
}
async function open(mode, gauge = null, viewport = { width: 1280, height: 900 }) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  const page = await context.newPage();
  await page.addInitScript(installFake, { mode, gauge });
  await page.goto(BASE + "/admin#dashboard", { waitUntil: "load" });
  return { page, context };
}
const card = (page, label) => page.locator(".stat-card", { hasText: label }).locator("strong");

test("dashboard: a real zero stays 0, a figure the server did not send is a dash", async () => {
  const { page, context } = await open("ok");
  try {
    await page.locator(".stat-card").first().waitFor();
    assert.equal(await card(page, "Utilisateurs total").innerText(), "12");
    assert.match(await page.locator(".stat-card", { hasText: "Utilisateurs total" }).innerText(), /Nouveaux aujourd hui: 0/, "a measured zero is still a zero");
    assert.equal(await card(page, "Concours").innerText(), "—", "not sent → unknown, not 0");
  } finally { await context.close(); }
});

test("R8: the first weeks in six figures, as counts out of a total; without the migration, the screen says so and invents nothing", async () => {
  const six = async (page) => (await page.locator("[data-first-weeks] .stat-card").evaluateAll((l) => l.map((e) => [...e.children].map((c) => c.textContent.replace(/[\u00a0\u202f]/g, " ")))));
  let { page, context } = await open("ok");
  try {
    await page.locator("[data-first-weeks] .stat-card").first().waitFor();
    assert.deepEqual(await six(page), [
      ["Séance dans les 7 jours", "8 sur 26", "Le chiffre principal. Comptes de plus de 7 jours"],
      ["Inscrits cette semaine", "4", "Adresse non confirmée : 1"],
      ["Délai avant la 1re séance", "0,5 h", "Médiane. Après 24 h ou plus : 2 sur 8"],
      ["Retour un autre jour", "3 sur 7", "Dans les 14 jours après la 1re séance"],
      ["Présents en semaine 4", "0 sur 0", "Séance entre le 21e et le 28e jour"],
      ["Réguliers cette semaine", "2", "Deux jours différents sur 7 jours"],
    ]);
    const weeks = page.locator(".chart-panel", { hasText: "Inscrits par semaine" }).locator(".mini-bar small");
    assert.equal(await weeks.count(), 12);
    assert.equal(await weeks.last().innerText(), "21/12", "the current week comes last");
  } finally { await context.close(); }
  ({ page, context } = await open("norpc"));
  try {
    await page.locator("p[data-first-weeks]").waitFor();
    assert.match(await page.locator("p[data-first-weeks]").innerText(), /migration 20261226080200 à appliquer/);
    assert.deepEqual(await six(page), []);
  } finally { await context.close(); }
});

// F4: the answer of public.titan_admin_capacity_v1, line by line (sql/tests/300_capacity_gauge.sql proves the figures).
const NOW = "2026-12-26T14:04:00Z", MB = 1024 ** 2;
const gauge = (changes = {}) => ({ version: 1, computedAt: NOW, lines: [
  { key: "database", state: "ok", bytes: 120 * MB, limit: 500 * MB, percent: 24, level: 0 },
  { key: "totals", state: "ok", lastRunAt: NOW, failed: 0, tookMs: 900, groups: 4, members: 12000 },
  { key: "risk", state: "ok", lastRunAt: NOW, waiting: 0, failed: 0 },
  { key: "sessions", state: "ok", sessions: 42000, bytesPerSession: 2700, receiptsPercent: 46, sessionsLeft: 147000, daysLeft: 400 },
  { key: "tasks", state: "ok", summaryAt: NOW, problems: [] },
].map((line) => ({ ...line, ...changes[line.key] })) });
const plain = (text) => text.replace(/[\u00a0\u202f]/g, " ");
const rows = (page) => page.locator("[data-gauge] .health-row").evaluateAll((l) => l.map((e) => ({ title: e.querySelector("strong").textContent, text: e.querySelector("p").textContent.replace(/[\u00a0\u202f]/g, " "), state: e.querySelector(".status-badge").textContent })));

test("F4: « Est-ce que tout tient ? » answers in five lines, and says what to do when something does not hold", async () => {
  let { page, context } = await open("ok", gauge());
  try {
    await page.locator("[data-gauge] .health-row").first().waitFor();
    const lines = await rows(page);
    assert.deepEqual(lines.map((l) => l.title), ["Place dans la base", "Totaux communs", "Analyse des séances", "Poids d’une séance", "Tâches automatiques"]);
    assert.ok(lines.every((l) => l.state === "Tient"), JSON.stringify(lines));
    assert.match(lines[0].text, /^120 Mo sur 500 Mo, soit 24 %\./);
    assert.match(lines[1].text, /4 grands groupes, 12 000 participations comptées/);
    assert.match(lines[2].text, /Tous les comptes ont été regardés/);
    assert.match(lines[3].text, /2,6 Ko, dont 46 % pour le reçu\. Encore 147 000 séances environ, soit 13 mois au rythme actuel/);
    assert.match(plain(await page.locator("[data-gauge-answer]").innerText()), /^Oui, tout tient/);
    const bar = page.locator("[data-gauge] [role=meter]");
    assert.equal(await bar.getAttribute("aria-valuenow"), "24");
    assert.equal(await bar.locator("i").count(), 3, "the three thresholds are drawn");
  } finally { await context.close(); }

  ({ page, context } = await open("ok", gauge({
    database: { state: "act", bytes: 440 * MB, percent: 88, level: 85 }, totals: { state: "act", failed: 1 }, risk: { state: "watch", waiting: 3643, failed: 2 },
    sessions: { state: "act", sessionsLeft: 22000, daysLeft: 21 }, tasks: { state: "act", problems: ["jobs_failed", "capacity", "un_code_nouveau"] } })));
  try {
    await page.locator("[data-gauge] .health-row").first().waitFor();
    const lines = await rows(page);
    assert.deepEqual(lines.map((l) => l.state), ["À faire", "À faire", "À surveiller", "À faire", "À faire"]);
    assert.match(lines[0].text, /Dernier seuil passé \(85 %\)/);
    assert.match(lines[1].text, /1 groupe en erreur/);
    assert.match(lines[2].text, /3 643 comptes attendent encore\. 2 comptes n’ont pas pu être lus/);
    assert.match(lines[3].text, /soit 21 jours au rythme actuel/);
    assert.match(lines[4].text, /une tâche planifiée a échoué/);
    assert.doesNotMatch(lines[4].text, /capacity|seuil/, "the room has its own line, it is not told twice");
    assert.match(lines[4].text, /un_code_nouveau/, "a code this screen does not know yet is shown, never hidden");
    assert.match(plain(await page.locator("[data-gauge-answer]").innerText()), /^Non\. 4 lignes demandent un geste/);
  } finally { await context.close(); }
});

test("F4: the gauge at the size of a phone; too little to measure, or nothing installed, is said and never replaced by a zero", async () => {
  const phone = { width: 375, height: 812 };
  let { page, context } = await open("ok", gauge({ database: { state: "watch", bytes: 360 * MB, percent: 72, level: 70 }, totals: { groups: 0, members: 0 }, sessions: { sessions: 300, bytesPerSession: null, receiptsPercent: null, sessionsLeft: null, daysLeft: null } }), phone);
  try {
    await page.locator("[data-gauge] .health-row").first().waitFor();
    const lines = await rows(page);
    assert.match(lines[0].text, /Deuxième seuil passé \(70 %\)/);
    assert.match(lines[1].text, /Aucun groupe de plus de 200 membres : tout est compté en direct/);
    assert.match(lines[3].text, /Trop tôt pour mesurer/);
    assert.match(plain(await page.locator("[data-gauge-answer]").innerText()), /^Oui, mais 1 ligne est à surveiller/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nothing goes past the edge");
  } finally { await context.close(); }
  ({ page, context } = await open("ok", null, phone));
  try {
    await page.locator("p[data-gauge]").waitFor();
    assert.match(await page.locator("p[data-gauge]").innerText(), /migration 20270105170700 à appliquer/);
    assert.equal(await page.locator("[data-gauge] .health-row").count(), 0);
  } finally { await context.close(); }
});

test("dashboard: when the summary is unavailable, what cannot be known is a dash, never a zero, and failed trends say so", async () => {
  const { page, context } = await open("norpc");
  try {
    await page.locator(".stat-card").first().waitFor();
    const values = await page.locator(".stat-card strong").allInnerTexts();
    assert.ok(values.length >= 10);
    assert.ok(values.every((v) => v === "—"), `every figure is unknown here: ${values.join(",")}`);
    assert.match(await page.locator(".chart-panel").first().innerText(), /Indisponible/);
    assert.equal(await page.locator(".mini-bar").count(), 0, "no invented empty bars");
  } finally { await context.close(); }
});

test("session expired: told plainly with a way back, no zeros, nothing shown as data", async () => {
  const { page, context } = await open("expired");
  try {
    await page.waitForFunction(() => /Session expirée/.test(document.body.innerText), null, { timeout: 8000 });
    assert.equal(await page.locator(".stat-card").count(), 0);
  } finally { await context.close(); }
});

test("F4: when a task has stopped, the gauge says so and nothing reassuring next to it; installed today, it waits for the night", async () => {
  const OLD = "2026-12-20T03:55:00Z";
  let { page, context } = await open("ok", gauge({ totals: { state: "act", lastRunAt: OLD }, risk: { state: "act", lastRunAt: OLD }, tasks: { state: "act", summaryAt: OLD } }));
  try {
    await page.locator("[data-gauge] .health-row").first().waitFor();
    const lines = await rows(page);
    assert.match(lines[1].text, /^4 grands groupes, 12 000 participations comptées\. Le calcul ne passe plus : ces totaux sont anciens\. Dernière passe/);
    assert.match(lines[2].text, /^L’analyse ne passe plus\. Dernière passe/);
    assert.match(lines[4].text, /^Le contrôle de chaque heure ne passe plus\. Dernier contrôle/);
    assert.doesNotMatch(lines.map((l) => l.text).join(" "), /Rien à signaler|Tous les comptes|tout est compté en direct/);
    assert.match(plain(await page.locator("[data-gauge-answer]").innerText()), /^Non\. 3 lignes demandent un geste/);
  } finally { await context.close(); }
  ({ page, context } = await open("ok", gauge({ risk: { lastRunAt: null, failed: 0 } })));
  try {
    await page.locator("[data-gauge] .health-row").first().waitFor();
    assert.match((await rows(page))[2].text, /^La première analyse passe cette nuit\. Aucune passe pour l’instant/);
    assert.match(plain(await page.locator("[data-gauge-answer]").innerText()), /^Oui, tout tient/);
  } finally { await context.close(); }
});
