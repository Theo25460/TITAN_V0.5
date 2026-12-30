// L1, après relecture : ce que la cloche et les Réglages font quand une lecture échoue, tarde ou arrive avant le compte.
// Un compte de démonstration répond à la place du serveur ; aucun hôte externe n'est joint.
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
  const port = await new Promise(resolve => { const probe = createServer(); probe.listen(0, () => { const p = probe.address().port; probe.close(() => resolve(p)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(BASE + "/")).ok; } catch {} if (!ready) await new Promise(r => setTimeout(r, 100)); }
  assert.ok(ready);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

const PANNE = { __error: { message: "boom", code: "XX000" } };
const VIDE = { requests_in: [], challenges: [], friends: [] };
/** `rpc` : réponses remplacées. `script` : code ajouté après le faux serveur (`vrai` est son `rpc`, `rep` fabrique une réponse). */
async function ouvrir({ nom = "regulier", width = 390, height = 844, flags = "production", rpc = {}, script = "", avant = null } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce", hasTouch: width < 700 });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  const data = profil(nom, { flags });
  data.rpc = { ...data.rpc, ...rpc };
  if (avant) await context.addInitScript(avant, data.owner);
  const page = await context.newPage();
  const code = `${connectedScript(data)}\n(() => { const c = window.titanClient || window.initTitanSupabaseClient(), vrai = c.rpc.bind(c), rep = (v) => Object.assign(Promise.resolve(v), { setHeader() { return this; } }); void vrai; void rep; ${script} })();`;
  await context.route(url => url.pathname === "/js/config.js", route => completer(route, code));
  const erreurs = []; page.on("pageerror", e => erreurs.push(e.message));
  const aller = async chemin => {
    await page.goto(BASE + chemin, { waitUntil: "load" });
    await page.waitForFunction(o => window.state?.user?.id === o && window.titanShell, data.owner);
  };
  const lue = () => page.waitForFunction(() => document.querySelector("#notifications")?.getAttribute("aria-busy") === "false");
  const cloche = () => page.locator(".coq-cloche").first().getAttribute("aria-label");
  return { page, context, aller, lue, cloche, erreurs, owner: data.owner };
}
const adresse = page => page.evaluate(() => location.pathname + location.search + location.hash);
const texte = async page => (await page.locator("#notifications").innerText()).replace(/\s+/g, " ");
const memoire = (page, cle) => page.evaluate(k => localStorage.getItem(k), cle);

/* ---------- La cloche ---------- */
test("une lecture ratée n'est pas « Rien ne t'attend » : l'écran le dit, propose de réessayer, et la cloche garde ce qu'elle savait", async () => {
  const garder = o => { if (location.pathname === "/journal") localStorage.setItem("titan_avis_v1:" + o, JSON.stringify({ communaute: 1, coach: 2 })); };
  const { page, context, aller, lue, cloche, owner } = await ouvrir({ rpc: { titan_social_overview: VIDE, titan_coach_portal: PANNE }, avant: garder });
  try {
    await aller("/journal");
    assert.equal(await cloche(), "Notifications, 3 en attente");
    await aller("/notifications"); await lue();
    assert.doesNotMatch(await texte(page), /Rien ne t’attend/);
    assert.match(await texte(page), /n’ont pas pu être chargées/);
    await page.locator("[data-relire]").waitFor();
    assert.equal(JSON.parse(await memoire(page, "titan_avis_v1:" + owner)).coach, 2, "un échec n'est pas zéro");
    assert.equal(await cloche(), "Notifications, 2 en attente");
  } finally { await context.close(); }
});

test("une partie seulement est lue : ses lignes restent, et la phrase au-dessus dit que ce n'est pas tout", async () => {
  const { page, context, aller, lue } = await ouvrir({ rpc: { titan_coach_portal: PANNE } });
  try {
    await aller("/notifications"); await lue();
    assert.ok(await page.locator("[data-notification]").count() > 0);
    assert.match(await texte(page), /^Tout n’a pas pu être chargé\./);
    await page.locator("[data-relire]").waitFor();
  } finally { await context.close(); }
});

test("les messages d'un coach restent illisibles : ce n'est pas « rien »", async () => {
  const portail = profil("regulier", { flags: "production" }).rpc.titan_coach_portal;
  const { page, context, aller, lue } = await ouvrir({ rpc: { titan_social_overview: VIDE, titan_coach_portal: { ...portail, cases: { ...portail.cases, assignments: { rows: [] } } }, titan_coach_messages_v1: PANNE } });
  try {
    await aller("/notifications"); await lue();
    assert.match(await texte(page), /n’ont pas pu être chargées/);
  } finally { await context.close(); }
});

test("première lecture ratée, puis le réseau se coupe : « Réessayer » ne répond pas « Rien ne t'attend »", async () => {
  const { page, context, aller, lue } = await ouvrir({ rpc: { titan_social_overview: PANNE, titan_coach_portal: PANNE } });
  try {
    await aller("/notifications"); await lue();
    await context.setOffline(true);
    await page.locator("[data-relire]").click();
    await page.getByText("Tes notifications reviennent avec le réseau.").waitFor();
    assert.doesNotMatch(await texte(page), /Rien ne t’attend/);
  } finally { await context.close(); }
});

test("une lecture muette n'arrête pas l'écran : ce qui est arrivé se lit et se traite tout de suite, puis la phrase vient", async () => {
  const { page, context, aller } = await ouvrir({ script: `c.rpc = (nom, a) => nom === "titan_coach_portal" ? Object.assign(new Promise(() => {}), { setHeader() { return this; } }) : vrai(nom, a);` });
  try {
    await page.clock.install();
    await aller("/notifications");
    await page.locator('[data-geste="ami"]').first().waitFor({ timeout: 3000 });
    await page.clock.runFor(16000);
    await page.locator("[data-relire]").waitFor();
    assert.ok(await page.locator('[data-geste="ami"]').count() > 0);
  } finally { await context.close(); }
});

test("ouvrir une nouvelle puis revenir : les autres sont encore là ; à la visite suivante, elles sont lues", async () => {
  const { page, context, aller, lue, owner } = await ouvrir({ flags: "tous", rpc: { titan_social_overview: VIDE }, script: `
    c.rpc = (nom, a) => { if (nom !== "titan_social_digest_v1") return vrai(nom, a);
      const recent = a.p_since && Date.now() - Date.parse(a.p_since) < 60000;
      return rep({ data: recent ? {} : { cheersReceived: 3, friendMoments: { count: 1, latest: [{ author: "Lina", title: "Bloc" }] } }, error: null }); };` });
  try {
    await aller("/notifications"); await lue();
    const lignes = await page.locator('[data-notification="cheers"], [data-notification="moments"]').count();
    assert.ok(lignes >= 2, await texte(page));
    await page.locator('[data-notification="cheers"] a').click();
    await page.waitForURL(/\/social/);
    await page.goBack();
    await page.waitForURL(/\/notifications/); await lue();
    assert.equal(await page.locator('[data-notification="cheers"], [data-notification="moments"]').count(), lignes);
    assert.ok(Date.parse(await memoire(page, "titan_social_seen_v1:" + owner)) > Date.now() - 60000);
    // Une autre visite : la mémoire de l'onglet n'existe plus, la date de la dernière lecture sert.
    await page.evaluate(() => sessionStorage.clear());
    await aller("/notifications"); await lue();
    assert.equal(await page.locator('[data-notification="cheers"]').count(), 0);
  } finally { await context.close(); }
});

test("un défi retiré entre-temps disparaît de la liste au lieu de demander de réessayer", async () => {
  const { page, context, aller, lue } = await ouvrir({ rpc: {
    titan_social_overview: { ...VIDE, challenges: [{ id: "c1", title: "Duel", metric: "distance_km", target: 30, status: "active", my_status: "invited", ends_at: new Date(Date.now() + 4 * 86400000).toISOString() }] },
    titan_challenge_respond: { __error: { message: "CHALLENGE_NOT_FOUND", code: "P0001" } } } });
  try {
    await aller("/notifications"); await lue();
    await page.locator('[data-geste="defi"]').click();
    await page.getByText("Cette demande n’existe plus.").waitFor();
    assert.equal(await page.locator('[data-geste="defi"]').count(), 0);
  } finally { await context.close(); }
});

/* ---------- Les Réglages ---------- */
test("« Recevoir le lien » demande le même lien que la page de connexion : il s'ouvre dans n'importe quel navigateur", async () => {
  // Le vrai client Supabase écrit la demande ; seule sa sortie vers le réseau est remplacée.
  const { page, context, aller } = await ouvrir({ script: `
    const sortie = window.fetch; window.envoyes = []; window.reponse = [200, {}];
    window.fetch = async (u, init) => { if (!String(u?.url || u).includes("/auth/v1/recover")) return sortie(u, init);
      window.envoyes.push({ url: String(u?.url || u), corps: JSON.parse(init.body) });
      return new Response(JSON.stringify(window.reponse[1]), { status: window.reponse[0], headers: { "content-type": "application/json" } }); };` });
  const demander = async () => {
    await page.locator('[data-reglage="motdepasse"]').click();
    await page.getByRole("button", { name: "Recevoir le lien" }).click();
    await page.locator("dialog[open]").waitFor({ state: "detached", timeout: 5000 });
  };
  try {
    await aller("/reglages");
    await demander();
    await page.locator("[role=status]", { hasText: "Lien envoyé. Regarde tes e-mails." }).waitFor();
    const [un] = await page.evaluate(() => window.envoyes);
    assert.equal(new URL(un.url).searchParams.get("redirect_to"), "https://titan-app.fr/update-password");
    assert.equal(un.corps.code_challenge ?? null, null, "aucun code gardé sur cet appareil : le lien se suffit");
    // Redemandé trop vite : le premier lien est bien parti, ce n'est pas un échec.
    await page.evaluate(() => { window.reponse = [429, { code: "over_email_send_rate_limit", message: "For security purposes, you can only request this after 42 seconds." }]; });
    await demander();
    assert.equal(await page.evaluate(() => window.envoyes.length), 2);
    // Une vraie panne se dit, et la feuille reste.
    await page.evaluate(() => { window.reponse = [500, { code: "unexpected_failure", message: "boom" }]; });
    await page.locator('[data-reglage="motdepasse"]').click();
    await page.getByRole("button", { name: "Recevoir le lien" }).click();
    await page.getByText("Le lien n’est pas parti. Réessaie dans un moment.").first().waitFor();
    assert.equal(await page.locator("dialog[open]").count(), 1);
  } finally { await context.close(); }
});

test("l'adresse d'un réglage ouvre sa feuille même quand le compte arrive après la page", async () => {
  const tard = `const s = c.auth.getSession.bind(c.auth); let n = 0; c.auth.getSession = async () => { if (!n++) await new Promise(r => setTimeout(r, 700)); return s(); };`;
  for (const [chemin, titre] of [["/profile#sources", "Montres et applis"], ["/reglages#cadence", "Jours visés par semaine"]]) {
    const { page, context, aller } = await ouvrir({ script: tard });
    try {
      await aller(chemin);
      await page.waitForURL(/\/reglages/);
      await page.waitForFunction(() => window.state?.user?.id && !String(window.state.user.id).startsWith("guest_"));
      await page.waitForTimeout(1500);
      assert.deepEqual(await page.locator("dialog[open] h2").allInnerTexts(), [titre], chemin);
      // Fermée par la personne, elle ne revient pas.
      await page.keyboard.press("Escape");
      await page.evaluate(() => window.dispatchEvent(new CustomEvent("titan:account-changed")));
      await page.waitForTimeout(400);
      assert.equal(await page.locator("dialog[open]").count(), 0);
    } finally { await context.close(); }
  }
});

test("« Espace coach » demandé par l'adresse reste ouvert même quand le compte arrive après la page", async () => {
  const tard = `const s = c.auth.getSession.bind(c.auth); let n = 0; c.auth.getSession = async () => { if (!n++) await new Promise(r => setTimeout(r, 700)); return s(); };`;
  const { page, context, aller } = await ouvrir({ nom: "coach", script: tard, width: 1280, height: 900 });
  try {
    await aller("/coaching?vue=coach");
    await page.waitForTimeout(1500);
    assert.equal(await page.locator("main h1").innerText(), "Espace coach");
    assert.equal(await adresse(page), "/coaching?vue=coach");
  } finally { await context.close(); }
});

test("« en attente », puis « Voir » : la feuille des séances pas encore envoyées s'ouvre", async () => {
  // Un carnet vide : celui du compte régulier contient une course du jour, et « Déjà dans ton journal ? » dépendrait alors de l'heure.
  const { page, context, aller } = await ouvrir({ nom: "nouveau", rpc: { titan_submit_training_session: PANNE } });
  try {
    await aller("/training?sport=running");
    await page.locator('[data-k="distance"]').fill("5"); await page.locator('[data-k="durM"]').fill("30");
    await page.locator('[data-act="save"]').click();
    await page.waitForFunction(() => window.TitanQueue?.list?.().length === 1);
    await aller("/stats");
    await page.locator('[data-bandeau] a[href="/reglages#envois"]').click();
    await page.waitForURL(/\/reglages/);
    await page.getByRole("dialog", { name: "Envois en attente" }).waitFor({ timeout: 5000 });
  } finally { await context.close(); }
});

test("une copie hors ligne incomplète n'est pas un changement perdu : aucun bandeau ne le prétend", async () => {
  const { page, context, aller } = await ouvrir();
  try {
    await aller("/stats");
    await page.evaluate(() => window.titanSetSyncStatus("error", "Installation hors ligne incomplète : reconnecte-toi pour la terminer."));
    await page.evaluate(() => window.titanSetSyncStatus("error", "Cache hors ligne indisponible"));
    await page.waitForTimeout(300);
    assert.equal(await page.locator("[data-bandeau]").count(), 0);
    await page.evaluate(() => window.titanSetSyncStatus("error", "Sauvegarde indisponible"));
    assert.match(await page.locator("[data-bandeau]").innerText(), /pas encore enregistrés/);
  } finally { await context.close(); }
});

test("la touche N n'emporte pas une séance en cours", async () => {
  for (const chemin of ["/seance-live", "/sortie"]) {
    const { page, context, aller } = await ouvrir({ width: 1280, height: 900 });
    try {
      if (chemin === "/sortie") await aller(chemin);
      else {
        await aller("/training?sport=running");
        await page.getByRole("tab", { name: "En direct" }).click();
        await page.getByRole("button", { name: "Démarrer" }).click();
        await page.locator("[data-ecran-direct]").waitFor();
      }
      await page.keyboard.press("n");
      await page.waitForTimeout(700);
      assert.equal(await page.evaluate(() => location.pathname), chemin);
    } finally { await context.close(); }
  }
});

test("à 320 px, aucune valeur des Réglages n'est coupée et chaque bouton de leurs feuilles fait au moins 44 px", async () => {
  const { page, context, aller } = await ouvrir({ width: 320, height: 640 });
  try {
    await aller("/reglages");
    for (const width of [360, 320]) {
      await page.setViewportSize({ width, height: 640 });
      const coupes = await page.locator(".rg-groupes .lig").evaluateAll(l => l.flatMap(r => [...r.querySelectorAll(".d > *"), r].filter(e => e.scrollWidth > e.clientWidth).map(e => e.textContent.trim())));
      assert.deepEqual(coupes, [], `${width} px : aucune valeur coupée`);
      // Un mot coupé en deux occupe deux lignes : la hauteur du mot le plus long, seul, donne la mesure.
      const brises = await page.locator(".rg-groupes .t-ligne, .rg-groupes .d > *").evaluateAll(l => l.flatMap(e => { const n = e.firstChild, out = []; if (n?.nodeType !== 3) return out;
        for (const m of n.data.matchAll(/\S+/g)) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); if (new Set([...r.getClientRects()].map(x => Math.round(x.top))).size > 1) out.push(m[0]); } return out; }));
      assert.deepEqual(brises, [], `${width} px : aucun mot coupé en deux`);
    }
    for (const id of ["cadence", "supprimer"]) {
      await page.locator(`[data-reglage="${id}"]`).click();
      await page.locator("dialog[open]").waitFor();
      const petits = await page.locator("dialog[open] button").evaluateAll(l => l.filter(b => b.getClientRects().length).map(b => [b.textContent.trim() || b.getAttribute("aria-label"), b.getBoundingClientRect()]).filter(([, r]) => r.width < 43.9 || r.height < 43.9).map(([n, r]) => `${n} ${Math.round(r.width)}×${Math.round(r.height)}`));
      assert.deepEqual(petits, [], id);
      assert.equal(await page.evaluate(() => { const d = document.querySelector("dialog[open]"); return d.scrollWidth <= d.clientWidth; }), true);
      await page.keyboard.press("Escape");
      await page.locator("dialog[open]").waitFor({ state: "detached" });
    }
  } finally { await context.close(); }
});

test("PRF-04 : à 1440 × 900, les Réglages tiennent entiers à l'écran : trois groupes nommés, côte à côte, sans rubrique à ouvrir", async () => {
  const { page, context, aller } = await ouvrir({ width: 1440, height: 900 });
  try {
    await aller("/reglages");
    await page.locator(".rg-groupes .lig").first().waitFor();
    const m = await page.evaluate(() => { const boite = (e) => e.getBoundingClientRect(), vus = (l) => [...document.querySelectorAll(l)].filter((e) => e.getClientRects().length);
      const groupes = [...document.querySelectorAll(".rg-groupes > *")].map((g) => ({ nom: g.querySelector("h2")?.textContent.trim() || "", lignes: [...g.querySelectorAll(".lig")].filter((e) => e.getClientRects().length).length, toutes: g.querySelectorAll(".lig").length, x: Math.round(boite(g).left), y: Math.round(boite(g).top) }));
      return { groupes, hauteur: document.documentElement.scrollHeight, bas: Math.max(...vus("main .lig, main button").map((e) => boite(e).bottom)) }; });
    // Changé exprès (29/12/2026) : « Application » n'avait qu'une ligne, rangée avec le compte.
    assert.ok(m.groupes.length === 3 && m.groupes.every((g) => g.nom && g.lignes > 0 && g.lignes === g.toutes), JSON.stringify(m.groupes));
    assert.equal(new Set(m.groupes.map((g) => g.nom)).size, m.groupes.length);
    assert.ok(new Set(m.groupes.map((g) => g.x)).size >= 2, "les groupes se partagent la largeur");
    assert.ok(m.hauteur <= 900 && m.bas <= 900, JSON.stringify({ hauteur: m.hauteur, bas: m.bas }));
  } finally { await context.close(); }
});
