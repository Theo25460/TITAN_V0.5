// F19 : le même pont, deux histoires. Une fois mon choix fait, jamais avant, je visite celui d'une personne de ma Cordée qui l'accepte, et je lui laisse un
// mot de la liste. Le serveur simulé applique la règle de la base (supabase/migrations/20270105350100_story_versions.sql) ; aucun hôte externe.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ouvrir, partie, carte, plein, demarrer, axe, feuille, refermee, changerDeCompte, Atlas, AUBE } from "./_atlas.mjs";
import { completer } from "./_completer.mjs";
import { region, STYLES } from "../../tools/atlas/robot.mjs";
demarrer();

/** Une partie où le pont vient d'être bâti (« cordes »), et la même juste avant. */
const TOUT = region(AUBE, { jours: () => 4 }, { ...STYLES.COMPLET, choix: 1 }).actions;
const rang = TOUT.findIndex((a, i) => "ouvrage.pont" in Atlas.faits(AUBE, partie(TOUT.slice(0, i + 1)).etat));
const APRES = TOUT.slice(0, rang + 1), AVANT = TOUT.slice(0, rang);
const LINA = { id: "22222222-2222-4222-8222-222222222222", nom: "Lina", montre: true, choix: { "ouvrage.pont": "pierre", "scene.roue": "ensemble" } };
const SAM = { id: "33333333-3333-4333-8333-333333333333", nom: "Sam", montre: true, choix: { "ouvrage.pont": "cordes" } };
const MALIK = { id: "44444444-4444-4444-8444-444444444444", nom: "Malik", montre: false, choix: { "ouvrage.pont": "bois" } };

/* Dans la page : la Cordée du compte. window.versionsSrv.poser(f) change ce que les autres ont fait. */
function serveurVersions(depart) {
  const s = { cordee: true, montre: false, membres: [], recus: [], mots: {}, appels: [], mode: "", ...depart }, D = window.TitanDeuxHistoires;
  window.versionsSrv = { get tout() { return s; }, poser: (f) => f(s) };
  const client = window.titanClient || window.initTitanSupabaseClient(), direct = client.rpc.bind(client);
  const voir = () => {
    const etat = window.atlasSrv.tout.etat, pack = window.TitanAtlasAube, forks = {};
    if (s.cordee) for (const f of D.bifurcations(pack)) {
      if (!D.choix(pack, etat, f)) continue; // rien, pas même une clé, avant mon choix
      const visits = s.membres.filter((m) => m.montre && m.choix[f]).map((m) => ({ who: { id: m.id, name: m.nom, me: false }, choice: m.choix[f], word: s.mots[`${m.id} ${f}`] || null }));
      const words = s.montre ? s.recus.filter((x) => x.f === f).map((x) => ({ who: { id: x.id, name: x.nom, me: false }, word: x.mot })) : [];
      if (visits.length || words.length) forks[f] = { visits, words };
    }
    return { crew: s.cordee, shows: s.montre, forks };
  };
  const jouer = (nom, p) => {
    s.appels.push([nom, p]);
    if (s.mode === "absente") return { data: null, error: { code: "PGRST202", message: "Could not find the function" } };
    if (s.mode === "echec") throw new TypeError("Failed to fetch");
    if (nom === "titan_story_show_v1") { s.montre = p.p_on; if (!p.p_on) s.recus = []; }
    if (nom === "titan_story_word_v1") {
      const m = s.membres.find((x) => x.id === p.p_host);
      if (!p.p_word) delete s.mots[`${p.p_host} ${p.p_fork}`];
      else if (!s.cordee || !m?.montre || !m.choix[p.p_fork]) return { data: null, error: { code: "22023", message: "STORY_GONE" } };
      else s.mots[`${p.p_host} ${p.p_fork}`] = p.p_word;
    }
    return { data: voir(), error: null };
  };
  client.rpc = (nom, p) => {
    if (!nom.startsWith("titan_story_")) return direct(nom, p);
    const r = (async () => jouer(nom, structuredClone(p)))(), q = { setHeader: () => q, then: (oui, non) => r.then(oui, non), catch: (non) => r.catch(non) };
    return q;
  };
}
const jouer = async ({ actions = APRES, elan = 20, versions = {}, drapeau = true, nom = "regulier", chemin = "/adventure", ...reste } = {}) => {
  const f = await ouvrir(nom, null, { ...reste, depart: partie(actions, { elan }), changer: (d) => {
    const ouvre = { "screens.cordee_commune": true, ...(drapeau ? { "screens.deux_histoires": true } : {}) };
    Object.assign(d.flags, ouvre); Object.assign(d.rpc.titan_feature_flags_v1.flags, ouvre);
    Object.assign(d.rpc, { titan_crew_v1: { crew: null, built: [], invites: [], duo: null, monday: "2026-12-21" }, titan_friend_cairns_v1: [], titan_cairn_word_v1: { ok: true } });
  } });
  f.page.setDefaultTimeout(10000);
  await f.context.route((url) => url.pathname === "/js/core/deux-histoires.js", (route) => completer(route, `;(${serveurVersions.toString()})(${JSON.stringify(versions)});`));
  if (chemin) { await f.aller(chemin); await carte(f.page); }
  return f;
};
const ligne = (page) => page.locator('[data-at-feuille] [data-at="versions"]');
const appels = (page, nom) => page.evaluate((n) => window.versionsSrv.tout.appels.filter(([x]) => x === n).map(([, p]) => p), nom);
const lues = (page) => page.waitForFunction(() => window.versionsSrv?.tout.appels.some(([n]) => n === "titan_story_versions_v1"));
/** Ouvre la visite du lieu où l'on est, et attend la réponse du serveur. */
const visiter = async (page) => { await ligne(page).click(); const d = plein(page, "versions"); await d.locator("[data-qui] [role=radio], [data-rien], [data-reseau]").first().waitFor(); return d; };
const pieces = (d) => d.locator('.at-pieces > img:not([data-part])').evaluateAll((l) => l.map((i) => i.dataset.piece));

test("un choix différent : je le vois à la même place, avec ses textes, et je reviens chez moi", async () => {
  const f = await jouer({ versions: { membres: [SAM, LINA, MALIK] } }), { page } = f;
  try {
    await ligne(page).waitFor();
    assert.match(await ligne(page).innerText(), /Sam et Lina/);
    assert.doesNotMatch(await page.locator("body").innerText(), /Malik/, "personne n'apprend que Malik n'a pas donné son accord");
    const d = await visiter(page);
    // Une version différente s'ouvre d'abord : c'est elle qui raconte autre chose.
    assert.equal(await d.getByRole("radio", { name: "Lina" }).getAttribute("aria-checked"), "true");
    const version = d.locator("[data-version]");
    assert.match(await version.innerText(), /En pierre/); assert.match(await version.innerText(), /Chez toi\s: «\sEn cordes\s»/);
    assert.match(await version.innerText(), /Ce que voit Lina/i); assert.match(await version.innerText(), /Trois arches de pierre/); assert.match(await version.innerText(), /Osmin/);
    assert.ok((await pieces(d)).includes("pont-r") && !(await pieces(d)).includes("pont-cordes"), "la carte montre le pont de pierre");
    await axe(page, "la version de Lina");
    await d.getByRole("radio", { name: "Toi" }).click();
    assert.match(await version.innerText(), /En cordes[\s\S]*Ton choix/);
    await page.waitForFunction(() => !document.querySelector("dialog.at-plein .at-pieces > [data-part]"));
    assert.ok((await pieces(d)).includes("pont-cordes"));
    await axe(page, "ma version");
    assert.doesNotMatch(await d.innerText(), /Malik/);
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("le même choix se dit simplement, sans compte ni score", async () => {
  const f = await jouer({ versions: { membres: [SAM] } }), { page } = f;
  try {
    const d = await visiter(page);
    assert.match(await d.innerText(), /En cordes[\s\S]*Le même choix que toi/);
    assert.doesNotMatch(await d.innerText(), /\d/);
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("avant mon choix : aucune ligne, aucune lecture, et la réponse du serveur ne contient rien ; mon choix fait, la visite s'ouvre", async () => {
  const f = await jouer({ actions: AVANT, versions: { membres: [LINA] } }), { page } = f;
  try {
    await page.waitForFunction(() => window.TitanAtlasVersions);
    assert.equal(await ligne(page).count(), 0);
    assert.doesNotMatch(await page.locator("body").innerText(), /Lina|chez ta Cordée/);
    assert.deepEqual((await page.evaluate(async () => (await window.titanClient.rpc("titan_story_versions_v1", { p_region: "aube" })).data)).forks, {});
    await page.evaluate(() => { window.versionsSrv.tout.appels.length = 0; });
    await page.evaluate((a) => window.TitanAtlasEtat.agir(a), TOUT[rang]);
    await ligne(page).waitFor();
    assert.match(await ligne(page).innerText(), /Lina/);
    assert.equal((await appels(page, "titan_story_versions_v1")).length, 1, "un choix de plus : une seule lecture");
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("un mot de la liste se laisse, se change et se retire ; aucun texte libre", async () => {
  const f = await jouer({ versions: { membres: [LINA] } }), { page } = f;
  try {
    const d = await visiter(page), rangee = d.locator("[data-mot]");
    assert.match(await d.innerText(), /Lina ne voit pas ta visite\. Un mot porte ton nom\./);
    await rangee.click();
    const mots = page.getByRole("dialog", { name: "Laisser un mot à Lina" });
    await mots.waitFor();
    assert.equal(await mots.locator("input, textarea").count(), 0);
    assert.equal(await mots.getByRole("radio").count(), 7);
    await mots.getByText("Belle histoire", { exact: true }).click();
    await rangee.filter({ hasText: "Belle histoire" }).waitFor();
    assert.deepEqual(await appels(page, "titan_story_word_v1"), [{ p_region: "aube", p_fork: "ouvrage.pont", p_host: LINA.id, p_word: "belle_histoire" }]);
    assert.equal(await d.getByRole("radio", { name: "Lina" }).getAttribute("aria-checked"), "true", "je reste chez Lina");
    await rangee.click(); await mots.waitFor();
    await mots.getByText("Aucun mot", { exact: true }).click();
    await rangee.filter({ hasText: "Aucun mot" }).waitFor();
    assert.equal((await appels(page, "titan_story_word_v1"))[1].p_word, "");
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("l'accord est fermé par défaut, se donne et se reprend en un geste ; mes mots reçus partent avec lui", async () => {
  const f = await jouer({ versions: { membres: [], recus: [{ id: LINA.id, nom: "Lina", f: "ouvrage.pont", mot: "bien_ici" }] } }), { page } = f;
  try {
    const d = await visiter(page), accord = d.getByRole("switch", { name: /Montrer mes choix à ma Cordée/ });
    assert.match(await d.innerText(), /Aucune autre version à visiter pour l’instant/);
    assert.equal(await accord.isChecked(), false);
    assert.match(await d.innerText(), /Personne ne voit un choix avant d’avoir fait le sien[\s\S]*rejoint la Cordée[\s\S]*Tu arrêtes quand tu veux/);
    await accord.click();
    await d.locator("[data-recu]").waitFor();
    assert.match(await d.locator("[data-recu]").innerText(), /Lina\s: «\sOn est bien ici\s»/);
    assert.equal(await accord.isChecked(), true);
    await axe(page, "mon accord et les mots reçus");
    await accord.click();
    await d.locator("[data-recu]").waitFor({ state: "detached" });
    assert.deepEqual(await appels(page, "titan_story_show_v1"), [{ p_on: true, p_region: "aube" }, { p_on: false, p_region: "aube" }]);
    // Le serveur ne répond pas : l'interrupteur revient à sa place, et l'écran le dit.
    await page.evaluate(() => window.versionsSrv.poser((s) => { s.mode = "echec"; }));
    await accord.click();
    await page.getByText("Rien n’a changé. Réessaie dans un instant.").waitFor();
    assert.equal(await accord.isChecked(), false);
    await d.getByRole("button", { name: "Fermer" }).click();
    await refermee(page);
    // Le même interrupteur est dans l'Histoire.
    await page.evaluate(() => { window.versionsSrv.poser((s) => { s.mode = ""; }); location.hash = "#carnet"; });
    await page.evaluate(() => { location.hash = "#histoire"; });
    const la = page.locator(".at-histoire").getByRole("switch", { name: /Montrer mes choix à ma Cordée/ });
    await la.click();
    await page.getByText("Ta Cordée peut visiter tes choix.").waitFor();
    assert.equal(await la.isChecked(), true);
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("sans nom choisi : montrer ses choix ou laisser un mot le demande d'abord ; refermer n'envoie rien, reprendre son accord ne demande rien", async () => {
  const f = await jouer({ versions: { membres: [LINA] } }), { page } = f;
  try {
    await page.evaluate(() => { window.state.user.name = "Athlète"; });
    const d = await visiter(page), nom = page.getByRole("dialog", { name: "Choisir ton nom" }), envois = () => page.evaluate(() => window.versionsSrv.tout.appels.filter(([n]) => n !== "titan_story_versions_v1").length);
    await d.locator("[data-mot]").click();
    await page.getByRole("dialog", { name: "Laisser un mot à Lina" }).getByText("Belle vue", { exact: true }).click();
    await nom.waitFor(); await page.keyboard.press("Escape"); await nom.waitFor({ state: "detached" });
    assert.equal(await envois(), 0);
    await d.getByRole("radio", { name: "Toi" }).click();
    const accord = d.getByRole("switch");
    await accord.click(); await nom.waitFor(); await page.keyboard.press("Escape"); await nom.waitFor({ state: "detached" });
    assert.equal(await accord.isChecked(), false); assert.equal(await envois(), 0);
    await accord.click(); await nom.getByRole("button", { name: "Plus tard" }).click();
    await page.waitForFunction(() => window.versionsSrv.tout.montre);
    await accord.click();
    await page.waitForFunction(() => !window.versionsSrv.tout.montre);
    assert.equal(await nom.count(), 0);
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("une personne part, ou reprend son accord : sa version disparaît à l'ouverture, et pendant la visite", async () => {
  const f = await jouer({ versions: { membres: [LINA, SAM] } }), { page } = f;
  try {
    await ligne(page).filter({ hasText: "Lina" }).waitFor();
    await page.evaluate((id) => window.versionsSrv.poser((s) => { s.membres = s.membres.filter((m) => m.id !== id); }), LINA.id); // Lina quitte la Cordée
    const d = await visiter(page);
    assert.equal(await d.getByRole("radio", { name: "Lina" }).count(), 0);
    assert.equal(await d.getByRole("radio", { name: "Sam" }).count(), 1);
    await page.evaluate(() => window.versionsSrv.poser((s) => { s.membres[0].montre = false; })); // Sam reprend son accord pendant que je regarde
    await d.locator("[data-mot]").click();
    await page.getByRole("dialog", { name: "Laisser un mot à Sam" }).getByText("Bonne route", { exact: true }).click();
    await page.getByText("Cette version n’est plus là.").waitFor();
    await d.locator("[data-rien]").waitFor();
    assert.doesNotMatch(await d.innerText(), /Sam/);
    await d.getByRole("button", { name: "Fermer" }).click();
    await refermee(page);
    assert.doesNotMatch(await ligne(page).innerText(), /Lina|Sam/);
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("sans réseau : ma version seule, une phrase, et rien des autres", async () => {
  const f = await jouer({ versions: { membres: [LINA] } }), { page } = f;
  try {
    await ligne(page).waitFor();
    await f.context.setOffline(true);
    const d = await visiter(page);
    assert.match(await d.innerText(), /En cordes[\s\S]*Il faut du réseau pour visiter/);
    assert.equal(await d.getByRole("radio").count(), 0); assert.equal(await d.getByRole("switch").count(), 0);
    assert.doesNotMatch(await d.innerText(), /Lina/);
    const garde = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
    assert.doesNotMatch(garde, /belle_histoire|"shows"|En pierre/, "rien des versions n'est gardé sur l'appareil");
  } finally { await f.context.close(); }
});

test("drapeau fermé, serveur sans la migration, sans Cordée, sans compte, autre compte : l'Atlas d'avant", async () => {
  for (const [cas, options, lit] of [
    ["drapeau fermé", { drapeau: false }, false], ["sans la migration", { versions: { mode: "absente", membres: [LINA] } }, true], ["sans Cordée", { versions: { cordee: false, membres: [LINA] } }, true],
  ]) {
    const f = await jouer(options), { page } = f;
    try {
      if (lit) await lues(page);
      else assert.equal(await page.evaluate(() => typeof window.TitanAtlasVersions), "undefined", "aucun fichier de plus");
      assert.equal(await ligne(page).count(), 0, cas);
      await page.evaluate(() => { location.hash = "#histoire"; });
      await page.locator(".at-histoire").waitFor();
      assert.equal(await page.locator("[data-versions]").count(), 0, cas);
      assert.deepEqual(f.erreurs, [], cas);
    } finally { await f.context.close(); }
  }
  // Sans compte, l'histoire se joue sur l'appareil : rien ne part, rien ne se propose, même si l'appareil croit le drapeau ouvert.
  const seul = await jouer({ nom: null, chemin: null });
  await seul.context.addInitScript(() => localStorage.setItem("titan_flags_v1:anon", JSON.stringify({ at: Date.now(), flags: { "screens.atlas": true, "screens.cordee_commune": true, "screens.deux_histoires": true } })));
  try {
    await seul.aller("/adventure"); await carte(seul.page);
    await seul.page.waitForFunction(() => window.TitanAtlasVersions);
    // Un pont bâti sans compte : le choix est là, et pourtant rien n'est demandé.
    await seul.page.evaluate(() => {
      const E = window.TitanAtlasEtat, v = E.vue(), etat = window.TitanDeuxHistoires.avec(v.pack, v.etat, "ouvrage.pont", "cordes");
      window.TitanAtlasEtat = { ...E, vue: () => ({ ...v, etat, base: { ...v.base, etat } }) };
      window.dispatchEvent(new CustomEvent("titan:atlas-updated"));
      return window.TitanAtlasVersions.lire();
    });
    assert.deepEqual(await appels(seul.page, "titan_story_versions_v1"), []);
    assert.equal(await ligne(seul.page).count(), 0);
    assert.deepEqual(seul.erreurs, []);
  } finally { await seul.context.close(); }
  const f = await jouer({ versions: { membres: [LINA] } }), { page } = f;
  try {
    const d = await visiter(page);
    await changerDeCompte(page, "99999999-9999-4999-8999-999999999999");
    await d.waitFor({ state: "detached" });
    assert.doesNotMatch(await page.locator("body").innerText(), /Lina/, "l'autre compte ne lit rien du premier");
  } finally { await f.context.close(); }
});
