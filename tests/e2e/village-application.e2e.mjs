// La page du jeu livrée dans l'application (mobile/assets/village), sous sa propre règle de sécurité et sans réseau : elle reçoit ses données en
// base 64, dessine, parle la langue de la personne, et un appui part vers l'application. Ici, Chromium tient la place de la vue web du téléphone.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { HORS_LIGNE } from "../../tools/lib/hors-ligne.mjs";
import { partie } from "./_village.mjs";

const lire = (f) => readFileSync(new URL(`../../mobile/assets/village/${f}`, import.meta.url)), require = createRequire(import.meta.url), ADRESSE = "http://127.0.0.1:9/jeu";
let navigateur;
before(async () => { navigateur = await chromium.launch({ args: HORS_LIGNE }); });
after(() => navigateur?.close());

test("le jeu de l'application démarre, en anglais, et un appui sort par le pont", async () => {
  const context = await navigateur.newContext({ viewport: { width: 390, height: 700 } }), page = await context.newPage(), erreurs = [], demandes = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") erreurs.push(m.text()); });
  // Une origine sans nom, comme dans l'application ; aucune autre adresse ne répond.
  await context.route("**/*", (route) => (route.request().url() === ADRESSE ? route.fulfill({ contentType: "text/html", headers: { "content-security-policy": "sandbox allow-scripts" }, body: lire("jeu.html") }) : (demandes.push(route.request().url()), route.abort())));
  await page.addInitScript(() => { window.dits = []; window.ReactNativeWebView = { postMessage: (t) => window.dits.push(JSON.parse(t)) }; });
  await page.goto(ADRESSE);
  await page.waitForFunction(() => window.dits.some((d) => d.type === "pret"));
  const p = await partie({ actifs: [0], pieces: 500, fin: (s) => ({ ...s, batiments: { ...s.batiments, remparts: 1 } }) }), ecran = require("../../js/core/village-liste.js").ecran(p.etat, p.jour), par = (v) => Object.fromEntries(ecran.batiments.map((b) => [b.id, v(b)]));
  const envoyer = (type, corps) => page.evaluate((m) => window.TitanPont.recevoir(JSON.parse(m)), JSON.stringify({ titan: "titan-village", version: 1, type, ...corps }));
  await envoyer("etat", { etat: p.etat, jour: p.jour, ecran, vie: {}, evenements: [], calme: true, langue: "en", textes: { bouton: "Choose", phrase: "You can build today.", nouvelles: ["Two people moved in <b>."], noms: par((b) => b.id), faits: par(() => "Done"), fiches: par((b) => ({ titre: b.id, dit: "", prix: b.prix, ou: "", manque: "", bouton: "Build" })) } });
  const places = JSON.parse(lire("lots.json")), octets = lire("donnees.bin").subarray(0, places.base[1]), TRANCHE = 384 * 1024;
  for (let ou = 0; ou < octets.length; ou += TRANCHE) await envoyer("donnees", { octets: octets.subarray(ou, ou + TRANCHE).toString("base64") });
  // Chaque tranche se dit reçue : l'application attend ce mot pour envoyer la suivante.
  assert.equal(await page.evaluate(() => window.dits.filter((d) => d.type === "recu").length), Math.ceil(octets.length / TRANCHE));
  await envoyer("donnees", { fin: true });
  await page.waitForFunction(() => window.dits.some((d) => ["debout", "panne"].includes(d.type)), null, { timeout: 60000 });
  assert.deepEqual(await page.evaluate(() => window.dits.filter((d) => !["vu", "recu"].includes(d.type)).map((d) => [d.type, d.dessine])), [["pret", undefined], ["debout", ["auberge", "tour", "remparts", "forge", "ecurie", "renard", "infirmerie", "marche", "four", "moulin", "scene"]]]);
  // Un village neuf ne demande rien de plus que la base.
  assert.deepEqual(await page.evaluate(() => window.dits.filter((d) => d.type === "besoin")), []);
  await page.getByText("Two people moved in <b>.").waitFor(); // un texte reste un texte
  assert.match(await page.locator("#jeu").innerText(), /500\s+coins/);
  await page.getByRole("button", { name: "Choose" }).dispatchEvent("click");
  assert.deepEqual(await page.evaluate(() => window.dits.at(-1)), { titan: "titan-village", version: 1, type: "ouvrir", quoi: "batir" });
  // La carte graphique reprise par le téléphone : le jeu le dit, la liste prendra sa place.
  await page.evaluate(() => document.querySelector("#toile").getContext("webgl2").getExtension("WEBGL_lose_context").loseContext());
  await page.waitForFunction(() => window.dits.at(-1).type === "panne");
  assert.deepEqual(demandes, []);
  assert.deepEqual(erreurs, []);
  await context.close();
});
