#!/usr/bin/env node
// B2 SIM-17 — real contrast of the visible text, and three accessibility checks, on the 18 main pages of the built site (dist/),
// guest state, 390 and 1440 px (same page list, clock, data and network rules as tools/v2/b2-ux-capture.mjs).
//
// Contrast is measured on the pixels, not guessed from the CSS: every text-bearing element is indexed, then all text is made
// transparent (colour, fill, shadow) and the page is photographed viewport by viewport; under each element's text boxes the real
// background pixels (photograph, gradient, overlay, panel) are sampled and composited with the element's computed text colour
// (its alpha multiplied by the opacity of its ancestors). Criterion: at least 90 % of the background pixels under the text reach the
// threshold (the 10th percentile of the ratios): 4.5:1, or 3:1 for large text (≥ 24 px, or ≥ 18.66 px and bold ≥ 700).
// Exempt (WCAG 1.4.3) and reported apart: disabled controls, the TITAN logotype, text hidden from everyone (sr-only, clipped, zero
// opacity). An element covered by another one (a fixed bar) is measured at the scroll position where it is not covered; text cut by
// a clipping ancestor (overflow hidden, ellipsis, a scrolled row) is measured only where it is painted.
//
// Accessibility checks on the same pages: interactive elements whose visible content is only an icon and that have no accessible
// name (aria-label, aria-labelledby, title, alt); interactive targets under 44 px in either dimension (inline links inside running
// text and inputs wrapped by a label of at least 44 px are not counted); animations still running under prefers-reduced-motion.
// Targets: the product rule (EQ-016, css/ascension-app.css « Thumb-size targets ») is 44 px on a phone or a touch screen and the
// compact sizes on a mouse; so the 390 px pass is held to 44 px and the 1440 px pass to the WCAG 2.5.8 minimum of 24 px, its
// targets under 44 px being listed for information. Content of a closed <details> is not rendered (checkVisibility) and is skipped.
//
// Usage: pnpm run build && node tools/v2/b2-contrast.mjs [--root <dir with dist/>] [--out docs/v2/b2/B2_CONTRASTE.json]
//        [--label apres|avant] [ONLY=qg,seance] [WIDTHS=390,1440]
// The report is merged into the output file under its label, so « avant » (another build) and « après » sit side by side.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { spawn, execFileSync } from "node:child_process";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { chromium } from "playwright";

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const HERE = new URL("../..", import.meta.url).pathname;
const ROOT = resolve(arg("root", HERE));
const OUT = resolve(HERE, arg("out", "docs/v2/b2/B2_CONTRASTE.json"));
const LABEL = arg("label", "apres");
const env = (k, d) => (process.env[k] ? process.env[k].split(",").filter(Boolean) : d);
const PAGES = [
  ["qg", "/aujourdhui"], ["seance", "/training"], ["live", "/seance-live"], ["sortie-gps", "/sortie"], ["prevoir", "/prevoir"],
  ["progres", "/stats"], ["journal", "/journal"], ["records", "/records"], ["objectifs", "/objectifs"], ["carriere", "/stats?periode=tout"],
  ["aventure", "/adventure"], ["profil", "/profile"], ["communaute", "/social"], ["coaching", "/coaching"], ["atelier", "/boutique"],
  ["assistance", "/service"], ["onboarding", "/onboarding"], ["fonctions", "/fonctions"],
];
const ONLY = env("ONLY", []);
const WIDTHS = env("WIDTHS", ["390", "1440"]).map(Number);
let commit = "inconnu";
try { commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch {}
commit = arg("commit", commit);

const port = await new Promise((r) => { const p = createServer(); p.listen(0, () => { const n = p.address().port; p.close(() => r(n)); }); });
const BASE = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, [resolve(HERE, "tools/serve-public.mjs"), String(port)], { cwd: ROOT, stdio: "ignore" });
for (let i = 0; i < 80; i++) { try { if ((await fetch(BASE + "/")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});

// A page of its own decodes the photographs (no image library in the repository) and does the arithmetic.
const decoder = await (await browser.newContext()).newPage();
await decoder.setContent("<canvas></canvas>");
async function sample(png, boxes) {
  return decoder.evaluate(async ({ data, boxes }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const canvas = document.querySelector("canvas");
    canvas.width = img.width; canvas.height = img.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    return boxes.map(({ rects, fg }) => {
      const ratios = [], bgs = [];
      for (const rc of rects) {
        const x0 = Math.max(0, Math.floor(rc.x)), y0 = Math.max(0, Math.floor(rc.y));
        const w = Math.min(canvas.width - x0, Math.ceil(rc.w)), h = Math.min(canvas.height - y0, Math.ceil(rc.h));
        if (w < 1 || h < 1) continue;
        const px = ctx.getImageData(x0, y0, w, h).data;
        const stepX = Math.max(1, Math.floor(w / 24)), stepY = Math.max(1, Math.floor(h / 8));
        for (let y = 0; y < h; y += stepY) for (let x = 0; x < w; x += stepX) {
          const i = (y * w + x) * 4, br = px[i], bg = px[i + 1], bb = px[i + 2];
          const a = fg[3];
          const r = fg[0] * a + br * (1 - a), g = fg[1] * a + bg * (1 - a), b = fg[2] * a + bb * (1 - a);
          const l1 = lum(r, g, b), l2 = lum(br, bg, bb);
          ratios.push((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05));
          bgs.push([br, bg, bb]);
        }
      }
      if (!ratios.length) return null;
      const order = ratios.map((r, i) => [r, i]).sort((a, b) => a[0] - b[0]);
      const p10 = order[Math.floor(order.length * 0.1)], med = order[Math.floor(order.length / 2)];
      const hex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
      return { min: +order[0][0].toFixed(2), p10: +p10[0].toFixed(2), median: +med[0].toFixed(2), bgAtP10: hex(bgs[p10[1]]), bgMedian: hex(bgs[med[1]]), samples: ratios.length };
    });
  }, { data: png.toString("base64"), boxes });
}

async function measure(name, path, width) {
  const height = width < 768 ? 844 : 900;
  const context = await browser.newContext({ viewport: { width, height }, timezoneId: "Europe/Paris", locale: "fr-FR", serviceWorkers: "block", reducedMotion: "reduce" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort("internetdisconnected"));
  await context.addInitScript(() => { try { localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch {} });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
  await page.clock.setFixedTime(new Date("2026-11-30T09:00:00Z"));
  try {
    await page.goto(BASE + path, { waitUntil: "load", timeout: 20000 });
    await page.waitForTimeout(1500);
  } catch (e) { errors.push(`navigation: ${e.message.slice(0, 160)}`); }

  // Animations still running under reduced motion (the page was opened with prefers-reduced-motion: reduce).
  const motion = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a) => {
    const t = a.effect?.getComputedTiming?.() || {};
    const el = a.effect?.target;
    return { name: a.animationName || a.transitionProperty || a.constructor.name, duration: t.duration, iterations: t.iterations, target: el ? `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${el.classList?.length ? `.${[...el.classList].join(".")}` : ""}` : "" };
  }).filter((a) => a.iterations === Infinity || Number(a.duration) > 50)).catch(() => []);

  const a11y = await page.evaluate((phone) => {
    const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 1 && r.height > 1 && el.checkVisibility?.() !== false && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0 && !el.closest("[hidden], [inert], dialog:not([open])"); };
    const label = (el) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? `.${el.className.trim().split(/\s+/).slice(0, 3).join(".")}` : ""} « ${(el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40)} »`;
    const nodes = [...document.querySelectorAll("a[href], button, [role=button], [role=tab], [role=radio], [role=checkbox], [role=switch], summary, input:not([type=hidden]), select, textarea")].filter(visible);
    const name = (el) => {
      const ids = (el.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean);
      const by = ids.map((id) => document.getElementById(id)?.textContent || "").join(" ").trim();
      const img = [...el.querySelectorAll("img[alt], svg title, svg[aria-label]")].map((n) => n.getAttribute?.("alt") || n.getAttribute?.("aria-label") || n.textContent || "").join(" ").trim();
      const own = el.labels?.length ? [...el.labels].map((l) => l.textContent).join(" ").trim() : "";
      return [el.getAttribute("aria-label"), by, el.innerText, el.getAttribute("title"), img, own, el.value && el.type !== "text" ? el.value : "", el.getAttribute("placeholder")].map((s) => String(s || "").trim()).find(Boolean) || "";
    };
    const iconOnly = nodes.filter((el) => !["INPUT", "SELECT", "TEXTAREA"].includes(el.tagName) && !(el.innerText || "").trim() && el.querySelector("svg, img, .t-icon") && !name(el)).map(label);
    // A link inside a sentence (WCAG 2.5.8 « inline » exception): its block holds more text than the link, or words sit right beside it.
    const besideWords = (el) => [...(el.parentElement?.childNodes || [])].some((n) => n.nodeType === 3 && n.textContent.replace(/[\s·|,.;:()–—-]/g, "").length >= 3);
    const inText = (el) => { if (el.matches("a") && besideWords(el)) return true; const p = el.parentElement?.closest("p, li, dd, td, small, .asc-small, label"); return !!p && (p.innerText || "").trim().length > (el.innerText || "").trim().length + 2; };
    const small = nodes.filter((el) => {
      if (el.matches(".asc-skip") || inText(el)) return false;
      const r = el.getBoundingClientRect();
      if (r.width >= 44 && r.height >= 44) return false;
      const lab = el.closest("label");
      if (lab && el.matches("input")) { const l = lab.getBoundingClientRect(); if (l.height >= 44 && l.width >= 44) return false; }
      return true;
    }).map((el) => { const r = el.getBoundingClientRect(); return `${label(el)} ${Math.round(r.width)}×${Math.round(r.height)}`; });
    return { iconOnlyUnnamed: iconOnly, smallTargets: small, phone };
  }, width < 768).catch((e) => ({ error: String(e).slice(0, 160) }));

  // Index every element that carries visible text of its own.
  const candidates = await page.evaluate(() => {
    const out = [];
    let n = 0;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (t) => (t.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
    const seen = new Map();
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const el = t.parentElement;
      if (!el || ["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "OPTION"].includes(el.tagName)) continue;
      if (!seen.has(el)) seen.set(el, []);
      seen.get(el).push(t);
    }
    for (const [el, texts] of seen) {
      const s = getComputedStyle(el);
      if (s.visibility === "hidden" || s.display === "none" || el.checkVisibility?.() === false || el.closest("[hidden], dialog:not([open]), [aria-hidden=true][inert]")) continue;
      let opacity = 1;
      for (let a = el; a; a = a.parentElement) opacity *= Number(getComputedStyle(a).opacity);
      const r = el.getBoundingClientRect();
      const clipped = r.width <= 2 || r.height <= 2 || s.clip === "rect(0px, 0px, 0px, 0px)" || s.clipPath === "inset(50%)";
      const disabled = !!el.closest("button:disabled, [aria-disabled=true], fieldset:disabled, input:disabled, select:disabled, textarea:disabled");
      const logo = !!el.closest(".asc-brand, [data-mark], .pub-brand");
      const m = s.color.match(/rgba?\(([^)]+)\)/);
      const parts = m ? m[1].split(/[ ,/]+/).filter(Boolean).map(Number) : [0, 0, 0, 1];
      const fg = [parts[0], parts[1], parts[2], (parts[3] ?? 1) * opacity];
      const size = parseFloat(s.fontSize), weight = Number(s.fontWeight) || 400;
      const id = n++;
      el.setAttribute("data-b2c", String(id));
      out.push({
        id, fg, size, weight, large: size >= 24 || (size >= 18.66 && weight >= 700),
        exempt: opacity < 0.01 ? "invisible" : clipped ? "masqué (sr-only)" : disabled ? "contrôle désactivé" : logo ? "logotype" : null,
        text: texts.map((t) => t.textContent).join(" ").trim().replace(/\s+/g, " ").slice(0, 60),
        where: `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${typeof el.className === "string" && el.className.trim() ? `.${el.className.trim().split(/\s+/).slice(0, 3).join(".")}` : ""}${el.parentElement ? ` < ${el.parentElement.tagName.toLowerCase()}${typeof el.parentElement.className === "string" && el.parentElement.className.trim() ? `.${el.parentElement.className.trim().split(/\s+/)[0]}` : ""}` : ""}`,
        color: s.color,
      });
    }
    return out;
  });

  // Text off: only the background stays to be photographed.
  await page.addStyleTag({ content: "*,*::before,*::after,*::placeholder,*::marker{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;caret-color:transparent!important;text-decoration-color:transparent!important}" });
  const measured = new Map();
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  const step = Math.max(200, Math.floor(height * 0.6));
  for (let y = 0; y < total + step; y += step) {
    await page.evaluate((y) => window.scrollTo(0, y), y);
    await page.waitForTimeout(120);
    const boxes = await page.evaluate((done) => {
      const vh = innerHeight, vw = innerWidth, out = [];
      for (const el of document.querySelectorAll("[data-b2c]")) {
        const id = Number(el.dataset.b2c);
        if (done.includes(id)) continue;
        const rects = [];
        for (const t of el.childNodes) {
          if (t.nodeType !== 3 || !t.textContent.trim()) continue;
          const range = document.createRange(); range.selectNodeContents(t);
          for (const r of range.getClientRects()) if (r.width > 0.5 && r.height > 0.5) rects.push({ x: r.left, y: r.top, w: r.width, h: r.height });
        }
        // Text cut by a clipping ancestor (overflow, ellipsis, scroller) is measured only where it is painted.
        for (let a = el; a && a !== document.body; a = a.parentElement) {
          const cs = getComputedStyle(a);
          if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
          const c = a.getBoundingClientRect();
          for (const r of rects) { const x2 = Math.min(r.x + r.w, c.right), y2 = Math.min(r.y + r.h, c.bottom); r.x = Math.max(r.x, c.left); r.y = Math.max(r.y, c.top); r.w = x2 - r.x; r.h = y2 - r.y; }
        }
        for (let i = rects.length - 1; i >= 0; i--) if (!(rects[i].w > 0.5 && rects[i].h > 0.5)) rects.splice(i, 1);
        if (!rects.length) continue;
        const top = Math.min(...rects.map((r) => r.y)), bottom = Math.max(...rects.map((r) => r.y + r.h));
        if (bottom < 0 || top > vh) continue;
        if (bottom - top <= vh && (top < 0 || bottom > vh)) continue; // wait for a scroll position where it is whole
        const inside = rects.map((r) => ({ x: Math.max(0, r.x), y: Math.max(0, r.y), w: Math.min(vw, r.x + r.w) - Math.max(0, r.x), h: Math.min(vh, r.y + r.h) - Math.max(0, r.y) })).filter((r) => r.w > 0.5 && r.h > 0.5);
        if (!inside.length) continue;
        const c = inside[0], probe = document.elementFromPoint(c.x + c.w / 2, c.y + c.h / 2);
        if (probe && probe !== el && !el.contains(probe) && !probe.contains(el)) continue; // covered here (fixed bar, sheet): try further
        out.push({ id, rects: inside });
      }
      return out;
    }, [...measured.keys()]);
    if (!boxes.length) continue;
    const png = await page.screenshot({ type: "png" });
    const fgs = new Map(candidates.map((c) => [c.id, c.fg]));
    const res = await sample(png, boxes.map((b) => ({ rects: b.rects, fg: fgs.get(b.id) })));
    boxes.forEach((b, i) => { if (res[i]) measured.set(b.id, res[i]); });
  }

  await context.close();

  const rows = candidates.map((c) => ({ ...c, m: measured.get(c.id) || null }));
  const checked = rows.filter((r) => r.m && !r.exempt);
  const failures = checked.filter((r) => r.m.p10 < (r.large ? 3 : 4.5)).map((r) => ({
    text: r.text, where: r.where, color: r.color, size: r.size, weight: r.weight, required: r.large ? 3 : 4.5,
    p10: r.m.p10, median: r.m.median, min: r.m.min, background: r.m.bgAtP10, backgroundMedian: r.m.bgMedian,
  }));
  return {
    page: name, path, width, textElements: candidates.length, measured: checked.length,
    exempt: rows.filter((r) => r.exempt && r.m).map((r) => `${r.exempt}: ${r.text}`).slice(0, 12), exemptCount: rows.filter((r) => r.exempt).length,
    notMeasured: rows.filter((r) => !r.m && !r.exempt).length,
    failures, iconOnlyUnnamed: a11y.iconOnlyUnnamed || [], smallTargets: a11y.smallTargets || [], motionUnderReduce: motion, errors,
  };
}

const results = [];
for (const [name, path] of PAGES.filter(([n]) => !ONLY.length || ONLY.includes(n)))
  for (const width of WIDTHS) { results.push(await measure(name, path, width)); process.stdout.write("."); }
await browser.close();
server.kill();

const sum = (f) => results.reduce((n, r) => n + f(r), 0);
const under24 = (t) => { const m = String(t).match(/(\d+)×(\d+)$/); return !!m && (Number(m[1]) < 24 || Number(m[2]) < 24); };
const report = {
  generated: new Date().toISOString(), commit, build: ROOT === resolve(HERE) ? "dist/ de cette copie" : `dist/ de ${ROOT}`,
  conditions: "Chromium sans tête, dist/ local, réseau coupé hors 127.0.0.1, invité (aucune séance), horloge 30/11/2026 09:00 UTC, prefers-reduced-motion: reduce, 390 × 844 et 1440 × 900, échelle 1. Valeurs mesurées sur les pixels rendus, pas sur un téléphone.",
  method: "Texte rendu transparent, fond photographié par fenêtre, couleur calculée du texte (alpha × opacité des ancêtres) composée sur chaque pixel du fond sous ses boîtes de texte ; critère : 10e centile des rapports ≥ seuil (90 % des pixels). Seuils : 4,5:1 ; 3:1 si ≥ 24 px ou ≥ 18,66 px et graisse ≥ 700. Exemptés (WCAG 1.4.3) : contrôles désactivés, logotype, texte masqué. Cibles : éléments interactifs visibles < 44 px dans une dimension, hors liens dans une phrase et cases dont l'étiquette fait 44 px ; seuil 44 px à 390 px (règle produit EQ-016 : téléphone ou écran tactile), 24 px à 1440 px (WCAG 2.5.8 ; à la souris les tailles compactes sont voulues, les cibles < 44 px y sont listées pour information). Le contenu d'un <details> fermé n'est pas rendu (checkVisibility) et n'est pas compté. Icône seule : contenu visible sans texte et sans nom accessible. Mouvement : animations en cours (infinies ou > 50 ms) avec reduce.",
  totals: {
    pages: results.length, textElements: sum((r) => r.textElements), measured: sum((r) => r.measured), failures: sum((r) => r.failures.length),
    iconOnlyUnnamed: sum((r) => r.iconOnlyUnnamed.length), smallTargetsPhone: sum((r) => (r.width < 768 ? r.smallTargets.length : 0)), smallTargetsDesktop: sum((r) => (r.width >= 768 ? r.smallTargets.length : 0)),
    smallTargetsDesktopUnder24: sum((r) => (r.width >= 768 ? r.smallTargets.filter(under24).length : 0)),
    motionUnderReduce: sum((r) => r.motionUnderReduce.length), notMeasured: sum((r) => r.notMeasured), jsErrors: sum((r) => r.errors.length),
  },
  results,
};
const previous = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
writeFileSync(OUT, JSON.stringify({ ...previous, [LABEL]: report }, null, 1) + "\n");
console.log(`\n${LABEL} (${commit}) : ${report.totals.measured} textes mesurés · ${report.totals.failures} sous le seuil · icônes sans nom ${report.totals.iconOnlyUnnamed} · cibles < 44 px téléphone ${report.totals.smallTargetsPhone} / bureau ${report.totals.smallTargetsDesktop} (< 24 px : ${report.totals.smallTargetsDesktopUnder24}) · animations sous reduce ${report.totals.motionUnderReduce} · non mesurés ${report.totals.notMeasured} → ${OUT}`);
