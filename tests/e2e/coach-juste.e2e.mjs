// F3, « Le coach voit juste » : trente sportifs, un lundi à 8 h, deux séances le même jour, un appareil neuf, un message qui attend.
// Comptes de démonstration, drapeaux de la production, réseau coupé, serveur simulé. Le jour de l'essai est fixé : l'écran en dépend.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, ouvrir as ouvrirPage } from "./_progres.mjs";
import { audit, lu, tient, trente } from "./_coaching.mjs";
demarrer();
/** Un état qui ne vient pas en dix secondes ne viendra plus : l'essai le dit sans attendre davantage. */
const ouvrir = async (...a) => { const o = await ouvrirPage(...a); o.page.setDefaultTimeout(10000); return o; };
const JEUDI = new Date("2027-01-14T10:00:00Z"), LUNDI = new Date("2027-01-18T07:00:00Z"); // lundi, 8 h à Paris
const TAILLES = [[390, 844], [1440, 900]];
const lignes = (page) => page.locator("[data-co-tableau] [data-sportif]").evaluateAll((l) => l.map((x) => [x.querySelector(".t-ligne").textContent, x.dataset.action]));
const cinqLus = (page) => page.waitForFunction(() => document.querySelectorAll("[data-co-tableau] [data-sportif]").length === 5 && !document.querySelector("[data-co-tableau] .co-attend"));

for (const [width, height] of TAILLES) test(`trente sportifs à ${width} px : le message, puis les absents, sans avoir lu les trente`, async () => {
  const { page, context, erreurs } = await ouvrir("coach", "/coaching?vue=coach", { width, height, now: JEUDI, changer: (d) => { trente(d, JEUDI); } });
  try {
    await cinqLus(page);
    assert.deepEqual((await lignes(page)).slice(0, 5), [["Inès", "repondre"], ["Omar", "nouvelles"], ["Xavier", "nouvelles"], ["Yanis", "nouvelles"], ["Karim", "proposer"]]);
    assert.equal(await page.evaluate(() => window.__connected.rpcCalls.filter(([, a]) => a?.p_action === "sessions").length), 5, "cinq sportifs lus en détail, pas trente");
    assert.match(await lu(page.locator('[data-sportif]').filter({ hasText: "Karim" })), width < 1100 ? /A refusé « Fractionné 10 × 300 m »/ : /1 refusée/);
    assert.equal(await tient(page), true);
    await audit(page, "main");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("sans la lecture légère (migration pas encore appliquée), l'ordre d'avant reste, rien ne casse, et le serveur n'est pas redemandé", async () => {
  const { page, context, erreurs } = await ouvrir("coach", "/coaching?vue=coach", { width: 1440, height: 900, now: JEUDI, changer: (d) => { trente(d, JEUDI, { leger: false }); } });
  try {
    await cinqLus(page);
    assert.deepEqual((await lignes(page)).map(([nom]) => nom), ["Inès", "Karim", "Alix", "Bruno", "Camille"]);
    await page.evaluate(() => dispatchEvent(new Event("online")));
    await page.waitForFunction(() => window.__connected.rpcCalls.filter(([n]) => n === "titan_coach_unread_v1").length === 2);
    await cinqLus(page);
    assert.equal(await page.evaluate(() => window.__connected.rpcCalls.filter(([n]) => n === "titan_coach_last_sessions_v1").length), 1);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("lundi à 8 h : la semaine passée se lit, prévu et fait ; mercredi, la semaine en cours revient", async () => {
  for (const [width, height] of TAILLES) {
    const { page, context, erreurs } = await ouvrir("coach", "/coaching?vue=coach", { width, height, now: LUNDI, changer: (d) => { trente(d, LUNDI); } });
    try {
      await cinqLus(page);
      const ines = page.locator("[data-co-tableau] [data-sportif]").filter({ hasText: "Karim" });
      if (width < 1100) await page.locator("[data-suite-sportifs]").click();
      else {
        assert.deepEqual((await page.locator("[data-co-tableau] thead th").allInnerTexts()).slice(2, 4), ["Semaine passée", "Prévu"]);
        assert.match(await lu(ines), /1 h 40\s+2 faites sur 3/);
      }
      if (width < 1100) await page.locator("[data-co-tableau] .t-secondaire").filter({ hasText: /la semaine passée, 2 faites sur 3/ }).first().waitFor();
      // La page d'un sportif dit la même chose.
      await ines.locator("a").first().click();
      await page.locator("[data-semaine] .co-chiffres").waitFor();
      assert.match(await lu(page.locator("[data-semaine] .co-chiffres")), /Semaine passée\s+1 h 40\s+Prévu\s+2 faites sur 3, 1 refusée/);
      assert.equal(await tient(page), true);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
  const mercredi = new Date(LUNDI.getTime() + 2 * 86400000), b = await ouvrir("coach", "/coaching?vue=coach", { width: 1440, height: 900, now: mercredi, changer: (d) => { trente(d, mercredi); } });
  try {
    await cinqLus(b.page);
    assert.deepEqual((await b.page.locator("[data-co-tableau] thead th").allInnerTexts()).slice(2, 4), ["Cette semaine", "Prévu"]);
  } finally { await b.context.close(); }
});

/* ---------- Le planning de l'athlète : la séance du coach garde son titre et ses consignes ---------- */
const COTES = { id: "00000000-0000-4000-8000-00000000f301", title: "Côtes courtes", sport: "running", planned_date: "2027-01-15", created_at: JEUDI.toISOString(), revision: 1, instructions: "6 × 1 min en côte\nRetour en marchant" };
/** Le régulier, un coach, et la séance « Côtes courtes » demain, à l'état donné. */
function duCoach(d, plus = {}) {
  const lien = d.rpc.titan_coach_portal.cases.snapshot.links.find((l) => l.athlete_id === d.owner);
  d.rpc.titan_coach_portal.cases.assignments.cases[lien.id] = { revision: lien.revision, total: 1, rows: [{ status: "accepted", ...COTES, ...plus }] };
  d.rpc.titan_coach_portal.cases.assignment_status = { ok: true };
  return lien;
}
/** La séance que la personne s'était prévue le même jour. */
const mienne = (page, chaque = false) => page.evaluate(({ jour, chaque }) => {
  const r = window.TitanPrevision.prevoir(window.state.user.schedule || {}, { jour, sport: "running", minutes: 45, note: "Footing", chaque, remplacer: chaque }, { today: window.TitanFormat.dateKey(new Date()) });
  window.TitanData.scenarioSave(r.schedule);
}, { jour: COTES.planned_date, chaque });
const prevues = (page, jour = COTES.planned_date) => page.evaluate((jour) => window.TitanPrevision.semaine(window.TitanData.weekPlan(new Date(`${jour}T12:00:00`)), [], { today: window.TitanFormat.dateKey(new Date()), zone: null }).jours.find((j) => j.jour === jour).prevues.filter((p) => p.sport === "running").map((p) => p.note), jour);

for (const [reponse, attendu, dit] of [["garder", ["Côtes courtes", "Footing"], /Séance prévue vendredi 15\sjanvier/], ["remplacer", ["Côtes courtes"], /«\sCôtes courtes\s» remplace «\sFooting, 45\smin\s»/], ["fermer", ["Côtes courtes", "Footing"], /Séance prévue vendredi 15\sjanvier/]])
  test(`deux séances le même jour, « ${reponse} » : la séance du coach garde son titre, la mienne ne se perd pas sans mon accord`, async () => {
    const { page, context, erreurs } = await ouvrir("regulier", "/coaching", { now: JEUDI, changer: (d) => { duCoach(d, { status: "proposed" }); } });
    try {
      await page.locator("[data-proposition]").waitFor();
      await mienne(page);
      const avant = await prevues(page);
      assert.ok(avant.includes("Footing"));
      await page.locator('[data-proposition] [data-status="accepted"]').click();
      const question = page.locator("dialog[open]").filter({ hasText: "Tu as déjà ce sport vendredi 15 janvier" });
      await question.waitFor();
      assert.equal(await tient(page), true); await audit(page, "dialog[open]");
      if (reponse === "fermer") await page.keyboard.press("Escape"); else await question.getByText(reponse === "garder" ? "Garder les deux" : /^Remplacer «\sFooting/).click();
      await page.locator(".toast").filter({ hasText: dit }).waitFor();
      assert.deepEqual((await prevues(page)).sort(), [...new Set([...avant.filter((x) => reponse !== "remplacer" || x !== "Footing"), ...attendu])].sort());
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  });

for (const [width, height] of TAILLES) test(`le Planning à ${width} px : la séance du coach s'ouvre sur ses consignes, lues à ce moment-là et jamais gardées`, async () => {
  const { page, context, aller, erreurs } = await ouvrir("regulier", "/coaching", { width, height, now: JEUDI, changer: (d) => { duCoach(d); } });
  try {
    await page.locator("[data-prochaine]").waitFor();
    await aller("/prevoir?vue=semaine"); await page.locator("[data-pret]").waitFor();
    await mienne(page); await page.locator("[data-seance]").filter({ hasText: "Footing" }).first().waitFor();
    // Sa ligne porte son titre et le portrait ; celle de la personne ne porte rien.
    const sienne = page.locator("[data-seance-coach]"), footing = page.locator("[data-seance]").filter({ hasText: "Footing" }).filter({ hasText: "45" }).first();
    assert.match(await lu(sienne), /Côtes courtes/); assert.equal(await footing.locator(".pl-coach").count(), 0);
    assert.equal(await page.evaluate(() => window.__connected.rpcCalls.filter(([n]) => n === "titan_coach_portal").length), 0, "rien n'est lu avant le toucher");
    await sienne.click();
    const fiche = page.locator("[data-fiche-coach]");
    await fiche.getByText("6 × 1 min en côte").waitFor();
    assert.match(await lu(fiche), /Côtes courtes[\s\S]*Vendredi 15 janvier, course à pied[\s\S]*Hélène Marchetti[\s\S]*Ses consignes[\s\S]*Retour en marchant/);
    assert.equal(new URL(page.url()).pathname, "/prevoir");
    assert.doesNotMatch(await page.evaluate(() => JSON.stringify({ ...localStorage })), /en côte/, "les consignes ne restent pas sur l'appareil");
    assert.equal(await tient(page), true); await audit(page, "dialog[open]");
    // Le choix reste possible après coup.
    await fiche.getByRole("button", { name: /Remplacer «\sFooting, 45\smin\s»/ }).first().click();
    await page.locator(".toast").filter({ hasText: /«\sCôtes courtes\s» remplace/ }).waitFor();
    assert.equal((await prevues(page)).filter((x) => x === "Côtes courtes").length, 1);
    // Posée, sa ligne s'ouvre sur la même fiche ; la déplacer reste à un toucher.
    const posee = page.locator("[data-seance]").filter({ hasText: "Côtes courtes" });
    await posee.waitFor(); assert.equal(await posee.locator(".pl-coach").count(), 1);
    await posee.click(); await fiche.getByText("Retour en marchant").waitFor();
    await fiche.getByRole("button", { name: "Déplacer ou modifier" }).click();
    await page.locator("dialog.prevoir").waitFor();
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("les consignes ne se lisent pas : la fiche le dit et propose de réessayer", async () => {
  const { page, context, aller, erreurs } = await ouvrir("regulier", "/coaching", { now: JEUDI, changer: (d) => { duCoach(d); } });
  try {
    await page.locator("[data-prochaine]").waitFor();
    await aller("/prevoir?vue=semaine"); await page.locator("[data-pret]").waitFor();
    await page.evaluate(() => { const c = window.titanClient, vrai = c.rpc.bind(c); window.panne = true; c.rpc = (n, a) => (window.panne && n === "titan_coach_portal" ? Promise.resolve({ data: null, error: { message: "UNAVAILABLE" } }) : vrai(n, a)); });
    await page.locator("[data-seance-coach]").click();
    const fiche = page.locator("[data-fiche-coach]");
    await fiche.getByText("Les consignes n’ont pas pu être lues.").waitFor();
    await page.evaluate(() => { window.panne = false; });
    await fiche.getByRole("button", { name: "Réessayer" }).click();
    await fiche.getByText("6 × 1 min en côte").waitFor();
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

/* ---------- Un appareil neuf, et un message qui attend ---------- */
const lectures = (page, nom) => page.evaluate((nom) => window.__connected.rpcCalls.filter(([n, a]) => (nom === "snapshot" ? a?.p_action === nom : n === nom)).length, nom);

test("coach sur un appareil neuf : le Profil montre l'espace coach sans être passé par Coaching, et ne le redemande pas", async () => {
  const { page, context, aller, erreurs } = await ouvrir("coach", "/profile", { now: JEUDI });
  try {
    const rang = page.locator('[data-rangee="espace-coach"]');
    await rang.waitFor(); assert.equal(await rang.getAttribute("href"), "/coaching?vue=coach"); assert.equal(await lectures(page, "snapshot"), 1);
    await aller("/profile"); await rang.waitFor(); assert.equal(await lectures(page, "snapshot"), 0, "cet appareil le sait");
    await audit(page, "main"); assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
  // Une personne qui n'accompagne personne garde le Profil d'avant.
  const b = await ouvrir("nouveau", "/profile", { now: JEUDI });
  try {
    await b.page.waitForFunction(() => window.TitanCoachMemoire.lire(window.state.user.id)); await b.page.locator('[data-rangee="coach"]').getByText("Inviter mon coach").waitFor();
    assert.equal(await b.page.locator('[data-rangee="espace-coach"]').count(), 0);
  } finally { await b.context.close(); }
});

for (const [width, height] of TAILLES) test(`un message non lu à ${width} px : il se voit à l'Accueil et dans la cloche, mène à la conversation, et s'en va une fois lu`, async () => {
  const { page, context, aller, erreurs } = await ouvrir("coach", "/aujourdhui", { width, height, now: JEUDI });
  try {
    const ligne = page.locator("[data-messages]");
    await ligne.waitFor(); assert.equal((await lu(ligne)).trim(), "Un sportif t’a écrit"); assert.equal(await ligne.getAttribute("href"), "/coaching?vue=coach&onglet=messages");
    assert.equal(await lectures(page, "titan_coach_unread_v1"), 1);
    const cloche = async () => Number(/(\d+) en attente/.exec(await page.locator('a[href="/notifications"]').first().getAttribute("aria-label") || "")?.[1] || 0), gardes = () => page.evaluate(() => JSON.parse(localStorage.getItem(`titan_avis_v1:${window.state.user.id}`) || "{}").messages || 0);
    assert.equal(await gardes(), 1); const avant = await cloche(); assert.ok(avant >= 1, "la cloche le compte");
    assert.equal(await tient(page), true); await audit(page, "main");
    await aller("/notifications");
    const avis = page.locator("[data-notification]").filter({ hasText: /Inès.* t’a écrit/ });
    await avis.waitFor(); await avis.getByRole("link").click();
    await page.waitForURL(/vue=coach&onglet=messages&sportif=/); await page.getByText("Oui, jambes légères. Je le garde.").first().waitFor();
    await page.waitForFunction(() => window.__connected.rpcCalls.some(([n]) => n === "titan_coach_messages_read_v1"));
    assert.equal(await gardes(), 0);
    assert.equal(await cloche(), avant - 1, "lue, la conversation ne se compte plus");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("l'Accueil d'un sportif dit que son coach a écrit ; sans suivi, rien n'est demandé au coaching après la première fois", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/aujourdhui", { now: JEUDI, changer: (d) => { const l = d.rpc.titan_coach_portal.cases.snapshot.links.find((x) => x.athlete_id === d.owner); d.rpc.titan_coach_unread_v1 = { [l.id]: 2 }; } });
  try {
    const ligne = page.locator("[data-messages]");
    await ligne.waitFor(); assert.match(await lu(ligne), /^Hélène Marchetti.* t’a écrit$/); assert.equal(await ligne.getAttribute("href"), "/coaching");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
  const b = await ouvrir("nouveau", "/aujourdhui", { now: JEUDI });
  try {
    await b.page.waitForFunction(() => window.TitanCoachMemoire.lire(window.state.user.id));
    await b.aller("/aujourdhui"); await b.page.locator("#qg[data-pret]").waitFor();
    assert.deepEqual(await b.page.evaluate(async () => [await window.TitanCoachMemoire.apprendre(), await window.TitanCoachMemoire.nonLus()]), [false, null]);
    assert.equal(await lectures(b.page, "snapshot"), 0); assert.equal(await lectures(b.page, "titan_coach_unread_v1"), 0); assert.equal(await b.page.locator("[data-messages]").count(), 0);
  } finally { await b.context.close(); }
});
