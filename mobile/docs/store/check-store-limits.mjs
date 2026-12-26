#!/usr/bin/env node
// C2 (V2.1) — checks the store listings of mobile/docs/store before they are pasted into App Store Connect or the Play Console.
// Usage: node mobile/docs/store/check-store-limits.mjs            (table of counts; exit 1 on any problem)
//        node mobile/docs/store/check-store-limits.mjs --markdown (same table in Markdown, for README.md)
// Each field of a listing is the ```text block under a heading that names the field key in backticks (## Name — `name` …).
// Lengths are counted in Unicode code points (all texts here are in the Basic Multilingual Plane, so this is also the UTF-16 count the
// stores use); App Store keywords are counted in UTF-8 bytes (Apple's limit is 100 bytes: « é », « ä », « ü » count 2).
// Besides the limits it refuses: a missing or empty field, a keyword list with a space after a comma, an empty or repeated keyword,
// a URL outside https://titan-app.fr or whose page is not in the repository, an App Store text that names something the iOS launch
// does not have (purchases, subscriptions, ads other than « no ads », Google, step counting, HealthKit, Health Connect…), and in
// English and German a synonym that mobile/src/i18n/glossary.ts forbids.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..", "..");
const ORIGIN = "https://titan-app.fr";

const APP_STORE = {
  name: { max: 30 },
  subtitle: { max: 30 },
  promotional_text: { max: 170 },
  description: { max: 4000 },
  keywords: { max: 100, bytes: true },
  whats_new: { max: 4000 },
  support_url: { url: true },
  privacy_url: { url: true },
  marketing_url: { url: true },
};
const PLAY_STORE = { title: { max: 30 }, short_description: { max: 80 }, full_description: { max: 4000 } };
const LISTINGS = [
  ["app-store.fr.md", "fr", APP_STORE],
  ["app-store.en.md", "en", APP_STORE],
  ["app-store.de.md", "de", APP_STORE],
  ["play-store.fr.md", "fr", PLAY_STORE],
  ["play-store.en.md", "en", PLAY_STORE],
  ["play-store.de.md", "de", PLAY_STORE],
];

// The iOS launch is free: no purchase, no subscription, no ads, no Google sign-in, no HealthKit, no Health Connect, no step counting
// (Android only). An App Store text never names them; « sans publicité / no ads / ohne Werbung » is the only allowed mention of ads.
const NOT_ON_IOS = [
  /TITAN\s?\+/, /Coach Ultra/i, /abonnement|subscription|\bAbo\b/i, /achats? intégrés?|in-app purchase|In-App-Käuf|In-App-Kauf/i, /\bprix\b|\bprice|\bPreis/i,
  /Google/i, /HealthKit|Apple Health|Apple Santé/i, /Health Connect|Santé Connect|Gesundheit Connect/i, /Garmin|Strava/i,
  /\bsteps\b|\bSchritte\b|nombre de pas|podomètre|pedometer|Schrittzähler/i, /\bAndroid\b|Play Store|Google Play/i,
];
const ADS = /(\S+)\s+(publicités?|pubs?|ads|advertising|adverts?|Werbung)\b/gi;
const ADS_OK = /^(sans|no|ohne)$/i;

function glossaryAvoid() {
  const file = join(ROOT, "mobile", "src", "i18n", "glossary.ts");
  if (!existsSync(file)) return null;
  const avoid = { en: [], de: [] };
  for (const [, body] of readFileSync(file, "utf8").matchAll(/avoid:\s*\{([^}]*)\}/g)) {
    for (const [, lang, list] of body.matchAll(/(en|de):\s*\[([^\]]*)\]/g)) avoid[lang].push(...[...list.matchAll(/"([^"]+)"/g)].map((m) => m[1]));
  }
  return avoid;
}
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// English: whole word, any case (« program » is forbidden, « programme » is the word). German: the word and its inflections and
// compounds that start with it (« Bestleistung » also catches « Bestleistungen »), case-sensitive since nouns are capitalised.
const wordRe = (word, lang) => (lang === "en" ? new RegExp(`(?<!\\p{L})${escapeRe(word)}(?!\\p{L})`, "iu") : new RegExp(`(?<!\\p{L})${escapeRe(word)}`, "u"));

function parse(md) {
  const fields = {};
  for (const [, key, value] of md.matchAll(/^## [^\n]*?`([a-z_]+)`[^\n]*\n+```text\n([\s\S]*?)\n```/gm)) fields[key] = value;
  return fields;
}
function pageOf(url) {
  const path = url.slice(ORIGIN.length) || "/";
  return path === "/" ? "index.html" : path.endsWith("/") ? `${path.slice(1)}index.html` : `${path.slice(1)}.html`;
}

const problems = [];
const rows = [];
const avoid = glossaryAvoid();
if (!avoid) console.warn("warning: mobile/src/i18n/glossary.ts not found, glossary not checked");

for (const [file, lang, spec] of LISTINGS) {
  const path = join(HERE, file);
  if (!existsSync(path)) {
    problems.push(`${file}: missing file`);
    continue;
  }
  const fields = parse(readFileSync(path, "utf8"));
  for (const key of Object.keys(fields)) if (!spec[key]) problems.push(`${file}: unknown field \`${key}\``);
  for (const [key, rule] of Object.entries(spec)) {
    const value = fields[key];
    if (value === undefined || !value.trim()) {
      problems.push(`${file}: field \`${key}\` missing or empty`);
      continue;
    }
    if (value !== value.trim()) problems.push(`${file}: \`${key}\` starts or ends with a space`);
    if (rule.url) {
      const ok = value.startsWith(`${ORIGIN}/`) && !/\s/.test(value);
      if (!ok) problems.push(`${file}: \`${key}\` must be an ${ORIGIN}/ address`);
      else if (!existsSync(join(ROOT, pageOf(value)))) problems.push(`${file}: \`${key}\` ${value}: no page ${pageOf(value)} in the repository`);
      rows.push({ file, key, used: "—", max: "URL", unit: "", ok: ok });
      continue;
    }
    const used = rule.bytes ? Buffer.byteLength(value, "utf8") : [...value].length;
    const ok = used <= rule.max;
    if (!ok) problems.push(`${file}: \`${key}\` is ${used} ${rule.bytes ? "bytes" : "characters"}, limit ${rule.max}`);
    rows.push({ file, key, used, max: rule.max, unit: rule.bytes ? "bytes" : "chars", ok });
    if (key === "keywords") {
      if (/,\s|\s,/.test(value)) problems.push(`${file}: keywords: no space around commas`);
      const words = value.split(",");
      if (words.some((w) => !w.trim())) problems.push(`${file}: keywords: empty keyword`);
      const seen = new Set();
      for (const w of words.map((w) => w.toLowerCase())) {
        if (seen.has(w)) problems.push(`${file}: keywords: « ${w} » repeated`);
        seen.add(w);
      }
    }
    if (spec === APP_STORE) {
      for (const re of NOT_ON_IOS) if (re.test(value)) problems.push(`${file}: \`${key}\` names something the iOS launch does not have (${re})`);
      for (const [, before, word] of value.matchAll(ADS)) if (!ADS_OK.test(before)) problems.push(`${file}: \`${key}\`: « ${before} ${word} » — only « no ads » may be said`);
    }
    if (avoid && avoid[lang]) {
      for (const word of avoid[lang]) if (wordRe(word, lang).test(value)) problems.push(`${file}: \`${key}\` uses « ${word} », forbidden by the glossary`);
    }
  }
}

if (process.argv.includes("--markdown")) {
  console.log("| File | Field | Used | Limit |\n|---|---|---:|---:|");
  for (const r of rows) console.log(`| \`${r.file}\` | \`${r.key}\` | ${r.used} | ${r.max}${r.unit === "bytes" ? " bytes" : ""} |`);
} else {
  for (const r of rows) console.log(`${r.ok ? "ok  " : "OVER"} ${r.file.padEnd(17)} ${r.key.padEnd(18)} ${String(r.used).padStart(5)} / ${r.max}${r.unit === "bytes" ? " bytes" : ""}`);
}
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log(`\nStore listings OK (${LISTINGS.length} files, ${rows.length} fields).`);
