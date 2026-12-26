// La Communauté d'un geste à l'autre (ONE L11, réécrit au lot L6) : répondre d'un pouce sans perdre sa place, ouvrir un ami, bloquer et
// revenir dessus ; le fil, les demandes et les défis gardent tout ce qui existe, au clavier aussi, même quand une lecture arrive tard.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { demarrer, envoye, etat, fautes, fermee, feuille, MECHANT, nombre, plat, servi } from "./_communaute.mjs";
import { retiree } from "./_progres.mjs";

const LECTURE = createRequire(import.meta.url)("../../js/core/accords.js").SIGNALEMENT_HEURES;
demarrer();
const serveur = ({ vue }) => {
  window.vue = vue;
  const refaire = () => ({ ...structuredClone(window.vue), me: { ...window.vue.me, id: window.state.user.id } });
  window.reponses = {
    titan_social_overview: async () => { if (window.tenir) await new Promise((r) => { window.lacher = r; }); return refaire(); },
    titan_social_respond: ({ p_user, p_accept }) => { const r = window.vue.requests_in.find((x) => x.id === p_user); window.vue.requests_in = window.vue.requests_in.filter((x) => x.id !== p_user); if (p_accept) window.vue.friends.push({ ...window.vue.friends[0], id: r.id, name: r.name }); return { status: p_accept ? "friends" : "declined" }; },
    titan_block_user: ({ p_blocked_id }) => { window.vue.friends = window.vue.friends.filter((f) => f.id !== p_blocked_id); return true; },
    titan_unblock_user: () => true,
    titan_content_report_v1: () => true,
    titan_guild_message_report_v1: () => true,
  };
};
const AMI = { name: "Sam Petit", avatar: "scout", level: 4, active_days: 2, week_minutes: 90 };
const base = (o, plus) => ({ me: o.me, friends: [{ ...AMI, id: "u-lea", name: `Léa ${MECHANT}` }, { ...AMI, id: "u-sam" }], requests_in: [{ id: "u-zoe", name: "Zoé", avatar: "scout", at: new Date().toISOString() }], requests_out: [], moments: [], challenges: [], expedition: null, guild: null, ...plus });
async function ouvre(chemin, plus = {}, options = {}) {
  let vue;
  const donnees = { get vue() { return vue; } };
  return servi(chemin, { serveur, donnees, drapeaux: { "screens.cordee": false, "screens.buddy": false, content_report_v1: true }, ...options, changer: (d) => { vue = base(d.rpc.titan_social_overview, plus); if (options.equipe) d.rpc.titan_get_my_guild = options.equipe; } });
}

test("une demande se répond d'un pouce : l'écran reste en place pendant l'attente, puis l'ami est là", async () => {
  const { page, context, erreurs } = await ouvre("/social?vue=amis");
  try {
    assert.match(plat(await page.locator('[data-demande="u-zoe"]').innerText()), /Zoé/);
    await page.evaluate(() => { window.tenir = true; });
    await page.getByRole("button", { name: "Accepter Zoé", exact: true }).click();
    await page.waitForFunction(() => window.lacher);
    assert.deepEqual(await envoye(page, "titan_social_respond"), { p_user: "u-zoe", p_accept: true });
    assert.equal(await page.locator(".squelette").count(), 0, "rien ne se replie pendant l'attente");
    assert.equal(await page.getByText("Sam Petit", { exact: true }).count(), 1);
    await page.evaluate(() => { window.tenir = false; window.lacher(); });
    await page.locator('[data-demande="u-zoe"]').waitFor({ state: "detached" });
    await page.locator('[data-geste="personne"]').filter({ hasText: "Zoé" }).waitFor();
    assert.equal(await page.evaluate(() => window.pwned), undefined, "un nom est du texte");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("toucher un ami ouvre ce qu'on peut faire avec lui ; un blocage se confirme, puis se reprend", async () => {
  const { page, context, erreurs } = await ouvre("/social?vue=amis");
  try {
    await page.locator('[data-geste="personne"]').filter({ hasText: "Sam Petit" }).click();
    const d = page.getByRole("dialog", { name: "Sam Petit" });
    await d.waitFor();
    for (const geste of ["defier", "retirer", "bloquer", "signaler-personne"]) assert.equal(await d.locator(`[data-geste="${geste}"]`).count(), 1, geste);
    assert.doesNotMatch(await d.innerText(), /santé|poids|GPS|notes/i);
    assert.deepEqual(await fautes(page), []);
    // Signaler : un motif choisi dans une liste, puis un seul envoi à l'équipe TITAN ; la personne n'en sait rien.
    await d.locator('[data-geste="signaler-personne"]').click();
    await page.locator("dialog[open]").last().getByText("Harcèlement", { exact: false }).click();
    assert.deepEqual(await envoye(page, "titan_content_report_v1"), { p_kind: "profile", p_target_user: "u-sam", p_target_id: null, p_reason: "harassment", p_details: null });
    await page.waitForFunction(() => document.querySelectorAll("dialog[open]").length === 1);
    await d.locator('[data-geste="bloquer"]').click();
    const oui = page.locator("dialog[open]").last();
    assert.match(await oui.innerText(), /Sam Petit/, "la confirmation nomme la personne");
    assert.equal(await nombre(page, "titan_block_user"), 0);
    await oui.getByRole("button", { name: "Bloquer", exact: true }).last().click();
    assert.equal((await envoye(page, "titan_block_user")).p_blocked_id, "u-sam");
    await fermee(page);
    await page.getByRole("button", { name: "Débloquer", exact: true }).click();
    assert.deepEqual(await envoye(page, "titan_unblock_user"), { p_blocked_id: "u-sam" });
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("signalements fermés par le drapeau : on peut toujours bloquer, et « Signaler » mène aux règles qui disent comment faire", async () => {
  const { page, context, erreurs } = await ouvre("/social?vue=amis", {}, { drapeaux: { "screens.cordee": false, "screens.buddy": false, content_report_v1: false } });
  try {
    await page.locator('[data-geste="personne"]').filter({ hasText: "Sam Petit" }).click();
    const d = page.getByRole("dialog", { name: "Sam Petit" });
    await d.waitFor();
    assert.equal(await d.locator('[data-geste="bloquer"]').count(), 1);
    assert.equal(await d.locator('[data-geste="signaler-personne"]').count(), 0);
    assert.equal(await d.getByRole("link", { name: "Signaler" }).getAttribute("href"), "/regles-communaute");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

/* ---------- R7 : tout ce que montre une autre personne se signale ---------- */
const PARTAGE = { id: "m1", kind: "effort", title: "Sortie longue", detail: "12 km", mine: false, author: { id: "u-inconnue", name: "Nour", avatar: "scout" }, cheers: 0, cheered: false, created_at: new Date().toISOString() };
const DEFI = { id: "d1", metric: "active_days", target: 5, title: "Défi reçu", status: "active", my_status: "joined", mine: false, sport: null, starts_at: new Date(Date.now() - 864e5).toISOString(), ends_at: new Date(Date.now() + 864e5).toISOString(), members: [{ id: "u-nour", name: "Nour", status: "joined", progress: 2 }] };
const motif = async (page, nom) => { await page.locator("dialog[open]").last().getByText(nom, { exact: false }).click(); };
test("R7 : un partage, un défi et une demande d'ami se signalent, avec le délai annoncé ; un inconnu se bloque aussi", async () => {
  const { page, context, erreurs } = await ouvre("/social", { moments: [PARTAGE], challenges: [DEFI] }, { width: 320 });
  try {
    await page.locator('[data-partage="m1"] [data-geste="signaler"]').click();
    const d = page.locator('dialog[data-signalement="partage"]');
    await d.waitFor();
    assert.match(plat(await d.innerText()), new RegExp(`sous ${LECTURE} heures`));
    assert.deepEqual(await fautes(page), []);
    await d.getByText("Ce partage", { exact: true }).click();
    assert.equal(plat(await page.locator("dialog[open]").last().locator("h2").first().innerText()), "Signaler ce partage");
    await motif(page, "Publicité");
    assert.deepEqual(await envoye(page, "titan_content_report_v1"), { p_kind: "moment", p_target_user: null, p_target_id: "m1", p_reason: "spam", p_details: null });
    await page.getByText(`Signalement envoyé. L’équipe le lit sous ${LECTURE} heures.`).first().waitFor();
    await d.locator('[data-geste="bloquer"]').click();
    await page.locator("dialog[open]").last().getByRole("button", { name: "Bloquer", exact: true }).last().click();
    assert.equal((await envoye(page, "titan_block_user")).p_blocked_id, "u-inconnue");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    await page.goto(`${etat.base}/social?vue=defis`); await page.waitForFunction(() => window.TitanCommunaute?.etat() === "pret");
    await page.locator('#communaute [data-geste="defi"][data-id="d1"]').first().click();
    await page.locator('dialog[data-defi="d1"] [data-geste="signaler"]').click();
    await page.locator('dialog[data-signalement="defi"]').getByText("Ce défi", { exact: true }).click();
    await motif(page, "Contenu déplacé");
    assert.deepEqual(await envoye(page, "titan_content_report_v1"), { p_kind: "challenge", p_target_user: null, p_target_id: "d1", p_reason: "inappropriate", p_details: null });
    await page.goto(`${etat.base}/social?vue=amis`); await page.waitForFunction(() => window.TitanCommunaute?.etat() === "pret");
    await page.locator('[data-geste="options-amis"]').click();
    await page.getByText("Signaler une demande d’ami", { exact: false }).click();
    assert.match(plat(await page.locator('dialog[data-signalement="demande"]').innerText()), /Zoé.*Bloquer Zoé/);
    await page.locator('dialog[data-signalement="demande"] [data-geste="signaler-cible"]').click();
    await motif(page, "Autre chose");
    assert.deepEqual(await envoye(page, "titan_content_report_v1"), { p_kind: "profile", p_target_user: "u-zoe", p_target_id: null, p_reason: "other", p_details: null });
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

const EQUIPE = { id: "g1", name: "Les Aubes", code: "ABCD", owner_id: "u-chef", messages: [{ id: "g-1", sender_id: "u-chef", sender_name: "Chef", content: "Bravo à tous", created_at: new Date().toISOString() }] };
for (const ouverts of [true, false]) test(`R7 : une équipe et ses messages, drapeaux ${ouverts ? "ouverts : le signalement part" : "fermés : la page des règles, et rien ne part"}`, async () => {
  const drapeaux = { "screens.cordee": false, "screens.buddy": false, content_report_v1: ouverts, guild_report_v1: ouverts };
  const { page, context, erreurs } = await ouvre("/social?vue=equipe", { guild: { minutes: 90, target: 300, members: [{ id: "u-chef", name: "Chef", minutes: 90 }] } }, { drapeaux, equipe: EQUIPE });
  try {
    await page.getByRole("button", { name: "Signaler, Chef", exact: true }).click();
    const d = page.locator('dialog[data-signalement="message"]');
    await d.waitFor();
    if (ouverts) {
      await d.getByText("Ce message", { exact: true }).click();
      await motif(page, "Harcèlement");
      assert.deepEqual(await envoye(page, "titan_guild_message_report_v1"), { p_message: "g-1", p_reason: "harassment", p_details: null });
    } else {
      assert.equal(await d.locator('a[href="/regles-communaute"]').count(), 2);
      assert.equal(await d.locator('[data-geste="signaler-cible"]').count(), 0);
      assert.equal(await nombre(page, "report_v1"), 0);
    }
    await page.keyboard.press("Escape"); await fermee(page);
    await page.locator('[data-geste="equipe-reglages"]').first().click();
    await page.locator('dialog[data-equipe-reglages] [data-geste="signaler"]').click();
    const equipe = page.locator('dialog[data-signalement="equipe"]');
    await equipe.waitFor();
    assert.match(plat(await equipe.innerText()), /Cette équipe.*Chef/);
    if (ouverts) {
      await equipe.getByText("Cette équipe", { exact: true }).click();
      await motif(page, "Publicité");
      assert.deepEqual(await envoye(page, "titan_content_report_v1"), { p_kind: "guild", p_target_user: null, p_target_id: "g1", p_reason: "spam", p_details: null });
    }
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("circle lists : le fil, les défis et les amis gardent tout ce qui existe, au clavier, malgré une lecture tardive", async () => {
  const defi = { metric: "active_days", target: 5, starts_at: new Date(Date.now() - 6e8).toISOString(), members: [], sport: null };
  const plus = {
    friends: Array.from({ length: 7 }, (_, i) => ({ ...AMI, id: `u${i}`, name: `Ami ${i}` })),
    moments: Array.from({ length: 6 }, (_, i) => ({ id: `m${i}`, kind: "effort", title: `Partage ${i}`, detail: null, mine: false, author: { name: "Ami 1", avatar: "scout" }, cheers: 0, cheered: false, at: new Date(Date.now() - i * 36e5).toISOString() })),
    challenges: [{ ...defi, id: "passe", title: "Ancien défi", status: "ended", my_status: "joined", ends_at: new Date(Date.now() - 864e5).toISOString() }, { ...defi, id: "recu", title: "Défi reçu", status: "active", my_status: "invited", ends_at: new Date(Date.now() + 5e8).toISOString(), creator: { id: "u1", name: "Ami 1" } }],
  };
  const { page, context, erreurs } = await ouvre("/social", plus, { width: 320 });
  try {
    // Une lecture part, puis arrive entre le focus et la touche (essai du 24/12 : le volet ne s'ouvrait pas).
    const tarder = () => page.evaluate(() => { window.tenir = true; window.lacher = null; void window.TitanCommunaute.charger(); window.vue = { ...window.vue, me: { ...window.vue.me } }; window.vue.friends = window.vue.friends.map((f) => ({ ...f, active_days: (f.active_days + 1) % 7 })); return new Promise((r) => { const t = setInterval(() => { if (window.lacher) { clearInterval(t); r(); } }, 10); }); });
    const arriver = () => page.evaluate(async () => { window.tenir = false; window.lacher(); await new Promise((r) => setTimeout(r, 80)); });
    const auClavier = async (quoi) => { await page.locator(quoi).first().focus(); await tarder(); await arriver(); assert.equal(await page.evaluate((q) => document.activeElement.matches(q), quoi), true, quoi); await page.keyboard.press("Enter"); };
    assert.ok(await page.locator("[data-partage]").count() < 6);
    await auClavier('[data-geste="precedents"]');
    assert.equal(await page.locator("[data-partage]").count(), 6);
    await page.goto(`${etat.base}/social?vue=defis`); await page.waitForFunction(() => window.TitanCommunaute?.etat() === "pret");
    assert.equal(await page.locator('#communaute [data-geste="defi-repondre"][data-id="recu"]').count(), 2, "relever et refuser sont visibles");
    await auClavier('[data-geste="termines"]');
    assert.match(plat(await feuille(page).innerText()), /Ancien défi/);
    await page.keyboard.press("Escape"); await fermee(page);
    await page.goto(`${etat.base}/social?vue=amis`); await page.waitForFunction(() => window.TitanCommunaute?.etat() === "pret");
    await auClavier('[data-geste="tous-amis"]');
    assert.equal(await feuille(page).locator('[data-geste="personne"]').count(), 7);
    // Refuser derrière la feuille ouverte ne la ferme pas et ne perd rien.
    await tarder(); await arriver();
    assert.equal(await feuille(page).locator('[data-geste="personne"]').count(), 7);
    await page.keyboard.press("Escape"); await fermee(page);
    await page.getByRole("button", { name: "Refuser Zoé", exact: true }).click();
    await page.locator('[data-demande="u-zoe"]').waitFor({ state: "detached" });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

/* ---------- ENT-02 : « Athlète » n'est montré à personne sans l'avoir demandé. ---------- */
/** Le même compte, dont le nom est encore celui posé à l'inscription. */
async function sansNom(chemin, plus = {}) {
  let vue;
  return servi(chemin, {
    serveur, donnees: { get vue() { return vue; } }, drapeaux: { "screens.cordee": false, "screens.buddy": false },
    changer: (d) => {
      d.profile.username = d.profile.game_state.user.name = "Athlète";
      vue = base(d.rpc.titan_social_overview, plus);
    },
  });
}
const FEUILLE = { name: "Choisir ton nom" };
const appelsDe = (page) => page.evaluate(() => window.appels.map(([n]) => n).filter((n) => /save_profile_state|social_respond|social_request/.test(n)));

test("ENT-02 : le premier geste vers les autres demande d'abord un nom, l'enregistre, puis repart tout seul, une seule fois", async () => {
  const { page, context, erreurs } = await sansNom("/social?vue=amis");
  try {
    await page.getByRole("button", { name: "Accepter Zoé", exact: true }).click();
    const d = page.getByRole("dialog", FEUILLE);
    await d.waitFor();
    assert.deepEqual(await appelsDe(page), [], "rien n'est parti avant la réponse");
    assert.equal(await d.getByRole("textbox").count(), 1, "un seul champ");
    assert.equal(await d.getByRole("textbox").inputValue(), "", "le nom provisoire n'est pas proposé");
    assert.deepEqual(await fautes(page), []);
    await d.getByRole("button", { name: "Enregistrer", exact: true }).click();
    assert.match(await d.innerText(), /deux caractères/, "un nom vide se dit dans la feuille");
    await d.getByRole("textbox").fill("  Inès <b>  ");
    await d.getByRole("button", { name: "Enregistrer", exact: true }).dblclick();
    assert.deepEqual(await envoye(page, "titan_social_respond"), { p_user: "u-zoe", p_accept: true });
    assert.equal((await envoye(page, "titan_save_profile_state")).p_username, "Inès b", "le nom est passé par la règle des noms du site");
    await fermee(page);
    assert.deepEqual(await appelsDe(page), ["titan_save_profile_state", "titan_social_respond"], "le nom d'abord, le geste ensuite, une fois chacun");
    assert.equal(await page.evaluate(() => window.state.user.name), "Inès b");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("ENT-02 : « Plus tard » laisse partir le geste, et la question ne revient plus pour ce compte sur cet appareil", async () => {
  const { page, context, erreurs } = await sansNom("/social?vue=amis", { requests_in: ["Zoé", "Noa"].map((name, i) => ({ id: `u-${i}`, name, avatar: "scout", at: new Date().toISOString() })) });
  try {
    await page.getByRole("button", { name: "Accepter Zoé", exact: true }).click();
    await page.getByRole("dialog", FEUILLE).getByRole("button", { name: "Plus tard", exact: true }).click();
    assert.equal((await envoye(page, "titan_social_respond")).p_user, "u-0");
    await fermee(page);
    assert.equal(await nombre(page, "save_profile_state"), 0, "rien à enregistrer");
    await page.reload({ waitUntil: "load" });
    await page.waitForFunction(() => window.TitanCommunaute?.etat() === "pret");
    await page.getByRole("button", { name: "Accepter Noa", exact: true }).click();
    assert.equal((await envoye(page, "titan_social_respond")).p_user, "u-1");
    assert.equal(await page.getByRole("dialog", FEUILLE).count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("ENT-02 : fermer la feuille ne fait rien ; le geste redemandé repose la question ; refuser une demande ne la pose jamais", async () => {
  const { page, context, erreurs } = await sansNom("/social?vue=amis");
  try {
    for (const fermer of [(d) => d.getByRole("button", { name: "Fermer", exact: true }).click(), () => page.keyboard.press("Escape")]) {
      await page.getByRole("button", { name: "Accepter Zoé", exact: true }).click();
      const d = page.getByRole("dialog", FEUILLE);
      await d.waitFor();
      await fermer(d);
      await fermee(page);
      assert.deepEqual(await appelsDe(page), []);
      assert.equal(await page.locator('[data-demande="u-zoe"]').count(), 1, "la demande est toujours là");
    }
    await page.getByRole("button", { name: "Refuser Zoé", exact: true }).click();
    assert.equal((await envoye(page, "titan_social_respond")).p_accept, false);
    assert.equal(await page.getByRole("dialog", FEUILLE).count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("ENT-02 : un nom refusé par le serveur ou un réseau coupé pendant l'envoi ne perd ni le geste ni ce qui est écrit", async () => {
  const { page, context, erreurs } = await sansNom("/social?vue=amis");
  try {
    await page.evaluate(() => { window.reponses.titan_save_profile_state = () => { throw Object.assign(new Error("NAME_REFUSED"), { code: "22023" }); }; });
    await page.getByRole("button", { name: "Accepter Zoé", exact: true }).click();
    const d = page.getByRole("dialog", FEUILLE);
    await d.getByRole("textbox").fill("Inès");
    await d.getByRole("button", { name: "Enregistrer", exact: true }).click();
    assert.equal((await envoye(page, "titan_social_respond")).p_user, "u-zoe", "le geste part quand même");
    await fermee(page);
    assert.equal(await page.evaluate(() => window.state.user.name), "Inès", "le nom reste sur l'appareil, l'envoi se refait tout seul");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
  const b = await sansNom("/social?vue=amis");
  try {
    await b.page.locator('[data-geste="chercher"]').first().click();
    const code = b.page.getByRole("dialog", { name: "Chercher quelqu’un" });
    await code.getByRole("textbox").fill("TN-AB12");
    await code.locator("[type=submit]").click();
    const d = b.page.getByRole("dialog", FEUILLE);
    await d.getByRole("textbox").fill("Inès");
    await b.context.setOffline(true);
    await d.getByRole("button", { name: "Enregistrer", exact: true }).click();
    await d.waitFor({ state: "detached" }); await retiree(b.page);
    assert.equal(await nombre(b.page, "social_request"), 0);
    assert.equal(await code.getByRole("textbox").inputValue(), "TN-AB12", "le code écrit est toujours là");
    await b.page.waitForFunction(() => /réseau|connexion/i.test([...document.querySelectorAll(".messages")].map((m) => m.textContent).join("")));
    await b.context.setOffline(false);
    await code.locator("[type=submit]").click();
    assert.deepEqual(await envoye(b.page, "titan_social_request"), { p_code: "TN-AB12" });
    assert.equal(await b.page.getByRole("dialog", FEUILLE).count(), 0, "une seule fois");
    assert.deepEqual(b.erreurs, []);
  } finally { await b.context.close(); }
});

test("ENT-02 : un nom déjà choisi : aucune feuille, aucun appel de plus", async () => {
  const { page, context, erreurs } = await ouvre("/social?vue=amis");
  try {
    await page.getByRole("button", { name: "Accepter Zoé", exact: true }).click();
    await envoye(page, "titan_social_respond");
    assert.equal(await page.getByRole("dialog", FEUILLE).count(), 0);
    assert.deepEqual(await appelsDe(page), ["titan_social_respond"]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("ENT-02 : la même question hors de la Communauté : cloche, lien de défi, partage, profil public", async () => {
  const demain = new Date(Date.now() + 864e5).toISOString();
  const { page, context, erreurs } = await sansNom("/notifications");
  /** Fermer d'abord : rien ne part. Puis « Plus tard » : le geste part, une fois. La marque est ôtée pour l'endroit suivant. */
  const eprouver = async (geste, nom, ferme = () => {}) => {
    await page.evaluate(() => localStorage.removeItem(`titan_nom_v1:${window.state.user.id}`));
    const d = page.getByRole("dialog", FEUILLE);
    await geste();
    await d.getByRole("button", { name: "Fermer", exact: true }).click();
    await d.waitFor({ state: "detached" }); await retiree(page);
    assert.equal(await nombre(page, nom), 0, `${nom} : fermer ne fait rien`);
    await ferme();
    await geste();
    await d.getByRole("button", { name: "Plus tard", exact: true }).click();
    await envoye(page, nom);
    assert.equal(await nombre(page, nom), 1, nom);
  };
  try {
    await eprouver(() => page.locator('[data-geste="ami"]').first().click(), "titan_social_respond");
    await page.goto(`${etat.base}/defi?t=${"a".repeat(64)}`, { waitUntil: "load" });
    await page.evaluate((demain) => { window.reponses.titan_challenge_link_preview_v1 = () => ({ valid: true, kind: "challenge", title: "Mille minutes", metric: "effort_minutes", target: 1000, endsAt: demain, host: { name: "Léa" } }); window.reponses.titan_challenge_link_accept_v1 = () => { throw new Error("CHALLENGE_FULL"); }; }, demain);
    await page.evaluate(() => document.querySelector("[data-bandeau-action]")?.click());
    await eprouver(() => page.locator("[data-defi-join]").click(), "titan_challenge_link_accept_v1");
    await page.goto(`${etat.base}/records`, { waitUntil: "load" });
    await page.waitForFunction(() => window.TitanShare?.available());
    await page.evaluate(() => { void window.TitanShare.open({ kind: "session", title: "Course" }); });
    await eprouver(() => page.locator("[data-partage-envoyer]").click(), "titan_moment_share", async () => assert.equal(await page.locator('[data-partage-fil] [name="title"]').inputValue(), "Course", "le texte écrit reste"));
    await page.goto(`${etat.base}/profile#public`, { waitUntil: "load" });
    await page.evaluate(() => { window.reponses.titan_public_card_save = ({ p_enabled, p_show }) => ({ enabled: p_enabled, show: p_show || {}, slug: "abcdefghij" }); });
    const active = page.locator("[data-carte-active]");
    if (await active.isChecked()) { await active.click(); await envoye(page, "titan_public_card_save"); await page.evaluate(() => { window.appels = window.appels.filter(([n]) => n !== "titan_public_card_save"); }); }
    await page.waitForFunction(() => document.querySelector("[data-carte-active]")?.checked === false && !document.querySelector("[data-carte-active]").disabled);
    await eprouver(() => active.click(), "titan_public_card_save", async () => assert.equal(await active.isChecked(), false, "l'interrupteur est revenu"));
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
