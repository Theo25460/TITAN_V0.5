// D1 : aucun essai ne touche la vraie base. Un essai qui oublie de couper le réseau, ou dont la page se ferme avant la coupure, ne
// doit rien laisser sortir : la règle est posée au lancement du navigateur (_no-consent-banner.mjs), pour tous les essais.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import http from "node:http";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { completer } from "./_completer.mjs";

const sorties = [];
let mandataire, site, navigateur;
const ecouter = (s) => new Promise((f) => s.listen(0, "127.0.0.1", () => f(s.address().port)));
before(async () => {
  mandataire = http.createServer((q, r) => { sorties.push(q.url); r.writeHead(403).end(); });
  mandataire.on("connect", (q, s) => { sorties.push(q.url); s.end("HTTP/1.1 403 Forbidden\r\n\r\n"); });
  site = http.createServer((_, r) => r.writeHead(200, { "content-type": "text/html" }).end("<!doctype html><title>Local</title>"));
  const adresse = `http://127.0.0.1:${await ecouter(mandataire)}`;
  navigateur = await chromium.launch({ env: { ...process.env, HTTPS_PROXY: adresse, HTTP_PROXY: adresse, https_proxy: adresse, http_proxy: adresse } });
});
after(async () => { await navigateur?.close(); mandataire?.close(); site?.close(); });

test("sans aucune coupure dans l'essai, une requête, une image et un canal en direct vers l'extérieur ne sortent pas", async () => {
  const page = await navigateur.newPage();
  await page.goto(`http://127.0.0.1:${await ecouter(site)}/`);
  assert.equal(await page.title(), "Local", "le site de l'essai reste joignable");
  const vu = await page.evaluate(async () => ({
    requete: await fetch("https://exemple-exterieur.test/rest/v1/").then(() => "sortie", () => "coupée"),
    image: await new Promise((f) => { const i = new Image(); i.onload = () => f("sortie"); i.onerror = () => f("coupée"); i.src = "https://exemple-exterieur.test/i.png"; }),
    direct: await new Promise((f) => { const w = new WebSocket("wss://exemple-exterieur.test/realtime"); w.onopen = () => f("sortie"); w.onerror = () => f("coupée"); }),
  }));
  assert.deepEqual(vu, { requete: "coupée", image: "coupée", direct: "coupée" });
  assert.deepEqual(sorties, [], "rien n'est même demandé au réseau de la machine");
});

test("l'essai et la page partent du même instant, le 24 décembre 2026 à midi, à Paris : le résultat ne dépend ni du jour ni de l'heure du lancement", async () => {
  const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone, browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    assert.equal(zone(), "Europe/Paris");
    assert.equal(await page.evaluate(zone), zone());
    const ici = Date.now(), là = await page.evaluate(() => [Date.now(), new Date().getTime(), Date.parse(Date())]);
    for (const x of là) assert.ok(Math.abs(x - ici) < 5000, `${new Date(x)} dans la page, ${new Date(ici)} dans l'essai`);
    const [jour, heure] = (process.env.INSTANT_ESSAI || "2026-12-24T12:00").split("T"), d = new Date(ici);
    assert.deepEqual([d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours()], [...jour.split("-"), heure.slice(0, 2)].map(Number));
    assert.equal(await page.evaluate(() => new Date(2026, 0, 2) instanceof Date && new Date("2026-01-02T00:00:00Z").toISOString()), "2026-01-02T00:00:00.000Z");
    // Un essai qui remplace Date.now est obéi, par « new Date() » et « Date() » aussi, dans l'essai comme dans la page.
    const pose = () => { const avant = Date.now, fixe = Date.UTC(2026, 9, 29, 12); Date.now = () => fixe; const vu = [Date.now(), new Date().getTime(), Date.parse(Date())]; Date.now = avant; return [vu, Math.abs(new Date().getTime() - Date.now()) < 1000]; };
    const attendu = [Array(3).fill(Date.UTC(2026, 9, 29, 12)), true];
    assert.deepEqual(pose(), attendu);
    assert.deepEqual(await page.evaluate(pose), attendu);
    // Une horloge posée par un essai reste la sienne.
    await page.clock.setFixedTime(new Date("2026-10-29T12:00:00Z"));
    assert.equal(await page.evaluate(() => new Date().toISOString()), "2026-10-29T12:00:00.000Z");
    // Le 27 juillet 2026 à 22 h 30 UTC, il est minuit et demi à Paris : le 28.
    assert.equal(new Date("2026-07-27T22:30:00Z").getDate(), 28);
  } finally { await browser.close(); }
});

test("recharger juste après avoir fermé une feuille : le retour en cours dans l'historique ne fait pas perdre le rechargement", async () => {
  // Une feuille fermée retire son entrée par un retour (js/ui/retour.js), une tâche plus tard. Un essai recharge dans la même milliseconde,
  // ce qu'une personne ne peut pas faire : le navigateur abandonnait alors le rechargement, et l'essai attendait pour rien.
  const retour = readFileSync(new URL("../../js/ui/retour.js", import.meta.url), "utf8"), page = await navigateur.newPage();
  await page.route("**/feuille", (r) => r.fulfill({ contentType: "text/html", body: `<!doctype html><title>Feuille</title><script>${retour}</script><script>sessionStorage.n = 1 + Number(sessionStorage.n || 0)</script>` }));
  await page.goto("http://127.0.0.1:9/feuille");
  for (let k = 0; k < 40; k++) {
    await page.evaluate(() => { document.body.innerHTML = "<dialog>Feuille</dialog>"; const d = document.querySelector("dialog"); d.showModal(); const fermee = window.TitanUI.empiler({ fermer: () => d.close(), vivante: () => d.open }); d.close(); fermee(); });
    await page.reload({ timeout: 4000 });
    assert.equal(await page.evaluate(() => Number(sessionStorage.n)), k + 2, "la page a bien été rechargée");
  }
  await page.close();
});

test("revenir juste après avoir fermé une feuille : le retour de l'essai n'est pas confondu avec celui de la feuille", async () => {
  // page.goBack() vise une entrée précise, celle d'avant l'entrée affichée. Tant que la feuille n'a pas rendu la sienne, c'est la page même : le
  // geste de l'essai se perd. Le bouton du navigateur recule d'un cran depuis l'endroit réel, et TITAN le traite (retour.e2e, « un seul appui »).
  const retour = readFileSync(new URL("../../js/ui/retour.js", import.meta.url), "utf8"), page = await navigateur.newPage();
  await page.route("**/feuille*", (r) => r.fulfill({ contentType: "text/html", body: `<!doctype html><title>Feuille</title><script>${retour}</script>` }));
  await page.goto("http://127.0.0.1:9/feuille");
  for (let k = 0; k < 40; k++) {
    await page.evaluate((n) => { history.pushState({ etape: n }, "", `?etape=${n}`); document.body.innerHTML = "<dialog>Feuille</dialog>"; const d = document.querySelector("dialog"); d.showModal(); const fermee = window.TitanUI.empiler({ fermer: () => d.close(), vivante: () => d.open }); d.close(); fermee(); }, k + 1);
    await page.goBack({ timeout: 4000 }); await page.waitForTimeout(60);
    assert.equal(await page.evaluate(() => location.search), "", `l'étape ${k + 1} est quittée`);
  }
  await page.close();
});

test("attendre qu'une feuille se ferme, c'est attendre qu'elle soit retirée : le focus et l'écran d'en dessous ont suivi", async () => {
  // Une feuille perd « open » d'abord ; un événement plus tard, elle est retirée, le focus revient et la page se redessine (js/ui/feuille.js).
  // Entre les deux, un essai lisait l'ancien écran. Ici, l'intervalle est allongé.
  const page = await navigateur.newPage();
  const feuille = () => page.evaluate(() => {
    document.body.innerHTML = '<button>Régler</button><dialog class="feuille" aria-label="Réglage"><p>Feuille</p></dialog>';
    const d = document.querySelector("dialog"); window.rendu = false;
    d.addEventListener("close", () => setTimeout(() => { d.remove(); window.rendu = true; }, 200)); d.showModal();
  });
  for (const [quoi, attendre] of [["par le sélecteur", () => page.locator("dialog[open]").waitFor({ state: "detached" })], ["par le nom", () => page.getByRole("dialog", { name: "Réglage" }).waitFor({ state: "hidden" })]]) {
    await feuille(); await page.keyboard.press("Escape"); await attendre();
    assert.equal(await page.evaluate(() => window.rendu), true, quoi);
  }
  // Une autre feuille, ouverte dessous, n'est pas attendue.
  await feuille(); await page.evaluate(() => document.body.insertAdjacentHTML("beforeend", "<i>parti</i>")); setTimeout(() => page.evaluate(() => document.querySelector("i").remove()), 50);
  const avant = performance.now(); await page.locator("i").waitFor({ state: "detached" });
  assert.ok(performance.now() - avant < 600, "une feuille ouverte ne retarde rien");
  await page.close();
});

test("compléter un fichier servi : la page le reçoit en entier ; fermée pendant la lecture, elle ne fait pas échouer l'essai", async () => {
  // L'essai qui se termine ferme sa page sans attendre les fichiers encore en route. « Response has been disposed » faisait alors échouer le
  // fichier d'essais entier, tous ses parcours verts.
  let fermer = null;
  const fichiers = http.createServer(async (q, r) => {
    if (q.url !== "/c.js") return r.writeHead(200, { "content-type": "text/html" }).end("<!doctype html><title>Local</title><script src=/c.js></script>");
    r.writeHead(200, { "content-type": "text/javascript; charset=utf-8", "x-essai": "present" }).write("window.un = 'é';");
    await fermer?.();
    r.end("window.deux = 2;");
  });
  const base = `http://127.0.0.1:${await ecouter(fichiers)}`;
  try {
    const contexte = await navigateur.newContext(), page = await contexte.newPage();
    await contexte.route("**/c.js", (route) => completer(route, "window.trois = 3;"));
    const recu = page.waitForResponse("**/c.js");
    await page.goto(base);
    assert.deepEqual(await page.evaluate(() => [window.un, window.deux, window.trois]), ["é", 2, 3]);
    assert.equal((await recu).headers()["x-essai"], "present", "les en-têtes du serveur sont conservés");
    await contexte.close();
    const second = await navigateur.newContext(), quittee = await second.newPage();
    let fini; const lecture = new Promise((f) => { fini = f; });
    await second.route("**/c.js", (route) => completer(route, "").then(() => fini("finie"), (e) => fini(e.message)));
    fermer = () => second.close();
    await quittee.goto(base).catch(() => {});
    assert.equal(await lecture, "finie");
    // Le serveur s'arrête pendant la lecture : la page n'a pas son fichier et le sait, sans erreur ailleurs.
    const troisieme = await navigateur.newContext(), privee = await troisieme.newPage(), manque = privee.waitForEvent("requestfailed");
    const coupee = new Promise((f) => { fini = f; });
    await troisieme.route("**/c.js", (route) => completer(route, "").then(() => fini("finie"), (e) => fini(e.message)));
    fermer = () => fichiers.closeAllConnections();
    await privee.goto(base).catch(() => {});
    assert.equal(await coupee, "finie");
    assert.match((await manque).url(), /c\.js$/);
    await troisieme.close();
  } finally { fichiers.close(); }
});
