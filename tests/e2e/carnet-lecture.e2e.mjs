// Mission F21 : la page qui lit un carnet, dans un vrai navigateur. Fichier bon, modifié, abîmé, non scellé, clé inconnue, hostile, énorme ; en avion ;
// et la copie autonome, ouverte depuis le disque. La clé est fabriquée pour l'essai, comme les comptes. Aucun hôte externe n'est joint.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { Carnet as C, cleJetable, carnetScelle, compte } from "../carnet-fixture.mjs";
import { copie } from "../../tools/build-carnet.mjs";
import { demarrer, etat, navigateur, plat } from "./_progres.mjs";
demarrer();
const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

const CLE = cleJetable(), CLES = `(typeof window!=="undefined"?window:globalThis).TitanCarnetCles=${JSON.stringify([CLE.ligne])};`;
const fichier = (texte, name = "carnet-titan.json") => ({ name, mimeType: "application/json", buffer: Buffer.from(texte) });
const bon = async (o = {}) => (await carnetScelle({ cle: CLE, ...o })).fichier;

async function page(t, { width = 390, height = 844, locale = "fr-FR", cles = CLES } = {}) {
  const context = await navigateur().newContext({ viewport: { width, height }, locale, timezoneId: "Europe/Paris", serviceWorkers: "block", reducedMotion: "reduce", acceptDownloads: true });
  const demandes = [], erreurs = [];
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => { demandes.push(r.request().url()); return r.abort("internetdisconnected"); });
  await context.route((u) => u.pathname === "/js/core/carnet-cles.js", (r) => r.fulfill({ contentType: "text/javascript", body: cles }));
  const p = await context.newPage();
  p.on("pageerror", (e) => erreurs.push(e.message)); p.on("console", (m) => { if (m.type() === "error") erreurs.push(m.text()); });
  await p.goto(`${etat.base}/lire-mon-carnet`, { waitUntil: "load" });
  await p.locator("[data-fichier]").waitFor({ state: "attached" });
  t.after(async () => { await context.close(); assert.deepEqual(erreurs, []); assert.deepEqual(demandes, []); });
  return { p, context, demandes };
}
const donner = async (p, f) => { await p.locator("[data-fichier]").setInputFiles(f); await p.locator("#etat").waitFor(); };
const etatDe = async (p) => [await p.locator(".sceau").getAttribute("data-etat"), plat(await p.locator("#etat").innerText())];

test("un carnet intact : son état, la personne, l'aventure, les séances et leurs détails", async (t) => {
  const { p, demandes } = await page(t), recues = [];
  p.on("request", (r) => recues.push(r.url()));
  await donner(p, fichier(C.ecrire(await bon())));
  assert.deepEqual(await etatDe(p), ["scelle", "Carnet intact"]);
  assert.equal(await p.evaluate(() => document.activeElement?.id), "etat", "le lecteur d'écran entend l'état d'abord");
  assert.equal(await p.locator(".sceau svg.cachet").count(), 1);
  const dit = plat(await p.locator("main").innerText());
  for (const x of ["TITAN l’a scellé le 1er décembre 2026", "Il ne prouve pas que chaque séance a eu lieu", "Alix 3 séances, 1 corrigée", "Niveau 12", "Aventure"]) assert.ok(dit.includes(x), x);
  const course = p.locator(".seance", { hasText: "Course à pied" }).last();
  await course.locator("summary").first().click(); await course.locator(".detail").waitFor();
  assert.match(plat(await course.innerText()), /10,2 km.*Durée 52 min.*Ressenti 6 sur 10.*Note Sortie du matin.*Fréquence cardiaque moyenne 148.*Corrections Le 3 janvier 2025, avant correction.*Valeur 9/);
  const muscu = p.locator(".seance", { hasText: /4\s?250 kg/ });
  await muscu.locator("summary").first().click(); await muscu.locator(".detail").waitFor();
  assert.match(plat(await muscu.innerText()), /Squat Série 1 : 100 kg × 5 répétitions, RIR 2/);
  assert.deepEqual(recues, [], "ouvrir un carnet ne demande rien à personne"); assert.deepEqual(demandes, []);
  await p.evaluate(AXE);
  const violations = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } })).violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target).join(" ")}`));
  assert.deepEqual(violations, []);
});

test("une sortie enregistrée : le temps de chaque kilomètre, sans rien répéter ; une natation en mètres entiers", async (t) => {
  const { p } = await page(t), f = await bon(), [, muscu, course] = f.contenu.seances;
  Object.assign(course.details.gpxStats, { pauseMinutes: 3, ascent: 120 }); course.details.elevation = 120; Object.assign(muscu, { sport: "swimming", valeur: 1521.4, unite: "m" });
  await donner(p, fichier(C.ecrire({ ...f, sceau: null })));
  assert.equal(await p.locator("h2", { hasText: "Séances" }).innerText(), "Séances", "le nombre est déjà dit plus haut");
  assert.match(plat(await p.locator(".seance").nth(1).innerText()), /1\s?521 m$/);
  const x = p.locator(".seance").first(); await x.locator("summary").first().click(); await x.locator(".detail").waitFor(); const dit = plat(await x.innerText());
  assert.match(dit, /Pauses 3 min Par kilomètre Kilomètre 1 5:05$/); assert.doesNotMatch(dit, /Tracé|En mouvement|Distance/);
  assert.equal(dit.match(/120 m/g).length, 1); assert.equal(dit.match(/52 min/g).length, 1); assert.equal(dit.match(/10,2 km/g).length, 1);
});

test("une valeur changée se voit, et le cachet se casse", async (t) => {
  const { p } = await page(t), f = await bon();
  f.contenu.seances[0].valeur = 42.195;
  await donner(p, fichier(C.ecrire(f)));
  assert.deepEqual(await etatDe(p), ["modifie", "Carnet modifié"]);
  assert.equal(await p.locator(".sceau svg.cachet clipPath").count(), 2);
  assert.doesNotMatch(await p.locator(".sceau").innerText(), /Le sceau prouve/, "un carnet modifié ne prouve plus rien");
  assert.match(plat(await p.locator("main").innerText()), /Il ne peut pas être réimporté.*3 séances/, "il se lit quand même");
});

test("clé inconnue, clé perdue, jamais scellé : trois phrases différentes, et « modifié » n'est jamais dit", async (t) => {
  const { p } = await page(t), autre = (await carnetScelle({ cle: cleJetable() })).fichier;
  await donner(p, fichier(C.ecrire(autre)));
  assert.deepEqual(await etatDe(p), ["cle_inconnue", "Sceau non reconnu"]);
  assert.doesNotMatch(await p.locator("main").innerText(), /modifié/i);
  await donner(p, fichier(C.ecrire({ ...autre, sceau: null })));
  assert.deepEqual(await etatDe(p), ["libre", "Carnet non scellé"]);
  assert.equal(await p.locator("svg.cachet").count(), 0, "aucun cachet");
  const perdue = await page(t, { cles: CLES.replace("}]", ',"perdue":true}]') });
  await donner(perdue.p, fichier(C.ecrire(await bon())));
  assert.deepEqual(await etatDe(perdue.p), ["cle_retiree", "Sceau qui n’est plus garanti"]);
});

test("abîmé, étranger, trop récent, trop profond, trop gros : une phrase claire, et on peut recommencer", async (t) => {
  const { p } = await page(t), texte = C.ecrire(await bon()), f = JSON.parse(texte);
  let creux = "x"; for (let i = 0; i < 40; i++) creux = { creux };
  for (const [quoi, contenu, titre] of [
    ["coupé", texte.slice(0, 1200), "Ce carnet est abîmé"], ["un autre JSON", "{\"trainingLogs\":[]}", "Ce n’est pas un carnet TITAN"], ["une image", "\u0089PNG\r\n", "Ce n’est pas un carnet TITAN"], ["vide", "", "Ce n’est pas un carnet TITAN"],
    ["plus récent", JSON.stringify({ ...f, version: 9 }), "Ce carnet est plus récent que cette page"], ["profond", JSON.stringify({ ...f, contenu: { ...f.contenu, aventure: creux } }), "Ce carnet est abîmé"],
    ["trop gros", `{"titan":"carnet",${" ".repeat(C.LIMITES.octets)}}`, "Ce fichier est trop gros"], ["des millions de listes", `{"titan":"carnet","version":1,"contenu":{"seances":${"[".repeat(200000)}`, "Ce carnet est abîmé"],
  ]) {
    await donner(p, fichier(contenu));
    assert.deepEqual(await etatDe(p), ["erreur", titre], quoi);
  }
  await donner(p, fichier(texte));
  assert.deepEqual(await etatDe(p), ["scelle", "Carnet intact"], "après une erreur, un bon fichier s'ouvre");
});

test("un fichier hostile : son texte reste du texte", async (t) => {
  const { p } = await page(t), piege = '<img src=x onerror="window.eu=1"><script>window.eu=1</script>', b = compte();
  b.profile.username = piege;
  b.trainingLogs[0] = { ...b.trainingLogs[0], sport: piege, unit: piege, details: { ...b.trainingLogs[0].details, note: `${piege} javascript:alert(1) https://ailleurs.example`, timezone: piege, tags: { [piege]: piege }, exercises: [{ name: piege, setRows: [{ [piege]: piege }] }] } };
  const f = await bon({ brut: b });
  f.contenu.sports = JSON.parse(`{"__proto__":{"nom":"piège"},"constructor":{"nom":1}}`);
  f.contenu.aventure = { grade: piege, atlas: { chronique: [{ le: piege, texte: piege }] }, chapitres: [null, 3, { monde: [], chapitre: {} }] };
  f.contenu.seances.push({ ref: 1, sport: "constructor", debut: "2025-02-02T10:00:00Z", valeur: "NaN", unite: {}, details: { extras: { a: [1, [2]] }, exercises: { 0: 1 }, bio: 3 }, corrections: [null, { le: {}, avant: { mesures: 3, exercices: "x", debut: [] } }] });
  await donner(p, fichier(C.ecrire(f)));
  for (const d of await p.locator("details:not([open]) > summary").all()) if (await d.isVisible()) await d.click();
  for (const d of await p.locator(".seance:not([open]) > summary").all()) if (await d.isVisible()) await d.click();
  assert.equal(await p.evaluate(() => window.eu), undefined);
  assert.equal(await p.locator("main img, main script, main iframe, main a:not([download])").count(), 0);
  assert.ok((await p.locator("main").innerText()).includes("<img src=x"), "il se lit tel qu'il est écrit");
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "un texte sans espace ne casse pas la page");
  // Des valeurs qui refusent de devenir un texte : la séance s'ouvre quand même, ou dit qu'elle est abîmée. Jamais un volet vide.
  const g = await bon({ brut: compte() }), refuse = { toString: 1, valueOf: 1 };
  Object.assign(g.contenu.seances[0], { note: refuse, unite: refuse, details: { ...g.contenu.seances[0].details, exercises: [{ name: refuse }] } });
  g.contenu.seances[1].corrections = [{ le: refuse, avant: { valeur: refuse, debut: refuse } }];
  await donner(p, fichier(C.ecrire(g)));
  for (const d of await p.locator(".seance > summary").all()) await d.click();
  await p.waitForFunction(() => [...document.querySelectorAll(".seance[open]")].length === 3 && [...document.querySelectorAll(".seance[open]")].every((d) => d.childElementCount > 1 && d.lastElementChild.textContent));
});

test("5 000 séances : lues en peu de temps, dessinées mois par mois", async (t) => {
  const { p } = await page(t), texte = C.ecrire(await bon({ brut: compte({ seances: 5000 }) })), debut = Date.now();
  await donner(p, fichier(texte));
  assert.deepEqual(await etatDe(p), ["scelle", "Carnet intact"]);
  assert.ok(Date.now() - debut < 8000, `${Date.now() - debut} ms`);
  assert.ok(await p.locator("*").count() < 3000, "un seul mois dessiné");
});

test("en avion : la page déjà ouverte lit un carnet, dans les trois langues", async (t) => {
  const { p, context } = await page(t, { locale: "de-DE" });
  assert.equal(await p.locator("h1").innerText(), "Ein TITAN-Heft lesen");
  await context.setOffline(true);
  await donner(p, fichier(C.ecrire(await bon())));
  assert.equal(await p.locator("#etat").innerText(), "Heft unverändert");
  await p.getByRole("button", { name: "English" }).click();
  assert.equal(await p.locator("#etat").innerText(), "Logbook intact"); assert.equal(await p.locator("html").getAttribute("lang"), "en");
  await p.getByRole("button", { name: "Français" }).click();
  assert.equal(await p.locator("#etat").innerText(), "Carnet intact");
  assert.equal(await p.getByRole("button", { name: "Français" }).getAttribute("aria-pressed"), "true");
});

test("en avion, sans l'avoir jamais ouverte : la page de lecture est déjà sur l'appareil", async (t) => {
  const context = await navigateur().newContext({ viewport: { width: 390, height: 844 }, locale: "fr-FR", serviceWorkers: "allow" }), sorties = []; t.after(() => context.close());
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => { sorties.push(r.request().url()); return r.abort("internetdisconnected"); });
  const p = await context.newPage(); await p.goto(`${etat.base}/network-error.html`);
  await p.evaluate(() => navigator.serviceWorker.register("/sw.js?dev=1").then(() => navigator.serviceWorker.ready).then(() => null));
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  await context.setOffline(true); await p.goto(`${etat.base}/lire-mon-carnet`);
  await donner(p, fichier(C.ecrire({ ...(await bon()), sceau: null })));
  assert.equal(await p.locator("#etat").innerText(), "Carnet non scellé"); assert.match(plat(await p.locator("main").innerText()), /Alix 3 séances/); assert.deepEqual(sorties, []);
});

test("la copie autonome s'ouvre depuis le disque, sans réseau, et vérifie le sceau", async (t) => {
  const dossier = mkdtempSync(join(tmpdir(), "carnet-")), chemin = join(dossier, "lire-mon-carnet-titan.html");
  const publiee = await fetch(`${etat.base}/assets/carnet/lire-mon-carnet-titan.html`);
  assert.equal(publiee.status, 200); assert.equal(await publiee.text(), copie(), "le site donne la copie du dépôt");
  // La clé jetable de l'essai prend la place de la liste vide : l'empreinte de ce script change, et la page doit le dire elle-même dans ses règles.
  const neuve = copie(), ancien = [...neuve.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes("root).TitanCarnetCles = CLES")), dit = (s) => createHash("sha256").update(s).digest("base64");
  assert.ok(ancien);
  writeFileSync(chemin, neuve.replace(ancien, () => CLES).replace(dit(ancien), dit(CLES)));
  const context = await navigateur().newContext({ viewport: { width: 390, height: 844 }, locale: "fr-FR", offline: true }), p = await context.newPage(), erreurs = [], demandes = [];
  t.after(() => context.close());
  p.on("pageerror", (e) => erreurs.push(e.message)); p.on("console", (m) => { if (m.type() === "error") erreurs.push(m.text()); }); p.on("request", (r) => demandes.push(r.url()));
  await p.goto(pathToFileURL(chemin).href);
  await p.locator("[data-fichier]").waitFor({ state: "attached" });
  assert.equal(await p.locator("a[download]").count(), 0, "elle ne propose pas de se télécharger elle-même");
  const f = await bon();
  await donner(p, fichier(C.ecrire(f)));
  assert.deepEqual(await etatDe(p), ["scelle", "Carnet intact"]);
  f.contenu.seances[0].note = "autre chose";
  await donner(p, fichier(C.ecrire(f)));
  assert.deepEqual(await etatDe(p), ["modifie", "Carnet modifié"]);
  assert.deepEqual(erreurs, []); assert.deepEqual(demandes.filter((u) => !u.startsWith("file:")), []);
  // Une copie retouchée (un script changé) ne s'exécute pas.
  const fausse = join(dossier, "fausse.html");
  writeFileSync(fausse, neuve.replace('"Carnet intact"', '"Carnet garanti"'));
  await p.goto(pathToFileURL(fausse).href);
  assert.equal(await p.locator("[data-fichier]").count(), 0);
});

test("sur un ordinateur : la page tient, et « Garder cette page » donne le fichier", async (t) => {
  const { p } = await page(t, { width: 1280, height: 800 }), attendu = p.waitForEvent("download");
  await p.getByRole("link", { name: "Garder cette page" }).click();
  assert.equal((await attendu).suggestedFilename(), "lire-mon-carnet-titan.html");
  await donner(p, fichier(C.ecrire(await bon())));
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});
