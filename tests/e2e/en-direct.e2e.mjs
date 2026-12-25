// L2 — une séance en direct (SEA-14 à SEA-20) : les touchers comptés, le plein écran sans barre, l'arrêt en 600 ms ou par une
// question, la page fermée puis rouverte, « Terminer » jusqu'à l'enregistrement, les deux états du drapeau, et le Camp de base gardé.
// Un compte de démonstration répond à la place du serveur ; aucun hôte externe n'est joint.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { connectedScript } from "../../tools/visual/fixture-connected.mjs";
import { profil } from "../../tools/visual/profils.mjs";
const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise(resolve => { const probe = createServer(); probe.listen(0, () => { const p = probe.address().port; probe.close(() => resolve(p)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(BASE + "/")).ok; } catch {} if (!ready) await new Promise(r => setTimeout(r, 100)); }
  assert.ok(ready);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

/** `tardifs` : les fonctions ouvertes répondent après ce délai, sans copie gardée sur l'appareil. `journal` : l'historique arrive après ce délai ; sa dernière séance de badminton a été suivie en direct ailleurs. `horloge` : le temps de la page se règle, pour une séance de quarante minutes en une seconde. */
async function ouvrir({ nom = "regulier", width = 390, height = 844, drapeaux = {}, horloge = false, tardifs = 0, journal = 0 } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce", hasTouch: width < 700, isMobile: width < 700 });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  await context.addInitScript(() => { try { localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch {} });
  const data = profil(nom, { flags: "production" });
  data.rpc.titan_live_world_v1 = { wallet: { eclats: 30, essences: { souffle: 0, acier: 96, prisme: 0, ardeur: 0, seve: 0 } }, buildings: { halle: 1 }, voies: { forge: { sessions: 4, days: 4 } }, days: 4, distinctVoies: 1, collection: ["forge:1"] };
  const jour = new Date().toDateString();
  data.history = data.history.filter(l => new Date(l.performed_at || l.created_at || l.date).toDateString() !== jour);
  Object.assign(data.flags, drapeaux);
  if (journal) data.history.unshift({ ...data.history.find(l => l.unit === "min"), id: "ailleurs", client_event_id: "ailleurs", sport: "badminton", category: "racket", val: 50, date: new Date(Date.now() - 2 * 86400000).toISOString(), created_at: new Date(Date.now() - 2 * 86400000).toISOString(), details: { client_event_id: "ailleurs", duration: 50, live: true } });
  const script = connectedScript(data) + (journal ? `;(() => { const c = window.titanClient, from = c.from;
    c.from = table => { const q = from(table), puis = q.then; if (table === "training_logs") q.then = (oui, non) => { setTimeout(() => puis.call(q, oui, non), ${journal}); }; return q; }; })()` : "") + (tardifs ? `;(() => { const c = window.titanClient, rpc = c.rpc, pose = Storage.prototype.setItem;
    Object.keys(localStorage).filter(k => k.startsWith("titan_flags_v1")).forEach(k => localStorage.removeItem(k));
    c.rpc = (nom, ...a) => nom === "titan_feature_flags_v1" ? new Promise(r => setTimeout(r, ${tardifs})).then(() => rpc(nom, ...a)) : rpc(nom, ...a);
    Storage.prototype.setItem = function (k, v) { if (!String(k).startsWith("titan_flags_v1")) pose.call(this, k, v); }; })()` : "");
  await context.route(url => url.pathname === "/js/config.js", async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + script }); });
  const page = await context.newPage();
  if (horloge) await page.clock.install();
  const erreurs = [];
  page.on("pageerror", e => erreurs.push(e.message));
  const pret = async () => {
    await page.waitForFunction(() => window.state?.user && window.titanShell);
    await page.waitForFunction(() => window.titanCloudHistoryLoadedAt, null, { timeout: 8000 });
  };
  const aller = async chemin => { await page.goto(BASE + chemin, { waitUntil: "load" }); await pret(); };
  let touchers = 0;
  const toucher = async cible => { touchers++; const l = typeof cible === "string" ? page.locator(cible).first() : cible; await (width < 700 ? l.tap() : l.click()); };
  /** Ouvre « En direct » pour un sport et démarre. */
  const partir = async sport => {
    await aller(`/training?sport=${sport}`);
    await page.getByRole("tab", { name: "En direct" }).click();
    await page.getByRole("button", { name: "Démarrer" }).click();
    await page.locator("[data-ecran-direct]").waitFor();
  };
  return { page, context, aller, pret, partir, erreurs, toucher, combien: () => touchers };
}
const gardee = page => page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("titan_live_v1:")).length);
const enregistrees = page => page.evaluate(() => window.state.history.length);
const derniere = page => page.evaluate(() => [...window.state.history].sort((a, b) => Date.parse(b.created_at || b.date) - Date.parse(a.created_at || a.date))[0]);
const attendre = (page, n) => page.waitForFunction(x => window.state.history.length > x, n, { timeout: 8000 });
const deborde = page => page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
const temps = page => page.locator("[data-temps]").innerText();
/** « Terminer » par la question, comme au clavier. */
const terminer = async page => { await page.locator('[data-direct="arreter"]').click(); await page.locator('dialog[open] [data-reponse="oui"]').click(); await page.locator(".terminer").waitFor(); };

test("SEA-14 : de l'Accueil au chronomètre qui tourne, quatre touchers la première fois, trois ensuite, sans décompte", async () => {
  const { page, context, aller, toucher, combien, erreurs } = await ouvrir();
  try {
    await aller("/aujourdhui");
    await toucher('.asc-tabbar a[href="/training"]');
    await toucher(page.locator('dialog.feuille a[href*="/training?sport="]:not([data-refaire])').first());
    await page.locator(".saisie").waitFor();
    await toucher(page.getByRole("tab", { name: "En direct" }));
    await toucher(page.getByRole("button", { name: "Démarrer" }));
    await page.locator("[data-ecran-direct]").waitFor();
    assert.equal(combien(), 4);
    assert.match(await temps(page), /^0:0[0-2]$/, "le chronomètre part tout de suite");
    assert.equal(new URL(page.url()).pathname, "/seance-live");
    await page.locator('[data-direct="arreter"]').click();
    await page.locator('dialog[open] [data-reponse="oui"]').click();
    await page.locator('dialog[open] [data-reponse="non"]').click(); // moins d'une minute : « Effacer »
    await page.waitForFunction(() => !document.body.hasAttribute("data-en-direct"));
    assert.equal(await gardee(page), 0);

    await aller("/aujourdhui");
    const debut = combien();
    await toucher('.asc-tabbar a[href="/training"]');
    await toucher(page.locator('dialog.feuille a[href*="/training?sport="]:not([data-refaire])').first());
    await toucher(page.getByRole("button", { name: "Démarrer" }));
    await page.locator("[data-ecran-direct]").waitFor();
    assert.equal(combien() - debut, 3, "la dernière façon de faire est retenue");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

for (const [width, height] of [[360, 640], [390, 844], [834, 1112], [1440, 900]]) test(`SEA-15 : plein écran à ${width} px : aucune barre, le temps en grand, trois boutons à portée`, async () => {
  const { page, context, aller, partir, erreurs } = await ouvrir({ width, height });
  try {
    await aller("/training?sport=badminton");
    await page.getByRole("tab", { name: "En direct" }).click();
    const depart = await page.getByRole("button", { name: "Démarrer" }).boundingBox();
    assert.ok(depart.y + depart.height <= height, "« Démarrer » se voit sans faire défiler");
    await partir("badminton");
    for (const barre of [".asc-tabbar", ".asc-topbar", ".asc-rail"]) assert.equal(await page.locator(barre).filter({ visible: true }).count(), 0, `${barre} est cachée`);
    assert.ok(await page.locator("[data-temps]").evaluate(n => parseFloat(getComputedStyle(n).fontSize)) >= 64);
    assert.equal(await page.locator(".direct-pied button").count(), 3);
    assert.ok(await page.locator("[data-mesure-direct]").count() <= 4);
    for (const b of await page.locator(".direct button").all()) { const r = await b.boundingBox(); assert.ok(r.height >= 44 && r.width >= 44); assert.ok(r.y + r.height <= height + 1, "sans faire défiler"); }
    assert.equal(await deborde(page), false);
    assert.match(await page.locator(".direct").innerText(), /Garde l’écran allumé/);
    assert.doesNotMatch(await page.locator("main").innerText(), /GPS|Voie|Élan|Expédition|Camp de base/i);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Arrêter : 600 ms d'appui ouvrent « Terminer » ; un appui court ou le clavier posent la question", async () => {
  const { page, context, partir, erreurs } = await ouvrir({ width: 834, height: 1112, horloge: true });
  try {
    await partir("running");
    await page.clock.fastForward("12:00");
    const bouton = page.locator('[data-direct="arreter"]'), boite = await bouton.boundingBox();
    await page.mouse.move(boite.x + 40, boite.y + 20);
    // L'horloge de la page s'arrête pendant l'appui court : sur une machine chargée, il ne devient pas un appui long.
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.mouse.down(); await page.clock.runFor(300); await page.mouse.up();
    await page.clock.resume();
    await page.locator('dialog[open] [data-reponse="non"]').click();
    assert.equal(await page.locator(".terminer").count(), 0);
    assert.equal(await page.locator(".en-pause").count(), 0, "« Continuer » laisse la séance tourner");
    await bouton.focus(); await page.keyboard.press("Enter");
    await page.locator('dialog[open] [data-reponse="oui"]').waitFor();
    await page.keyboard.press("Escape");
    await page.locator("dialog[open]").waitFor({ state: "detached" });
    await page.mouse.move(boite.x + 40, boite.y + 20);
    await page.mouse.down(); await page.clock.runFor(700);
    await page.locator(".terminer").waitFor();
    await page.mouse.up();
    assert.equal(await page.locator("dialog[open]").count(), 1, "l'appui long ne pose pas la question en plus");
    assert.match(await page.locator(".temps-fait").innerText(), /12\s*min/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("SEA-17 : sous une minute, TITAN demande avant de garder ou d'effacer", async () => {
  const { page, context, partir, erreurs } = await ouvrir();
  try {
    await partir("running");
    const avant = await enregistrees(page);
    const arreter = async () => { await page.locator('[data-direct="arreter"]').click(); await page.locator('dialog[open] [data-reponse="oui"]').click(); await page.getByText("Garder cette séance ?").waitFor(); };
    await arreter();
    await page.keyboard.press("Escape");
    assert.equal(await gardee(page), 1, "fermer la question n'efface rien");
    await arreter();
    await page.locator('dialog[open] [data-reponse="non"]').click();
    await page.waitForFunction(() => !document.body.hasAttribute("data-en-direct"));
    assert.equal(await gardee(page), 0);
    assert.equal(await enregistrees(page), avant);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("le temps qui passe ne remplace jamais un bouton et n'interrompt jamais une frappe", async () => {
  const { page, context, partir, erreurs } = await ouvrir();
  try {
    await partir("muscu_gym");
    const boutons = await page.locator(".direct button").elementHandles(), avant = await temps(page);
    await page.waitForFunction(x => document.querySelector("[data-temps]").textContent !== x, avant, { timeout: 5000 });
    await page.waitForTimeout(1300);
    for (const b of boutons) assert.equal(await b.evaluate(n => n.isConnected), true);
    await page.locator('[data-direct="exercice"]').click();
    const champ = page.getByLabel("Exercice", { exact: true });
    await champ.fill("");
    await champ.pressSequentially("Dév");
    await page.waitForTimeout(1300);
    await page.keyboard.type("eloppé incliné");
    assert.equal(await champ.inputValue(), "Développé incliné");
    await page.getByLabel("Répétitions").fill("8"); await page.getByLabel("Charge").fill("42,5");
    await page.getByRole("button", { name: "Noter" }).click();
    assert.match(await page.locator('[data-mesure-direct="exercice"]').innerText(), /8 × 42,5\s*kg\s*Développé incliné/);
    await page.locator('[data-direct="geste"]').click();
    assert.match(await page.locator('[data-mesure-direct="compte"]').innerText(), /^2/, "la série suivante se note d'un toucher");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("SEA-16 : la page fermée ne perd rien ; au retour, le temps d'absence se garde ou se retire", async () => {
  const { page, context, partir, pret, aller, erreurs } = await ouvrir({ horloge: true });
  try {
    await partir("tennis");
    for (const cote of ["point-moi", "point-moi", "point-adversaire"]) await page.locator(`[data-direct="${cote}"]`).click();
    await page.clock.fastForward("20:00");
    await page.reload(); await pret();
    await page.locator("[data-ecran-direct]").waitFor();
    assert.match(await page.locator('[data-mesure-direct="moi"]').innerText(), /^2/);
    assert.match(await page.locator('[data-mesure-direct="adversaire"]').innerText(), /^1/);
    assert.match(await temps(page), /^20:0/);
    // Une page fermée une demi-heure : la question est posée une fois, dans la page.
    await page.evaluate(() => { const k = Object.keys(localStorage).find(x => x.startsWith("titan_live_v1:")); const g = JSON.parse(localStorage.getItem(k)); window.__cle = [k, g]; });
    await aller("/reglages");
    await page.clock.fastForward("30:00");
    await aller("/seance-live");
    await page.locator(".absence").waitFor();
    assert.match(await page.locator(".absence").innerText(), /Page fermée pendant 30\s*min/);
    await page.getByRole("button", { name: "Retirer ce temps" }).click();
    assert.equal(await page.locator(".absence").count(), 0);
    assert.match(await temps(page), /^2[01]:/);
    // Depuis les autres pages, la séance attend en tête de « Nouvelle séance ».
    await aller("/training");
    await page.locator('[data-attend="direct"]').waitFor();
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("SEA-15 : Terminer, corriger, enregistrer : la séance porte le temps mesuré, ce que tu as noté et le journal du direct", async () => {
  const { page, context, partir, erreurs } = await ouvrir({ horloge: true });
  try {
    await partir("badminton");
    const avant = await enregistrees(page);
    for (let i = 0; i < 3; i++) await page.locator('[data-direct="point-moi"]').click();
    await page.locator('[data-direct="geste"]').click();
    await page.locator('dialog[open] [data-reponse="oui"]').click();
    await page.clock.fastForward("38:00");
    await terminer(page);
    assert.match(await page.locator(".temps-fait").innerText(), /38\s*min/);
    // Reprendre rend la séance là où elle était.
    await page.getByRole("dialog").getByRole("button", { name: "Reprendre" }).click();
    await page.locator(".terminer").waitFor({ state: "detached" });
    assert.equal(await page.locator(".en-pause").count(), 0);
    await page.clock.fastForward("04:00");
    await terminer(page);
    await page.locator('.terminer [data-act="save"]').click();
    await attendre(page, avant);
    const seance = await derniere(page), d = seance.details;
    assert.equal(seance.sport, "badminton");
    assert.equal(Number(d.duration), 42);
    assert.equal(d.live.voie, "joute");
    assert.equal(d.live.fields.pointsWon, 3);
    assert.equal(Number(d.extras.sets_won), 1);
    assert.ok(JSON.stringify(d.live).length < 2048);
    assert.equal(await gardee(page), 0, "la séance enregistrée ne reste pas en attente");
    assert.equal(await page.evaluate(() => document.body.hasAttribute("data-en-direct")), false);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une séance oubliée depuis trois jours n'empêche jamais d'en démarrer une autre", async () => {
  const { page, context, partir, aller, erreurs } = await ouvrir({ horloge: true });
  try {
    await partir("badminton");
    await aller("/reglages");
    await page.clock.fastForward(73 * 3600 * 1000);
    await partir("tennis");
    assert.match(await page.locator("[data-ecran-direct]").innerText(), /Tennis/);
    assert.equal(await gardee(page), 1);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("« Terminer » fermée pendant l'envoi : le résultat s'affiche et le règlement part", async () => {
  const { page, context, partir, erreurs } = await ouvrir({ horloge: true });
  try {
    await partir("badminton");
    await page.clock.fastForward("38:00");
    await terminer(page);
    await page.evaluate(() => {
      const vrai = window.logActivity, rpc = window.titanClient.rpc.bind(window.titanClient);
      window.__regles = [];
      window.logActivity = async (...a) => { await new Promise(r => { window.__finir = r; }); return vrai(...a); };
      window.titanClient.rpc = (nom, ...a) => { if (nom === "titan_live_settle_v1") window.__regles.push(a[0]); return rpc(nom, ...a); };
    });
    await page.locator('.terminer [data-act="save"]').click();
    await page.waitForFunction(() => window.__finir);
    await page.keyboard.press("Escape"); await page.keyboard.press("Escape");
    // Le navigateur peut fermer malgré tout : la suite ne dépend pas de la feuille.
    await page.evaluate(() => document.querySelector("dialog.fin-direct")?.close());
    await page.evaluate(() => window.__finir());
    await page.locator("[data-resultat]").first().waitFor();
    assert.equal(await page.evaluate(() => window.__regles.length), 1);
    assert.equal(await gardee(page), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("« Terminer » fermée pendant un envoi qui échoue : la séance reste là, l'erreur se lit, et un second essai l'enregistre", async () => {
  const { page, context, partir, erreurs } = await ouvrir({ horloge: true });
  try {
    await partir("badminton");
    const avant = await enregistrees(page);
    await page.clock.fastForward("38:00");
    await terminer(page);
    await page.evaluate(() => { const vrai = window.logActivity; window.logActivity = () => new Promise((_, non) => { window.__rater = () => { window.logActivity = vrai; non(Error("Plus de place sur cet appareil.")); }; }); });
    await page.locator('.terminer [data-act="save"]').click();
    await page.waitForFunction(() => window.__rater);
    await page.evaluate(() => document.querySelector("dialog.fin-direct").close());
    await page.evaluate(() => window.__rater());
    await page.locator(".toast").filter({ hasText: "Plus de place" }).waitFor();
    await page.locator("[data-ecran-direct]").waitFor();
    assert.equal(await gardee(page), 1);
    await terminer(page);
    await page.locator('.terminer [data-act="save"]').click();
    await attendre(page, avant);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("escalade en direct : une réussite sans cotation reste comptée quand on en ajoute une avec cotation", async () => {
  const { page, context, partir, erreurs } = await ouvrir({ horloge: true });
  try {
    await partir("bouldering");
    const avant = await enregistrees(page);
    await page.locator('[data-direct="geste"]').click();
    await page.locator('dialog [data-resultat="send"]').click();
    await page.clock.fastForward("30:00");
    await terminer(page);
    const sans = page.locator(".cotations li").filter({ hasText: "Sans cotation" });
    assert.match(await sans.innerText(), /1/);
    await page.locator('.terminer [data-cote="6A"][data-pas="1"]').focus();
    await page.keyboard.press("Enter");
    assert.deepEqual(await page.evaluate(() => [document.activeElement.dataset.cote, document.activeElement.dataset.pas]), ["6A", "1"], "le focus reste sur le compteur");
    assert.match(await page.locator("[data-total]").innerText(), /2\s*réussis/);
    await page.locator('.terminer [data-act="save"]').click();
    await attendre(page, avant);
    const x = (await derniere(page)).details.extras;
    assert.deepEqual([Number(x.successful_routes), x.max_done, x.grades], [2, "6A", "6A ×1"]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("ce qui est tapé dans « Terminer » revient après une page fermée ou une feuille refermée", async () => {
  const { page, context, partir, pret, erreurs } = await ouvrir({ horloge: true });
  try {
    await partir("running");
    await page.clock.fastForward("44:00");
    await terminer(page);
    await page.locator('.terminer [data-k="distance"]').fill("8,2");
    await page.locator('.terminer [data-ajouter="note"]').click();
    await page.locator('.terminer [data-k="note"]').fill("Vent de face");
    await page.reload(); await pret();
    await page.locator("[data-ecran-direct]").waitFor();
    await terminer(page);
    const lire = async () => [await page.locator('.terminer [data-k="distance"]').inputValue(), await page.locator('.terminer [data-k="note"]').inputValue()];
    assert.deepEqual(await lire(), ["8,2", "Vent de face"]);
    await page.keyboard.press("Escape");
    await page.locator(".terminer").waitFor({ state: "detached" });
    // La séance reprend dix minutes : la durée est la nouvelle, la distance et la note restent.
    await page.getByRole("button", { name: "Reprendre" }).click();
    await page.clock.fastForward("10:00");
    await terminer(page);
    assert.deepEqual(await lire(), ["8,2", "Vent de face"]);
    assert.match(await page.locator(".temps-fait").innerText(), /54\s*min/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("un compte qui change pendant le chargement ne reçoit jamais la séance de l'autre", async () => {
  const { page, context, aller, erreurs } = await ouvrir();
  try {
    let lacher; const attente = new Promise(r => { lacher = r; });
    await context.route(url => url.pathname === "/js/core/live-engine.js", async route => { await attente; await route.continue(); });
    await aller("/training?sport=badminton");
    await page.getByRole("tab", { name: "En direct" }).click();
    await page.getByRole("button", { name: "Démarrer" }).click();
    await page.evaluate(() => { window.state.user = { ...window.state.user, id: "00000000-0000-4000-8000-0000000000ff" }; });
    lacher();
    await page.waitForFunction(() => window.TitanLiveEngine && window.TitanLivePrepare);
    await page.waitForTimeout(200);
    assert.equal(await gardee(page), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("la distance de la dernière fois se propose et ne se remplit jamais seule", async () => {
  for (const choix of ["rien", "toucher"]) {
    const { page, context, partir, erreurs } = await ouvrir({ horloge: true });
    try {
      await partir("running");
      const avant = await enregistrees(page);
      await page.clock.fastForward("41:00");
      await terminer(page);
      const distance = page.locator("#m-distance"), propose = page.locator('[data-act="comme-avant"]');
      assert.equal(await distance.inputValue(), "");
      await distance.fill("8,2");
      assert.equal(await propose.isVisible(), false, "une distance écrite retire la proposition");
      await distance.fill("");
      if (choix === "toucher") { await propose.click(); assert.match(await distance.inputValue(), /^\d+(,\d+)?$/); }
      const attendue = Number((await distance.inputValue()).replace(",", "."));
      await page.locator('.terminer [data-act="save"]').click();
      await attendre(page, avant);
      const seance = await derniere(page);
      assert.equal(Number(seance.details.duration), 41);
      if (choix === "toucher") assert.deepEqual([seance.unit, Number(seance.val)], ["km", attendue]);
      else assert.deepEqual([seance.unit, Number(seance.val), seance.details.extras.distance_unknown], ["min", 41, true], "une distance inconnue reste inconnue : jamais une fausse allure");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("Abandonner nomme la séance avant d'effacer", async () => {
  const { page, context, partir, erreurs } = await ouvrir({ horloge: true });
  try {
    await partir("yoga");
    const avant = await enregistrees(page);
    await page.clock.fastForward("25:00");
    await terminer(page);
    const abandonner = page.getByRole("dialog").getByRole("button", { name: "Abandonner" });
    await abandonner.click();
    const question = page.locator("dialog[open]").last();
    assert.match(await question.innerText(), /Abandonner la séance\s*\?[\s\S]*Yoga, 25\s*min/);
    await question.locator('[data-reponse="non"]').click();
    assert.equal(await gardee(page), 1);
    await abandonner.click();
    await page.locator("dialog[open]").last().locator('[data-reponse="oui"]').click();
    await page.waitForFunction(() => !document.body.hasAttribute("data-en-direct"));
    assert.equal(await gardee(page), 0);
    assert.equal(await enregistrees(page), avant);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("les réglages : un objectif de durée se lit en une ligne ; un sport à risque ne parle jamais", async () => {
  const { page, context, aller, erreurs } = await ouvrir({ horloge: true });
  try {
    await aller("/training?sport=running");
    await page.getByRole("tab", { name: "En direct" }).click();
    await page.getByRole("button", { name: "Réglages de la séance" }).click();
    await page.getByLabel("Objectif de durée").fill("30");
    await page.getByRole("button", { name: "Valider" }).click();
    await page.getByRole("button", { name: "Démarrer" }).click();
    await page.locator("[data-ecran-direct]").waitFor();
    await page.clock.fastForward("10:00"); await page.clock.runFor(1100);
    assert.match(await page.locator("[data-reste]").innerText(), /Encore 20\s*min/);
    await terminer(page);
    await page.getByRole("dialog").getByRole("button", { name: "Abandonner" }).click();
    await page.locator("dialog[open]").last().locator('[data-reponse="oui"]').click();
    await page.waitForFunction(() => !document.body.hasAttribute("data-en-direct"));
    await aller("/training?sport=kitesurf");
    await page.getByRole("tab", { name: "En direct" }).click();
    await page.getByRole("button", { name: "Réglages de la séance" }).click();
    assert.equal(await page.locator('[data-d="audio"]').isDisabled(), true);
    assert.match(await page.locator("dialog[open]").innerText(), /Ce sport reste silencieux/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("hors ligne : la page déjà ouverte démarre une séance", async () => {
  const { page, context, aller, erreurs } = await ouvrir();
  try {
    await aller("/training?sport=running");
    await page.waitForFunction(() => window.TitanLiveEngine && window.TitanLiveVoies && window.TitanLivePrepare, null, { timeout: 8000 });
    await context.setOffline(true);
    await page.getByRole("tab", { name: "En direct" }).click();
    await page.getByRole("button", { name: "Démarrer" }).click();
    await page.locator("[data-ecran-direct]").waitFor();
    assert.equal(await gardee(page), 1);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("drapeau fermé : « En direct » n'existe nulle part, sans message ni place vide", async () => {
  const { page, context, aller, erreurs } = await ouvrir({ drapeaux: { "screens.live": false } });
  try {
    await aller("/training?sport=running");
    await page.locator(".saisie").waitFor();
    assert.equal(await page.getByRole("tab").count(), 0);
    await aller("/seance-live?sport=running");
    await page.waitForFunction(() => location.pathname === "/training");
    assert.doesNotMatch(await page.locator("main").innerText(), /direct|bientôt/i);
    await aller("/adventure");
    await page.locator('[data-vers="carnet"]').click();
    await page.locator("[data-lignes]").waitFor();
    assert.equal(await page.locator('a[href*="vue=camp"]').count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("les anciennes adresses mènent au bon endroit, et le Camp de base reste atteignable depuis l'Aventure", async () => {
  const { page, context, aller, erreurs } = await ouvrir();
  try {
    await aller("/seance-live?sport=badminton");
    await page.getByRole("button", { name: "Démarrer" }).waitFor();
    assert.equal(new URL(page.url()).pathname, "/training");
    await aller("/seance-live");
    await page.waitForFunction(() => location.pathname === "/training");
    await page.locator("[data-refaire], .nouvelle").first().waitFor();
    await aller("/adventure");
    await page.locator('[data-vers="carnet"]').click();
    await page.locator('a[href="/seance-live?vue=camp"]').click();
    await page.locator("[data-batiment]").first().waitFor();
    assert.equal(await page.locator("[data-batiment]").count(), 6);
    assert.equal(await page.locator("#live h1").count(), 1);
    assert.equal(await page.locator("#seance").isVisible(), false);
    assert.equal(await deborde(page), false);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("sur un appareil neuf, les fonctions ouvertes arrivent après la page : rien ne se perd et rien ne s'efface", async () => {
  const essai = async (chemin, tardifs, suite) => {
    const { page, context, erreurs } = await ouvrir({ tardifs });
    try {
      await page.goto(BASE + chemin, { waitUntil: "load" });
      await suite(page);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  };
  await essai("/seance-live?vue=camp", 1200, page => page.locator(".cr-camp").waitFor({ timeout: 10000 }));
  await essai("/seance-live?sport=badminton", 1200, page => page.locator('[data-direct="demarrer"]').waitFor({ timeout: 10000 }));
  // Une séance à refaire est déjà remplie : l'onglet « En direct » y arrive quand même, sans rien effacer.
  await essai("/training", 6000, async page => {
    await page.locator("[data-refaire]").first().tap();
    await page.locator(".saisie").waitFor();
    assert.equal(await page.getByRole("tab").count(), 0);
    const duree = await page.locator('[data-k="durM"]').inputValue();
    assert.notEqual(duree, "");
    await page.getByRole("tab", { name: "En direct" }).waitFor({ timeout: 12000 });
    assert.equal(await page.locator('[data-k="durM"]').inputValue(), duree);
  });
  // Un sport suivi en direct la dernière fois : l'écran du direct prend la place d'une saisie que personne n'a commencée.
  await essai("/training?sport=badminton", 6000, async page => {
    await page.waitForFunction(() => window.titanCloudHistoryLoadedAt);
    await page.evaluate(() => localStorage.setItem(`titan_seance_mode_v1:${window.state.user.id}`, JSON.stringify({ badminton: "direct" })));
    await page.reload({ waitUntil: "load" });
    await page.locator('.saisie [data-k="durM"]').waitFor();
    await page.locator('[data-direct="demarrer"]').waitFor({ timeout: 12000 });
    await page.reload({ waitUntil: "load" });
    await page.locator('.saisie [data-k="durM"]').fill("45");
    await page.locator('.saisie [data-k="durM"]').blur();
    await page.waitForFunction(() => window.titanFlags.enabled("screens.live", false), null, { timeout: 12000 });
    await page.waitForTimeout(300);
    assert.equal(await page.locator('.saisie [data-k="durM"]').inputValue(), "45", "ce qui est écrit reste à l'écran");
  });
});

test("SEA-03 : la dernière séance de ce sport a été suivie en direct sur un autre appareil ; le journal arrive après la page, et « En direct » s'ouvre si personne n'a rien commencé", async () => {
  const choisi = page => page.locator('main [role="tab"][aria-selected="true"]').textContent().then(t => t.trim());
  const essai = async (geste, fin) => {
    const { page, context, erreurs } = await ouvrir({ drapeaux: { "screens.live": true }, journal: 2500 });
    try {
      await page.goto(BASE + "/training?sport=badminton", { waitUntil: "load" });
      await page.locator('.saisie [data-k="durM"]').waitFor();
      await page.getByRole("tab", { name: "En direct" }).waitFor();
      assert.equal(await page.evaluate(() => Boolean(window.titanCloudHistoryLoadedAt)), false, "le journal n'est pas encore là");
      assert.equal(await choisi(page), "Déjà faite");
      await geste(page);
      await page.waitForFunction(() => window.titanCloudHistoryLoadedAt, null, { timeout: 12000 });
      await page.waitForTimeout(400);
      await fin(page);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  };
  await essai(async () => {}, async page => {
    assert.equal(await choisi(page), "En direct");
    await page.locator('[data-direct="demarrer"]').waitFor();
    // Une seule fois : une autre arrivée du journal ne revient pas sur le choix de la personne.
    await page.getByRole("tab", { name: "Déjà faite" }).click();
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("titan:history-updated")));
    assert.equal(await choisi(page), "Déjà faite");
  });
  await essai(async page => { await page.locator('.saisie [data-k="durM"]').fill("45"); await page.locator('.saisie [data-k="durM"]').blur(); }, async page => {
    assert.deepEqual([await choisi(page), await page.locator('.saisie [data-k="durM"]').inputValue()], ["Déjà faite", "45"]);
  });
  await essai(async page => {
    await page.locator("#seance-status").waitFor({ state: "attached" });
    await page.evaluate(() => { document.getElementById("seance-status").textContent = "Choisis un fichier GPX."; });
  }, async page => assert.deepEqual([await choisi(page), await page.locator("#seance-status").textContent()], ["Déjà faite", "Choisis un fichier GPX."], "un message attend d'être lu"));
  await essai(page => page.locator('.saisie [data-k="durM"]').focus(), async page => assert.equal(await choisi(page), "Déjà faite", "quelqu'un allait écrire"));
  await essai(async page => { await page.getByRole("tab", { name: "En direct" }).click(); await page.getByRole("tab", { name: "Déjà faite" }).click(); }, async page => assert.equal(await choisi(page), "Déjà faite", "la personne a choisi"));
});

/** Une position inventée, qui avance de quelques mètres à chaque appel. */
const marcher = async (context, pas) => { for (let i = 0; i < pas; i++) { await context.setGeolocation({ latitude: 48.58 + i * 0.00004, longitude: 7.75, accuracy: 5 }); await new Promise(r => setTimeout(r, 250)); } };

test("SEA-20 : drapeau GPS ouvert, la course part du même bouton « Démarrer », position en plus, sans rien redemander", async () => {
  const { page, context, aller, erreurs } = await ouvrir({ drapeaux: { "screens.gps": true } });
  try {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 48.58, longitude: 7.75, accuracy: 5 });
    await aller("/training?sport=running");
    await page.getByRole("tab", { name: "En direct" }).click();
    const gps = page.getByRole("switch", { name: /GPS/ });
    await gps.waitFor();
    assert.equal(await gps.isChecked(), true);
    assert.equal(await page.getByRole("button", { name: "Démarrer" }).count(), 1);
    await page.getByRole("button", { name: "Démarrer" }).tap();
    await page.waitForURL("**/sortie?sport=running");
    await page.locator('[data-gps-state="live"][data-status="recording"]').waitFor();
    await marcher(context, 6);
    // Recharger ne relance pas une sortie : celle qui court se retrouve.
    await page.reload();
    await page.locator('[data-gps-state="resume"]').waitFor();
    // Un lien reçu ne démarre rien tout seul.
    await page.locator('[data-act="discard"]').click();
    await page.locator("dialog[open] button").last().click();
    await page.locator('[data-gps-state="prepare"]').waitFor();
    await page.goto(BASE + "/sortie?sport=running");
    await page.locator('[data-gps-state="prepare"]').waitFor();
    assert.equal(await page.locator("[data-sport], [data-sport-more]").count(), 0, "le sport est déjà choisi");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("SEA-20 : GPS coupé, sport en salle ou position refusée, « Démarrer » lance le chronomètre", async () => {
  for (const cas of ["coupé", "salle", "refusée"]) {
    const { page, context, aller, erreurs } = await ouvrir({ drapeaux: { "screens.gps": true } });
    try {
      if (cas !== "refusée") await context.grantPermissions(["geolocation"]);
      else await context.addInitScript(() => { navigator.permissions.query = async () => ({ state: "denied", addEventListener() {} }); });
      await aller(`/training?sport=${cas === "salle" ? "muscu_gym" : "running"}`);
      await page.getByRole("tab", { name: "En direct" }).click();
      await page.getByRole("button", { name: "Démarrer" }).waitFor();
      if (cas === "coupé") await page.getByRole("switch", { name: /GPS/ }).tap();
      else await page.waitForFunction(() => !document.querySelector('[data-avant-direct] [role="switch"]'));
      await page.getByRole("button", { name: "Démarrer" }).tap();
      await page.locator("[data-ecran-direct]").waitFor();
      assert.equal(new URL(page.url()).pathname, "/seance-live", cas);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("SEA-20 : drapeau GPS fermé, aucun mot ne promet le GPS", async () => {
  const { page, context, aller, erreurs } = await ouvrir();
  try {
    await context.grantPermissions(["geolocation"]);
    await aller("/training?sport=running");
    await page.getByRole("tab", { name: "En direct" }).click();
    await page.getByRole("button", { name: "Démarrer" }).waitFor();
    assert.doesNotMatch(await page.locator("main").innerText(), /GPS|position|bientôt/i);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
