// TITAN · La première semaine d'un inscrit (R8, points 2 et 5) : une séance prévue en trois touches sans en avoir fait, la question après la
// première, un refus tu pendant trente jours, le fichier de calendrier, puis les jours visés après la deuxième. Site construit, réseau coupé,
// horloge posée par l'essai.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise((res) => { const s = createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let pret = false;
  for (let i = 0; i < 50 && !pret; i++) { try { pret = (await fetch(BASE)).ok; } catch { /* pas encore */ } if (!pret) await new Promise((r) => setTimeout(r, 100)); }
  assert.ok(pret);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

/** Le samedi 26 décembre 2026, 18 h à Paris : demain est dimanche, « dans 2 jours » change de semaine. */
const SAMEDI = "2026-12-26T18:00:00+01:00", JOUR = 86400000;
async function ouvrir(t, { heure = SAMEDI, width = 390, height = 844 } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce", hasTouch: width < 700, isMobile: width < 700, acceptDownloads: true });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  await context.addInitScript(() => { try { localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch { /* sans mémoire */ } });
  await context.clock.setFixedTime(new Date(heure));
  const page = await context.newPage(), erreurs = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  page.setDefaultTimeout(6000);
  t.after(() => context.close());
  const accueil = async () => { await page.goto(BASE + "/aujourdhui", { waitUntil: "load" }); await page.waitForFunction(() => document.querySelector("#qg[data-pret]")?.getAttribute("aria-busy") === "false"); };
  /** Des séances déjà notées sur cet appareil, il y a n jours, à midi. */
  const carnet = async (ages, depuis = heure) => { /* Les Réglages ne redirigent jamais : rien ne croise la page suivante. */ await page.goto(BASE + "/reglages", { waitUntil: "load" }); await page.evaluate(([jours, now]) => {
    window.state.user.onboardedAt = "2026-12-01T08:00:00.000Z";
    window.state.history = jours.map((n) => ({ id: `s${n}`, client_event_id: `s${n}`, sport: "cycling", val: 12, unit: "km", details: { duration: 40 }, date: new Date(new Date(now).setHours(12, 0, 0, 0) - n * 86400000).toISOString() }));
    return window.saveState();
  }, [ages, depuis]); await accueil(); };
  return { page, context, erreurs, accueil, carnet };
}
const plat = (t) => t.replace(/\s+/g, " ").trim();
const bloc = (page) => page.locator('[data-partie="aujourdhui"]');
const texte = async (page) => plat(await bloc(page).innerText());
const prevues = (page) => page.evaluate(() => window.TitanProchaine.avenir(window.state.user.schedule || {}, window.state.history, { today: window.TitanFormat.dateKey(new Date()) }).map((p) => [p.jour, p.sport, p.minutes]));

test("R8 : sans aucune séance, une date se fixe en trois touches, et l'Accueil du jour prévu la montre", async (t) => {
  const { page, context, erreurs, accueil } = await ouvrir(t);
  await page.goto(BASE + "/onboarding", { waitUntil: "load" });
  const porte = page.getByRole("link", { name: "Ma séance est prévue plus tard" });
  assert.ok((await porte.boundingBox()).height >= 44);
  assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), "le premier écran tient toujours");
  await porte.tap(); // 1
  const feuille = page.getByRole("dialog", { name: /^Dimanche 27\s?décembre$/ });
  await feuille.waitFor();
  assert.equal(new URL(page.url()).search, "", "l'adresse ne rouvrira pas la feuille");
  await feuille.getByRole("radio", { name: "Vélo" }).tap(); // 2
  await feuille.getByRole("button", { name: /^Prévoir / }).tap(); // 3
  await page.getByText(/^Prévue dimanche 27\s?décembre$/).waitFor();
  assert.deepEqual((await prevues(page)).map((p) => p.slice(0, 2)), [["2026-12-27", "cycling"]]);
  assert.ok(await page.evaluate(() => Boolean(window.state.user.onboardedAt)), "le premier écran est passé");
  await page.reload({ waitUntil: "load" });
  await page.locator("#prevoir[data-pret]").waitFor();
  assert.equal(await page.locator("dialog[open]").count(), 0);
  await context.clock.setFixedTime(new Date("2026-12-27T09:00:00+01:00"));
  await accueil();
  assert.match(await texte(page), /^Vélo, .+ Prévue aujourd’hui Démarrer Déjà fait$/);
  assert.deepEqual(erreurs, []);
});

test("R8 : la feuille de demain propose les sports courants même si la page se dessine avant d'avoir toute la liste", async (t) => {
  const { page, context, erreurs } = await ouvrir(t);
  // L'écran complète la liste des sports dans une tâche « tout de suite » : au premier chargement, le navigateur peut dessiner avant elle.
  await context.addInitScript(() => { const vrai = window.setTimeout.bind(window); window.setTimeout = (f, delai, ...reste) => vrai(f, delai || 400, ...reste); });
  await page.goto(BASE + "/prevoir?seance=demain", { waitUntil: "load" });
  const feuille = page.getByRole("dialog", { name: /^Dimanche 27\s?décembre$/ });
  await feuille.waitFor();
  assert.deepEqual((await feuille.locator(".pv-sports [data-choix]").evaluateAll((l) => l.map((b) => b.getAttribute("data-choix")))).slice(0, 4), ["running", "walking", "cycling", "muscu_gym"]);
  assert.deepEqual(erreurs, []);
});

test("R8 : un sport déjà choisi suit jusqu'à la feuille", async (t) => {
  const { page, erreurs } = await ouvrir(t);
  await page.goto(BASE + "/onboarding?sport=swimming", { waitUntil: "load" });
  await page.getByRole("link", { name: "Ma séance est prévue plus tard" }).tap();
  await page.getByRole("dialog").getByRole("radio", { name: "Natation", checked: true }).waitFor();
  assert.deepEqual(erreurs, []);
});

test("R8 : après la première séance, une seule question ; « Demain » prévoit la même, sans rien d'autre à remplir", async (t) => {
  const { page, erreurs, carnet, accueil } = await ouvrir(t);
  await carnet([0]);
  assert.equal(await texte(page), "Ta prochaine séance, c’est quand ? Demain Dans 2 jours Autre jour Je ne sais pas");
  for (const b of await bloc(page).locator(".puce").all()) assert.equal(await b.getAttribute("aria-pressed"), null, "rien n'est choisi d'avance");
  assert.equal(await page.locator("[data-aventure]").count(), 0, "une question à la fois");
  await bloc(page).getByRole("button", { name: "Demain" }).tap();
  assert.equal(await page.locator("[data-aventure]").count(), 1);
  assert.equal(await texte(page), "Vélo Prévue demain Mon calendrier");
  assert.equal(await page.evaluate(() => document.activeElement?.hasAttribute("data-changer")), true, "le lecteur d'écran arrive sur la réponse");
  assert.deepEqual(await prevues(page), [["2026-12-27", "cycling", 45]]);
  await accueil();
  assert.equal(await texte(page), "Vélo Prévue demain Mon calendrier", "la réponse reste après un rechargement");
  // Le fichier de calendrier : une heure choisie, aucun rappel ajouté par TITAN.
  await bloc(page).getByRole("button", { name: "Mon calendrier" }).tap();
  const [fichier] = await Promise.all([page.waitForEvent("download"), page.getByRole("dialog", { name: /À quelle heure/ }).getByRole("radio", { name: /Le soir/ }).tap()]);
  assert.equal(fichier.suggestedFilename(), "titan-2026-12-27.ics");
  const ics = await readFile(await fichier.path(), "utf8");
  assert.match(ics, /DTSTART:20261227T180000\r\nDTEND:20261227T184500\r\nSUMMARY:Vélo\\, 45\s?min\r\n/);
  assert.doesNotMatch(ics, /VALARM/);
  // Toucher la rangée ouvre la même séance ; un autre jour la déplace, sans en ajouter une.
  await bloc(page).getByRole("button", { name: /^Vélo/ }).tap();
  const feuille = page.getByRole("dialog");
  await feuille.getByLabel("Jour", { exact: true }).fill("2026-12-30");
  await feuille.getByRole("button", { name: "Enregistrer" }).tap();
  await bloc(page).getByText(/Prévue mercredi 30\s?décembre/).waitFor();
  assert.deepEqual(await prevues(page), [["2026-12-30", "cycling", 45]]);
  assert.deepEqual(erreurs, []);
});

test("R8 : « Dans 2 jours » passe à la semaine suivante ; « Autre jour » ouvre la feuille et la fermer ne prévoit rien", async (t) => {
  const { page, erreurs, carnet } = await ouvrir(t);
  await carnet([0]);
  await bloc(page).getByRole("link", { name: "Autre jour" }).tap();
  await page.getByRole("dialog", { name: /^Dimanche 27\s?décembre$/ }).getByRole("radio", { name: "Vélo", checked: true }).waitFor();
  await page.keyboard.press("Escape");
  await page.locator("dialog[open]").waitFor({ state: "detached" });
  assert.deepEqual(await prevues(page), []);
  await bloc(page).getByRole("button", { name: "Dans 2 jours" }).tap();
  assert.equal(await texte(page), "Vélo Prévue lundi 28 décembre Mon calendrier");
  assert.deepEqual(await prevues(page), [["2026-12-28", "cycling", 45]]);
  assert.deepEqual(erreurs, []);
});

test("R8 : « Je ne sais pas » se tait trente jours, puis la question peut revenir", async (t) => {
  const { page, context, erreurs, carnet, accueil } = await ouvrir(t);
  await carnet([0]);
  await bloc(page).getByRole("button", { name: "Je ne sais pas" }).tap();
  await page.getByText("D’accord. Le Planning est là quand tu veux.").waitFor();
  assert.equal(await texte(page), "");
  await accueil();
  assert.equal(await texte(page), "", "pas redemandé au rechargement");
  await page.evaluate(() => { window.state.user.weeklyGoalSessions = 2; return window.saveState(); });
  for (const [n, attendu] of [[29, ""], [31, "Ta prochaine séance, c’est quand ? Demain Dans 2 jours Autre jour Je ne sais pas"]]) {
    const heure = new Date(Date.parse(SAMEDI) + n * JOUR);
    await context.clock.setFixedTime(heure);
    await carnet([0, 5, 9], heure.toISOString());
    assert.equal(await texte(page), attendu, `${n} jours après`);
  }
  assert.deepEqual(erreurs, []);
});

test("R8 : une séance d'hier notée à l'instant ouvre aussi la question", async (t) => {
  const { page, erreurs, carnet, accueil } = await ouvrir(t);
  await carnet([1]);
  assert.match(await texte(page), /Refaire/);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("titan:session-stored", { detail: { ownerId: window.state.user.id, logId: "s1" } })));
  await accueil();
  assert.match(await texte(page), /^Ta prochaine séance, c’est quand \?/);
  assert.deepEqual(erreurs, []);
});

/* ---------- Point 5 : les jours visés ---------- */
const BUT = "Combien de jours par semaine te conviennent ? 2 jours 3 jours 4 jours Autre Plus tard";
const chiffre = async (page) => plat((await page.locator("[data-cadence] .n").innerText()).replace(/^\d+/, "$& "));
const cadence = (page) => page.evaluate(() => { const r = window.TitanData.cadenceSettings(); return [r.target, r.target ? window.TitanProgress.cadence(window.TitanData.logs(), { target: r.target, pauses: r.pauses }).lifetimeHeld : null]; });

test("R8 : un nouveau compte qui choisit 2 jours et fait 2 séances voit une semaine tenue dès la première", async (t) => {
  const { page, erreurs, carnet, accueil } = await ouvrir(t);
  await page.goto(BASE + "/onboarding", { waitUntil: "load" });
  assert.equal(await page.evaluate(() => window.state.user.weeklyGoalSessions ?? null), null, "aucun objectif écrit à sa place");
  await carnet([0, 1]);
  assert.equal(await chiffre(page), "2 jours", "aucun ratio avant le choix");
  assert.equal(await texte(page), BUT);
  for (const b of await bloc(page).locator(".puce").all()) assert.equal(await b.getAttribute("aria-pressed"), null, "rien n'est choisi d'avance");
  assert.deepEqual(await cadence(page), [null, null]);
  await bloc(page).getByRole("button", { name: "2 jours" }).tap();
  await page.getByText("Semaine tenue", { exact: true }).waitFor();
  assert.equal(await chiffre(page), "2 jours sur 2");
  assert.deepEqual(await cadence(page), [2, 1]);
  await accueil();
  assert.equal(await chiffre(page), "2 jours sur 2");
  assert.equal((await texte(page)).includes("Combien"), false);
  assert.deepEqual(erreurs, []);
});

test("R8 : « Autre » ouvre les sept choix sans rien de coché ; trois jours choisis se montrent aussitôt", async (t) => {
  const { page, erreurs, carnet } = await ouvrir(t);
  await carnet([0, 1]);
  await bloc(page).getByRole("button", { name: "Autre" }).tap();
  const feuille = page.getByRole("dialog", { name: "Ta semaine" });
  await feuille.waitFor();
  assert.equal(await feuille.getByRole("radio", { checked: true }).count(), 0);
  await feuille.getByRole("radio", { name: "3", exact: true }).tap();
  await page.keyboard.press("Escape");
  await feuille.waitFor({ state: "detached" });
  // L'Accueil se redessine à l'image suivante : sur une machine lente, la feuille se ferme avant.
  await page.locator("[data-cadence] .n", { hasText: /sur\s+3/ }).waitFor();
  assert.equal(await chiffre(page), "2 jours sur 3");
  assert.deepEqual(erreurs, []);
});

test("R8 : « Plus tard » se tait trente jours et n'écrit aucun objectif ; un compte qui avait 3 jours les garde sans question", async (t) => {
  const { page, context, erreurs, carnet, accueil } = await ouvrir(t);
  await carnet([0, 1]);
  await bloc(page).getByRole("button", { name: "Plus tard" }).tap();
  await accueil();
  assert.equal(await texte(page), "");
  assert.deepEqual(await cadence(page), [null, null]);
  const plusTard = new Date(Date.parse(SAMEDI) + 31 * JOUR);
  await context.clock.setFixedTime(plusTard);
  await carnet([0, 31], plusTard.toISOString());
  assert.equal(await texte(page), BUT);
  await page.evaluate(() => { window.state.user.weeklyGoalSessions = 3; return window.saveState(); });
  await accueil();
  assert.equal(await texte(page), "");
  assert.equal(await chiffre(page), "1 jour sur 3");
  await page.goto(BASE + "/reglages", { waitUntil: "load" });
  assert.match(plat(await page.locator('[data-reglage="cadence"]').innerText()), /3 jours$/);
  await page.evaluate(() => { delete window.state.user.weeklyGoalSessions; return window.saveState(); });
  await page.reload({ waitUntil: "load" });
  assert.match(plat(await page.locator('[data-reglage="cadence"]').innerText()), /À choisir$/);
  assert.deepEqual(erreurs, []);
});
