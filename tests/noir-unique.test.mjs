// PLT-05 : un seul noir, #090C10, dans la barre du navigateur, l'application installée et les gabarits qui produisent les pages.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const RACINE = new URL("..", import.meta.url).pathname;
const lire = (chemin) => readFileSync(RACINE + chemin, "utf8");
const NOIR = JSON.parse(lire("design/jetons.json")).couleurs.fond;
const pages = ["", "en/", "de/"].filter((d) => existsSync(RACINE + d)).flatMap((d) => readdirSync(RACINE + d).filter((n) => n.endsWith(".html")).map((n) => d + n));
const valeurs = (texte) => [...texte.matchAll(/<meta\b[^>]*name=["']theme-color["'][^>]*>/gi)].map((m) => m[0].match(/content=["']([^"']+)["']/i)?.[1]);

test("toutes les pages annoncent le même noir au navigateur", () => {
  assert.equal(String(NOIR.valeur ?? NOIR).toUpperCase(), "#090C10");
  assert.ok(pages.length > 80, `${pages.length} pages lues`);
  const autres = pages.flatMap((p) => { const v = valeurs(lire(p)); return v.length > 1 || v.some((c) => c.toUpperCase() !== "#090C10") ? [`${p} : ${v}`] : []; });
  assert.deepEqual(autres, []);
});

test("une page de l'application ou du site public sans couleur de barre est connue et assumée", () => {
  const sans = pages.filter((p) => valeurs(lire(p)).length === 0);
  assert.deepEqual(sans, ["googleb8fedd43e28cf7d4.html"]);
});

test("l'application installée et les gabarits portent le même noir", () => {
  const manifeste = JSON.parse(lire("manifest.json"));
  assert.deepEqual([manifeste.background_color, manifeste.theme_color].map((c) => c.toUpperCase()), ["#090C10", "#090C10"]);
  for (const f of ["tools/lib/public-template.mjs", "tools/relaunch-v100.mjs"]) for (const c of valeurs(lire(f))) assert.equal(c.toUpperCase(), "#090C10", f);
});
