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

// Chaque paquet part comme dans l'application (src/screens/village/Jeu.tsx) : tranche par tranche, à la demande du jeu, et la fin est dite.
const TRANCHE = 384 * 1024, places = JSON.parse(lire("lots.json"));
for (const [quoi, batiments, avant] of [["un village neuf ne demande rien de plus que la base", {}, []], ["des remparts déjà debout sont demandés à part", { remparts: 1 }, ["remparts-1"]]]) test(`le jeu de l'application démarre, en anglais, et un appui sort par le pont : ${quoi}`, async () => {
  const context = await navigateur.newContext({ viewport: { width: 390, height: 700 } }), page = await context.newPage(), erreurs = [], demandes = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") erreurs.push(m.text()); });
  // Une origine sans nom, comme dans l'application ; aucune autre adresse ne répond.
  await context.route("**/*", (route) => (route.request().url() === ADRESSE ? route.fulfill({ contentType: "text/html", headers: { "content-security-policy": "sandbox allow-scripts" }, body: lire("jeu.html") }) : (demandes.push(route.request().url()), route.abort())));
  await page.addInitScript(() => { window.dits = []; window.ReactNativeWebView = { postMessage: (t) => window.dits.push(JSON.parse(t)) }; });
  await page.goto(ADRESSE);
  await page.waitForFunction(() => window.dits.some((d) => d.type === "pret"));
  const p = await partie({ actifs: [0], pieces: 500, fin: (s) => ({ ...s, batiments: { ...s.batiments, ...batiments } }) }), ecran = require("../../js/core/village-liste.js").ecran(p.etat, p.jour), par = (v) => Object.fromEntries(ecran.batiments.map((b) => [b.id, v(b)]));
  const envoyer = (type, corps) => page.evaluate((m) => window.TitanPont.recevoir(JSON.parse(m)), JSON.stringify({ titan: "titan-village", version: 1, type, ...corps }));
  await envoyer("etat", { etat: p.etat, jour: p.jour, ecran, vie: {}, evenements: [], calme: true, langue: "en", textes: { bouton: "Choose", phrase: "You can build today.", nouvelles: ["Two people moved in <b>."], noms: par((b) => b.id), faits: par(() => "Done"), fiches: par((b) => ({ titre: b.id, dit: "", prix: b.prix, ou: "", manque: "", bouton: "Build" })) } });
  const compter = (type) => page.evaluate((x) => window.dits.filter((d) => d.type === x).length, type);
  const livrer = async (lot) => {
    const [debut, taille] = places[lot], octets = lire("donnees.bin").subarray(debut, debut + taille), nom = lot === "base" ? {} : { lot }, deja = await compter("recu");
    for (let ou = 0; ou < octets.length; ou += TRANCHE) await envoyer("donnees", { ...nom, octets: octets.subarray(ou, ou + TRANCHE).toString("base64") });
    // Chaque tranche se dit reçue : l'application attend ce mot pour envoyer la suivante.
    assert.equal(await compter("recu") - deja, Math.ceil(octets.length / TRANCHE));
    await envoyer("donnees", { ...nom, fin: true });
  };
  const demandesDuJeu = () => page.evaluate(() => { const i = window.dits.findIndex((d) => d.type === "debout"), lots = (l) => l.filter((d) => d.type === "besoin").flatMap((d) => d.lots); return [lots(i < 0 ? window.dits : window.dits.slice(0, i)), i < 0 ? [] : lots(window.dits.slice(i))]; });
  await livrer("base");
  for (const lot of avant) { await page.waitForFunction((l) => window.dits.some((d) => d.type === "besoin" && d.lots.includes(l)), lot); await livrer(lot); }
  await page.waitForFunction(() => window.dits.some((d) => ["debout", "panne"].includes(d.type)), null, { timeout: 60000 });
  assert.deepEqual(await page.evaluate(() => window.dits.filter((d) => !["vu", "recu", "besoin"].includes(d.type)).map((d) => [d.type, d.dessine])), [["pret", undefined], ["debout", ["auberge", "tour", "remparts", "forge", "ecurie", "renard", "infirmerie", "marche", "four", "moulin", "scene"]]]);
  await page.getByText("Two people moved in <b>.").waitFor(); // un texte reste un texte ; la nouvelle ne reste que quelques secondes, dès que le village est debout
  // Les images des fiches ne sont demandées qu'une fois le village debout.
  await page.waitForFunction(() => window.dits.some((d) => d.type === "besoin" && d.lots.includes("fiches-1")));
  assert.deepEqual(await demandesDuJeu(), [avant, ["fiches-1"]]);
  await livrer("fiches-1");
  assert.match(await page.locator("#jeu").innerText(), /500\s+coins/);
  await page.getByRole("button", { name: "Choose" }).dispatchEvent("click");
  assert.deepEqual(await page.evaluate(() => window.dits.filter((d) => d.type === "ouvrir")), [{ titan: "titan-village", version: 1, type: "ouvrir", quoi: "batir" }]);
  // Les sons ne sont demandés qu'au premier appui, et rien d'autre avec eux.
  assert.deepEqual(await demandesDuJeu(), [avant, ["fiches-1", "sons-1"]]);
  // La carte graphique reprise par le téléphone : le jeu le dit, la liste prendra sa place.
  await page.evaluate(() => document.querySelector("#toile").getContext("webgl2").getExtension("WEBGL_lose_context").loseContext());
  await page.waitForFunction(() => window.dits.at(-1).type === "panne");
  assert.deepEqual(demandes, []);
  assert.deepEqual(erreurs, []);
  await context.close();
});

test("dans l'application aussi, des monstres absents ne jouent rien : aucun geste ne part, et le bouton propose de réessayer dans la langue de la personne", async () => {
  const context = await navigateur.newContext({ viewport: { width: 390, height: 700 } }), page = await context.newPage(), donnes = lire("donnees.bin");
  await context.route("**/*", (route) => (route.request().url() === ADRESSE ? route.fulfill({ contentType: "text/html", headers: { "content-security-policy": "sandbox allow-scripts" }, body: lire("jeu.html") }) : route.abort()));
  await page.exposeFunction("prendre", (lot) => { const [debut, taille] = places[lot]; return donnes.subarray(debut, debut + taille).toString("base64"); });
  await page.addInitScript(() => {
    window.dits = []; window.absents = ["attaque"];
    const donner = async (nom, corps) => { window.TitanPont.recevoir({ titan: "titan-village", version: 1, type: "donnees", ...nom, ...corps }); };
    window.livrer = async (lot) => { const nom = lot === "base" ? {} : { lot }; if (window.absents.includes(lot)) return donner(nom, { absent: true }); await donner(nom, { octets: await window.prendre(lot) }); await donner(nom, { fin: true }); };
    window.ReactNativeWebView = { postMessage: (t) => { const m = JSON.parse(t); window.dits.push(m); if (m.type === "besoin") for (const lot of m.lots) void window.livrer(lot); } };
  });
  await page.goto(ADRESSE);
  await page.waitForFunction(() => window.dits.some((d) => d.type === "pret"));
  const p = await partie({ il_y_a: 60, actifs: [0, 2, 4, 58], fin: (s, { jour, V }) => ({ ...s, graine: 1, pieces: 600, degats: null, malus: null, batiments: { tour: 1, auberge: 1, forge: 1 }, attaque: { ...s.attaque, faites: 10, finie: V.plus(jour, -6), arrive: jour }, progres: { ...s.progres, dit: jour, pieges: [], poses: {}, abime: true } }) }), ecran = require("../../js/core/village-liste.js").ecran(p.etat, p.jour), par = (v) => Object.fromEntries(ecran.batiments.map((b) => [b.id, v(b)]));
  assert.equal(ecran.geste.genre, "defendre");
  await page.evaluate((m) => window.TitanPont.recevoir(m), { titan: "titan-village", version: 1, type: "etat", etat: p.etat, jour: p.jour, ecran, vie: {}, evenements: [], calme: true, langue: "de", textes: { bouton: "Das Dorf verteidigen", phrase: "Die Bewohner laufen in den Schutz.", nouvelles: [], noms: par((b) => b.id), faits: par(() => ""), parade: { dit: "", bouton: "", manque: "" }, fiches: par((b) => ({ titre: b.id, dit: "", prix: b.prix, ou: "", manque: "", bouton: "" })) } });
  await page.evaluate(() => window.livrer("base"));
  await page.waitForFunction(() => window.dits.some((d) => d.type === "debout"), null, { timeout: 60000 });
  await page.getByRole("button", { name: "Das Dorf verteidigen" }).dispatchEvent("click");
  await page.getByRole("button", { name: "Erneut versuchen" }).waitFor({ timeout: 30000 });
  await page.evaluate(() => { window.absents = []; });
  await page.getByRole("button", { name: "Erneut versuchen" }).dispatchEvent("click");
  await page.locator(".lancer").waitFor({ timeout: 30000 });
  assert.deepEqual(await page.evaluate(() => window.dits.filter((d) => ["geste", "panne"].includes(d.type))), []);
  await context.close();
});
