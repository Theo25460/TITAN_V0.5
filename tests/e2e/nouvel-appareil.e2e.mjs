// Un nouvel appareil : la session est ouverte, rien du compte n'est encore ici. js/avance.js demande les lectures avant les scripts. Le vrai client
// Supabase est utilisé ; le serveur est simulé, rien ne joint la production. Ici : aucune lecture ne part deux fois, l'écran d'un visiteur ne se
// montre jamais à quelqu'un qui a un compte, une panne ne laisse pas la page vide, et l'Aventure ne télécharge que la carte de son monde.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { buildConnectedData } from "../../tools/visual/fixture-connected.mjs";
const ROOT = new URL("../..", import.meta.url).pathname, HOTE = "oubmftfufwwzwpgvrcag.supabase.co";
let server, browser, BASE;
before(async () => {
  const port = await new Promise((ok) => { const s = createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => ok(p)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let pret = false;
  for (let i = 0; i < 50 && !pret; i++) { try { pret = (await fetch(BASE + "/")).ok; } catch {} if (!pret) await new Promise((r) => setTimeout(r, 100)); }
  assert.ok(pret);
  browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
});
after(async () => { await browser?.close(); server?.kill(); });

async function ouvrir(chemin, etat = { panne: "" }) {
  const d = buildConnectedData(), fin = Math.floor(Date.now() / 1000) + 3600, appels = [], images = [], erreurs = [];
  const tables = { profiles: [d.profile], training_logs: d.history.map((l) => ({ ...l, user_id: d.owner })), sport_goals: d.goals };
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce" });
  await context.addInitScript(({ session, id, drapeaux }) => {
    localStorage.setItem("titan_ga4_consent_v1", "denied");
    localStorage.setItem("titan_first_run_guide_v2", "seen");
    localStorage.setItem("titan_supabase_auth_v1", JSON.stringify(session));
    localStorage.setItem(`titan_flags_v1:${id}`, JSON.stringify({ at: Date.now(), flags: drapeaux }));
    // Chaque image du navigateur est regardée : l'écran est-il prêt alors que la page n'a encore qu'un visiteur ?
    window.visiteurVu = false;
    const voir = () => { if (String(window.state?.user?.id || "").startsWith("guest_") && document.querySelector("#qg[data-pret], #aventure .cr-fond")) window.visiteurVu = true; requestAnimationFrame(voir); };
    requestAnimationFrame(voir);
  }, { id: d.owner, drapeaux: { ...d.flags, "screens.village": false, "screens.atlas": false }, session: { access_token: d.token, refresh_token: "essai", token_type: "bearer", expires_in: 3600, expires_at: fin, user: d.authUser } });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, async (route) => {
    const req = route.request(), url = new URL(req.url());
    if (url.hostname !== HOTE) return route.abort("internetdisconnected");
    const entetes = { "access-control-allow-origin": "*", "access-control-allow-headers": "*, authorization", "access-control-expose-headers": "content-range" };
    if (req.method() === "OPTIONS") return route.fulfill({ status: 200, headers: entetes });
    const nom = url.pathname.replace(/^\/rest\/v1\/(rpc\/)?/, ""), dire = (status, corps, plus = {}) => route.fulfill({ status, headers: { ...entetes, ...plus }, contentType: "application/json", body: JSON.stringify(corps) });
    appels.push(nom);
    if (nom === etat.panne) return dire(500, { message: "panne" });
    if (url.pathname === "/auth/v1/user") return dire(200, d.authUser);
    if (url.pathname.includes("/rpc/")) return nom in d.rpc && !d.rpc[nom]?.__by && !d.rpc[nom]?.__rows ? dire(200, d.rpc[nom]) : dire(404, { code: "PGRST202", message: "absente" });
    const lignes = tables[nom] || [];
    return dire(200, lignes, { "content-range": `0-${Math.max(0, lignes.length - 1)}/${lignes.length}` });
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => erreurs.push(e.message));
  page.on("request", (r) => { const m = /\/image\/relief\/([\w-]+?)(-small)?\.webp/.exec(r.url()); if (m) images.push(m[1]); });
  await page.goto(BASE + chemin, { waitUntil: "load" });
  return { d, page, context, appels, images, erreurs };
}
const fois = (appels, nom) => appels.filter((x) => x === nom).length;

test("l'Accueil d'un nouvel appareil : chaque lecture d'avance sert, une seule fois, et le visiteur ne se montre pas", async () => {
  const { page, context, appels, erreurs, d } = await ouvrir("/aujourdhui");
  try {
    await page.locator("#qg [data-partie=dernieres] a").first().waitFor();
    assert.equal(await page.evaluate(() => window.state.user.id), d.owner);
    assert.equal(await page.evaluate(() => window.visiteurVu), false, "l'écran d'un visiteur est passé");
    assert.deepEqual(await page.evaluate(() => window.titanAvance.restent()), [], "une lecture d'avance n'a servi à personne");
    for (const nom of ["profiles", "training_logs", "titan_atelier", "sports", "titan_catalog_version_v1", "achievements_config", "global_config"]) assert.equal(fois(appels, nom), 1, nom);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("le profil ne répond pas : la page le dit, et « Réessayer » ramène le compte", async () => {
  const etat = { panne: "profiles" }, { page, context, erreurs } = await ouvrir("/aujourdhui", etat);
  try {
    await page.locator("#qg [data-relire]").waitFor();
    assert.equal(await page.locator("#qg").getAttribute("aria-busy"), "false");
    etat.panne = "";
    await page.locator("#qg [data-relire]").click();
    await page.locator("#qg [data-partie=dernieres] a").first().waitFor();
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("l'Aventure d'un nouvel appareil ne télécharge que la carte de son monde", async () => {
  const { page, context, images, appels, erreurs } = await ouvrir("/adventure");
  try {
    await page.locator("#contenu .cr-balise[data-etat=allumee]").first().waitFor();
    assert.equal(await page.evaluate(() => window.visiteurVu), false, "la carte d'un visiteur est passée");
    assert.equal(new Set(images).size, 1, images.join(", "));
    assert.equal(fois(appels, "profiles"), 1);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
