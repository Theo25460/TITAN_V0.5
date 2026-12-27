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
        assert.match(await lu(ines), /1 h 40\s+2 sur 3\s+1 refusée/);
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

test("à l'ordinateur, le tableau tient dans sa page à toutes les largeurs, un lundi comme un jeudi, avec un refus et de longs noms", async () => {
  for (const now of [JEUDI, LUNDI]) {
    const { page, context } = await ouvrir("coach", "/coaching?vue=coach", { width: 1440, height: 900, now });
    try {
      await cinqLus(page);
      assert.ok(await page.locator("[data-refus]").count() > 0);
      for (const taille of [100, 125, 150]) {
        const trop = await page.evaluate(async (taille) => {
          const zone = document.getElementById("coaching"), dit = [], pose = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          document.documentElement.style.fontSize = `${taille}%`;
          for (let l = 1000; l >= 560; l -= 4) {
            zone.style.width = `${l}px`;
            await pose();
            const t = document.querySelector("table[data-co-tableau]");
            if (!t) continue;
            // Le texte est plus ou moins large d'un ordinateur à l'autre, selon ses polices : le tableau le plus serré garde 24 px de reste.
            t.style.width = "0";
            const reste = t.parentElement.clientWidth - t.offsetWidth;
            t.style.width = "";
            if (reste < 24) dit.push([l, reste]);
          }
          zone.style.width = "";
          return dit;
        }, taille);
        assert.deepEqual(trop, [], `${now.toISOString()}, texte à ${taille} %`);
        await page.locator("table[data-co-tableau]").waitFor();
      }
    } finally { await context.close(); }
  }
});

test("dans le menu de l'ordinateur, « Espace coach » tient sur une ligne, même en gras et avec un texte deux fois plus grand", async () => {
  for (const width of [1100, 1440]) {
    const { page, context } = await ouvrir("coach", "/coaching?vue=coach", { width, height: 900 });
    try {
      await page.locator(".asc-rail-link[aria-current]").filter({ hasText: "Espace coach" }).waitFor();
      for (const taille of [100, 150, 200]) {
        // Le menu peut se redessiner entre deux tailles : le lien se cherche dans le même geste que la mesure.
        const reste = await page.evaluate((taille) => {
          document.documentElement.style.fontSize = `${taille}%`;
          const a = [...document.querySelectorAll(".asc-rail-link[aria-current]")].find((l) => l.textContent.includes("Espace coach"));
          const nom = [...a.querySelectorAll("*")].findLast((e) => !e.children.length && e.textContent.trim());
          nom.style.cssText = "white-space: nowrap; width: max-content";
          const { left, width } = nom.getBoundingClientRect(), fin = a.getBoundingClientRect().right - parseFloat(getComputedStyle(a).paddingInlineEnd);
          nom.style.cssText = "";
          return fin - left - width;
        }, taille);
        // Les polices changent d'un ordinateur à l'autre : il reste toujours un peu de place.
        assert.ok(reste >= 8, `${width} px, texte à ${taille} % : ${reste.toFixed(1)} px de reste`);
      }
    } finally { await context.close(); }
  }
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
    await mienne(page);
    // Sans réponse encore, une ligne porte les deux noms : le titre du coach et son portrait, puis la séance de la personne.
    const sienne = page.locator("[data-seance-coach]");
    await sienne.filter({ hasText: /Côtes courtes\s*et Footing, 45\smin/ }).waitFor();
    assert.equal(await page.locator('[data-jour="2027-01-15"] [data-seance]').filter({ hasText: "Footing" }).count(), 0);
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

test("« Garder les deux » depuis la fiche : chacune a sa ligne, et chacune s'ouvre", async () => {
  const { page, context, aller, erreurs } = await ouvrir("regulier", "/coaching", { now: JEUDI, changer: (d) => { duCoach(d); } });
  try {
    await page.locator("[data-prochaine]").waitFor();
    await aller("/prevoir?vue=semaine"); await page.locator("[data-pret]").waitFor();
    await mienne(page); await page.locator("[data-seance-coach]").filter({ hasText: "et Footing" }).click();
    const fiche = page.locator("[data-fiche-coach]"), du15 = page.locator('[data-jour="2027-01-15"] [data-seance]');
    await fiche.getByText("6 × 1 min en côte").waitFor();
    assert.equal(await tient(page), true); await audit(page, "dialog[open]");
    const cadres = await fiche.locator(".feuille-pied > .bt").evaluateAll((l) => l.map((b) => b.getBoundingClientRect()).map((r) => [r.top, r.bottom]));
    assert.ok(cadres.length >= 2 && cadres.slice(1).every(([haut], i) => haut - cadres[i][1] >= 8), "deux boutons ne se touchent pas");
    await fiche.getByRole("button", { name: "Garder les deux" }).click();
    await page.locator(".toast").filter({ hasText: /Séance prévue vendredi 15\sjanvier/ }).waitFor();
    await du15.filter({ hasText: "Côtes courtes" }).waitFor();
    assert.equal(await page.locator("[data-seance-coach]").count(), 0);
    assert.equal(await du15.filter({ hasText: "Côtes courtes" }).locator(".pl-coach").count(), 1); assert.equal(await du15.filter({ hasText: "Footing" }).locator(".pl-coach").count(), 0);
    await du15.filter({ hasText: "Footing" }).click(); await page.locator("dialog.prevoir").waitFor();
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

test("les drapeaux du compte arrivent après l'Accueil : le message et l'invitation à un duo se voient quand même, chacun lu une seule fois", async () => {
  const duo = (d) => { d.rpc.titan_buddy_v1 = { status: "pending", id: "b1", role: "invitee", partner: { id: "u-lea", name: "Léa" }, target: 12, ends_at: null }; };
  const temoin = await ouvrir("coach", "/aujourdhui", { now: JEUDI, changer: duo }), cloche = async (p) => Number(/(\d+) en attente/.exec(await p.locator('a[href="/notifications"]').first().getAttribute("aria-label") || "")?.[1] || 0);
  let attendu;
  try { await temoin.page.locator("[data-messages]").waitFor(); await temoin.page.waitForFunction(() => sessionStorage.getItem("titan_cercle_v1")); await temoin.page.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)))); attendu = await cloche(temoin.page); } finally { await temoin.context.close(); }
  const { page, context, erreurs } = await ouvrir("coach", "/aujourdhui", { now: JEUDI, changer: duo, drapeauxTardifs: true });
  try {
    const ligne = page.locator("[data-messages]"), nombres = async () => Object.fromEntries(await Promise.all(["titan_coach_unread_v1", "titan_buddy_v1", "titan_social_overview", "snapshot"].map(async (nom) => [nom, await lectures(page, nom)])));
    // La première lecture est finie : le cercle est gardé, et l'appareil sait qu'il accompagne quelqu'un.
    await page.waitForFunction(() => sessionStorage.getItem("titan_cercle_v1") && window.TitanCoachMemoire.lire(window.state.user.id));
    await page.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))));
    assert.deepEqual(await nombres(), { titan_coach_unread_v1: 0, titan_buddy_v1: 0, titan_social_overview: 1, snapshot: 1 }, "drapeaux inconnus : rien n'est demandé"); assert.equal(await ligne.count(), 0);
    await page.evaluate(() => window.laisserPasser());
    await ligne.waitFor(); assert.equal((await lu(ligne)).trim(), "Un sportif t’a écrit");
    await page.waitForFunction((n) => document.querySelector('a[href="/notifications"]')?.getAttribute("aria-label")?.includes(`${n} en attente`), attendu);
    const une = { titan_coach_unread_v1: 1, titan_buddy_v1: 1, titan_social_overview: 1, snapshot: 1 };
    assert.deepEqual(await nombres(), une);
    // Le même signal, encore et encore : plus rien ne part.
    await page.evaluate(async () => { for (let i = 0; i < 5; i++) { window.dispatchEvent(new CustomEvent("titan:flags-updated")); await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))); } });
    assert.deepEqual(await nombres(), une); assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
  // La page revient telle quelle, et les drapeaux arrivent pendant qu'elle relit : une demande, pas deux.
  const b = await ouvrir("coach", "/aujourdhui", { now: JEUDI, drapeauxTardifs: true });
  try {
    await b.page.waitForFunction(() => window.TitanCoachMemoire.lire(window.state.user.id));
    await b.page.evaluate(async () => {
      const M = window.TitanCoachMemoire, vraie = M.apprendre, image = () => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))); let finir; M.apprendre = async () => { await new Promise((f) => { finir = f; }); return vraie(); };
      await image(); window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })); window.laisserPasser(); await image(); await image(); finir();
    });
    await b.page.locator("[data-messages]").waitFor(); await b.page.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))));
    assert.equal(await lectures(b.page, "titan_coach_unread_v1"), 1); assert.deepEqual(b.erreurs, []);
  } finally { await b.context.close(); }
});

/* ---------- Après une séance : « C'est la séance de ton coach ? » ---------- */
const RECUE = "00000000-0000-4000-8000-00000000a001";
/** Un compte suivi, sans séance aujourd'hui, à qui le serveur confirme celle qu'il note. taches : ce que son coach lui a proposé. */
const apresSeance = (taches, plus = () => {}) => (d) => {
  const jourA = (x) => new Date(x).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), auj = jourA(Date.now()), cas = d.rpc.titan_coach_portal.cases, l = cas.snapshot.links.find((x) => x.athlete_id === d.owner);
  d.history = d.history.filter((x) => jourA(x.performed_at || x.created_at || x.date) !== auj);
  d.rpc.titan_submit_training_session = { log_id: RECUE, xp: 312, credits: 31, requested_xp: 312, level_after: 14, xp_after: 4797, leveled_up: 0 };
  const cle = (n) => jourA(Date.now() + n * 864e5);
  const rows = taches.map((t, i) => ({ id: `00000000-0000-4000-8000-0000000c000${i}`, link_id: l.id, sport: "running", instructions: "", status: "accepted", revision: 3, created_at: new Date(Date.now() - 2 * 864e5).toISOString(), ...t, planned_date: cle(t.dans || 0) }));
  cas.assignments.cases[l.id] = { revision: l.revision, total: rows.length, rows }; cas.assignment_status = { ok: true };
  plus(d);
};
const resultat = (page) => page.locator('[data-test="resultat"][open]');
async function noterCourse(page, aller) {
  // L'Accueil apprend qu'il y a un coach ; la séance se note ensuite.
  await page.waitForFunction(() => window.TitanCoachMemoire.lire(window.state.user.id)?.coachs.length);
  await aller("/training?sport=running");
  await page.locator(".saisie").waitFor(); await page.locator('[data-k="distance"]').fill("8,2"); await page.locator('[data-k="durM"]').fill("44");
  await page.locator('[data-act="save"]').click(); await resultat(page).locator('[data-xp="confirmee"]').waitFor();
}
const reliees = (page) => page.evaluate(() => window.__connected.rpcCalls.filter(([, a]) => a?.p_action === "assignment_status").map(([, a]) => a.p_data));

for (const [width, height] of TAILLES) test(`après une séance à ${width} px : une question simple ; oui relie et le dit, sans oui rien ne part`, async () => {
  const { page, context, aller, erreurs } = await ouvrir("regulier", "/aujourdhui", { width, height, changer: apresSeance([{ title: "Côtes courtes" }, { title: "Sortie longue", dans: 4 }]) });
  try {
    await noterCourse(page, aller);
    const question = resultat(page).getByRole("region", { name: /C’est la séance de ton coach/ });
    await question.waitFor(); assert.match(await lu(question), /Côtes courtes, prévue/); assert.doesNotMatch(await lu(question), /Sortie longue/);
    assert.deepEqual(await reliees(page), [], "rien sans un oui");
    assert.equal(await tient(page), true); await audit(page, '[data-test="resultat"]');
    await question.getByRole("button", { name: /Oui/ }).click();
    await resultat(page).getByText(/Séance reliée\. Hélène Marchetti.* le voit\./).waitFor();
    assert.deepEqual(await reliees(page), [{ id: "00000000-0000-4000-8000-0000000c0000", revision: 3, status: "completed", session_id: RECUE }]);
    await resultat(page).getByRole("button", { name: "Terminer" }).click(); await page.waitForURL("**/aujourdhui");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("après une séance : non ne relie rien ; deux séances possibles se choisissent ; une panne se dit et se réessaie", async () => {
  const a = await ouvrir("regulier", "/aujourdhui", { changer: apresSeance([{ title: "Côtes courtes" }]) });
  try {
    await noterCourse(a.page, a.aller);
    await resultat(a.page).getByRole("button", { name: "Non", exact: true }).click();
    await a.page.waitForFunction(() => !document.querySelector(".resultat-coach"));
    assert.equal(await a.page.evaluate(() => document.activeElement?.dataset.resultat), "terminer", "le clavier garde sa place");
    assert.deepEqual(await reliees(a.page), []);
  } finally { await a.context.close(); }
  const b = await ouvrir("regulier", "/aujourdhui", { changer: apresSeance([{ title: "Côtes courtes" }, { title: "Footing facile", dans: 1 }], (d) => { delete d.rpc.titan_coach_portal.cases.assignment_status; }) });
  try {
    await noterCourse(b.page, b.aller);
    const choix = resultat(b.page).locator("[data-seance-coach]");
    await choix.first().waitFor(); assert.deepEqual((await choix.evaluateAll((l) => l.map((x) => x.querySelector(".t-ligne").textContent))).map((x) => x.replace(/\s/g, " ")), ["Côtes courtes", "Footing facile"]);
    await choix.nth(1).click(); await resultat(b.page).getByText(/Rien n’est confirmé/).waitFor();
    await b.page.evaluate(() => { window.__connected.fx.rpc.titan_coach_portal.cases.assignment_status = { ok: true }; });
    await choix.nth(1).click(); await resultat(b.page).getByText(/Séance reliée/).waitFor();
    assert.deepEqual((await reliees(b.page)).map((x) => x.id.at(-1)), ["1", "1"]);
    assert.deepEqual(b.erreurs, []);
  } finally { await b.context.close(); }
  // Rien qui colle : pas de question.
  const c = await ouvrir("regulier", "/aujourdhui", { changer: apresSeance([{ title: "Côtes courtes", dans: 3 }, { title: "À voir", status: "proposed" }]) });
  try {
    await noterCourse(c.page, c.aller);
    await c.page.waitForFunction(() => window.__connected.rpcCalls.some(([, a]) => a?.p_action === "assignments"));
    assert.equal(await resultat(c.page).locator(".resultat-coach").count(), 0);
  } finally { await c.context.close(); }
});

test("l'offre a pris fin pendant que la page était ouverte : la feuille le dit, et l'espace se relit derrière elle", async () => {
  const { page, context, erreurs } = await ouvrir("coach", "/coaching?vue=coach", { now: JEUDI });
  try {
    await page.locator("[data-sportif]").first().waitFor();
    await page.evaluate(() => {
      const vrai = window.fetch; let finie = false;
      window.fetch = async (u, o) => {
        const action = String(u).endsWith("/rpc/titan_coach_portal") ? JSON.parse(o.body).p_action : "";
        if (action === "invite") { finie = true; return new Response(JSON.stringify({ message: "COACH_CAPACITY" }), { status: 400, headers: { "Content-Type": "application/json" } }); }
        const r = await vrai(u, o);
        if (action !== "snapshot" || !finie) return r;
        const s = await r.json(); return new Response(JSON.stringify({ ...s, plan: null, capacity: 0, links: s.links.map((l) => ({ ...l, paused: true })) }), { status: 200, headers: { "Content-Type": "application/json" } });
      };
    });
    await page.locator("[data-invite]").first().click();
    const feuille = page.locator("dialog[open]").filter({ has: page.locator("[data-places-pleines]") });
    await feuille.waitFor(); assert.match(await lu(feuille), /Il faut une offre Coach[\s\S]*Suivre des sportifs demande une offre Coach[\s\S]*Voir les offres Coach/);
    assert.doesNotMatch(await lu(feuille), /places sont prises|Arrête un suivi/);
    await page.locator("[data-co-paused-offer]").waitFor(); assert.equal(await page.locator("[data-invite]").count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("toutes les places sont prises : la feuille dit comment en retrouver une, et mène aux offres", async () => {
  const { page, context, erreurs } = await ouvrir("coach", "/coaching?vue=coach", { now: JEUDI });
  try {
    await page.locator("[data-sportif]").first().waitFor();
    await page.evaluate(() => { const vrai = window.fetch; window.fetch = (u, o) => (String(u).endsWith("/rpc/titan_coach_portal") && JSON.parse(o.body).p_action === "invite" ? Promise.resolve(new Response(JSON.stringify({ message: "COACH_CAPACITY" }), { status: 400, headers: { "Content-Type": "application/json" } })) : vrai(u, o)); });
    await page.locator("[data-invite]").first().click();
    const feuille = page.locator("dialog[open]").filter({ has: page.locator("[data-places-pleines]") });
    await feuille.waitFor(); assert.match(await lu(feuille), /Toutes tes places sont prises[\s\S]*Arrête un suivi[\s\S]*annule une invitation[\s\S]*Voir les offres Coach/);
    assert.equal(await feuille.getByRole("link", { name: "Voir les offres Coach" }).getAttribute("href"), "/pour-les-coachs");
    assert.equal(await tient(page), true); await audit(page, "dialog[open]"); assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
