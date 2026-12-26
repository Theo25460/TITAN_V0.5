// Real weekly recap with synthetic local history; no production accounts or external requests.
import assert from "node:assert/strict";
import { plat } from "./_seance.mjs";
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
  assert.ok(ready, "local week server started");
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });
async function newPage(width = 360, timezoneId = "Europe/Paris") {
  const context = await browser.newContext({ viewport: { width, height: 900 }, timezoneId, serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  const page = await context.newPage();
  return { context, page };
}


async function monthPage(width = 360) {
  const fixture = await newPage(width, "UTC"), { page } = fixture;
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  await page.clock.setFixedTime(new Date("2026-10-17T12:00:00Z"));
  await page.goto(BASE + "/stats");
  await page.waitForFunction(() => window.TitanAdventure?.status === "ready" && window.TitanAdventure.snapshot?.owner === window.state.user.id);
  await page.evaluate(() => {
    window.state.history = [
      { id: "m1", sport: "running", date: "2026-09-03T12:00:00Z", val: 10, unit: "km", details: { duration: 60 } },
      { id: "m2", sport: "yoga", date: "2026-09-20T12:00:00Z", val: 45, unit: "min", details: { duration: 45 } },
      { id: "c1", sport: "running", date: "2026-10-05T12:00:00Z", val: 12, unit: "km", details: { duration: 70 } },
      { id: "c2", sport: "yoga", date: "2026-10-12T12:00:00Z", val: 30, unit: "min", details: {} },
    ];
    window.dispatchEvent(new Event("titan:history-updated"));
  });
  await page.locator("[data-partager]").click();
  const f = page.locator("dialog[open]");
  await f.waitFor();
  return { ...fixture, f, errors };
}
const dit = async (f) => plat(await f.innerText()).replace(/\s+/g, " ");
const focus = (page) => page.evaluate(() => { const a = document.activeElement; return a?.dataset.vue || a?.getAttribute("aria-label"); });

test("le mois : ses chiffres, chaque sport avec son unité, ses records, et le mois d'avant", async () => {
  const { page, f, context, errors } = await monthPage();
  try {
    await f.getByRole("tab", { name: "Mois" }).click();
    assert.equal(await focus(page), "month");
    let texte = await dit(f);
    assert.match(texte, /octobre 2026/i);
    assert.match(texte, /2 ?séances 2 ?jours actifs/);
    assert.match(texte, /Course[^0-9]*1 séance ?12 km/);
    assert.match(texte, /Yoga ?1 séance ?30 min/, "le yoga garde des minutes, jamais des kilomètres");
    assert.match(texte, /1 record battu ?Plus longue distance ?Course à pied ?12 km/, "12 km dépassent les 10 km de septembre");
    assert.equal(await f.getByRole("button", { name: "Période suivante" }).count(), 0, "rien après le mois en cours");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await f.getByRole("button", { name: "Période précédente" }).click();
    texte = await dit(f);
    assert.match(texte, /septembre 2026/i);
    assert.match(texte, /Course[^0-9]*1 séance ?10 km/);
    assert.match(texte, /\d premiers? repères?/, "les premières séances du carnet posent des repères");
    assert.doesNotMatch(texte, /records? battus?/, "un premier repère n'a rien battu");
    assert.equal(await focus(page), "Période précédente", "le clavier peut continuer à remonter");
    assert.equal(await f.getByRole("link", { name: "Voir les 2 séances" }).getAttribute("href"), "/journal?du=2026-09-01&au=2026-09-30");
    // Le retour au mois en cours enlève la flèche : le focus va à celle qui reste.
    await f.getByRole("button", { name: "Période suivante" }).click();
    assert.equal(await focus(page), "Période précédente");
    // Le carnet se met à jour derrière la feuille : elle reste ouverte, le focus aussi.
    await page.evaluate(() => { window.dispatchEvent(new Event("titan:history-updated")); return new Promise((fin) => requestAnimationFrame(() => requestAnimationFrame(() => fin()))); });
    assert.equal(await focus(page), "Période précédente");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("l'année : en cours, puis une année sans séance ; l'image porte la période choisie", async () => {
  const { page, f, context, errors } = await monthPage();
  try {
    await f.getByRole("tab", { name: "Année" }).click();
    let texte = await dit(f);
    assert.match(texte, /2026/);
    assert.match(texte, /4 ?séances 4 ?jours actifs/);
    await f.getByRole("button", { name: "Période précédente" }).click();
    texte = await dit(f);
    assert.match(texte, /2025/);
    assert.match(texte, /Aucune séance sur cette période\./);
    await f.getByRole("tab", { name: "Mois" }).click();
    await f.getByRole("button", { name: "Partager l’image" }).click();
    await page.getByRole("dialog", { name: "Image à partager", exact: true }).waitFor();
    await page.waitForFunction(() => document.querySelector(".cd-preview img")?.src.startsWith("data:image/png"));
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
