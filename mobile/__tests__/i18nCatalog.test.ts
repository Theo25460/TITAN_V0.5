/* C2 — automatic control of the FR/EN/DE catalogues: same keys, same placeholders, same plural shape, no empty or
   untranslated sentence left in English or German by mistake, no key used in the code that the catalogue lacks,
   glossary respected, German length watched. (The compiler already refuses a missing key: these checks also cover the
   runtime registry and the dynamic keys.) */
import * as fs from "fs";
import * as path from "path";
import { DOMAINS, CATALOGS } from "../src/i18n/messages";
import { GLOSSARY } from "../src/i18n/glossary";
import type { Message } from "../src/i18n/define";

const LANGS = ["fr", "en", "de"] as const;
const placeholders = (m: Message) => {
  const texts = typeof m === "string" ? [m] : Object.values(m);
  return [...new Set(texts.flatMap((x) => [...x.matchAll(/\{(\w+)\}/g)].map((r) => r[1])))].sort();
};
/** Sentences legitimately identical in the three languages (brand, units, language names, "OK", values joined by a comma…). */
const SAME_ALLOWED = /^(OK|Notifications|TITAN\+?|Garmin|GPX|XP|Email|E-mail|Status|Pause|Records?|Rekorde?|Français|English|Deutsch|Coach|Coach Ultra|Ultra|Strava|Health Connect|\{count\} sources|—|·|(?:\{\w+\}|[\s.,:%+-])+|[\d\s{}\w.,:/%+-]{0,12})$/;

describe("message catalogues", () => {
  test("no key is defined by two domains", () => {
    const seen = new Map<string, string>();
    for (const [name, d] of Object.entries(DOMAINS))
      for (const k of Object.keys(d.fr)) {
        expect(seen.has(k) ? `${k} in ${seen.get(k)} and ${name}` : null).toBeNull();
        seen.set(k, name);
      }
  });

  test("every key is prefixed with its domain", () => {
    const bad: string[] = [];
    for (const [name, d] of Object.entries(DOMAINS)) for (const k of Object.keys(d.fr)) if (!k.startsWith(`${name}.`) && !(name === "common" && /^(common|language|glossary)\./.test(k))) bad.push(k);
    expect(bad).toEqual([]);
  });

  test("English and German have exactly the French keys, placeholders and plural shape", () => {
    const problems: string[] = [];
    const fr = CATALOGS.fr;
    for (const lang of ["en", "de"] as const) {
      const cat = CATALOGS[lang];
      for (const k of Object.keys(fr)) {
        const a = fr[k], b = cat[k];
        if (b === undefined) { problems.push(`${lang}: missing ${k}`); continue; }
        if (typeof a !== typeof b) problems.push(`${lang}: ${k} plural shape differs`);
        if (placeholders(a).join() !== placeholders(b).join()) problems.push(`${lang}: ${k} placeholders ${placeholders(b)} ≠ ${placeholders(a)}`);
      }
      for (const k of Object.keys(cat)) if (fr[k] === undefined) problems.push(`${lang}: extra ${k}`);
    }
    expect(problems).toEqual([]);
  });

  test("no empty sentence, and plurals have one and other", () => {
    const problems: string[] = [];
    for (const lang of LANGS)
      for (const [k, m] of Object.entries(CATALOGS[lang])) {
        if (typeof m === "string") { if (!m.trim()) problems.push(`${lang}:${k} empty`); }
        else if (!m.one?.trim() || !m.other?.trim()) problems.push(`${lang}:${k} incomplete plural`);
      }
    expect(problems).toEqual([]);
  });

  test("English and German sentences are not French left untranslated", () => {
    const same: string[] = [];
    for (const lang of ["en", "de"] as const)
      for (const [k, m] of Object.entries(CATALOGS[lang])) {
        const f = CATALOGS.fr[k];
        if (typeof m === "string" && m === f && !SAME_ALLOWED.test(m) && m.length > 3) same.push(`${lang}:${k} = « ${m} »`);
      }
    expect(same).toEqual([]);
  });

  test("French typographic marks do not leak into English and German", () => {
    const leaks: string[] = [];
    for (const lang of ["en", "de"] as const)
      for (const [k, m] of Object.entries(CATALOGS[lang])) {
        const texts = typeof m === "string" ? [m] : Object.values(m);
        for (const x of texts) if (/[«»]|\s[?!:;](\s|$)|\bséance|\bjournal de|\bto\s+t’/i.test(x)) leaks.push(`${lang}:${k} « ${x} »`);
      }
    expect(leaks).toEqual([]);
  });

  test("glossary: each language uses its chosen word, never a forbidden synonym", () => {
    const problems: string[] = [];
    for (const g of GLOSSARY)
      for (const lang of ["en", "de"] as const) {
        const forbidden = g.avoid?.[lang] ?? [];
        for (const [k, m] of Object.entries(CATALOGS[lang])) {
          const texts = typeof m === "string" ? [m] : Object.values(m);
          for (const x of texts) for (const bad of forbidden) if (new RegExp(`\\b${bad}\\b`, "i").test(x)) problems.push(`${lang}:${k} uses « ${bad} » (glossary « ${g.fr} » → « ${g[lang]} »)`);
        }
      }
    expect(problems).toEqual([]);
  });

  test("German texts that run much longer than French are listed (layout check on small iPhones)", () => {
    const long: { key: string; ratio: number }[] = [];
    for (const [k, m] of Object.entries(CATALOGS.de)) {
      const f = CATALOGS.fr[k];
      const a = typeof f === "string" ? f : f.other, b = typeof m === "string" ? m : m.other;
      if (a.length >= 8 && b.length / a.length > 1.6 && b.length > 24) long.push({ key: k, ratio: Math.round((b.length / a.length) * 100) / 100 });
    }
    // Not a failure: the report docs/C2 lists them for the capture review. The ceiling catches an accident (wrong paste).
    fs.mkdirSync(path.join(__dirname, "../docs/i18n"), { recursive: true });
    fs.writeFileSync(path.join(__dirname, "../docs/i18n/de-long-texts.json"), JSON.stringify(long.sort((x, y) => y.ratio - x.ratio), null, 1) + "\n");
    for (const l of long) expect(l.ratio).toBeLessThan(3.2);
  });
});

describe("keys used in the code", () => {
  const SRC = path.join(__dirname, "../src");
  const files: string[] = [];
  const walk = (d: string) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!p.includes(`${path.sep}i18n`) && !p.includes(`${path.sep}core${path.sep}web`)) walk(p); }
    else if (/\.(ts|tsx)$/.test(e.name)) files.push(p);
  });
  walk(SRC);

  test("every literal key passed to t() or rich() exists in the French catalogue", () => {
    const unknown: string[] = [];
    for (const f of files) {
      const src = fs.readFileSync(f, "utf8");
      if (!/from "(\.\.\/)+i18n"/.test(src)) continue; // other files may have a local t() (e.g. adventure pilot texts)
      for (const m of src.matchAll(/\b(?:t|rich)\(\s*"([a-z][\w-]*\.[\w.-]+)"/g)) if (CATALOGS.fr[m[1]] === undefined) unknown.push(`${path.relative(SRC, f)}: ${m[1]}`);
    }
    expect(unknown).toEqual([]);
  });

  test("every catalogue key is used somewhere (literal, or a documented dynamic prefix)", () => {
    const all = files.map((f) => fs.readFileSync(f, "utf8")).join("\n");
    const dynamicPrefixes = [...all.matchAll(/i18n-dynamic:\s*"([\w.-]+)"/g)].map((m) => m[1]);
    const unused = Object.keys(CATALOGS.fr).filter((k) => !all.includes(`"${k}"`) && !dynamicPrefixes.some((p) => k.startsWith(p)));
    expect(unused).toEqual([]);
  });
});
