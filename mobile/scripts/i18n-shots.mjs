#!/usr/bin/env node
// C2 — captures of the launch screens in French, English and German at the two iPhone extremes (iPhone SE 3rd gen.
// 375×667 pt and iPhone 16 Pro Max 440×956 pt), from the web preview (react-native-web + fixtures), and a layout check:
// horizontal overflow and texts cut by their box. A layout indicator on Chromium, NOT an iOS build: platform-specific
// branches (Platform.OS === "ios") are not shown here; Jest covers them.
// Usage: TITAN_PREVIEW=1 EXPO_OFFLINE=1 npx expo export --platform web --output-dir <exportDir>
//        node scripts/i18n-shots.mjs <exportDir> <outDir>
import { createReadStream, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, resolve } from "node:path";
import { HORS_LIGNE } from "../../tools/lib/hors-ligne.mjs";

const [dist, out] = process.argv.slice(2);
if (!dist || !out) throw new Error("usage: i18n-shots.mjs <exportDir> <outDir>");
let chromium;
try {
  ({ chromium } = createRequire(resolve(process.cwd(), "../package.json"))("playwright"));
} catch {
  ({ chromium } = createRequire(import.meta.url)("playwright"));
}

// The launch journey (parent tab): account, first session, receipt, log, sync/offline, recap, RPG progression, settings,
// support and account deletion.
export const SCREENS = [
  "Welcome", "Login", "Signup", "Forgot", "Onboarding&state=new",
  "QG", "QG&state=empty", "NewSession", "AllSports", "SessionForm?sport=running", "SessionForm?sport=muscu_gym", "SessionResult?eventId=record",
  "SessionResult?eventId=levelup", "SessionDetail?id=p0000000-0000-4000-8000-000000000001", "Pending",
  "Progress?tab=sessions", "Progress?tab=stats", "Progress?tab=records", "Laboratoire?sport=running&plus=1", "Laboratoire?sport=running&analyse=coeur&plus=1", "Adventure", "World?id=aube", "Community", "Inbox", "Profile",
  "Settings", "Language", "WeekGoal", "Account", "Password", "DataExport", "MonCarnet", "Privacy", "PrivateZones", "Route?id=00000000-0000-4000-8000-00000000c000", "Notifications", "Help", "DeleteAccount",
];
const LANGS = ["fr", "en", "de"];
const DEVICES = [
  { id: "se", width: 375, height: 667, dsf: 2, all: true },
  { id: "promax", width: 440, height: 956, dsf: 1, all: false },
];
const BIG_SUBSET = new Set(["Welcome", "QG", "SessionForm?sport=running", "SessionResult?eventId=record", "Progress?tab=sessions", "Adventure", "Profile", "Settings", "DeleteAccount"]);

const types = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".ttf": "font/ttf", ".webp": "image/webp", ".png": "image/png" };
const server = createServer((req, res) => {
  let file = join(dist, decodeURIComponent(req.url.split("?")[0]));
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(dist, "index.html");
  res.setHeader("content-type", types[extname(file)] || "application/octet-stream");
  createReadStream(file).pipe(res);
}).listen(0);
const port = server.address().port;

mkdirSync(out, { recursive: true });
// PW_CHROMIUM: a Chromium binary to use instead of the one this Playwright version downloads (same switch as tests/e2e).
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: HORS_LIGNE });
const errors = [];
const layout = [];
// SHOTS_ONLY=<text>: retake only the screens whose spec contains it (index.json then lists only those).
const only = process.env.SHOTS_ONLY;
const index = [];
for (const dev of DEVICES) {
  for (const spec of SCREENS) {
    if (!dev.all && !BIG_SUBSET.has(spec)) continue;
    if (only && !spec.includes(only)) continue;
    for (const lang of LANGS) {
      const page = await browser.newPage({ viewport: { width: dev.width, height: dev.height }, deviceScaleFactor: dev.dsf });
      // Production is the only Supabase project: a preview never leaves this machine.
      await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort("internetdisconnected"));
      page.on("pageerror", (e) => errors.push(`${spec} ${lang}: ${e.message}`));
      await page.goto(`http://127.0.0.1:${port}/#${spec}&lang=${lang}`);
      await page.waitForSelector("body[data-preview-ready]", { timeout: 20000 }).catch(() => errors.push(`${spec} ${lang}: not ready`));
      await page.waitForTimeout(900);
      const name = `${spec.replace(/[?&=|]/g, "_").replace(/[^A-Za-z0-9_-]/g, "")}-${lang}-${dev.id}`;
      await page.screenshot({ path: join(out, `${name}.jpg`), type: "jpeg", quality: 62 });
      // Layout: page wider than the phone, or a text whose content is wider than its box (cut or overlapping).
      const found = await page.evaluate((w) => {
        const res = [];
        if (document.documentElement.scrollWidth > w + 1) res.push(`page ${document.documentElement.scrollWidth}px > ${w}px`);
        for (const el of document.querySelectorAll("div[dir], span, div")) {
          const txt = el.childNodes.length === 1 && el.firstChild.nodeType === 3 ? el.textContent.trim() : "";
          if (!txt || txt.length < 3) continue;
          const cs = getComputedStyle(el);
          if (cs.overflow === "visible" && cs.textOverflow !== "ellipsis") continue;
          if (el.scrollWidth > el.clientWidth + 2 && cs.whiteSpace === "nowrap" && cs.textOverflow !== "ellipsis") res.push(`cut: « ${txt.slice(0, 60)} »`);
        }
        return res.slice(0, 8);
      }, dev.width);
      for (const f of found) layout.push(`${spec} [${lang}, ${dev.id} ${dev.width}pt]: ${f}`);
      index.push({ screen: spec, lang, device: `${dev.id} ${dev.width}×${dev.height}`, file: `${name}.jpg` });
      await page.close();
    }
  }
}
await browser.close();
server.close();
writeFileSync(join(out, "index.json"), JSON.stringify({ screens: SCREENS, langs: LANGS, devices: DEVICES, shots: index, layout, errors }, null, 1) + "\n");
console.log(`${index.length} captures, ${layout.length} layout warnings, ${errors.length} page errors`);
for (const l of layout) console.log(`LAYOUT ${l}`);
for (const e of errors) console.log(`ERROR ${e}`);
process.exitCode = errors.length ? 1 : 0;
