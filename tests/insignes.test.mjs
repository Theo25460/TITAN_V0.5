// F8 : les grades et les insignes. Chaque identifiant du produit a son dessin, partout le même, léger, et rien de l'ancien ne se voit.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { DESSINS, feuille, IMAGES, images, module_ } from "../tools/insignes/poser.mjs";
import insignes from "../js/core/insignes.js";
import "../js/core/format.js";
import E from "../js/core/endurance.js";
import career from "../js/core/career.js";
import effort from "../js/core/effort.js";
import "../js/renaissance-catalog.js";

const url = (p) => new URL(`../${p}`, import.meta.url), lire = (p) => readFileSync(url(p), "utf8");
const { cle, CLES, GRADES } = insignes;
const suivis = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "*.js", "*.html", "*.css", "mobile/src"], { cwd: url(""), encoding: "utf8" }).split("\n").filter((f) => /\.(?:js|html|css|tsx?)$/.test(f) && !/^(?:tests|tools|mobile\/__tests__|docs|design)\//.test(f) && existsSync(url(f)));

test("les sept grades sont ceux des règles, et chaque chapitre d'aventure a son insigne", () => {
  assert.deepEqual(GRADES, effort.RANKS.map((r) => r.id));
  for (const w of globalThis.TitanCodex.worlds) for (const c of w.chapters) assert.equal(cle(`chapter:${w.id}:${c.index}`), `${w.id}-${c.index}`);
  assert.equal(CLES.length, 70);
  assert.equal(new Set(CLES).size, 70);
});

test("les étapes que le produit sait donner ont leur dessin ; un identifiant inconnu n'en a pas", () => {
  const nombres = (fichier, nom) => JSON.parse(lire(fichier).match(new RegExp(`${nom} = (\\[[\\d, ]+\\])`))[1]);
  for (const [f, seances, heures] of [["js/app/aventure-carnet.js", "ETAPES", "HEURES"], ["mobile/src/lib/badges.ts", "SESSION_STEPS", "HOUR_STEPS"]]) {
    for (const n of nombres(f, seances)) assert.equal(cle(`sessions:${n}`), `seances-${n}`);
    for (const n of nombres(f, heures)) assert.equal(cle(`hours:${n}`), `heures-${n}`);
  }
  for (const [famille, pas] of [["distance", E.DISTANCE_KM], ["duration", E.DURATION_H], ["elevation", E.ELEVATION_M]]) for (const n of pas) assert.ok(cle(`endurance:${famille}:${n}`), `${famille} ${n}`);
  assert.equal(cle("exp:42"), "expedition");
  assert.equal(cle("single:bike:100"), "distance-100");
  // Une étape de la carrière sans dessin garde un simple signe : elle ne prend pas l'insigne d'une autre.
  for (const x of ["sessions:150", "hours:200", "foot:100", "bike:500", "elevation:1000", "single:foot:10", "chapter:lune:1", "chapter:aube:0", "exp:", "", null, undefined, "constructor:x"]) assert.equal(cle(x), "", String(x));
  assert.ok(career.SESSION_MARKS.includes(150));
});

test("chaque dessin existe en relief et à plat, transparent, à la bonne taille, et reste léger", () => {
  let petites = 0;
  for (const nom of DESSINS) for (const cote of [256, 512]) {
    const f = readFileSync(url(`assets/insignes/${nom}-${cote}.webp`));
    assert.deepEqual([f.subarray(0, 4).toString(), f.subarray(8, 16).toString()], ["RIFF", "WEBPVP8X"], nom);
    assert.ok(f[20] & 0x10, `${nom} : le fond est transparent`);
    assert.deepEqual([1 + f.readUIntLE(24, 3), 1 + f.readUIntLE(27, 3)], [cote, cote]);
    assert.ok(f.length <= (cote === 256 ? 20 : 48) * 1024, `${nom}-${cote} : ${f.length} octets`);
    if (cote === 256) petites += f.length;
  }
  assert.ok(petites < 1024 * 1024, "un Carnet entier pèse moins d'un mégaoctet");
  const svg = lire("assets/insignes/plats.svg");
  assert.deepEqual([...svg.matchAll(/<symbol id="([^"]+)"/g)].map((m) => m[1]), DESSINS);
  assert.doesNotMatch(svg, /<script|<image|href=|\son\w+=/i);
});

test("les fichiers posés sont ceux des dessins acceptés, sur le site et dans l'application", () => {
  assert.equal(lire("assets/insignes/plats.svg"), feuille(), "node tools/insignes/poser.mjs");
  assert.equal(lire("mobile/src/core/insignes.generated.ts"), module_());
  assert.equal(lire("mobile/src/core/insigneImages.generated.ts"), images());
  for (const x of IMAGES) assert.ok(readFileSync(url(`mobile/assets/insigne/${x}.webp`)).equals(readFileSync(url(`assets/insignes/${x}.webp`))), x);
  for (const nom of DESSINS) assert.ok(readFileSync(url(`design/insignes/rendus/${nom.startsWith("grade-") ? nom : `insigne-${nom}`}-512.webp`)).equals(readFileSync(url(`assets/insignes/${nom}-512.webp`))), nom);
});

test("aucun écran ne nomme plus un ancien grade peint, et les pages qui montrent un insigne chargent sa table", () => {
  const anciens = suivis.filter((f) => /assets\/ranks?\/|sceau-exploration/.test(lire(f)));
  assert.deepEqual(anciens, []);
  for (const f of ["titan", "legende"]) assert.ok(existsSync(url(`assets/ranks/${f}-256.webp`)), "l'ancien reste dans le dépôt, pour pouvoir y revenir");
  for (const page of ["adventure", "profile", "athlete", "stats"]) {
    const html = lire(`${page}.html`);
    // En bas de page, avec les règles : elle ne retarde pas les premières formes.
    assert.ok(html.indexOf("/js/core/insignes.js") > html.indexOf("</main>"), page);
  }
});
