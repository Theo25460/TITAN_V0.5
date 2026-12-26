// C2 (V2.1) — English and German public pages (tools/build-public-i18n.mjs). French is the reference: each translated page exists in en/
// and de/, says its language, declares the same hreflang set as its French source (both ways), keeps no French paragraph, and the legal
// pages say that they are machine translations and that the French version prevails. The figures of a legal text (durations, limits,
// ages, versions) must be the same as in the French text: a translation never adds or drops a retention period or a limit.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { TRANSLATIONS } from "../tools/lib/public-template.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const ORIGIN = "https://titan-app.fr";
const LANGS = ["en", "de"];
const LEGAL = ["/legal_privacy", "/supprimer-mon-compte"];
const file = (path) => (path === "/" ? "index.html" : path.endsWith("/") ? `${path.slice(1)}index.html` : `${path.slice(1)}.html`);
const read = (path) => readFileSync(`${ROOT}${file(path)}`, "utf8");
const hreflang = (html) => Object.fromEntries([...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((m) => [m[1], m[2]]));
const main = (html) => html.split('<main id="contenu">')[1].split("</main>")[0];
const text = (html) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
const sitemap = readFileSync(`${ROOT}sitemap.xml`, "utf8");

test("every French page with a translation has its English and German page, with the right language and canonical", () => {
  assert.ok(Object.keys(TRANSLATIONS).length >= 5, "landing, getting started, support, account deletion, privacy");
  for (const [source, alternates] of Object.entries(TRANSLATIONS)) {
    assert.ok(existsSync(`${ROOT}${file(source)}`), `${source}: French source exists`);
    for (const lang of LANGS) {
      const path = alternates[lang];
      assert.match(path, new RegExp(`^/${lang}/`), `${source}: the ${lang} page lives in /${lang}/`);
      assert.ok(existsSync(`${ROOT}${file(path)}`), `${path}: file ${file(path)} exists`);
      const html = read(path);
      assert.match(html, new RegExp(`<html lang="${lang}"`), `${path}: <html lang="${lang}">`);
      assert.match(html, new RegExp(`<link rel="canonical" href="${ORIGIN}${path}">`), `${path}: canonical names the page itself`);
      assert.match(html, new RegExp(`<meta property="og:url" content="${ORIGIN}${path}">`), `${path}: og:url`);
      assert.ok(sitemap.includes(`<loc>${ORIGIN}${path}</loc>`), `${path}: listed in sitemap.xml`);
      assert.doesNotMatch(html, /name="robots" content="noindex/, `${path}: indexable`);
    }
  }
});

test("hreflang is the same complete set on the French source and on each translation (reciprocity, x-default = French)", () => {
  for (const [source, alternates] of Object.entries(TRANSLATIONS)) {
    const expected = { fr: `${ORIGIN}${source}`, en: `${ORIGIN}${alternates.en}`, de: `${ORIGIN}${alternates.de}`, "x-default": `${ORIGIN}${source}` };
    for (const path of [source, alternates.en, alternates.de]) assert.deepEqual(hreflang(read(path)), expected, `${path}: hreflang set`);
  }
});

// L9 (PUB-09): the switcher left the top of <main>, where it filled the first screen. It is in the footer and in the menu, both on every page
// of the set; tests/e2e/public-gabarits.e2e.mjs measures its 44 px targets and its absence from the first screen.
test("each page of a translated set links to its other languages with plain links (no script), in the footer and in the menu", () => {
  for (const [source, alternates] of Object.entries(TRANSLATIONS)) {
    for (const [lang, path] of [["fr", source], ["en", alternates.en], ["de", alternates.de]]) {
      const html = read(path);
      const [head, foot] = [html.split('<main id="contenu">')[0], html.split("</main>")[1]];
      assert.doesNotMatch(main(html), /class="pub-langues"/, `${path}: no language switcher in <main>`);
      for (const [place, part] of [["menu", head], ["footer", foot]]) {
        const switchers = [...part.matchAll(/<nav class="pub-langues" aria-label="[^"]+">([\s\S]*?)<\/nav>/g)];
        assert.equal(switchers.length, 1, `${path}: one language switcher in the ${place}`);
        for (const other of ["fr", "en", "de"].filter((l) => l !== lang)) {
          const target = other === "fr" ? source : alternates[other];
          assert.ok(switchers[0][1].includes(`<a href="${target}" hreflang="${other}" lang="${other}"`), `${path}: link to ${target} in the ${place}`);
        }
        assert.match(switchers[0][1], new RegExp(`<span lang="${lang}" aria-current="page"`), `${path}: current language named, not linked, in the ${place}`);
      }
    }
  }
});

// French function words that English and German texts do not use (« du » and « des » are German words too, so they are not counted).
const FRENCH = new Set(["le", "la", "les", "une", "est", "pour", "avec", "dans", "sur", "ton", "tes", "ta", "et", "ou", "qui", "que", "au", "aux", "nous", "vous", "pas", "ce", "cette", "mais", "sont", "peut", "ne", "ses", "leur", "très", "aussi"]);
test("no French paragraph is left in a translated page (outside elements marked lang=\"fr\")", () => {
  for (const alternates of Object.values(TRANSLATIONS)) {
    for (const lang of LANGS) {
      const path = alternates[lang];
      const body = main(read(path)).replace(/<([a-z]+)[^>]*\slang="fr"[^>]*>[\s\S]*?<\/\1>/g, " ");
      const blocks = [...body.matchAll(/<(p|li|td|th|summary|h[1-3]|span|strong|a)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => text(m[2])).filter(Boolean);
      assert.ok(blocks.length > 5, `${path}: text blocks read`);
      for (const block of blocks) {
        const words = block.toLowerCase().replace(/[“”„"«»().,;:!?’']/g, " ").split(/\s+/).filter(Boolean);
        if (words.length < 6) continue;
        const french = words.filter((w) => FRENCH.has(w)).length;
        assert.ok(french / words.length < 0.15, `${path}: French text left? « ${block.slice(0, 120)} »`);
      }
    }
  }
});

test("legal translations open with the machine-translation notice and say that the French version prevails", () => {
  const NOTICE = { en: [/machine translation/i, /French version prevails/i], de: [/maschinelle Übersetzung/i, /französische Fassung maßgeblich/i] };
  for (const source of LEGAL) {
    for (const lang of LANGS) {
      const path = TRANSLATIONS[source][lang];
      const doc = main(read(path)).split('<div class="pub-doc">')[1];
      assert.ok(doc, `${path}: legal document body`);
      const notice = doc.match(/^<p class="pub-note" data-i18n-notice>([\s\S]*?)<\/p>/);
      assert.ok(notice, `${path}: the notice is the first element of the document`);
      for (const re of NOTICE[lang]) assert.match(text(notice[1]), re, `${path}: notice says ${re}`);
      assert.ok(notice[1].includes(`href="${source}"`), `${path}: notice links the French original`);
    }
  }
  for (const alternates of Object.values(TRANSLATIONS)) {
    for (const lang of LANGS) assert.match(read(alternates[lang]), /<p class="pub-fine" data-i18n-machine>[^<]+<\/p>/, `${alternates[lang]}: footer says the page is a machine translation`);
  }
});

test("legal translations keep the figures and the contact of the French text (durations, limits, ages, versions)", () => {
  // Numbers are compared without their separators (3 000 / 3,000 / 3.000) and in order of appearance would be too strict across
  // languages, so the multiset is compared.
  const figures = (html) => text(main(html).replace(/<nav\b[\s\S]*?<\/nav>/g, " ")).replace(/(\d)[\s .,](?=\d{3}\b)/g, "$1").match(/\d+/g).sort();
  for (const source of LEGAL) {
    const fr = read(source);
    for (const lang of LANGS) {
      const html = read(TRANSLATIONS[source][lang]);
      assert.deepEqual(figures(html), figures(fr), `${TRANSLATIONS[source][lang]}: same figures as ${source}`);
      assert.ok(html.includes("mailto:titanteam.app@gmail.com"), `${TRANSLATIONS[source][lang]}: same contact address`);
    }
  }
});

test("translated pages load no application script and no third-party script", () => {
  for (const alternates of Object.values(TRANSLATIONS)) {
    for (const lang of LANGS) {
      const scripts = [...read(alternates[lang]).matchAll(/<script\b[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1].split("?")[0]);
      assert.deepEqual(scripts.filter((src) => !["/js/pwa.js", "/js/passage.js", "/js/play-store.js"].includes(src)), [], alternates[lang]);
    }
  }
});

// mobile/src/i18n/glossary.ts: one idea keeps one word across the app, the website and the store listings.
const AVOID = { en: [/\bdiary\b/i, /\bworkout session/i, /\bkeeper\b/i, /\bprogram\b/i], de: [/\bSitzung\b/, /\bSession\b/, /\bLogbuch\b/, /\bBestleistung/, /\bZielsetzung/, /\bStufe\b/, /\bGuthaben\b/, /\bMünzen\b/, /\bHüter/, /\bSynchronisation\b/, /\bSync\b/, /\bAccount\b/, /\bKennwort\b/, /\bZustimmung\b/, /\bErlaubnis\b/, /\bTrainer(in)?\b/] };
test("translated pages follow the glossary (no forbidden synonym)", () => {
  for (const alternates of Object.values(TRANSLATIONS)) {
    for (const lang of LANGS) {
      const words = text(main(read(alternates[lang])));
      for (const re of AVOID[lang]) assert.doesNotMatch(words, re, `${alternates[lang]}: ${re}`);
    }
  }
});

// mobile/docs/store: App Store and Play listings (EN/DE machine translations). The checker refuses an overflow of a store limit, a
// keyword list with spaces, a dead URL, an App Store text that promises what the iOS launch does not have, and a glossary synonym.
test("store listings stay within the store limits and promise nothing the iOS launch does not have", () => {
  const run = spawnSync(process.execPath, [`${ROOT}mobile/docs/store/check-store-limits.mjs`], { encoding: "utf8" });
  assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
  const readme = readFileSync(`${ROOT}mobile/docs/store/README.md`, "utf8");
  assert.match(readme, /machine translations, NOT reviewed by a person/, "README says the EN/DE texts are not reviewed");
  for (const file of ["app-store.en.md", "app-store.de.md", "play-store.en.md", "play-store.de.md"]) {
    assert.match(readFileSync(`${ROOT}mobile/docs/store/${file}`, "utf8"), /Machine translation, not reviewed|Maschinelle Übersetzung, von keinem Menschen geprüft/, file);
  }
});
