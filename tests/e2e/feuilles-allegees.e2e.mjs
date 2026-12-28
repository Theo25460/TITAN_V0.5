// F28 : une feuille de style publiée sans ses commentaires dit au navigateur exactement la même chose que sa source, règle par règle.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { chromium } from "playwright";
import { allegerFeuille } from "../../tools/lib/alleger.mjs";
import { HORS_LIGNE } from "../../tools/lib/hors-ligne.mjs";

const CSS = new URL("../../css/", import.meta.url).pathname;

test("chaque feuille allégée donne les mêmes règles que sa source", async () => {
  const navigateur = await chromium.launch({ args: HORS_LIGNE, ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
  try {
    const page = await navigateur.newPage();
    const feuilles = readdirSync(CSS, { recursive: true }).map(String).filter((f) => f.endsWith(".css"));
    assert.ok(feuilles.length > 20, `${feuilles.length} feuilles lues`);
    for (const f of feuilles) {
      const source = readFileSync(CSS + f, "utf8");
      const [avant, apres] = await page.evaluate((textes) => textes.map((texte) => {
        const s = new CSSStyleSheet();
        s.replaceSync(texte);
        // Une variable garde ses espaces tels quels : ils ne se voient pas à l'écran.
        return [...s.cssRules].map((r) => r.cssText.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " "));
      }), [source, allegerFeuille(source)]);
      const ecart = avant.findIndex((r, i) => r !== apres[i]);
      assert.ok(ecart === -1 && avant.length === apres.length, `${f} : « ${avant[ecart]?.slice(0, 200)} » devient « ${apres[ecart]?.slice(0, 200)} »`);
    }
  } finally {
    await navigateur.close();
  }
});
