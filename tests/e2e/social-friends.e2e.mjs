// L'invitation par lien et les demandes (COM-03) : ouvrir un lien n'accepte rien, un lien mort ne dit rien de plus, un profil privé invite
// par son lien personnel sans devenir trouvable, une demande envoyée s'annule, un blocage se lève. Drapeau screens.friendlinks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, envoye, fautes, fermee, feuille, MECHANT, nombre, plat, servi } from "./_communaute.mjs";
demarrer();
const JETON = "c".repeat(64);
const DEPART = { me: { id: null, friend_code: "TN-QA23", findable: false }, friends: [], requests_in: [], moments: [], challenges: [], expedition: null, guild: null,
  requests_out: [{ id: "u-zoe", name: "Zoé", at: new Date().toISOString(), expires_at: new Date(Date.now() + 16 * 864e5).toISOString() }] };
const serveur = ({ apercu, bloques, depart }) => {
  window.bloques = bloques;
  window.reponses = {
    titan_friend_link_preview_v1: () => apercu,
    titan_friend_link_accept_v1: () => { window.accepte = true; return { status: "friends", id: "u-lea", name: "Léa", spent: true }; },
    titan_friend_link_create_v1: () => ({ id: "l1", token: "d".repeat(64), expiresAt: new Date(Date.now() + 14 * 864e5).toISOString() }),
    titan_social_remove: ({ p_user }) => { window.partis = [...(window.partis || []), p_user]; return { status: "removed" }; },
    titan_blocks_v1: () => window.bloques,
    titan_unblock_user: ({ p_blocked_id }) => { window.bloques = window.bloques.filter((b) => b.id !== p_blocked_id); return true; },
    titan_social_overview: () => ({ ...depart, me: { ...depart.me, id: window.state.user.id }, friends: window.accepte ? [{ id: "u-lea", name: "Léa", avatar: "scout" }] : [], requests_out: depart.requests_out.filter((r) => !(window.partis || []).includes(r.id)) }),
  };
};
const page_ = ({ chemin = "/social", apercu = { valid: true, own: false, friends: false, inviter: { name: `Léa ${MECHANT}`, avatar: "scout" } }, bloques = [], drapeaux = { "screens.friendlinks": true } } = {}) => servi(chemin, { drapeaux, serveur, donnees: { apercu, bloques, depart: DEPART } });

test("un lien ouvert nomme celui qui invite, comme du texte, et n'accepte rien avant « Accepter »", async () => {
  const { page, context, erreurs } = await page_({ chemin: `/social?invitation=${JETON}` });
  try {
    const bloc = page.locator("[data-invitation]");
    await bloc.waitFor();
    assert.match(plat(await bloc.innerText()), /Léa <img src=x onerror="window.pwned=1">/);
    assert.equal(await page.evaluate(() => window.pwned), undefined);
    assert.equal(await nombre(page, "titan_friend_link_accept"), 0, "ouvrir n'accepte rien");
    assert.deepEqual(await envoye(page, "titan_friend_link_preview_v1"), { p_token: JETON });
    assert.deepEqual(await fautes(page), []);
    await bloc.getByRole("button", { name: "Accepter", exact: true }).click();
    assert.deepEqual(await envoye(page, "titan_friend_link_accept_v1"), { p_token: JETON });
    await bloc.waitFor({ state: "detached" });
    assert.equal(await page.evaluate(() => /invitation/.test(location.search)), false, "le jeton quitte l'adresse");
    assert.equal(await page.evaluate(() => window.TitanCommunaute.donnees().friends[0].name), "Léa");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une invitation morte le dit, sans rien à accepter", async () => {
  const { page, context, erreurs } = await page_({ chemin: `/social?invitation=${JETON}`, apercu: { valid: false } });
  try {
    await page.locator("[data-invitation]").waitFor();
    assert.match(plat(await page.locator("[data-invitation]").innerText()), /ne marche plus/);
    assert.equal(await page.locator('[data-geste="accepter-invitation"]').count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("un profil privé invite par son lien sans devenir trouvable ; une demande envoyée s'annule ; un blocage se lève", async () => {
  const { page, context, erreurs } = await page_({ chemin: "/social?vue=amis", bloques: [{ id: "u-x", name: `Xavier ${MECHANT}`, at: new Date().toISOString() }] });
  try {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.locator("header").getByRole("button", { name: "Inviter", exact: true }).click();
    const inviter = page.getByRole("dialog", { name: "Inviter quelqu’un" });
    await inviter.locator('[data-geste="envoyer-lien"]').click();
    await envoye(page, "titan_friend_link_create_v1");
    await page.waitForFunction(async () => (await navigator.clipboard.readText().catch(() => "")).includes(`/social?invitation=${"d".repeat(64)}`));
    assert.equal(await nombre(page, "titan_save_profile_state"), 0, "personne ne devient trouvable");
    await page.keyboard.press("Escape"); await fermee(page);
    await page.locator('[data-geste="chercher"]').click();
    const envoyees = feuille(page).locator("[data-envoyees]");
    assert.match(plat(await envoyees.innerText()), /Zoé[\s\S]*En attente jusqu’au \d+ \p{L}+/u);
    await feuille(page).getByRole("button", { name: "Annuler la demande à Zoé", exact: true }).click();
    assert.deepEqual(await envoye(page, "titan_social_remove"), { p_user: "u-zoe" });
    await page.getByRole("button", { name: "Annuler la demande à Zoé", exact: true }).waitFor({ state: "detached" });
    await page.keyboard.press("Escape"); await fermee(page);
    await page.locator('[data-geste="options-amis"]').click();
    await feuille(page).locator('[data-geste="bloques"]').click();
    const d = page.locator("dialog[open]").last();
    assert.match(await d.innerText(), /Xavier <img/);
    await d.getByRole("button", { name: /Débloquer/ }).click();
    assert.deepEqual(await envoye(page, "titan_unblock_user"), { p_blocked_id: "u-x" });
    await d.getByText("Xavier", { exact: false }).waitFor({ state: "detached" });
    assert.equal(await page.evaluate(() => window.pwned), undefined);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("drapeau des liens fermé : le code et le lien par code restent, aucun jeton n'est créé", async () => {
  const { page, context } = await page_({ chemin: "/social?vue=amis", drapeaux: { "screens.friendlinks": false } });
  try {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.locator("header").getByRole("button", { name: "Inviter", exact: true }).click();
    const d = feuille(page);
    assert.equal(await d.locator("[data-mon-code]").textContent(), "TN-QA23");
    const envoyer = d.locator('[data-geste="envoyer-lien"]');
    if (await envoyer.count()) { await envoyer.click(); await page.waitForTimeout(300); }
    assert.equal(await nombre(page, "titan_friend_link_create"), 0);
  } finally { await context.close(); }
});
