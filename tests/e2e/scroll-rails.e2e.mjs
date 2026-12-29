// E5 — the page stays on its vertical rails. Reported on the website: while scrolling with a finger, panels seemed to fly off sideways.
// Cause (measured on the E5 candidate): bars of tabs and filters (pages of a space, sport families, journal filters, live tabs) were
// full-width strips that could scroll sideways; a browser hands a whole swipe to the first box that can move along its first movement,
// so any swipe not perfectly vertical that started on one stopped the page and slid the whole band. They now share the width or wrap.
// What may still scroll sideways is an explicit carousel or table, inside its own frame, which keeps its end to itself
// (overscroll-behavior-x: contain: no hand-over to the page or to the browser's back swipe) and never snaps mandatorily.
// Signed-in pages use the simulated account of tools/visual/fixture-connected.mjs; nothing leaves 127.0.0.1.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { buildConnectedData, connectedScript, installConnected } from "../../tools/visual/fixture-connected.mjs";
import { completer } from "./_completer.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
// Explicit sideways carousels and tables: they scroll inside their own frame and nowhere else. cr-carte is the map of the adventure (L5): a
// finger moves it in every direction, it fills the page and takes the place of the row of worlds (av-worlds) that used to slide there.
const CAROUSELS = ["refaire", "cr-carte", "cm-rope", "jr-fams", "da-series", "pv-week", "rt-table-wrap", "compare-table-wrap", "co-analysis-table", "co-cy-scroll", "co-people", "gps-table", "pf-jump"];
const APP = ["/aujourdhui", "/training", "/journal", "/stats", "/records", "/carriere", "/objectifs", "/prevoir", "/adventure", "/social", "/coaching", "/profile", "/boutique"];
const PUBLIC = ["/", "/fonctionnalites", "/tarifs", "/login"];
const PHONES = [320, 390, 430];

let server, browser, BASE;
const connected = buildConnectedData();
before(async () => {
  const port = await new Promise((ok) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + "/")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

async function open(width, signedIn) {
  const phone = width < 800;
  const context = await browser.newContext({ viewport: { width, height: phone ? 800 : 900 }, deviceScaleFactor: phone ? 3 : 1, isMobile: phone, hasTouch: phone, serviceWorkers: "block", reducedMotion: "reduce" });
  const host = new URL(BASE).host;
  await context.route((url) => url.host !== host, (route) => route.abort("internetdisconnected"));
  if (signedIn) await context.route((url) => url.host === host && /\/js\/config\.js$/.test(url.pathname), async (route) => {
    await completer(route, connectedScript(connected));
  });
  return context;
}

async function load(context, path, signedIn) {
  const page = await context.newPage();
  await page.goto(BASE + path, { waitUntil: "load", timeout: 45000 });
  if (signedIn) {
    await page.waitForFunction((owner) => window.state?.user?.id === owner && window.titanCloudHistoryLoadedAt, connected.owner, { timeout: 6000 }).catch(() => {});
    await page.evaluate(installConnected, connected).catch(() => {});
  }
  await page.waitForTimeout(1200);
  return page;
}

/** The page's width, and every box that scrolls sideways or sticks out of the screen without a frame of its own. */
const layout = (carousels) => {
  const vw = document.documentElement.clientWidth;
  const label = (el) => `${el.tagName.toLowerCase()}${el.classList.length ? "." + [...el.classList].slice(0, 2).join(".") : ""}`;
  const problems = [];
  if (document.documentElement.scrollWidth > vw + 1) problems.push(`page is ${document.documentElement.scrollWidth - vw}px wider than the screen`);
  if (document.body.scrollWidth > document.body.clientWidth + 1) problems.push(`body is ${document.body.scrollWidth - document.body.clientWidth}px wider than itself`);
  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") continue;
    if ((cs.overflowX === "auto" || cs.overflowX === "scroll") && el.scrollWidth > el.clientWidth + 1) {
      const name = [...el.classList].find((c) => carousels.includes(c));
      if (!name) problems.push(`${label(el)} scrolls sideways but is not an explicit carousel`);
      else {
        if (cs.overscrollBehaviorX !== "contain" && cs.overscrollBehaviorX !== "none") problems.push(`${label(el)} hands its end to the page (overscroll-behavior-x: ${cs.overscrollBehaviorX})`);
        if (/mandatory/.test(cs.scrollSnapType)) problems.push(`${label(el)} snaps mandatorily`);
      }
    }
    const r = el.getBoundingClientRect();
    if ((r.right > vw + 1 || r.left < -1) && r.width > 0 && cs.position !== "fixed" && !el.closest(".sr-only,.asc-sr,[hidden],[aria-hidden='true']")) {
      let framed = false;
      for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
        const o = getComputedStyle(p);
        if (o.position === "fixed" || o.overflowX !== "visible") { framed = true; break; }
      }
      if (!framed && problems.length < 20) problems.push(`${label(el)} sticks out of the screen [${Math.round(r.left)}..${Math.round(r.right)}] with no frame`);
    }
  }
  return problems;
};

/** A finger swipe through the protocol (touchStart, moves, touchEnd): the compositor scrolls exactly as with a real finger. */
async function swipe(cdp, x, y, dx, dy) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] });
  for (let i = 1; i <= 12; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + (dx * i) / 12, y: y + (dy * i) / 12, id: 1 }] });
    await new Promise((r) => setTimeout(r, 16));
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test("signed-in and public pages: never wider than the screen, sideways scrolling only in explicit carousels (320/390/430/1440)", async () => {
  const problems = [];
  for (const width of [...PHONES, 1440]) {
    for (const [paths, signedIn] of [[APP, true], [PUBLIC, false]]) {
      const context = await open(width, signedIn);
      for (const path of paths) {
        const page = await load(context, path, signedIn);
        for (const p of await page.evaluate(layout, CAROUSELS)) problems.push(`${path} @${width}: ${p}`);
        await page.close();
      }
      await context.close();
    }
  }
  assert.deepEqual(problems, []);
});

test("vertical and diagonal swipes move the page down, never sideways; only a carousel under the finger may slide (390 px, 15° and 45°)", async () => {
  const problems = [];
  const context = await open(390, true);
  for (const path of ["/training", "/journal", "/stats", "/adventure", "/social", "/aujourdhui"]) {
    const page = await load(context, path, true);
    const cdp = await context.newCDPSession(page);
    // Tag every element with its scroll position, swipe at 15° and 45° off vertical (Chromium keeps a swipe up to about 38° on the page by itself; at 45° the first box that can
    // move sideways takes it, which is what made the bars fly), then see what moved sideways.
    // Starting points every 70 px down the first screen, so a swipe begins on every bar, field and card the page shows there.
    for (const [dx, dy] of [[-80, -300], [-260, -260], [260, -260]]) {
      for (let y = 130; y <= 690; y += 70) {
        await page.evaluate(() => { window.scrollTo(0, 0); document.querySelectorAll("*").forEach((el) => { el.__e5x = el.scrollLeft; }); });
        await swipe(cdp, 195, y, dx, dy);
        await page.waitForTimeout(300);
        const moved = await page.evaluate((carousels) => {
          const out = [];
          if (window.scrollX !== 0) out.push(`window.scrollX=${window.scrollX}`);
          if (window.visualViewport && window.visualViewport.offsetLeft !== 0) out.push(`visual viewport moved ${window.visualViewport.offsetLeft}px`);
          document.querySelectorAll("*").forEach((el) => {
            // F39 : le Fil s'allonge pendant qu'on descend ; un partage arrivé après le geste n'a pas de départ, il est en faute s'il n'est pas à zéro.
            if (el.scrollLeft !== (el.__e5x ?? 0) && ![...el.classList].some((c) => carousels.includes(c))) out.push(`${el.tagName.toLowerCase()}.${[...el.classList].join(".")} slid ${el.__e5x ?? 0}→${el.scrollLeft}`);
          });
          return out;
        }, CAROUSELS);
        for (const m of moved) problems.push(`${path} swipe(${dx},${dy}) at y=${y}: ${m}`);
      }
    }
    await cdp.detach();
    await page.close();
  }
  await context.close();
  assert.deepEqual(problems, []);
});
