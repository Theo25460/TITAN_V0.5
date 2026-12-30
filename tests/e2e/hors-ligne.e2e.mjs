// AID-04 : hors ligne, un seul bandeau d'une ligne sur l'écran que l'on regarde ; et la page que le service worker montre quand une
// adresse n'a jamais été ouverte ici garde la navigation, le même bandeau et un seul bouton. L'enregistrement d'une séance hors ligne est
// dans resultat.e2e.mjs.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { test } from "node:test";
import { chromium } from "playwright";
import { ouvrir, PAGES } from "../../docs/human-design-iii/outils/ecrans.mjs";
import { HORS_LIGNE } from "../../tools/lib/hors-ligne.mjs";
import { connectedScript } from "../../tools/visual/fixture-connected.mjs";
import { profil } from "../../tools/visual/profils.mjs";
import { chercherSport, RESULTAT } from "./_seance.mjs";

const RACINE = new URL("../..", import.meta.url).pathname, plat = (t) => String(t).replace(/\s+/g, " ").trim();
const PHRASE = "Hors ligne, tes séances seront envoyées plus tard.";

/** Ce que le bandeau recouvre : un titre, un outil de l'en-tête, une commande. Rien, puisqu'il est dans la page et pas au-dessus. La carte de
    l'Aventure se déplace sous son en-tête : seule sa balise en cours doit rester entière. */
const recouvre = (bandeau) => bandeau.evaluate((el) => {
  const b = el.getBoundingClientRect();
  return [...document.querySelectorAll("h1, .coq-outil, main :is(a[href], button, input, select, textarea)")].filter((e) => {
    if (el.contains(e) || (e.closest(".cr-carte") && e.dataset.etat !== "ici") || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false;
    const r = e.getBoundingClientRect();
    return r.width > 2 && r.height > 2 && Math.min(r.right, b.right) - Math.max(r.left, b.left) > 1 && Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 1;
  }).map((e) => (e.getAttribute("aria-label") || e.textContent).trim().slice(0, 40));
});

for (const [largeur, taille] of [[390, 100], [320, 200]]) test(`AID-04 : à ${largeur} px et ${taille} %, le réseau coupé se dit en une ligne sous le titre ; le lecteur d'écran l'entend tomber et revenir`, async () => {
  const site = await ouvrir(RACINE, "regulier");
  try {
    const contexte = await site.contexte(largeur);
    for (const nom of ["accueil", "planning", "nouvelle", "course", "seances", "statistiques", "aventure", "fil", "profil"]) {
      const page = await contexte.newPage(), erreurs = [];
      page.on("pageerror", (e) => erreurs.push(e.message));
      await page.goto(site.adresse + PAGES[nom]);
      if (taille > 100) await page.addStyleTag({ content: `html { font-size: ${taille}%; }` });
      await page.waitForFunction(() => window.state?.user?.id && (window.state.history || []).length);
      assert.equal(await page.locator("[data-bandeau]").count(), 0, `${nom} : rien tant que le réseau est là`);
      // La région est dans la page, vide, avant que le réseau tombe : sans cela un lecteur d'écran ne lit rien.
      const dit = page.locator('[role="status"][data-etat-dit]');
      assert.deepEqual([await dit.count(), await dit.textContent()], [1, ""], `${nom} : la région attend, vide`);
      const region = await dit.elementHandle();
      await contexte.setOffline(true);
      const bandeau = page.locator("[data-bandeau]");
      await bandeau.waitFor();
      assert.equal(plat(await bandeau.innerText()), PHRASE, nom);
      assert.equal(await dit.textContent(), PHRASE, `${nom} : dit au lecteur d'écran`);
      const m = await bandeau.evaluate((el) => ({ role: el.getAttribute("role"), deborde: document.documentElement.scrollWidth - innerWidth, sous: document.querySelector("main h1").getBoundingClientRect().bottom <= el.getBoundingClientRect().top + 1 }));
      assert.deepEqual(m, { role: null, deborde: 0, sous: true }, `${nom} : une seule voix, rien ne déborde, sous le titre`);
      assert.deepEqual(await recouvre(bandeau), [], `${nom} : le bandeau ne couvre rien`);
      if (taille === 100) assert.ok(await bandeau.evaluate((el) => el.getBoundingClientRect().height) <= 64, nom);
      assert.equal(await page.locator("dialog[open], .asc-toasts > *").count(), 0, `${nom} : le bandeau suffit`);
      if (nom === "nouvelle") {
        // Une feuille ouverte hors ligne : ses boutons restent dessus, entiers.
        await page.locator("[data-tous]").click();
        const caches = await page.locator("dialog[open]").evaluate((d) => [...d.querySelectorAll(".feuille-tete button, .feuille-pied button")].filter((e) => {
          const r = e.getBoundingClientRect(), ici = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return r.width && !(ici && (e.contains(ici) || ici.contains(e)));
        }).length);
        assert.equal(caches, 0, "aucun bouton de la feuille sous le bandeau");
        await page.keyboard.press("Escape");
      }
      await contexte.setOffline(false);
      // Une page qui se redessine enlève et repose son bandeau : on attend d'abord que le retour se dise, puis que le bandeau parte.
      await dit.filter({ hasText: /^De nouveau en ligne\.$/ }).waitFor({ state: "attached" });
      await bandeau.waitFor({ state: "detached" });
      assert.ok(await region.evaluate((e) => e.isConnected), `${nom} : la même région, du début à la fin`);
      assert.deepEqual(erreurs, []);
      await page.close();
    }
  } finally { await site.fermer(); }
});

test("AID-04 : une adresse jamais ouverte ici garde la navigation, une phrase et un seul bouton ; aucun consentement à donner", async () => {
  const site = await ouvrir(RACINE, "regulier");
  try {
    for (const [largeur, taille] of [[320, 100], [390, 100], [390, 200], [1440, 100]]) {
      const contexte = await site.contexte(largeur, 844), page = await contexte.newPage(), erreurs = [], appels = [];
      page.on("pageerror", (e) => erreurs.push(e.message));
      page.on("request", (r) => { if (new URL(r.url()).host !== new URL(site.adresse).host) appels.push(r.url()); });
      await page.goto(`${site.adresse}/aujourdhui`);
      await page.waitForFunction(() => window.titanCloudHistoryLoadedAt);
      appels.length = 0;
      await page.goto(`${site.adresse}/network-error`);
      if (taille > 100) await page.addStyleTag({ content: `html { font-size: ${taille}%; }` });
      assert.equal(plat(await page.locator("[data-bandeau]").innerText()), PHRASE);
      assert.equal(await page.locator("main .bt.j").count(), 1, "un seul bouton plein");
      assert.equal(await page.getByRole("main").getByRole("link", { name: "Nouvelle séance" }).getAttribute("href"), "/training", "le même nom que dans le menu (F39)");
      assert.equal(await page.getByRole("navigation", { name: /navigation/i }).filter({ visible: true }).getByRole("link", { name: "Accueil", exact: true }).count(), 1, `${largeur} : la navigation reste`);
      assert.equal(await page.locator('script[src*="ga4"], [data-ga4-consent], #titan-ga4-consent').count(), 0, "aucun bandeau de consentement");
      const m = await page.evaluate(() => ({ deborde: document.documentElement.scrollWidth - innerWidth, mots: document.querySelector("main").innerText.split(/\s+/).filter(Boolean).length }));
      assert.ok(m.deborde <= 0 && m.mots <= 30, `${largeur} px, ${taille} % : ${JSON.stringify(m)}`);
      assert.deepEqual([erreurs, appels], [[], []]);
      await contexte.close();
    }
  } finally { await site.fermer(); }
});

test("AID-04 : page de secours : si le réseau revient pendant que l'on part, le lien touché s'ouvre quand même", async () => {
  const site = await ouvrir(RACINE, "regulier");
  try {
    const page = await (await site.contexte(390)).newPage(), secours = `${site.adresse}/network-error`;
    const revenir = () => page.evaluate(() => { window.memePage = true; dispatchEvent(new Event("online")); }).catch((e) => { if (!/context was destroyed/i.test(e.message)) throw e; });
    // Un réseau qui va et vient : l'annonce de son retour arrive juste après le toucher, avant le départ.
    for (const [nom, vers] of [["Aide", "/service"], ["Nouvelle séance", "/training"]]) {
      await page.goto(secours);
      await page.getByRole("main").getByRole("link", { name: nom, exact: true }).evaluate((lien) => { lien.click(); dispatchEvent(new Event("online")); });
      await page.waitForURL(`**${vers}`, { timeout: 5000 });
    }
    // Personne ne part : la page se rouvre d'elle-même. De même après un lien ouvert dans un autre onglet, et au retour en arrière.
    await page.goto(secours);
    await page.getByRole("main").getByRole("link", { name: "Aide", exact: true }).click({ modifiers: ["Control"] });
    await revenir();
    await page.waitForFunction(() => !window.memePage && document.readyState === "complete", null, { timeout: 5000 });
    assert.equal(page.url(), secours);
    await page.getByRole("main").getByRole("link", { name: "Aide", exact: true }).click();
    await page.waitForURL("**/service");
    await page.goBack();
    await page.waitForURL(secours);
    await revenir();
    await page.waitForFunction(() => !window.memePage && document.readyState === "complete", null, { timeout: 5000 });
    assert.equal(page.url(), secours);
    // Un départ qui n'aboutit pas (réponse vide : le navigateur reste sur la page) : « Réessayer » la rouvre toujours.
    await page.route("**/service", (r) => r.fulfill({ status: 204 }));
    const vide = page.waitForResponse("**/service");
    await page.getByRole("main").getByRole("link", { name: "Aide", exact: true }).click();
    await vide;
    await page.evaluate(() => { window.memePage = true; });
    assert.equal(page.url(), secours);
    await page.getByRole("link", { name: "Réessayer" }).click();
    await page.waitForFunction(() => !window.memePage && document.readyState === "complete", null, { timeout: 5000 });
    assert.equal(page.url(), secours);
  } finally { await site.fermer(); }
});

test("AID-04 : page de secours : une adresse tapée ou un favori s'ouvre aussi, même si le réseau revient pendant le départ", async () => {
  const site = await ouvrir(RACINE, "regulier");
  try {
    const page = await (await site.contexte(390)).newPage();
    await page.goto(`${site.adresse}/network-error`);
    // La page que l'on quitte apprend le retour du réseau pendant le départ ; celle que l'on demande ne répond qu'ensuite.
    const annonce = page.waitForEvent("console", (m) => m.text() === "réseau revenu");
    await page.route("**/service", async (r) => { await annonce; await r.continue(); });
    await page.evaluate(() => addEventListener("beforeunload", () => setTimeout(() => { dispatchEvent(new Event("online")); console.log("réseau revenu"); }), { once: true }));
    await page.goto(`${site.adresse}/service`);
    assert.equal(page.url(), `${site.adresse}/service`);
  } finally { await site.fermer(); }
});

/** Le site construit derrière une porte que l'essai ferme : le vrai service worker, et le même port au retour du réseau. */
async function porte(donnees) {
  // Le serveur de derrière annonce son port quand il écoute. Un port tiré au hasard servait parfois déjà à une autre connexion : le serveur
  // s'arrêtait aussitôt, et l'essai l'attendait dix secondes pour rien.
  const derriere = spawn(process.execPath, ["tools/serve-public.mjs", "0"], { cwd: RACINE, stdio: ["ignore", "ignore", "ignore", "ipc"] });
  const vers = await new Promise((ok, non) => { derriere.once("message", (m) => ok(m.port)); derriere.once("exit", (code) => non(new Error(`le serveur local s'est arrêté (code ${code})`))); });
  const repondre = async (req, res) => {
    const r = await fetch(`http://127.0.0.1:${vers}${req.url}`, { redirect: "manual" }), tetes = Object.fromEntries(r.headers);
    let corps = Buffer.from(await r.arrayBuffer());
    if (donnees && req.url.startsWith("/js/config.js")) corps = Buffer.concat([corps, Buffer.from(connectedScript(donnees))]);
    delete tetes["content-length"]; delete tetes["content-encoding"];
    res.writeHead(r.status, tetes).end(corps);
  };
  let serveur, port = 0;
  const lever = () => new Promise((r) => { serveur = createServer((q, s) => repondre(q, s).catch(() => s.destroy())); serveur.listen(port, "127.0.0.1", () => { port = serveur.address().port; r(); }); });
  const fermer = () => new Promise((r) => { serveur.close(r); serveur.closeAllConnections(); });
  await lever();
  return { adresse: `http://127.0.0.1:${port}`, lever, fermer, finir: async () => { await fermer().catch(() => {}); derriere.kill(); } };
}

for (const compte of [true, false]) test(`AID-04 : ${compte ? "avec" : "sans"} compte, page de secours : la séance se note sans réseau, et l'adresse demandée revient avec lui`, async () => {
  const donnees = compte ? profil("regulier", { flags: "production" }) : null;
  if (donnees) donnees.rpc.titan_submit_training_session = { log_id: "00000000-0000-4000-8000-00000000a001", xp: 312, credits: 31, requested_xp: 312, level_after: 14, xp_after: 4797, leveled_up: 0 };
  const site = await porte(donnees), navigateur = await chromium.launch({ args: HORS_LIGNE });
  try {
    const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce", hasTouch: true, isMobile: true });
    await contexte.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
    await contexte.addInitScript(() => { localStorage.setItem("titan_ga4_consent_v1", "denied"); localStorage.setItem("titan_sw_dev", "1"); });
    const page = await contexte.newPage(), erreurs = [];
    page.on("pageerror", (e) => erreurs.push(e.message));
    await page.goto(`${site.adresse}/aujourdhui`);
    await page.waitForFunction((n) => window.state?.user && (!n || window.titanCloudHistoryLoadedAt), compte);
    await page.evaluate(() => navigator.serviceWorker.ready.then((r) => r.active.scriptURL));
    await page.waitForFunction(async () => { for (const n of await caches.keys()) if (await (await caches.open(n)).match("/__titan-precache.json")) return true; return false; }, null, { timeout: 30000 });
    await page.waitForFunction(() => navigator.serviceWorker.controller);

    await contexte.setOffline(true);
    await site.fermer();
    const demandee = `${site.adresse}/defi?id=4b2f#regles`;
    const reponse = await page.goto(demandee);
    assert.equal(page.url(), demandee, "l'adresse demandée ne change pas");
    assert.equal(reponse.status(), 200);
    assert.match(await page.locator('meta[name="robots"]').getAttribute("content"), /noindex/);
    assert.equal(plat(await page.locator("[data-bandeau]").innerText()), compte ? PHRASE : "Hors ligne, tes séances restent sur cet appareil.");
    // Sans réseau, « Réessayer » reste à la même adresse, et la page tient toujours.
    await Promise.all([page.waitForEvent("load"), page.locator("[data-reessayer]").click()]);
    assert.equal(page.url(), demandee);
    await page.getByRole("heading", { name: "Pas de réseau" }).waitFor();

    await page.getByRole("main").getByRole("link", { name: "Nouvelle séance" }).click();
    await page.waitForURL("**/training");
    await page.waitForFunction(() => window.state?.user && window.TitanQueue);
    if (compte) await page.evaluate(() => { const fx = window.__connected.fx; window.__garde = fx.rpc.titan_submit_training_session; delete fx.rpc.titan_submit_training_session; });
    await chercherSport(page, "yoga", "yoga");
    await page.locator('[data-k="durM"]').fill("30");
    await page.locator('[data-act="save"]').click();
    await page.locator(RESULTAT).waitFor({ timeout: 8000 });
    const gardees = () => page.evaluate(() => ({ attente: window.TitanQueue.list().length, yoga: window.state.history.filter((l) => l.sport === "yoga" && Date.now() - new Date(l.date || l.created_at) < 3600000).length }));
    assert.deepEqual(await gardees(), { attente: compte ? 1 : 0, yoga: 1 }, "gardée sur l'appareil");

    if (compte) {
      const envois = () => page.evaluate(() => window.__connected.rpcCalls.slice(window.__avant).filter(([nom]) => nom === "titan_submit_training_session").length);
      await page.waitForFunction(() => window.TitanQueue.list()[0]?.attempts >= 1);
      await page.evaluate(() => { window.__connected.fx.rpc.titan_submit_training_session = window.__garde; window.__avant = window.__connected.rpcCalls.length; });
      await site.lever();
      await contexte.setOffline(false);
      await page.waitForFunction(() => window.TitanQueue.list().length === 0, null, { timeout: 20000 });
      assert.equal(await envois(), 1, "partie seule, une fois, au retour du réseau");
      await contexte.setOffline(true);
      await site.fermer();
    }
    // Restée ouverte, la page de secours laisse la place à l'adresse demandée dès que le réseau revient.
    await page.goto(demandee);
    await page.getByRole("heading", { name: "Pas de réseau" }).waitFor();
    await site.lever();
    await contexte.setOffline(false);
    await page.waitForFunction(() => window.titanShell && !document.querySelector("[data-reessayer]"), null, { timeout: 10000 });
    assert.equal(page.url().split("#")[0], demandee.split("#")[0]);
    assert.deepEqual(erreurs, []);
  } finally { await navigateur.close(); await site.finir(); }
});
