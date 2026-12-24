// La Communauté d'un geste à l'autre (ONE L11, réécrit au lot L6) : répondre d'un pouce sans perdre sa place, ouvrir un ami, bloquer et
// revenir dessus ; le fil, les demandes et les défis gardent tout ce qui existe, au clavier aussi, même quand une lecture arrive tard.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, envoye, etat, fautes, fermee, feuille, MECHANT, nombre, plat, servi } from "./_communaute.mjs";
demarrer();
const serveur = ({ vue }) => {
  window.vue = vue;
  const refaire = () => ({ ...structuredClone(window.vue), me: { ...window.vue.me, id: window.state.user.id } });
  window.reponses = {
    titan_social_overview: async () => { if (window.tenir) await new Promise((r) => { window.lacher = r; }); return refaire(); },
    titan_social_respond: ({ p_user, p_accept }) => { const r = window.vue.requests_in.find((x) => x.id === p_user); window.vue.requests_in = window.vue.requests_in.filter((x) => x.id !== p_user); if (p_accept) window.vue.friends.push({ ...window.vue.friends[0], id: r.id, name: r.name }); return { status: p_accept ? "friends" : "declined" }; },
    titan_block_user: ({ p_blocked_id }) => { window.vue.friends = window.vue.friends.filter((f) => f.id !== p_blocked_id); return true; },
    titan_unblock_user: () => true,
  };
};
const AMI = { name: "Sam Petit", avatar: "scout", level: 4, active_days: 2, week_minutes: 90 };
const base = (o, plus) => ({ me: o.me, friends: [{ ...AMI, id: "u-lea", name: `Léa ${MECHANT}` }, { ...AMI, id: "u-sam" }], requests_in: [{ id: "u-zoe", name: "Zoé", avatar: "scout", at: new Date().toISOString() }], requests_out: [], moments: [], challenges: [], expedition: null, guild: null, ...plus });
async function ouvre(chemin, plus = {}, options = {}) {
  let vue;
  const donnees = { get vue() { return vue; } };
  return servi(chemin, { serveur, donnees, drapeaux: { "screens.cordee": false, "screens.buddy": false, content_report_v1: true }, ...options, changer: (d) => { vue = base(d.rpc.titan_social_overview, plus); } });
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
