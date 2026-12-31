// F5 : le paquet publié ne porte plus les images que rien n'affiche, et aucune adresse d'image n'y est cassée.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";

const lire = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const PAGES = ["aujourdhui", "training", "journal", "stats", "records", "objectifs", "prevoir", "sortie", "adventure", "profile", "reglages", "notifications", "social", "coaching", "boutique", "onboarding", "login", "service", "lire-mon-carnet"];

/** Construit un petit site avec le vrai outil, dans un dossier à part. */
function construire(plus = {}) {
  const dir = mkdtempSync(join(tmpdir(), "titan-images-")), outil = lire("tools/build-public.mjs");
  const fichiers = {
    "tools/build-public.mjs": outil, "tools/lib/build-context.mjs": lire("tools/lib/build-context.mjs"), "tools/lib/alleger.mjs": lire("tools/lib/alleger.mjs"),
    "index.html": "<h1>TITAN</h1>", "sw.js": "const PRECACHE = [/* PRECACHE */];", "network-error.html": "hors ligne", "manifest.json": "{}", "favicon.ico": "x",
    "image/logo-192.png": "x", "css/fonts/archivo-latin-variable.woff2": "x", "js/vendor/qrcode-generator-1.4.4.js": "/* */", "js/vendor/tz-lookup-11.8.0.js": "/* */", "js/core/gpx-worker.js": "/* */", "js/app/carnet.js": "/* */",
    ...Object.fromEntries(PAGES.map((p) => [`${p}.html`, "<h1>Page</h1>"])),
    // Les images que l'outil met de côté pour le hors-ligne : ses propres listes.
    ...Object.fromEntries([...outil.matchAll(/for \(const (img|portrait|rank) of \[([^\]]+)\]/g)].flatMap(([, genre, noms]) => [...noms.matchAll(/'([^']+)'/g)].map(([, n]) => [{ img: `assets/renaissance/${n}.webp`, portrait: `assets/portraits/${n}-s.webp`, rank: `assets/insignes/grade-${n}-256.webp` }[genre], "x"]))),
    "assets/insignes/plats.svg": "<svg/>",
    "image/relief/entree.webp": "relief", "image/relief/accueil-large.webp": "relief", "image/relief/lac.webp": "relief",
    ...plus,
  };
  for (const [nom, contenu] of Object.entries(fichiers)) { mkdirSync(dirname(join(dir, nom)), { recursive: true }); writeFileSync(join(dir, nom), contenu); }
  const r = spawnSync(process.execPath, [join(dir, "tools/build-public.mjs")], { encoding: "utf8" });
  return { r, dir, la: (f) => existsSync(join(dir, "dist", f)), fini: () => rmSync(dir, { recursive: true, force: true }) };
}

test("les images sans usage restent dans le dépôt, pas dans le paquet ; celles que la base ou un écran peut nommer y sont", () => {
  const sorties = ["image/boss/boss_12.webp", "image/mob/mob_3.webp", "image/avatar/avatar_10.webp", "image/avatar/avatar_1.png", "image/editorial/hero.webp", "image/editorial/hero-small.webp", "image/og-titan-os.png", "assets/objects/relique-maitrise-256.webp", "assets/objects/coffre-tactique-96.webp", "assets/ranks/titan-256.webp", "assets/ranks/titan-512.webp",
    "assets/renaissance/guardian-aube.webp", "assets/renaissance/guardian-aurores-s.webp", "assets/renaissance/valley.webp", "assets/renaissance/valley-small.webp", "assets/renaissance/forge-xs.webp"];
  const gardees = ["image/shop/titan-plus-v89.webp", "image/editorial/valley-hero-800.webp", "assets/objects/sceau-exploration-256.webp", "image/og-titan.jpg", "image/titan-plus-logo.svg",
    "assets/insignes/aube-9-256.webp", "assets/renaissance/scout.webp", "assets/renaissance/scout-s.webp", "assets/renaissance/sentinel.webp"]; // l'ancien portrait par défaut : gardé, pour pouvoir y revenir
  const s = construire(Object.fromEntries([...sorties, ...gardees].map((f) => [f, "x"])));
  try {
    assert.equal(s.r.status, 0, s.r.stderr);
    for (const f of sorties) { assert.equal(s.la(f), false, f); assert.ok(existsSync(join(s.dir, f)), `${f} n'est pas effacé du dépôt`); }
    for (const f of gardees) assert.ok(s.la(f), f);
  } finally { s.fini(); }
});

test("une adresse d'image cassée arrête la construction, dans une page, un script ou une feuille de style", () => {
  for (const [fichier, contenu] of [
    ["index.html", '<img src="/image/boss/boss_1.webp" alt="">'],
    ["js/a.js", "const x = '/assets/objects/absente-96.webp';"],
    ["css/a.css", ".a { background: url(/image/absente.png); }"],
    ["about.html", '<meta property="og:image" content="https://titan-app.fr/image/og-titan-os.png">'],
  ]) {
    const s = construire({ [fichier]: contenu, "image/boss/boss_1.webp": "x", "image/og-titan-os.png": "x" });
    try { assert.notEqual(s.r.status, 0, fichier); assert.match(s.r.stderr, /Image address missing from dist/); } finally { s.fini(); }
  }
  const bon = construire({ "index.html": '<img srcset="/image/a.webp 1x, /image/b.webp 2x" src="/image/a.webp?v=1" alt="">', "image/a.webp": "x", "image/b.webp": "x" });
  try { assert.equal(bon.r.status, 0, bon.r.stderr); } finally { bon.fini(); }
});
