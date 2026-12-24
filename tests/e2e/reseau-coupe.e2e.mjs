// D1 : aucun essai ne touche la vraie base. Un essai qui oublie de couper le réseau, ou dont la page se ferme avant la coupure, ne
// doit rien laisser sortir : la règle est posée au lancement du navigateur (_no-consent-banner.mjs), pour tous les essais.
import assert from "node:assert/strict";
import http from "node:http";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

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

test("l'essai et la page vivent à la même heure : une date calculée ici est celle que la page affiche, à minuit aussi", async () => {
  const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone, browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    assert.equal(zone(), "Europe/Paris");
    assert.equal(await page.evaluate(zone), zone());
    // Le 27 juillet 2026 à 22 h 30 UTC, il est minuit et demi à Paris : le 28.
    assert.equal(new Date("2026-07-27T22:30:00Z").getDate(), 28);
  } finally { await browser.close(); }
});
