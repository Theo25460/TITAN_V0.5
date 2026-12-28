// HUMAN DESIGN III, lot L0 : la page de démonstration porte chaque composant dans les six couleurs d'espace. Les critères DES s'y
// vérifient ici, puis sur chaque écran en L10. Fichiers du dépôt servis tels quels, Chromium, tout hôte externe coupé, aucune donnée.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import * as playwright from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
const AXE = readFileSync(new URL("../../node_modules/axe-core/axe.min.js", import.meta.url), "utf8");
const jetons = JSON.parse(readFileSync(new URL("../../design/jetons.json", import.meta.url), "utf8"));
const ESPACES = Object.keys(jetons.espaces), VUES = ["commandes", "contenu", "graphiques"];
let serveur, navigateur, BASE;
before(async () => {
  const port = await new Promise((ok) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
  BASE = `http://127.0.0.1:${port}/design/demonstration/index.html`;
  serveur = spawn(process.execPath, ["tools/local-static-server.mjs"], { cwd: ROOT, env: { ...process.env, PORT: String(port) }, stdio: "ignore" });
  let pret = false;
  for (let i = 0; i < 50 && !pret; i++) { try { pret = (await fetch(BASE)).ok; } catch {} if (!pret) await new Promise((r) => setTimeout(r, 100)); }
  assert.ok(pret);
  navigateur = await playwright[process.env.TITAN_NAVIGATEUR === "webkit" ? "webkit" : "chromium"].launch();
});
after(async () => { await navigateur?.close(); serveur?.kill(); });

async function ouvrir(hash, { largeur = 390, ...options } = {}) {
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: 844 }, locale: "fr-FR", ...options });
  const dehors = [];
  await contexte.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => { dehors.push(r.request().url()); return r.abort("internetdisconnected"); });
  const page = await contexte.newPage(), erreurs = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  page.setDefaultTimeout(8000);
  await page.goto(`${BASE}#${hash}`);
  await page.waitForSelector("html[data-pret]");
  return { page, contexte, erreurs, dehors };
}
/** La couleur d'un espace, en clair ; plusieurs espaces partagent celle d'un autre (« comme »). */
const accent = (espace) => { const e = jetons.espaces[espace]; return (e.comme ? jetons.espaces[e.comme] : e).clair.accent; };
const couleur = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;

for (const espace of ESPACES) test(`${espace} : axe ne trouve rien, la couleur est celle de l'espace, un seul bouton plein, sept tailles au plus`, async () => {
  const { page, contexte, erreurs, dehors } = await ouvrir(`${espace}/commandes`);
  try {
    await page.addScriptTag({ content: AXE }).catch(() => page.evaluate(AXE));
    for (const vue of VUES) {
      await page.evaluate((h) => { location.hash = h; }, `${espace}/${vue}`);
      await page.waitForFunction((v) => document.querySelector('.seg [aria-current="page"]')?.getAttribute("href").endsWith(`/${v}`), vue);
      await page.waitForTimeout(450);
      const violations = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] })).violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`));
      assert.deepEqual(violations, [], `${espace}/${vue}`);
      // Les trois rayons de la charte, et le cercle.
      const mesures = await page.evaluate((permis) => {
        const vus = [...document.querySelectorAll("body *")].filter((e) => e.checkVisibility() && !e.closest(".hors-ecran, svg"));
        const texte = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) || e.matches("input:not([type=range])");
        return {
          tailles: [...new Set(vus.filter(texte).map((e) => parseFloat(getComputedStyle(e).fontSize)))].sort((a, b) => a - b),
          familles: [...new Set(vus.filter(texte).map((e) => getComputedStyle(e).fontFamily.split(",")[0].replaceAll('"', "")))],
          pleins: [...document.querySelectorAll(".bt.j")].filter((e) => e.checkVisibility()).map((e) => [e.textContent.trim(), getComputedStyle(e).backgroundColor]),
          bruns: vus.filter(texte).map((e) => getComputedStyle(e).textTransform).filter((t) => t !== "none"),
          deborde: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          rayons: [...new Set(vus.map((e) => getComputedStyle(e).borderTopLeftRadius))].filter((r) => !permis.includes(r)),
          ombres: vus.filter((e) => { const o = getComputedStyle(e).boxShadow; return o !== "none" && !o.includes("inset"); }).map((e) => e.className),
          volets: document.querySelectorAll("details, select").length,
          titres: document.querySelectorAll("h1").length,
        };
      }, ["0px", "50%", ...Object.values(jetons.rayons).map((r) => `${r}px`)]);
      assert.ok(mesures.tailles.length <= 7, `${espace}/${vue} : ${mesures.tailles.length} tailles, ${mesures.tailles}`);
      assert.deepEqual(mesures.tailles.filter((t) => !jetons.tailles.includes(t)), [], `${espace}/${vue} : tailles hors de l'échelle`);
      assert.deepEqual(mesures.familles, ["Archivo"]);
      assert.ok(mesures.pleins.length <= 1, `${espace}/${vue} : ${mesures.pleins}`);
      if (vue === "commandes") assert.equal(mesures.pleins[0][1], couleur(accent(espace)));
      assert.deepEqual([mesures.deborde, mesures.bruns, mesures.rayons, mesures.ombres, mesures.volets, mesures.titres], [0, [], [], [], 0, 1], `${espace}/${vue}`);
    }
    assert.deepEqual([erreurs, dehors], [[], []]);
  } finally { await contexte.close(); }
});

for (const largeur of [320, 360, 834, 1440]) test(`${largeur} px : rien ne déborde, chaque commande fait 44 px`, async () => {
  const { page, contexte } = await ouvrir("progres/commandes", { largeur });
  try {
    for (const vue of VUES) {
      await page.evaluate((h) => { location.hash = h; }, `progres/${vue}`);
      await page.waitForFunction((v) => document.querySelector('.seg [aria-current="page"]')?.getAttribute("href").endsWith(`/${v}`), vue);
      const r = await page.evaluate(() => ({
        deborde: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        // La zone de toucher d'un filtre dépasse son dessin (::after) : elle est mesurée avec lui.
        petites: [...document.querySelectorAll("a[href], button, input")].filter((e) => e.checkVisibility()).map((e) => { const b = e.getBoundingClientRect(), a = getComputedStyle(e, "::after"); return { nom: (e.getAttribute("aria-label") || e.textContent || e.id).trim().slice(0, 30), h: Math.round(Math.max(b.height, a.content !== "none" ? parseFloat(a.height) || 0 : 0)), l: Math.round(b.width) }; }).filter((b) => b.h < 44 || b.l < 40),
        coupes: [...document.querySelectorAll("main *")].filter((e) => e.checkVisibility() && !e.closest(".hors-ecran, svg, .gr-cadre") && e.children.length === 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").map((e) => e.textContent.trim().slice(0, 40)),
      }));
      assert.deepEqual(r, { deborde: 0, petites: [], coupes: [] }, `${vue} à ${largeur} px`);
    }
  } finally { await contexte.close(); }
});

test("un nombre et son unité ne se séparent jamais en fin de ligne", async () => {
  for (const vue of ["commandes", "contenu", "graphiques"]) {
    const { page, contexte } = await ouvrir(`qg/${vue}`, { largeur: 360 });
    try {
      const separes = await page.evaluate(() => {
        const t = document.createTreeWalker(document.querySelector("main") || document.body, NodeFilter.SHOW_TEXT), trouves = [];
        for (let n = t.nextNode(); n; n = t.nextNode()) if (!n.parentElement.closest(".hors-ecran, script, style") && /\d (?:km|kg|h|min|m)(?![\p{L}\d])| [:?!»](?:\s|$)/u.test(n.data)) trouves.push(n.data);
        return trouves;
      });
      assert.deepEqual(separes, [], vue);
    } finally { await contexte.close(); }
  }
});

test("texte à 200 % : rien ne déborde et rien n'est coupé", async () => {
  const { page, contexte } = await ouvrir("qg/commandes");
  try {
    await page.addStyleTag({ content: "html{font-size:32px}" });
    for (const vue of VUES) {
      await page.evaluate((h) => { location.hash = h; }, `qg/${vue}`);
      await page.waitForTimeout(80);
      const r = await page.evaluate(() => ({ deborde: document.documentElement.scrollWidth - document.documentElement.clientWidth, grand: Math.max(...[...document.querySelectorAll("body *")].map((e) => parseFloat(getComputedStyle(e).fontSize))) }));
      assert.equal(r.deborde, 0, vue);
      assert.ok(r.grand <= 72 * 1.3 + 0.1, `${vue} : un très grand chiffre grandit de 30 % au plus (${r.grand})`);
    }
  } finally { await contexte.close(); }
});

test("le ressenti se règle aux flèches et dit son nom ; un curseur sans valeur se règle d'un toucher", async () => {
  const { page, contexte } = await ouvrir("seance/commandes");
  try {
    const curseur = page.locator("#ressenti");
    await curseur.focus();
    await page.keyboard.press("ArrowRight");
    assert.equal(await curseur.getAttribute("aria-valuetext"), "7, dur");
    assert.equal(await page.locator(".ressenti output").first().textContent(), "7, dur");
    const vide = page.locator("#ressenti-vide");
    assert.equal(await page.locator(".ressenti output").nth(1).textContent(), "À régler");
    const b = await vide.boundingBox();
    await page.mouse.click(b.x + 16 + (b.width - 32) * (4 / 9), b.y + b.height / 2);
    assert.equal(await page.locator(".ressenti output").nth(1).textContent(), "5, soutenu");
  } finally { await contexte.close(); }
});

// Vu sur iPhone : un appui un peu long sélectionnait le mot et ouvrait « Copier », au lieu d'actionner le bouton. Un champ, lui, se sélectionne.
test("le texte d'un bouton ne se sélectionne pas, celui d'une page et d'un champ si", async () => {
  const { page, contexte } = await ouvrir("qg/commandes");
  try {
    const lire = (selecteur) => page.$$eval(selecteur, (l) => [...new Set(l.map((e) => getComputedStyle(e).webkitUserSelect || getComputedStyle(e).userSelect))]);
    assert.deepEqual(await lire(".titan button, .titan button *"), ["none"]);
    assert.ok(!(await lire(".titan h1, .titan h2, .titan input:not([type=range])")).includes("none"));
  } finally { await contexte.close(); }
});
test("les segments se parcourent aux flèches, et un seul est choisi", async () => {
  const { page, contexte } = await ouvrir("qg/commandes");
  try {
    await page.getByRole("tab", { name: "Déjà faite" }).focus();
    await page.keyboard.press("ArrowRight");
    assert.equal(await page.getByRole("tab", { name: "En direct" }).getAttribute("aria-selected"), "true");
    assert.equal(await page.locator('[role="tab"][aria-selected="true"]').count(), 1);
    assert.equal(await page.evaluate(() => document.activeElement.textContent), "En direct");
  } finally { await contexte.close(); }
});

test("un graphique dit sa valeur au survol, au toucher et au clavier", async () => {
  const { page, contexte } = await ouvrir("progres/graphiques", { hasTouch: true });
  try {
    const barres = page.locator(".gr-barres"), bulle = barres.locator(".gr-bulle");
    assert.equal(await bulle.isVisible(), false);
    const b = await barres.locator(".gr-dessin").boundingBox();
    await page.mouse.move(b.x + b.width * (9.5 / 12), b.y + 40);
    assert.equal(await bulle.textContent(), "28 kmSemaine du 7 déc.");
    await page.mouse.move(5, 5);
    assert.equal(await bulle.isVisible(), false);
    await page.touchscreen.tap(b.x + b.width * (2.5 / 12), b.y + 40);
    assert.equal(await bulle.textContent(), "8 kmSemaine du 19 oct.");
    await page.getByRole("slider", { name: "Et un peu plus vite" }).focus();
    await page.keyboard.press("ArrowLeft");
    assert.equal(await page.locator(".gr-ligne .gr-bulle").textContent(), "5:32Semaine du 14 déc.");
    assert.equal(await page.getByRole("slider", { name: "Et un peu plus vite" }).getAttribute("aria-valuetext"), "Semaine du 14 déc., 5:32");
  } finally { await contexte.close(); }
});

test("DES-12 : les animations durent moins de 200 ms, et disparaissent quand le téléphone le demande", async () => {
  for (const reducedMotion of ["no-preference", "reduce"]) {
    const { page, contexte } = await ouvrir("aventure/commandes", { reducedMotion });
    try {
      await page.getByRole("button", { name: "Une feuille" }).click();
      const durees = await page.evaluate(() => document.getAnimations().map((a) => a.effect.getComputedTiming().duration));
      if (reducedMotion === "reduce") assert.deepEqual(durees, []);
      else assert.ok(durees.length > 0 && durees.every((d) => d < 200), String(durees));
    } finally { await contexte.close(); }
  }
});

test("le message court s'efface même s'il apparaît sous une souris immobile ; une souris qui vient le lire le garde", async () => {
  const { page, contexte } = await ouvrir("progres/commandes", { largeur: 1000 });
  try {
    const montrer = () => page.evaluate(() => { window.TitanUI.message({ texte: "Séance enregistrée", duree: 400 }); });
    await montrer();
    const r = await page.locator(".toast").boundingBox();
    await page.locator(".toast").waitFor({ state: "detached" });
    // La souris attend là où le message va apparaître, comme après un clic sur le bouton d'une feuille.
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await montrer();
    await page.locator(".toast").waitFor({ state: "detached", timeout: 3000 });
    await page.mouse.move(5, 5);
    await montrer();
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 3 });
    await page.waitForTimeout(900);
    assert.equal(await page.locator(".toast").count(), 1, "le message reste tant que la souris est dessus");
    await page.mouse.move(5, 5);
    await page.locator(".toast").waitFor({ state: "detached", timeout: 3000 });
  } finally { await contexte.close(); }
});

test("le message court : une phrase, une action, au-dessus d'une feuille ouverte", async () => {
  const { page, contexte } = await ouvrir("qg/commandes");
  try {
    await page.getByRole("button", { name: "Un message court" }).click();
    assert.equal(await page.locator(".toast > span").textContent(), "Séance enregistrée");
    await page.locator(".toast").getByRole("button", { name: "Annuler" }).click();
    assert.equal(await page.locator(".toast").count(), 0);
    await page.getByRole("button", { name: "Une feuille" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Démarrer la séance" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Annuler" }).click();
    assert.equal(await page.locator(".toast").count(), 0);
    // La feuille se ferme pendant que le message est affiché : il continue sur la page, avec son action.
    await page.getByRole("dialog").getByRole("button", { name: "Démarrer la séance" }).click();
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille"));
    await page.locator("body > * .toast:visible, body > .toast:visible").waitFor();
    await page.locator(".toast").getByRole("button", { name: "Annuler" }).click();
    assert.equal(await page.locator(".toast").count(), 0);
  } finally { await contexte.close(); }
});
