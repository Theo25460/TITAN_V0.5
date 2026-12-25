// Mon coach et Espace coach (lot L8), reprises de la relecture du 24 décembre 2026. Un essai par point, vu en échec avant la correction :
// la note d'une réponse sous son titre, la porte du coach sans compte, l'ordre des propositions, une séance du coach à une seule place du
// planning, l'appareil qui ne sait pas encore, les messages marqués lus seulement s'ils sont montrés, le partage changé ailleurs.
// Comptes de démonstration, drapeaux de la production, réseau coupé, serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { connectedScript } from "../../tools/visual/fixture-connected.mjs";
import { demarrer, ouvrir } from "./_progres.mjs";
import { feuilleAvec, fermees, lu, tient } from "./_coaching.mjs";
demarrer();
const CODE = "a1b2c3".repeat(8), CLE = "titan_mon_coach_v1:";
// Le jour de la page : le navigateur des essais est à l'heure de Paris, la machine peut être à une autre.
const jour = (n) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date(Date.now() + n * 864e5));
const portail = (d) => d.rpc.titan_coach_portal.cases, lienDe = (d) => portail(d).snapshot.links.find((l) => l.athlete_id === d.owner);
const appels = (page, nom = "titan_coach") => page.evaluate((n) => window.__connected.rpcCalls.filter(([x]) => x.startsWith(n)).map(([x, a]) => (a?.p_action ? `${x}:${a.p_action}` : x)), nom);
const envois = (page, action) => page.evaluate((a) => window.__connected.rpcCalls.filter(([, x]) => x?.p_action === a).map(([, x]) => x.p_data), action);
const ident = (n) => `00000000-0000-4000-8000-00000000${n}`;
/** Les séances du coach de la personne, telles que le serveur les donne. */
function seances(d, ...lignes) {
  const l = lienDe(d), rows = lignes.map(([n, status, dans, title, plus = {}]) => ({ id: ident(n), status, sport: "rowing", title, planned_date: jour(dans), created_at: new Date(Date.now() - 864e5).toISOString(), revision: 1, instructions: "", ...plus }));
  portail(d).assignments.cases[l.id] = { revision: l.revision, total: rows.length, rows };
  portail(d).assignment_status = { ok: true };
}
/** Le serveur répond autrement à partir de maintenant ; la page relit, comme au retour du réseau. */
const devient = (page, status) => page.evaluate((s) => { for (const v of Object.values(window.__connected.fx.rpc.titan_coach_portal.cases.assignments.cases)) for (const t of v.rows) if (t.title.includes("du coach")) t.status = s; }, status);
const relire = async (page) => { await page.evaluate(() => dispatchEvent(new Event("online"))); await page.waitForTimeout(700); };
/** Le serveur dit un nouvel état, la page relit, et l'appareil le sait : une page quittée plus tôt n'aurait rien retenu. */
const apprend = async (page, etat) => {
  await devient(page, etat); await relire(page);
  await page.waitForFunction((e) => !window.TitanCoachMemoire.lire(window.state.user.id).seances.some((s) => /du coach/.test(s.titre) && s.etat !== e), etat);
};

/* ---------- 1. UI.choix en liste ---------- */
/** Le titre et la note d'une réponse ne se touchent jamais, et le titre garde la largeur de sa rangée. */
const empietent = (page, zone) => page.locator(zone).last().evaluate((z) => [...z.querySelectorAll('.choix.liste [role="radio"]')].flatMap((b) => {
  const r = b.getBoundingClientRect(), t = b.querySelector(".t-ligne").getBoundingClientRect(), n = b.querySelector(".t-secondaire")?.getBoundingClientRect(), fautes = [];
  if (n && n.top < t.bottom - 1) fautes.push(`la note de « ${b.querySelector(".t-ligne").textContent} » touche son titre`);
  if (t.width < r.width * 0.6 && t.height > 60) fautes.push(`« ${b.querySelector(".t-ligne").textContent} » tient sur ${Math.round(t.width)} px`);
  if (t.right > r.right + 1 || (n && n.right > r.right + 1)) fautes.push("dépasse");
  return fautes;
}));
test("1. l'accord : chaque réponse a sa note dessous, à 320 et 390 px, en taille normale et à 200 %", async () => {
  for (const width of [320, 390]) {
    const { page, context, erreurs } = await ouvrir("nouveau", "/coaching", { width, changer: (d) => { portail(d).preview = { coach_name: "Hélène Marchetti" }; } });
    try {
      await page.locator("#co-code").fill(CODE); await feuilleAvec(page, "[data-accord]").waitFor(); await page.waitForTimeout(400);
      for (const taille of ["100%", "200%"]) {
        await page.evaluate((t) => { document.documentElement.style.setProperty("font-size", t, "important"); }, taille); await page.waitForTimeout(150);
        assert.deepEqual(await empietent(page, "[data-accord]"), [], `${width} px, ${taille}`);
        assert.equal(await tient(page), true, `${width} px, ${taille} : rien ne dépasse`);
      }
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

/* ---------- 2. La porte du coach, sans compte ---------- */
test("2. /coaching?vue=coach sans compte : l'adresse reste, la page parle au coach, et l'inscription y ramène", async () => {
  const { page, context, erreurs } = await ouvrir(null, "/coaching?vue=coach");
  try {
    await page.locator(".co-accueil").waitFor();
    assert.equal(await page.evaluate(() => location.pathname + location.search), "/coaching?vue=coach");
    assert.equal(await page.locator("main h1").first().innerText(), "Espace coach");
    assert.match(await lu(page.locator(".co-accueil")), /Accompagne tes sportifs/); assert.doesNotMatch(await lu(page.locator(".co-accueil")), /Partage tes séances/);
    const vers = await page.locator('.co-accueil a[href^="/login"]').evaluateAll((l) => l.map((a) => [new URL(a.href).searchParams.get("next"), a.getAttribute("href").includes("%2Fcoaching%3Fvue%3Dcoach")]));
    assert.deepEqual(vers, [["/coaching?vue=coach", true], ["/coaching?vue=coach", true]]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
  const autre = await ouvrir(null, "/coaching");
  try { await autre.page.locator(".co-accueil").waitFor(); assert.match(await lu(autre.page.locator(".co-accueil")), /Partage tes séances avec un coach/); assert.deepEqual(await autre.page.locator('.co-accueil a[href^="/login"]').evaluateAll((l) => l.map((a) => new URL(a.href).searchParams.get("next"))), ["/coaching", "/coaching"]); } finally { await autre.context.close(); }
});

/* ---------- 3. L'ordre des propositions ---------- */
test("3. la proposition montrée est la plus proche à venir, aujourd'hui compris ; une ancienne oubliée passe après", async () => {
  for (const [lignes, attendue] of [[[["c301", "proposed", -40, "Vieille séance oubliée"], ["c302", "proposed", 3, "Dans trois jours"], ["c303", "proposed", 0, "Aujourd’hui même"]], "Aujourd’hui même"], [[["c301", "proposed", -40, "Vieille séance oubliée"], ["c304", "proposed", -2, "Avant-hier"]], "Avant-hier"]]) {
    const { page, context } = await ouvrir("regulier", "/coaching", { changer: (d) => seances(d, ...lignes) });
    try {
      await page.locator("[data-proposition] [data-tache]").waitFor();
      assert.match(await lu(page.locator("[data-proposition] [data-tache]")), new RegExp(attendue));
    } finally { await context.close(); }
  }
});

/* ---------- 4. Au Planning, une séance du coach a une seule place ---------- */
/** Ce que le planning montre du coach : le jour, le titre, et si la ligne est la sienne ou celle du planning. */
const duCoach = (page) => page.evaluate(() => [...document.querySelectorAll("[data-jour]")].flatMap((j) => [...j.querySelectorAll(".pl-seance, .pl-puce")].filter((x) => x.querySelector(".pl-coach") || /du coach/.test(x.textContent)).map((x) => `${j.dataset.jour} ${x.querySelector(".pl-coach") ? "portrait" : "sans portrait"}${x.hasAttribute("data-du-coach") ? " (à lui)" : ""}`)));
const planning = async (page) => { await page.locator("[data-pret]").waitFor(); await page.waitForTimeout(300); return duCoach(page); };
/** Un mois montre deux semaines à venir quel que soit le jour où l'essai tourne : la page suivante complète. */
async function partout(page) { const ici = await planning(page); await page.locator('[data-sens="1"]').click(); await page.waitForTimeout(200); return [...new Set([...ici, ...(await duCoach(page))])]; }
async function accepter() {
  let data = null;
  const r = await ouvrir("regulier", "/coaching", { width: 1440, height: 900, changer: (d) => { data = d; seances(d, ["c401", "proposed", 1, "Rameur du coach"]); } });
  // Le serveur garde le planning que la personne enregistre, et l'état de la proposition : la page suivante les relit.
  r.vers = async (ou) => {
    data.profile.game_state.user.schedule = await r.page.evaluate(() => window.state.user.schedule);
    for (const v of Object.values(portail(data).assignments.cases)) for (const t of v.rows) if (/du coach/.test(t.title)) t.status = r.etat;
    await r.context.route((u) => u.pathname === "/js/config.js", async (route) => { const x = await route.fetch(); await route.fulfill({ response: x, body: (await x.text()) + connectedScript(data) }); });
    await r.aller(ou);
  };
  await r.page.getByRole("button", { name: "Ajouter au planning", exact: true }).first().click();
  await r.page.waitForFunction(() => JSON.stringify(window.state.user.schedule || {}).includes("Rameur du coach"));
  r.etat = "accepted"; await apprend(r.page, r.etat);
  return r;
}
const bouger = (page, faire, vers) => page.evaluate(({ faire, vers }) => {
  const PV = window.TitanPrevision, D = window.TitanData, today = window.TitanFormat.dateKey(new Date()), s = window.state.user.schedule;
  const p = [0, 7, 14].flatMap((n) => PV.semaine(D.weekPlan(new Date(Date.now() + n * 864e5)), D.logs(), { today, zone: null }).jours).flatMap((j) => j.prevues).find((x) => /Rameur/.test(x.note));
  D.scenarioSave(faire === "reporter" ? PV.reporter(s, p.id, vers, { today }).schedule : faire === "retirer" ? PV.retirer(s, p.id, { today }).schedule : PV.prevoir(s, { jour: p.jour, sport: p.sport, minutes: 50, note: p.note, remplace: p.id }, { today }).schedule);
}, { faire, vers });
test("4. acceptée : une seule ligne, avec le portrait ; déplacée, le portrait la suit et rien ne reste à l'ancien jour ; retirée, plus rien", async () => {
  for (const loin of [2, 9]) {
    const r = await accepter(), { page, context, vers, erreurs } = r;
    try {
      await vers("/prevoir?vue=mois"); assert.deepEqual(await partout(page), [`${jour(1)} portrait`]);
      await bouger(page, "reporter", jour(loin)); await vers("/prevoir?vue=mois");
      assert.deepEqual(await partout(page), [`${jour(loin)} portrait`], `déplacée de ${loin - 1} jour(s)`);
      await bouger(page, "retirer"); await vers("/prevoir?vue=mois");
      assert.deepEqual(await partout(page), []);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});
test("4. le coach annule : la ligne posée par TITAN et laissée telle quelle s'en va ; celle que la personne a changée reste, sans portrait", async () => {
  for (const [changee, attendu] of [[false, []], [true, [`${jour(1)} sans portrait`]]]) {
    const r = await accepter(), { page, context, vers, erreurs } = r;
    try {
      if (changee) await bouger(page, "minutes");
      r.etat = "cancelled"; await apprend(page, r.etat);
      await vers("/prevoir?vue=mois"); await page.waitForTimeout(400);
      assert.deepEqual(await partout(page), attendu, changee ? "changée par la personne" : "laissée telle quelle");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});
test("4. sur un autre appareil, le même titre et le même sport dans la semaine suffisent", async () => {
  // Deux jours de la même semaine, à venir : le dernier essai de la semaine regarde la suivante.
  const lundi = 8 - (new Date().getDay() || 7);
  const { page, context, erreurs } = await ouvrir("regulier", "/prevoir?vue=mois", { width: 1440, height: 900, changer: (d) => seances(d, ["c402", "accepted", lundi, "Rameur du coach"]) });
  try {
    await page.locator("[data-pret]").waitFor();
    await page.evaluate(({ de, vers }) => {
      const PV = window.TitanPrevision, today = window.TitanFormat.dateKey(new Date()), a = PV.prevoir(window.state.user.schedule || {}, { jour: de, sport: "rowing", note: "Rameur du coach" }, { today });
      window.TitanData.scenarioSave(PV.reporter(a.schedule, a.id, vers, { today }).schedule);
      window.TitanCoachMemoire.retenir(window.state.user.id, { liens: [{ id: "L1", coach_name: "Hélène Marchetti" }], seances: { L1: [{ id: "t1", title: "Rameur du coach", sport: "rowing", planned_date: de, status: "accepted" }] } });
      window.dispatchEvent(new CustomEvent("titan:history-updated"));
    }, { de: jour(lundi), vers: jour(lundi + 3) });
    await page.waitForTimeout(400);
    assert.deepEqual(await partout(page), [`${jour(lundi + 3)} portrait`]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

/* ---------- 5. Un appareil qui ne sait pas encore ---------- */
test("5. appareil neuf : le Planning s'affiche, puis demande une fois qui est le coach ; ensuite plus jamais, même sans coach", async () => {
  for (const [nom, lus, portraits] of [["regulier", ["titan_coach_portal:snapshot", "titan_coach_portal:assignments"], 1], ["nouveau", ["titan_coach_portal:snapshot"], 0]]) {
    const { page, context, aller, erreurs } = await ouvrir(nom, "/prevoir?vue=mois", { width: 1440, height: 900, changer: (d) => { if (nom === "regulier") seances(d, ["c501", "accepted", 1, "Rameur du coach"]); } });
    try {
      await page.waitForFunction((c) => Object.keys(localStorage).some((k) => k.startsWith(c)), CLE, { timeout: 5000 });
      await page.waitForTimeout(300);
      assert.deepEqual(await appels(page), lus, nom);
      if (portraits) assert.equal((await partout(page)).length, portraits, "le portrait arrive sans recharger la page");
      await aller("/prevoir?vue=mois"); await page.waitForTimeout(1200);
      assert.deepEqual(await appels(page), [], `${nom} : la mémoire existe, plus aucune demande`);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

/* ---------- 6. Lu, c'est montré ---------- */
const nonLus = (d, lien, n, more) => { d.rpc.titan_coach_messages_v1.cases[lien].more = more; d.rpc.titan_coach_messages_v1.cases[lien].rows = Array.from({ length: n }, (_x, i) => ({ id: ident(`96${String(i).padStart(2, "0")}`), body: `Message numéro ${i + 1}`, at: new Date(Date.now() - (n - i) * 3600e3).toISOString(), mine: false, read: false })); };
test("6. tous les messages non lus se montrent avant d'être marqués lus ; s'il en reste plus haut, le serveur l'apprend à « Tout lire »", async () => {
  for (const cote of ["athlete", "coach"]) for (const more of [false, true]) {
    let id = "";
    const chemin = cote === "coach" ? "/coaching?vue=coach" : "/coaching";
    const { page, context, erreurs } = await ouvrir(cote === "coach" ? "coach" : "regulier", chemin, { changer: (d) => { const s = portail(d).snapshot.links, l = cote === "coach" ? s.find((x) => /Inès/.test(x.athlete_name)) : lienDe(d); id = l.id; nonLus(d, l.id, 5, more); } });
    try {
      if (cote === "coach") await page.locator(`[data-sportif="${id}"] a`).first().click();
      await page.locator("[data-ct-messages] [role=log] li").first().waitFor(); await page.waitForTimeout(500);
      const vus = await lu(page.locator("[data-ct-messages]"));
      for (let n = 1; n <= 5; n++) assert.match(vus, new RegExp(`Message numéro ${n}`), `${cote} : le message ${n} est à l'écran`);
      const lus = () => appels(page, "titan_coach_messages_read_v1").then((l) => l.length);
      assert.equal(await lus(), more ? 0 : 1, `${cote} : ${more ? "il en reste plus haut, rien n'est dit au serveur" : "tout est montré"}`);
      if (more) { await page.getByRole("button", { name: "Tout lire", exact: true }).click(); await page.waitForTimeout(300); assert.equal(await lus(), 1, `${cote} : « Tout lire » le dit`); }
      // Une autre lecture ne referme pas ce qui était montré.
      await relire(page); assert.match(await lu(page.locator("[data-ct-messages]")), /Message numéro 1/);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

/* ---------- 7. Le partage a changé ailleurs ---------- */
/** Le serveur garde une autre révision que celle de la page : il refuse la première demande, comme en vrai. */
const ailleurs = (page) => page.evaluate(() => {
  const l = window.__connected.fx.rpc.titan_coach_portal.cases.snapshot.links.find((x) => x.athlete_id === window.state.user.id), vrai = window.fetch;
  l.revision += 3; for (const v of [window.__connected.fx.rpc.titan_coach_portal.cases.assignments.cases[l.id]]) if (v) v.revision = l.revision;
  window.fetch = (u, o) => { const c = /titan_coach_portal/.test(String(u?.url || u)) ? JSON.parse(o.body) : null; return ["scope", "revoke"].includes(c?.p_action) && c.p_data.revision !== l.revision ? Promise.resolve(new Response(JSON.stringify({ message: "COACH_CONFLICT" }), { status: 400 })) : vrai(u, o); };
});
test("7. partage changé ailleurs : la page relit le suivi, dit de vérifier, et le second essai aboutit, pour le partage comme pour l'arrêt", async () => {
  for (const geste of ["partage", "arret"]) {
    const { page, context, erreurs } = await ouvrir("regulier", "/coaching", { changer: (d) => { Object.assign(portail(d), { scope: { ok: true }, revoke: { ok: true } }); } });
    try {
      await page.locator("[data-voir-partage]").click(); await feuilleAvec(page, "[data-co-scope]").waitFor(); await ailleurs(page);
      const essai = async () => {
        if (geste === "partage") return void await feuilleAvec(page, "[name=since_date]").locator("[type=submit]").click();
        await page.locator("dialog[open] [data-revoke]").click(); await page.locator('dialog[open] [data-reponse="oui"]').click();
      };
      if (geste === "partage") { await page.locator("[data-scope]").click(); await feuilleAvec(page, "[name=since_date]").waitFor(); await feuilleAvec(page, "[name=since_date]").locator('label:has([name="share_notes"])').click(); }
      await essai();
      await page.getByText(/vient de changer\. Vérifie/).first().waitFor();
      if (geste === "partage") assert.equal(await page.locator('dialog[open] [name="share_notes"]').isChecked(), false, "ce que la personne a retiré reste retiré");
      else if (!(await page.locator("dialog[open] [data-revoke]").count())) { await page.waitForTimeout(500); await fermees(page); await page.locator("[data-voir-partage]").click(); }
      await page.waitForTimeout(500); await essai();
      await page.waitForFunction((a) => window.__connected.rpcCalls.filter(([, x]) => x?.p_action === a).length >= 1, geste === "partage" ? "scope" : "revoke");
      const [dernier] = (await envois(page, geste === "partage" ? "scope" : "revoke")).slice(-1);
      assert.ok(dernier.revision > 3); if (geste === "partage") assert.equal(dernier.share_notes, false);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

/* ---------- Un compte qui part pendant une lecture ---------- */
test("la cloche : un compte parti pendant la lecture de ses séances ne laisse rien de son coach sur l'appareil", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/notifications");
  try {
    const cles = () => page.evaluate((c) => Object.keys(localStorage).filter((k) => k.startsWith(c)), CLE);
    await page.locator('#notifications[aria-busy="false"]').waitFor();
    assert.equal((await cles()).length, 1);
    await page.evaluate((c) => {
      const client = window.titanClient, vrai = client.rpc.bind(client);
      window.tenus = [];
      client.rpc = (nom, a) => (a?.p_action === "assignments" ? Object.assign(new Promise((rendre) => { window.tenus.push(() => rendre(vrai(nom, a))); }), { setHeader() { return this; } }) : vrai(nom, a));
      for (const k of Object.keys(localStorage)) if (k.startsWith(c)) localStorage.removeItem(k);
      // La cloche oublie, puis relit : une première lecture, tenue ici.
      window.dispatchEvent(new Event("titan:account-changing")); window.dispatchEvent(new Event("titan:account-changed"));
    }, CLE);
    await page.waitForFunction(() => window.tenus.length > 0);
    await page.evaluate(() => {
      window.titanAccountTransition = { active: true, epoch: (window.titanAccountTransition?.epoch || 0) + 1 };
      window.dispatchEvent(new Event("titan:account-changing"));
      for (const rendre of window.tenus) rendre();
    });
    await page.waitForTimeout(300);
    assert.deepEqual(await cles(), []);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
