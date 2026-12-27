// N9, « À traiter » : un coach qui suit 5, 20 ou 60 sportifs voit qui a besoin de lui, pourquoi, et agit sans quitter la liste.
// Comptes et sportifs inventés (tools/visual/tournee-demo.mjs), réseau coupé, serveur simulé. Le jour est fixé : l'écran en dépend.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, ouvrir as ouvrirPage } from "./_progres.mjs";
import { audit, feuilleAvec, fermees, lu, tient } from "./_coaching.mjs";
import { tournee } from "../../tools/visual/tournee-demo.mjs";
demarrer();
const JEUDI = new Date("2027-01-14T10:00:00Z"), TAILLES = [[390, 844], [1440, 900]];
const ouvrir = async (n, { width = 1440, height = 900, drapeaux = {}, changer = null, now = JEUDI, ...suite } = {}) => {
  const o = await ouvrirPage("coach", "/coaching?vue=coach", { width, height, now, ...suite, changer: (d) => { tournee(d, now, n, { drapeaux }); changer?.(d); } });
  o.page.setDefaultTimeout(10000);
  return o;
};
const appels = (page, nom) => page.evaluate((nom) => window.__connected.rpcCalls.filter(([x]) => x === nom).map(([, a]) => a), nom);
const signaux = (page) => page.locator("[data-signal]").evaluateAll((l) => l.map((x) => [x.querySelector(".t-ligne").textContent, x.dataset.signal]));
const titre = (page, dit) => page.waitForFunction((dit) => document.querySelector("[data-traiter-liste] h2")?.textContent.replace(/\s/g, " ") === dit, dit);

for (const [width, height] of TAILLES) for (const [n, attendus] of [[5, 3], [20, 9], [60, 15]]) test(`${n} sportifs à ${width} px : qui a besoin de toi, en une lecture`, async () => {
  const { page, context, erreurs } = await ouvrir(n, { width, height });
  try {
    await titre(page, `À traiter, ${attendus}`);
    const dits = await signaux(page);
    assert.equal(dits.length, Math.min(5, attendus), "cinq personnes d'abord");
    assert.equal(new Set(dits.map(([nom]) => nom)).size, dits.length, "une seule raison par personne");
    assert.deepEqual([dits[0], (await lu(page.locator("[data-signal] .t-secondaire").first()))], [["Aya Morel", "message"], "1 nouveau message, hier"]);
    assert.equal((await appels(page, "titan_coach_board_v1")).length, 1, "une lecture pour tout le monde");
    assert.equal((await appels(page, "titan_coach_portal")).filter((a) => a.p_action !== "snapshot").length, 0, "aucune lecture par sportif");
    assert.equal(await page.locator("[data-tour] [data-sportif]").count(), Math.min(10, n));
    // Trois informations au plus par ligne : sa semaine, son temps et son habitude, sa dernière séance.
    if (width > 1000) assert.deepEqual(await page.locator("[data-tour] thead th").allInnerTexts(), ["Sportif", "Cette semaine", "Temps et habitude", "Dernière séance"]);
    if (n > 10) { await page.locator("[data-suite-sportifs]").click(); assert.equal(await page.locator("[data-tour] [data-sportif]").count(), n); }
    if (attendus > 5) { await page.locator("[data-traiter-suite]").click(); assert.equal(await page.locator("[data-signal]").count(), attendus); }
    assert.equal((await appels(page, "titan_coach_board_v1")).length, 1, "tout voir ne relit rien");
    assert.equal(await tient(page), true);
    await audit(page, "body");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

for (const [width, height] of TAILLES) test(`répondre, écrire, proposer et écarter sans quitter la liste, à ${width} px`, async () => {
  const { page, context, erreurs } = await ouvrir(20, { width, height });
  try {
    await titre(page, "À traiter, 9");
    // Répondre : ses derniers mots au-dessus du champ. Lu à l'écran, il ne quitte la liste qu'à la fermeture.
    await page.locator('[data-signal="message"] [data-traiter]').first().click();
    const f = feuilleAvec(page, "[data-ecrire-a]");
    await f.locator(".cm-message").nth(1).waitFor();
    assert.match(await lu(f), /Je peux décaler celle de demain \?/);
    assert.equal(await lu(page.locator("[data-traiter-liste] h2")), "À traiter, 9");
    await f.locator("textarea").fill("Oui, vendredi.");
    await audit(page, "dialog[open]");
    await f.locator("[type=submit]").click();
    await fermees(page);
    await titre(page, "À traiter, 8");
    assert.deepEqual((await appels(page, "titan_coach_message_send_v1")).map((a) => a.p_body), ["Oui, vendredi."]);
    // Prendre des nouvelles : le fait est dit, le message est prêt, le coach le change.
    await page.locator('[data-signal="silence"] [data-traiter]').click();
    const g = feuilleAvec(page, "[data-ecrire-a]");
    assert.equal(await lu(g.locator("[data-signal-dit]")), "Pas de séance depuis 16 jours");
    assert.match(await g.locator("textarea").inputValue(), /^Bonjour Elias Weber, je n’ai pas vu de séance depuis le mardi 29 décembre\. Comment vas-tu \?$/);
    await g.locator("textarea").fill("Bonjour Elias, tout va bien ?");
    await g.locator("[type=submit]").click();
    await fermees(page);
    await titre(page, "À traiter, 7");
    assert.deepEqual((await appels(page, "titan_coach_board_seen_v1")).map((a) => [a.p_key, a.p_seen]), [["silence:2026-12-29", true]]);
    // C'est vu, puis annuler : la personne revient à sa place.
    const avant = await signaux(page);
    await page.locator('[data-signal="manquees"] [data-vu]').click();
    await titre(page, "À traiter, 6");
    await page.locator(".toast .bt").click();
    await titre(page, "À traiter, 7");
    assert.deepEqual(await signaux(page), avant);
    // Proposer à la place d'une séance refusée : le même jour est déjà choisi.
    await page.locator("[data-traiter-suite]").click();
    await page.locator('[data-signal="refus"] [data-traiter]').click();
    const h = feuilleAvec(page, "[data-proposer]");
    assert.equal(await h.locator('[name="planned_date"]').inputValue(), "2027-01-15");
    await h.locator('[name="title"]').fill("Footing 40 min");
    await h.locator("[type=submit]").click();
    await fermees(page);
    await titre(page, "À traiter, 6");
    assert.equal(new URL(page.url()).search, "?vue=coach", "la liste n'a jamais été quittée");
    // Une nouvelle lecture ne ramène rien de ce qui est traité.
    await page.evaluate(() => dispatchEvent(new Event("online")));
    await page.waitForFunction(() => window.__connected.rpcCalls.filter(([n]) => n === "titan_coach_board_v1").length >= 3 && !document.querySelector("[data-en-route]"));
    await titre(page, "À traiter, 6");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("chaque signal dit d'où il vient, et rien ne parle de santé ni d'effort dans la liste", async () => {
  const { page, context } = await ouvrir(60, { width: 390, height: 844 });
  try {
    await titre(page, "À traiter, 15");
    await page.locator("[data-traiter-suite]").click();
    const dits = await lu(page.locator("[data-traiter-liste]"));
    assert.doesNotMatch(dits, /effort|blessure|surentra|risque|alerte/i);
    for (const motif of [/h \d\d cette semaine, contre \d h \d\d d’habitude/, /Pas de séance depuis \d+ jours/, /séances acceptées ne sont pas notées : /, /A refusé « .+ », /, /Plus rien de prévu après /, /Suivi depuis le \d+ janvier, rien de proposé/]) assert.match(dits, motif);
    await page.locator("[data-traiter-source]").click();
    const f = page.locator("[data-feuille-source]");
    await f.waitFor();
    assert.match(await lu(f), /L’effort ressenti n’y entre jamais\. Aucun n’est un avis médical\./);
    assert.equal(await tient(page), true);
    await audit(page, "dialog[open]");
  } finally { await context.close(); }
});

test("les drapeaux du compte arrivent après l'ouverture : la liste d'avant reste jusqu'à la nouvelle, jamais un écran vide", async () => {
  const { page, context, erreurs } = await ouvrir(20, { drapeauxTardifs: true });
  try {
    await page.locator("[data-co-tableau]:not([data-tour]) [data-sportif]").first().waitFor();
    await page.evaluate(() => { window.vides = 0; new MutationObserver(() => { if (!document.querySelector("[data-co-tableau] [data-sportif]")) window.vides++; }).observe(document.getElementById("coaching"), { childList: true, subtree: true }); window.laisserPasser(); });
    await titre(page, "À traiter, 9");
    assert.equal(await page.locator("[data-tour] [data-sportif]").count(), 10);
    assert.equal(await page.evaluate(() => window.vides), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("le serveur n'a pas encore la migration, ou le drapeau est fermé : le tableau d'avant, entier, et rien n'est redemandé", async () => {
  for (const [cas, changer, attendus] of [["sans migration", (d) => { d.sans = ["titan_coach_board_v1"]; }, 1], ["fermé", (d) => { delete d.flags["screens.coach_board"]; delete d.rpc.titan_feature_flags_v1.flags["screens.coach_board"]; }, 0]]) {
    const { page, context, erreurs } = await ouvrir(20, { changer });
    try {
      await page.waitForFunction(() => document.querySelectorAll("[data-co-tableau]:not([data-tour]) [data-sportif]").length === 5 && !document.querySelector(".co-attend"));
      assert.equal(await page.locator("[data-traiter-liste]").count(), 0, cas);
      assert.ok(await page.locator("[data-agir]").count() > 0, cas);
      await page.evaluate(() => dispatchEvent(new Event("online")));
      await page.waitForFunction(() => window.__connected.rpcCalls.filter(([n, a]) => n === "titan_coach_portal" && a.p_action === "snapshot").length === 2);
      await page.waitForFunction(() => !document.querySelector(".co-attend"));
      assert.equal((await appels(page, "titan_coach_board_v1")).length, attendus, cas);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("la lecture échoue : l'écran le dit et propose de réessayer ; réussie, la liste arrive", async () => {
  const { page, context, erreurs } = await ouvrir(5, { changer: (d) => { d.panne = ["titan_coach_board_v1"]; } });
  try {
    await page.locator("[data-traiter-relire]").waitFor();
    assert.match(await lu(page.locator("[data-traiter-liste]")), /n’a pas pu être lue/);
    await page.evaluate(() => { window.__connected.fx.panne = []; });
    await page.locator("[data-traiter-relire]").click();
    await titre(page, "À traiter, 3");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("un coach qui débute, sans sportif : le premier geste, et aucune liste vide", async () => {
  for (const [width, height] of TAILLES) {
    const { page, context, erreurs } = await ouvrir(0, { width, height });
    try {
      await page.locator("[data-co-limited]").waitFor();
      assert.equal(await page.locator("[data-traiter-liste], [data-co-tableau]").count(), 0);
      assert.ok(await page.locator("[data-invite]").count() > 0);
      assert.equal((await appels(page, "titan_coach_board_v1")).length, 0);
      assert.equal(await tient(page), true);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("l'écran tient à 320 px, et à 1 440 px avec le texte agrandi", async () => {
  const a = await ouvrir(20, { width: 320, height: 640 });
  try { await titre(a.page, "À traiter, 9"); assert.equal(await tient(a.page), true); } finally { await a.context.close(); }
  const b = await ouvrir(20);
  try {
    await titre(b.page, "À traiter, 9");
    for (const taille of [125, 150, 200]) {
      await b.page.evaluate(async (t) => { document.documentElement.style.fontSize = `${t}%`; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }, taille);
      await b.page.waitForFunction(() => { const t = document.querySelector("[data-tour]"), z = document.getElementById("coaching"); return t && t.scrollWidth <= z.clientWidth + 1; });
      assert.equal(await tient(b.page), true, `${taille} %`);
    }
  } finally { await b.context.close(); }
});
