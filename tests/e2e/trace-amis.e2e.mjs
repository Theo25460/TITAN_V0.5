// F41 : la case « Montrer le tracé » de la feuille de partage (js/app/share.js). Éteinte à chaque partage, absente sans tracé, sans drapeau, sans la
// migration ou hors ligne. Dessous, une fois allumée, « Cacher le point de départ », cochée à chaque partage. Le vrai SDK, un serveur simulé dans la page ; aucun compte réel, aucun appel dehors.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise((ok) => { const p = createServer(); p.listen(0, () => { const { port: n } = p.address(); p.close(() => ok(n)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  for (let i = 0; i < 100; i++) { try { if ((await fetch(BASE + "/")).ok) break; } catch { /* pas encore */ } await new Promise((ok) => setTimeout(ok, 50)); }
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

const MOI = "00000000-0000-4000-8000-000000000801", SEANCE = "00000000-0000-4000-8000-000000000898";
const LIGNE = { v: 1, w: 1000, h: 500, lines: [[0, 500, 400, 120, 1000, 0], [620, 480, 900, 300]] }, ENTIERE = { v: 1, w: 1000, h: 600, lines: [[0, 600, 400, 120, 1000, 0]] };
const APERCU = { cut: { ...LIGNE, km: 9.6, s: 2870 }, whole: { ...ENTIERE, km: null, s: null }, km: [10.42], min: [52], elsewhere: false }, CACHE = "M0 500L400 120 1000 0M620 480L900 300", TOUT = "M0 600L400 120 1000 0";
async function page({ width = 390, drapeau = true, apercu = APERCU, partage = {}, saisie = {} } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort("internetdisconnected"));
  const p = await context.newPage(), erreurs = [], fichiers = [];
  p.setDefaultTimeout(5000); p.on("pageerror", (e) => erreurs.push(e.message)); p.on("request", (r) => { if (r.url().includes("trace")) fichiers.push(new URL(r.url()).pathname); });
  await p.goto(BASE + "/journal");
  await p.waitForFunction(() => window.TitanShare && window.supabase && window.state?.user && window.TitanAdventure?.status === "ready");
  await p.evaluate(({ MOI, SEANCE, drapeau, apercu, partage, saisie }) => {
    window.state.user.id = MOI; window.appels = [];
    const lu = window.titanFlags.enabled.bind(window.titanFlags); window.titanFlags.enabled = (cle, defaut) => (cle === "screens.traces_amis" ? drapeau : lu(cle, defaut));
    window.serveur = { titan_moment_trace_preview_v1: apercu, titan_moment_share: {}, titan_moment_share_trace_v1: partage };
    const client = window.supabase.createClient("https://fixture.invalid", "fixture-public-key", {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: async (url, init) => {
        const nom = String(url).split("/rpc/")[1];
        if (!nom) return new Response("{}", { status: 404 });
        const params = JSON.parse(init.body || "{}"), r = window.serveur[nom];
        if (/moment/.test(nom)) window.appels.push([nom, params]);
        if (r === undefined || r === "absente") return new Response(JSON.stringify({ code: "PGRST202", message: "Could not find the function" }), { status: 404 });
        if (r?.refus) return new Response(JSON.stringify({ code: "22023", message: r.refus }), { status: 400 });
        return new Response(JSON.stringify(nom.includes("share") ? { id: "00000000-0000-4000-8000-000000000899", user_id: MOI, ...r } : r), { status: 200 });
      } },
    });
    client.auth.getSession = async () => ({ data: { session: { user: { id: MOI }, access_token: "jeton-fictif" } } });
    window.titanClient = client;
    window.ouvrir = (o = {}) => { window.resultat = "attente"; window.TitanShare.open({ kind: "session", title: "Course à pied", detail: "10,42 km en 52 min", sport: "running", logId: SEANCE, ...saisie, ...o }).then((r) => { window.resultat = r; }); };
    window.ouvrir();
  }, { MOI, SEANCE, drapeau, apercu, partage, saisie });
  const feuille = p.getByRole("dialog", { name: "Partager avec mes amis", exact: true });
  await feuille.waitFor();
  return { p, context, erreurs, fichiers, feuille, boite: feuille.getByRole("switch", { name: /Montrer le tracé/ }), depart: feuille.getByRole("switch", { name: /Cacher le point de départ/ }), trait: () => feuille.getByRole("img", { name: "Le tracé que tes amis verront" }).locator("path").last().getAttribute("d"), titre: feuille.locator("[name=title]"), detail: feuille.locator("[name=detail]"),
    partager: () => feuille.getByRole("button", { name: "Partager", exact: true }).click(), appels: () => p.evaluate(() => window.appels), fini: () => p.waitForFunction(() => window.resultat === true) };
}
const calme = (p) => p.waitForFunction(() => window.appels.length > 0);
const cas = (nom, o, f) => test(nom, async () => { const x = await page(o); try { await f(x); assert.deepEqual(x.erreurs, []); } finally { await x.context.close(); } });

for (const width of [390, 1280]) cas(`éteinte d'abord ; allumée, elle montre le dessin exact et les chiffres de la partie visible (${width} px)`, { width }, async (x) => {
  await x.boite.waitFor();
  assert.equal(await x.boite.isChecked(), false);
  assert.equal(await x.feuille.locator("svg.tr-amis").count() + await x.depart.count(), 0);
  await x.boite.check();
  assert.equal(await x.depart.isChecked(), true, "le départ est caché d'avance");
  assert.equal(await x.trait(), CACHE);
  assert.equal(await x.detail.inputValue(), "9,6 km en 48 min");
  assert.match(await x.feuille.innerText(), /Tes amis voient les chiffres de la partie visible\./);
  assert.match(await x.feuille.innerText(), /Seuls tes amis le voient\. Ni note, ni santé, ni lieu\./);
  assert.ok(await x.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "rien ne déborde");
  // Tout se lit sans défiler, le dessin juste au-dessus de ce qui le change, et d'un bord à l'autre au téléphone, comme dans le Fil.
  const vu = await x.feuille.evaluate((d) => { const b = (s) => d.querySelector(s).getBoundingClientRect(), c = d.querySelector(".feuille-corps"), t = b("svg.tr-amis"); return { defile: c.scrollHeight - c.clientHeight, ordre: b("[data-partage-montrer]").bottom <= t.top && t.bottom <= b("[data-partage-cacher]").top, bords: [t.left - d.getBoundingClientRect().left, d.getBoundingClientRect().right - t.right].map(Math.round) }; });
  assert.ok(vu.defile <= 1 && vu.ordre, JSON.stringify(vu));
  if (width === 390) assert.ok(vu.bords.every((n) => n <= 1), JSON.stringify(vu));
  await x.partager(); await x.fini();
  assert.deepEqual((await x.appels()).slice(1), [["titan_moment_share_trace_v1", { p_title: "Course à pied", p_detail: "9,6 km en 48 min", p_sport: "running", p_log_id: SEANCE, p_hide_start: true }]]);
});

cas("« Cacher le point de départ » décochée : le tracé part entier, avec les vrais chiffres, et une phrase le dit", {}, async (x) => {
  await x.boite.check(); await x.depart.focus(); await x.p.keyboard.press("Space");
  assert.ok(await x.depart.evaluate((el) => el === document.activeElement), "le focus reste");
  assert.equal(await x.trait(), TOUT);
  assert.equal(await x.detail.inputValue(), "10,42 km en 52 min");
  assert.match(await x.feuille.innerText(), /Le départ et l’arrivée se voient\./);
  assert.doesNotMatch(await x.feuille.innerText(), /partie visible/);
  await x.depart.check();
  assert.deepEqual([await x.trait(), await x.detail.inputValue()], [CACHE, "9,6 km en 48 min"]);
  await x.depart.uncheck(); await x.partager(); await x.fini();
  assert.deepEqual((await x.appels()).at(-1), ["titan_moment_share_trace_v1", { p_title: "Course à pied", p_detail: "10,42 km en 52 min", p_sport: "running", p_log_id: SEANCE, p_hide_start: false }]);
});

cas("une zone privée reste cachée même départ montré : la phrase et les chiffres le disent", { apercu: { ...APERCU, whole: { ...ENTIERE, km: 9.9, s: 2990 } } }, async (x) => {
  await x.boite.check(); await x.depart.uncheck();
  assert.equal(await x.detail.inputValue(), "9,9 km en 50 min");
  assert.match(await x.feuille.innerText(), /Le départ se voit\. Tes zones privées restent cachées\./);
});

cas("un groupe, un défi ou une carte publique montre les vrais chiffres : une phrase le dit, tant que le départ est caché", { width: 320, apercu: { ...APERCU, elsewhere: true } }, async (x) => {
  const DEVINE = /Ton groupe, tes défis ou ta carte publique montrent les vrais\. Ton départ peut se deviner\./;
  await x.boite.waitFor(); assert.doesNotMatch(await x.feuille.innerText(), DEVINE);
  await x.boite.check(); assert.match(await x.feuille.innerText(), DEVINE);
  assert.match(await x.feuille.innerText(), /Chiffres de la partie visible\./); assert.doesNotMatch(await x.feuille.innerText(), /Tes amis voient les chiffres/, "la même idée n'est pas dite deux fois");
  assert.ok(await x.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "rien ne déborde");
  await x.depart.uncheck(); assert.doesNotMatch(await x.feuille.innerText(), DEVINE);
  assert.equal(await x.p.getByRole("dialog").count(), 1, "pas de fenêtre en plus");
});

cas("laissée éteinte, le partage est celui d'aujourd'hui, au champ près", {}, async (x) => {
  await x.boite.waitFor();
  assert.match(await x.feuille.innerText(), /Ni note, ni santé, ni GPS\./);
  await x.partager(); await x.fini();
  assert.deepEqual((await x.appels()).slice(1), [["titan_moment_share", { p_kind: "session", p_title: "Course à pied", p_detail: "10,42 km en 52 min", p_sport: "running", p_log_id: SEANCE, p_visibility: "friends" }]]);
});

cas("rallumée puis éteinte, les mots reviennent ; ceux que la personne a changés restent", {}, async (x) => {
  await x.boite.check(); await x.titre.fill("Sortie avec Lina"); await x.boite.uncheck();
  assert.equal(await x.detail.inputValue(), "10,42 km en 52 min");
  assert.equal(await x.titre.inputValue(), "Sortie avec Lina");
  assert.equal(await x.feuille.locator("svg.tr-amis").count(), 0);
  await x.boite.check(); await x.detail.fill("10,4 km, 4:58 /km, le 5 km en 25 min"); await x.partager(); await x.fini();
  assert.equal((await x.appels()).at(-1)[1].p_detail, "9,6 km, 4:59 /km, le 5 km en 25 min", "écrite à la main, elle ne part pas non plus ; les autres mots restent");
});

cas("rien n'est retenu : au partage suivant, le tracé est éteint et le départ caché", {}, async (x) => {
  await x.boite.check(); await x.depart.uncheck(); await x.boite.uncheck(); await x.boite.check();
  assert.equal(await x.depart.isChecked(), true, "éteindre le tracé cache de nouveau le départ");
  await x.depart.uncheck(); await x.partager(); await x.fini();
  await x.p.evaluate(() => window.ouvrir()); await x.boite.waitFor();
  assert.equal(await x.boite.isChecked(), false);
  await x.boite.check();
  assert.equal(await x.depart.isChecked(), true);
});

for (const [nom, o] of [["le drapeau est fermé", { drapeau: false }], ["le serveur n'a pas la migration", { apercu: "absente" }], ["la sortie est trop courte", { apercu: null }], ["la forme est inconnue", { apercu: { v: 2 } }], ["les chiffres à écrire manquent", { apercu: LIGNE }],
  ["c'est un record", { saisie: { kind: "record" } }], ["la séance n'est pas encore reçue", { saisie: { logId: null } }]]) cas(`aucune case quand ${nom}, et le partage marche`, o, async (x) => {
  if ("apercu" in o) await calme(x.p);
  await x.partager(); await x.fini();
  const a = await x.appels();
  assert.equal(await x.boite.count(), 0);
  assert.equal(a.at(-1)[0], "titan_moment_share");
  if (o.drapeau === false) assert.deepEqual(x.fichiers, [], "aucun fichier de plus");
  if (o.drapeau === false || o.saisie) assert.equal(a.length, 1, "aucune demande de plus");
});

for (const refus of ["TRACE_UNAVAILABLE", "TRACE_AGE"]) cas(`le tracé n'est plus disponible au moment d'envoyer (${refus}) : rien n'est parti, le partage sans lui reste possible`, { partage: { refus } }, async (x) => {
  await x.boite.check(); await x.partager();
  await x.feuille.getByRole("alert").getByText("Ce tracé ne peut plus être montré. Tu peux partager sans lui.").waitFor();
  assert.equal(await x.boite.count() + await x.depart.count(), 0);
  assert.equal(await x.detail.inputValue(), "10,42 km en 52 min");
  await x.partager(); await x.fini();
  assert.equal((await x.appels()).at(-1)[0], "titan_moment_share");
});

cas("au clavier : la case se coche avec la barre d'espace et garde le focus", {}, async (x) => {
  await x.boite.focus(); await x.p.keyboard.press("Space");
  assert.equal(await x.boite.isChecked(), true);
  assert.ok(await x.boite.evaluate((el) => el === document.activeElement));
});
