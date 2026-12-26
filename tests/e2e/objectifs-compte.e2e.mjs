// L4 — Les objectifs et le changement de compte, dans la vraie page, lecture et écriture simulées. Reprend les protections de
// goals-context et goals-data-cache : aucune ligne d'un autre compte, aucune écriture tardive dans le nouveau, un brouillon gardé quand
// le serveur refuse, une lecture en retard jamais affichée ni gardée sur l'appareil.
import assert from "node:assert/strict";
import { test } from "node:test";
import { carnetLocal, feuille, focus, images, jusqua, texte } from "./_carnet.mjs";
const ROOT = new URL("../..", import.meta.url).pathname;
const { ouvrir } = carnetLocal();
const A = "00000000-0000-4000-8000-000000000941", B = "00000000-0000-4000-8000-000000000942", GA = "00000000-0000-4000-8000-000000000951", GB = "00000000-0000-4000-8000-000000000952";
/** L'écran sans son script : la page se prépare (compte, lecture et table simulés), puis le script démarre. */
async function page0(o = {}) {
  const f = await ouvrir("/objectifs", { now: "2026-11-18T09:00:00.000Z", vierge: true, avant: (page) => page.route("**/js/app/objectifs.js?*", (r) => r.fulfill({ contentType: "text/javascript", body: "" })), ...o });
  await f.page.waitForFunction(() => window.TitanAdventure?.status === "ready");
  return f;
}
async function deux({ retenues = false, ...o } = {}) {
  const f = await page0(o), { page } = f;
  await page.evaluate(({ A, B, GA, GB, retenues }) => {
    window.A = A; window.B = B; window.state.user.id = A; window.state.history = [];
    const ligne = (id) => ({ id: id === A ? GA : GB, user_id: id, title: id === A ? "Objectif privé A" : "Objectif privé B", metric: "sessions", target: 12, sport: null, start_date: "2026-01-01", end_date: "2027-01-01", revision: 1, created_at: "2026-01-01T00:00:00Z", archived_at: null });
    Object.assign(window, { rangs: { [A]: [ligne(A)], [B]: [ligne(B)] }, lectures: [], retenirLectures: retenues, retenirEcritures: false, ecrits: [], mots: [], mesures: [], refus: false });
    const data = window.TitanData;
    window.TitanData = { ...data, goals: () => { const id = window.state.user.id, lu = structuredClone(window.rangs[id] || []); return new Promise((resolve) => { const job = { id, finir: () => resolve(lu) }; window.lectures.push(job); if (!window.retenirLectures) job.finir(); }); } };
    window.titanClient = { from: (table) => {
      if (table !== "sport_goals") throw Error("table inattendue");
      let genre, champs; const filtres = {};
      const q = { insert: (v) => { genre = "insert"; champs = v; return q; }, update: (v) => { genre = "update"; champs = v; return q; }, eq: (k, v) => { filtres[k] = v; return q; }, select: () => q, single: () => new Promise((resolve) => {
        const id = champs.user_id || filtres.user_id, vieux = genre === "update" ? window.rangs[id].find((r) => r.id === filtres.id) : null;
        const ligne = { ...vieux, ...champs, user_id: id, id: vieux?.id || crypto.randomUUID(), revision: (vieux?.revision || 0) + 1, created_at: vieux?.created_at || new Date().toISOString() };
        const job = { id, genre, filtres: { ...filtres }, finir: (erreur, autre) => { if (erreur || window.refus) return resolve({ error: { code: "PGRST116" } }); window.rangs[id] = [ligne, ...window.rangs[id].filter((r) => r.id !== ligne.id)]; resolve({ data: autre ? { ...ligne, user_id: autre } : ligne }); } };
        window.ecrits.push(job); if (!window.retenirEcritures) job.finir();
      }) };
      return q;
    } };
    window.TitanUI.message = (m) => window.mots.push(m.texte);
    window.TitanAnalytics = { track: (nom, quoi) => window.mesures.push({ nom, quoi, id: window.state.user.id }) };
    window.passer = (id = B) => {
      window.titanAccountTransition = { active: true, owner: id, epoch: (window.titanAccountTransition?.epoch || 0) + 1 };
      window.dispatchEvent(new Event("titan:account-changing"));
      window.state.user.id = id; window.titanAccountTransition.active = false;
      window.dispatchEvent(new Event("titan:account-changed"));
    };
  }, { A, B, GA, GB, retenues });
  await page.addScriptTag({ path: ROOT + "/js/app/objectifs.js" });
  await page.waitForFunction(() => window.lectures.length > 0);
  if (!retenues) await vu(page, "A");
  return f;
}
const zone = (page) => page.locator("#objectifs"), vu = (page, nom) => jusqua(zone(page), new RegExp(`Objectif privé ${nom}`)).then((t) => assert.match(t, new RegExp(`Objectif privé ${nom}`)));
const champ = (page, nom) => feuille(page).locator(`#oj-${nom}`), valider = (page) => feuille(page).locator("[data-enregistrer]");
const nb = (page, quoi) => page.evaluate((q) => window[q].length, quoi);
async function creer(page, nom) { await page.locator("[data-outils] [data-nouveau]").click(); await feuille(page).getByRole("radio", { name: "Séances", exact: true }).click(); await champ(page, "target").fill("8"); await champ(page, "title").fill(nom); }
test("le changement de compte efface les objectifs avant la nouvelle lecture, au téléphone et sur ordinateur", async () => {
  for (const width of [360, 1280]) {
    const { page, context, erreurs } = await deux({ width });
    try {
      await page.evaluate(() => { window.retenirLectures = true; window.passer(); });
      assert.doesNotMatch(await zone(page).textContent(), /privé A/);
      await page.waitForFunction(() => window.lectures.some((r) => r.id === window.B));
      await page.evaluate(() => window.lectures.filter((r) => r.id === window.B).at(-1).finir());
      await vu(page, "B");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("une lecture en retard de A ne s'affiche ni chez B, ni après un retour à A", async () => {
  const un = await deux({ retenues: true });
  try {
    await un.page.evaluate(() => { window.retenirLectures = false; window.passer(); });
    await vu(un.page, "B");
    await un.page.evaluate(() => window.lectures[0].finir());
    await images(un.page);
    assert.doesNotMatch(await zone(un.page).textContent(), /privé A/);
    assert.deepEqual(un.erreurs, []);
  } finally { await un.context.close(); }
  const { page, context, erreurs } = await deux({ retenues: true });
  try {
    await page.evaluate(() => { window.passer(); window.rangs[window.A][0].title = "Objectif A récent"; window.retenirLectures = false; window.passer(window.A); });
    assert.match(await jusqua(zone(page), /A récent/), /A récent/);
    await page.evaluate(() => window.lectures[0].finir());
    await images(page);
    assert.doesNotMatch(await zone(page).textContent(), /privé A/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("un autre compte ferme la feuille ; son ancien formulaire n'écrit plus", async () => {
  const { page, context, erreurs } = await deux();
  try {
    await creer(page, "Création de A");
    await page.evaluate(() => { window.vieux = document.querySelector("dialog form"); window.passer(); });
    assert.equal(await page.locator("dialog[open]").count(), 0);
    await page.evaluate(() => window.vieux.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    await images(page);
    assert.equal(await nb(page, "ecrits"), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

for (const quoi of ["compte", "epoque", "client"]) test(`sans annonce, un changement de ${quoi} bloque la feuille ouverte`, async () => {
  const { page, context, erreurs } = await deux();
  try {
    await creer(page, "Création de A");
    await page.evaluate((q) => { if (q === "compte") window.state.user.id = window.B; else if (q === "epoque") window.titanAccountTransition = { active: false, epoch: 99 }; else window.titanClient = {}; document.querySelector("dialog form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); }, quoi);
    await images(page);
    assert.equal(await nb(page, "ecrits"), 0);
    assert.equal(await page.locator("dialog[open]").count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une création de A confirmée trop tard ne se dit pas chez B et ne touche pas son brouillon", async () => {
  const { page, context, erreurs } = await deux();
  try {
    await page.evaluate(() => { window.retenirEcritures = true; });
    await creer(page, "Création privée A");
    await valider(page).click();
    await page.evaluate(() => window.passer());
    await vu(page, "B");
    await creer(page, "Brouillon B");
    await page.evaluate(() => window.ecrits[0].finir());
    await images(page);
    assert.equal(await champ(page, "title").inputValue(), "Brouillon B");
    assert.deepEqual(await page.evaluate(() => [window.mots, window.mesures]), [[], []]);
    assert.doesNotMatch(await zone(page).textContent(), /privée A/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("un refus tardif chez A ne change rien à la création en cours de B", async () => {
  const { page, context, erreurs } = await deux();
  try {
    await page.evaluate(() => { window.retenirEcritures = true; });
    await creer(page, "Création A");
    await valider(page).click();
    await page.evaluate(() => window.passer());
    await vu(page, "B");
    await creer(page, "Création B");
    await valider(page).click();
    await page.evaluate(() => window.ecrits[0].finir(true));
    await images(page);
    assert.equal(await valider(page).isDisabled(), true);
    assert.equal(await texte(feuille(page).locator("#oj-erreur")).catch(() => ""), "");
    await page.evaluate(() => window.ecrits[1].finir());
    await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille"));
    assert.equal(await nb(page, "mots"), 1);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("deux envois n'écrivent qu'une fois ; la mesure d'usage part une fois", async () => {
  const { page, context, erreurs } = await deux();
  try {
    await page.evaluate(() => { window.retenirEcritures = true; });
    await creer(page, "Création courante");
    await valider(page).click();
    await page.evaluate(() => document.querySelector("dialog form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    assert.equal(await nb(page, "ecrits"), 1);
    await page.evaluate(() => window.ecrits[0].finir());
    assert.match(await jusqua(zone(page), /Création courante/), /Création courante/);
    await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille"));
    assert.deepEqual(await page.evaluate(() => window.mesures.map((m) => ({ ...m, quoi: m.quoi.kind }))), [{ nom: "goal_created", quoi: "sessions", id: A }]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("un refus du serveur garde le brouillon, avec le droit et la version ; réessayer réussit", async () => {
  const { page, context, erreurs } = await deux();
  try {
    await page.locator(`[data-objectif="${GA}"]`).waitFor();
    // La page de l'objectif, sans quitter la page préparée : la même adresse, relue par un nouveau départ du script.
    await page.evaluate((id) => history.replaceState(null, "", `/objectifs?objectif=${id}`), GA);
    await page.addScriptTag({ path: ROOT + "/js/app/objectifs.js" });
    await page.locator("[data-menu]").first().click();
    await page.getByRole("radio", { name: "Modifier" }).click();
    await champ(page, "title").fill("Révision courante");
    await page.evaluate(() => { window.refus = true; });
    await valider(page).click();
    assert.match(await jusqua(feuille(page).locator("#oj-erreur"), /\S/), /\S/);
    assert.equal(await champ(page, "title").inputValue(), "Révision courante");
    assert.equal(await valider(page).isEnabled(), true);
    await page.evaluate(() => { window.refus = false; });
    await valider(page).click();
    await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille"));
    assert.match(await jusqua(page.locator("h1"), /Révision courante/), /Révision courante/);
    const ecrits = await page.evaluate(() => window.ecrits.map((w) => ({ id: w.id, genre: w.genre, filtres: w.filtres })));
    assert.equal(ecrits.length, 2);
    assert.deepEqual(ecrits[0], { id: A, genre: "update", filtres: { id: GA, user_id: A, revision: 1 } });
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une confirmation d'archivage ouverte par A n'archive rien chez B", async () => {
  const { page, context, erreurs } = await deux();
  try {
    await page.evaluate((id) => history.replaceState(null, "", `/objectifs?objectif=${id}`), GA);
    await page.addScriptTag({ path: ROOT + "/js/app/objectifs.js" });
    await page.locator("[data-menu]").first().click();
    await page.getByRole("radio", { name: "Archiver" }).click();
    await feuille(page).locator('[data-reponse="oui"]').waitFor();
    await page.evaluate(() => { window.vieux = document.querySelector('dialog [data-reponse="oui"]'); window.passer(); window.vieux.click(); });
    await images(page);
    assert.equal(await nb(page, "ecrits"), 0);
    assert.equal(await page.locator("dialog[open]").count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une réponse au nom d'un autre compte est une erreur : ni message de réussite, ni relecture, ni mesure", async () => {
  const { page, context, erreurs } = await deux();
  try {
    await page.evaluate(() => { window.retenirEcritures = true; });
    await creer(page, "Réponse étrangère");
    await valider(page).click();
    await page.evaluate(() => window.ecrits[0].finir(false, window.B));
    assert.match(await jusqua(feuille(page).locator("#oj-erreur"), /\S/), /\S/);
    assert.equal(await nb(page, "lectures"), 1);
    assert.deepEqual(await page.evaluate(() => [window.mots, window.mesures]), [[], []]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("la réponse d'une feuille déjà fermée ne ferme ni ne change la suivante", async () => {
  const { page, context, erreurs } = await deux();
  try {
    await page.evaluate(() => { window.retenirEcritures = true; });
    await creer(page, "Ancienne création");
    await valider(page).click();
    await feuille(page).locator("[data-fermer]").first().click();
    await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille"));
    await creer(page, "Nouveau brouillon");
    await champ(page, "title").focus();
    await page.evaluate(() => window.ecrits[0].finir());
    await images(page); await images(page);
    assert.equal(await champ(page, "title").inputValue(), "Nouveau brouillon");
    assert.equal(await focus(champ(page, "title")), true);
    assert.deepEqual(await page.evaluate(() => window.mots), []);
    assert.equal(await nb(page, "mesures"), 1);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

for (const width of [360, 1280]) for (const quoi of ["client", "epoque", "aller-retour"]) test(`la vraie lecture : ${quoi}, une réponse en retard n'est ni affichée ni gardée, même hors ligne (${width})`, async () => {
  const { page, context, erreurs } = await page0({ width });
  try {
    await page.evaluate(({ A, GA }) => {
      window.state.user.id = A; window.state.history = []; window.titanAccountTransition = { epoch: 10, active: false }; window.jobs = [];
      window.client = () => ({ from: () => { const q = { select: () => q, eq: () => q, order: () => q, limit: () => new Promise((r) => window.jobs.push(r)) }; return q; } });
      window.titanClient = window.client();
      window.ligne = (title) => ({ id: GA, user_id: A, title, metric: "sessions", target: 12, sport: null, start_date: "2026-01-01", end_date: "2027-01-01", revision: 1, archived_at: null });
    }, { A, GA });
    await page.addScriptTag({ path: ROOT + "/js/app/objectifs.js" });
    await page.waitForFunction(() => window.jobs.length === 1);
    await page.evaluate(({ quoi, A, B }) => {
      if (quoi === "client") window.titanClient = window.client();
      if (quoi === "epoque") window.titanAccountTransition.epoch++;
      if (quoi === "aller-retour") for (const id of [B, A]) {
        window.titanAccountTransition = { epoch: window.titanAccountTransition.epoch + 1, active: true };
        window.dispatchEvent(new Event("titan:account-changing"));
        window.state.user.id = id; window.titanAccountTransition.active = false;
        window.dispatchEvent(new Event("titan:account-changed"));
      }
      window.dispatchEvent(new Event("titan:history-updated"));
    }, { quoi, A, B });
    await page.waitForFunction(() => window.jobs.length === 2);
    await page.evaluate(() => window.jobs[1]({ data: [window.ligne("Objectif récent")] }));
    assert.match(await jusqua(zone(page), /récent/), /Objectif récent/);
    await page.evaluate(() => window.jobs[0]({ data: [window.ligne("Objectif obsolète")] }));
    await images(page);
    assert.deepEqual(await page.evaluate((id) => JSON.parse(localStorage.getItem("titan_goals_v1:" + id)).map((g) => g.title), A), ["Objectif récent"]);
    assert.deepEqual(await page.evaluate(async () => (await window.TitanData.goals()).map((g) => g.title)), ["Objectif récent"]);
    await context.setOffline(true);
    await page.evaluate(() => { window.titanAccountTransition.epoch++; window.dispatchEvent(new Event("titan:account-changing")); window.dispatchEvent(new Event("titan:account-changed")); });
    assert.match(await jusqua(zone(page), /récent/), /Objectif récent/);
    assert.doesNotMatch(await zone(page).textContent(), /obsolète/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
