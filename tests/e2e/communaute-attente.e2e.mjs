// Ce qui attend une réponse, et où on le lit (L6, avec la cloche de L1) : la Communauté le met en tête, la cloche porte un point et le même
// compte, et Notifications le montre encore. La discussion d'une équipe (COM-11), ses réglages, et ce qui reste lisible hors ligne.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, envoye, etat, fautes, fermee, feuille, nombre, plat, servi } from "./_communaute.mjs";
demarrer();
const dans = (n) => new Date(Date.now() + n * 86400000).toISOString();
const CORDEE = { id: "k1", title: "La passe des Marées", route: "marees", pace: "reguliere", startsAt: dans(-1), endsAt: dans(13), days: 14, status: "active", summitedAt: null, mine: false, myStatus: "invited", share: 0, cap: 15, target: 20, longueurs: 0, variety: 0, total: 0, percent: 0, camps: 0, families: [], joined: 1, title_key: "cordee:marees", earned: false, me: null,
  members: [{ id: "u-lea", name: "Léa", status: "joined", me: false, pitches: 4, strand: false, families: ["endurance"] }] };
const VUE = { me: { id: null, friend_code: "TN-B2B2", findable: true }, friends: [{ id: "u-lea", name: "Léa Moreau", avatar: "scout", level: 12 }], requests_in: [{ id: "u-zoe", name: "Zoé", avatar: "keeper" }], requests_out: [], moments: [], guild: null, expedition: null,
  challenges: [{ id: "c1", title: "Cinq jours actifs", metric: "active_days", target: 5, status: "active", my_status: "invited", starts_at: dans(-1), ends_at: dans(6), members: [{ id: "u-lea", name: "Léa Moreau", status: "joined", progress: 2 }] }] };
const NOUVELLES = { since: dans(-3), requestsIn: 1, cheersReceived: 2, friendMoments: { count: 0, latest: [] }, friendsActive: [], challengesEnded: [], memories: [], suggestion: null, suites: [],
  duo: { status: "invited", partner: "Léa" }, cordees: [{ id: "k1", route: "marees", status: "active", myStatus: "invited", percent: 0, camps: 0, total: 0, target: 20, mine: 0, earned: false, summitedSince: false, follows: null }] };
const attendre = (chemin, { width = 390, nouvelles = false } = {}) => servi(chemin, {
  width, drapeaux: { "screens.cordee": true, "screens.buddy": true, "screens.digest": nouvelles }, donnees: { vue: VUE, cordee: CORDEE, nouvelles: NOUVELLES },
  serveur: ({ vue, cordee, nouvelles }) => {
    window.vue = vue;
    window.reponses = {
      titan_social_overview: () => ({ ...structuredClone(window.vue), me: { ...window.vue.me, id: window.state.user.id } }),
      titan_social_respond: ({ p_user }) => { window.vue.requests_in = window.vue.requests_in.filter((r) => r.id !== p_user); return { status: "friends" }; },
      titan_challenge_respond: ({ p_id, p_action }) => { window.vue.challenges = window.vue.challenges.map((c) => (c.id === p_id ? { ...c, my_status: p_action === "join" ? "joined" : "declined" } : c)); return { status: "ok" }; },
      titan_cordees_v1: () => ({ cordees: [cordee], titles: [] }),
      titan_buddy_v1: () => ({ status: "pending", id: "b1", role: "invitee", partner: { id: "u-lea", name: "Léa Moreau" }, target: 12, ends_at: null }),
      titan_social_digest_v1: () => nouvelles, titan_coach_portal: () => ({ links: [], plan: null }),
    };
  },
});

test("ce qui attend est en tête : le défi, la cordée et le duo reçus dans Défis, la demande d'ami dans Amis, chacun avec ses deux réponses", async () => {
  for (const width of [320, 1280]) {
    const { page, context, erreurs } = await attendre("/social?vue=defis", { width });
    try {
      const recus = page.locator("#communaute .cm-demande");
      await page.waitForFunction(() => document.querySelectorAll("#communaute .cm-demande").length === 3);
      assert.deepEqual((await recus.evaluateAll((l) => l.map((x) => x.dataset.recu))).sort(), ["c1", "duo", "k1"]);
      assert.equal(await page.evaluate(() => { const z = document.querySelector("#communaute"), premier = z.querySelector(".cm-demande"), suite = z.querySelector('[data-geste="nouveau"]'); return Boolean(premier.compareDocumentPosition(suite) & Node.DOCUMENT_POSITION_FOLLOWING); }), true);
      for (const x of await recus.all()) assert.equal(await x.getByRole("button").count(), 2);
      assert.equal(await page.locator("#communaute .cm-demande .bt.p").count() <= 1, true, "un seul bouton plein");
      assert.match(await page.locator("header [data-amis]").getAttribute("aria-label"), /Amis.*1/, "le nombre de demandes se lit sur Amis");
      await page.locator("header [data-amis]").click();
      assert.equal(await page.locator('[data-demande="u-zoe"]').getByRole("button").count(), 2);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, String(width));
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("NAV-13 : la cloche porte un point, jamais un nombre à courir après, et le même compte que la Communauté ; elle suit une réponse", async () => {
  const { page, context, erreurs } = await attendre("/social?vue=amis");
  try {
    const cloche = page.locator(".asc-topbar .coq-cloche");
    await page.waitForFunction(() => /4 en attente/.test(document.querySelector(".asc-topbar .coq-cloche")?.getAttribute("aria-label") || ""));
    assert.equal(await cloche.locator(".pt").count(), 1); assert.equal((await cloche.innerText()).trim(), "");
    // La colonne se dessine une dernière fois quand le portrait du compte arrive : les repères se prennent après lui.
    await page.waitForFunction(() => /\/keeper-s\./.test(document.querySelector(".asc-rail .asc-avatar img").src));
    await page.evaluate(() => { window.liens = { seance: document.querySelector('.asc-tabbar a[href="/training"]'), rail: document.querySelector('.asc-rail a[href="/social"]') }; });
    await page.getByRole("button", { name: "Accepter Zoé", exact: true }).click();
    await page.waitForFunction(() => /3 en attente/.test(document.querySelector(".asc-topbar .coq-cloche").getAttribute("aria-label")));
    // Une réponse donnée ne redessine ni la navigation, ni le focus qui y est.
    await page.evaluate(() => { window.liens.seance.focus(); window.TitanCommunityPending = () => 0; window.dispatchEvent(new CustomEvent("titan:community-updated")); });
    await page.waitForFunction(() => !document.querySelector(".asc-topbar .coq-cloche .pt"));
    assert.equal(await cloche.getAttribute("aria-label"), "Notifications");
    assert.equal(await page.evaluate(() => document.activeElement === window.liens.seance && document.querySelector('.asc-tabbar a[href="/training"]') === window.liens.seance && document.querySelector('.asc-rail a[href="/social"]') === window.liens.rail), true);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Notifications montre encore la demande d'ami, le défi, la cordée et le duo reçus, même après une visite de la Communauté", async () => {
  const { page, context, erreurs } = await attendre("/social?vue=defis", { nouvelles: true });
  try {
    await page.waitForFunction(() => document.querySelectorAll("#communaute .cm-demande").length === 3);
    await page.goto(`${etat.base}/notifications`);
    const liste = page.locator("#notifications ul");
    await liste.locator("[data-notification]").nth(4).waitFor();
    const lignes = plat(await liste.innerText());
    assert.match(lignes, /Zoé/); assert.match(lignes, /Cinq jours actifs/); assert.match(lignes, /La passe des Marées/); assert.match(lignes, /Léa/);
    assert.equal(await liste.getByRole("button", { name: /^Accepter/ }).count(), 1); assert.equal(await liste.getByRole("button", { name: /^Relever/ }).count(), 1);
    // Chaque « Voir » mène à une vue qui existe et où l'on répond.
    const liens = await liste.locator("a[href^='/social']").evaluateAll((l) => l.map((a) => a.getAttribute("href")));
    assert.ok(liens.length >= 2, liens.join(" "));
    for (const href of liens.filter((h) => /cordee|duo/.test(h))) {
      await page.goto(etat.base + href);
      await page.waitForFunction(() => window.TitanCommunaute?.etat() === "pret");
      assert.equal(await page.evaluate(() => window.TitanCommunaute.ici().vue), "defis", href);
      await page.locator("#communaute .cm-demande").first().waitFor();
    }
    // Répondre depuis Notifications se voit dans la Communauté.
    await page.goto(`${etat.base}/notifications`);
    await liste.getByRole("button", { name: /^Relever/ }).click();
    assert.deepEqual(await envoye(page, "titan_challenge_respond"), { p_id: "c1", p_action: "join" });
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("COM-11 : l'équipe se lit comme une conversation ; aucune règle au-dessus du champ ; la durée des messages est dans les réglages", async () => {
  const { page, context, erreurs } = await servi("/social?vue=equipe", { serveur: () => { window.reponses = { titan_send_guild_message: () => ({ ok: true }) }; } });
  try {
    const fil = page.getByRole("log", { name: "Discussion" });
    await fil.waitFor();
    const ecran = plat(await page.locator("#communaute").innerText());
    assert.doesNotMatch(ecran, /72|heures|supprim|conserv|jamais ta santé/i, "aucune règle dans la discussion");
    assert.ok(await fil.locator("time").count() > 0); assert.ok(await fil.locator("li.moi").count() > 0, "mes messages sont de mon côté");
    const champ = page.getByRole("textbox", { name: "Message", exact: true });
    // Le champ est au-dessus de la barre d'onglets, atteignable au pouce, et suit le fil.
    const [c, b] = await page.evaluate(() => [document.querySelector("#cm-message").getBoundingClientRect(), document.querySelector(".asc-tabbar").getBoundingClientRect()].map((r) => ({ haut: r.top, bas: r.bottom })));
    assert.ok(c.bas <= b.haut + 1 && c.haut > 400, JSON.stringify([c, b]));
    await champ.fill("Rendez-vous à 9 h."); await page.keyboard.press("Enter");
    assert.deepEqual(await envoye(page, "titan_send_guild_message"), { p_content: "Rendez-vous à 9 h." });
    await page.waitForFunction(() => document.activeElement?.id === "cm-message" && document.activeElement.value === "");
    await page.getByRole("button", { name: "Réglages de l’équipe", exact: true }).click();
    assert.match(plat(await feuille(page).locator("[data-conservation]").innerText()), /72 heures/);
    assert.deepEqual(await fautes(page), []);
    await page.keyboard.press("Escape"); await fermee(page);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("hors ligne : une ligne le dit, tout ce qui était lu reste ; un geste ne part pas et rien n'est perdu", async () => {
  const { page, context, erreurs } = await servi("/social");
  try {
    const avant = await page.locator("[data-partage]").count();
    assert.ok(avant > 0);
    // Le chargement de la page est fini : plus aucun appel depuis une seconde. Ce qui suit vient des gestes.
    await page.waitForFunction(() => { const n = window.appels.length, t = Date.now(); if (window.vus?.n !== n) window.vus = { n, t }; return t - window.vus.t > 1000; });
    await context.setOffline(true);
    await page.waitForFunction(() => !navigator.onLine);
    const lus = await page.evaluate(() => window.appels.length);
    for (const vue of ["defis", "clubs", "amis"]) {
      await page.evaluate((v) => window.TitanCommunaute.aller(v), vue);
      assert.ok((await page.locator("#communaute").innerText()).length > 20, vue);
      assert.equal(await page.locator("#communaute .squelette").count() <= 1, true, vue);
    }
    await page.evaluate(() => window.TitanCommunaute.aller("fil"));
    assert.equal(await page.locator("[data-partage]").count(), avant);
    const bravo = page.locator('[data-geste="bravo"]').first(), etatBravo = await bravo.getAttribute("aria-pressed");
    await bravo.click();
    await page.locator(".messages").getByText(/Pas de réseau/).first().waitFor();
    assert.equal(await bravo.getAttribute("aria-pressed"), etatBravo, "un bravo non envoyé ne se montre pas envoyé");
    assert.deepEqual(await page.evaluate((k) => window.appels.slice(k).map(([n]) => n), lus), [], "rien ne part hors ligne");
    await context.setOffline(false);
    await page.waitForFunction(() => window.appels.filter(([n]) => n === "titan_social_overview").length >= 2);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
