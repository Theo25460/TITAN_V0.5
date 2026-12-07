// M1 — first-impression prototypes A, B and C on the real art direction. The built home page (dist/) is opened in Chromium and only
// its hero copy is replaced in the browser, so each variant keeps the real fonts, picture, buttons and weight; nothing is written
// to the site. Measures what an automated check can measure (words and actions in the first view, what the first view says about
// an account, whether the adventure vocabulary comes first) and writes JPEG first views. A machine cannot judge comprehension or
// emotion: the comparison of these captures with people is MREC-01 (docs/v2/marketing/M1_MREC.md), still to run.
// Usage: node tools/build-public.mjs && node tools/v2/m1-variants.mjs docs/v2/marketing/captures/variantes
import { mkdirSync, writeFileSync } from "node:fs";
import { spawn, execSync } from "node:child_process";
import { createServer } from "node:net";
import { chromium } from "playwright";

const OUT = process.argv[2] || "docs/v2/marketing/captures/variantes";
mkdirSync(OUT, { recursive: true });
const VARIANTS = {
  R: { name: "Retenue : marque actuelle + « Essayer un exemple »", copy: null },
  A: { name: "A · progression sportive", copy: {
    eyebrow: "Journal multisport · progression",
    h1: "Chaque séance devient<br><em>un repère à battre.</em>",
    lead: "Note ta séance de course, de vélo, de musculation ou d’escalade\u00a0: TITAN calcule ton allure, garde tes records avec leur séance source et te montre ce qui progresse, semaine après semaine.",
    fine: "Gratuit · Sans carte bancaire · Essai sans compte",
  } },
  B: { name: "B · l’activité devient une aventure", copy: {
    eyebrow: "Aventure · progression · journal",
    h1: "Tes efforts réels<br><em>font avancer ton aventure.</em>",
    lead: "Chaque vraie séance fait grandir ta maîtrise et avance la campagne que tu choisis. Pas de raccourci\u00a0: seul l’effort enregistré compte, avec les mêmes plafonds pour tous.",
    fine: "Gratuit · Sans carte bancaire · Essai sans compte",
  } },
  C: { name: "C · besoin concret, aventure en second", copy: {
    eyebrow: "Journal multisport · objectifs · suivi",
    h1: "Tous tes sports,<br><em>un seul journal.</em>",
    lead: "Course, vélo, musculation, natation, escalade\u00a0: 260 sports gardent chacun leurs mesures. Fixe un rythme, suis tes repères. L’aventure est une couche facultative.",
    fine: "Gratuit · Sans carte bancaire · Essai sans compte",
  } },
};

const port = await new Promise((ok) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
const BASE = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { stdio: "ignore" });
for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + "/")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
const browser = await chromium.launch();
const report = { sha: execSync("git rev-parse HEAD").toString().trim(), date: new Date().toISOString(), base: "dist/ local, texte du héros remplacé dans le navigateur seulement", variants: [] };
try {
  for (const [id, v] of Object.entries(VARIANTS)) {
    for (const width of [390, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: width > 900 ? 900 : 844 }, serviceWorkers: "block", locale: "fr-FR" });
      await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
      await context.addInitScript(() => { try { localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch {} });
      const page = await context.newPage();
      await page.goto(BASE + "/", { waitUntil: "load" });
      if (v.copy) await page.evaluate((c) => {
        const hero = document.querySelector(".pub-hero-copy");
        const eyebrow = hero.querySelector(".pub-eyebrow"); const svg = eyebrow.querySelector("svg").outerHTML;
        eyebrow.innerHTML = `${svg} ${c.eyebrow}`; hero.querySelector("h1").innerHTML = c.h1;
        hero.querySelector(".pub-lead").textContent = c.lead; hero.querySelector(".pub-fine").textContent = c.fine;
      }, v.copy);
      const first = await page.evaluate(() => {
        const inView = (el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== "hidden"; };
        const text = [...document.querySelectorAll(".pub-hero h1, .pub-hero p, .pub-hero a, .pub-hero strong, .pub-hero small, .pub-hero span")].filter(inView).map((el) => el.textContent.trim()).filter(Boolean);
        const words = [...new Set(text)].join(" ").split(/\s+/).filter(Boolean);
        const flat = words.join(" ").toLowerCase();
        const firstAdventure = flat.search(/\bxp\b|aventure|campagne|niveau/); const firstSport = flat.search(/séance|journal|course|vélo|sport/);
        return {
          h1: document.querySelector(".pub-hero h1").textContent.trim(),
          wordsInFirstView: words.length,
          actionsInFirstView: [...document.querySelectorAll(".pub-hero a")].filter(inView).map((a) => a.textContent.trim()),
          saysNoAccount: /sans compte/i.test(flat),
          sportBeforeAdventure: firstSport >= 0 && (firstAdventure < 0 || firstSport < firstAdventure),
        };
      });
      await page.screenshot({ path: `${OUT}/${id}-${width}.jpg`, type: "jpeg", quality: 70 });
      report.variants.push({ id, name: v.name, width, ...first });
      console.log(id, width, first.wordsInFirstView, "mots", first.actionsInFirstView.length, "actions");
      await context.close();
    }
  }
} finally { await browser.close(); server.kill(); }
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
console.log(`report: ${OUT}/report.json`);
