// Le choix du portrait (mission F40, 31/12/2026) : les cinq portraits peints ne sont plus proposés, qui en porte un le garde, et les cinq images du
// village les remplacent. Règle : js/core/cime.js. Noms et niveaux : js/renaissance-catalog.js et le paquet v2-45.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { afterEach, test } from "node:test";
import vm from "node:vm";
const require = createRequire(import.meta.url), ROOT = new URL("..", import.meta.url).pathname;
const Cime = require("../js/core/cime.js"), lire = (f) => readFileSync(ROOT + f, "utf8");
const page = { window: {} }; page.window.window = page.window;
vm.runInNewContext(lire("js/renaissance-catalog.js"), page.window);
const Codex = page.window.TitanCodex, PEINTS = ["ranger", "keeper", "artisan", "navigator", "sentinel"];
const NIVEAUX = Object.fromEntries(Codex.portraits.map((p) => [p.id, p.level]));
const noms = (vue) => Cime.offerts(Codex, vue).map((p) => p.id);
const DEPART = [...Cime.VILLAGE];
/** Les images sont là, comme après leur arrivée dans assets/portraits/. */
const images = () => Cime.VILLAGE.splice(0, 9, ...Object.keys(NIVEAUX));
afterEach(() => { Cime.VILLAGE.splice(0, 9, ...DEPART); });

test("sans les images, ou devant un ancien serveur : sa montagne, et rien d'autre", () => {
  Cime.VILLAGE.length = 0;
  for (const vue of [null, undefined, {}, { avatar: "scout" }, { avatar: "scout", portraits: NIVEAUX }, { avatar: "scout", local: true }, { avatar: "inconnu" }]) assert.deepEqual(noms(vue), ["scout"]);
  images();
  for (const vue of [null, { avatar: "scout" }, { avatar: "scout", portraits: {} }]) assert.deepEqual(noms(vue), ["scout"]);
});

test("les cinq portraits peints ne sont plus proposés ; qui en porte un le retrouve, seul, tant qu'il le garde", () => {
  images();
  for (const vue of [{ avatar: "scout", portraits: NIVEAUX }, { avatar: "scout", local: true }]) assert.deepEqual(noms(vue).filter((n) => PEINTS.includes(n)), []);
  for (const porte of PEINTS) {
    assert.deepEqual(noms({ avatar: porte }), ["scout", porte]);
    assert.deepEqual(noms({ avatar: porte, portraits: NIVEAUX }).filter((n) => PEINTS.includes(n)), [porte]);
    assert.equal(Cime.adresse(porte, "u1"), `/assets/renaissance/${porte}-s.webp`, "il se montre comme avant");
  }
});

test("les images du village sont proposées dans l'ordre des niveaux, à qui n'a pas de compte et quand le serveur les accepte", () => {
  images();
  const village = ["fox", "campfire", "mill", "watchtower", "golden_tree"];
  assert.deepEqual(noms({ avatar: "scout", local: true }), ["scout", ...village]);
  assert.deepEqual(noms({ avatar: "mill", portraits: NIVEAUX }), ["scout", ...village]);
  assert.deepEqual(noms({ avatar: "mill" }), ["scout", "mill"], "le serveur ne les dit plus : celui qu'on porte reste visible");
  assert.deepEqual([...Codex.portraits].map((p) => p.level).join(), [1, 3, 6, 10, 15].join());
  assert.equal(Cime.adresse("mill", "u1"), "/assets/portraits/mill-s.webp");
  assert.equal(Cime.adresse("mill", "u1", true), "/assets/portraits/mill.webp");
});

test("un nom que cette version ne connaît pas se montre comme une montagne, partout", () => {
  Cime.VILLAGE.length = 0;
  for (const nom of Object.keys(NIVEAUX)) assert.equal(Cime.adresse(nom, "u1"), Cime.image("u1"));
});

test("le serveur (v2-45) a les mêmes noms et les mêmes niveaux que le catalogue, et garde les anciens", () => {
  const sql = lire("supabase/migrations/20270105390100_village_portraits.sql");
  assert.deepEqual(JSON.parse(sql.match(/select '(\{.*?\})'::jsonb/)[1]), NIVEAUX);
  assert.deepEqual(sql.match(/check \(avatar in \((.*?)\)\)/)[1].match(/\w+/g), ["scout", ...PEINTS, ...Object.keys(NIVEAUX)]);
});

test("un portrait qui peut se montrer a ses deux images sur le site et la sienne dans l'application", () => {
  const app = lire("mobile/src/core/images.ts");
  for (const nom of Cime.VILLAGE) for (const f of [`assets/portraits/${nom}.webp`, `assets/portraits/${nom}-s.webp`, `mobile/assets/portraits/${nom}-s.webp`]) assert.ok(existsSync(ROOT + f), f);
  for (const nom of [...PEINTS, ...Cime.VILLAGE]) assert.match(app, new RegExp(`\\n  ${nom}: require\\(`), nom);
});
