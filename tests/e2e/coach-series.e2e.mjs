// N9, un geste pour plusieurs sportifs (Coach Ultra) : choisir, demander, vérifier chaque effet, envoyer, annuler pendant 24 heures.
// Comptes et sportifs inventés (tools/visual/tournee-demo.mjs), réseau coupé, serveur simulé. Les règles exactes du serveur sont essayées
// en base, dans sql/tests/300_zz_coach_ultra.sql. Le jour est fixé : jeudi 14 janvier 2027.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, ouvrir as ouvrirPage } from "./_progres.mjs";
import { audit, choisir, feuilleAvec, fermees, lu, tient } from "./_coaching.mjs";
import { tournee } from "../../tools/visual/tournee-demo.mjs";
demarrer();
const JEUDI = new Date("2027-01-14T10:00:00Z"), TAILLES = [[390, 844], [1440, 900]], SERIES = { "screens.coach_series": true, "screens.coach_followup": true, "screens.coachtools": true, "screens.coach_programs": true };
const ouvrir = async (n, { width = 1440, height = 900, drapeaux = {}, changer = null, chemin = "/coaching?vue=coach", offre = "coach_pro", ...suite } = {}) => {
  const o = await ouvrirPage("coach", chemin, { width, height, now: JEUDI, ...suite, changer: (d) => { tournee(d, JEUDI, n, { drapeaux: { ...SERIES, ...drapeaux }, offre }); changer?.(d); } });
  o.page.setDefaultTimeout(10000);
  return o;
};
const appels = (page, action, nom = "titan_coach_series_v1") => page.evaluate(([nom, action]) => window.__connected.rpcCalls.filter(([x, a]) => x === nom && (!action || a.p_action === action)).map(([, a]) => a.p_data), [nom, action]);
const barre = (page) => page.locator("[data-serie-barre]");
const cocher = async (page, noms) => {
  if (page.viewportSize().width < 1100) await page.locator("[data-serie-mode]").click();
  for (const nom of noms) await page.locator("[data-tour] [data-sportif]").filter({ hasText: nom }).locator("input").check();
  assert.match(await lu(barre(page)), new RegExp(`^${noms.length} sportifs? choisis?`));
};
const verifier = async (page, f) => { await f.locator("[data-serie-verifier]").click(); await f.locator("[data-serie-tete]").waitFor(); };
const toast = async (page, dit) => page.waitForFunction((dit) => [...document.querySelectorAll(".toast")].some((x) => x.textContent.replace(/\s/g, " ").includes(dit)), dit);
const AYA = "Aya Morel", PABLO = "Pablo Lopez", CHLOE = "Chloé Novak", KENZA = "Kenza Benali";

for (const [width, height] of TAILLES) test(`la semaine de vingt sportifs, en quelques gestes, à ${width} px`, async () => {
  const { page, context, erreurs } = await ouvrir(20, { width, height });
  // Chaque toucher et chaque champ rempli compte pour un geste.
  let gestes = 0;
  const toucher = async (l) => { gestes++; await l.click(); }, remplir = async (l, v) => { gestes++; await l.fill(v); };
  try {
    await page.locator("[data-signaux]").waitFor();
    if (width < 1100) { await toucher(page.locator("[data-serie-mode]")); await toucher(page.locator("[data-serie-tous]")); } else await toucher(page.locator("[data-choisir-tous]"));
    assert.match(await lu(barre(page)), /^20 sportifs choisis/);
    assert.equal(await tient(page), true);
    await toucher(page.locator('[data-serie="envoyer"]'));
    await toucher(page.locator('dialog[open] [data-choix="assign"]'));
    const f = feuilleAvec(page, "[data-serie-seances]");
    for (const [jour, nom] of [["2027-01-18", "Footing 45 min"], ["2027-01-20", "Côtes 8 × 1 min"], ["2027-01-23", "Sortie longue 1 h 20"]]) {
      await toucher(f.locator("[data-serie-ajouter]"));
      const g = page.locator("dialog[open]").last();
      await remplir(g.locator('[name="title"]'), nom);
      await remplir(g.locator('[name="planned_date"]'), jour);
      await toucher(g.locator("[type=submit]"));
      await f.locator("[data-serie-seance]").filter({ hasText: nom }).waitFor();
    }
    await toucher(f.locator("[data-serie-verifier]"));
    await f.locator("[data-serie-tete]").waitFor();
    assert.equal(await lu(f.locator("[data-serie-tete]")), "60 séances pour 20 sportifs");
    assert.equal(await f.locator("[data-serie-commun] .lig").count(), 3, "les mêmes séances s'écrivent une fois, en haut");
    assert.equal((await appels(page, "send")).length, 0, "rien ne part avant la vérification");
    assert.equal(await tient(page), true);
    await audit(page, "dialog[open]");
    await toucher(f.locator("[data-serie-envoyer]"));
    await fermees(page);
    await toast(page, "Séances envoyées à 20 sportifs.");
    const [envoi, ...autres] = await appels(page, "send");
    assert.deepEqual([autres.length, envoi.links.length, envoi.sessions.length, Object.keys(envoi.keys).length], [0, 20, 3, 20]);
    assert.ok(gestes <= 20, `${gestes} gestes`);
    // Un retour chez deux d'entre eux : leur semaine s'allège, les dix-huit autres ne bougent pas.
    gestes = 0;
    await page.waitForFunction(() => !document.querySelector("[data-serie-barre]"));
    assert.match(await lu(page.locator("[data-serie-journal]")), /3 séances envoyées, 20 sportifs/);
    await cocher(page, [AYA, PABLO]);
    await toucher(page.locator('[data-serie="lighten"]'));
    const h = feuilleAvec(page, '[name="line"]');
    await choisir(page, h, "periode", "prochaine");
    await choisir(page, h, "percent", "30");
    assert.equal((await h.locator('[name="line"]').inputValue()).replace(/\s/g, " "), "Séance allégée : 30 % de moins, même allure.");
    await verifier(page, h);
    assert.match(await lu(h.locator("[data-serie-tete]")), /séances pour 2 sportifs/);
    await toucher(h.locator("[data-serie-envoyer]"));
    await fermees(page);
    await toast(page, "Séances allégées pour 2 sportifs.");
    assert.deepEqual((await appels(page, "send")).at(-1).links.length, 2);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

for (const [width, height] of TAILLES) test(`décaler : chaque effet se lit avant l'envoi, un jour déjà pris se voit, puis tout s'annule, à ${width} px`, async () => {
  const { page, context, erreurs } = await ouvrir(20, { width, height });
  try {
    await page.locator("[data-signaux]").waitFor();
    await cocher(page, [AYA, PABLO, KENZA]);
    await page.locator('[data-serie="shift"]').click();
    const f = feuilleAvec(page, "[data-serie-pied]");
    await verifier(page, f);
    const aya = f.locator("[data-serie-de]").filter({ hasText: AYA }), avant = await lu(aya);
    assert.match(avant, /Vendredi 15 janvier devient samedi 16 janvier/);
    assert.match(avant, /Ce jour a déjà une séance/);
    assert.match(await lu(f), /séances sont déjà acceptées : les changements attendront une réponse/);
    assert.equal(await tient(page), true);
    await audit(page, "dialog[open]");
    // Laisser une séance : ce sportif, lui seul, se vérifie de nouveau, et la clé envoyée est la nouvelle.
    // La case se nomme par sa séance : « le premier jour déjà pris » en désigne une autre dès que la feuille se redessine, et le clic se répéterait sur elle.
    const prise = await aya.locator("[data-prise] input").getAttribute("data-serie-ref");
    await aya.locator(`[data-serie-ref="${prise}"]`).uncheck();
    await aya.getByText("Laissée de côté", { exact: true }).waitFor();
    const vues = await appels(page, "preview");
    assert.deepEqual([vues.length, vues.at(-1).links.length, Object.values(vues.at(-1).skip)[0].length], [2, 1, 1]);
    assert.deepEqual(Object.values(vues.at(-1).skip), [[prise]]);
    // Retirer un sportif : l'envoi ne le compte plus.
    await f.locator("[data-serie-de]").filter({ hasText: KENZA }).locator("[data-serie-sportif]").uncheck();
    await f.locator("[data-serie-envoyer]").filter({ hasText: /2\s+sportifs/ }).click();
    await fermees(page);
    await toast(page, "Séances décalées pour 2 sportifs.");
    const [envoi] = await appels(page, "send");
    assert.deepEqual([envoi.links.length, Object.keys(envoi.skip).length, envoi.days], [2, 1, 1]);
    // Kenza, retirée de l'envoi, reste choisie : rien n'est perdu.
    assert.match(await lu(barre(page)), /^1 sportif choisi/);
    await page.locator("[data-serie-voir]").first().click();
    const d = page.locator("[data-serie-detail]");
    await d.waitFor();
    assert.match(await lu(d), /Sortie longue : vendredi 15 janvier devient samedi 16 janvier/);
    assert.doesNotMatch(await lu(d), /Kenza/);
    await audit(page, "dialog[open]");
    await page.keyboard.press("Escape");
    await fermees(page);
    await page.locator("[data-serie-annuler]").first().click();
    await page.locator("dialog[open] .bt").filter({ hasText: "Annuler l’envoi" }).click();
    await toast(page, "remises comme avant");
    await fermees(page);
    await page.waitForFunction(() => document.querySelector("[data-serie-journal]")?.textContent.includes("annulé") && !document.querySelector("[data-serie-annuler]"));
    assert.equal((await appels(page, "undo")).length, 1);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("la réponse se perd : recommencer rend le même envoi, une seule fois", async () => {
  const { page, context } = await ouvrir(5, { changer: (d) => { d.perdre = 1; } });
  try {
    await page.locator("[data-signaux]").waitFor();
    await page.locator("[data-choisir-tous]").check();
    await page.locator('[data-serie="shift"]').click();
    const f = feuilleAvec(page, "[data-serie-pied]");
    await verifier(page, f);
    await f.locator("[data-serie-envoyer]").click();
    await page.waitForFunction(() => /Recommencer n’envoie rien deux fois/.test(document.querySelector("dialog[open] [data-erreur]")?.textContent || document.querySelector(".toast")?.textContent || ""));
    await f.locator("[data-serie-envoyer]").click();
    await fermees(page);
    const e = await appels(page, "send");
    assert.equal(e.length, 2);
    assert.equal(e[0].op_id, e[1].op_id, "la même demande garde le même numéro");
    await page.locator("[data-serie-ligne]").first().waitFor();
    assert.equal(await page.locator("[data-serie-ligne]").count(), 1);
  } finally { await context.close(); }
});

test("un sportif a répondu entre-temps : les autres reçoivent, le sien se revérifie", async () => {
  const { page, context, erreurs } = await ouvrir(5, { width: 390, height: 844, changer: (d) => { d.bouge = [d.rpc.titan_coach_portal.cases.snapshot.links.find((l) => l.athlete_name === "Aya Morel").id]; } });
  try {
    await page.locator("[data-signaux]").waitFor();
    await page.locator("[data-serie-mode]").click();
    await page.locator("[data-serie-tous]").click();
    await page.locator('[data-serie="shift"]').click();
    const f = feuilleAvec(page, "[data-serie-pied]");
    await verifier(page, f);
    await f.locator("[data-serie-envoyer]").click();
    await f.locator("[data-serie-resultat]").waitFor();
    assert.match(await lu(f), /1 sportif à revérifier[\s\S]*Rien n’est parti[\s\S]*Aya Morel/);
    assert.equal(await tient(page), true);
    await audit(page, "dialog[open]");
    await f.locator("[data-serie-reverifier]").click();
    await f.locator("[data-serie-tete]").waitFor();
    assert.equal(await f.locator("[data-serie-de]").count(), 1);
    await f.locator("[data-serie-envoyer]").click();
    await fermees(page);
    const e = await appels(page, "send");
    assert.deepEqual([e.length, e[1].links.length, e[0].op_id === e[1].op_id], [2, 1, false]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("un message à plusieurs : chacun reçoit son nom ; une réponse prête se garde, se pose et se change", async () => {
  const { page, context, erreurs } = await ouvrir(5, { width: 390, height: 844 });
  try {
    await page.locator("[data-signaux]").waitFor();
    await cocher(page, [AYA, CHLOE]);
    await page.locator('[data-serie="envoyer"]').click();
    await page.locator('dialog[open] [data-choix="message"]').click();
    const f = feuilleAvec(page, '[name="body"]');
    await f.locator('[name="body"]').fill("Bonjour ,");
    await f.locator('[name="body"]').evaluate((c) => c.setSelectionRange(8, 8));
    await f.locator("[data-serie-nom]").click();
    assert.equal(await f.locator('[name="body"]').inputValue(), "Bonjour [nom],");
    await f.locator('[name="body"]').press("End");
    await f.locator('[name="body"]').pressSequentially(" pense à noter ta séance.");
    await f.locator("[data-reponse-garder]").click();
    await f.locator("[data-reponse-poser]").waitFor();
    await verifier(page, f);
    assert.equal(await lu(f.locator("[data-serie-tete]")), "Un message pour 2 sportifs");
    await f.locator("[data-serie-envoyer]").click();
    await fermees(page);
    const [e] = await appels(page, "send");
    assert.deepEqual(Object.values(e.messages).sort(), ["Bonjour Aya, pense à noter ta séance.", "Bonjour Chloé, pense à noter ta séance."]);
    assert.equal(e.texte, undefined, "le texte commun ne part pas");
    assert.equal(await page.locator("[data-serie-annuler]").count(), 0, "un message envoyé ne s'annule pas");
    // La réponse gardée sert aussi quand le coach répond à un seul sportif.
    await page.locator("[data-signal] [data-traiter]").first().click();
    const g = feuilleAvec(page, "[data-ecrire-a]");
    await g.locator("textarea").fill("");
    await g.locator("[data-reponse-poser]").click();
    assert.match(await g.locator("textarea").inputValue(), /pense à noter ta séance\.$/);
    assert.doesNotMatch(await g.locator("textarea").inputValue(), /\[nom\]/, "à un seul, le nom est déjà écrit");
    await audit(page, "dialog[open]");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

for (const [width, height] of TAILLES) test(`vingt sportifs, des jours déjà pris : un geste les laisse tous, un autre les remet, à ${width} px`, async () => {
  const { page, context, erreurs } = await ouvrir(20, { width, height });
  try {
    await page.locator("[data-signaux]").waitFor();
    if (width < 1100) { await page.locator("[data-serie-mode]").click(); await page.locator("[data-serie-tous]").click(); } else await page.locator("[data-choisir-tous]").check();
    await page.locator('[data-serie="shift"]').click();
    const f = feuilleAvec(page, "[data-serie-pied]"), prises = () => f.locator("[data-prise]").count(), dits = async () => (await lu(f)).replace(/\s+/g, " ");
    await verifier(page, f);
    const n = await prises(), depart = await dits(), partent = await f.locator("[data-serie-ref]:checked").count();
    assert.ok(n > 5);
    assert.match(depart, new RegExp(`${n} jours ont déjà une séance\\. Ils sont en haut de la liste\\. Laisser ces ${n} jours de côté`));
    // Rien n'est encore parti : rien ne se lit comme déjà fait.
    assert.doesNotMatch(depart, /\d (ajoutées?|retirées?)\b/);
    await audit(page, "dialog[open]");
    await f.locator("[data-serie-liberer]").click();
    await page.waitForFunction(() => !document.querySelector("dialog[open] [data-prise]"));
    assert.equal(await f.locator("[data-serie-liberer]").count(), 0);
    const laissees = await f.locator("[data-serie-ref]:not(:checked)").count();
    assert.ok(laissees >= n, `${laissees} laissées pour ${n} jours pris`);
    assert.equal(await f.locator("[data-serie-ref]:checked").count(), partent - laissees, "les autres restent cochées");
    assert.equal(await tient(page), true);
    await f.locator("[data-serie-remettre]").click();
    await page.waitForFunction((n) => document.querySelectorAll("dialog[open] [data-prise]").length === n, n);
    assert.equal(await f.locator("[data-serie-ref]:not(:checked)").count(), 0);
    await f.locator("[data-serie-liberer]").click();
    await page.waitForFunction(() => !document.querySelector("dialog[open] [data-prise]"));
    // Ce que montre la feuille est ce qui part : pour chaque sportif servi, exactement les séances décochées. Qui n'a plus rien à recevoir n'est pas servi.
    const vus = await f.locator("[data-serie-de]").evaluateAll((l) => l.map((x) => { const refs = (coche) => [...x.querySelectorAll("[data-serie-ref]")].filter((i) => i.checked === coche).map((i) => i.dataset.serieRef).sort(); return { id: x.dataset.serieDe, partent: refs(true), laisses: refs(false) }; }));
    const servis = vus.filter((x) => x.partent.length);
    assert.ok(servis.length > 0 && servis.length < vus.length, `${servis.length} servis sur ${vus.length}`);
    await f.locator("[data-serie-envoyer]").click();
    await fermees(page);
    const [e] = await appels(page, "send");
    assert.deepEqual([...e.links].sort(), servis.map((x) => x.id).sort());
    assert.deepEqual(Object.fromEntries(Object.entries(e.skip).map(([id, refs]) => [id, [...refs].sort()])), Object.fromEntries(servis.filter((x) => x.laisses.length).map((x) => [x.id, x.laisses])));
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("un double toucher n'envoie qu'une fois ; le même message, recommencé aussitôt, se dit déjà envoyé et ne part pas", async () => {
  const { page, context } = await ouvrir(5);
  try {
    await page.locator("[data-signaux]").waitFor();
    const f = feuilleAvec(page, '[name="body"]'), preparer = async () => {
      await cocher(page, [AYA, CHLOE]);
      await page.locator('[data-serie="envoyer"]').click();
      await page.locator('dialog[open] [data-choix="message"]').click();
      await f.locator('[name="body"]').fill("Bonne fin de semaine à tous !");
      await verifier(page, f);
    };
    await preparer();
    await f.locator("[data-serie-envoyer]").evaluate((b) => { b.click(); b.click(); b.click(); });
    await fermees(page);
    assert.equal((await appels(page, "send")).length, 1);
    const recus = () => page.evaluate(() => window.__connected.rpcCalls.filter(([x, a]) => x === "titan_coach_series_v1" && a.p_action === "send").flatMap(([, a]) => Object.values(a.p_data.messages)));
    assert.equal((await recus()).length, 2);
    await preparer();
    assert.equal(await f.getByText("Déjà envoyé il y a moins de dix minutes").count(), 2);
    assert.equal(await f.locator("[data-serie-envoyer]:not([disabled]):not([hidden])").count(), 0, "rien à envoyer");
    assert.equal((await appels(page, "send")).length, 1);
    await audit(page, "dialog[open]");
  } finally { await context.close(); }
});

test("un programme change : la nouvelle version se propose, et ce qui a été adapté reste", async () => {
  const { page, context, erreurs } = await ouvrir(5, { chemin: "/coaching?vue=coach&onglet=programmes", changer: (d) => { d.programmes = [{ id: "00000000-0000-4000-8000-000000009901", title: "10 km en 8 semaines", version: 3, n: 3 }]; } });
  try {
    const p = page.locator("[data-serie-programmes]");
    await p.waitFor();
    assert.match(await lu(p), /10 km en 8 semaines, version 3[\s\S]*3 sportifs suivent une version d’avant/);
    await p.locator("[data-serie-programme]").click();
    const f = feuilleAvec(page, "[data-serie-pied]");
    await f.locator("[data-serie-tete]").waitFor();
    assert.equal(await f.locator("[data-serie-de]").count(), 3);
    assert.match(await lu(f), /Adaptation gardée : jour/);
    await audit(page, "dialog[open]");
    await f.locator("[data-serie-envoyer]").click();
    await fermees(page);
    await toast(page, "Nouvelle version transmise à 3 sportifs.");
    await p.waitFor({ state: "detached" });
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("sans Coach Ultra : aucune case, une phrase honnête ; ce qui a été envoyé se relit et s'annule encore", async () => {
  const { page, context, erreurs } = await ouvrir(5);
  try {
    await page.locator("[data-signaux]").waitFor();
    await page.locator("[data-choisir-tous]").check();
    await page.locator('[data-serie="shift"]').click();
    const f = feuilleAvec(page, "[data-serie-pied]");
    await verifier(page, f);
    await f.locator("[data-serie-envoyer]").click();
    await fermees(page);
    await page.locator("[data-serie-annuler]").waitFor();
    // L'offre passe à Coach : les cases partent, le journal reste, l'annulation marche.
    await page.evaluate(() => { window.__connected.fx.rpc.titan_coach_portal.cases.snapshot.plan.plan = "coach"; dispatchEvent(new Event("online")); });
    await page.locator("[data-serie-offre]").waitFor();
    assert.equal(await page.locator("[data-choisir], [data-choisir-tous], [data-serie-barre]").count(), 0);
    await page.locator("[data-serie-annuler]").click();
    await page.locator("dialog[open] .bt").filter({ hasText: "Annuler l’envoi" }).click();
    await page.waitForFunction(() => document.querySelector("[data-serie-journal]")?.textContent.includes("annulé"));
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("drapeaux tardifs, serveur sans la fonction, drapeau fermé : le tableau reste, les gestes n'apparaissent que s'ils marchent", async () => {
  const tard = await ouvrir(5, { drapeauxTardifs: true });
  try {
    await tard.page.locator("[data-co-tableau]:not([data-tour]) [data-sportif]").first().waitFor();
    assert.equal(await tard.page.locator("[data-choisir-tous]").count(), 0);
    await tard.page.evaluate(() => window.laisserPasser());
    await tard.page.locator("[data-choisir-tous]").waitFor();
    assert.deepEqual(tard.erreurs, []);
  } finally { await tard.context.close(); }
  for (const [cas, o] of [["sans la fonction", { changer: (d) => { d.sans = ["titan_coach_series_v1", "titan_coach_replies_v1"]; } }], ["fermé", { drapeaux: { "screens.coach_series": false } }]]) {
    const { page, context, erreurs } = await ouvrir(5, o);
    try {
      await page.locator("[data-signaux]").waitFor();
      await page.waitForFunction(() => !document.querySelector(".co-attend"));
      assert.equal(await page.locator("[data-choisir-tous], [data-serie-journal], [data-serie-offre]").count(), 0, cas);
      await page.locator("[data-signal] [data-traiter]").first().click();
      await feuilleAvec(page, "[data-ecrire-a]").waitFor();
      assert.equal(await page.locator("[data-reponse-garder]").count(), 0, cas);
      assert.deepEqual(erreurs, [], cas);
    } finally { await context.close(); }
  }
});

test("choisir et vérifier tiennent à 320 px, et avec le texte deux fois plus grand", async () => {
  const { page, context } = await ouvrir(5, { width: 320, height: 640 });
  try {
    await page.locator("[data-signaux]").waitFor();
    await cocher(page, [AYA, CHLOE]);
    for (const taille of [100, 200]) {
      await page.evaluate((t) => { document.documentElement.style.fontSize = `${t}%`; }, taille);
      assert.equal(await tient(page), true, `barre, ${taille} %`);
      await page.locator('[data-serie="shift"]').click();
      const f = feuilleAvec(page, "[data-serie-pied]");
      await verifier(page, f);
      assert.equal(await tient(page), true, `vérification, ${taille} %`);
      await page.keyboard.press("Escape");
      await fermees(page);
    }
  } finally { await context.close(); }
});
