// PLT-05 : la barre du navigateur, l'application installée et les gabarits portent le fond de la charte, clair ou sombre, et aucun autre.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const RACINE = new URL("..", import.meta.url).pathname;
const lire = (chemin) => readFileSync(RACINE + chemin, "utf8");
const { clair: CLAIR, sombre: SOMBRE } = JSON.parse(lire("design/jetons.json")).couleurs.fond;
const pages = ["", "en/", "de/"].filter((d) => existsSync(RACINE + d)).flatMap((d) => readdirSync(RACINE + d).filter((n) => n.endsWith(".html")).map((n) => d + n));
const metas = (texte) => [...texte.matchAll(/<meta\b[^>]*name=["']theme-color["'][^>]*>/gi)].map((m) => ({ couleur: m[0].match(/content=["']([^"']+)["']/i)?.[1].toUpperCase(), mode: m[0].match(/media=["']\(prefers-color-scheme: (light|dark)\)["']/)?.[1] ?? "" }));
const valeurs = (texte) => metas(texte).map((m) => m.couleur);
const DEUX = [{ couleur: CLAIR, mode: "light" }, { couleur: SOMBRE, mode: "dark" }];
/** Le jeu garde son décor de nuit : une seule couleur, la sombre. */
const NUIT = [{ couleur: SOMBRE, mode: "" }];

test("toutes les pages annoncent au navigateur les deux fonds de la charte", () => {
  assert.deepEqual([CLAIR, SOMBRE], ["#FFFFFF", "#0F2A31"]);
  assert.ok(pages.length > 80, `${pages.length} pages lues`);
  const autres = pages.flatMap((p) => { const html = lire(p), v = metas(html); return v.length && JSON.stringify(v) !== JSON.stringify(/data-theme-fixe/.test(html) ? NUIT : DEUX) ? [`${p} : ${JSON.stringify(v)}`] : []; });
  assert.deepEqual(autres, []);
});

test("une page de l'application ou du site public sans couleur de barre est connue et assumée", () => {
  const sans = pages.filter((p) => valeurs(lire(p)).length === 0);
  assert.deepEqual(sans, ["googleb8fedd43e28cf7d4.html"]);
});

test("l'application installée et les gabarits portent les mêmes fonds", () => {
  const manifeste = JSON.parse(lire("manifest.json"));
  assert.deepEqual([manifeste.background_color, manifeste.theme_color].map((c) => c.toUpperCase()), [CLAIR, CLAIR]);
  for (const f of ["tools/lib/public-template.mjs", "tools/relaunch-v100.mjs"]) assert.deepEqual(metas(lire(f)), DEUX, f);
});
