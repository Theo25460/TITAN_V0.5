// Audit 01, C1 : « Drapeaux » montre les clés que le code lit, avec leur état. Ce test relit le code : une clé ajoutée, retirée ou
// déplacée sans mettre js/admin-drapeaux.js à jour est nommée ici.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const root = new URL("..", import.meta.url).pathname;
const read = (path) => readFileSync(root + path, "utf8");
const { DRAPEAUX, FAMILLES, etat, inventaire } = createRequire(import.meta.url)("../js/admin-drapeaux.js");

const KEY = /^[a-z][a-z0-9_.-]{2,48}$/;
/* Les écritures d'une lecture de drapeau : un appel (titanFlags.enabled, drapeau, useServerFlag, private.titan_flag_on), une constante
   (flag: "…", GUILD_REPORT_FLAG = "…"), une case d'un tableau de drapeaux, et toute clé « screens.… » ou « ads.… » citée. */
const CALL = /\b(?:enabled|drapeau|useServerFlag|titan_flag_on)\s*(?:\?\.)?\(((?:[^()'"`]|'[^'\n]*'|"[^"\n]*"|`[^`\n]*`)*)\)/g;
const PATTERNS = [
  /\b(?:flag|drapeau|[A-Za-z_]*FLAG)\s*[:=]\s*["'`]([^"'`\n]+)["'`]/g,
  /\bflags\s*(?:\?\.)?\[\s*["'`]([^"'`\n]+)["'`]\s*\]/g,
  /\bf\[\s*["'`]([^"'`\n]+)["'`]\s*\]\s*===\s*true/g,
  /fetchPublicFlags\(\)\)\s*\[\s*["'`]([^"'`\n]+)["'`]/g,
  /["'`]((?:screens|ads)\.[a-z0-9_.]+)["'`]/g,
];
const withoutComments = (text, sql) => sql ? text.replace(/^\s*--.*$/gm, "") : text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[\s;{}(,])\/\/.*$/gm, "$1");
function keysOf(text, sql = false) {
  const code = withoutComments(text, sql), found = new Set();
  for (const call of code.matchAll(CALL)) for (const [, key] of call[1].matchAll(/["'`]([^"'`\n]+)["'`]/g)) found.add(key);
  for (const pattern of PATTERNS) for (const [, key] of code.matchAll(pattern)) found.add(key);
  return [...found].filter((key) => KEY.test(key));
}
const placeOf = (path) => path.startsWith("mobile/") ? "application" : path.startsWith("js/") ? "site" : "serveur";
function readByTheCode() {
  const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "js", "mobile/src", "functions", "netlify", "supabase/migrations"], { cwd: root, encoding: "utf8" }).split("\n")
    .filter((path) => /\.(js|mjs|ts|tsx|sql)$/.test(path) && !/__tests__|\.test\.|^mobile\/src\/i18n\/|^js\/admin|^js\/textes\//.test(path));
  const places = new Map();
  for (const path of files) for (const key of keysOf(read(path), path.endsWith(".sql"))) places.set(key, (places.get(key) || new Set()).add(placeOf(path)));
  return places;
}

test("the scan knows every way the code reads a flag, and skips comments", () => {
  assert.deepEqual(keysOf(`root.titanFlags?.enabled?.("screens.a1", false); C.drapeau({ message: "report_b" }[type] || "report_c"); useServerFlag('screens.d1');
    const X_FLAG = "report_e"; lire({ flag: "report_f" }); flags?.["auth.g"]; if (f["auth.h"] === true) {} (await fetchPublicFlags())["auth.i"]; ["ads.j"].some(ouvert);
    // titanFlags.enabled("screens.comment")
    /* titanFlags.enabled("screens.block") */`).sort(),
  ["ads.j", "auth.g", "auth.h", "auth.i", "report_b", "report_c", "report_e", "report_f", "screens.a1", "screens.d1"]);
  assert.deepEqual(keysOf("-- private.titan_flag_on('screens.comment')\nif not private.titan_flag_on('screens.k1') then", true), ["screens.k1"]);
});

test("the admin list names exactly the keys the code reads, and where", () => {
  const code = readByTheCode(), listed = new Map(DRAPEAUX.map((d) => [d.cle, d]));
  assert.equal(listed.size, DRAPEAUX.length, "no key twice");
  assert.ok(code.size > 40, "the scan found the code");
  const missing = [...code.keys()].filter((key) => !listed.has(key)), dead = [...listed.keys()].filter((key) => !code.has(key));
  assert.deepEqual(missing, [], "lus par le code, à ajouter dans js/admin-drapeaux.js");
  assert.deepEqual(dead, [], "plus lus par le code, à retirer de js/admin-drapeaux.js");
  for (const [key, places] of code) assert.deepEqual([...listed.get(key).ou].sort(), [...places].sort(), `${key} : lieux de lecture`);
});

test("every entry can be shown and created as it stands", () => {
  for (const { cle, texte } of DRAPEAUX) {
    assert.match(cle, KEY);
    assert.ok(texte.length > 8 && texte.length <= 200, `${cle} : 200 caractères au plus, la limite du serveur`);
  }
  assert.deepEqual(DRAPEAUX.map((d) => d.cle), DRAPEAUX.map((d) => d.cle).sort(), "alphabetical order");
});

test("the numbered family of the oldest accepted version is known", () => {
  const appVersion = read("mobile/src/lib/appVersion.ts");
  const [family] = FAMILLES;
  assert.equal(FAMILLES.length, 1);
  assert.ok(appVersion.includes(family.motif.source), "same pattern as the application");
  assert.match("min_android_version.431", family.motif);
});

test("the state is open, open for a part, closed or absent", () => {
  assert.deepEqual(etat(undefined), { code: "absente", texte: "Absente" });
  assert.deepEqual(etat({ enabled: false, rollout: 100 }), { code: "fermee", texte: "Fermée" });
  assert.deepEqual(etat({ enabled: true, rollout: 0 }), { code: "fermee", texte: "Fermée (0 %)" });
  assert.deepEqual(etat({ enabled: true, rollout: 100 }), { code: "ouverte", texte: "Ouverte" });
  assert.deepEqual(etat({ enabled: true, rollout: 30 }), { code: "ouverte", texte: "Ouverte pour 30 %" });
});

test("the inventory keeps what the base holds and the code does not read", () => {
  const { lus, autres } = inventaire([{ key: "screens.live", enabled: true, rollout: 100 }, { key: "screens.intents", enabled: true, rollout: 100 }, { key: "min_android_version.431", enabled: false, rollout: 100 }]);
  assert.equal(lus.length, DRAPEAUX.length);
  assert.equal(lus.find((d) => d.cle === "screens.live").etat.code, "ouverte");
  assert.equal(lus.find((d) => d.cle === "screens.gps").etat.code, "absente");
  assert.deepEqual(autres.map((d) => [d.cle, d.lu]), [["min_android_version.431", true], ["screens.intents", false]]);
});

test("the page loads the list before the screen that shows it", () => {
  const html = read("admin.html");
  assert.ok(html.indexOf("./js/admin-drapeaux.js?v=") > 0 && html.indexOf("./js/admin-drapeaux.js?v=") < html.indexOf("./js/admin.js?v="));
});
