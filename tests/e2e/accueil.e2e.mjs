// L4 — L'Accueil (ACC-01 à ACC-16, ACC-21) : le premier bouton lance ou note une séance, la page tient ses plafonds, les états prévus,
// une seule source pour la balise, une seule lecture pour l'ami et la cloche. Un compte de démonstration répond à la place du serveur ;
// aucun hôte externe n'est joint.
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

const JOUR = 86400000, JOURS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const quand = l => Date.parse(l.performed_at || l.created_at || l.date);
const minuit = () => new Date().setHours(0, 0, 0, 0);
/** `preparer(data)` règle le compte avant l'ouverture ; `prevue` : la séance type du jour, `null` pour une semaine vide. */
async function ouvrir({ nom = "regulier", width = 390, height = 844, drapeaux = {}, prevue = { sport: "badminton", minutes: 45, note: "Match" }, faite = false, preparer = () => {}, script: plus = "", chemin = "/aujourdhui" } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce", hasTouch: width < 700, isMobile: width < 700 });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  await context.addInitScript(() => { try { localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch {} });
  const data = profil(nom, { flags: "production" });
  if (!faite) data.history = data.history.filter(l => quand(l) < minuit());
  data.profile.game_state.user.schedule = prevue ? { [JOURS[(new Date().getDay() + 6) % 7]]: prevue } : {};
  Object.assign(data.flags, drapeaux);
  preparer(data);
  const script = connectedScript(data) + `;(() => { const c = window.titanClient, rpc = c.rpc.bind(c); window.__appels = []; c.rpc = (nom, args) => { window.__appels.push([nom, args]); return rpc(nom, args); }; ${plus} })();`;
  await context.route(url => url.pathname === "/js/config.js", route => completer(route, script));
  const page = await context.newPage(), erreurs = [];
  page.on("pageerror", e => erreurs.push(e.message));
  const pret = () => page.waitForFunction(() => document.querySelector("#qg[data-pret]")?.getAttribute("aria-busy") === "false");
  const aller = async ou => { await page.goto(BASE + ou, { waitUntil: "load" }); if (ou.startsWith("/aujourdhui")) { await pret(); await page.waitForTimeout(150); } };
  await aller(chemin);
  return { page, context, erreurs, aller, pret };
}
const plat = t => t.replace(/\s+/g, " ").trim();
/** Des partages frais, sans bravo, dans l'ordre du serveur : le premier est le plus récent, une minute entre chacun. Datés un par un par
 *  Date.now(), une milliseconde de plus suffisait à mettre le dernier devant : l'Accueil le proposait, et le fil, qui en montre trois, ne l'avait pas. */
const recents = (moments, age, maintenant = Date.now()) => moments.forEach((m, i) => { m.cheered = false; m.created_at = new Date(maintenant - age - i * 60000).toISOString(); });
const texte = async (page, sel = "#qg") => plat(await page.locator(sel).innerText());
const partie = (page, nom) => page.locator(`[data-partie="${nom}"]`);

test("ACC-01 : « Démarrer » est visible sans défiler et lance la séance prévue en un toucher, avec sa durée pour objectif", async () => {
  const { page, context, erreurs } = await ouvrir();
  try {
    const bouton = page.getByRole("link", { name: "Démarrer" }), boite = await bouton.boundingBox();
    assert.equal(await texte(page, '[data-partie="aujourdhui"] h2'), "Match, 45 min");
    assert.ok(boite.y + boite.height <= 844 - 64, "au-dessus de la barre, sans défiler");
    assert.equal(await page.locator("#qg .bt.s").count(), 1, "un seul bouton citron");
    await bouton.tap();
    await page.locator("[data-ecran-direct]").waitFor();
    const etat = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.startsWith("titan_live_v1:")))).state);
    assert.equal(etat.sport, "badminton");
    assert.equal(JSON.stringify(etat).includes('"kind":"time"'), true, "la durée prévue est l'objectif");
    // Recharger ne démarre pas une deuxième séance : la demande a servi une fois.
    await page.reload();
    await page.locator("[data-ecran-direct]").waitFor();
    assert.equal(await page.evaluate(() => sessionStorage.getItem("titan_direct_depart")), null);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.startsWith("titan_live_v1:")))).state.seed), etat.seed);
    // De retour sur l'Accueil, cette séance passe avant tout le reste.
    await page.goto(BASE + "/aujourdhui");
    await page.getByRole("link", { name: "Reprendre" }).waitFor();
    assert.match(await texte(page, '[data-partie="aujourdhui"]'), /^Séance en cours Badminton Reprendre$/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Un ancien lien vers le direct ne démarre rien seul ; une demande oubliée ou d'un autre compte non plus", async () => {
  const { page, context, erreurs, aller } = await ouvrir();
  try {
    for (const depart of [null, { at: -60000 }, { compte: "autre" }, { sport: "running" }]) {
      await page.evaluate(d => { sessionStorage.removeItem("titan_direct_depart"); if (d) sessionStorage.setItem("titan_direct_depart", JSON.stringify({ compte: d.compte || window.state.user.id, sport: d.sport || "badminton", at: Date.now() + (d.at || 0) })); }, depart);
      await page.goto(BASE + "/seance-live?sport=badminton");
      await page.locator('[data-direct="demarrer"]').waitFor();
      await page.waitForTimeout(200);
      assert.equal(await page.locator("[data-ecran-direct]").count(), 0, JSON.stringify(depart));
      await aller("/aujourdhui");
      const ecarter = page.getByRole("button", { name: "Effacer" });
      if (await ecarter.count()) { await ecarter.click(); await page.getByRole("dialog").getByRole("button", { name: "Effacer" }).click(); await page.locator("dialog[open]").waitFor({ state: "detached" }).catch(() => {}); }
    }
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("ACC-01 : le direct fermé, « Démarrer » ouvre la saisie du sport au lieu d'une page vide", async () => {
  const { page, context, erreurs } = await ouvrir({ drapeaux: { "screens.live": false } });
  try {
    await page.getByRole("link", { name: "Démarrer" }).tap();
    await page.locator("[data-form-title]").waitFor();
    assert.equal(await page.locator("[data-ecran-direct]").count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("ACC-01 : « Déjà fait » ouvre la saisie avec la durée prévue, prête à enregistrer", async () => {
  const { page, context, erreurs } = await ouvrir();
  try {
    await page.getByRole("link", { name: "Déjà fait" }).tap();
    await page.locator('[data-k="durM"]').waitFor();
    assert.equal(await page.locator('[data-k="durM"]').inputValue(), "45");
    assert.match(page.url(), /\/training\?sport=badminton$/);
    assert.equal(await page.evaluate(() => sessionStorage.getItem("titan_duplicate_session")), null);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("ACC-01 : rien de prévu, « Refaire » reprend la séance habituelle avec ses mesures", async () => {
  const { page, context, erreurs } = await ouvrir({ prevue: null });
  try {
    const bloc = partie(page, "aujourdhui");
    assert.match(plat(await bloc.innerText()), /Comme .+ : .+ Refaire Juste 10 min$/);
    const source = await bloc.locator("[data-refaire]").getAttribute("data-refaire");
    assert.ok(await page.evaluate((id) => window.state.history.find((l) => [l.id, l.client_event_id].includes(id))?.details?.bio?.rpe, source), "la séance reprise avait un ressenti");
    await bloc.getByRole("link", { name: "Refaire" }).tap();
    await page.locator("[data-form-title]").waitFor();
    assert.equal(await page.locator("[data-rpe]").getAttribute("data-vide"), "", "l'effort d'alors n'est pas repris");
    const rempli = await page.evaluate(() => { const b = JSON.parse(localStorage.getItem(`titan_seance_draft_v3:${window.state.user.id}`) || "null"); return b && Boolean(b.durM || b.durH || b.dist || b.exercises?.length); });
    assert.equal(rempli, true, "les mesures de la dernière fois sont là");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("ACC-01 : rien de prévu et peu de temps, « 10 min » démarre le même sport avec dix minutes pour but", async () => {
  const { page, context, erreurs } = await ouvrir({ prevue: null });
  try {
    const bloc = partie(page, "aujourdhui"), sport = await bloc.locator("[data-demarrer]").getAttribute("data-demarrer");
    await bloc.getByRole("link", { name: /^Juste 10 minutes, / }).tap();
    await page.locator("[data-ecran-direct]").waitFor();
    const direct = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /live|direct/i.test(k))));
    assert.ok(direct.includes(sport), `la séance en cours est celle de ${sport}`);
    assert.doesNotMatch(direct, /rpe\W{1,6}\d/, "aucun effort d'une autre séance n'y entre");
    assert.match(plat(await page.locator("[data-ecran-direct]").innerText()), /10 min/, "le but de dix minutes se lit");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("ACC-01 : la séance du jour est faite, le bloc disparaît sans laisser de vide", async () => {
  const { page, context } = await ouvrir({ faite: true, preparer: d => { const l = d.history[0]; d.history = [{ ...l, id: "auj", client_event_id: "auj", performed_at: new Date().toISOString(), created_at: new Date().toISOString(), date: new Date().toISOString() }, ...d.history.filter(x => quand(x) < minuit())]; } });
  try {
    assert.equal(await partie(page, "aujourdhui").isVisible(), false);
    assert.equal(await page.locator("#qg .bt.s").count(), 0);
  } finally { await context.close(); }
});

test("ACC-02, ACC-03, ACC-04, ACC-12, ACC-15 : l'ordre, les plafonds et une seule fois chaque chose, à 390 × 844", async () => {
  const { page, context, erreurs } = await ouvrir({ preparer: d => { for (const v of Object.values(d.rpc)) if (Array.isArray(v?.moments)) recents(v.moments, JOUR / 2); } });
  try {
    await page.locator("[data-bravo]").waitFor();
    const m = await page.evaluate(() => {
      const main = document.querySelector("main"), vus = [...main.querySelectorAll("a[href], button, input")].filter(e => e.checkVisibility() && !e.closest("[data-bandeau]"));
      const haut = sel => main.querySelector(sel)?.getBoundingClientRect().top + scrollY;
      main.querySelectorAll('.hors-ecran').forEach(e => { e.style.display = 'none'; }); // les mots dits seulement au lecteur d'écran ne se voient pas
      return { mots: (main.innerText.match(/[\p{L}\p{N}]+/gu) || []).length, // la règle de l'audit, celle de plafonds.e2e.mjs
        ecrans: document.documentElement.scrollHeight / innerHeight, commandes: vus.length, chiffre: haut(".ac-jours"), ordre: ["tete", "jours", "aujourdhui", "pub", "objectif", "aventure", "dernieres", "ami"].map(n => haut(`[data-partie="${n}"]`)), crete: main.querySelectorAll(".gr-crete").length, jours: main.querySelectorAll(".jours").length, objectifs: main.querySelectorAll("[data-objectif]").length, volets: main.querySelectorAll("details").length, seances: main.querySelectorAll("[data-open]").length, large: document.documentElement.scrollWidth };
    });
    assert.ok(m.mots <= 120, `${m.mots} mots`);
    assert.ok(m.ecrans <= 1.5, `${m.ecrans} écrans`);
    assert.ok(m.commandes <= 22, `${m.commandes} commandes`);
    assert.ok(m.chiffre < 150, `premier chiffre à ${m.chiffre} px`);
    assert.deepEqual(m.ordre, [...m.ordre].sort((a, b) => a - b));
    assert.deepEqual([m.crete, m.jours, m.objectifs, m.volets, m.seances, m.large], [0, 1, 1, 0, 2, 390]);
    assert.doesNotMatch(await page.locator("main").innerText(), /Pourquoi|XP|Niveau|Record|\b0 (jour|séance|min)/);
    await page.locator(".ac-temps").tap(); // au téléphone, le temps de la semaine mène aux Statistiques, où vit la crête (F39)
    await page.waitForURL(/\/stats$/);
    await page.goBack();
    await page.locator(".jours a").first().tap();
    await page.waitForURL(/\/prevoir$/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("ACC-08 : sur un ordinateur, la semaine en travers, la séance racontée et la petite colonne tiennent dans 1440 × 900, puis un vrai tableau", async () => {
  const { page, context, erreurs } = await ouvrir({ width: 1440, height: 900, preparer: d => { for (const v of Object.values(d.rpc)) if (Array.isArray(v?.moments)) recents(v.moments, JOUR / 2); } });
  try {
    await page.locator("[data-bravo]").waitFor();
    // Le dessin choisi pour F39 déroule la page comme un fil : le tableau et les amis commencent sur l'écran et finissent dessous.
    assert.ok(await page.evaluate(() => [...document.querySelectorAll("#qg [data-partie]")].filter(e => !["dernieres", "ami"].includes(e.dataset.partie)).every(e => e.getBoundingClientRect().bottom <= innerHeight)), "la semaine, la séance, les chiffres, le jour, l'objectif et l'aventure au-dessus de 900 px");
    assert.ok(await page.evaluate(() => ["dernieres", "ami"].every(n => document.querySelector(`[data-partie="${n}"] h2`).getBoundingClientRect().bottom <= innerHeight) && document.documentElement.scrollHeight <= innerHeight * 1.35), "le tableau commence sur l'écran, la page reste courte");
    const x = n => partie(page, n).boundingBox().then(b => b.x);
    const gauche = await x("pub");
    assert.equal(await x("dernieres"), gauche);
    assert.ok((await partie(page, "jours").boundingBox()).width > 1050, "la semaine traverse la page");
    for (const n of ["tete", "crete", "objectif", "aventure", "ami"]) assert.ok(await x(n) > gauche + 600, `${n} à droite`);
    assert.equal(await page.getByRole("table").getByRole("row").count(), 4); // trois séances et l'en-tête : la dernière est racontée au-dessus (F39)
    assert.equal(await page.locator(".gr-crete path").count() > 12, true);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => !document.querySelector("#qg table") && document.querySelector('[data-partie="ami"]').previousElementSibling?.dataset.partie === "dernieres");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("ACC-07 : l'Accueil et l'Aventure citent la même mission et la même balise", async () => {
  const { page, context, aller } = await ouvrir();
  try {
    // Ce que chaque écran écrit : le nom de la mission, sa phrase et la balise. Rien n'est lu dans les données.
    const rangee = page.locator("[data-aventure]"), ici = { titre: plat(await rangee.locator(".t-ligne").innerText()), phrase: plat(await rangee.locator(".t-secondaire").innerText()), balise: await rangee.getAttribute("data-balise") };
    assert.ok(ici.phrase && ici.balise, JSON.stringify(ici));
    // Changé exprès (29/12/2026) : la rangée se nomme « Aventure », comme l'onglet. Le nom de l'étape ne disait rien à qui ne la connaît pas ;
    // il se lit sur la carte. La phrase et la balise restent exactement les mêmes des deux côtés.
    assert.equal(ici.titre, "Aventure");
    await aller("/adventure");
    await page.waitForFunction(() => window.TitanAdventure?.status === "ready");
    const mission = page.locator("[data-mission]"), balise = page.locator('.cr-balise[data-etat="ici"]');
    await balise.first().waitFor();
    assert.ok(plat(await mission.locator("h2").innerText()), "la carte nomme l'étape");
    assert.deepEqual({ titre: ici.titre, phrase: plat(await mission.locator("p").first().innerText()), balise: await balise.getAttribute("data-balise") }, ici);
  } finally { await context.close(); }
});

test("Première visite : une phrase, un bouton, aucun chiffre ; rien ne se dit avant que les séances soient arrivées", async () => {
  const { page, context, erreurs } = await ouvrir({ nom: "nouveau", prevue: null });
  try {
    assert.match(await texte(page), /^Commence par ta séance d’aujourd’hui Une sortie d’hier compte aussi\. Nouvelle séance/);
    assert.equal(await page.locator("#qg .bt.s").count(), 1);
    assert.equal(await page.locator("[data-cadence], .jours, a.ac-crete").count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight));
    await page.evaluate(() => { window.titanCloudHistoryLoadedAt = null; window.dispatchEvent(new Event("titan:account-changing")); window.titanAccountTransition = { ...window.titanAccountTransition, epoch: (window.titanAccountTransition?.epoch || 0) + 1, active: false }; window.dispatchEvent(new Event("titan:account-changed")); });
    await page.waitForTimeout(200);
    assert.match(await texte(page), /^(Chargement ?)*$/, "un squelette, pas « première séance »");
    assert.equal(await page.locator("#qg").getAttribute("aria-busy"), "true");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("ACC-09 : une séance, « Ta première semaine », un écran, aucun chiffre répété, la suite proposée", async () => {
  const { page, context, erreurs } = await ouvrir({ prevue: null, faite: true, preparer: d => { const l = d.history.find(x => x.sport === "running"), at = new Date().toISOString(); d.history = [{ ...l, id: "u", client_event_id: "u", performed_at: at, created_at: at, date: at }]; } });
  try {
    assert.match(await texte(page), /Ta première semaine/);
    assert.equal(await page.locator("[data-suite]").getAttribute("href"), "/prevoir");
    // La séance racontée prend l'écran (F39) : elle et la suite proposée se voient sans défiler, l'objectif suit juste dessous.
    assert.ok(await page.evaluate(() => document.querySelector("[data-suite]").getBoundingClientRect().bottom <= document.querySelector(".asc-bar, .asc-tabbar, nav.bas, .asc-tab").getBoundingClientRect().top), "la séance et la suite, sans défiler");
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight * 1.2), "à peine plus d'un écran");
    const nombres = (await texte(page)).match(/\d+(?:,\d+)? ?(?:km|h|min)/g) || [];
    assert.equal(new Set(nombres).size, nombres.length, nombres.join(" / "));
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Retour après une absence : une séance courte, sans dire combien de temps a passé ; l'objectif de la semaine sans zéro", async () => {
  const { page, context } = await ouvrir({ prevue: null, preparer: d => { d.history = d.history.filter(l => quand(l) < Date.now() - 16 * JOUR); } });
  try {
    assert.match(await texte(page, '[data-partie="aujourdhui"]'), /^Content de te revoir\. On reprend doucement \? .+, 20 min Démarrer Déjà fait$/);
    assert.match(await texte(page, '[data-partie="tete"]'), /^Objectif : \d jours?/);
    assert.doesNotMatch(await texte(page), /absence|depuis \d+|il y a/i);
  } finally { await context.close(); }
});

test("ACC-11 : toucher le chiffre règle les jours visés ; une semaine en pause se dit, et le retour ferme la feuille", async () => {
  const { page, context, erreurs } = await ouvrir();
  try {
    const chiffre = page.locator("[data-cadence]");
    await chiffre.tap();
    const feuille = page.getByRole("dialog", { name: "Ta semaine" });
    await feuille.waitFor();
    await feuille.getByText(/Un jour compte dès 10\s?minutes de pratique/).waitFor();
    await feuille.getByRole("radio", { name: "6", exact: true }).tap();
    await feuille.getByRole("radio", { name: "6", exact: true, checked: true }).waitFor();
    await page.goBack();
    await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille") && !history.state?.titanCouche);
    assert.match(page.url(), /\/aujourdhui$/);
    const t = await texte(page, '[data-partie="tete"]');
    assert.match(t, /sur 6|Objectif : 6 jours/);
    assert.equal(await page.evaluate(() => document.activeElement?.hasAttribute("data-cadence")), true);
    await chiffre.tap();
    await feuille.getByRole("switch", { name: /Semaine en pause/ }).tap();
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille"));
    assert.equal(await page.evaluate(() => window.TitanData.cadenceSettings().pauses.length), 1);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

/** Des courses notées à la main, la plus récente d'abord : [jours de recul, minutes, kilomètres]. */
const aLaMain = (courses) => (data) => {
  const modele = data.history.find((l) => l.sport === "running");
  data.history = courses.map(([recul, duration, val = 5], n) => {
    const date = new Date(Date.now() - recul * JOUR - 60000).toISOString(), id = `00000000-0000-4000-8000-00000000080${n}`;
    return { ...structuredClone(modele), id, client_event_id: id, date, created_at: date, performed_at: date, val, unit: "km", details: { duration } };
  });
};
test("Une séance notée à la main dit une phrase vraie de son détail ; rien quand il n'y a rien à dire (F39)", async () => {
  for (const [courses, attendue, fichier] of [
    [[[0, 27], [6, 29], [12, 30]], /^Ton record sur 5 km : 27 min, contre 29 min avant\.$/, false],
    [[[0, 29.5], [6, 29], [12, 30]], /^Même allure que tes 2 dernières sorties de cette distance\.$/, true],
    [[[0, 34], [6, 29], [12, 30], [20, 50, 8]], null, true],
  ]) {
    const { page, context, erreurs } = await ouvrir({ faite: true, preparer: aLaMain(courses) });
    try {
      const pub = page.locator("[data-pub]").first(), id = `00000000-0000-4000-8000-000000000800`;
      if (fichier) await page.waitForFunction(() => window.TitanReponses && !document.querySelector(".pub-phrase[aria-hidden]"));
      const vraie = await page.evaluate((id) => { const l = window.state.history.find((x) => x.id === id), p = window.TitanMoment.reussite(l), q = p?.genre === "record" ? p.phrase : window.TitanFiche.phrase(l, window.state.history); return q ? q.fort + q.suite : null; }, id);
      const lue = await pub.locator("[data-phrase]").count() ? plat(await pub.locator("[data-phrase]").innerText()) : null;
      assert.equal(lue, vraie === null ? null : plat(vraie));
      if (attendue) assert.match(lue, attendue); else assert.equal(lue, null, "moins bien que d'habitude : ses chiffres, sans commentaire");
      assert.equal(await page.evaluate(() => performance.getEntriesByType("resource").some((r) => r.name.includes("/js/core/reponses.js"))), fichier, "un record se dit sans rien charger");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("Une saisie commencée se reprend, ou s'efface après une question", async () => {
  const { page, context, erreurs, aller } = await ouvrir();
  try {
    await page.evaluate(() => localStorage.setItem(`titan_seance_draft_v3:${window.state.user.id}`, JSON.stringify({ sport: "yoga", durM: "25", updatedAt: Date.now() })));
    await aller("/aujourdhui");
    assert.equal(await texte(page, '[data-partie="aujourdhui"]'), "Séance à terminer Yoga Reprendre Effacer");
    await page.getByRole("button", { name: "Effacer" }).tap();
    const d = page.getByRole("dialog", { name: "Effacer cette séance ?" });
    await d.getByRole("button", { name: "Annuler" }).tap();
    await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille") && !history.state?.titanCouche);
    assert.equal(await page.getByRole("link", { name: "Reprendre" }).count(), 1);
    await page.getByRole("button", { name: "Effacer" }).tap();
    await d.getByRole("button", { name: "Effacer" }).tap();
    await page.getByRole("link", { name: "Démarrer" }).waitFor();
    assert.equal(await page.evaluate(() => window.TitanData.sessionDraft()), null);
    await page.waitForFunction(() => document.activeElement?.id === "ac-titre"); // le clavier reste sur la proposition, pas en haut de la page
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Une séance commencée dans un autre onglet arrive ici sans recharger", async () => {
  const { page, context, erreurs } = await ouvrir();
  try {
    const autre = await context.newPage();
    await autre.goto(BASE + "/training?sport=yoga");
    await page.waitForTimeout(300);
    assert.equal(await page.getByRole("link", { name: "Reprendre" }).count(), 0, "un sport ouvert puis laissé n'est pas une séance commencée");
    await autre.locator('[data-k="durM"]').fill("25");
    await page.getByRole("link", { name: "Reprendre" }).waitFor();
    // Une sortie GPS commencée ailleurs passe avant.
    const compte = await page.evaluate(() => window.TitanData.owner());
    await autre.evaluate(c => localStorage.setItem(`titan.gps.marker.v1:${c}`, JSON.stringify({ owner: c, sport: "running", status: "paused", startedAt: Date.now() - 600000 })), compte);
    await page.locator('[data-reprendre="sortie"]').waitFor();
    // Celle d'un autre compte ne change rien ici.
    const avant = await texte(page, '[data-partie="aujourdhui"]');
    await autre.evaluate(() => localStorage.setItem("titan.gps.marker.v1:quelqu-un-d-autre", JSON.stringify({ owner: "quelqu-un-d-autre", sport: "cycling", status: "ended" })));
    await page.waitForTimeout(300);
    assert.equal(await texte(page, '[data-partie="aujourdhui"]'), avant);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Un ami : une rangée et « Bravo », envoyé une fois ; une seule lecture pour l'Accueil et la cloche, gardée d'une page à l'autre", async () => {
  const { page, context, erreurs, aller } = await ouvrir({ preparer: d => { const v = d.rpc.titan_social_overview; d.rpc.titan_moment_cheer = { cheered: true, count: 1 }; v.requests_in = [{ id: "r1", name: "Maya", avatar: "ranger" }]; v.challenges = []; recents(v.moments, JOUR / 2); } });
  try {
    const bravo = page.locator("[data-bravo]"), id = await bravo.getAttribute("data-bravo");
    assert.equal(await partie(page, "ami").locator(".lig").count(), 1);
    await page.getByRole("link", { name: /Notifications, 1 en attente/ }).waitFor();
    await bravo.tap();
    await page.getByText("Bravo envoyé").waitFor();
    await page.waitForFunction(i => document.querySelector("[data-bravo]")?.dataset.bravo !== i, id);
    const appels = await page.evaluate(() => window.__appels);
    assert.deepEqual(appels.filter(([n]) => n === "titan_moment_cheer"), [["titan_moment_cheer", { p_id: id }]]);
    assert.equal(appels.filter(([n]) => n === "titan_social_overview").length, 1);
    await aller("/aujourdhui");
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => window.__appels.filter(([n]) => n === "titan_social_overview").length), 0);
    assert.notEqual(await page.locator("[data-bravo]").getAttribute("data-bravo").catch(() => null), id);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Un bravo donné dans la Communauté ne se propose plus sur l'Accueil, et rien ne le retire", async () => {
  // Le vrai serveur bascule : un second bravo retire le premier.
  const bascule = `const donnes = () => JSON.parse(localStorage.getItem("essai_bravos") || "[]"), avant = c.rpc, tenir = (p) => { const q = Promise.resolve(p); q.setHeader = () => q; q.abortSignal = () => q; return q; };
    c.rpc = (n, a) => {
      if (n === "titan_moment_cheer") { const d = donnes(), i = d.indexOf(a.p_id); if (i < 0) d.push(a.p_id); else d.splice(i, 1); localStorage.setItem("essai_bravos", JSON.stringify(d)); return tenir({ data: { cheered: i < 0, count: i < 0 ? 1 : 0 }, error: null }); }
      if (n !== "titan_social_overview") return avant(n, a);
      return tenir(Promise.resolve(avant(n, a)).then((r) => { const v = structuredClone(r.data); for (const m of v.moments) if (!m.mine) m.cheered = donnes().includes(m.id); return { data: v, error: null }; }));
    };`;
  const { page, context, erreurs, aller } = await ouvrir({ script: bascule, preparer: d => recents(d.rpc.titan_social_overview.moments, 3600000) });
  try {
    const bravo = page.locator("[data-bravo]"), id = await bravo.getAttribute("data-bravo"), donnes = () => page.evaluate(() => JSON.parse(localStorage.getItem("essai_bravos") || "[]"));
    await aller("/social");
    await page.locator(`[data-geste="bravo"][data-id="${id}"]`).tap();
    await page.locator(`[data-geste="bravo"][data-id="${id}"][aria-pressed="true"]`).waitFor();
    assert.deepEqual(await donnes(), [id]);
    await aller("/aujourdhui");
    await page.waitForFunction(() => document.querySelector('[data-partie="ami"]')?.textContent !== undefined && window.__appels.some(([n]) => n === "titan_social_overview"));
    await page.waitForTimeout(200);
    assert.notEqual(await bravo.getAttribute("data-bravo", { timeout: 500 }).catch(() => null), id, "déjà félicité : la rangée passe à un autre");
    // Une page gardée par le navigateur revient avec ce qu'elle savait : elle relit.
    const lectures = () => page.evaluate(() => window.__appels.filter(([n]) => n === "titan_social_overview").length), n = await lectures();
    await page.evaluate(() => { sessionStorage.removeItem("titan_cercle_v1"); window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })); });
    await page.waitForFunction((x) => window.__appels.filter(([n]) => n === "titan_social_overview").length > x, n);
    assert.deepEqual(await donnes(), [id]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Sans nouvelle de moins de 48 heures, ou quand la lecture échoue, la rangée n'existe pas et l'écran ne l'attend pas", async () => {
  for (const cas of [{ preparer: d => d.rpc.titan_social_overview.moments.forEach(m => { m.cheered = false; m.created_at = new Date(Date.now() - 3 * JOUR).toISOString(); }) }, { script: 'const avant = c.rpc; c.rpc = (n, a) => n === "titan_social_overview" ? { setHeader: () => new Promise(() => {}), then: () => {} } : avant(n, a);' }]) {
    const { page, context, erreurs } = await ouvrir(cas);
    try {
      await page.waitForTimeout(500);
      assert.equal(await page.locator("[data-bravo]").count(), 0);
      assert.equal(await page.getByRole("link", { name: "Démarrer" }).count(), 1);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

/** Le carnet ne se lit pas et cet appareil n'en a aucune copie : le serveur refuse jusqu'à ce que la page dise le contraire. */
const refuser = (table) => 'window.__panne = true; const de = c.from.bind(c); c.from = (t) => { const q = de(t); if (t !== "' + table + '") return q; const suite = q.then.bind(q); q.then = (a, b) => (window.__panne ? Promise.resolve({ data: null, error: { message: "panne", code: "500" }, count: null, status: 500 }).then(a, b) : suite(a, b)); return q; };';
const REFUSE = refuser("training_logs");
test("Le carnet ne se lit pas : une phrase, « Réessayer », et le reste de l'Accueil vit ; aucun chiffre inventé, puis tout revient", async () => {
  for (const width of [390, 1440]) {
    const { page, context, erreurs } = await ouvrir({ width, height: 900, script: REFUSE });
    try {
      await page.getByText("Impossible de charger tes séances.").waitFor();
      assert.equal(await page.locator("#qg .sq").count(), 0, "plus de squelette");
      assert.equal(await page.locator("#qg").getAttribute("aria-busy"), "false");
      // Le partage d'un ami peut dire « Objectif atteint » : ce sont ses mots, pas un chiffre inventé pour soi.
      assert.doesNotMatch((await texte(page)).replace(await partie(page, "ami").count() ? await texte(page, '[data-partie="ami"]') : "", ""), /Commence par|jours? sur|0 km|encore|Dernières séances|Objectif/);
      assert.equal(await page.getByRole("link", { name: "Démarrer" }).count(), 1, "la séance prévue se lance quand même");
      assert.equal(await page.locator("[data-aventure]").count(), 1);
      // Un second refus : la phrase reste, le clavier est toujours sur le bouton.
      await page.locator("#qg [data-relire]").focus();
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => document.activeElement?.matches("#qg [data-relire]"));
      await page.evaluate(() => { window.__panne = false; });
      await page.locator("#qg [data-relire]").click();
      await partie(page, "dernieres").getByText("Dernières séances").waitFor();
      assert.equal(await page.getByText("Impossible de charger tes séances.").count(), 0);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});
test("Le carnet ne se lit pas : le Planning garde ce qui est prévu, sans dire qu'une séance est manquée", async () => {
  const semaine = Object.fromEntries(JOURS.map(j => [j, { sport: "running", minutes: 45, note: "Footing" }])), restants = 7 - (new Date().getDay() + 6) % 7;
  for (const [width, chemin] of [[390, "/prevoir"], [1440, "/prevoir"], [390, "/prevoir?semaine=1"]]) {
    const { page, context, erreurs } = await ouvrir({ width, height: 900, chemin, script: REFUSE, preparer: d => { d.profile.game_state.user.schedule = semaine; } });
    try {
      await page.getByText("Impossible de charger tes séances.").waitFor();
      assert.equal(await page.locator("#prevoir .sq").count(), 0);
      assert.equal(await page.locator("#prevoir [data-manquee]").count(), 0, "rien n'est dit manqué");
      assert.doesNotMatch(await texte(page, "#prevoir"), width < 700 ? /Repos|Les séances arrivent|\b0 km|encore|prévues/ : /Les séances arrivent|\b0 km|encore/);
      if (width < 700) assert.equal(await page.locator("#prevoir [data-seance]").count(), chemin.includes("semaine") ? 0 : restants);
      await page.evaluate(() => { window.__panne = false; });
      await page.locator("#prevoir [data-relire]").click();
      await page.locator("#prevoir [data-open]").first().waitFor();
      assert.equal(await page.getByText("Impossible de charger tes séances.").count(), 0);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("Les objectifs ne se lisent pas : la liste, un lien direct et le Planning le disent, sans parler à un débutant", async () => {
  const PHRASE = "Impossible de charger tes objectifs.", but = { id: "7c1f7a52-0000-4000-8000-000000000001", user_id: "", title: "Mon année de course", metric: "distance", target: 90000, sport: "running", start_date: "2026-01-01", end_date: "2099-12-31", archived_at: null, revision: 1, created_at: "2026-01-01T08:00:00Z" };
  for (const chemin of ["/objectifs", `/objectifs?objectif=${but.id}`, "/prevoir"]) for (const width of [390, 1440]) {
    const zone = chemin === "/prevoir" ? "#prevoir" : "#objectifs";
    const { page, context, erreurs } = await ouvrir({ width, height: 900, chemin, script: refuser("sport_goals"), preparer: d => { d.goals = [{ ...but, user_id: d.profile.id }]; } });
    try {
      await page.getByText(PHRASE).waitFor();
      assert.doesNotMatch(await texte(page, "body"), /n’existe plus|Nouvel objectif|12 jours de sport|10 h de sport/, `${chemin} ${width}`);
      if (chemin === "/prevoir") assert.match(await texte(page, zone), /Démarrer|prévue/, "le planning vit");
      await page.locator(`${zone} [data-relire-objectifs]`).click();
      await page.getByText(PHRASE).waitFor();
      await page.evaluate(() => { window.__panne = false; });
      await page.locator(`${zone} [data-relire-objectifs]`).click();
      await page.getByText("Mon année de course").first().waitFor();
      assert.equal(await page.getByText(PHRASE).count(), 0);
      if (chemin.includes("objectif=")) assert.equal(await page.locator("h1").innerText().then(t => t.replace(/\s/g, " ")), "Mon année de course", "le lien direct mène à son objectif");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("Le carnet ne se lit pas : le programme, sa liste et la comparaison le disent aussi, et repartent", async () => {
  for (const chemin of ["/prevoir?programme=nouveau", "/prevoir?programmes", "/prevoir?comparer=nouveau"]) {
    const { page, context, erreurs } = await ouvrir({ chemin, script: REFUSE });
    try {
      await page.getByText("Impossible de charger tes séances.").waitFor();
      assert.equal(await page.locator("#prevoir .sq").count(), 0);
      await page.evaluate(() => { window.__panne = false; });
      await page.locator("#prevoir [data-relire]").click();
      await page.waitForFunction(() => document.querySelector("#prevoir")?.dataset.vue === "programme" && !document.querySelector("#prevoir[aria-busy]") && !document.querySelector("#prevoir [data-relire]"));
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("Hors ligne : un bandeau, l'écran reste lisible et utilisable", async () => {
  const { page, context, erreurs } = await ouvrir();
  try {
    await context.setOffline(true);
    await page.locator('[data-bandeau][data-etat="offline"]').waitFor();
    assert.equal(await page.getByRole("link", { name: "Démarrer" }).isVisible(), true);
    assert.match(await texte(page), /Dernières séances/);
    await context.setOffline(false);
    await page.locator("[data-bandeau]").waitFor({ state: "detached" });
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("320 px de large et texte à 200 % : rien ne déborde, les boutons gardent 44 px", async () => {
  for (const [width, zoom] of [[320, 1], [390, 2]]) {
    const { page, context } = await ouvrir({ width });
    try {
      if (zoom > 1) await page.addStyleTag({ content: `html { font-size: ${zoom * 100}% !important; }` });
      await page.waitForTimeout(150);
      const m = await page.evaluate(() => ({ large: document.documentElement.scrollWidth - innerWidth, petits: [...document.querySelectorAll("#qg a[href], #qg button")].filter(e => e.checkVisibility()).map(e => [e.outerHTML.slice(0, 60), e.getBoundingClientRect()]).filter(([, r]) => r.height < 44).map(([h]) => h) }));
      assert.ok(m.large <= 0, `débord de ${m.large} px à ${width}, texte × ${zoom}`);
      assert.deepEqual(m.petits, []);
    } finally { await context.close(); }
  }
});

test("la barre du bas, texte à 200 % : les noms grandissent, aucun ne touche son voisin ni ne sort de la barre", async () => {
  for (const width of [320, 360, 390, 430]) {
    const { page, context } = await ouvrir({ width });
    try {
      const lire = () => page.evaluate(() => {
        const barre = document.querySelector(".asc-tabbar").getBoundingClientRect();
        return [...document.querySelectorAll(".asc-tabbar a")].map(a => { const s = a.querySelector("span"), r = document.createRange(); r.selectNodeContents(s); const n = r.getBoundingClientRect(), c = a.getBoundingClientRect();
          return { nom: s.textContent, taille: parseFloat(getComputedStyle(s).fontSize), dedans: n.left >= c.left - 1 && n.right <= c.right + 1 && n.top >= barre.top && n.bottom <= barre.bottom }; });
      });
      const avant = await lire();
      await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
      await page.waitForTimeout(100);
      const apres = await lire();
      for (const [x, z] of [[avant, 1], [apres, 2]]) assert.deepEqual(x.filter(e => !e.dedans).map(e => e.nom), [], `${width} px, texte × ${z}`);
      assert.ok(apres.every((e, i) => e.taille >= avant[i].taille * 1.25), `${width} px : les noms grandissent (${apres[0].taille})`);
    } finally { await context.close(); }
  }
});

test("Un visiteur : ses séances, la proposition du jour, et une rangée pour créer un compte", async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", locale: "fr-FR", hasTouch: true, isMobile: true });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  const page = await context.newPage(), erreurs = [];
  page.on("pageerror", e => erreurs.push(e.message));
  try {
    await page.goto(BASE + "/aujourdhui");
    await page.getByRole("link", { name: "Nouvelle séance" }).waitFor();
    assert.equal(await page.locator("[data-compte]").count(), 0, "rien à garder avant la première séance");
    await page.evaluate(() => { const at = new Date(Date.now() - 3 * 86400000).toISOString(); window.state.history = [{ id: "g1", client_event_id: "g1", sport: "yoga", date: at, val: 30, unit: "min", details: { duration: 30 } }]; window.dispatchEvent(new Event("titan:history-updated")); });
    await page.locator("[data-compte]").waitFor();
    assert.match(await page.locator("[data-compte]").getAttribute("href"), /^\/login\?mode=signup/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
