// Communauté : un compte ne voit, n'envoie et ne reçoit que ce qui est à lui, et une action ne part qu'une fois. Ces essais étaient dans
// smoke.e2e.mjs pour l'ancien écran ; ils visent maintenant les vues Fil, Défis, Clubs et Amis. Serveur tenu en main, aucun vrai compte.
import assert from "node:assert/strict";
import { test } from "node:test";
import { appele, appels, compteTenu, demarrer, fermee, feuille, messages, rendre, texte } from "./_communaute.mjs";
demarrer();
const EQUIPE = "?vue=equipe", DEFIS = "?vue=defis", AMIS = "?vue=amis";
const champMessage = (page) => page.getByRole("textbox", { name: "Message", exact: true });
const envoyer = (page) => page.getByRole("button", { name: "Envoyer le message", exact: true });
const fil = (page, nom) => page.getByText(`Moment privé ${nom}`, { exact: true });
const finir = async ({ context, errors }) => { assert.deepEqual(errors, []); await context.close(); };
/** La feuille d'un défi face à face, un ami choisi. */
async function faceAFace(page, ami = "Ami privé alice") {
  await page.locator('[data-geste="nouveau"][data-sorte="face"]').click();
  await feuille(page).getByRole("button", { name: ami, exact: true }).click();
}
const lancer = (page) => feuille(page).getByRole("button", { name: "Lancer", exact: true });

test("équipe : un message envoyé trois fois ne part qu'une fois, et un refus garde le texte pour réessayer", async () => {
  const f = await compteTenu({ equipe: true, query: EQUIPE, hold: ["titan_send_guild_message"] }), { page } = f;
  await champMessage(page).fill("Bravo l’équipe");
  await page.evaluate(() => { const form = document.querySelector('[data-forme="message"]'); for (let i = 0; i < 3; i++) form.requestSubmit(); });
  await appele(page, "titan_send_guild_message");
  assert.equal(await appels(page, "titan_send_guild_message"), 1);
  assert.equal(await champMessage(page).isDisabled(), true);
  const attente = page.getByRole("status").filter({ hasText: "Envoi en cours" }).first();
  await attente.waitFor();
  const boite = await attente.boundingBox();
  assert.ok(boite.y >= 0 && boite.y + boite.height <= page.viewportSize().height, "l'attente se lit à l'écran");
  await rendre(page, "titan_send_guild_message", { reponse: { error: { message: "CHAT_RATE_LIMIT" } } });
  await page.waitForFunction(() => !document.querySelector("#cm-message").disabled);
  assert.equal(await champMessage(page).inputValue(), "Bravo l’équipe");
  await page.evaluate(() => { window.communityHold = []; });
  await envoyer(page).click();
  await appele(page, "titan_send_guild_message", 2);
  await page.waitForFunction(() => document.querySelector("#cm-message").value === "");
  await finir(f);
});

test("amis : accepter et refuser la même demande ne partent pas ensemble", async () => {
  const f = await compteTenu({ query: AMIS, hold: ["titan_social_respond"], overview: { requests_in: [{ id: "zoe", name: "Zoé", avatar: "scout" }] } }), { page } = f;
  await page.evaluate(() => {
    document.querySelector('[data-geste="accepter"]').click();
    document.querySelector('[data-geste="refuser"]').dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await appele(page, "titan_social_respond");
  assert.equal(await appels(page, "titan_social_respond"), 1);
  assert.equal(await page.locator('[data-geste="refuser"]').isDisabled(), true);
  await rendre(page, "titan_social_respond");
  await page.waitForFunction(() => !document.querySelector('[data-geste="accepter"]')?.disabled);
  await finir(f);
});

test("défi par lien : sans ami, le défi est ouvert à qui a le lien, et le lien est donné (AUD-34)", async () => {
  const f = await compteTenu({ query: DEFIS, overview: { friends: [] } }), { page } = f;
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t) => { window.copied = t; } }, configurable: true });
    const original = window.titanClient.rpc;
    window.titanClient.rpc = (name, params) => {
      if (name !== "titan_challenge_open_create_v1") return original(name, params);
      window.openCreate = params;
      const result = Promise.resolve({ data: { id: "c-open", token: "f".repeat(64), expiresAt: new Date(Date.now() + 86400000).toISOString() } }), query = { setHeader: () => query, then: (yes, no) => result.then(yes, no) };
      return query;
    };
  });
  await page.locator('[data-geste="nouveau"][data-sorte="lien"]').click();
  await feuille(page).getByRole("button", { name: "Créer le lien", exact: true }).click();
  await page.locator("dialog[data-lien-defi]").waitFor();
  assert.match(await page.locator("[data-lien-url]").inputValue(), /\/defi\?t=f{64}$/);
  await page.waitForFunction(() => typeof window.copied === "string");
  await page.locator("[data-lien-dit]").filter({ hasText: "Lien copié. Il sert une seule fois." }).waitFor();
  await page.evaluate(() => { window.copied = null; });
  await feuille(page).getByRole("button", { name: "Copier le lien", exact: true }).click();
  await page.waitForFunction(() => typeof window.copied === "string");
  await feuille(page).getByRole("button", { name: "Lien copié.", exact: true }).waitFor();
  assert.match(await page.evaluate(() => window.copied), /\/defi\?t=f{64}$/);
  assert.equal(await page.evaluate(() => "p_invitees" in window.openCreate), false);
  await finir(f);
});

test("défi : la feuille n'envoie pas trois fois le même défi", async () => {
  const f = await compteTenu({ query: DEFIS, hold: ["titan_challenge_create"] }), { page } = f;
  await faceAFace(page);
  await page.evaluate(() => { const b = document.querySelector('[data-geste="defi-lancer"]'); for (let i = 0; i < 3; i++) b.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
  await appele(page, "titan_challenge_create");
  assert.equal(await appels(page, "titan_challenge_create"), 1);
  assert.equal(await page.locator("#cm-objectif").isDisabled(), true);
  await rendre(page, "titan_challenge_create");
  await fermee(page);
  await finir(f);
});

test("défi : fermer pendant l'envoi ne fait pas croire à une annulation", async () => {
  for (const par of ["croix", "échap", "à côté"]) {
    const f = await compteTenu({ query: DEFIS, hold: ["titan_challenge_create"] }), { page } = f;
    await faceAFace(page);
    await lancer(page).click();
    await appele(page, "titan_challenge_create");
    if (par === "croix") { const b = await page.locator("dialog [data-fermer]").boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); }
    if (par === "échap") await page.keyboard.press("Escape");
    if (par === "à côté") await page.mouse.click(5, 5);
    assert.equal(await page.locator("dialog[open]").count(), 1, par);
    await rendre(page, "titan_challenge_create", { reponse: { error: { message: "CHALLENGE_INVALID" } } });
    await page.waitForFunction(() => !document.querySelector("dialog [data-fermer]").disabled);
    await page.locator("dialog [data-fermer]").click();
    await fermee(page);
    await finir(f);
  }
});

test("équipe : une relecture n'efface pas un message en cours d'envoi", async () => {
  const f = await compteTenu({ equipe: true, query: EQUIPE, hold: ["titan_send_guild_message"] }), { page } = f;
  await champMessage(page).fill("On continue demain");
  await envoyer(page).click();
  await appele(page, "titan_send_guild_message");
  const avant = await appels(page, "titan_social_overview");
  await page.evaluate(async () => { window.dispatchEvent(new Event("online")); await new Promise(requestAnimationFrame); });
  assert.equal(await champMessage(page).inputValue(), "On continue demain");
  assert.equal(await appels(page, "titan_social_overview"), avant);
  await rendre(page, "titan_send_guild_message", { reponse: { error: { message: "CHAT_RATE_LIMIT" } } });
  assert.equal(await champMessage(page).inputValue(), "On continue demain");
  await finir(f);
});

test("équipe : couper puis retrouver le réseau pendant un envoi garde l'attente et bloque un second envoi", async () => {
  const f = await compteTenu({ equipe: true, query: EQUIPE, hold: ["titan_send_guild_message"] }), { page, context } = f;
  await champMessage(page).fill("Message avant déconnexion");
  await envoyer(page).click();
  await appele(page, "titan_send_guild_message");
  await context.setOffline(true);
  await page.waitForFunction(() => !navigator.onLine);
  await context.setOffline(false);
  await page.waitForFunction(() => navigator.onLine);
  await page.getByRole("status").filter({ hasText: "Envoi en cours" }).first().waitFor();
  assert.equal(await champMessage(page).isDisabled(), true);
  await page.evaluate(() => document.querySelector('[data-forme="message"]').requestSubmit());
  assert.equal(await appels(page, "titan_send_guild_message"), 1);
  await rendre(page, "titan_send_guild_message", { reponse: { error: { message: "CHAT_RATE_LIMIT" } } });
  await page.waitForFunction(() => !document.querySelector("#cm-message").disabled);
  assert.equal(await champMessage(page).inputValue(), "Message avant déconnexion");
  await finir(f);
});

test("équipe : la réponse d'un ancien compte ne libère pas le message du nouveau", async () => {
  const f = await compteTenu({ equipe: true, query: EQUIPE, hold: ["titan_send_guild_message"] }), { page } = f;
  await champMessage(page).fill("Message Alice");
  await envoyer(page).click();
  await appele(page, "titan_send_guild_message");
  await page.evaluate(() => window.communitySwitch("bob"));
  await page.getByText("Discussion privée bob", { exact: false }).waitFor();
  assert.equal(await champMessage(page).inputValue(), "", "le brouillon d'Alice n'est pas donné à Bob");
  await champMessage(page).fill("Message Bob");
  await envoyer(page).click();
  await page.waitForFunction(() => window.communityCalls.some((c) => c.name === "titan_send_guild_message" && c.owner === "bob"));
  await rendre(page, "titan_send_guild_message", { compte: "alice" });
  assert.equal(await champMessage(page).isDisabled(), true);
  await page.evaluate(async () => { document.querySelector('[data-forme="message"]').requestSubmit(); await new Promise(requestAnimationFrame); });
  assert.equal(await page.evaluate(() => window.communityCalls.filter((c) => c.name === "titan_send_guild_message" && c.owner === "bob").length), 1);
  await rendre(page, "titan_send_guild_message", { compte: "bob" });
  await page.waitForFunction(() => !document.querySelector("#cm-message").disabled);
  await finir(f);
});

test("défi : un refus rend le brouillon entier, et l'essai suivant efface l'ancienne erreur", async () => {
  const f = await compteTenu({ query: DEFIS, hold: ["titan_challenge_create"] }), { page } = f;
  await faceAFace(page);
  await feuille(page).getByRole("radio", { name: "Le plus de séances", exact: true }).or(feuille(page).getByRole("button", { name: "Le plus de séances", exact: true })).first().click();
  await page.locator("#cm-objectif").fill("6");
  await lancer(page).click();
  await appele(page, "titan_challenge_create");
  await rendre(page, "titan_challenge_create", { reponse: { error: { message: "CHALLENGE_INVALID" } } });
  await feuille(page).getByRole("alert").filter({ hasText: /\S/ }).waitFor();
  assert.equal(await page.locator("#cm-objectif").inputValue(), "6");
  assert.equal(await feuille(page).getByRole("button", { name: "Ami privé alice", exact: true }).getAttribute("aria-pressed"), "true");
  assert.equal(await lancer(page).isEnabled(), true);
  await lancer(page).click();
  await appele(page, "titan_challenge_create", 2);
  assert.equal(await feuille(page).locator("[data-erreur]").textContent(), "");
  assert.equal(await page.locator("#cm-objectif").isDisabled(), true);
  await rendre(page, "titan_challenge_create");
  await fermee(page);
  const p = await page.evaluate(() => window.communityCalls.findLast((c) => c.name === "titan_challenge_create").params);
  assert.equal(p.p_metric, "sessions"); assert.equal(p.p_target, 6); assert.deepEqual(p.p_invitees, ["friend-alice"]);
  await finir(f);
});

test("changer de compte vide l'écran et ferme les feuilles tout de suite", async () => {
  const f = await compteTenu({ query: AMIS }), { page } = f;
  await page.locator('[data-geste="personne"]').first().click();
  await page.getByRole("dialog", { name: "Ami privé alice" }).waitFor();
  await page.evaluate(() => window.communitySwitch("bob", false));
  assert.equal((await texte(page)).includes("privé alice"), false);
  assert.equal(await page.locator("dialog[open]").count(), 0);
  assert.equal(await page.locator("#communaute").getAttribute("aria-busy"), "false");
  await finir(f);
});

test("une ancienne lecture n'arrive pas chez le compte suivant, qui lit la sienne", async () => {
  const f = await compteTenu({ hold: ["titan_social_overview"] }), { page } = f;
  await page.evaluate(() => window.communitySwitch("bob", false));
  await rendre(page, "titan_social_overview");
  assert.equal((await texte(page)).includes("privé alice"), false);
  await page.evaluate(() => {
    window.communityHold = [];
    window.titanAccountTransition.active = false;
    window.dispatchEvent(new CustomEvent("titan:account-changed"));
  });
  await fil(page, "bob").waitFor();
  assert.equal((await texte(page)).includes("privé alice"), false);
  await finir(f);
});

test("la discussion d'une équipe n'arrive pas après un changement d'époque du même compte", async () => {
  const f = await compteTenu({ equipe: true, query: EQUIPE, hold: ["titan_get_my_guild"] }), { page } = f;
  await appele(page, "titan_get_my_guild");
  await page.evaluate(() => window.communitySwitch("alice", false));
  await rendre(page, "titan_get_my_guild");
  assert.equal((await texte(page)).includes("Discussion privée alice"), false);
  await finir(f);
});

test("la lecture la plus récente gagne sur une erreur plus ancienne", async () => {
  const f = await compteTenu({ hold: ["titan_social_overview"] }), { page } = f;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await appele(page, "titan_social_overview", 2);
  const frais = await page.evaluate(() => ({ data: window.communityOverview("alice", "récent") }));
  await rendre(page, "titan_social_overview", { reponse: frais });
  await fil(page, "récent").waitFor();
  await rendre(page, "titan_social_overview", { reponse: { error: { code: "PGRST202" } }, premier: true });
  assert.equal(await fil(page, "récent").count(), 1);
  assert.equal(await page.getByText("La communauté arrive bientôt.").count(), 0);
  await finir(f);
});

test("une réponse d'un autre propriétaire ne s'affiche jamais", async () => {
  const f = await compteTenu({ wrongOwner: true }), { page } = f;
  await page.getByText("Impossible de charger la communauté.").waitFor();
  assert.equal((await texte(page)).includes("privé"), false);
  await page.evaluate(() => { window.communityWrongOwner = false; });
  await page.locator("#communaute").getByRole("button", { name: "Réessayer", exact: true }).click();
  await fil(page, "alice").waitFor();
  await finir(f);
});

/** Ouvre mon partage et demande sa suppression : la confirmation est à l'écran. */
async function demanderSuppression(page) {
  await page.locator('[data-geste="mon-partage"]').click();
  await feuille(page).getByRole("button", { name: "Supprimer ce partage", exact: true }).click();
  await page.getByRole("button", { name: "Supprimer", exact: true }).waitFor();
}

test("une ancienne confirmation ne part pas dans la session suivante", async () => {
  const f = await compteTenu(), { page } = f;
  await demanderSuppression(page);
  await page.evaluate(() => {
    const oui = [...document.querySelectorAll("dialog[open] button")].filter((b) => b.textContent.trim() === "Supprimer").at(-1);
    window.communitySwitch("bob");
    oui.click();
  });
  await fil(page, "bob").waitFor();
  assert.equal(await appels(page, "titan_moment_delete"), 0);
  assert.equal(await page.locator("dialog[open]").count(), 0);
  await finir(f);
});

test("un bravo refusé trop tard n'écrit rien au compte suivant", async () => {
  const f = await compteTenu({ hold: ["titan_moment_cheer"] }), { page } = f;
  await page.locator('[data-geste="bravo"]').click();
  await appele(page, "titan_moment_cheer");
  await page.evaluate(() => window.communitySwitch("bob"));
  await fil(page, "bob").waitFor();
  await rendre(page, "titan_moment_cheer", { reponse: { error: { message: "Network failed" } } });
  assert.equal(await messages(page), "");
  assert.equal(await fil(page, "bob").count(), 1);
  await finir(f);
});

test("le brouillon d'un défi n'emporte pas ses invités dans la session suivante", async () => {
  const f = await compteTenu({ query: DEFIS }), { page } = f;
  await faceAFace(page);
  await page.evaluate(() => {
    const b = document.querySelector('[data-geste="defi-lancer"]');
    window.communitySwitch("bob");
    b.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await page.waitForFunction(() => window.TitanCommunaute.etat() === "pret");
  assert.equal(await page.locator("dialog[open]").count(), 0);
  assert.equal(await appels(page, "titan_challenge_create"), 0);
  await finir(f);
});

test("la réponse d'une ancienne confirmation ne relit rien et ne dit rien au nouveau compte", async () => {
  const f = await compteTenu({ hold: ["titan_moment_delete"] }), { page } = f;
  await demanderSuppression(page);
  await page.getByRole("button", { name: "Supprimer", exact: true }).click();
  await appele(page, "titan_moment_delete");
  assert.equal(await page.evaluate(() => window.communityCalls.find((c) => c.name === "titan_moment_delete").owner), "alice");
  await page.evaluate(() => window.communitySwitch("bob"));
  await fil(page, "bob").waitFor();
  await rendre(page, "titan_moment_delete");
  assert.equal(await page.locator("dialog[open]").count(), 0);
  assert.equal(await page.evaluate(() => window.communityCalls.filter((c) => c.name === "titan_social_overview" && c.owner === "bob").length), 1, "seule la lecture du nouveau compte suit");
  assert.equal(await messages(page), "");
  await finir(f);
});

test("ajouter un ami, le défier, le retirer et écrire à son équipe marchent dans la session du moment", async () => {
  const f = await compteTenu({ equipe: true, query: AMIS, width: 1280 }), { page } = f;
  await page.locator('#communaute [data-geste="chercher"]').click();
  await page.locator("#cm-code").fill("tn-ab12");
  await feuille(page).getByRole("button", { name: "Demander", exact: true }).click();
  await appele(page, "titan_social_request");
  assert.equal(await page.evaluate(() => window.communityCalls.find((c) => c.name === "titan_social_request").params.p_code), "TN-AB12");
  await page.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); });
  await fermee(page);
  await page.locator('#communaute [data-geste="personne"]').first().click();
  // Une relecture de la même session ne ferme pas la feuille ouverte.
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await feuille(page).getByRole("button", { name: "Défier", exact: true }).click();
  await page.locator("dialog[data-nouveau]").waitFor();
  assert.equal(await feuille(page).getByRole("button", { name: "Ami privé alice", exact: true }).getAttribute("aria-pressed"), "true", "l'ami défié est déjà choisi");
  await lancer(page).click();
  await appele(page, "titan_challenge_create");
  await fermee(page);
  assert.deepEqual(await page.evaluate(() => window.communityCalls.find((c) => c.name === "titan_challenge_create").params.p_invitees), ["friend-alice"]);
  await page.locator('#communaute [data-geste="personne"]').first().click();
  await feuille(page).getByRole("button", { name: "Retirer de mes amis", exact: true }).click();
  await page.evaluate(() => { const base = window.communityOverview; window.communityOverview = (owner) => ({ ...base(owner), friends: [] }); });
  await page.getByRole("button", { name: "Retirer", exact: true }).click();
  await appele(page, "titan_social_remove");
  await fermee(page);
  await page.locator("header nav").getByRole("link", { name: "Clubs", exact: true }).or(page.getByRole("link", { name: "Retour", exact: true })).first().click();
  await page.locator("header nav").getByRole("link", { name: "Clubs", exact: true }).click();
  await page.locator("[data-dernier]").click();
  await champMessage(page).fill("Bravo l’équipe");
  await champMessage(page).press("Enter");
  await appele(page, "titan_send_guild_message");
  assert.equal(await page.evaluate(() => window.communityCalls.every((c) => c.owner === "alice")), true);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
  await finir(f);
});

test("sans réseau on garde ce qui est lu, sans compte rien ne reste et rien n'est appelé", async () => {
  const f = await compteTenu(), { page, context } = f;
  await context.setOffline(true);
  await page.waitForFunction(() => !navigator.onLine);
  assert.equal(await fil(page, "alice").count(), 1, "le contenu déjà lu reste lisible");
  await context.setOffline(false);
  await fil(page, "alice").waitFor();
  await page.waitForFunction(() => window.TitanCommunaute.etat() === "pret");
  const avant = await page.evaluate(() => window.communityCalls.length);
  await page.evaluate(() => window.communitySwitch("guest_signed_out"));
  await page.getByRole("link", { name: "Créer un compte", exact: true }).waitFor();
  assert.equal((await texte(page)).includes("privé alice"), false);
  assert.equal(await page.locator("#communaute").getAttribute("aria-busy"), "false");
  assert.equal(await page.evaluate(() => window.communityCalls.length), avant);
  await finir(f);
});

test("remplacer le client du serveur écarte son ancienne réponse, et revenir sur la page relit", async () => {
  const f = await compteTenu({ hold: ["titan_social_overview"] }), { page } = f;
  await page.evaluate(() => {
    const auth = window.titanClient.auth;
    window.titanClient = { auth, rpc: (nom) => ({ setHeader: () => Promise.resolve(nom === "titan_social_overview" ? { data: window.communityOverview("alice", "nouveau client") } : { error: { code: "PGRST202" } }) }) };
  });
  await rendre(page, "titan_social_overview");
  assert.equal((await texte(page)).includes("privé alice"), false);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await fil(page, "nouveau client").waitFor();
  await finir(f);
});

test("un ancien lien ?ami= ouvre la recherche avec le code écrit une fois ; un code mal formé est ignoré (AUD-11)", async () => {
  const f = await compteTenu({ query: "?ami=tn-zz99" }), { page } = f;
  await page.waitForFunction(() => document.querySelector("#cm-code")?.value === "TN-ZZ99");
  assert.equal(new URL(page.url()).searchParams.has("ami"), false, "le code est lu une fois");
  await finir(f);
  const faux = await compteTenu({ query: "?ami=%3Cimg%3E" });
  assert.equal(await faux.page.locator("#cm-code").count(), 0);
  await finir(faux);
});

test("un ancien lien ?guilde= ouvre « J'ai un code » avec le code écrit (AUD-11)", async () => {
  const f = await compteTenu({ query: "?guilde=G-K7P2Q" }), { page } = f;
  await page.waitForFunction(() => document.querySelector("#cm-equipe-code")?.value === "G-K7P2Q");
  await finir(f);
});

test("le lien d'invitation porte le code ami, et le code se copie (AUD-11)", async () => {
  const f = await compteTenu({ query: AMIS }), { page } = f;
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t) => { window.copied = t; } }, configurable: true });
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
  });
  await page.locator('header [data-geste="inviter"]').click();
  await feuille(page).getByRole("button", { name: "Envoyer un lien", exact: true }).click();
  await page.waitForFunction(() => typeof window.copied === "string");
  assert.match(await page.evaluate(() => window.copied), /\/social\?ami=TN-alice/);
  await feuille(page).getByRole("button", { name: "Copier ton code", exact: true }).click();
  await page.waitForFunction(() => window.copied === "TN-alice");
  await finir(f);
});

test("les messages privés disparaissent dès que le compte change", async () => {
  const f = await compteTenu({ query: AMIS }), { page } = f;
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => { throw new Error("non"); } }, configurable: true }));
  await page.locator('header [data-geste="inviter"]').click();
  await feuille(page).getByRole("button", { name: "Copier ton code", exact: true }).click();
  await page.locator(".messages").getByText("TN-alice", { exact: false }).waitFor();
  await page.evaluate(() => window.communitySwitch("bob", false));
  assert.equal((await messages(page)).includes("TN-alice"), false);
  await finir(f);
});

test("le vrai SDK garde le jeton du compte qui a agi, même si la session change en route", async () => {
  const f = await compteTenu(), { page } = f;
  await page.evaluate(() => {
    window.communityHeaders = [];
    const client = window.supabase.createClient("https://fixture.invalid", "fixture-anon", {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: async (url, options) => {
        const header = new Headers(options.headers).get("Authorization"), name = String(url).split("/").pop();
        window.communityHeaders.push({ name, header });
        const owner = header === "Bearer token-alice" ? "alice" : "bob";
        return new Response(JSON.stringify(name === "titan_social_overview" ? window.communityOverview(owner) : {}), { status: 200, headers: { "Content-Type": "application/json" } });
      } },
    });
    let prepared = false, switched = false, armed = false;
    const send = client.rpc.bind(client);
    client.rpc = (...args) => { prepared = true; return send(...args); };
    client.auth.getSession = async () => {
      if (armed && prepared && !switched) { switched = true; window.communitySwitch("bob"); }
      const id = window.state.user.id;
      return { data: { session: { user: { id }, access_token: `token-${id}` } } };
    };
    window.titanClient = client;
    window.communityArm = () => { prepared = false; armed = true; };
    window.dispatchEvent(new Event("focus"));
  });
  await page.waitForFunction(() => window.communityHeaders.some((h) => h.name === "titan_social_overview") && document.querySelector('[data-geste="mon-partage"]') && window.TitanCommunaute.etat() === "pret");
  await demanderSuppression(page);
  await page.evaluate(() => window.communityArm());
  await page.getByRole("button", { name: "Supprimer", exact: true }).click();
  await page.waitForFunction(() => window.communityHeaders.some((r) => r.name === "titan_moment_delete"));
  assert.equal(await page.evaluate(() => window.communityHeaders.find((r) => r.name === "titan_moment_delete").header), "Bearer token-alice");
  await fil(page, "bob").waitFor();
  assert.equal((await texte(page)).includes("privé alice"), false);
  await finir(f);
});

test("une session absente, d'un autre ou en panne n'appelle rien ; une vraie session peut réessayer", async () => {
  const f = await compteTenu(), { page } = f;
  for (const kind of ["missing", "mismatched", "error"]) {
    const avant = await page.evaluate((kind) => {
      window.titanClient.auth.getSession = async () => (kind === "error" ? { error: { message: "Auth unavailable" } } : { data: { session: kind === "missing" ? null : { user: { id: "bob" }, access_token: "fixture-token" } } });
      window.dispatchEvent(new Event("online"));
      return window.communityCalls.length;
    }, kind);
    await page.getByText("Impossible de charger la communauté.").waitFor();
    assert.equal(await page.evaluate(() => window.communityCalls.length), avant);
    assert.equal((await texte(page)).includes("privé alice"), false);
    await page.evaluate(() => { window.titanClient.auth.getSession = async () => ({ data: { session: { user: { id: "alice" }, access_token: "fixture-token" } } }); });
    await page.locator("#communaute").getByRole("button", { name: "Réessayer", exact: true }).click();
    await fil(page, "alice").waitFor();
  }
  await finir(f);
});

test("un défi créé ne dit rien et ne relit rien si le compte change entre deux instants", async () => {
  const f = await compteTenu({ query: DEFIS }), { page } = f;
  await faceAFace(page);
  await page.evaluate(() => { window.communityMicrotaskAfter = "titan_challenge_create"; });
  await lancer(page).click();
  await page.waitForFunction(() => window.state.user.id === "bob" && window.TitanCommunaute.etat() === "pret");
  assert.equal(await messages(page), "");
  assert.equal(await page.evaluate(() => window.communityCalls.filter((c) => c.name === "titan_social_overview" && c.owner === "bob").length), 1);
  await finir(f);
});

test("une demande d'ami ne dit rien si le compte change entre deux instants", async () => {
  const f = await compteTenu({ query: AMIS }), { page } = f;
  await page.evaluate(() => { window.communityMicrotaskAfter = "titan_social_request"; });
  await page.locator('#communaute [data-geste="chercher"]').click();
  await page.locator("#cm-code").fill("TN-AB12");
  await feuille(page).getByRole("button", { name: "Demander", exact: true }).click();
  await page.waitForFunction(() => window.state.user.id === "bob" && window.TitanCommunaute.etat() === "pret");
  assert.equal(await messages(page), "");
  await finir(f);
});

test("une suppression confirmée ne relit pas deux fois chez le compte suivant", async () => {
  const f = await compteTenu(), { page } = f;
  await demanderSuppression(page);
  await page.evaluate(() => { window.communityMicrotaskAfter = "titan_moment_delete"; });
  await page.getByRole("button", { name: "Supprimer", exact: true }).click();
  await fil(page, "bob").waitFor();
  assert.equal(await page.evaluate(() => window.communityCalls.filter((c) => c.name === "titan_social_overview" && c.owner === "bob").length), 1);
  await finir(f);
});

test("un défi relevé n'est pas compté au compte arrivé entre deux instants", async () => {
  const f = await compteTenu({ query: DEFIS, overview: { challenges: [{ id: "challenge", title: "Semaine d’effort", metric: "sessions", target: 4, ends_at: new Date(Date.now() + 86400000).toISOString(), status: "active", my_status: "invited", members: [] }] } }), { page } = f;
  await page.evaluate(() => {
    window.communityEvents = [];
    window.TitanAnalytics = { track: (name) => window.communityEvents.push({ name, owner: window.state.user.id }) };
    window.communityMicrotaskAfter = "titan_challenge_respond";
  });
  await page.getByRole("button", { name: "Relever", exact: true }).click();
  await page.waitForFunction(() => window.state.user.id === "bob" && window.TitanCommunaute.etat() === "pret");
  assert.deepEqual(await page.evaluate(() => window.communityEvents), []);
  assert.equal(await messages(page), "");
  await finir(f);
});
