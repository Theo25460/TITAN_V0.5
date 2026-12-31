// TITAN · Le premier écran (L9, ENT-03) : neuf sports, une recherche, Importer ; après une séance, un objectif facultatif.
// Site construit, Chromium, réseau coupé. Les essais « radios » et « finish » viennent de smoke.e2e.mjs : les quatre étapes (sports, rythme,
// confidentialité, départ) ont disparu, leurs protections (une seule sauvegarde, attente dite, reprise, délai de 2,5 s, clavier) sont rejouées
// sur les deux écrans qui restent. Les réglages qu'elles portaient sont dans Réglages : premier essai ci-dessous.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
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

async function ouvrir(width = 390, height = width > 900 ? 900 : 844) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", hasTouch: width < 700, isMobile: width < 700 });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  const page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(6000);
  return { page, context, errors };
}
// La largeur demandée, pas innerWidth : un téléphone élargit sa page quand elle déborde, et l’écart serait alors nul.
const debord = (page) => page.evaluate((w) => document.documentElement.scrollWidth - w, page.viewportSize().width);

for (const [width, height] of [[320, 568], [360, 640], [390, 844], [768, 1024], [834, 1194], [1000, 800], [1440, 900]]) {
  test(`ENT-03 : neuf sports, une recherche, Importer, aucun paragraphe, à ${width} × ${height}`, async (t) => {
    const { page, context, errors } = await ouvrir(width, height);
    t.after(() => context.close());
    await page.goto(BASE + "/onboarding", { waitUntil: "load" });
    await page.locator(".ob-start").waitFor();
    assert.equal(await page.getByRole("heading", { level: 1 }).innerText(), "Par quoi commences-tu\u00a0?");
    assert.equal(await page.locator(".entree-sports a").count(), 9);
    assert.equal(await page.locator("main p").count(), 0, "aucun paragraphe");
    assert.deepEqual(await page.locator(".duo .bt").allInnerTexts(), ["Chercher", "Importer"]);
    for (const b of await page.locator(".entree-sports a, .duo .bt, [data-connexion]").all()) { const r = await b.boundingBox(); assert.ok(r.height >= 44 && r.width >= 44, `cible ${r.width} × ${r.height}`); }
    const dernier = await page.locator(".entree-sports a").last().boundingBox();
    assert.ok(dernier.y + dernier.height <= height, "les neuf sports sont sur le premier écran");
    if (width >= 360) assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), "tout tient sur un écran");
    assert.equal(await debord(page), 0);
    const connexion = page.getByRole("link", { name: "Se connecter" });
    assert.equal(await connexion.getAttribute("href"), "/login");
    // En haut à droite de la page, au niveau de la marque ; sur ordinateur dans la colonne du contenu, jamais sur le paysage.
    const [porte, marque, image] = await Promise.all([connexion, page.locator(".marque"), page.locator(".auth-image")].map((l) => l.boundingBox()));
    assert.ok(Math.abs((porte.y + porte.height / 2) - (marque.y + marque.height / 2)) <= 1, "au même niveau que la marque");
    assert.ok(width - (porte.x + porte.width) <= 40, `à droite de la page, ${width - (porte.x + porte.width)} px`);
    if (width >= 1000) assert.ok(porte.x >= image.x + image.width, "dans la colonne du contenu");
    assert.equal(await page.locator("[data-customize], [data-next], [data-analytics], [role=progressbar], [role=radio]").count(), 0, "aucun réglage avant la séance");
    assert.deepEqual(errors, []);
  });
}

for (const [width, height] of [[320, 568], [360, 640]]) test(`ENT-03 : la question tient sur une ligne avec de la marge${width >= 360 ? ", même avant que la police du site arrive" : ""}, à ${width} × ${height}`, async (t) => {
  for (const police of width >= 360 ? [true, false] : [true]) {
    const { page, context } = await ouvrir(width, height);
    t.after(() => context.close());
    if (!police) await context.route(/\.woff2/, (r) => r.abort());
    await page.goto(BASE + "/onboarding", { waitUntil: "load" });
    await page.locator(".ob-start").waitFor();
    if (police) await page.evaluate(() => document.fonts.ready);
    const [lignes, marge] = await page.locator("h1").evaluate((h) => {
      const r = document.createRange(); r.selectNodeContents(h);
      const b = r.getBoundingClientRect(); return [Math.round(b.height / parseFloat(getComputedStyle(h).lineHeight)), h.getBoundingClientRect().width - b.width];
    });
    assert.equal(lignes, 1, police ? "avec la police" : "sans la police");
    if (police) assert.ok(marge >= 4, `${marge} px de marge : pas au pixel près`);
    if (width >= 360) assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), "tout tient sur un écran");
  }
});

test("ENT-03 : les sports, les jours visés et la confidentialité, sortis du premier écran, s'ouvrent dans Réglages", async (t) => {
  const { page, context, errors } = await ouvrir();
  t.after(() => context.close());
  for (const [ancre, cible] of [["sports", "[data-sport-recherche]"], ["cadence", '[data-cadence-choix] [role="radio"]'], ["confidentialite", "[data-analytics]"], ["importer", "[data-import-sortie]"]]) {
    await page.goto(BASE + "/aujourdhui", { waitUntil: "load" });
    await page.goto(BASE + "/reglages#" + ancre, { waitUntil: "load" });
    await page.locator(cible).first().waitFor();
  }
  assert.equal(await page.evaluate(() => window.TitanAnalytics.consent() === "granted"), false, "les statistiques restent éteintes tant que personne ne les allume");
  assert.deepEqual(errors, []);
});

test("ENT-03 : « ?again » ouvre le premier écran, même avec une séance ; un compte n'y voit pas « Se connecter »", async (t) => {
  const { page, context, errors } = await ouvrir();
  t.after(() => context.close());
  await page.goto(BASE + "/onboarding?again=1", { waitUntil: "load" });
  await page.locator(".ob-start").waitFor();
  await page.evaluate(() => {
    window.state.user.id = "00000000-0000-4000-8000-000000000901"; window.state.user.onboardedAt = "2026-12-01T08:00:00.000Z"; window.state.user.onboardingComplete = true;
    window.state.history = [{ id: "s1", sport: "running", val: 5, unit: "km", date: "2026-12-01T08:00:00.000Z" }];
    window.dispatchEvent(new Event("titan:account-changed"));
  });
  await page.locator(".ob-start").waitFor();
  assert.equal(await page.locator("[data-connexion]").isVisible(), false);
  assert.deepEqual(errors, []);
});

/* ---------- Le lien de confirmation (ENT-02) : ouvert sur un autre appareil, ce qui est toujours le cas d'une inscription faite dans l'application ---------- */
const CONFIRMEE = "Ton adresse est confirmée. Connecte-toi.";
/** Tout ce que l'écran a dit pendant la visite, même un instant. */
const ecouter = (page) => page.addInitScript(() => {
  window.dits = [];
  new MutationObserver(() => { for (const e of document.querySelectorAll(".ob-link-notice")) if (!window.dits.includes(e.textContent)) window.dits.push(e.textContent); }).observe(document, { childList: true, subtree: true });
});
/** Le code reçu ne s'échange que sur l'appareil qui a gardé la clé de l'inscription. */
const cleGardee = (page) => page.addInitScript(() => { if (location.search.includes("code=")) localStorage.setItem("titan_supabase_auth_v1-code-verifier", JSON.stringify("synthetic-verifier")); });
const ENTETES = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };

for (const cas of ["sans la clé de l'inscription", "avec un code déjà échangé"]) {
  test(`ENT-02 : lien de confirmation ouvert ${cas} : une phrase, « Se connecter », et l'adresse nettoyée`, async (t) => {
    const { page, context, errors } = await ouvrir(360, 640);
    t.after(() => context.close());
    if (cas.startsWith("avec")) {
      await cleGardee(page);
      await context.route("**/auth/v1/token?*", (r) => r.request().method() === "OPTIONS" ? r.fulfill({ status: 204, headers: ENTETES })
        : r.fulfill({ status: 404, headers: ENTETES, contentType: "application/json", body: JSON.stringify({ code: 404, error_code: "flow_state_not_found", msg: "invalid flow state" }) }));
    }
    await page.goto(BASE + "/onboarding?code=synthetic-code&sport=cycling", { waitUntil: "load" });
    const avis = page.locator(".ob-link-notice");
    await avis.waitFor();
    assert.equal(await avis.locator("p").innerText(), CONFIRMEE);
    assert.equal(await avis.getAttribute("role"), "status");
    const porte = page.getByRole("link", { name: "Se connecter" });
    assert.equal(await porte.count(), 1, "une seule porte vers la connexion");
    assert.equal(await porte.getAttribute("href"), "/login?next=" + encodeURIComponent("/onboarding?sport=cycling"));
    const [bouton, titre] = await Promise.all([porte.boundingBox(), page.locator("h1").boundingBox()]);
    assert.ok(bouton.height >= 44 && bouton.y < titre.y, "en tête de l'écran");
    assert.equal(new URL(page.url()).search, "?sport=cycling", "le code quitte l'adresse, le reste demeure");
    assert.equal(await page.locator(".entree-sports a").count(), 9, "l'essai sans compte reste possible");
    assert.equal(await debord(page), 0);
    await page.reload({ waitUntil: "load" });
    await page.locator(".entree-sports a").first().waitFor();
    await page.waitForTimeout(600);
    assert.equal(await avis.count(), 0, "dit une seule fois");
    assert.deepEqual(errors, []);
  });
}

test("ENT-02 : lien de confirmation : une personne qui avait déjà essayé TITAN ici sans compte lit aussi le message", async (t) => {
  const { page, context, errors } = await ouvrir();
  t.after(() => context.close());
  await page.goto(BASE + "/onboarding", { waitUntil: "load" });
  await page.locator(".ob-start").waitFor();
  await page.evaluate(() => { window.state.user.onboardedAt = "2026-12-01T08:00:00.000Z"; window.state.user.onboardingComplete = true; return window.saveState(); });
  await page.goto(BASE + "/onboarding?code=synthetic-code", { waitUntil: "load" });
  await page.locator(".ob-link-notice").waitFor();
  assert.equal(await page.locator(".ob-link-notice p").innerText(), CONFIRMEE);
  await page.goto(BASE + "/onboarding", { waitUntil: "load" });
  await page.waitForURL("**/aujourdhui"); // sans lien, rien ne change : l'écran est passé
  assert.deepEqual(errors, []);
});

test("ENT-02 : lien de confirmation, la session s'ouvre : aucun message, le code quitte l'adresse", async (t) => {
  const { page, context, errors } = await ouvrir();
  t.after(() => context.close());
  await ecouter(page); await cleGardee(page);
  const user = { id: "00000000-0000-4000-8000-000000000903", aud: "authenticated", role: "authenticated", email: "fixture@example.test", app_metadata: {}, user_metadata: {}, created_at: "2026-12-01T08:00:00Z" };
  await context.route("**/auth/v1/token?*", async (r) => {
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: ENTETES });
    await new Promise((ok) => setTimeout(ok, 700)); // un réseau lent : l'écran s'affiche avant la réponse
    return r.fulfill({ status: 200, headers: ENTETES, contentType: "application/json", body: JSON.stringify({ access_token: "synthetic.synthetic.synthetic", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "synthetic", user }) });
  });
  await page.goto(BASE + "/onboarding?code=synthetic-code", { waitUntil: "load" });
  assert.equal(await page.evaluate(async () => (await window.titanClient.auth.getSession()).data.session?.user?.id), user.id);
  await page.waitForTimeout(800);
  assert.deepEqual(await page.evaluate(() => window.dits), []);
  assert.equal(new URL(page.url()).searchParams.has("code"), false);
  assert.deepEqual(errors, []);
});

for (const suite of ["", "&code=synthetic-code"]) {
  test(`ENT-02 : un lien de confirmation expiré${suite ? ", même avec un code," : ""} dit qu'il a expiré, jamais que l'adresse est confirmée`, async (t) => {
    const { page, context, errors } = await ouvrir();
    t.after(() => context.close());
    await ecouter(page);
    await page.goto(BASE + "/onboarding?error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired" + suite, { waitUntil: "load" });
    await page.getByText("Ce lien a expiré ou a déjà servi.").waitFor();
    await page.waitForTimeout(600);
    assert.equal((await page.evaluate(() => window.dits)).filter((x) => x.includes("confirmée")).length, 0);
    assert.equal(new URL(page.url()).search, "");
    assert.deepEqual(errors, []);
  });
}

/* ---------- Retour arrière : la page gardée en mémoire par le navigateur redevient utilisable ---------- */
test("ENT-03 : revenu par le bouton Retour, le premier écran rend ses sports au doigt", async (t) => {
  // Playwright coupe ce cache ; un vrai navigateur ne le fait pas. Le Chromium allégé des essais (chrome-headless-shell) ne garde jamais une
  // page pour le retour, quelles que soient ses options : cet essai ouvre donc le Chromium complet.
  const vrai = await chromium.launch({ channel: "chromium", ignoreDefaultArgs: ["--disable-back-forward-cache"], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM_COMPLET || process.env.PW_CHROMIUM } : {}) });
  t.after(() => vrai.close());
  const context = await vrai.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", hasTouch: true, isMobile: true });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  const page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message)); page.setDefaultTimeout(8000);
  await page.goto(BASE + "/onboarding", { waitUntil: "load" });
  await page.locator(".entree-sports a").first().waitFor();
  await page.evaluate(() => { window.memoire = "la même page"; window.addEventListener("pageshow", (e) => { window.persisted = e.persisted; }); });
  for (const sport of ["running", "cycling"]) {
    await page.locator(`.entree-sports a[data-sport="${sport}"]`).click();
    await page.waitForURL(`**/training?sport=${sport}`);
    await page.evaluate(() => history.back());
    await page.waitForURL("**/onboarding", { waitUntil: "commit" });
    await page.waitForFunction(() => window.persisted !== undefined);
    assert.deepEqual(await page.evaluate(() => [window.memoire, window.persisted]), ["la même page", true], "la page vient du cache de retour");
    await page.waitForFunction(() => !document.querySelector(".entree-etat"));
    assert.equal(await page.locator('#onboarding [aria-disabled="true"], #onboarding [tabindex="-1"]:not(h1), #onboarding :disabled').count(), 0);
    assert.equal(await page.locator("#onboarding").getAttribute("aria-busy"), null);
    await page.evaluate(() => { delete window.persisted; });
  }
  await page.locator("[data-chercher]").click();
  await page.getByRole("dialog").waitFor();
  assert.deepEqual(errors, []);
});

for (const [width, height] of [[834, 1194], [1024, 768], [1440, 900]]) test(`ENT-04 : tant que la question sur la mesure d'audience est là, le paysage garde sa place, à ${width} × ${height}`, async (t) => {
  const { page, context } = await ouvrir(width, height);
  t.after(() => context.close());
  await context.addInitScript(() => localStorage.removeItem("titan_ga4_consent_v1")); // ici, la question doit être posée
  for (const chemin of ["/login", "/login?mode=signup"]) {
    await page.goto(BASE + chemin, { waitUntil: "load" });
    await page.locator(".titan-ga4-banner").waitFor();
    const haut = (await page.locator(".auth-image").boundingBox()).height;
    assert.ok(Math.abs(haut - (width >= 1000 ? height : height * 0.34)) <= 1, `${chemin} : ${haut} px de haut`);
  }
});

test("ENT-03 : les sept jours gardent 44 px de large à toutes les tailles de téléphone", async (t) => {
  for (const width of [320, 360, 375, 380, 383, 384, 390]) {
    const { page, context } = await ouvrir(width);
    t.after(() => context.close());
    await page.goto(BASE + "/onboarding?cap=1", { waitUntil: "load" });
    await page.locator("[data-jours] button").first().waitFor();
    const jours = await page.locator("[data-jours] button").evaluateAll((l) => l.map((b) => { const r = b.getBoundingClientRect(); return { large: r.width, haut: r.height, y: r.top }; }));
    assert.equal(jours.length, 7);
    assert.ok(Math.min(...jours.map((j) => Math.min(j.large, j.haut))) >= 44, `à ${width} px : ${Math.min(...jours.map((j) => j.large))}`);
    assert.equal(new Set(jours.map((j) => j.y)).size, width < 384 ? 2 : 1, `à ${width} px`);
    assert.equal(await debord(page), 0);
    await context.close();
  }
});

for (const width of [320, 390]) {
  test(`ENT-06 : « Par quoi commences-tu ? » reste entier au texte à 200 %, à ${width} px`, async (t) => {
    const { page, context } = await ouvrir(width);
    t.after(() => context.close());
    for (const chemin of ["/onboarding", "/onboarding?cap=1"]) {
      await page.goto(BASE + chemin, { waitUntil: "load" });
      await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
      const h1 = page.getByRole("heading", { level: 1 });
      await h1.waitFor();
      const droite = await h1.evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); return Math.max(...[...r.getClientRects()].map((b) => b.right)); });
      assert.ok(droite <= width - 16, `${chemin} : le titre finit à ${droite}`);
      assert.equal(await debord(page), 0, chemin);
    }
  });
}

/* ---------- La préparation : le script est posé après coup, la sauvegarde est simulée ---------- */
async function preparer({ ecran = "cap", mode = "pending", width = 360, clock = false } = {}) {
  const f = await ouvrir(width), { page } = f;
  await page.route("**/js/app/onboarding.js?*", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.goto(BASE + (ecran === "cap" ? "/onboarding?cap=1" : "/onboarding?again=1"), { waitUntil: "load" });
  await page.waitForFunction(() => window.TitanAdventure?.status === "ready" && window.TitanAdventure.snapshot?.owner === window.state.user.id);
  if (clock) await page.clock.install();
  await page.evaluate((mode) => {
    Object.assign(window, { onboardingCalls: [], onboardingEffects: [], onboardingMode: mode });
    Object.assign(window.state.user, { favoriteSports: [], weeklyGoalSessions: 3, onboardingComplete: false });
    delete window.state.user.onboardedAt;
    window.saveState = (options) => {
      const call = { options, snapshot: structuredClone(window.state.user) };
      window.onboardingCalls.push(call);
      if (window.onboardingMode === "throw") throw Error("Synthetic local write failure");
      if (window.onboardingMode === "reject") return Promise.reject(Error("Synthetic cloud failure"));
      return new Promise((resolve) => { call.release = resolve; });
    };
    window.TitanAnalytics.setConsent = (value) => { window.onboardingEffects.push({ name: "consent", value }); return true; };
    const track = window.TitanAnalytics.track;
    window.TitanAnalytics.track = (name, props) => { if (name !== "onboarding_completed") return track(name, props); window.onboardingEffects.push({ name, props }); return Promise.resolve(true); };
  }, mode);
  await page.addScriptTag({ path: ROOT + "/js/app/onboarding.js" });
  await page.locator(`.ob-${ecran === "cap" ? "cap" : "start"}`).waitFor();
  return f;
}
const frapper = (page, selecteurs) => page.evaluate((liste) => liste.forEach((s) => document.querySelector(s).dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))), selecteurs);
const GARDER = '[data-finish][href="/aujourdhui"]', DATER = '[data-finish][href="/objectifs"]';
const jour = (page, n) => page.locator(`[data-jours] [data-choix="${n}"]`);

for (const width of [360, 1280]) {
  test(`onboarding radios : les jours visés n'ont qu'un arrêt de tabulation, les flèches tournent, le choix au clavier est gardé, à ${width} px`, async (t) => {
    const { page, context, errors } = await preparer({ width });
    t.after(() => context.close());
    const groupe = page.getByRole("radiogroup", { name: "Jours actifs par semaine" });
    const ici = (n) => jour(page, n).evaluate((el) => el === document.activeElement);
    assert.equal(await groupe.locator('[tabindex="0"]').count(), 1);
    await page.locator(GARDER).focus();
    await page.keyboard.press("Shift+Tab");
    assert.equal(await ici(3), true);
    for (const [touche, n] of [["ArrowRight", 4], ["ArrowDown", 5], ["ArrowLeft", 4], ["ArrowUp", 3]]) {
      await page.keyboard.press(touche);
      assert.equal(await jour(page, n).getAttribute("aria-checked"), "true");
      assert.equal(await ici(n), true);
      assert.equal(await groupe.locator('[tabindex="0"]').count(), 1);
    }
    await jour(page, 1).click();
    await page.keyboard.press("ArrowUp");
    assert.equal(await jour(page, 7).getAttribute("aria-checked"), "true");
    await page.keyboard.press("ArrowDown");
    assert.equal(await jour(page, 1).getAttribute("aria-checked"), "true");
    await jour(page, 6).focus();
    await page.keyboard.press("Space");
    assert.equal(await jour(page, 6).getAttribute("aria-checked"), "true");
    assert.equal(await ici(6), true);
    await page.keyboard.press("Tab");
    assert.equal(await page.locator(GARDER).evaluate((el) => el === document.activeElement), true);
    await page.locator('[data-cap-sport="cycling"]').click();
    assert.equal(await jour(page, 6).getAttribute("aria-checked"), "true", "changer de sport garde les jours");
    assert.deepEqual(await page.locator('[data-cap-sport][aria-pressed="true"]').evaluateAll((l) => l.map((e) => e.dataset.capSport)), ["cycling"]);
    await page.locator(GARDER).click();
    const u = await page.evaluate(() => window.onboardingCalls[0].snapshot);
    assert.deepEqual([u.weeklyGoalSessions, u.favoriteSports, u.onboardingComplete, Date.parse(u.onboardedAt) > 0], [6, ["cycling"], true, true]);
    assert.equal(await debord(page), 0);
    assert.deepEqual(errors, []);
  });
}

for (const [ecran, porte] of [["start", '.entree-sports a[data-sport="running"]'], ["cap", GARDER]]) {
  test(`onboarding finish (${ecran}) : plusieurs appuis n'enregistrent qu'une fois, sans toucher aux statistiques`, async (t) => {
    const { page, context, errors } = await preparer({ ecran });
    t.after(() => context.close());
    if (ecran === "cap") { await page.locator('[data-cap-sport="running"]').click(); await jour(page, 4).click(); }
    await frapper(page, [porte, porte, porte]);
    const appels = await page.evaluate(() => window.onboardingCalls.map(({ options, snapshot }) => ({ options, u: snapshot })));
    assert.equal(appels.length, 1);
    assert.deepEqual(appels[0].options, { forceCloud: true });
    assert.deepEqual(appels[0].u.favoriteSports, ["running"]);
    assert.equal(appels[0].u.weeklyGoalSessions, ecran === "cap" ? 4 : 3);
    assert.equal(appels[0].u.onboardingComplete, ecran === "cap");
    assert.ok(Date.parse(appels[0].u.onboardedAt) > 0, "l'accueil est marqué fait : ni l'application ni une ancienne page ne le rouvre");
    // R8 (changé exprès) : les portes du premier écran envoient aussi la fin de l'accueil, une seule fois ; l'accord des statistiques ne bouge pas.
    assert.deepEqual(await page.evaluate(() => window.onboardingEffects), [{ name: "onboarding_completed", props: { count: ecran === "cap" ? 0 : 1 } }]);
    assert.deepEqual(errors, []);
  });

  test(`onboarding finish (${ecran}) : pendant l'attente, une phrase le dit et aucune autre porte ne répond`, async (t) => {
    const { page, context, errors } = await preparer({ ecran });
    t.after(() => context.close());
    await page.locator(porte).click();
    assert.equal(await page.locator("#onboarding").getAttribute("aria-busy"), "true");
    const etat = page.getByRole("status").filter({ hasText: "Préparation" });
    assert.equal(await etat.count(), 1);
    assert.equal(await etat.evaluate((el) => !!el.closest('[aria-busy="true"]')), false);
    const r = await etat.boundingBox();
    assert.ok(r.y >= 0 && r.y + r.height <= page.viewportSize().height);
    for (const l of await page.locator(".ob-start a[data-intent], .ob-cap a").all()) assert.deepEqual([await l.getAttribute("aria-disabled"), await l.getAttribute("tabindex")], ["true", "-1"]);
    for (const b of await page.locator("#onboarding button").all()) assert.equal(await b.isDisabled(), true);
    const autres = ecran === "cap" ? [DATER, "[data-later]", '[data-cap-sport="yoga"], [data-cap-sport]'] : ['.entree-sports a[data-sport="cycling"]', '[data-intent="import"]', "[data-chercher]"];
    await frapper(page, autres);
    assert.equal(await page.evaluate(() => window.onboardingCalls.length), 1);
    assert.equal(await page.locator("dialog[open]").count(), 0);
    assert.match(page.url(), /\/onboarding\?/);
    assert.equal(await debord(page), 0);
    const but = ecran === "cap" ? "/aujourdhui" : "/training?sport=running";
    await Promise.all([page.waitForURL(BASE + but), page.evaluate(() => window.onboardingCalls[0].release())]);
    assert.deepEqual(errors, []);
  });

  test(`onboarding finish (${ecran}) : un refus du serveur et le délai de 2,5 s laissent passer`, async (t) => {
    for (const mode of ["reject", "pending"]) {
      const { page, context, errors } = await preparer({ ecran, mode, clock: true });
      t.after(() => context.close());
      const but = ecran === "cap" ? "**/aujourdhui" : "**/training?sport=running";
      // L'horloge s'arrête avant le geste : la limite de 2,5 s se mesure à la milliseconde, même sur une machine lente.
      if (mode === "pending") await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
      await page.locator(porte).click();
      if (mode === "pending") {
        await page.clock.fastForward(2499);
        assert.match(page.url(), /\/onboarding\?/);
        await Promise.all([page.waitForURL(but), page.clock.fastForward(1)]);
      } else await page.waitForURL(but);
      assert.deepEqual(errors, []);
    }
  });
}

test("onboarding finish : une écriture refusée garde les choix, le dit et permet de réessayer", async (t) => {
  const { page, context, errors } = await preparer({ mode: "throw" });
  t.after(() => context.close());
  await page.locator('[data-cap-sport="swimming"]').click();
  await jour(page, 6).click();
  await page.locator(GARDER).click();
  assert.equal(await page.locator(".ob-finish-error[role=alert]").count(), 1);
  assert.equal(await jour(page, 6).isEnabled(), true);
  assert.equal(await page.locator("#onboarding").getAttribute("aria-busy"), null);
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute("href")), "/aujourdhui");
  await page.evaluate(() => { window.onboardingMode = "pending"; });
  await page.locator(GARDER).click();
  assert.equal(await page.locator(".ob-finish-error").count(), 0);
  const u = await page.evaluate(() => window.onboardingCalls[1].snapshot);
  assert.deepEqual([u.favoriteSports, u.weeklyGoalSessions], [["swimming"], 6]);
  await Promise.all([page.waitForURL("**/aujourdhui"), page.evaluate(() => window.onboardingCalls[1].release())]);
  assert.deepEqual(errors, []);
});

test("ENT-03 : la recherche ouvre la saisie du sport trouvé, même mal écrit, et marque l'accueil fait une seule fois", async (t) => {
  const { page, context, errors } = await preparer({ ecran: "start", mode: "pending" });
  t.after(() => context.close());
  await page.getByRole("button", { name: "Chercher parmi tous les sports" }).click();
  const champ = page.locator("[data-recherche]");
  await champ.fill("xyzzyq");
  await page.getByRole("status").filter({ hasText: "Aucun sport trouvé" }).waitFor();
  await champ.fill("padle");
  const trouve = page.locator('dialog a[data-sport="padel"]');
  await trouve.waitFor();
  assert.equal(await champ.evaluate((el) => el === document.activeElement), true, "le champ garde le clavier");
  await trouve.click();
  assert.deepEqual(await page.evaluate(() => window.onboardingCalls.map((c) => c.snapshot.favoriteSports)), [["padel"]]);
  await Promise.all([page.waitForURL("**/training?sport=padel"), page.evaluate(() => window.onboardingCalls[0].release())]);
  assert.deepEqual(errors, []);
});
