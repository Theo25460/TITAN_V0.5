// TITAN · R7 : l'âge déclaré et l'accord sur les données de santé, sur le site construit. Aucun hôte externe n'est joint : le compte est celui
// de tools/visual/fixture-connected.mjs, ou une session gardée par le navigateur dont l'essai joue le serveur.
import { FEUILLE, RESULTAT, ajouter, plat } from "./_seance.mjs";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { connectedScript } from "../../tools/visual/fixture-connected.mjs";
import { profil } from "../../tools/visual/profils.mjs";
import { completer } from "./_completer.mjs";

const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise((resolve) => { const p = createServer(); p.listen(0, () => { const n = p.address().port; p.close(() => resolve(n)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(BASE + "/")).ok; } catch {} if (!ready) await new Promise((r) => setTimeout(r, 100)); }
  assert.ok(ready, "local server started");
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

const HORS_SITE = /^https?:\/\/(?!127\.0\.0\.1)/;
async function ouvrir(t, chemin, { donnees = null, attendre = true } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-FR", timezoneId: "Europe/Paris", serviceWorkers: "block", reducedMotion: "reduce" });
  await context.route(HORS_SITE, (r) => r.abort("internetdisconnected"));
  if (donnees) {
    // Le compte simulé note ce que l'accord écrit, dans l'ordre où le serveur le recevrait. Comme le vrai SDK, il garde la réponse dans la session.
    const compte = `;(() => { const c = window.titanClient; if (!c || c.__accords) return; c.__accords = true; const u = window.__connected.fx.authUser, K = "titan_supabase_auth_v1";
      const garder = () => localStorage.setItem(K, JSON.stringify({ access_token: window.__connected.fx.token, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "fixture", user: u }));
      const deja = JSON.parse(localStorage.getItem(K) || "null"); if (deja) u.user_metadata = deja.user.user_metadata; else garder();
      c.auth.updateUser = async ({ data }) => { window.__connected.rpcCalls.push(["updateUser", data]);
        if (window.__compteFerme) return { data: { user: null }, error: { message: "Failed to fetch" } };
        u.user_metadata = { ...u.user_metadata, ...data }; garder(); return { data: { user: u }, error: null }; }; })();`;
    await context.route(/\/js\/config\.js/, (r) => completer(r, connectedScript(donnees) + compte));
  }
  const page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(8000);
  t.after(() => context.close());
  await page.goto(BASE + chemin, { waitUntil: attendre ? "load" : "commit" });
  if (attendre) await page.waitForFunction(() => window.state?.user && window.TitanAccordsCompte);
  return { page, context, errors };
}
const question = (page) => page.locator("dialog[open]").filter({ hasText: "Noter des données de santé" });
const repondre = async (page, oui) => { await question(page).getByRole("button", { name: oui ? "J’accepte" : "Je refuse" }).click(); await question(page).waitFor({ state: "detached" }); };
const enregistrer = async (page) => { await page.locator('[data-act="save"]').click(); await page.locator(RESULTAT).waitFor(); };
const derniere = (page) => page.evaluate(() => (window.state.history || []).reduce((a, b) => (Date.parse(b.date) > Date.parse(a.date) ? b : a)).details);

test("R7 : la première fréquence cardiaque demande l'accord. Refuser n'empêche rien, et rien n'est noté", async (t) => {
  const { page, errors } = await ouvrir(t, "/training?sport=running");
  await page.locator('[data-k="distance"]').fill("7,5");
  await ajouter(page, "avg_hr");
  await question(page).waitFor();
  assert.match(plat(await question(page).innerText()), /Fréquence cardiaque, gêne, point de la semaine : c’est ta santé\..*Si tu refuses, tout le reste fonctionne|Elles restent sur cet appareil/);
  assert.equal(await question(page).locator('a[href="/legal_privacy#sante"]').count(), 1);
  await repondre(page, false);
  assert.equal(await page.locator('[data-k="extras.avg_hr"]').count(), 0, "le champ ne s'ouvre pas");
  await page.locator('[data-k="durM"]').fill("40");
  await enregistrer(page);
  assert.equal(JSON.stringify(await derniere(page)).includes("avg_hr"), false);
  assert.deepEqual(errors, []);
});

test("R7 : fermer la question sans répondre n'écrit rien ; accepter garde la valeur, et Réglages retire l'accord puis efface", async (t) => {
  const { page, errors } = await ouvrir(t, "/training?sport=running");
  await page.locator('[data-k="distance"]').fill("7,5");
  await page.locator('[data-k="durM"]').fill("40");
  await ajouter(page, "avg_hr");
  await question(page).waitFor();
  await page.keyboard.press("Escape");
  await question(page).waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith("titan_accords_v1"))), false);
  await ajouter(page, "avg_hr");
  await repondre(page, true);
  await page.locator('[data-k="extras.avg_hr"]').fill("151");
  await enregistrer(page);
  assert.equal(Number((await derniere(page)).extras.avg_hr), 151);
  await page.goto(BASE + "/reglages#confidentialite", { waitUntil: "load" });
  const bouton = page.locator("[data-sante]");
  await bouton.waitFor();
  assert.equal(await bouton.isChecked(), true);
  assert.match(plat(await page.locator("body").innerText()), /Accepté le \d+ décembre 2026\./, "la date de l'accord se lit");
  await bouton.uncheck();
  const effacer = page.locator("dialog[open]").filter({ hasText: "Effacer aussi ce qui est noté" });
  await effacer.getByRole("button", { name: "Effacer ces valeurs" }).click();
  await page.waitForFunction(() => window.state.history.length && window.state.history.every((l) => l.details.extras.avg_hr === null));
  assert.equal(await page.locator("[data-sante]").isChecked(), false);
  assert.match(plat(await page.locator("body").innerText()), /Refusé le \d+ décembre 2026\./);
  assert.deepEqual(errors, []);
});

const RECU = { log_id: "00000000-0000-4000-8000-00000000a001", xp: 312, credits: 31, requested_xp: 312, level_after: 14, xp_after: 4797, leveled_up: 0 };
const envois = (page) => page.evaluate(() => window.__connected.rpcCalls.filter(([n]) => n === "updateUser" || n === "titan_submit_training_session"));
test("R7 : avec un compte, l'accord est écrit avant que la fréquence cardiaque parte", async (t) => {
  const donnees = profil("regulier", { flags: "production" });
  donnees.rpc.titan_submit_training_session = RECU;
  const { page, errors } = await ouvrir(t, "/training?sport=running", { donnees });
  await page.waitForFunction(() => window.titanCloudHistoryLoadedAt);
  await page.locator('[data-k="distance"]').fill("7,5");
  await page.locator('[data-k="durM"]').fill("40");
  await ajouter(page, "avg_hr");
  await repondre(page, true);
  await page.locator('[data-k="extras.avg_hr"]').fill("151");
  await enregistrer(page);
  await page.waitForFunction(() => window.__connected.rpcCalls.some(([n]) => n === "titan_submit_training_session"));
  const faits = await envois(page);
  assert.deepEqual(faits.map(([n]) => n), ["updateUser", "titan_submit_training_session"]);
  assert.equal(faits[0][1].health_consent.granted, true);
  assert.match(faits[0][1].health_consent.at, /^2026-12-/);
  assert.match(JSON.stringify(faits[1][1]), /"avg_hr":"?151/);
  assert.deepEqual(errors, []);
});

// N2 : une séance de plusieurs sports suit la même règle, pour le total de la ligne comme pour une séance d'un seul sport.
for (const oui of [false, true]) test(`R7 et N2 : une course puis du vélo demandent aussi l'accord ; ${oui ? "accepter garde la fréquence cardiaque" : "refuser n'envoie aucune donnée de santé"}`, async (t) => {
  const donnees = profil("regulier", { flags: "production" });
  donnees.flags["screens.structure"] = true;
  const jour = new Date().toDateString(); // sans la course du jour, qui poserait la question du doublon
  donnees.history = donnees.history.filter((l) => new Date(l.performed_at || l.created_at || l.date).toDateString() !== jour);
  donnees.rpc.titan_submit_training_session = RECU;
  const { page, errors } = await ouvrir(t, "/training?sport=running", { donnees });
  await page.waitForFunction(() => window.titanCloudHistoryLoadedAt);
  await page.locator('[data-k="distance"]').fill("8");
  await page.locator('[data-k="durM"]').fill("45");
  await page.locator('[data-ajouter=""]').click();
  await page.locator(FEUILLE).getByText("Ajouter un sport").click();
  await page.locator(`${FEUILLE} input[type=search]`).fill("vélo");
  await page.locator(`${FEUILLE} [data-sport="cycling"]`).first().click();
  await page.locator(".parties").waitFor();
  await page.locator('[data-k="parties.1.distance"]').fill("20");
  await page.locator('[data-k="parties.1.durM"]').fill("38");
  await ajouter(page, "avg_hr");
  await repondre(page, oui);
  if (oui) await page.locator('[data-k="extras.avg_hr"]').fill("151");
  else assert.equal(await page.locator('[data-k="extras.avg_hr"]').count(), 0, "le champ ne s'ouvre pas");
  await enregistrer(page);
  await page.waitForFunction(() => window.__connected.rpcCalls.some(([n]) => n === "titan_submit_training_session"));
  const faits = await envois(page), { p_details } = faits.at(-1)[1];
  assert.deepEqual(faits.map(([n]) => n), ["updateUser", "titan_submit_training_session"], "la réponse part avant la séance");
  assert.equal(p_details.structure.parts.length, 2);
  assert.equal(Number(p_details.extras.avg_hr ?? 0), oui ? 151 : 0);
  assert.equal(/"(avg_hr|pain_before|pain_after)":"?\d/.test(JSON.stringify(p_details)), oui);
  assert.deepEqual(errors, []);
});

test("R7 : tant que le compte n'a pas reçu l'accord, la séance attend sur l'appareil et rien ne part", async (t) => {
  const donnees = profil("regulier", { flags: "production" });
  donnees.rpc.titan_submit_training_session = RECU;
  const { page, errors } = await ouvrir(t, "/training?sport=running", { donnees });
  await page.waitForFunction(() => window.titanCloudHistoryLoadedAt);
  await page.evaluate(() => { window.__compteFerme = true; });
  await page.locator('[data-k="distance"]').fill("7,5");
  await page.locator('[data-k="durM"]').fill("40");
  await ajouter(page, "avg_hr");
  await repondre(page, true);
  await page.locator('[data-k="extras.avg_hr"]').fill("151");
  await enregistrer(page);
  await page.waitForFunction(() => window.__connected.rpcCalls.filter(([n]) => n === "updateUser").length >= 2);
  assert.deepEqual((await envois(page)).filter(([n]) => n === "titan_submit_training_session"), []);
  assert.deepEqual(errors, []);
});

/** Un compte ouvert à cette date, avec ou sans âge déclaré. */
function compteNe(cree, meta = {}, nom = "regulier") {
  const donnees = profil(nom, { flags: "production" });
  donnees.authUser.created_at = cree;
  donnees.authUser.user_metadata = { ...donnees.authUser.user_metadata, age_band: undefined, age_declared_at: undefined, ...meta };
  return donnees;
}
const sessionGardee = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("titan_supabase_auth_v1")).user.user_metadata);

test("R7 : un compte neuf sans âge répond avant d'aller plus loin, puis retrouve sa page", async (t) => {
  const donnees = compteNe("2026-12-27T08:00:00Z"), { page, context, errors } = await ouvrir(t, "/reglages", { donnees, attendre: false });
  // La page de connexion parle au serveur avec le vrai SDK : l'essai lui répond.
  const tetes = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  await context.route("**/auth/v1/user*", (r) => (r.request().method() === "OPTIONS" ? r.fulfill({ status: 204, headers: tetes })
    : r.fulfill({ status: 200, headers: tetes, contentType: "application/json", body: JSON.stringify({ ...donnees.authUser, user_metadata: { ...donnees.authUser.user_metadata, ...r.request().postDataJSON()?.data } }) })));
  await page.waitForURL(/\/login\?age=1&next=%2Freglages/);
  await page.locator("#age-form").waitFor();
  assert.equal(await page.getByRole("heading", { level: 1 }).innerText(), "Ton âge");
  assert.equal(await page.locator("#age-form :checked").count(), 0, "aucune réponse n'est choisie d'avance");
  await page.locator("#age-form .auth-submit").click();
  await page.getByRole("alert").filter({ hasText: "Indique ton âge" }).waitFor();
  assert.equal((await sessionGardee(page)).age_band, undefined);
  await page.getByRole("radio", { name: "13 ou 14 ans" }).check();
  assert.ok(await page.getByText("Avant 15 ans, demande l’accord d’un parent.").isVisible());
  await page.locator("#age-form .auth-submit").click();
  await page.waitForURL(/\/reglages/);
  const dit = await sessionGardee(page);
  assert.equal(dit.age_band, "13-14");
  assert.match(dit.age_declared_at, /^2026-12-24T/);
  await page.waitForFunction(() => window.state?.user && window.titanCloudHistoryLoadedAt);
  assert.match(page.url(), /\/reglages$/, "la question ne revient pas");
  assert.deepEqual(errors, []);
});

test("l'ordre d'arrivée : un compte neuf dit son âge, puis seulement « Par quoi commences-tu ? »", async (t) => {
  const donnees = compteNe("2026-12-27T08:00:00Z", {}, "nouveau");
  for (const fait of ["onboardedAt", "onboardingComplete"]) delete donnees.profile.game_state.user[fait]; // rien n'est encore choisi
  const { page, context, errors } = await ouvrir(t, "/onboarding", { donnees, attendre: false });
  const tetes = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  await context.route("**/auth/v1/user*", (r) => (r.request().method() === "OPTIONS" ? r.fulfill({ status: 204, headers: tetes })
    : r.fulfill({ status: 200, headers: tetes, contentType: "application/json", body: JSON.stringify({ ...donnees.authUser, user_metadata: { ...donnees.authUser.user_metadata, ...r.request().postDataJSON()?.data } }) })));
  await page.waitForURL(/\/login\?age=1&next=%2Fonboarding/);
  await page.locator("#age-form").waitFor();
  assert.equal(await page.getByText("Par quoi commences-tu ?").count(), 0);
  assert.equal(await page.locator("#age-form").getByText("Plus tard").count(), 0, "un compte neuf répond, il ne remet pas à plus tard");
  await page.getByRole("radio", { name: "15 ans ou plus" }).check();
  await page.locator("#age-form .auth-submit").click();
  await page.waitForURL(/\/onboarding/);
  await page.getByText("Par quoi commences-tu ?").waitFor();
  assert.equal((await sessionGardee(page)).age_band, "15+");
  assert.deepEqual(errors, []);
});

test("R7 : un compte plus ancien n'est pas arrêté, et un compte qui a déjà répondu non plus", async (t) => {
  for (const [cree, meta] of [["2026-11-02T08:00:00Z", {}], ["2026-12-27T08:00:00Z", { age_band: "15+", age_declared_at: "2026-12-27T08:00:00Z" }]]) {
    const { page, errors } = await ouvrir(t, "/reglages#confidentialite", { donnees: compteNe(cree, meta) });
    const rangee = page.locator("[data-age]");
    await rangee.waitFor();
    assert.match(plat(await rangee.innerText()), meta.age_band ? /Ton âge 15 ans ou plus/ : /Ton âge À indiquer/);
    assert.match(page.url(), /\/reglages/);
    assert.deepEqual(errors, []);
  }
});

test("R7 : sans âge déclaré, une seule entrée demande l'âge puis l'accord, et la fréquence cardiaque s'ouvre aussitôt", async (t) => {
  const { page, errors } = await ouvrir(t, "/training?sport=running", { donnees: compteNe("2026-11-02T08:00:00Z") });
  await page.waitForFunction(() => window.titanCloudHistoryLoadedAt);
  await page.locator('[data-act="save"]').waitFor();
  assert.equal(await page.locator('[data-ajouter="avg_hr"]').count(), 0);
  await page.getByRole("button", { name: "Données de santé" }).click();
  const age = page.locator("dialog[open]").filter({ hasText: "Indique d’abord ton âge" });
  await age.getByText("15 ans ou plus").click();
  await repondre(page, true);
  await page.locator('[data-k="extras.avg_hr"]').waitFor();
  assert.equal(await page.getByRole("button", { name: "Données de santé" }).count(), 0);
  const faits = await envois(page);
  assert.deepEqual(faits.map(([, d]) => Object.keys(d)[0]), ["age_band", "health_consent"]);
  assert.deepEqual(errors, []);
});

test("R7 : à 13 ou 14 ans, rien de nouveau n'est proposé ; ce qui est déjà noté se voit, s'efface, et l'accord se retire", async (t) => {
  const donnees = compteNe("2026-11-02T08:00:00Z", { age_band: "13-14" });
  const { page, errors } = await ouvrir(t, "/training?sport=running", { donnees });
  await page.waitForFunction(() => window.titanCloudHistoryLoadedAt);
  await page.locator('[data-act="save"]').waitFor();
  const ids = () => page.locator("[data-ajouter]").evaluateAll((l) => l.map((b) => b.dataset.ajouter));
  assert.equal((await ids()).some((id) => ["avg_hr", "sante"].includes(id)), false);
  await page.locator('[data-ajouter=""]').click();
  await page.locator(FEUILLE).waitFor();
  assert.equal((await ids()).some((id) => ["avg_hr", "sante", "pain_before"].includes(id)), false);
  await page.goto(BASE + "/reglages#confidentialite", { waitUntil: "load" });
  await page.locator("[data-age]").waitFor();
  assert.equal(await page.locator("[data-sante]").count(), 0);
  // Un accord donné avant : la rangée reste, pour le retirer.
  const avant = compteNe("2026-11-02T08:00:00Z", { age_band: "13-14", health_consent: { granted: true, at: "2026-12-01T08:00:00.000Z", version: 1 } });
  const deux = await ouvrir(t, "/reglages#confidentialite", { donnees: avant });
  await deux.page.locator("[data-sante]").click();
  await deux.page.waitForFunction(() => window.__connected.rpcCalls.some(([n, d]) => n === "updateUser" && d.health_consent?.granted === false));
  assert.deepEqual([...errors, ...deux.errors], []);
});
