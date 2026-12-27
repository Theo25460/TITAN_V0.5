// Mon coach et Espace coach, lot L8 : les critères COA-01 à COA-07 (COA-05, répondre depuis l'application, est dans mobile/__tests__), les
// deux partages possibles au mot près, les appels, et ce que le coach laisse dans le Planning, le Profil et les Réglages.
// Reprend aussi les essais du coaching qui vivaient dans smoke.e2e.mjs (vues au clavier) et b2-aventure-communaute-atelier-coaching.e2e.mjs (retiré, il ne restait qu’eux).
// Comptes de démonstration, drapeaux de la production, réseau coupé, serveur simulé.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { demarrer, etat, ouvrir, retiree } from "./_progres.mjs";
import { audit, chezLeCoach, feuilleAvec, fermees, lu, tient } from "./_coaching.mjs";
demarrer();
const CODE = "a1b2c3".repeat(8);
const RETOURS = JSON.parse(readFileSync(new URL("../fixtures/coach-feedback.json", import.meta.url), "utf8"));
const appels = (page, motif = /coach/) => page.evaluate((m) => window.__connected.rpcCalls.filter(([n]) => new RegExp(m).test(n)).map(([n, a]) => (a?.p_action ? `${n}:${a.p_action}` : n)), motif.source);
const envois = (page, action) => page.evaluate((a) => window.__connected.rpcCalls.filter(([, x]) => x?.p_action === a).map(([, x]) => x.p_data), action);
const adresse = (page) => page.evaluate(() => location.pathname + location.search + location.hash);
const titre = (page) => page.locator("main h1").first().innerText();
/** L'élément tient en entier dans l'écran ouvert, au-dessus de la barre du bas, sans défiler. */
async function visible(page, zone, nom) {
  const b = await zone.boundingBox(), bas = await page.evaluate(() => { const t = document.querySelector(".asc-tabbar"), r = t?.getBoundingClientRect(); return r && r.height && r.top > 0 && getComputedStyle(t).display !== "none" ? r.top : innerHeight; });
  assert.ok(b && b.y >= 0 && b.y + b.height <= bas + 1, `${nom} : ${b ? `${Math.round(b.y)} à ${Math.round(b.y + b.height)}` : "absent"}, écran ${bas}`);
  assert.equal(await page.evaluate(() => scrollY), 0, `${nom} : sans défiler`);
}

test("COA-01 : le dernier message, la réponse et la prochaine séance se voient sans défiler, au téléphone et sur un ordinateur", async () => {
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    const { page, context, erreurs } = await ouvrir("regulier", "/coaching", { width, height });
    try {
      const messages = page.locator("[data-ct-messages] [role=log] li"), tache = page.locator('[data-tache][data-statut="proposed"]').first();
      await tache.waitFor(); await messages.first().waitFor();
      await visible(page, page.locator("[data-co-card]"), "le coach");
      await visible(page, messages.last(), "le dernier message");
      await visible(page, page.locator("#co-message"), "la réponse");
      await visible(page, tache, "la séance proposée");
      await visible(page, page.getByRole("button", { name: "Ajouter au planning", exact: true }).first(), "Ajouter au planning");
      await visible(page, page.getByRole("button", { name: "En discuter", exact: true }).first(), "En discuter");
      assert.equal(await page.locator("#coaching .bt.j").filter({ visible: true }).count(), 1, "un seul bouton plein");
      assert.equal(await tient(page), true);
      await audit(page, "main");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("Mon coach : « En discuter » met la séance dans la réponse, « Ajouter au planning » l'accepte et la pose, sans toucher la semaine déjà prévue", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/coaching", { changer: (d) => { d.rpc.titan_coach_portal.cases.assignment_status = { ok: true }; } });
  try {
    const tache = page.locator('[data-tache][data-statut="proposed"]').first(); await tache.waitFor();
    const seance = await lu(tache.locator(".t-ligne"));
    await page.getByRole("button", { name: "En discuter", exact: true }).first().click();
    assert.ok((await page.locator("#co-message").inputValue()).replace(/[\u00a0\u202f]/g, " ").includes(seance));
    assert.equal(await page.locator("#co-message").evaluate((x) => x === document.activeElement), true);
    assert.equal((await envois(page, "assignment_status")).length, 0, "rien n'est répondu au coach");
    const avant = await page.evaluate(() => JSON.stringify(window.state.user.schedule || {}));
    await page.getByRole("button", { name: "Ajouter au planning", exact: true }).first().click();
    await page.waitForFunction(() => window.__connected.rpcCalls.some(([, a]) => a?.p_action === "assignment_status"));
    const [envoi] = await envois(page, "assignment_status");
    assert.equal(envoi.status, "accepted"); assert.deepEqual(Object.keys(envoi).sort(), ["id", "revision", "status"]);
    await page.waitForFunction((a) => JSON.stringify(window.state.user.schedule || {}) !== a, avant);
    assert.equal(await page.evaluate((nom) => JSON.stringify(window.state.user.schedule).includes(nom.slice(0, 20)), seance), true, "la séance est dans le planning de la personne");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("COA-02 : cinq sportifs se comparent sans défiler, « à voir d'abord » en haut, et chaque action dit quoi faire", async () => {
  // Un jeudi : le lundi et le mardi, la colonne montre la semaine passée (F3, coach-juste.e2e.mjs).
  const { page, context, erreurs } = await ouvrir("coach", "/coaching?vue=coach", { width: 1440, height: 900, now: new Date("2027-01-14T10:00:00Z") });
  try {
    const rangs = page.locator("[data-co-tableau] tbody tr");
    await page.waitForFunction(() => { const r = [...document.querySelectorAll("[data-co-tableau] tbody tr")]; return r.length === 5 && r.every((x) => !x.querySelector(".co-attend")); });
    for (let i = 0; i < 5; i++) await visible(page, rangs.nth(i), `le sportif ${i + 1}`);
    assert.deepEqual(await page.locator("[data-co-tableau] thead th").allInnerTexts(), ["Sportif", "12 semaines", "Cette semaine", "Prévu", "Dernière séance", "À faire"]);
    // La réponse attendue d'abord, puis les autres gestes ; une personne qui n'a besoin de rien ne passe jamais devant.
    const gestes = await rangs.evaluateAll((l) => l.map((x) => x.dataset.action));
    assert.equal(gestes[0], "repondre", gestes.join()); assert.equal(await rangs.first().locator("a .t-ligne").innerText(), "Inès Belkacem");
    const poids = gestes.map((g) => (g ? 0 : 1)); assert.deepEqual(poids, [...poids].sort(), `les rangs sans rien à faire en dernier : ${gestes}`);
    assert.equal(await page.getByRole("button", { name: "Répondre à Inès Belkacem" }).count() || await rangs.first().getByRole("button").count(), 1);
    // Lire la suite est un geste ; l'ordre ne bouge plus une fois la liste touchée.
    const debut = await rangs.evaluateAll((l) => l.map((x) => x.dataset.sportif));
    await page.locator("[data-suite-sportifs]").click();
    await page.waitForFunction(() => document.querySelectorAll("[data-co-tableau] tbody tr").length === 8);
    assert.deepEqual((await rangs.evaluateAll((l) => l.map((x) => x.dataset.sportif))).slice(0, 5), debut);
    assert.equal(await tient(page), true);
    await audit(page, "main");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("COA-02 au téléphone : une liste, le nom, une phrase, un geste ; « Répondre » ouvre la conversation, le retour rend la liste", async () => {
  for (const width of [320, 390]) {
    const { page, context, erreurs } = await ouvrir("coach", "/coaching?vue=coach", { width });
    try {
      const rangs = page.locator("[data-co-tableau] [data-sportif]");
      await page.waitForFunction(() => document.querySelectorAll("[data-co-tableau] [data-sportif]").length === 5 && document.querySelector('[data-co-tableau] [data-action="repondre"]'));
      assert.equal(await page.locator("[data-co-tableau]").evaluate((x) => x.tagName), "UL");
      assert.equal(await tient(page), true, `${width}`);
      const petites = await page.locator("#coaching :is(a, button)").filter({ visible: true }).evaluateAll((l) => l.filter((x) => { const r = x.getBoundingClientRect(), autour = x.classList.contains("puce") ? -2 * (parseFloat(getComputedStyle(x, "::after").top) || 0) : 0; return r.height + autour < 43.5 || r.width < 43.5; }).map((x) => x.outerHTML.slice(0, 120)));
      assert.deepEqual(petites, []);
      await rangs.first().getByRole("button", { name: /Répondre/ }).click();
      await page.locator("#co-message").waitFor();
      assert.equal(await titre(page), "Inès Belkacem"); assert.match(await adresse(page), /onglet=messages&sportif=/);
      await page.locator("[data-ct-messages] [role=log]").getByText(/Oui, jambes légères/).waitFor(); // la conversation arrive après le champ
      await page.goBack();
      await rangs.first().waitFor(); assert.equal(await adresse(page), "/coaching?vue=coach");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("un message commencé reste à son sportif : ouvrir une autre conversation ne l'y porte pas, y revenir le retrouve, l'envoi ne l'envoie qu'à lui", async () => {
  const { page, context, erreurs } = await ouvrir("coach", "/coaching?vue=coach&onglet=messages", { width: 1440, height: 900, changer: (d) => { d.rpc.titan_coach_message_send_v1 = "m9"; } });
  try {
    const lignes = page.locator("[data-conversation]"), champ = page.locator("#co-message"), envoyes = () => page.evaluate(() => window.__connected.rpcCalls.filter(([n]) => n === "titan_coach_message_send_v1").map(([, a]) => a));
    await lignes.nth(1).waitFor();
    const [un, deux] = await lignes.evaluateAll((l) => l.slice(0, 2).map((x) => x.dataset.conversation)), ouvrirLa = async (id) => { await page.locator(`[data-conversation="${id}"]`).click(); await page.locator(`#co-message[data-pour="${id}"]`).waitFor(); };
    await ouvrirLa(un); await champ.fill("Pour toi seulement");
    await ouvrirLa(deux); assert.equal(await champ.inputValue(), "", "le champ d'un autre sportif est vide");
    await champ.fill("Et à toi");
    await ouvrirLa(un); assert.equal(await champ.inputValue(), "Pour toi seulement");
    await champ.press("Enter"); await page.waitForFunction(() => window.__connected.rpcCalls.some(([n]) => n === "titan_coach_message_send_v1"));
    await page.waitForFunction(() => document.getElementById("co-message")?.value === "");
    assert.deepEqual(await envoyes(), [{ p_link: un, p_body: "Pour toi seulement" }]);
    await ouvrirLa(deux); assert.equal(await champ.inputValue(), "Et à toi");
    await ouvrirLa(un); assert.equal(await champ.inputValue(), "", "parti, il ne revient pas");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

for (const refuse of [false, true]) test(`un envoi en route pendant que le coach change de conversation ne part qu'à son sportif${refuse ? " ; refusé, le texte l'attend chez lui" : ""}`, async () => {
  const { page, context, erreurs } = await ouvrir("coach", "/coaching?vue=coach&onglet=messages", { width: 1440, height: 900, changer: (d) => { d.rpc.titan_coach_message_send_v1 = "m9"; } });
  try {
    const lignes = page.locator("[data-conversation]"), champ = page.locator("#co-message"), chez = (id) => page.locator(`#co-message[data-pour="${id}"]`).waitFor();
    await lignes.nth(1).waitFor();
    const [un, deux] = await lignes.evaluateAll((l) => l.slice(0, 2).map((x) => x.dataset.conversation));
    await page.locator(`[data-conversation="${un}"]`).click(); await chez(un);
    await champ.fill("Pour toi seulement");
    await page.evaluate((r) => {
      const vrai = window.fetch, srv = window.srv = { appels: [], rendre: null };
      window.fetch = (ou, init) => {
        if (!String(ou).includes("titan_coach_message_send_v1")) return vrai(ou, init);
        srv.appels.push(JSON.parse(init.body));
        return new Promise((ok) => { srv.rendre = () => ok(r ? new Response('{"message":"UNAVAILABLE"}', { status: 500 }) : vrai(ou, init)); });
      };
    }, refuse);
    await champ.press("Enter"); await page.waitForFunction(() => window.srv.rendre);
    await page.locator(`[data-conversation="${deux}"]`).click();
    await page.evaluate(() => window.srv.rendre());
    await chez(deux); await page.waitForTimeout(300);
    assert.equal(await champ.inputValue(), "", "rien du message de l'un n'arrive chez l'autre");
    await champ.press("Enter"); await page.waitForTimeout(100);
    assert.deepEqual(await page.evaluate(() => window.srv.appels), [{ p_link: un, p_body: "Pour toi seulement" }]);
    await page.locator(`[data-conversation="${un}"]`).click(); await chez(un);
    assert.equal(await champ.inputValue(), refuse ? "Pour toi seulement" : "");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("COA-03 : ni « (s) », ni « UTC », ni « sRPE », ni mots techniques, sur chaque écran et dans chaque feuille", async () => {
  const INTERDITS = /\((?:s|e|es)\)|\bUTC\b|sRPE|\bRPE\b|Suivi sportif|\bCap\b|\bcheck-in\b|UTC/;
  // Les messages sont de vraies phrases de la personne et de son coach : elles ne sont pas relues ici, même arrivées en retard.
  const sansMessages = (page) => page.evaluate(() => document.querySelectorAll('[role="log"], [data-conversation] .t-secondaire').forEach((x) => { x.textContent = ""; }));
  const propre = async (page, ou) => { await sansMessages(page); const t = await page.evaluate(() => [document.querySelector("main"), ...document.querySelectorAll("dialog[open]")].map((x) => x.innerText).join("\n")); assert.doesNotMatch(t.replace(/« [^»]*»/g, ""), INTERDITS, ou); };
  const { page, context, aller, erreurs } = await ouvrir("regulier", "/coaching");
  try {
    await page.locator("[data-voir-partage]").first().waitFor(); await propre(page, "Mon coach");
    for (const s of ["[data-voir-partage]", "[data-point]", "[data-tache]", "[data-join-autre]"]) {
      await page.locator(s).first().click(); await page.locator("dialog[open]").waitFor(); await page.waitForTimeout(500); await propre(page, s);
      await page.keyboard.press("Escape"); await fermees(page);
    }
    await aller("/coaching?vue=coach"); await page.locator("[data-sportif]").first().waitFor(); await propre(page, "Espace coach");
    await page.locator("[data-sportif] a").first().click(); await page.locator("[data-propose]").waitFor(); await propre(page, "un sportif");
    for (const s of ["[data-propose]", "[data-bilan-ouvrir]", "[data-calendrier]", "[data-voir-etendue]"]) {
      await page.locator(s).first().click(); await page.locator("dialog[open]").waitFor(); await page.waitForTimeout(600); await propre(page, s);
      await page.keyboard.press("Escape"); await fermees(page);
    }
    await aller("/coaching?vue=coach&onglet=messages"); await page.waitForTimeout(500); await propre(page, "Messages");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

for (const [choix, details] of [["seances", { share_details: false, share_notes: false }], ["ressenti", { share_details: false, share_notes: true }]]) {
  test(`COA-04 : accepter un coach en trois touchers, « ${choix} » n'ouvre que ce qu'il dit`, async () => {
    const { page, context, erreurs } = await ouvrir("nouveau", "/coaching", { changer: (d) => {
      const c = d.rpc.titan_coach_portal.cases; c.preview = { coach_name: "Hélène Marchetti", expires_at: new Date(Date.now() + 864e5).toISOString() }; c.accept = { id: "lien-neuf" };
    } });
    try {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]); await page.evaluate((c) => navigator.clipboard.writeText(`Mon code : ${c}`), CODE);
      let touches = 0; const toucher = async (z) => { touches++; await z.click(); };
      await toucher(page.locator("[data-coller]"));
      const accord = feuilleAvec(page, "[data-accord]"); await accord.waitFor();
      assert.match(await lu(accord), /Partager avec Hélène Marchetti/);
      // Aucune réponse n'est cochée d'avance, et sans réponse rien ne part.
      assert.equal(await accord.locator('[aria-checked="true"], [aria-pressed="true"], [aria-selected="true"], input:checked').count(), 0);
      assert.equal(await accord.locator('input[name="choix"]').inputValue(), "");
      assert.deepEqual(await envois(page, "accept"), []);
      assert.match(await lu(accord), /tes notes de séance/); assert.match(await lu(accord), /note d’effort n’est jamais envoyée/i);
      assert.equal(await accord.locator('input[type="checkbox"], [role="switch"]').count(), 0, "le détail se règle ensuite, dans « Ce que mon coach voit »");
      // Sans réponse, chaque réponse montre son cercle vide ; la coche prend la place du cercle de celle qui est choisie.
      const dessin = () => accord.locator('[role="radio"]').evaluateAll((rs) => rs.map((r) => ({ cercle: getComputedStyle(r, "::after").width, trait: getComputedStyle(r, "::after").borderTopWidth, coche: getComputedStyle(r.querySelector(".t-icon:last-child")).display })));
      assert.deepEqual(await dessin(), Array(2).fill({ cercle: "22px", trait: "2px", coche: "none" }));
      assert.equal(await accord.getByRole("radio", { checked: false }).count(), 2);
      await audit(page, "dialog[open]");
      await toucher(accord.locator(`[data-choix="${choix}"]`));
      assert.equal(await accord.getByRole("radio", { checked: true }).getAttribute("data-choix"), choix);
      assert.deepEqual((await dessin()).map((x) => x.coche === "none"), ["seances", "ressenti"].map((x) => x !== choix));
      await toucher(accord.getByRole("button", { name: "Partager avec Hélène Marchetti", exact: true }));
      await page.waitForFunction(() => window.__connected.rpcCalls.some(([, a]) => a?.p_action === "accept"));
      assert.equal(touches, 3);
      // Cette personne a un nom : la question du nom est là, et ne prend aucun toucher.
      assert.deepEqual(await page.evaluate(() => [Boolean(window.TitanNom), window.TitanNom?.provisoire(window.state.user.name)]), [true, false]);
      assert.equal(await page.getByRole("dialog", NOM).count(), 0);
      const aujourdhui = new Date().toISOString().slice(0, 10);
      assert.deepEqual(await envois(page, "accept"), [{ token: CODE, since_date: aujourdhui, sport: null, ...details, consent: true }]);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  });
}

test("COA-04 : sans réponse, le bouton explique et n'envoie rien ; un mauvais code ne demande rien au serveur", async () => {
  const { page, context } = await ouvrir("nouveau", "/coaching", { changer: (d) => { d.rpc.titan_coach_portal.cases.preview = { coach_name: "Hélène Marchetti" }; } });
  try {
    await page.locator("#co-code").fill("bonjour"); await page.locator("#co-code").press("Enter");
    await page.getByText("Ce code n’est pas complet.", { exact: false }).waitFor();
    assert.deepEqual(await envois(page, "preview"), []);
    await page.locator("#co-code").fill(CODE); // un code entier se vérifie dès qu'il est écrit
    const accord = feuilleAvec(page, "[data-accord]"); await accord.waitFor();
    await accord.getByRole("button", { name: /^Partager avec/ }).click();
    await accord.getByText("Choisis ce que tu partages.", { exact: true }).waitFor();
    assert.deepEqual(await envois(page, "accept"), []);
  } finally { await context.close(); }
});

/* ENT-02 : « Athlète », le nom posé à l'inscription, n'est montré à personne sans l'avoir demandé. */
const NOM = { name: "Choisir ton nom" };
const sansNom = (plus) => (d) => { d.profile.username = d.profile.game_state.user.name = "Athlète"; d.rpc.titan_save_profile_state = { ...d.profile, username: "Inès" }; plus(d.rpc.titan_coach_portal.cases, d); };
const partis = (page, ...noms) => page.evaluate((l) => window.__connected.rpcCalls.map(([n, a]) => a?.p_action || n).filter((n) => l.includes(n)), noms);
test("ENT-02, COA-04 : sans nom choisi, accepter un coach le demande d'abord ; refermer n'envoie rien ; choisi, l'accord part une seule fois, tel quel", async () => {
  const { page, context, erreurs } = await ouvrir("nouveau", "/coaching", { changer: sansNom((c) => { c.preview = { coach_name: "Hélène Marchetti" }; c.accept = { id: "lien-neuf" }; }) });
  try {
    await page.locator("#co-code").fill(CODE);
    const accord = feuilleAvec(page, "[data-accord]"); await accord.waitFor();
    const partager = accord.getByRole("button", { name: "Partager avec Hélène Marchetti", exact: true }), question = page.getByRole("dialog", NOM);
    // Sans réponse, l'accord le dit : le nom ne se demande que pour un envoi.
    await partager.click(); await accord.getByText("Choisis ce que tu partages.", { exact: true }).waitFor(); assert.equal(await question.count(), 0);
    await accord.locator('[data-choix="ressenti"]').click();
    for (const fermer of [() => question.getByRole("button", { name: "Fermer", exact: true }).click(), () => page.keyboard.press("Escape")]) {
      await partager.click(); await question.waitFor();
      await fermer(); await question.waitFor({ state: "detached" }); await retiree(page);
      assert.deepEqual(await partis(page, "accept", "titan_save_profile_state"), [], "refermée, la question n'envoie rien");
      assert.equal(await accord.getByRole("radio", { checked: true }).getAttribute("data-choix"), "ressenti", "l'accord attend, sa réponse aussi");
      assert.equal(await partager.isEnabled(), true);
    }
    await partager.click(); await question.waitFor(); await audit(page, "dialog[open]");
    await question.getByRole("textbox").fill("Inès");
    await question.getByRole("button", { name: "Enregistrer", exact: true }).dblclick();
    await page.waitForFunction(() => window.__connected.rpcCalls.some(([, a]) => a?.p_action === "accept"));
    await fermees(page); await page.waitForTimeout(300);
    assert.deepEqual(await partis(page, "accept", "titan_save_profile_state"), ["titan_save_profile_state", "accept"], "le nom d'abord, l'accord ensuite, une fois chacun");
    assert.deepEqual(await envois(page, "accept"), [{ token: CODE, since_date: new Date().toISOString().slice(0, 10), sport: null, share_details: false, share_notes: true, consent: true }]);
    assert.equal(await page.evaluate(() => window.state.user.name), "Inès");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
test("ENT-02 : un coach sans nom choisi le choisit avant de créer un code ; demander un code et écrire dans un suivi accepté ne le demandent jamais", async () => {
  const { page, context, erreurs } = await ouvrir("coach", "/coaching?vue=coach", { changer: sansNom((c) => { c.invite = { id: "i-neuf", token: CODE, expires_at: new Date(Date.now() + 6048e5).toISOString() }; }) });
  try {
    const inviter = page.locator("[data-invite]").filter({ visible: true }).first(), question = page.getByRole("dialog", NOM); await inviter.waitFor();
    await inviter.click(); await question.waitFor(); await page.keyboard.press("Escape"); await question.waitFor({ state: "detached" }); await retiree(page);
    assert.deepEqual(await partis(page, "invite", "titan_save_profile_state"), [], "refermée, aucun code n'est créé");
    await inviter.click(); await question.getByRole("button", { name: "Plus tard", exact: true }).click();
    await page.locator("#co-token").waitFor();
    assert.equal(await page.locator("#co-token").inputValue(), CODE);
    assert.deepEqual(await partis(page, "invite", "titan_save_profile_state"), ["invite"], "un seul code, et rien à enregistrer");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
  const b = await ouvrir("nouveau", "/coaching", { changer: sansNom(() => {}) });
  try {
    await b.context.grantPermissions(["clipboard-read", "clipboard-write"]); await b.page.evaluate(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); });
    await b.page.locator("[data-demander]").click(); await b.page.waitForFunction(async () => (await navigator.clipboard.readText()).includes("/coaching?vue=coach"));
    assert.equal(await b.page.getByRole("dialog", NOM).count(), 0); assert.deepEqual(b.erreurs, []);
  } finally { await b.context.close(); }
  const s = await ouvrir("regulier", "/coaching", { changer: sansNom((_c, d) => { d.rpc.titan_coach_message_send_v1 = { ok: true }; }) });
  try {
    await s.page.locator("#co-message").fill("Bien reçu."); await s.page.locator("#co-message").press("Enter");
    await s.page.waitForFunction(() => window.__connected.rpcCalls.some(([n]) => n === "titan_coach_message_send_v1"));
    assert.equal(await s.page.getByRole("dialog", NOM).count(), 0); assert.deepEqual(s.erreurs, []);
  } finally { await s.context.close(); }
});

test("COA-06 : sans coach, rien dans la navigation ; le Profil propose « Inviter mon coach », et l'espace coach ne se montre qu'à un coach", async () => {
  // Le coaching ne répond pas : rien n'a été lu, la ligne garde son nom.
  const muet = await ouvrir("nouveau", "/profile", { changer: (d) => { delete d.rpc.titan_coach_portal.cases.snapshot; } });
  try {
    await muet.page.waitForFunction(() => window.__connected.rpcCalls.some(([, a]) => a?.p_action === "snapshot"));
    assert.equal(await muet.page.evaluate(() => window.TitanCoachMemoire.lire(window.state.user.id)), null);
    assert.equal(await muet.page.locator('[data-rangee="coach"]').innerText().then((t) => t.trim()), "Mon coach", "tant que rien n'a été lu, la ligne garde son nom");
    assert.equal(await muet.page.locator('[data-rangee="espace-coach"]').count(), 0);
  } finally { await muet.context.close(); }
  for (const [nom, width] of [["nouveau", 390], ["nouveau", 1440]]) {
    const { page, context, aller, erreurs } = await ouvrir(nom, "/profile", { width, height: 900 });
    try {
      // F3 : le Profil d'un appareil neuf demande lui-même, sans attendre une visite de Coaching.
      await page.locator('[data-rangee="coach"]').getByText("Inviter mon coach", { exact: true }).waitFor();
      await page.locator('[data-rangee="coach"]').click(); await page.locator("[data-sans-coach]").waitFor();
      assert.equal(await titre(page), "Inviter mon coach");
      assert.equal(await page.locator('nav a[href^="/coaching"]').filter({ visible: true }).count(), 0, "ni « Mon coach » ni « Espace coach » dans la navigation");
      await aller("/profile");
      await page.locator('[data-rangee="coach"]').getByText("Inviter mon coach", { exact: true }).waitFor();
      assert.equal(await page.locator('[data-rangee="espace-coach"]').count(), 0);
      await aller("/reglages#confidentialite"); await page.locator("[data-clear-cache]").waitFor();
      assert.equal(await page.locator("[data-coach-voit]").count(), 0, "sans coach, aucune rangée « Ce que mon coach voit »");
      // Ce que l'appareil croit peut être ancien : la porte de l'arrêt du partage reste là.
      assert.equal(await lu(page.locator("[data-mon-coach]")), "Mon coach"); assert.equal(await page.locator("[data-mon-coach]").getAttribute("href"), "/coaching");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
  const { page, context, aller } = await ouvrir("regulier", "/coaching");
  try {
    await page.locator("[data-co-card]").waitFor(); await aller("/profile");
    await page.locator('[data-rangee="coach"]').getByText("Mon coach", { exact: true }).waitFor();
    assert.equal(await page.locator('.asc-tabbar a[href^="/coaching"]').count(), 0);
  } finally { await context.close(); }
});

test("COA-07 : trois onglets au plus ; Programmes n'existe que si son drapeau est ouvert", async () => {
  const onglets = (page) => page.getByRole("navigation", { name: "Espace coach" }).getByRole("link").allInnerTexts();
  for (const [ouvert, attendus] of [[false, ["Sportifs", "Messages"]], [true, ["Sportifs", "Programmes", "Messages"]]]) {
    const { page, context, erreurs } = await ouvrir("coach", "/coaching?vue=coach", { changer: (d) => { if (ouvert) { d.flags["screens.coach_programs"] = true; d.rpc.titan_feature_flags_v1.flags["screens.coach_programs"] = true; } } });
    try {
      await page.locator("[data-sportif]").first().waitFor();
      assert.deepEqual(await onglets(page), attendus);
      if (!ouvert) {
        assert.doesNotMatch(await lu(page.locator("main")), /programme|groupe|bilan de cycle|bientôt/i, "fermé : ni entrée, ni message, ni place vide");
        await page.goto(`${etat.base}${chezLeCoach("", "programmes")}`); await page.locator("[data-sportif]").first().waitFor();
        assert.equal(await page.locator('[aria-current="page"]').filter({ hasText: "Sportifs" }).count(), 1, "l'ancienne adresse mène aux sportifs");
      }
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("les vues au clavier : chaque onglet est un lien, seul Entrée ouvre, le clavier garde sa place pendant une lecture et rien ne part avant", async () => {
  for (const width of [360, 1280]) {
    const { page, context, erreurs } = await ouvrir("coach", "/coaching?vue=coach", { width });
    try {
      await page.waitForFunction(() => document.querySelectorAll("[data-co-tableau] [data-sportif]").length === 5); await page.waitForTimeout(400);
      const nav = page.getByRole("navigation", { name: "Espace coach" }), liens = nav.getByRole("link"), avant = await appels(page);
      await liens.first().focus(); await page.keyboard.press("Tab");
      assert.equal(await liens.last().evaluate((a) => a === document.activeElement), true, "Tab passe d'une vue à l'autre");
      assert.equal(await liens.first().getAttribute("aria-current"), "page", "le clavier seul n'ouvre rien"); assert.deepEqual(await appels(page), avant);
      // Le réseau revient : la page se relit et se redessine, le lien garde le clavier.
      await page.evaluate(() => dispatchEvent(new Event("online"))); await page.waitForTimeout(700);
      assert.equal(await liens.last().evaluate((a) => a === document.activeElement), true, "un nouveau dessin ne vole pas le clavier");
      await page.keyboard.press("Enter"); await page.locator("[data-conversations]").waitFor();
      assert.equal(await nav.locator('[aria-current="page"]').innerText(), "Messages"); assert.equal(await nav.locator('[aria-current="page"]').count(), 1);
      assert.equal(await page.locator("main h1").first().evaluate((h) => h === document.activeElement), true, "la nouvelle vue s'annonce par son titre");
      // Le clavier d'un contrôle hors de la page reste où il est.
      await page.evaluate(() => { const b = document.createElement("button"); b.id = "dehors"; b.textContent = "Dehors"; document.getElementById("coaching").before(b); b.focus(); dispatchEvent(new Event("online")); }); await page.waitForTimeout(700);
      assert.equal(await page.evaluate(() => document.activeElement.id), "dehors");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("une panne se dit, se réessaie, et ne ferme aucune porte", async () => {
  for (const chemin of ["/coaching", "/coaching?vue=coach"]) {
    const { page, context, erreurs } = await ouvrir("regulier", chemin);
    try {
      await page.evaluate(() => { const vrai = window.fetch; window.panne = true; window.fetch = (u, o) => (window.panne && /titan_coach_portal/.test(String(u?.url || u)) ? Promise.resolve(new Response(JSON.stringify({ message: "UNAVAILABLE" }), { status: 503 })) : vrai(u, o)); dispatchEvent(new Event("online")); });
      const encore = page.locator("[data-reessayer]"); await encore.waitFor();
      assert.match(await lu(page.locator("#coaching")), /Rien n’est confirmé|Réessaie/);
      if (chemin === "/coaching") assert.equal(await page.locator("[data-co-retour]").getAttribute("href"), "/profile");
      await page.evaluate(() => { window.panne = false; }); await encore.click();
      await page.locator(chemin === "/coaching" ? "[data-co-card]" : "[data-sportif]").first().waitFor();
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("les appels : jamais plus qu'avant ; l'accueil du coach lit cinq sportifs, trois à la fois", async () => {
  // Avant la reconstruction, relevé sur le même serveur simulé : 9 appels pour Mon coach, 11 pour l'espace coach, 1 sans coach.
  // F3 : un appel de plus pour le coach, un seul pour tous les suivis, la date de leur dernière séance. Sans lui, un absent restait en bas.
  for (const [nom, chemin, plafond, attente] of [["nouveau", "/coaching", 1, "[data-sans-coach]"], ["regulier", "/coaching", 5, "[data-tache]"], ["coach", "/coaching?vue=coach", 9, "[data-suite-sportifs]"]]) {
    const { page, context } = await ouvrir(nom, chemin, { changer: () => {} });
    try {
      await page.locator(attente).first().waitFor(); await page.waitForTimeout(900);
      const lus = await appels(page), tables = await page.evaluate(() => window.__connected.fromCalls.filter((t) => /coach/.test(t)).length);
      assert.ok(lus.length + tables <= plafond, `${nom} ${chemin} : ${lus.length + tables} appels, ${plafond} au plus : ${lus}`);
      if (nom === "coach") assert.equal(lus.filter((x) => x.endsWith(":sessions")).length, 5);
      assert.equal(lus.filter((x) => x.startsWith("titan_coach_last_sessions_v1")).length, nom === "coach" ? 1 : 0);
    } finally { await context.close(); }
  }
});

/* ---------- Ce que le coach laisse ailleurs : Planning, Réglages, mémoire de l'appareil ---------- */
const CLE = "titan_mon_coach_v1:";
const memoire = (page) => page.evaluate((c) => Object.keys(localStorage).filter((k) => k.startsWith(c)).map((k) => localStorage.getItem(k)), CLE);
/** Le régulier, avec une séance acceptée demain et une proposée le jour d'après, dont les consignes ne doivent sortir nulle part. */
// Le jour de la page : le navigateur des essais est à l'heure de Paris, la machine peut être à une autre.
const demain = (n) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date(Date.now() + n * 864e5));
function seancesDuCoach(d) {
  const lien = d.rpc.titan_coach_portal.cases.snapshot.links.find((l) => l.athlete_id === d.owner), t = (id, status, sport, dans, title) => ({ id, status, sport, title, planned_date: demain(dans), created_at: new Date().toISOString(), revision: 1, instructions: "CONSIGNE PRIVÉE" });
  d.rpc.titan_coach_portal.cases.assignments.cases[lien.id] = { revision: lien.revision, total: 2, rows: [t("00000000-0000-4000-8000-00000000c001", "accepted", "rowing", 1, "Rameur du coach"), t("00000000-0000-4000-8000-00000000c002", "proposed", "rowing", 2, "Rameur à accepter")] };
}

test("Suivi ouvert : la séance acceptée change de jour avec l'accord de la personne ; sa ligne du Planning suit si elle est intacte, sinon elle reste, et la page le dit", async () => {
  for (const [geste, touchee] of [["changement", false], ["changement", true], ["retour", false], ["retour", true]]) {
    const { page, context, erreurs } = await ouvrir("regulier", "/coaching", { changer: (d) => {
      seancesDuCoach(d);
      const lien = d.rpc.titan_coach_portal.cases.snapshot.links.find((l) => l.athlete_id === d.owner), [t] = d.rpc.titan_coach_portal.cases.assignments.cases[lien.id].rows;
      const suivie = { ...t, link_id: lien.id, link_state: "active", can_act: true, state: "reproposed", moved_date: null, linked: null, candidates: null, history: [], coach_name: lien.coach_name, state_key: "k",
        pending_change: { at: new Date().toISOString(), title: "Rameur plus long", sport: t.sport, planned_date: demain(3), instructions: "Consigne", from_status: "accepted" } };
      d.flags["screens.coach_followup"] = d.rpc.titan_feature_flags_v1.flags["screens.coach_followup"] = true;
      d.rpc.titan_coach_followup_v1 = { __by: "p_action", cases: { list: { link_id: lien.id, revision: 1, role: "athlete", total: 1, offset: 0, rows: [suivie] }, answer_change: { ok: true } } };
      if (geste === "changement") return;
      // La même proposition, faite dans un retour du coach.
      const { rows: [vrai] } = RETOURS.athlete_session, de = { title: t.title, sport: t.sport, planned_date: t.planned_date, instructions: "Consigne" };
      Object.assign(suivie, { state: "accepted", pending_change: null });
      d.flags["screens.coach_feedback"] = d.rpc.titan_feature_flags_v1.flags["screens.coach_feedback"] = true;
      const retour = { ...vrai, link_id: lien.id, assignment: { ...vrai.assignment, id: t.id, title: t.title }, adjustment: { ...vrai.adjustment, before: de, after: { ...de, title: "Rameur plus long", planned_date: demain(3) }, target: { id: t.id, title: t.title, status: "accepted", planned_date: t.planned_date } } };
      d.rpc.titan_coach_feedback_v1 = { __by: "p_action", cases: { list: { link_id: lien.id, rows: [retour] }, detail: retour, answer: { ok: true } } };
    } });
    try {
      await page.locator("[data-tache]").first().waitFor();
      // La ligne posée quand la séance a été acceptée ; la personne y a peut-être ajouté 45 minutes.
      const jourDe = (n) => page.evaluate((j) => window.TitanPrevision.semaine(window.TitanData.weekPlan(new Date(j + "T12:00:00")), [], { today: j, zone: null }).jours.find((x) => x.jour === j).prevues.filter((p) => /Rameur/.test(p.note || "")).map((p) => [p.note, p.minutes]), demain(n));
      await page.evaluate(({ jour, aujourdhui, minutes }) => { const r = window.TitanPrevision.prevoir(window.state.user.schedule || {}, { jour, sport: "rowing", minutes, note: "Rameur du coach" }, { today: aujourdhui }); window.TitanData.scenarioSave(r.schedule); }, { jour: demain(1), aujourdhui: demain(0), minutes: touchee ? 45 : null });
      assert.deepEqual(await jourDe(1), [["Rameur du coach", touchee ? 45 : null]]);
      await page.locator("[data-tache]").filter({ hasText: "Rameur du coach" }).first().click();
      if (geste === "changement") await page.locator('dialog[open] [data-fu-answer="accept_change"]').click();
      else { await page.locator("dialog[open] [data-fb-row] button").click(); await page.locator('dialog[open] [data-fb-act="accept"]').click(); }
      await page.locator('dialog[open] [data-reponse="oui"]').click();
      await page.getByText(touchee ? "Cette séance garde sa place dans ton planning." : /^Ton planning suit/).waitFor();
      const reponses = await envois(page, geste === "changement" ? "answer_change" : "answer"); assert.equal(reponses.length, 1); assert.equal(reponses[0].accept, true);
      assert.deepEqual([await jourDe(1), await jourDe(3)], touchee ? [[["Rameur du coach", 45]], []] : [[], [["Rameur plus long", null]]]);
      // Ce que le Planning montre sur deux semaines : partie dans une autre semaine, la ligne laisse dans la sienne une trace que rien ne montre.
      const partout = []; for (let n = 0; n < 14; n++) partout.push(...await jourDe(n));
      assert.equal(partout.length, 1, "une seule ligne");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("Planning : une séance proposée par un coach porte son portrait, sans appel de plus, et mène à Mon coach", async () => {
  for (const [width, height] of [[320, 700], [390, 844], [1440, 900]]) {
    const { page, context, aller, erreurs } = await ouvrir("regulier", "/coaching", { width, height, changer: seancesDuCoach });
    try {
      await page.locator("[data-tache]").first().waitFor(); await page.waitForTimeout(300);
      assert.doesNotMatch((await memoire(page)).join(), /CONSIGNE/, "aucun mot libre du coach sur l'appareil");
      for (const vue of ["semaine", "mois"]) {
        await aller(`/prevoir?vue=${vue}`); await page.locator("[data-pret]").waitFor();
        assert.equal((await appels(page)).length, 0, "le Planning ne demande rien au coaching");
        assert.equal(await tient(page), true, `${width} ${vue} : rien ne dépasse`);
        const lignes = page.locator('[data-du-coach]');
        // Demain ou après-demain peuvent tomber la semaine ou le mois d'après : la page suivante les montre.
        if (!(vue === "mois" && width < 1100) && await lignes.count() < 2) { await page.locator('[data-sens="1"]').click(); await page.waitForTimeout(200); assert.equal(await tient(page), true); }
        if (vue === "mois" && width < 1100) { const sport = await page.evaluate(() => window.TitanSports.label("rowing")); assert.ok(await page.locator(`td[data-jour] a[aria-label*="${sport} prévue"]`).count() >= 1, "la petite case dit la séance"); continue; }
        assert.ok(await lignes.count() >= 1, `${width} ${vue}`);
        assert.equal(await lignes.first().getAttribute("href"), "/coaching");
        assert.equal(await lignes.first().locator(".pl-coach").isVisible(), true); assert.match(await lignes.first().evaluate((x) => x.textContent), /proposée par Hélène Marchetti/);
        await audit(page, "main");
      }
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("Réglages : « Ce que mon coach voit » ouvre le partage de ce coach ; « Vider le cache » et la déconnexion effacent sa mémoire", async () => {
  for (const geste of ["cache", "deconnexion"]) {
    const { page, context, aller, erreurs } = await ouvrir("regulier", "/coaching", { changer: seancesDuCoach });
    try {
      await page.locator("[data-tache]").first().waitFor(); await page.waitForTimeout(300);
      assert.equal((await memoire(page)).length, 1);
      await aller("/reglages");
      if (geste === "cache") {
        await page.locator('[data-reglage="confidentialite"]').click();
        assert.equal(await page.locator("[data-mon-coach]").count(), 1);
        const rang = page.locator("[data-coach-voit]"); assert.match(await lu(rang), /Ce que mon coach voit[\s\S]*Hélène Marchetti/);
        await rang.click(); await page.waitForURL(/\/coaching/);
        const partage = feuilleAvec(page, "[data-co-scope]"); await partage.waitFor(); assert.match(await lu(partage), /Hélène Marchetti/);
        assert.equal(await adresse(page), "/coaching", "l'adresse redevient celle de la page");
        await aller("/reglages"); await page.locator('[data-reglage="confidentialite"]').click(); await page.locator("[data-clear-cache]").click();
        await page.locator("dialog[open]").last().getByRole("button", { name: /vider/i }).click();
      } else {
        await page.locator('[data-reglage="deconnexion"]').click();
        await page.locator("dialog[open]").last().getByRole("button", { name: /déconnecter/i }).click();
      }
      await page.waitForFunction((c) => !Object.keys(localStorage).some((k) => k.startsWith(c)), CLE, { timeout: 8000 });
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

/* ---------- Venus de b2-aventure-communaute-atelier-coaching.e2e.mjs : qui voit l'espace coach, et ce que l'offre change ---------- */
const lienAthlete = (d) => d.rpc.titan_coach_portal.cases.snapshot.links.find((l) => l.athlete_id === d.owner);
const suivi = (d, i, plus = {}) => ({ ...lienAthlete(d), id: `00000000-0000-4000-8000-0000000d000${i}`, coach_id: d.owner, athlete_id: `ath-${i}`, athlete_name: `Sportif ${i}`, ...plus });
const pose = (d, plus) => Object.assign(d.rpc.titan_coach_portal.cases.snapshot, { capacity: 3, seatsUsed: 0, plan: null, invites: [], ...plus });

// Décision du 27/12/2026 : suivre des sportifs demande une offre Coach. La base d'avant v2-28 compte encore 3 places, ou 20 avec TITAN+ : l'écran n'en promet aucune.
for (const [base, capacity] of [["à jour", 0], ["d'avant v2-28", 3], ["d'avant v2-28, avec TITAN+", 20]]) test(`sans offre ni sportif, base ${base} : l'espace dit quelle offre l'ouvre et y mène ; aucun bouton que le serveur refuserait`, async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/coaching", { changer: (d) => pose(d, { capacity, links: [lienAthlete(d)] }) });
  try {
    await page.locator("[data-co-card]").waitFor();
    assert.equal(await titre(page), "Mon coach"); assert.equal(await page.locator("[data-co-sans-offre]").count(), 0, "rien de l'espace coach chez le sportif");
    const porte = page.locator("#contenu [data-mode=coach]"); assert.match(await lu(porte), /Accompagner un sportif\s*Avec une offre Coach/, "la porte reste là sans offre, et dit ce qu'elle demande");
    await porte.click();
    const vu = page.locator("[data-co-sans-offre]"); await vu.waitFor();
    assert.match(await lu(vu), /Accompagne tes sportifs[\s\S]*Coach\s+5 sportifs suivis\s+Coach Ultra\s+15 sportifs suivis[\s\S]*TITAN\+ est inclus[\s\S]*Être suivi par un coach reste gratuit/);
    assert.equal(await vu.getByRole("link", { name: "Voir les offres Coach" }).getAttribute("href"), "/pour-les-coachs");
    assert.equal(await page.locator("[data-invite], [data-co-limited]").count(), 0, "personne à inviter sans offre");
    assert.doesNotMatch(await lu(page.locator("#contenu")), /gratuitement|places? gratuites?|\b(3|20) sportifs/);
    assert.equal((await envois(page, "invite")).length, 0); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("sans offre, un code déjà envoyé reste visible, dit ce qui lui manque, et s'annule", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/coaching?vue=coach", { changer: (d) => pose(d, { capacity: 0, links: [lienAthlete(d)], invites: [{ id: "00000000-0000-4000-8000-0000000d0099", created_at: new Date(Date.now() - 864e5).toISOString(), expires_at: new Date(Date.now() + 864e5).toISOString() }] }) });
  try {
    const codes = page.locator("[data-invitations]"); await codes.waitFor();
    assert.match(await lu(codes), /Codes envoyés[\s\S]*Ils ne servent qu’avec une offre Coach/);
    assert.equal(await codes.getByRole("button", { name: "Annuler" }).count(), 1);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une offre finie met tous les suivis en pause : l'espace reste au menu, dit que rien n'est supprimé, et montre la sortie", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/coaching?vue=coach", { width: 1440, height: 900, changer: (d) => pose(d, { capacity: 0, seatsUsed: 4, links: [lienAthlete(d), ...[1, 2, 3, 4].map((i) => suivi(d, i, { paused: true }))] }) });
  try {
    const note = page.locator("[data-co-paused-offer]"); await note.waitFor();
    assert.match(await lu(note), /4 suivis en pause[\s\S]*Suivre des sportifs demande une offre Coach[\s\S]*Rien n’est supprimé\. Ils reprennent avec une offre/);
    assert.equal(await note.getByRole("link", { name: "Voir les offres Coach" }).getAttribute("href"), "/pour-les-coachs");
    await page.locator("[data-sportif]").nth(3).waitFor(); assert.equal(await page.locator("[data-sportif]").count(), 4, "les quatre sont là");
    assert.equal(await page.locator("[data-co-tableau]:is(table)").count(), 0, "une liste : un tableau n'aurait que des cases vides");
    assert.equal(await page.locator("[data-invite]").count(), 0);
    assert.equal(await page.locator('nav a[href="/coaching?vue=coach"]').first().isVisible(), true, "la porte du menu ne disparaît pas avec l'offre");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("offre finie, tous les écrans du coach ouverts : ni onglet vide, ni invitation impossible, ni liste qui charge sans fin", async () => {
  const tous = Object.fromEntries(["tools", "_programs", "_groups", "_followup", "_board", "_series", "_invites", "_reports"].map((f) => [`screens.coach${f}`, true]));
  for (const onglet of ["", "&onglet=programmes", "&onglet=messages"]) {
    const { page, context, erreurs } = await ouvrir("regulier", `/coaching?vue=coach${onglet}`, { width: 1440, height: 900, changer: (d) => { pose(d, { capacity: 0, seatsUsed: 2, links: [suivi(d, 1, { paused: true }), suivi(d, 2, { paused: true })] }); Object.assign(d.flags, tous); Object.assign(d.rpc.titan_feature_flags_v1.flags, tous); } });
    try {
      await page.locator("[data-co-paused-offer]").waitFor(); assert.equal(await page.locator("[data-sportif]").count(), 2, onglet);
      await page.locator("#contenu [aria-busy=true]").waitFor({ state: "detached" });
      assert.equal(await page.locator("[data-co-queue], [data-invite], [data-conversations], [data-co-place]").count(), 0, onglet);
      assert.doesNotMatch(await lu(page.locator("#contenu")), /Programmes|Messages|Invite un sportif|Chargement/, onglet);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("base d'avant v2-28 : un suivi encore ouvert sans offre se lit, sans promettre d'autres places", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/coaching?vue=coach", { changer: (d) => pose(d, { seatsUsed: 2, links: [lienAthlete(d), suivi(d, 1), suivi(d, 2)] }) });
  try {
    await page.locator("[data-sportif]").nth(1).waitFor();
    assert.match(await lu(page.locator("#contenu")), /Pour suivre d’autres sportifs, il faut une offre Coach/);
    assert.equal(await page.locator("[data-invite], [data-co-paused-offer], [data-co-sans-offre]").count(), 0);
    assert.doesNotMatch(await lu(page.locator("#contenu")), /sur 3 places/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une offre active ouvre l'espace avant le premier sportif ; une proposition nomme son seul destinataire avant l'envoi", async () => {
  const offre = await ouvrir("regulier", "/coaching?vue=coach", { changer: (d) => pose(d, { capacity: 5, plan: { plan: "coach", seats: 5, endsAt: null }, links: [lienAthlete(d)] }) });
  try {
    await offre.page.locator("[data-co-limited]").waitFor(); assert.match(await lu(offre.page.locator("[data-co-limited]")), /Ton offre compte 5 places/);
    assert.equal(await offre.page.locator("[data-co-paused-offer]").count(), 0); assert.deepEqual(offre.erreurs, []);
  } finally { await offre.context.close(); }
  const { page, context, erreurs } = await ouvrir("regulier", "/coaching?vue=coach", { changer: (d) => pose(d, { capacity: 5, plan: { plan: "coach", seats: 5, endsAt: null }, seatsUsed: 1, links: [lienAthlete(d), suivi(d, 1)] }) });
  try {
    await page.locator("[data-sportif] a").first().click(); await page.locator("[data-propose]").click();
    const d = feuilleAvec(page, "[data-proposer]"); await d.waitFor();
    assert.match(await lu(d), /Une séance pour Sportif 1/); assert.equal(await d.locator('button[type="submit"]').innerText(), "Envoyer à Sportif 1");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
