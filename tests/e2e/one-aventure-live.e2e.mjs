// TITAN ONE « Signature », lot Aventure / TITAN LIVE / moments: the compositions that the redesign added, held by what a person does
// with them. Aventure reads in one screen (destinations, the world as a scene, the mission, then one view at a time); TITAN LIVE tells its
// three intents apart and stays dark while a session runs; a new level, a record and a closed world are short scenes of confirmed facts.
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

const fresh = (width = 390, extra = {}) => browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: "block", ...extra }).then(async (c) => {
  await c.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  await c.addInitScript(() => localStorage.setItem("titan_first_run_guide_v2", "done"));
  return c;
});
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test("aventure: the map edge to edge, one mission on its foot, the notebook and the worlds one press away", async () => {
  const context = await fresh();
  try {
    const page = await context.newPage();
    const errors = []; page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(BASE + "/adventure");
    await page.waitForFunction(() => window.TitanAdventure?.status === "ready");
    // Nothing to start: the first world leaves by itself, and the mission says what the next session does.
    await page.locator('[data-mission="depart"]').waitFor();
    assert.equal(await page.locator("[data-start], [data-depart]").count(), 0);

    // The map is seen first and runs edge to edge; the mission stands on its foot, its action on the first screen.
    const [carte, mission, bouton] = await Promise.all(["[data-carte]", "[data-mission]", "[data-mission] .bt.s"].map((x) => page.locator(x).first().boundingBox()));
    assert.equal(Math.round(carte.width), 390, "the scene runs edge to edge on a phone");
    assert.ok(carte.y < mission.y && mission.y < carte.y + carte.height, "the mission sits on the foot of the scene");
    assert.ok(bouton.y + bouton.height < 844 - 56, "the action of the mission is on the first screen");
    assert.equal(await page.locator("[data-carte] li").count(), 9);
    for (const { width, height } of await page.locator("[data-balise]").evaluateAll((l) => l.map((x) => x.getBoundingClientRect().toJSON()))) assert.ok(width >= 44 && height >= 44, "a beacon is a 44 px target");

    // One mark a day of the target, none lit before a session.
    const target = await page.evaluate(() => window.TitanAdventure.snapshot.campaigns.find((c) => c.id === "aube").target);
    assert.equal(await page.locator(".cr-segments i").count(), target);
    assert.equal(await page.locator(".cr-segments i.fait").count(), 0);

    // The four worlds, by the keyboard; the choice keeps its place in the address.
    await page.locator('[data-ouvrir="mondes"]').focus();
    await page.keyboard.press("Enter");
    const mondes = page.locator('dialog[open] [data-monde]');
    assert.equal(await mondes.count(), 4);
    await page.locator('dialog[open] [data-monde="marees"]').click();
    await page.waitForFunction(() => new URLSearchParams(location.search).get("world") === "marees");
    assert.equal(await page.locator("main h1").innerText(), "L’archipel des Marées");

    // The Carnet is a page: its address, the way back, nothing sealed before the nine beacons.
    await page.locator('[data-vers="carnet"]').click();
    await page.locator("[data-recit]").first().waitFor();
    assert.equal(new URL(page.url()).hash, "#carnet");
    assert.equal(await page.locator("[data-recit]").count() >= 1, true);
    assert.equal(await page.locator(".cr-sceau").count(), 0);
    await page.goBack();
    await page.locator("[data-mission]").waitFor();
    assert.equal(new URL(page.url()).hash, "");

    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 800 });
      assert.equal(await noOverflow(page), true, `no horizontal scroll at ${width}`);
    }
    // Wide screen: the map fills the height, the mission stands on its right and hides no beacon.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(200);
    const [wideMap, wideMission] = await Promise.all([page.locator("[data-carte]").boundingBox(), page.locator("[data-mission]").boundingBox()]);
    assert.equal(wideMap.height, 900, "the scene takes the whole height");
    assert.ok(wideMission.x > wideMap.x + wideMap.width / 2, "the mission stands on the right");
    const caches = await page.locator("[data-balise]").evaluateAll((l, m) => l.filter((e) => { const r = e.getBoundingClientRect(); return r.right > m.x && r.left < m.x + m.width && r.bottom > m.y && r.top < m.y + m.height; }).length, wideMission);
    assert.equal(caches, 0, "no beacon under the mission");
    assert.equal(await noOverflow(page), true);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("aventure: a world walked to its end seals its notebook, and its last beacon is a scene of confirmed facts", async () => {
  const context = await fresh(390, { reducedMotion: "reduce" });
  try {
    const page = await context.newPage();
    const errors = []; page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(BASE + "/adventure");
    await page.waitForFunction(() => window.TitanAdventure?.status === "ready");
    await page.locator('[data-mission="depart"]').waitFor();
    await page.evaluate(async () => {
      const id = window.state.user.id;
      const rewards = Array.from({ length: 9 }, (_, i) => ({ world: "aube", chapter: i + 1, earned_at: "2026-10-02T12:00:00Z", source_ids: [] }));
      localStorage.setItem("titan_adventure_v1:" + id, JSON.stringify({ owner: id, revision: 1, selected_world: "aube", rewards, campaigns: [{ id: "aube", chapter: 10, route: "rhythm", started_at: "2026-10-01T00:00:00Z" }] }));
      await window.TitanAdventure.refresh({ force: true });
    });
    await page.locator('[data-mission="fini"]').waitFor();
    assert.match(await page.locator("[data-mission]").innerText(), /Neuf balises allumées/);
    assert.match(await page.locator("[data-compte]").innerText(), /9\sbalises sur\s9/);
    assert.equal(await page.locator('[data-etat="allumee"]').count(), 9);
    assert.equal(await page.locator("[data-carte] svg path.fait").count(), 8, "the whole trail is inked");
    // The notebook of the closed world: its seal, its ending, its nine stories.
    await page.locator('[data-vers="carnet"]').click();
    await page.locator('[data-recit="aube"]').click();
    const recit = page.locator('dialog[open][data-feuille="recit"]');
    await recit.locator(".cr-sceau").waitFor();
    assert.match(await recit.locator(".cr-sceau img").getAttribute("src"), /\/assets\/insignes\/[a-z]+-9-256\.webp$/);
    assert.match(await recit.locator(".cr-sceau").innerText(), /tu as construit un rythme qui t’appartient/);
    assert.equal(await recit.locator("[data-histoire]").count(), 9);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille") && !history.state?.titanCouche);

    // The ninth beacon closes the world: its ending, its badge, no « next beacon ». Reduced motion: the final frame at once.
    const moment = page.locator('[data-test="balise"][open]');
    await page.evaluate(() => window.TitanAdventureMoment.celebrate("aube", 9));
    await moment.waitFor();
    assert.match(await moment.innerText(), /^Balise\s9\sallumée[\s\S]*La vallée de l’Aube\s: monde\sterminé[\s\S]*tu as construit un rythme qui t’appartient[\s\S]*Insigne gagné\s: Veilleur de l’Aube/);
    assert.doesNotMatch(await moment.innerText(), /Chaque jour de sport te rapproche de la prochaine/);
    // Mouvement réduit : tout est à sa place en moins d'une milliseconde, attente comprise.
    assert.deepEqual(await moment.evaluate((d) => d.getAnimations({ subtree: true }).map((a) => a.effect.getComputedTiming().endTime).filter((ms) => !(ms < 1))), []);
    await moment.getByRole("button", { name: "Continuer" }).click();
    await moment.waitFor({ state: "detached" });
    // A beacon of the trail names the next one and does not close the world.
    await page.evaluate(() => window.TitanAdventureMoment.celebrate("aube", 4));
    assert.match(await moment.innerText(), /Balise\s4\sallumée[\s\S]*Chaque jour de sport te rapproche de la prochaine\s: Les échos du lac/);
    assert.doesNotMatch(await moment.innerText(), /monde\sterminé/);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

// The live session itself is in tests/e2e/en-direct.e2e.mjs (lot L2), the Camp de base in tests/e2e/aventure-camp.e2e.mjs (lot L5).
test("moments: a new level and a record are said in one line, once the server confirmed them; no scene, no picture", async () => {
  const context = await fresh(390);
  try {
    const page = await context.newPage();
    const errors = []; page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(BASE + "/training");
    await page.waitForFunction(() => window.state?.user && window.TitanMoment && document.querySelector("[data-pick-title]"));
    // One moment at a time: the previous one is closed and gone before the next one opens.
    const open = async (extra) => { await page.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close())); await page.waitForFunction(() => !document.querySelector('[data-test="resultat"]')); return page.evaluate((x) => {
      window.state.user.id = "00000000-0000-4000-8000-000000000321";
      const at = (days) => new Date(Date.now() - days * 86400000).toISOString();
      const older = { id: "old-1", client_event_id: "old-1", sport: "running", val: 6, unit: "km", date: at(20), xp: 30, syncStatus: "confirmed", details: { duration: 36 } };
      const log = { id: "new-1", client_event_id: "new-1", sport: "running", val: x.km, unit: "km", date: at(0), xp: 64, syncStatus: x.confirmed ? "confirmed" : "pending",
        details: { duration: 60, ...(x.confirmed ? { serverReward: { xp: 64, requested_xp: 64, credits: 6, leveled_up: x.levelUp ? 1 : 0, level_after: 15, xp_after: 40 } } : {}) } };
      window.state.history = [log, older];
      window.TitanMoment.open(log);
    }, extra); };
    const sheet = page.locator('[data-test="resultat"][open]');

    await open({ km: 5, confirmed: false, levelUp: true });
    await sheet.waitFor();
    assert.doesNotMatch(await sheet.innerText(), /Niveau|\+\d/, "nothing is won before the server says so");

    await open({ km: 5, confirmed: true, levelUp: true });
    await sheet.waitFor();
    assert.match(await sheet.locator('[data-xp="confirmee"]').innerText(), /\+64\sXP[\s\S]*Niveau\s15\satteint/);
    assert.equal(await sheet.locator("img, canvas").count(), 0);

    await open({ km: 12, confirmed: true, levelUp: false });
    await sheet.waitFor();
    assert.match(await sheet.locator('[data-zone="phrase"]').innerText(), /Ta plus longue distance\s: 12\skm, contre 6\skm avant\./);
    assert.equal(await noOverflow(page), true);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
