// N8 : ce qu'on fait dans la Cordée et dans le Fil, puis ce qui arrive en retard ou manque. Réseau coupé, serveur simulé qui a de la mémoire.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, envoye, fautes, fermee, fermerTout, feuille, lit, MECHANT, nombre, plat, releve } from "./_communaute.mjs";
import { LINA, NOE, SACHA, TROIS_AMIS, commune, cordee, ouvrage, partages } from "./_commune.mjs";
demarrer();

const finir = async (f) => { assert.deepEqual(f.erreurs, []); await f.context.close(); };
const contenu = (page) => page.locator("#communaute");
const texte = async (page) => plat(await contenu(page).innerText());
const clic = (page, nom, role = "button") => page.getByRole(role, { name: nom, exact: typeof nom === "string" }).first().click();
/** L'écran a ses fichiers et la réponse du serveur. */
const la = (page) => page.waitForFunction(() => window.TitanProfilSportif && window.TitanCommune.lue() && document.querySelector("#communaute")?.getAttribute("aria-busy") === "false");
const ouvrir = async (...a) => { const f = await commune(...a); await la(f.page); return f; };

test("aider autrement : une pause, l'inscription, le décor et le feu se font sans séance", async () => {
  const f = await ouvrir("/social?vue=equipe"), { page } = f;
  await clic(page, "Aider autrement");
  await clic(page, "2 semaines");
  assert.deepEqual(await envoye(page, "titan_crew_act_v1"), { p_action: "pause", p: { weeks: 2 } });
  await lit(page, "dialog[open]", /Tu te reposes jusqu’au|Pause jusqu’au|En pause jusqu’au/);
  await clic(page, /Le feu/);
  assert.equal((await envoye(page, "titan_crew_act_v1", 2)).p_action, "feu");
  await clic(page, /L’inscription/);
  await page.locator("#cv-inscription").fill("Trois jours de vent");
  await clic(page, "Graver");
  assert.deepEqual((await envoye(page, "titan_crew_act_v1", 3)).p, { text: "Trois jours de vent" });
  await fermerTout(page);
  await lit(page, "#communaute", /« Trois jours de vent »/);
  await clic(page, /Reprendre/);
  assert.deepEqual((await envoye(page, "titan_crew_act_v1", 4)).p, { weeks: 0 });
  await finir(f);
});

test("sous une séance : répondre, encourager, proposer une séance ; une réponse se signale", async () => {
  const f = await ouvrir(), { page } = f;
  const actions = await page.locator('[data-partage="p1"] .cv-action').allInnerTexts();
  assert.deepEqual(actions.map((x) => plat(x).split(",")[0].trim()), ["Répondre", "Encourager", "Proposer une séance"]);
  await clic(page, /^Répondre ?, Course/);
  await page.locator("#cv-reponse").fill("Tu repars quand ?");
  await clic(page, "Envoyer");
  assert.deepEqual(await envoye(page, "titan_reply_v1"), { p_moment: "p1", p_body: "Tu repars quand ?", p_delete: null });
  await fermee(page);
  await lit(page, '[data-partage="p1"]', /Tu repars quand \?/);
  await clic(page, /^Encourager/);
  await lit(page, '[data-partage="p1"]', /Encourager, 3|3/);
  await clic(page, /^Proposer une séance/);
  await clic(page, "Proposer");
  const { p_action, p } = await envoye(page, "titan_proposal_v1");
  assert.equal(p_action, "send"); assert.equal(p.sport, "running"); assert.equal(p.minutes, 60);
  await fermee(page);
  await page.locator('[data-partage="p1"] .cv-reponse button').first().click();
  assert.match(plat(await feuille(page).innerText()), /Cette réponse|Signaler/);
  await fermerTout(page);
  await finir(f);
});

test("« Voir la suite » montre la suite sans perdre la place, et s'arrête à la fin", async () => {
  const moments = Array.from({ length: 13 }, (_, i) => ({ ...partages()[2], id: `s${i}`, title: `Séance ${i}`, created_at: new Date(Date.now() - (i + 1) * 3600000).toISOString() }));
  // Des amis qui ne montrent pas leur semaine : seule la sortie est au-dessus (avec la semaine aussi : SEM-16).
  const f = await ouvrir("/social", { amis: TROIS_AMIS.map((x) => ({ ...x, week_days: null, last_active: null })), modele: { moments } }), { page } = f;
  assert.equal(await page.locator("[data-partage]").count(), 2, "une sortie est au-dessus");
  await page.locator('[data-geste="fil-suite"]').evaluate((b) => b.click());
  assert.equal(await page.locator("[data-partage]").count(), 10);
  assert.equal(await page.evaluate(() => document.activeElement.closest("[data-partage]")?.dataset.partage), "s2");
  await page.locator('[data-geste="fil-suite"]').evaluate((b) => b.click());
  await page.waitForFunction(() => document.querySelectorAll("[data-partage]").length === 13);
  assert.equal(await page.getByRole("button", { name: "Voir la suite" }).count(), 0);
  await finir(f);
});

test("les drapeaux arrivent après l'écran : l'ancien écran laisse la place une fois, sans erreur ni double titre", async () => {
  const f = await commune("/social?vue=clubs", { drapeauxTardifs: true }), { page } = f;
  assert.equal(await nombre(page, "^titan_crew_v1$"), 0, "rien n'est demandé tant que le drapeau n'est pas connu");
  await page.evaluate(() => window.laisserPasser());
  await la(page);
  await lit(page, "#communaute", /Cordée du lac 4 personnes/);
  assert.doesNotMatch(await texte(page), /Ton équipe/);
  assert.equal(await page.locator('[data-ancre="guilde"]').count(), 1);
  await finir(f);
});

test("un serveur sans la migration : l'écran d'avant reste entier, avec ses propres lectures", async () => {
  const absent = ["titan_crew_v1", "titan_feed_v1", "titan_outings_v1", "titan_proposals_v1", "titan_defis_v1", "titan_regularity_v1", "titan_sport_profile_v1", "titan_notice_prefs_v1", "titan_club_refuge_v1"];
  const f = await commune("/social?vue=clubs", { absent }), { page } = f;
  await lit(page, "#communaute", /Ton équipe/);
  assert.doesNotMatch(await texte(page), /Ta Cordée/);
  await clic(page, "Défis", "link");
  await lit(page, "#communaute", /Lancer un défi/);
  assert.doesNotMatch(await texte(page), /chacun son versant/);
  await clic(page, "Fil", "link");
  await page.waitForFunction(() => document.querySelector("#communaute")?.getAttribute("aria-busy") === "false");
  assert.equal(await page.locator(".cv-haut").count(), 0);
  await finir(f);
});

test("le drapeau fermé : aucun fichier, aucun appel de la Cordée", async () => {
  const f = await commune("/social", { drapeaux: { "screens.cordee_commune": false } }), { page } = f;
  await page.waitForFunction(() => document.querySelector("#communaute")?.getAttribute("aria-busy") === "false");
  assert.equal(await page.evaluate(() => Boolean(window.TitanCommune || window.TitanCordeeCommune)), false);
  assert.equal(await nombre(page, "^titan_(crew|feed|outing|proposal|defi|regularity|notice|sport_profile)"), 0);
  await finir(f);
});

test("un changement de compte efface tout, même une réponse en route", async () => {
  const f = await ouvrir("/social?vue=equipe"), { page } = f;
  await page.evaluate(() => {
    const vraie = window.reponses.titan_crew_v1;
    window.reponses.titan_crew_v1 = () => new Promise((ok) => { window.rendreCordee = () => ok(vraie()); });
    void window.TitanCommune.relire();
  });
  await page.waitForFunction(() => window.rendreCordee);
  await page.evaluate(() => {
    const t = window.titanAccountTransition; t.epoch += 1;
    window.state.user = { ...window.state.user, id: "autre-compte" };
    window.dispatchEvent(new CustomEvent("titan:account-changed"));
    window.rendreCordee();
  });
  await page.waitForFunction(() => !/Cordée du lac|Lina Moreau|Montée pierre/.test(document.querySelector("#contenu").innerText));
  assert.equal(await page.evaluate(() => window.TitanCommune.cordee()), null);
  await finir(f);
});

test("un nom, un message ou une inscription ne devient jamais du code", async () => {
  const c = cordee({ name: MECHANT, work: ouvrage({ inscription: MECHANT }), messages: [{ id: "m1", at: new Date().toISOString(), text: MECHANT, who: { id: LINA, name: MECHANT, me: false } }] });
  c.members[1].name = MECHANT;
  const moments = [{ ...partages()[0], title: MECHANT, replies: [{ id: "r1", text: MECHANT, at: new Date().toISOString(), who: { id: NOE, name: MECHANT, me: false } }] }];
  for (const ou of ["/social", "/social?vue=clubs", "/social?vue=equipe", "/social?vue=equipe&id=discussion"]) {
    const f = await ouvrir(ou, { modele: { crew: c, moments } });
    assert.equal(await f.page.evaluate(() => window.pwned), undefined, ou);
    assert.match(await f.page.locator("#contenu").innerText(), /onerror/, ou);
    await finir(f);
  }
});

test("la chronique garde l'ouvrage fini, son inscription et les noms ; le groupe se règle et se quitte", async () => {
  const f = await ouvrir("/social?vue=equipe"), { page } = f;
  await clic(page, /Votre chronique/);
  assert.match(plat(await feuille(page).innerText()), /Le four à pain « Le premier pain était brûlé » Lina, Noé et toi/);
  await fermerTout(page);
  await clic(page, "Réglages de la Cordée");
  assert.match(plat(await feuille(page).innerText()), /G-LAC7/);
  await clic(page, /Quitter la Cordée/);
  await feuille(page).getByRole("button", { name: /Quitter/ }).click();
  await envoye(page, "titan_leave_guild");
  await lit(page, "#communaute", /Former une Cordée/);
  await fermerTout(page);
  await finir(f);
});

test("sur un ordinateur : l'image et les amis tiennent côte à côte, sans débord ni faute d'accessibilité", async () => {
  for (const ou of ["/social", "/social?vue=equipe", "/social?vue=defis"]) {
    const f = await ouvrir(ou, { width: 1280, height: 900 }), { page } = f;
    assert.ok((await releve(page)).large <= 0, ou);
    if (/equipe/.test(ou)) {
      await Promise.all([page.locator(".cv-vue").waitFor(), page.locator("text=Tes amis").first().waitFor()]);
      const [a, b] = await Promise.all([page.locator(".cv-vue").boundingBox(), page.locator("text=Tes amis").first().boundingBox()]);
      assert.ok(a.x + a.width <= b.x, "l'image ne passe pas sous la colonne des amis");
    }
    assert.deepEqual(await fautes(page), [], ou);
    await finir(f);
  }
});

test("les anciennes routes vont à leur fin ; quand l'une se termine, on n'en propose pas une nouvelle : l'ouvrage prend la suite", async () => {
  const finie = { id: "k1", title: "Les crêtes de l’Aube", route: "aube", pace: "soutenue", startsAt: "2026-12-01T08:00:00Z", endsAt: "2026-12-15T08:00:00Z", days: 14, status: "summited", summitedAt: "2026-12-15T08:00:00Z", mine: true, myStatus: "joined", share: 10, cap: 15, target: 40, longueurs: 34,
    variety: 6, total: 40, percent: 100, camps: 4, families: ["technique"], joined: 2, title_key: "cordee:aube", earned: true, kept: 0, needs: 2, contributors: 2, me: { pitches: 12, counted: 12, days: 8, families: ["endurance"], strand: true }, relay: null, follows: null, story: [{ kind: "formed", at: "2026-12-01T08:00:00Z", members: 2 }],
    members: [{ id: "moi", name: "Moi", status: "joined", me: true, pitches: 12, strand: true, families: ["endurance"] }], suite: { closesAt: "2027-01-12T08:00:00Z", can: ["propose"], group: 2, waiting: 0, choice: false, previous: { route: "aube", pace: "soutenue", days: 14, summited: true }, proposals: [], hint: "propose" } };
  for (const [ouverte, n] of [[false, 1], [true, 0]]) {
    const f = await commune("/social?vue=cordee&id=k1", { drapeaux: { "screens.cordee": true, "screens.cordee_suite": true, "screens.cordee_commune": ouverte }, changer: (d) => { d.rpc.titan_cordees_v1 = { cordees: [finie], titles: [] }; } }), { page } = f;
    await page.locator('[data-geste="cordee-histoire"]').waitFor();
    if (ouverte) await page.waitForFunction(() => window.TitanProfilSportif && window.TitanCommune.ouverte());
    await page.waitForFunction((n) => document.querySelectorAll('[data-geste="cordee-proposer"]').length === n, n);
    await finir(f);
  }
});

test("bloquer quelqu'un retire tout de suite ses partages, même ceux des pages déjà ouvertes", async () => {
  const jour = (n) => new Date(Date.now() - n * 86400000).toISOString();
  const deux = [["a", SACHA, "Sacha Roux"], ["b", LINA, "Lina Moreau"]], moments = Array.from({ length: 12 }, (_, i) => { const [, id, name] = deux[i % 2]; return { id: `s${i}`, kind: "session", sport: "running", title: `Course ${i + 1}`, detail: "", created_at: jour(i + 1), mine: false, author: { id, name }, cheers: 0, cheered: false, replies: [] }; });
  const f = await ouvrir("/social", { modele: { moments, parPage: 5, outings: [] } }), page = f.page;
  await page.evaluate((id) => { window.reponses.titan_block_user = () => { window.modele.moments = window.modele.moments.filter((m) => m.author.id !== id); return true; }; }, SACHA);
  await page.locator('[data-geste="fil-suite"]').evaluate((b) => b.click());
  await page.locator('[data-geste="fil-suite"]').evaluate((b) => b.click());
  await page.locator('[data-partage="s8"]').waitFor();
  await page.locator('[data-partage="s8"] .cm-qui').click();
  await page.locator('dialog[open] [data-geste="bloquer"]').click();
  await page.locator("dialog[open]").last().getByRole("button", { name: "Bloquer", exact: true }).last().click();
  await page.locator('[data-partage="s0"]').waitFor({ state: "detached" });
  assert.equal(await page.locator("#communaute").getByText("Sacha Roux").count(), 0);
  assert.ok(await page.locator('[data-partage="s1"]').count());
  await finir(f);
});
