// F9, « Le coach va plus vite » : reprendre la semaine d'un sportif en quatre gestes, écrire à partir du bilan, et l'effort ressenti que le
// sportif partage s'il le veut. Le serveur simulé garde ce qu'il reçoit et peut couper avant ou après l'arrivée. Réseau coupé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, ouvrir } from "./_progres.mjs";
import { audit, feuilleAvec, fermees, lu, tient, trente } from "./_coaching.mjs";
demarrer();
const LUNDI = new Date("2027-01-18T07:00:00Z"), JEUDI = new Date("2027-01-21T09:00:00Z"); // 18 et 21 janvier 2027
const portail = (d) => d.rpc.titan_coach_portal.cases;

/** Le serveur garde les propositions et les messages. panne : { assign: { 2: "avant" } } coupe le deuxième envoi avant qu'il arrive ; « apres » :
    il est arrivé, mais la réponse se perd ; « refus » : le serveur dit non. */
const vivant = (page) => page.evaluate(() => {
  const C = window.__connected, vrai = window.fetch, cas = C.fx.rpc.titan_coach_portal.cases, S = window.__serveur = { panne: {}, n: {}, assign: [], mots: [] };
  const json = (v, status = 200) => new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json" } });
  window.fetch = async (url, o = {}) => {
    const nom = /\/rpc\/([a-z0-9_]+)/.exec(String(url?.url || url))?.[1], a = o.body ? JSON.parse(o.body) : {}, quoi = nom === "titan_coach_message_send_v1" ? "mot" : nom === "titan_coach_portal" ? a.p_action : "";
    if (!["assign", "mot", "scope"].includes(quoi)) return vrai(url, o);
    const rang = S.n[quoi] = (S.n[quoi] || 0) + 1, quand = S.panne[quoi]?.[rang];
    if (quand === "refus") return json({ code: "P0001", message: "COACH_CAPACITY_PAUSED" }, 400);
    if (quand === "avant") throw new TypeError("Failed to fetch");
    const le = new Date().toISOString();
    if (quoi === "assign") {
      const p = a.p_data, liste = cas.assignments.cases[p.link_id];
      S.assign.push(p);
      liste.rows.unshift({ id: `neuve-${rang}`, status: "proposed", title: p.title.trim(), sport: p.sport, planned_date: p.planned_date, instructions: p.instructions, created_at: le, revision: 1 });
      liste.total = liste.rows.length;
    } else if (quoi === "mot") {
      S.mots.push(a.p_body);
      const m = C.fx.rpc.titan_coach_messages_v1 ||= { rows: [], more: false };
      (m.default || m).rows.push({ id: `mot-${rang}`, mine: true, body: a.p_body, at: le, read: false });
    } else {
      const p = a.p_data, l = cas.snapshot.links.find((x) => x.id === p.link_id);
      S.scope = p; Object.assign(l, { since_date: p.since_date, sport: p.sport, share_details: p.share_details, share_notes: p.share_notes, revision: l.revision + 1 }, "share_effort" in p ? { share_effort: p.share_effort } : {});
      for (const r of [cas.assignments, cas.sessions]) if (r.cases?.[l.id]) r.cases[l.id].revision = l.revision;
    }
    if (quand === "apres") throw new TypeError("Failed to fetch");
    return json({ ok: true, id: `neuve-${rang}` });
  };
});
const serveur = (page) => page.evaluate(() => window.__serveur);
const panne = (page, p) => page.evaluate((x) => { window.__serveur.panne = x; }, p);
/** Alix : trois séances la semaine passée, deux faites. avec : ce que l'essai change avant l'ouverture. */
async function chezAlix({ now = LUNDI, width = 390, height = 844, avec = null } = {}) {
  let alix;
  const o = await ouvrir("coach", "/coaching?vue=coach", { now, width, height, changer: (d) => {
    alix = trente(d, now)[0]; portail(d).snapshot.links = portail(d).snapshot.links.slice(0, 3); d.rpc.titan_coach_messages_v1 = { rows: [], more: false }; avec?.(d, alix, portail(d));
  } });
  o.page.setDefaultTimeout(4000);
  await vivant(o.page);
  await o.page.locator("[data-co-tableau] [data-sportif]").first().waitFor();
  return { ...o, alix };
}
const entrer = async (page) => { await page.locator("[data-co-tableau] [data-sportif] a", { hasText: "Alix" }).click(); await page.locator("[data-propositions] [data-tache]").first().waitFor(); };
const reprise = (page) => feuilleAvec(page, "[data-reprise-corps]"), mot = (page) => feuilleAvec(page, "[data-mot]");
const lignes = async (page) => (await reprise(page).locator("[data-reprise]").all()).reduce(async (a, r) => [...await a, `${await r.locator('input[role="switch"]').count() ? (await r.locator('input[role="switch"]').isChecked() ? "oui" : "non") : "déjà"} ${(await lu(r.locator(".c"))).replace(/\n+/g, " | ")}`], Promise.resolve([]));
const partis = async (page) => (await serveur(page)).assign.map((s) => `${s.title} ${s.planned_date}`);
const TROIS = ["Footing 2027-01-18", "Côtes 2027-01-20", "Sortie longue 2027-01-23"];

/* ---------- 1. Quatre gestes ---------- */
for (const [width, height] of [[390, 844], [1440, 900]]) test(`1. la semaine d'un sportif en quatre gestes, à ${width} px`, async () => {
  const { page, context, erreurs } = await chezAlix({ width, height });
  try {
    let gestes = 0; const geste = async (f) => { gestes++; await f(); };
    await geste(() => page.locator("[data-co-tableau] [data-sportif] a", { hasText: "Alix" }).click());
    await geste(() => page.locator("[data-reprendre]").click());
    await reprise(page).waitFor();
    assert.match(await lu(reprise(page)), /Tes séances du 11 au 17 janvier, sept jours plus tard\./);
    assert.deepEqual(await lignes(page), ["oui Footing | Lundi 18 janvier, Course à pied", "oui Côtes | Mercredi 20 janvier, Course à pied", "oui Sortie longue | Samedi 23 janvier, Course à pied"]);
    await tient(page).then((ok) => assert.equal(ok, true));
    await audit(page, "dialog[open]");
    const b = reprise(page).locator("[type=submit]");
    assert.equal(await lu(b), "Envoyer 3 séances");
    await geste(() => b.click());
    await mot(page).waitFor();
    assert.deepEqual(await partis(page), TROIS);
    assert.equal((await serveur(page)).assign[0].instructions, "Échauffement 15 min", "les consignes suivent");
    assert.match(await lu(mot(page)), /3 séances envoyées\./);
    const texte = await mot(page).locator("textarea").inputValue();
    assert.equal(texte.replace(/[\u00a0\u202f]/g, " "), "Semaine du 11 au 17 janvier :\n- 2 séances, 1 h 40\n- Prévu : 2 faites sur 3\n- Dernière séance : Course à pied 8 km, samedi 16 janvier");
    assert.deepEqual((await serveur(page)).mots, [], "rien n'est parti tout seul");
    await tient(page).then((ok) => assert.equal(ok, true));
    await audit(page, "dialog[open]");
    await geste(() => mot(page).locator("[type=submit]").click());
    await fermees(page);
    assert.equal(gestes, 4);
    assert.equal((await serveur(page)).mots.length, 1);
    // Le message garde ses lignes dans la conversation.
    const bulle = page.locator(".cm-message.moi .cm-bulle").last();
    await bulle.waitFor();
    assert.equal((await lu(bulle)).split("\n").length, 4);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

/* ---------- 2. Une coupure ne crée aucun doublon ---------- */
for (const quand of ["avant", "apres"]) for (const rang of [1, 2, 3]) test(`2. coupure ${quand === "avant" ? "avant" : "après"} l'arrivée de la séance ${rang} : on recommence, aucune en double`, async () => {
  const { page, context, erreurs } = await chezAlix();
  try {
    await entrer(page); await page.locator("[data-reprendre]").click();
    await panne(page, { assign: { [rang]: quand } });
    const b = reprise(page).locator("[type=submit]"), erreur = reprise(page).locator("[data-erreur]");
    await b.click();
    await page.waitForFunction(() => document.querySelector("dialog[open] [data-reprise-corps]")?.closest("form").querySelector("[data-erreur]").textContent);
    const dit = await lu(erreur);
    assert.match(dit, /Ce qui est arrivé ne partira pas deux fois\./);
    if (rang > 1) assert.match(dit, rang === 2 ? /1 séance sur 3 est partie/ : /2 séances sur 3 sont parties/); else assert.doesNotMatch(dit, /sur 3/);
    assert.equal(await reprise(page).locator("[data-deja]").count(), rang - 1, "celles qui sont sûrement parties ne se choisissent plus");
    await b.click();
    await mot(page).waitFor();
    assert.match(await lu(mot(page)), /3 séances envoyées\./);
    assert.deepEqual((await partis(page)).sort(), [...TROIS].sort());
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
test("2. deux touchers sur « Envoyer », puis une seconde reprise : trois séances, pas une de plus", async () => {
  const { page, context, erreurs } = await chezAlix();
  try {
    await entrer(page); await page.locator("[data-reprendre]").click();
    await reprise(page).locator("[type=submit]").dblclick();
    await mot(page).waitFor();
    await page.keyboard.press("Escape"); await fermees(page);
    assert.deepEqual((await serveur(page)).mots, [], "fermer la feuille n'envoie rien");
    await page.waitForFunction(() => document.querySelectorAll('[data-propositions] [data-statut="proposed"]').length >= 3);
    await page.locator("[data-reprendre]").click();
    await reprise(page).locator('[data-reprise-semaine="passee"]').waitFor();
    assert.deepEqual((await lignes(page)).map((l) => l.slice(0, 4)), ["déjà", "déjà", "déjà"]);
    await reprise(page).locator("[type=submit]").click();
    assert.match(await lu(reprise(page).locator("[data-erreur]")), /Choisis au moins une séance\./);
    assert.deepEqual(await partis(page), TROIS);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
test("2. un autre appareil vient d'envoyer la même semaine : rien ne repart", async () => {
  const { page, context, alix } = await chezAlix();
  try {
    await entrer(page); await page.locator("[data-reprendre]").click();
    await page.evaluate((id) => { const l = window.__connected.fx.rpc.titan_coach_portal.cases.assignments.cases[id]; for (const [i, t, j] of [[1, "Footing", "18"], [2, "Côtes", "20"], [3, "Sortie longue", "23"]]) l.rows.unshift({ id: `autre-${i}`, status: "accepted", title: t, sport: "running", planned_date: `2027-01-${j}`, revision: 1, created_at: new Date().toISOString(), instructions: "" }); l.total = l.rows.length; }, alix.id);
    await reprise(page).locator("[type=submit]").click();
    await mot(page).waitFor();
    assert.equal(await mot(page).locator("[data-mot-dessus]").textContent(), "Ces séances étaient déjà proposées.");
    assert.deepEqual(await partis(page), []);
  } finally { await context.close(); }
});
test("2. le serveur refuse : l'écran dit pourquoi, et ce qui est déjà parti", async () => {
  const { page, context } = await chezAlix();
  try {
    await entrer(page); await page.locator("[data-reprendre]").click();
    await panne(page, { assign: { 2: "refus" } });
    await reprise(page).locator("[type=submit]").click();
    await page.waitForFunction(() => /en pause/.test(document.querySelector("dialog[open] [data-reprise-corps]")?.closest("form").querySelector("[data-erreur]").textContent || ""));
    assert.match(await lu(reprise(page).locator("[data-erreur]")), /1 séance sur 3 est partie\. Ce suivi est en pause/);
  } finally { await context.close(); }
});
test("2. le message : une réponse perdue ne l'envoie pas deux fois, ni depuis la feuille ni depuis la conversation", async () => {
  const { page, context, erreurs } = await chezAlix();
  try {
    await entrer(page); await page.locator("[data-reprendre]").click(); await reprise(page).locator("[type=submit]").click(); await mot(page).waitFor();
    await panne(page, { mot: { 1: "apres", 2: "apres", 4: "avant" } });
    const b = mot(page).locator("[type=submit]");
    await b.click(); await page.waitForFunction(() => document.querySelector("dialog[open] [data-mot] [data-erreur]")?.textContent);
    await b.click(); await fermees(page);
    assert.equal((await serveur(page)).mots.length, 1);
    const champ = page.locator("#co-message"), envoi = page.locator("[data-envoyer]"), alerte = page.locator(".messages .toast", { hasText: "Réessaie" });
    await champ.fill("Bravo"); await envoi.click(); await alerte.waitFor(); await page.waitForFunction(() => !document.querySelector("#co-message").disabled);
    await envoi.click(); await page.waitForFunction(() => document.querySelector("#co-message").value === "");
    assert.deepEqual((await serveur(page)).mots.slice(1), ["Bravo"]);
    // Les mêmes mots, voulus une seconde fois, partent bien.
    await champ.fill("Bravo"); await envoi.click(); await page.waitForFunction(() => document.querySelector("#co-message").value === "");
    assert.deepEqual((await serveur(page)).mots.slice(1), ["Bravo", "Bravo"]);
    // Perdu avant d'arriver : il repart.
    await champ.fill("À lundi"); await envoi.click(); await page.waitForFunction(() => !document.querySelector("#co-message").disabled);
    assert.equal(await champ.inputValue(), "À lundi"); await envoi.click(); await page.waitForFunction(() => document.querySelector("#co-message").value === "");
    assert.deepEqual((await serveur(page)).mots.slice(1), ["Bravo", "Bravo", "À lundi"]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

/* ---------- 3. Chaque séance se modifie ---------- */
test("3. changer une séance, en retirer une, laisser la refusée : seul ce qui est choisi part, avec les nouveaux mots", async () => {
  const { page, context, erreurs, alix } = await chezAlix({ avec: (d, l, cas) => { const r = cas.assignments.cases[l.id].rows; r.push({ ...r[0], id: "piste", title: "Piste", status: "declined", planned_date: "2027-01-14" }, { ...r[0], id: "non", title: "Annulée", status: "cancelled", planned_date: "2027-01-15" }); cas.assignments.cases[l.id].total = r.length; } });
  try {
    assert.ok(alix);
    await entrer(page); await page.locator("[data-reprendre]").click();
    assert.deepEqual((await lignes(page)).map((l) => l.split(" | ")[0]), ["oui Footing", "oui Côtes", "non Piste", "oui Sortie longue"]);
    assert.match((await lignes(page))[2], /Refusée le 14 janvier/);
    await reprise(page).getByRole("button", { name: /Modifier Footing/ }).click();
    const f = page.locator("dialog[open]").last();
    await f.locator('[name="title"]').fill("Footing très doux"); await f.locator('[name="planned_date"]').fill("2027-01-19"); await f.locator('[name="instructions"]').fill("Sans montre.\nSans côte.");
    await audit(page, "dialog[open]");
    await f.locator("[type=submit]").click();
    await reprise(page).getByRole("button", { name: /Modifier Footing très doux/ }).waitFor();
    assert.match((await lignes(page))[0], /^oui Footing très doux \| Mardi 19 janvier/);
    await reprise(page).locator('[data-reprise] input[role="switch"]').nth(1).click();
    assert.equal(await lu(reprise(page).locator("[type=submit]")), "Envoyer 2 séances");
    await reprise(page).locator("[type=submit]").click(); await mot(page).waitFor();
    assert.deepEqual(await partis(page), ["Footing très doux 2027-01-19", "Sortie longue 2027-01-23"]);
    assert.equal((await serveur(page)).assign[0].instructions, "Sans montre.\nSans côte.");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
test("3. le jeudi, la semaine en cours se reprend sur la suivante, et l'autre reste à un geste ; un jour passé n'est pas coché", async () => {
  const { page, context } = await chezAlix({ now: JEUDI, avec: (d, l, cas) => { const r = cas.assignments.cases[l.id].rows; r.push({ ...r[0], id: "cette", title: "Seuil", status: "completed", planned_date: "2027-01-19" }); cas.assignments.cases[l.id].total = r.length; } });
  try {
    await entrer(page); await page.locator("[data-reprendre]").click();
    assert.match((await lignes(page))[0], /^oui Seuil \| Mardi 26 janvier/);
    await reprise(page).locator('[data-reprise-semaine="passee"]').click();
    const l = await lignes(page);
    assert.match(l[0], /^non Footing \| Lundi 18 janvier.*Ce jour est passé/); assert.match(l[2], /^oui Sortie longue \| Samedi 23 janvier/);
    assert.match(await lu(reprise(page)), /Il y a déjà \d autres? séances? du 18 au 24 janvier/);
    await audit(page, "dialog[open]");
  } finally { await context.close(); }
});
test("3. rien à reprendre, ou un suivi en pause : le bouton n'est pas là", async () => {
  for (const avec of [(d, l, cas) => { cas.assignments.cases[l.id] = { revision: 1, total: 1, rows: [{ ...cas.assignments.cases[l.id].rows[0], planned_date: "2026-12-01" }] }; }, (d, l) => { l.paused = true; }]) {
    const { page, context } = await chezAlix({ avec });
    try {
      await page.locator("[data-co-tableau] [data-sportif] a", { hasText: "Alix" }).click();
      await page.locator("[data-revoke]").waitFor();
      assert.equal(await page.locator("[data-reprendre]").count(), 0);
    } finally { await context.close(); }
  }
});

/* ---------- 4. Écrire à partir du bilan ---------- */
test("4. le bilan donne trois faits, le coach les change, et rien ne part sans lui", async () => {
  const { page, context, erreurs } = await chezAlix({ avec: (d, l, cas) => { delete cas.sessions.cases[l.id].rows[1].details.duration; } });
  try {
    await entrer(page); await page.locator("[data-bilan-ouvrir]").last().click();
    const bilan = feuilleAvec(page, "[data-bilan]");
    await bilan.locator("[data-ca-sessions]").waitFor();
    assert.equal(await tient(page), true); await audit(page, "dialog[open]");
    const vus = [await lu(bilan.locator("[data-ca-sessions]")), await lu(bilan.locator("[data-ca-minutes]"))];
    await bilan.locator("[data-mot-bilan]").click(); await mot(page).waitFor();
    const champ = mot(page).locator("textarea"), faits = (await champ.inputValue()).replace(/[\u00a0\u202f]/g, " ").split("\n");
    assert.equal(faits.length, 4, "un titre et trois faits"); assert.match(faits[0], /^Séances du 20 décembre 2026 au 18 janvier :$/);
    assert.equal(faits[1], `- ${vus[0]} séances, ${vus[1]} (durée notée pour 5 séances)`, "les nombres du bilan");
    assert.match(faits[2], /^- Prévu : 2 faites sur \d$/); assert.match(faits[3], /^- Dernière séance : Course à pied 8 km, samedi 16 janvier$/);
    assert.doesNotMatch(faits.join(" "), /repos|attention|trop|devrais|conseil|fatigue|risque/i);
    await page.keyboard.press("Escape"); await mot(page).waitFor({ state: "detached" });
    assert.deepEqual((await serveur(page)).mots, []); assert.equal(await bilan.count(), 1, "le bilan est resté ouvert");
    await bilan.locator("[data-mot-bilan]").click(); await mot(page).waitFor();
    await champ.fill("   "); await mot(page).locator("[type=submit]").click();
    assert.match(await lu(mot(page).locator("[data-erreur]")), /Écris ton message\./);
    await champ.fill("Belle période.\nOn garde le rythme."); await mot(page).locator("[type=submit]").click();
    await mot(page).waitFor({ state: "detached" });
    assert.deepEqual((await serveur(page)).mots, ["Belle période.\nOn garde le rythme."]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
test("4. sans les messages ou sans l'analyse, le bilan ne propose pas d'écrire ; la reprise marche encore sans les messages", async () => {
  for (const drapeau of ["screens.coachtools", "screens.coachanalysis"]) {
    const { page, context } = await chezAlix({ avec: (d) => { assert.equal(d.flags[drapeau], true, "ouvert en production"); for (const liste of [d.flags, d.rpc.titan_feature_flags_v1.flags]) delete liste[drapeau]; } });
    try {
      await entrer(page); await page.locator("[data-bilan-ouvrir]").last().click();
      await feuilleAvec(page, "[data-bilan]").locator("[data-seance-partagee]").first().waitFor();
      assert.equal(await page.locator("[data-mot-bilan]").count(), 0, drapeau);
      if (drapeau !== "screens.coachtools") continue;
      await page.keyboard.press("Escape"); await fermees(page);
      await page.locator("[data-reprendre]").click(); await reprise(page).locator("[type=submit]").click(); await fermees(page);
      assert.deepEqual(await partis(page), TROIS); assert.match(await lu(page.locator(".messages")), /3 séances envoyées\./);
    } finally { await context.close(); }
  }
});
/* ---------- 5. L'effort ressenti ---------- */
const lienSportif = (d) => portail(d).snapshot.links.find((l) => l.athlete_id === d.owner);
async function chezLeSportif({ effort = true, width = 390, partage = false } = {}) {
  const o = await ouvrir("nouveau", "/coaching", { width, changer: (d) => {
    const cas = portail(d), l = lienSportif(d) || { id: "suivi-1", athlete_id: d.owner, coach_id: "coach-1", coach_name: "Hélène Marchetti", athlete_name: d.profile.username, since_date: "2026-11-01", accepted_at: "2026-11-01T08:00:00Z", revision: 1, sport: null, share_details: false, share_notes: true, paused: false };
    cas.snapshot = { ...cas.snapshot, links: [{ ...l, share_effort: partage }], ...(effort ? { effort: true } : {}) };
    const t = new Date(); t.setDate(t.getDate() - 1);
    cas.sessions = { revision: l.revision, total: 1, rows: [{ id: "s1", sport: "running", date: t.toISOString(), val: 8, unit: "km", details: { duration: 57, ...(partage ? { bio: { rpe: 8 } } : {}) } }] };
    cas.assignments = { revision: l.revision, total: 0, rows: [] }; cas.preview = { coach_name: "Karim Benali" };
  } });
  o.page.setDefaultTimeout(4000);
  await vivant(o.page); await o.page.locator("[data-voir-partage]").click(); await feuilleAvec(o.page, "[data-co-scope]").waitFor();
  return o;
}
test("5. fermé par défaut ; le sportif l'ouvre, l'écran dit que les séances déjà notées sont comprises ; il le retire", async () => {
  for (const width of [390, 1440]) {
    const { page, context, erreurs } = await chezLeSportif({ width });
    try {
      const partage = () => feuilleAvec(page, "[data-co-scope]");
      assert.match(await lu(partage().locator("[data-co-scope]")), /Effort ressenti\s+Pas partagé/); assert.doesNotMatch(await lu(partage()), /Jamais envoyée/);
      await partage().locator("[data-scope]").click();
      const reglage = () => feuilleAvec(page, '[name="share_effort"]'), i = () => reglage().locator('[name="share_effort"]');
      await reglage().waitFor();
      assert.equal(await i().isChecked(), false, "fermé par défaut");
      assert.match(await lu(reglage()), /Tes séances déjà notées depuis cette date sont partagées aussi\./);
      assert.equal(await tient(page), true); await audit(page, "dialog[open]");
      await i().check(); await reglage().locator("[type=submit]").click(); await fermees(page);
      assert.equal((await serveur(page)).scope.share_effort, true);
      await page.locator("[data-voir-partage]").click(); await partage().waitFor();
      assert.match(await lu(partage().locator("[data-co-scope]")), /Effort ressenti\s+Partagé/);
      await partage().locator("[data-scope]").click(); await reglage().waitFor(); assert.equal(await i().isChecked(), true);
      await i().uncheck(); await reglage().locator("[type=submit]").click(); await fermees(page);
      assert.equal((await serveur(page)).scope.share_effort, false);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});
test("5. un serveur sans ce réglage : l'écran dit « jamais envoyée », et la demande est celle d'avant", async () => {
  const { page, context } = await chezLeSportif({ effort: false });
  try {
    assert.match(await lu(feuilleAvec(page, "[data-co-scope]")), /Note d’effort\s+Jamais envoyée/);
    await page.locator("dialog[open] [data-scope]").click(); await feuilleAvec(page, '[name="share_notes"]').waitFor();
    assert.equal(await page.locator('[name="share_effort"]').count(), 0);
    await page.locator("dialog[open] [type=submit]").click(); await fermees(page);
    assert.equal("share_effort" in (await serveur(page)).scope, false);
  } finally { await context.close(); }
});
test("5. un nouveau coach : l'accord dit que l'effort reste privé, et ne le demande pas", async () => {
  const { page, context } = await chezLeSportif({ partage: true });
  try {
    await page.keyboard.press("Escape"); await fermees(page);
    await page.locator("[data-join-autre]").click(); await page.locator("dialog[open] #co-code").fill("a1b2c3".repeat(8));
    const accord = feuilleAvec(page, "[data-accord]"); await accord.waitFor();
    assert.match(await lu(accord), /Ton effort ressenti reste privé\. Tu pourras le partager plus tard\./); assert.doesNotMatch(await lu(accord), /jamais envoyée/);
  } finally { await context.close(); }
});
test("5. le coach voit si c'était dur seulement quand le sportif le partage : la séance, le bilan et le message", async () => {
  for (const partage of [true, false]) {
    const { page, context, erreurs } = await chezAlix({ avec: (d, l, cas) => { cas.snapshot.effort = true; l.share_effort = partage; if (partage) cas.sessions.cases[l.id].rows.slice(0, 2).forEach((s, i) => { s.details.bio = { rpe: [8, 5][i] }; }); else cas.sessions.cases[l.id].rows[0].details.note = "Bonnes jambes"; } });
    try {
      await entrer(page);
      const premiere = page.locator("[data-seances-lues] [data-seance-partagee]").first(); await premiere.waitFor();
      if (partage) { assert.match(await lu(premiere), /50 min\s+Effort 8 sur 10/); await premiere.click(); assert.match(await lu(page.locator("dialog[open]")), /Effort\s+8 sur 10/); await page.keyboard.press("Escape"); await fermees(page); }
      else {
        assert.doesNotMatch(await lu(page.locator("[data-seances-lues]")), /effort/i);
        // La fiche d'une séance s'ouvre quand elle a quelque chose à dire : ici une note, jamais l'effort.
        await premiere.click(); assert.match(await lu(page.locator("dialog[open]")), /Bonnes jambes/); assert.doesNotMatch(await lu(page.locator("dialog[open]")), /effort/i); await page.keyboard.press("Escape"); await fermees(page);
      }
      await page.locator("[data-voir-etendue]").click(); assert.match(await lu(page.locator("dialog[open] [data-co-scope]")), partage ? /Effort ressenti\s+Partagé/ : /Effort ressenti\s+Pas partagé/); await page.keyboard.press("Escape"); await fermees(page);
      await page.locator("[data-bilan-ouvrir]").last().click(); const bilan = feuilleAvec(page, "[data-bilan]"); await bilan.locator("[data-ca-sessions]").waitFor();
      if (partage) assert.match(await lu(bilan.locator("[data-ca-effort]")), /Effort moyen\s+6,5 sur 10/); else assert.equal(await bilan.locator("[data-ca-effort]").count(), 0);
      await bilan.locator("[data-mot-bilan]").click(); await mot(page).waitFor();
      const texte = await mot(page).locator("textarea").inputValue();
      if (partage) assert.match(texte.replace(/[\u00a0\u202f]/g, " "), /- Effort ressenti : 6,5 sur 10 en moyenne, noté sur 2 séances/); else assert.doesNotMatch(texte, /effort/i);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

/* ---------- 6. Petits écrans et grands caractères ---------- */
test("6. à 320 px et en caractères doublés, les feuilles tiennent et chaque commande fait 44 px", async () => {
  for (const [width, taille] of [[320, "100%"], [390, "200%"]]) {
    const { page, context } = await chezAlix({ width });
    try {
      await entrer(page); await page.evaluate((t) => { document.documentElement.style.setProperty("font-size", t, "important"); }, taille);
      await page.locator("[data-reprendre]").click(); await reprise(page).waitFor();
      const petites = () => page.locator("dialog[open]").last().evaluate((d) => [...d.querySelectorAll("button:not(.puce), label.inter, textarea")].filter((x) => { const r = x.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).map((x) => x.outerHTML.slice(0, 90)));
      assert.equal(await tient(page), true, `${width} ${taille}`); assert.deepEqual(await petites(), []);
      await reprise(page).locator("[type=submit]").click(); await mot(page).waitFor();
      assert.equal(await tient(page), true, `${width} ${taille}`); assert.deepEqual(await petites(), []);
      await page.keyboard.press("Escape"); await fermees(page);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    } finally { await context.close(); }
  }
});
