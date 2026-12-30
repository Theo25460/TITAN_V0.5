#!/usr/bin/env node
// Visual review of the native screens: serves a TITAN_PREVIEW web export and captures each screen at
// Android phone size (412×915 dp, density 2). Usage: node scripts/preview-shots.mjs <exportDir> <outDir> [Screen ...]
// The export is built with: TITAN_PREVIEW=1 npx expo export --platform web --output-dir <exportDir>
import { createReadStream, existsSync, mkdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, resolve } from "node:path";
import { HORS_LIGNE } from "../../tools/lib/hors-ligne.mjs";

const [dist, out, ...only] = process.argv.slice(2);
// PLAY_STORE=1: 1080×2160 phone screenshots (Play Console accepts at most a 2:1 ratio); otherwise 412×915 dp at density 2.
const PLAY = process.env.PLAY_STORE === "1";
// IOS_STORE=1: 1320×2868 screenshots, the 6.9" iPhone size App Store Connect requires (440×956 pt at density 3).
const IOS = process.env.IOS_STORE === "1";
const STORE = PLAY || IOS;
const VIEW = IOS ? (process.env.IOS_SIZE === "1290" ? { width: 430, height: 932 } : process.env.IOS_SIZE === "1206" ? { width: 402, height: 874 } : { width: 440, height: 956 }) : PLAY ? { width: 412, height: 824 } : { width: 412, height: 915 };
const DSF = IOS ? 3 : PLAY ? 1080 / 412 : 2;
if (!dist || !out) throw new Error("usage: preview-shots.mjs <exportDir> <outDir> [Screen ...]");
// Playwright lives in the website's dev dependencies (repository root).
const require = createRequire(resolve(process.cwd(), "../package.json"));
const { chromium } = require("playwright");

export const SCREENS = [
  "Welcome", "Login", "Signup", "Onboarding&state=new",
  "QG", "QG&state=empty", "Progress?tab=sessions", "Progress?tab=stats", "Progress?tab=records", "Progress&state=empty", "NewSession", "AllSports", "SessionForm?sport=running", "SessionForm?sport=muscu_gym",
  "SessionResult?eventId=record", "SessionResult?eventId=levelup", "SessionDetail?id=p0000000-0000-4000-8000-000000000001",
  "Journal", "Records", "Goals", "Plan", "Compare", "Analyse?kind=comparison", "Analyse?kind=report", "Analyse?kind=comparison&state=refus", "Laboratoire?sport=running&plus=1", "Laboratoire?sport=running&analyse=coeur&plus=1", "Laboratoire?analyse=composer&plus=1", "Routines",
  "Adventure", "Adventure&state=empty", "World?id=aube", "World?id=aube|click=Allumer la balise 3", "World?id=marees", "World?id=forge",
  "Community", "Inbox", "Profile", "MyCoach", "Atelier", "PublicCard", "Settings", "Language", "WeekGoal", "Account", "Password", "DataExport", "MonCarnet", "Privacy", "PrivateZones", "Route?id=00000000-0000-4000-8000-00000000c000", "Notifications", "Sports", "Help", "TitanPlus", "DeleteAccount",
];

const types = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".ttf": "font/ttf", ".webp": "image/webp", ".png": "image/png" };
const server = createServer((req, res) => {
  let file = join(dist, decodeURIComponent(req.url.split("?")[0]));
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(dist, "index.html");
  res.setHeader("content-type", types[extname(file)] || "application/octet-stream");
  createReadStream(file).pipe(res);
}).listen(0);
const port = server.address().port;

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: HORS_LIGNE });
const errors = [];
for (const spec of only.length ? only : SCREENS) {
  // "Screen|click=Visible text" taps that text first (e.g. to show a confirmation or a reward); several clicks are played in order.
  const [screen, ...clicks] = spec.split("|click=");
  const click = clicks.join("+");
  const page = await browser.newPage({ viewport: VIEW, deviceScaleFactor: DSF });
  // Production is the only Supabase project: a preview never leaves this machine.
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort("internetdisconnected"));
  page.on("pageerror", (e) => errors.push(`${screen}: ${e.message}`));
  await page.goto(`http://127.0.0.1:${port}/#${screen}`);
  await page.waitForSelector("body[data-preview-ready]", { timeout: 20000 }).catch(() => errors.push(`${screen}: not ready`));
  await page.waitForTimeout(700);
  for (const text of clicks) {
    await page.getByText(text, { exact: true }).first().click().catch((e) => errors.push(`${spec}: ${e.message.split("\n")[0]}`));
    await page.waitForTimeout(clicks.length > 1 ? 700 : 1600);
  }
  const name = (screen + (click ? `-${click.normalize("NFD").replace(/[\u0300-\u036f]/g, "").slice(0, 40)}` : "")).replace(/[?&=]/g, "_").replace(/[^A-Za-z0-9_-]/g, "");
  await page.screenshot({ path: join(out, `${name}.png`) });
  if (!STORE) {
    // The whole screen too (tall viewport), so below-the-fold content is reviewed.
    await page.setViewportSize({ width: 412, height: 2400 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(out, `${name}-long.png`) });
  }
  await page.close();
}
await browser.close();
server.close();
if (errors.length) console.log(errors.join("\n"));
console.log(`captures: ${out}`);
