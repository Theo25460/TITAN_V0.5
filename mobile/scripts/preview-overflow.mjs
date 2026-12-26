#!/usr/bin/env node
// "Rien ne déborde" : ouvre chaque écran du banc d'aperçu à plusieurs largeurs et signale tout débordement horizontal.
// Usage : node scripts/preview-overflow.mjs <exportDir> [largeur ...]   (export : TITAN_PREVIEW=1 npx expo export --platform web --output-dir <exportDir>)
// TEXTE=2 (ou 3.1, la plus grande taille d'iOS) : le texte du téléphone agrandi ; un mot coupé en deux ou un texte rogné est alors signalé aussi.
// LANGUE=de (ou en) : dans cette langue.
// ECRANS="QG;Community" : ces écrans seulement. DOSSIER=/chemin : une image de chacun ; HAUTEUR=2400 : l'écran entier.
// Chromium + données fictives : un indicateur de mise en page, pas une preuve Android.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, resolve } from "node:path";
import { HORS_LIGNE } from "../../tools/lib/hors-ligne.mjs";

const [dist, ...widths] = process.argv.slice(2);
if (!dist) throw new Error("usage: preview-overflow.mjs <exportDir> [largeur ...]");
const WIDTHS = widths.length ? widths.map(Number) : [320, 360, 412, 600, 840];
// Playwright lives in the website's dev dependencies (repository root), or is installed globally.
let chromium;
try {
  ({ chromium } = createRequire(resolve(process.cwd(), "../package.json"))("playwright"));
} catch {
  ({ chromium } = createRequire(import.meta.url)("playwright"));
}
const TEXTE = Number(process.env.TEXTE) || 1;
const SCREENS = process.env.ECRANS ? process.env.ECRANS.split(";") : ["QG", "QG&state=steps", "QG&state=empty", "Progress?tab=sessions", "Progress?tab=stats", "Progress?tab=records", "NewSession", "AllSports", "SessionForm?sport=running", "SessionForm?sport=muscu_gym", "SessionResult?eventId=record", "Journal", "Records", "Laboratoire?sport=running&plus=1", "Laboratoire?sport=running", "Laboratoire?sport=running&analyse=coeur&plus=1", "Laboratoire?analyse=composer&plus=1", "Goals", "Plan", "Adventure", "World?id=aube", "Community", "Inbox", "Profile", "MyCoach", "Coach", "CoachTalk?suivi=helene", "CoachTalk?suivi=s2", "Plan?coach=1", "Atelier", "Settings", "Language", "WeekGoal", "Account", "Password", "DataExport", "Sports", "Help", "Notifications", "Sources&state=steps", "Steps&state=steps", "WebHub", "Guide", "Welcome", "Login", "Signup", "Forgot", "Onboarding&state=new", "TitanPlus", "Privacy"];

const types = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".ttf": "font/ttf", ".webp": "image/webp", ".png": "image/png" };
const server = createServer((req, res) => {
  let file = join(dist, decodeURIComponent(req.url.split("?")[0]));
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(dist, "index.html");
  res.setHeader("content-type", types[extname(file)] || "application/octet-stream");
  createReadStream(file).pipe(res);
}).listen(0);
const port = server.address().port;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: HORS_LIGNE });
const problems = [];
for (const width of WIDTHS)
  for (const screen of SCREENS) {
    const page = await browser.newPage({ viewport: { width, height: Number(process.env.HAUTEUR) || (width >= 600 ? 900 : 740) } });
    // Production is the only Supabase project: a preview never leaves this machine.
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort("internetdisconnected"));
    page.on("pageerror", (e) => problems.push(`${screen} @${width}: erreur ${e.message}`));
    await page.goto(`http://127.0.0.1:${port}/#${screen}${TEXTE > 1 ? `&texte=${TEXTE}` : ""}${process.env.LANGUE ? `&lang=${process.env.LANGUE}` : ""}`);
    await page.waitForSelector("body[data-preview-ready]", { timeout: 20000 }).catch(() => problems.push(`${screen} @${width}: pas prêt`));
    await page.waitForTimeout(500);
    const wide = await page.evaluate(() => {
      const cw = document.documentElement.clientWidth;
      const out = [];
      document.querySelectorAll("*").forEach((e) => {
        const b = e.getBoundingClientRect();
        // Scrollable rows (chips) are allowed to extend inside their own scroller; anything else past the window is a defect.
        let p = e.parentElement, inScroller = false;
        while (p) { const o = getComputedStyle(p).overflowX; if (o === "auto" || o === "scroll" || o === "hidden") { inScroller = true; break; } p = p.parentElement; }
        if (!inScroller && b.width > 0 && b.right > cw + 1) out.push(`${e.tagName}.${String(e.className).slice(0, 30)} → ${Math.round(b.right)}px`);
      });
      return { cw, sw: document.documentElement.scrollWidth, out: out.slice(0, 3) };
    });
    if (TEXTE > 1) {
      const cuts = await page.evaluate(() => {
        const out = new Set(), walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), range = document.createRange();
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          const e = n.parentElement;
          if (!e || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
          for (const m of n.data.matchAll(/[\p{L}\p{N}]{2,}/gu)) {
            range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
            const tops = [...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top));
            if (tops.length && Math.max(...tops) - Math.min(...tops) > 4) out.add(`mot coupé « ${m[0]} »`);
          }
          const c = getComputedStyle(e);
          if (c.overflow !== "visible" && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 4)) out.add(`rogné « ${n.data.trim().slice(0, 40)} »`);
        }
        return [...out];
      });
      if (cuts.length) problems.push(`${screen} @${width}, texte ${TEXTE} : ${cuts.slice(0, 8).join(" ; ")}`);
    }
    if (process.env.DOSSIER) await page.screenshot({ path: join(process.env.DOSSIER, `${screen.replace(/\W+/g, "-")}-${width}-${TEXTE}.png`) });
    if (wide.sw > wide.cw + 1 || wide.out.length) problems.push(`${screen} @${width}: déborde (${wide.sw} > ${wide.cw}) ${wide.out.join("; ")}`);
    await page.close();
  }
console.log(problems.length ? problems.join("\n") : `Aucun débordement : ${SCREENS.length} écrans × ${WIDTHS.join("/")} dp, texte ${TEXTE}`);
await browser.close();
server.close();
process.exitCode = problems.length ? 1 : 0;
