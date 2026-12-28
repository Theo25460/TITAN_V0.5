// F24 : le hameau qui prend vie, de l'Accueil à sa page. Un compte de démonstration répond à la place du serveur ; aucun hôte externe.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, feuille, ouvrir, plat, rangee, releve } from "./_progres.mjs";
import { demarrer as demarrerAtlas, ouvrir as ouvrirAtlas } from "./_atlas.mjs";
demarrer();
demarrerAtlas();

const CLE = "screens.hameau";
/** jours : le nombre de jours actifs, un jour sur deux, le dernier « depuis » jours avant aujourd'hui. */
async function compte(t, { jours, depuis = 0, chemin = "/adventure#hameau", drapeau = true, atlas = false, personnage = false, recu = null, sports = ["running"], avant = null, ...options }) {
  const f = await ouvrir("regulier", avant ? "/training" : chemin, {
    ...options, changer: (d) => {
      const modele = d.history[0], base = options.now ? new Date(options.now).getTime() : Date.now();
      d.history = Array.from({ length: jours }, (_, i) => {
        const quand = new Date(base - (depuis + i * 2) * 864e5 - 36e5).toISOString(), id = `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`;
        return { ...structuredClone(modele), id, client_event_id: id, sport: sports[i % sports.length], unit: "min", val: 40, created_at: quand, date: quand, performed_at: quand, details: { duration: 40, client_event_id: id } };
      });
      for (const o of [d.flags, d.rpc.titan_feature_flags_v1.flags]) { o[CLE] = drapeau; if (atlas) o["screens.atlas"] = true; if (personnage) o["screens.personnage"] = true; }
      if (recu) d.rpc.titan_submit_training_session = recu;
    },
  });
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  if (avant) { await avant(f.context); await f.aller(chemin); }
  return f;
}
const page_ = (page) => page.locator('[data-page="hameau"] .ha-page');
/** La première fois, un habitant se présente ; ensuite il parle du jour. */
async function presenter(page, id) {
  await page.locator(`[data-ha="parler"][data-id="${id}"]`).click();
  assert.equal(await feuille(page).locator("[data-parole]").getAttribute("data-parole"), "arrivee");
  await feuille(page).locator(".ha-gestes [data-fermer]").click();
  await rangee(page);
}
const memoire = (page) => page.evaluate(() => JSON.parse(localStorage.getItem(`titan_hameau_v1:${window.state.user.id}`)));

test("drapeau fermé : aucun fichier du hameau, et l'adresse mène à la carte", async (t) => {
  const { page } = await compte(t, { jours: 8, drapeau: false });
  await page.waitForFunction(() => document.querySelector('.cr-main[data-vue="carte"] #aventure[aria-busy="false"]'));
  assert.deepEqual(await page.evaluate(() => [Boolean(window.TitanHameau), performance.getEntriesByType("resource").filter((r) => /hameau/.test(r.name)).length, document.querySelectorAll("[data-vers=hameau]").length]), [false, 0, 0]);
});

for (const [jours, etat, phrase, reste] of [[1, 1, "Quatre murs, du lierre et un premier feu.", 1], [8, 3, "Le puits donne de l’eau, le sentier est dégagé.", 4], [25, 5, "Le jardin pousse derrière sa barrière.", 7], [72, 8, "La grande maison est debout, le linge sèche.", 28], [141, 10, "Le village est en fête.", null]]) test(`${jours} jours actifs : l'état ${etat}, sans l'Atlas`, async (t) => {
  const { page } = await compte(t, { jours });
  await page_(page).waitFor();
  assert.equal(plat(await page.locator("[data-phrase]").innerText()), phrase);
  assert.equal(await page.locator(".ha-image").getAttribute("data-etat"), String(etat));
  if (reste) assert.equal(await page.locator("[data-reste]").getAttribute("data-reste"), String(reste));
  else await page.locator("[data-complet]").waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  assert.deepEqual((await releve(page)).petites, []);
});

test("après 60 jours, le village est intact et on accueille sans compter", async (t) => {
  const { page } = await compte(t, { jours: 25, depuis: 60 });
  await page_(page).waitFor();
  assert.equal(await page.locator(".ha-image").getAttribute("data-etat"), "5");
  await presenter(page, "odile");
  await page.locator('[data-ha="parler"][data-id="odile"]').click();
  assert.equal(plat(await feuille(page).locator(".t-titre").innerText()), "Te voilà. Le sentier est resté ouvert, et ta porte aussi.");
  assert.doesNotMatch(await feuille(page).innerText(), /\d/);
});

test("parler : la petite scène se joue d'un geste, et le retour rend la place", async (t) => {
  const { page } = await compte(t, { jours: 25 });
  await page_(page).waitFor();
  const odile = page.locator('[data-ha="parler"][data-id="odile"]');
  await presenter(page, "odile");
  await odile.click();
  assert.equal(await feuille(page).locator("[data-parole]").getAttribute("data-parole"), "sienne");
  await feuille(page).getByRole("button", { name: "Jusqu’au pont" }).click();
  assert.match(plat(await feuille(page).innerText()), /elle te laisse sa plus belle pomme/);
  await feuille(page).locator(".ha-gestes [data-fermer]").click();
  await page.locator("dialog[open]").waitFor({ state: "detached" });
  assert.equal(await odile.evaluate((b) => b === document.activeElement), true);
});

test("nommer et arranger : gardé sur l'appareil, retrouvé après une relecture", async (t) => {
  const { page } = await compte(t, { jours: 25 });
  await page_(page).waitFor();
  await page.locator('[data-ha="arranger"]').click();
  await feuille(page).locator("#ha-nom").fill("Val <b>Clair</b>");
  await feuille(page).locator('[data-poser="banc"]').click();
  await feuille(page).getByRole("radio", { name: "Au bord du chemin" }).click();
  await feuille(page).locator('[data-poser="lanterne"]').click();
  await feuille(page).locator("[data-fermer]").first().click();
  await page.reload();
  await page_(page).waitFor();
  assert.deepEqual((await memoire(page)).village, { nom: "Val bClairb", decors: { source: "banc", chemin: "lanterne" } });
  assert.equal(plat(await page.locator("h1").innerText()), "Val bClairb");
  assert.equal(await page.locator(".ha-image [data-decor]").count(), 2);
});

test("l'Accueil dit ce qui est neuf une fois, puis ce qui vient", async (t) => {
  const { page } = await compte(t, { jours: 12, chemin: "/training" });
  await page.waitForFunction(() => window.state?.user?.id && window.TitanUI);
  await page.evaluate(() => localStorage.setItem(`titan_hameau_v1:${window.state.user.id}`, JSON.stringify({ memoire: { stade: 3, habitants: ["odile"], vu: 3, vus: ["odile"] } })));
  await page.goto(new URL("/aujourdhui", page.url()).href);
  const ligne = page.locator("[data-hameau]");
  await ligne.waitFor();
  assert.match(plat(await ligne.innerText()), /Nouveau : l’atelier\./);
  await ligne.click();
  await page_(page).waitFor();
  assert.equal(await page.locator('.ha-neuf[data-neuf="stade"]').count(), 1);
  await page.goto(new URL("/aujourdhui", page.url()).href);
  await ligne.waitFor();
  assert.match(plat(await ligne.innerText()), /Encore 8 jours actifs avant : le jardin/);
});

test("ouvert avant que le journal soit complet : la nouveauté montrée est notée dès qu'il l'est", async (t) => {
  const { page } = await compte(t, { jours: 12, chemin: "/training" });
  await page.waitForFunction(() => window.state?.user?.id && window.TitanUI);
  await page.evaluate(() => localStorage.setItem(`titan_hameau_v1:${window.state.user.id}`, JSON.stringify({ memoire: { stade: 3, habitants: ["odile"], vu: 3, vus: ["odile"] } })));
  await page.goto(new URL("/adventure", page.url()).href);
  await page.waitForFunction(() => window.titanHistoryCoverageOf?.(window.state?.user?.id)?.complete);
  // Le journal redevient incomplet le temps d'ouvrir la page, puis complet.
  await page.evaluate(() => { window.vraie = window.titanHistoryCoverageOf; window.titanHistoryCoverageOf = () => ({ complete: false }); location.hash = "hameau"; });
  await page.locator('.ha-neuf[data-neuf="stade"]').waitFor();
  assert.equal((await memoire(page)).memoire.vu, 3);
  await page.evaluate(() => { window.titanHistoryCoverageOf = window.vraie; window.dispatchEvent(new CustomEvent("titan:history-updated")); });
  await page.waitForFunction(() => JSON.parse(localStorage.getItem(`titan_hameau_v1:${window.state.user.id}`)).memoire.vu === 4);
  assert.equal(await page.locator('.ha-neuf[data-neuf="stade"]').count(), 1, "elle reste écrite pendant la visite");
});

test("un drapeau qui arrive en retard ouvre la page sans la recharger", async (t) => {
  const { page } = await compte(t, { jours: 8, drapeauxTardifs: true });
  await page.waitForFunction(() => document.querySelector(".cr-main")?.dataset.vue === "carte");
  await page.evaluate(() => window.laisserPasser());
  await page_(page).waitFor();
});

test("animations réduites : rien ne bouge, la nouveauté reste écrite", async (t) => {
  const { page } = await compte(t, { jours: 8 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page_(page).waitFor();
  assert.equal(await page.evaluate(() => document.querySelector(".ha-page").getAnimations({ subtree: true }).length), 0);
});

for (const [now, saison, moment, mots, vue] of [["2026-01-15T12:00:00+01:00", "hiver", "jour", /hiver/, ["hiver-jour", null]], ["2026-04-15T07:30:00+02:00", "printemps", "matin", /printemps/, ["printemps-jour", null]], ["2026-07-15T23:30:00+02:00", "ete", "nuit", /été/, ["ete-nuit", null]], ["2026-10-20T18:30:00+02:00", "automne", "soir", /automne/, ["automne-jour", null]], ["2026-12-28T22:00:00+01:00", "hiver", "nuit", /hiver/, ["hiver-nuit", null]], ["2026-07-15T21:00:00+02:00", "ete", "soir", /été/, ["ete-jour", "soir"]]]) test(`la lumière suit l'heure et la saison du téléphone : ${saison}, ${moment}`, async (t) => {
  const { page } = await compte(t, { jours: 25, now: new Date(now) });
  await page_(page).waitFor();
  assert.deepEqual(await page.evaluate(() => { const l = window.TitanHameau.lumiere(); return [l.saison, l.moment]; }), [saison, moment]);
  const image = page.locator(".ha-image");
  assert.deepEqual([await image.getAttribute("data-ambiance"), await image.getAttribute("data-voile")], vue, "l'image de cette lumière, ou un voile sur la plus proche");
  assert.match(await image.getAttribute("aria-label"), mots);
  assert.equal(await image.getAttribute("data-etat"), "5");
});

test("les ouvrages bâtis dans l'Atlas avancent le village, drapeau de l'Atlas ouvert ; fermé, seuls les jours comptent", async (t) => {
  for (const [ouvert, etat] of [[true, "4"], [false, "2"]]) {
    const { page } = await compte(t, { jours: 3, chemin: "/training", atlas: ouvert });
    await page.waitForFunction(() => window.state?.user?.id && window.TitanUI);
    await page.evaluate(() => localStorage.setItem(`titan_atlas_v1:${window.state.user.id}`, JSON.stringify({ base: { etat: { regions: { aube: { faits: { "ouvrage.puits": 1, "ouvrage.forge": "ancien" } } } } } })));
    await page.goto(new URL("/adventure#hameau", page.url()).href);
    // « Encore n jours » ne s'écrit qu'avec le journal entier : avant, l'écran montre seulement ce qu'il connaît.
    await page_(page).locator("[data-reste]").waitFor();
    assert.equal(await page.locator(".ha-image").getAttribute("data-etat"), etat, `Atlas ${ouvert ? "ouvert" : "fermé"}`);
  }
});

test("sans réseau, le village déjà ouvert reste entier et se laisse arranger", async (t) => {
  const { page, context } = await compte(t, { jours: 25 });
  await page_(page).waitFor();
  await context.setOffline(true);
  await presenter(page, "odile");
  await page.locator('[data-ha="arranger"]').click();
  await feuille(page).locator('[data-poser="banc"]').click();
  assert.deepEqual((await memoire(page)).village.decors, { source: "banc" });
  assert.equal(await page.locator(".ha-image").getAttribute("data-etat"), "5");
  await context.setOffline(false);
});

/** Le compte et son Atlas sur un serveur simulé qui suit les vraies règles. sait : ce serveur garde le village (paquet v2-35). */
async function relie(t, sait) {
  const f = await ouvrirAtlas("regulier", null, { hameau: sait, changer: (d) => { for (const o of [d.flags, d.rpc.titan_feature_flags_v1.flags]) o[CLE] = true; } });
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  await f.aller("/adventure#hameau");
  await page_(f.page).waitFor();
  await f.page.waitForFunction(() => window.atlasSrv?.tout.appels.includes("lire") && window.TitanAtlasEtat?.vue());
  return f.page;
}

test("le compte garde le village : ce qui est arrangé ici part une fois, et ce qui vient d'un autre appareil s'affiche", async (t) => {
  const page = await relie(t, true);
  await page.locator('[data-ha="arranger"]').click();
  await feuille(page).getByText("Gardé avec ton compte.").waitFor();
  await feuille(page).locator('[data-poser="banc"]').click();
  await page.waitForFunction(() => atlasSrv.tout.etat.hameau?.decors.source === "banc");
  assert.equal((await memoire(page)).attend, false);
  assert.equal(await page.evaluate(() => atlasSrv.tout.appels.filter((x) => x === "equiper").length), 1);
  // Un autre téléphone renomme le village ; ici, on revient sur la page.
  await page.evaluate(() => atlasSrv.poser((s) => { s.etat.hameau = { nom: "Val Haut", decors: { rive: "ruche" } }; }));
  await page.reload();
  await page.waitForFunction(() => document.querySelector("h1")?.textContent === "Val Haut");
  assert.deepEqual((await memoire(page)).village, { nom: "Val Haut", decors: { rive: "ruche" } });
  assert.equal(await page.evaluate(() => atlasSrv.tout.appels.filter((x) => x === "equiper").length), 1, "ce qui est reçu n'est pas renvoyé");
});

test("un serveur sans la migration : rien ne part, le village reste ici et l'écran le dit", async (t) => {
  const page = await relie(t, false);
  await page.locator('[data-ha="arranger"]').click();
  await feuille(page).getByText("Gardé sur cet appareil.").waitFor();
  await feuille(page).locator('[data-poser="banc"]').click();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem(`titan_hameau_v1:${window.state.user.id}`)).village?.decors.source === "banc");
  assert.equal((await memoire(page)).attend, true);
  assert.equal(await page.evaluate(() => atlasSrv.tout.appels.includes("equiper")), false);
});

/** Les couches que l'on voit vraiment, une fois l'image prête. */
const visibles = (page) => page.evaluate(() => [...document.querySelectorAll(".ha-image > img[data-couche]")].filter((i) => getComputedStyle(i).visibility === "visible").map((i) => Number(i.dataset.couche)));

test("les couches se montrent ensemble : tant qu'une manque, le village attend", async (t) => {
  let laisser;
  const retenue = new Promise((ok) => { laisser = ok; });
  const { page } = await compte(t, { jours: 25, avant: (context) => context.route(/ete-jour-3\.webp/, async (r) => { await retenue; await r.continue(); }), now: new Date("2027-07-10T14:00:00") });
  await page_(page).waitFor();
  await page.waitForFunction(() => document.querySelector(".ha-image img[data-couche='5']")?.complete);
  assert.deepEqual(await visibles(page), []);
  laisser();
  await page.locator(".ha-image[data-pret]").waitFor();
  assert.deepEqual(await visibles(page), [1, 2, 3, 4, 5]);
});

test("un réseau qui ne répond jamais, sans une erreur : le village montre ce qu'il a, sans rien poser sur du vide, puis se complète", async (t) => {
  let laisser;
  const retenue = new Promise((ok) => { laisser = ok; });
  const { page } = await compte(t, { jours: 25, avant: (context) => context.route(/ete-jour-3\.webp/, async (r) => { await retenue; await r.continue(); }), now: new Date("2027-07-10T14:00:00") });
  await page.locator(".ha-image[data-pret]").waitFor({ timeout: 10000 });
  assert.deepEqual(await visibles(page), [1, 2]);
  laisser();
  await page.waitForFunction(() => [...document.querySelectorAll(".ha-image > img")].every((i) => getComputedStyle(i).visibility === "visible"));
  assert.deepEqual(await visibles(page), [1, 2, 3, 4, 5]);
});

test("un morceau absent hors ligne : le village s'arrête à l'état d'avant, jamais un toit posé sur rien", async (t) => {
  const { page } = await compte(t, { jours: 25, avant: (context) => context.route(/ete-jour-3\.webp/, (r) => r.fulfill({ status: 404, body: "" })), now: new Date("2027-07-10T14:00:00") });
  await page_(page).waitFor();
  await page.locator(".ha-image[data-pret]").waitFor();
  assert.deepEqual(await visibles(page), [1, 2]);
});

/* Un appareil neuf : le compte a des mois de séances, et rien n'en est encore ici. La lecture du journal attend, échoue ou répond selon
   window.journal.etat ; « etatsVus » note tout ce que l'image a montré, même un instant. */
const JOURNAL = `;(() => { const c = window.titanClient, from = c.from.bind(c), j = window.journal = { etat: localStorage.getItem("essai_journal") || "", suites: [], mettre(e) { j.etat = e; if (e !== "attend") j.suites.splice(0).forEach((f) => f()); } };
  c.from = (table) => { const b = from(table); if (table !== "training_logs") return b; const then = b.then;
    b.then = (ok, ko) => new Promise((f) => (j.etat === "attend" ? j.suites.push(f) : f())).then(() => (j.etat === "panne" ? { data: null, error: { message: "TypeError: Failed to fetch" } } : new Promise((f, r) => then(f, r)))).then(ok, ko); return b; };
  window.etatsVus = []; new MutationObserver(() => { const e = document.querySelector(".ha-image[data-etat]")?.dataset.etat; if (e && window.etatsVus.at(-1) !== e) window.etatsVus.push(e); }).observe(document, { subtree: true, childList: true, attributes: true }); })();`;
async function appareilNeuf(t, journal, { jours = 72, ...options } = {}) {
  const f = await compte(t, { jours, chemin: "/training", ajout: JOURNAL, ...options });
  await f.page.evaluate((e) => { localStorage.setItem("essai_journal", e); Object.keys(localStorage).filter((k) => k.startsWith("titan_hameau_v1:")).forEach((k) => localStorage.removeItem(k)); }, journal);
  const bases = await f.page.evaluate(async () => (await indexedDB.databases()).map((b) => b.name));
  await f.context.addInitScript((noms) => { if (sessionStorage.getItem("essai_neuf")) return; sessionStorage.setItem("essai_neuf", "1"); noms.forEach((n) => indexedDB.deleteDatabase(n)); }, bases);
  await (await f.context.newCDPSession(f.page)).send("Emulation.setCPUThrottlingRate", { rate: 6 });
  await f.page.goto(new URL("/adventure#hameau", f.page.url()).href);
  return f;
}
const attente = (page, etat) => page.locator(`.ha-page [data-attente="${etat}"]`);
const cadre = (page) => page.locator(".ha-image").evaluate((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height].map(Math.round); });

for (const width of [390, 1280]) test(`appareil neuf, processeur lent, ${width} px : la place de l'image attend le journal, puis le vrai village paraît en une fois`, async (t) => {
  const { page } = await appareilNeuf(t, "attend", { width });
  await attente(page, "encore").waitFor();
  assert.match(plat(await page_(page).innerText()), /^Ton journal arrive encore\. Le village t’attend tel quel\.$/);
  assert.equal(await page.locator("[data-ha], .ha-image img").count(), 0, "ni image, ni rien à toucher");
  const avant = await cadre(page);
  assert.ok(avant[3] > 300, `${avant}`);
  await page.evaluate(() => window.journal.mettre(""));
  await page.locator('.ha-image[data-etat="8"][data-pret]').waitFor();
  assert.deepEqual(await cadre(page), avant, "sans saut");
  assert.deepEqual(await page.evaluate(() => window.etatsVus), ["8"], "jamais le premier état");
  assert.deepEqual(await page.locator(".ha-neuf").evaluateAll((l) => l.map((e) => e.dataset.neuf).filter((x) => x !== "geste")), [], "ni bâtiment ni habitant annoncé comme neuf");
});

test("appareil neuf, lecture en échec : l'écran le dit, et « Réessayer » ramène le village", async (t) => {
  const { page } = await appareilNeuf(t, "panne");
  await attente(page, "panne").waitFor();
  assert.match(plat(await page_(page).innerText()), /^Ton journal n’a pas pu être lu\. Le village t’attend tel quel\. Réessayer$/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await page.getByRole("button", { name: "Réessayer" }).click();
  await attente(page, "panne").waitFor();
  await page.evaluate(() => window.journal.mettre(""));
  await page.getByRole("button", { name: "Réessayer" }).click();
  await page.locator('.ha-image[data-etat="8"][data-pret]').waitFor();
  assert.deepEqual(await page.evaluate(() => window.etatsVus), ["8"]);
});

test("appareil neuf, hors ligne : l'écran le dit, et le village vient seul avec le réseau", async (t) => {
  const { page, context } = await appareilNeuf(t, "attend");
  await attente(page, "encore").waitFor();
  await context.setOffline(true);
  await attente(page, "horsLigne").waitFor();
  assert.match(plat(await page_(page).innerText()), /^Hors ligne\. Ton journal n’est pas encore sur cet appareil\. Le village t’attend tel quel\.$/);
  await page.evaluate(() => window.journal.mettre("panne"));
  await context.setOffline(false);
  await attente(page, "panne").waitFor();
  await context.setOffline(true);
  await attente(page, "horsLigne").waitFor();
  await page.evaluate(() => window.journal.mettre(""));
  await context.setOffline(false);
  await page.locator('.ha-image[data-etat="8"][data-pret]').waitFor();
  assert.deepEqual(await page.evaluate(() => window.etatsVus), ["8"]);
});

test("un compte vraiment neuf voit la ruine, une fois son journal lu", async (t) => {
  const { page } = await appareilNeuf(t, "attend", { jours: 0 });
  await attente(page, "encore").waitFor();
  await page.evaluate(() => window.journal.mettre(""));
  await page.locator('.ha-image[data-etat="1"][data-pret]').waitFor();
  assert.equal(plat(await page.locator("[data-phrase]").innerText()), "Quatre murs, du lierre et un premier feu.");
});

test("l'Accueil d'un appareil neuf ne montre pas non plus un village vide", async (t) => {
  const { page } = await compte(t, { jours: 72, chemin: "/aujourdhui" });
  const ligne = page.locator("[data-hameau]");
  await ligne.waitFor();
  await page.evaluate(() => { localStorage.removeItem(`titan_hameau_v1:${window.state.user.id}`); window.titanHistoryCoverageOf = () => ({ complete: false }); window.state.history = window.state.history.slice(0, 1); window.dispatchEvent(new CustomEvent("titan:history-updated")); });
  await page.locator('[data-hameau="attente"]').waitFor();
  assert.equal(plat(await ligne.innerText()), "Ton hameau Ton journal arrive encore.");
});

/** La fin de séance, demandée comme le fait js/app/moment.js : moment(), puis montrer(). « rang » : 0 pour la dernière séance. */
const finir = (page) => page.evaluate(async () => {
  const v = await window.titanHameau(), logs = window.TitanData.logs(), id = window.state.user.id, derniere = [...logs].sort((a, b) => Date.parse(b.date) - Date.parse(a.date))[0], vie = v.moment(derniere, logs, id);
  window.suites = 0;
  if (vie) v.montrer({ moment: vie, compte: id, suite: () => { window.suites++; } });
  return vie && { ligne: vie.ligne, detail: vie.detail, genre: vie.mouvement.genre };
});
const scene = (page) => page.locator('dialog[data-test="hameau"][open]');

test("fin de séance : un état nouveau se montre en grand, une fois, et « Continuer » passe la main une seule fois", async (t) => {
  const { page } = await compte(t, { jours: 20, chemin: "/training" });
  const vie = await finir(page);
  assert.deepEqual({ ...vie, ligne: plat(vie.ligne), detail: plat(vie.detail) }, { ligne: "Nouveau : le jardin.", detail: "Encore 12 jours actifs avant : le ponton", genre: "stade" });
  await scene(page).locator(".ha-image[data-pret]").waitFor();
  assert.equal(await scene(page).locator("img[data-neuve]").count(), 1);
  assert.equal(await page.evaluate(() => document.activeElement?.id), "ha-scene");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  assert.equal((await memoire(page)).memoire.vu, 5);
  await scene(page).locator("[data-continuer]").evaluate((b) => { b.click(); b.click(); });
  await scene(page).waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => window.suites), 1);
  assert.equal((await finir(page)).genre, "geste", "l'état est vu : il ne revient pas");
});

test("fin de séance : quelqu'un arrive, puis se présente dans le village ; l'état, lui, reste à découvrir", async (t) => {
  const { page, aller } = await compte(t, { jours: 26, chemin: "/training" });
  await page.evaluate(() => localStorage.setItem(`titan_hameau_v1:${window.state.user.id}`, JSON.stringify({ memoire: { stade: 5, habitants: ["odile"], vu: 5, vus: ["odile"] } })));
  assert.equal(plat((await finir(page)).ligne), "Tomaz vient de s’installer.");
  await scene(page).locator(".ha-image[data-pret] [data-gens='tomaz'][data-neuve]").waitFor();
  await scene(page).locator("[data-continuer]").click();
  assert.deepEqual((await memoire(page)).memoire.vus, ["odile", "tomaz"]);
  await aller("/adventure#hameau");
  await presenter(page, "tomaz");
});

test("fin de séance : un petit changement n'a que sa ligne et passe la main tout de suite", async (t) => {
  const { page } = await compte(t, { jours: 25, chemin: "/training" });
  assert.equal((await finir(page)).genre, "geste");
  assert.equal(await scene(page).count(), 0);
  assert.equal(await page.evaluate(() => window.suites), 1);
  assert.equal(await page.evaluate(() => performance.getEntriesByType("resource").filter((r) => /atlas\/hameau/.test(r.name)).length), 0, "aucune image du hameau pour une ligne");
});

/** De « Enregistrer » à la fermeture, avec le vrai écran de fin de séance (js/app/moment.js). */
const RECU = { log_id: "00000000-0000-4000-8000-00000000a001", xp: 312, credits: 31, requested_xp: 312, level_after: 14, xp_after: 4797, leveled_up: 0 };
const fin = (page) => page.locator('[data-test="resultat"][open]');
async function noter(page) {
  await page.locator(".saisie").waitFor();
  await page.locator('[data-k="distance"]').fill("8,2");
  await page.locator('[data-k="durM"]').fill("44");
  await page.locator('[data-act="save"]').click();
  await fin(page).locator('[data-moment="hameau"]').waitFor();
}
const terminer = (page) => fin(page).locator('[data-resultat="terminer"]').click();
const saisir = (t, jours, plus = {}) => compte(t, { jours, depuis: 2, chemin: "/training?sport=running", recu: RECU, ...plus });

test("une vraie séance : la ligne du village, puis sa scène, puis l'Accueil", async (t) => {
  const { page } = await saisir(t, 19);
  await noter(page);
  assert.equal(plat(await fin(page).locator('[data-moment="hameau"]').innerText()), "Nouveau : le jardin. Encore 12 jours actifs avant : le ponton");
  await terminer(page);
  await scene(page).locator(".ha-image[data-pret]").waitFor();
  await scene(page).locator("[data-continuer]").click();
  await page.waitForURL(/aujourdhui/);
  assert.equal((await memoire(page)).memoire.vu, 5);
});

test("une vraie séance, un petit changement : sa ligne, aucune grande scène ni image", async (t) => {
  const { page } = await saisir(t, 24);
  await noter(page);
  const images = [];
  page.on("request", (r) => { if (/atlas\/hameau\//.test(r.url())) images.push(r.url()); });
  await page.evaluate(() => { const m = HTMLDialogElement.prototype.showModal; HTMLDialogElement.prototype.showModal = function () { sessionStorage.setItem("vus", `${sessionStorage.getItem("vus") || ""} ${this.dataset.test}`); return m.call(this); }; });
  await terminer(page);
  await page.waitForURL(/aujourdhui/);
  assert.doesNotMatch(await page.evaluate(() => sessionStorage.getItem("vus") || ""), /hameau/);
  assert.deepEqual(images, []);
});

test("une vraie séance, personnage et hameau ouverts : le personnage en grand, le village en une ligne et encore à découvrir", async (t) => {
  // Le centième jour actif apporte une pièce au personnage et un état au village.
  const { page } = await saisir(t, 99, { personnage: true });
  // La personne connaît déjà son village d'avant : l'état 8 est vu.
  assert.equal(await page.evaluate(async () => {
    const v = await window.titanHameau(), id = window.state.user.id, e = v.lireEtat(id, window.TitanData.logs());
    v.garder(id, { memoire: window.TitanHameau.retenir(null, e, { vu: true }) });
    return e.stade;
  }), 8);
  await noter(page);
  await fin(page).locator('[data-personnage="gagne"]').waitFor();
  await terminer(page);
  await page.locator('[data-test="personnage"][open] [data-continuer]').waitFor();
  assert.equal(await scene(page).count(), 0);
  // La tour reste à annoncer. Demandé ici : le serveur simulé oublie la séance quand la page change.
  assert.deepEqual(await page.evaluate(async () => { const v = await window.titanHameau(), id = window.state.user.id; return v.nouveau(id, v.lireEtat(id, window.TitanData.logs())); }), { genre: "stade", id: "tour" });
  await page.locator('[data-test="personnage"][open] [data-continuer]').click();
  await page.waitForURL(/aujourdhui/);
  await page.locator('[data-hameau]').waitFor();
  await page.locator('[data-personnage="ligne"]').waitFor();
  assert.equal((await memoire(page)).memoire.vu, 8);
});
