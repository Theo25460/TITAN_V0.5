// Le village dans l'onglet Aventure : drapeau fermé, cadre isolé, messages hostiles, liste, clavier, refus, hors ligne. Serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { axe, demarrer, feuille, ouvrir, partie, plat, refermee } from "./_village.mjs";
demarrer();

async function village(t, options) {
  const f = await ouvrir(options);
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  return f;
}
const liste = (page) => page.locator(".vi-liste .vi-geste");
const compte = (page) => page.locator(".cr-nom [data-compte]").innerText().then(plat);
/** Le vrai jeu est à l'écran : sans carte graphique, il lui faut quelques secondes. Rend son cadre. */
async function debout(page) {
  await page.locator(".vi-cadre[data-pret]").waitFor({ timeout: 60000 });
  return page.frames().find((x) => x.url().endsWith("/village/"));
}
/** Sans carte graphique, le jeu dessine quelques images par seconde et son temps ralentit : on avance le sien, image par image, jusqu'au bout du chantier. */
const finirChantier = (cadre) => cadre.waitForFunction(() => { const { m, p } = window.J; for (let i = 0; i < 40 && p.occupe; i++) m.avance(0.05); return !p.occupe; }, null, { timeout: 60000 });
const bourse = (f) => f.jeu().locator(".bourse b").innerText().then(plat);
const gestes = async (f, n) => { await f.page.waitForFunction((n) => window.villageSrv.tout.gestes.filter((g) => g.v !== "visite").length >= n, n); return (await f.serveur()).gestes.filter((g) => g.v !== "visite"); };

test("drapeau fermé : rien du village n'est chargé, l'Aventure garde sa carte", async (t) => {
  const { page } = await village(t, { drapeau: false });
  await page.waitForFunction(() => document.querySelector('.cr-main #aventure[aria-busy="false"] .cr-plan'));
  assert.deepEqual(await page.evaluate(() => [Boolean(window.TitanVillageMoteur), performance.getEntriesByType("resource").filter((r) => /village/.test(r.name)).length, document.querySelectorAll("iframe").length]), [false, 0, 0]);
});

test("un serveur sans la version 2.43 : l'Aventure revient à sa carte, sans message", async (t) => {
  const { page } = await village(t, { mode: "absente" });
  await page.locator(".cr-plan").waitFor();
  assert.equal(await page.locator("[data-village]").isHidden(), true);
});

test("le jeu vit dans un cadre isolé : ni la page, ni la session, ni le stockage, ni un autre site", async (t) => {
  const { page } = await village(t);
  await debout(page);
  assert.deepEqual(await page.locator(".vi-cadre").evaluate((f) => [f.getAttribute("sandbox"), f.title, f.contentDocument]), ["allow-scripts", "Le village, vu de dessus", null]);
  const cadre = page.frames().find((f) => f.url().endsWith("/village/"));
  assert.deepEqual(await cadre.evaluate(async () => {
    const essai = (f) => { try { f(); return "ouvert"; } catch (e) { return e.name; } };
    const reseau = (url) => fetch(url).then(() => "ouvert", () => "fermé");
    return { origine: self.origin, page: essai(() => parent.document.body), etat: essai(() => parent.state), stockage: essai(() => localStorage.length), cookie: essai(() => document.cookie), ailleurs: await reseau("https://example.com/"), compte: await reseau("/js/config.js") };
  }), { origine: "null", page: "SecurityError", etat: "SecurityError", stockage: "SecurityError", cookie: "SecurityError", ailleurs: "fermé", compte: "fermé" });
});

test("bâtir depuis le jeu : la fiche du bâtiment, le geste, le chantier, puis l'auberge est debout", async (t) => {
  const f = await village(t, { depart: await partie({ actifs: [0], pieces: 500, fin: (s) => ({ ...s, progres: { ...s.progres, poses: {} }, batiments: { ...s.batiments, tour: 1, remparts: 1 } }) }) }), { page } = f;
  const cadre = await debout(page);
  // Les pièces ne sont comptées qu'une fois à l'écran : dans le jeu.
  assert.equal(await bourse(f), "500");
  assert.equal(await page.locator(".cr-nom").getByText("pièces").count(), 0);
  await f.jeu().getByRole("button", { name: "Choisir" }).click();
  await feuille(page).locator('[data-vi="fiche"][data-id="auberge"]').waitFor();
  await page.keyboard.press("Escape");
  await refermee(page);
  // Toucher le nom du bâtiment ouvre sa fiche ; seul le bouton dépense.
  const nom = f.jeu().locator(".etiquette", { hasText: "Auberge" });
  await nom.dispatchEvent("click");
  await f.jeu().getByRole("button", { name: "Construire l’auberge : 130 pièces" }).waitFor();
  assert.deepEqual(await gestes(f, 0), []);
  await f.jeu().getByRole("button", { name: "Construire l’auberge : 130 pièces" }).click();
  await page.getByText("Les habitants construisent l’auberge.").waitFor();
  assert.deepEqual(await gestes(f, 1), [{ v: "batir", id: "auberge" }]);
  assert.equal(await bourse(f), "370");
  await finirChantier(cadre);
  await f.jeu().getByText("Auberge : niveau 1 terminé.").waitFor();
  await f.jeu().getByRole("button", { name: "Faire une séance" }).waitFor();
});

test("annuler pendant le chantier : les pièces reviennent, et la ruine aussi", async (t) => {
  const f = await village(t, { depart: await partie({ actifs: [0], pieces: 500 }) }), { page } = f, cadre = await debout(page);
  await f.jeu().getByRole("button", { name: "Choisir" }).click();
  await feuille(page).locator('[data-vi="fiche"][data-id="tour"]').click();
  await feuille(page).getByRole("button", { name: "Construire la tour : 70 pièces" }).click();
  await refermee(page);
  await page.locator(".toast").getByRole("button", { name: "Annuler" }).click();
  await cadre.waitForFunction(() => document.querySelector(".bourse b").textContent === "500");
  assert.deepEqual((await gestes(f, 2)).map((g) => g.v), ["batir", "annuler"]);
  // Le chantier commencé finit son mouvement, puis le jeu montre ce que dit TITAN.
  await finirChantier(cadre);
  assert.equal(await cadre.evaluate(() => window.J.l.sites.tour.bati), false);
  await f.jeu().getByRole("button", { name: "Choisir" }).waitFor();
});

test("toucher un habitant : la page choisit sa phrase, le jeu ne reçoit qu'elle", async (t) => {
  const f = await village(t, { depart: await partie({ actifs: [0], pieces: 500, fin: (s) => ({ ...s, batiments: { ...s.batiments, remparts: 1 } }) }) }), cadre = await debout(f.page);
  const recu = await cadre.evaluate(() => new Promise((ok) => {
    addEventListener("message", (e) => { if (e.data.type === "parole") ok(e.data); });
    window.J.p.voir(window.J.h.par.isaure);
  }));
  assert.deepEqual([Object.keys(recu).sort(), recu.id], [["id", "texte", "titan", "type", "version"], "isaure"]);
  assert.ok(recu.texte.length > 5);
  await f.jeu().getByText(recu.texte.slice(0, 12)).first().waitFor();
});

test("messages hostiles : une autre fenêtre, un autre cadre ou une forme inconnue ne font rien", async (t) => {
  const f = await village(t, { depart: await partie({ actifs: [0], pieces: 500 }) }), { page } = f;
  await debout(f.page);
  const bon = { titan: "titan-village", version: 1, type: "geste", n: 1, action: { v: "batir", id: "tour" } };
  // La page elle-même, puis un cadre isolé qui n'est pas le jeu : le bon message, la mauvaise source.
  await page.evaluate((m) => window.postMessage(m, "*"), bon);
  await page.evaluate((m) => new Promise((ok) => {
    addEventListener("message", function vu(e) { if (e.data?.type === "geste" && e.source !== window) { removeEventListener("message", vu); ok(); } });
    window.faux = document.createElement("iframe");
    window.faux.setAttribute("sandbox", "allow-scripts");
    window.faux.src = "/village/?faux";
    window.faux.onload = () => window.faux.contentWindow.postMessage(m, "*");
    document.body.append(window.faux);
    setTimeout(ok, 700);
  }), bon);
  await page.frames().find((x) => x.url().endsWith("?faux")).evaluate((m) => parent.postMessage(m, "*"), bon);
  // Le vrai cadre, avec des formes qu'il n'a pas le droit d'envoyer.
  const jeu = page.frames().find((x) => x.url().endsWith("/village/"));
  await jeu.evaluate((bon) => {
    const envoyer = (m) => parent.postMessage(m, "*");
    for (const m of [null, 3, "geste", [], { ...bon, titan: "autre" }, { ...bon, version: 2 }, { ...bon, type: "constructor" }, { ...bon, type: "__proto__" }, { ...bon, compte: "x" }, { ...bon, n: -1 }, { ...bon, n: "1" }, { ...bon, action: { v: "batir", id: "tour", prix: 0 } },
      { ...bon, action: { v: "batir", id: "<img src=x onerror=alert(1)>" } }, { ...bon, action: { v: "poser", piege: ["lanternes"] } }, { ...bon, type: "ouvrir", action: undefined, n: undefined, quoi: "https://example.com" }]) envoyer(m);
    envoyer({ titan: bon.titan, version: 1, type: "ouvrir", quoi: "javascript:alert(1)" });
    envoyer({ titan: bon.titan, version: 1, type: "vu", change: { id: "x" } });
  }, bon);
  // Un geste bien formé que les règles refusent : la raison revient, rien n'est débité.
  await jeu.evaluate(() => { window.refus = new Promise((ok) => addEventListener("message", (e) => { if (e.data.type === "refus") ok(e.data); })); parent.postMessage({ titan: "titan-village", version: 1, type: "geste", n: 9, action: { v: "crediter" } }, "*"); });
  assert.deepEqual(await jeu.evaluate(() => window.refus), { titan: "titan-village", version: 1, type: "refus", n: 9, code: "INCONNU", phrase: "Ce n’est plus possible. Tes pièces sont intactes." });
  assert.equal(await bourse(f), "500");
  assert.deepEqual((await f.serveur()).gestes.filter((g) => g.v !== "visite"), []);
  assert.equal(new URL(page.url()).pathname, "/adventure");
  assert.equal(await page.locator("dialog[open]").count(), 0);
});

test("un jeu qui s'emballe : trente messages passent, pas trois cents", async (t) => {
  const f = await village(t, { depart: await partie({ actifs: [0], pieces: 500 }) });
  await debout(f.page);
  const jeu = f.page.frames().find((x) => x.url().endsWith("/village/"));
  const refus = await jeu.evaluate(() => new Promise((ok) => {
    let n = 0;
    addEventListener("message", (e) => { if (e.data.type === "refus") n++; });
    for (let i = 0; i < 300; i++) parent.postMessage({ titan: "titan-village", version: 1, type: "geste", n: i, action: { v: "crediter" } }, "*");
    // Le dernier est passé quand la page répond à un message direct, envoyé après eux.
    parent.postMessage({ titan: "fin" }, "*");
    setTimeout(() => ok(n), 600);
  }));
  assert.ok(refus >= 20 && refus <= 35, String(refus));
});

test("le jeu ne répond pas : la liste prend sa place, et l'on joue quand même", async (t) => {
  const f = await village(t, { cadre: false, depart: await partie({ actifs: [0], pieces: 500, fin: (s) => ({ ...s, batiments: { tour: 1, remparts: 1 } }) }) });
  await f.page.locator(".vi-cadre").waitFor({ state: "attached" });
  await liste(f.page).waitFor();
  assert.equal(await f.page.locator("iframe").count(), 0);
  await liste(f.page).getByRole("button").click();
  await feuille(f.page).locator('[data-vi="fiche"][data-id="auberge"]').waitFor();
  await f.page.keyboard.press("Escape");
  // Le jeu s'est arrêté seul : une ligne propose de le rouvrir.
  await f.page.getByRole("button", { name: "Rouvrir le village" }).click();
  await f.page.locator(".vi-cadre").waitFor({ state: "attached" });
  assert.equal(await f.page.getByRole("button", { name: "Rouvrir le village" }).count(), 0);
});

test("la liste au clavier : choisir, bâtir, puis annuler rend les pièces", async (t) => {
  const f = await village(t, { liste: true, reglesDuSite: false, depart: await partie({ actifs: [0], pieces: 500 }) }), { page } = f;
  await liste(page).waitFor();
  assert.equal(await page.locator("iframe").count(), 0);
  await liste(page).getByRole("button").focus();
  await page.keyboard.press("Enter");
  await feuille(page).locator('[data-vi="fiche"][data-id="tour"]').focus();
  await page.keyboard.press("Enter");
  await feuille(page).getByText("Sa lumière arrête 4 monstres.").waitFor();
  assert.equal(await compte(page), "500 pièces");
  await feuille(page).locator('[data-vi="batir"]').focus();
  await page.keyboard.press("Enter");
  await refermee(page);
  await page.getByText("Tour de guet : niveau 1 terminé.").waitFor();
  assert.equal(await compte(page), "430 pièces");
  await page.getByRole("button", { name: "Annuler" }).click();
  await page.getByText("C’est annulé. Tes pièces sont rendues.").waitFor();
  assert.equal(await compte(page), "500 pièces");
  assert.deepEqual(await gestes(f, 2), [{ v: "batir", id: "tour" }, { v: "annuler" }]);
  await axe(page, "village, en liste");
});

test("réparer : la ligne montre ce qu'il restera, seul le bouton paie", async (t) => {
  const depart = await partie({ il_y_a: 20, actifs: [0, 2, 4, 7, 9, 11, 18], pieces: 300, gestes: [[0, { v: "batir", id: "tour" }]], fin: (s, { jour, V }) => ({ ...s, pieces: 300, attaque: { ...s.attaque, faites: 1, arrive: null }, degats: { choses: ["tour"], semaine: V.lundi(jour), reste: 1, ferme: false } }) });
  const f = await village(t, { liste: true, depart }), { page } = f, prix = depart.V.note(depart.etat);
  await page.locator('[data-rang="reparer"]').click();
  await feuille(page).getByText("C’est gratuit. Une réparation par semaine où tu bouges.").waitFor();
  await feuille(page).locator('[data-vi="payer"][data-id="reparer.tour"]').click();
  await feuille(page).getByText(`Il te restera ${300 - prix} pièces.`).waitFor();
  assert.deepEqual(await gestes(f, 0), []);
  await feuille(page).getByRole("button", { name: `Payer ${prix} pièces` }).click();
  await refermee(page);
  assert.deepEqual(await gestes(f, 1), [{ v: "reparer", id: "tour" }]);
  assert.equal(await compte(page), `${300 - prix} pièces`);
});

test("tout le village est abîmé et les pièces manquent : on paie la tour et le rempart d'abord, les habitants font le reste", async (t) => {
  const choses = ["auberge", "forge", "remparts", "tour"];
  const depart = await partie({ il_y_a: 20, actifs: [0, 2, 4, 7, 9, 11, 18], pieces: 200, fin: (s, { jour, V }) => ({ ...s, pieces: 200, batiments: { tour: 1, remparts: 1, auberge: 1, forge: 1 }, progres: { ...s.progres, pose: jour }, attaque: { ...s.attaque, faites: 5, arrive: null }, degats: { choses, semaine: V.lundi(jour), reste: 1, ferme: false } }) });
  const f = await village(t, { liste: true, depart }), { page } = f, prix = 2 * depart.V.prixReparation("tour", depart.etat.batiments, depart.etat.tarif);
  // Au-delà de trois choses, un nombre dit mieux qu'une liste.
  assert.match(await page.locator('[data-rang="reparer"]').innerText(), /4 choses à réparer/);
  await page.locator('[data-rang="reparer"]').click();
  await feuille(page).getByText("C’est gratuit. 2 réparations la prochaine semaine où tu bouges.").waitFor();
  await feuille(page).getByText("2 sur 4, le plus utile d’abord").waitFor();
  assert.deepEqual(await feuille(page).locator('[data-id^="reparer."]').evaluateAll((r) => r.map((x) => x.dataset.id)), ["reparer.", "reparer.tour", "reparer.remparts", "reparer.auberge", "reparer.forge"]);
  await feuille(page).getByRole("button", { name: /Réparer ce que je peux/ }).click();
  await feuille(page).getByRole("button", { name: `Payer ${prix} pièces` }).click();
  await refermee(page);
  assert.deepEqual(await gestes(f, 1), [{ v: "reparer" }]);
  assert.equal(await compte(page), `${200 - prix} pièces`);
  assert.deepEqual((await f.serveur()).etat.degats.choses, ["auberge", "forge"]);
});

test("huit jours sans une étape : réparer garde le prix de la prochaine, et le dit", async (t) => {
  const depart = await partie({ il_y_a: 20, actifs: [0, 2, 4, 7, 9, 11, 18], pieces: 400, fin: (s, { jour, V }) => ({ ...s, pieces: 400, batiments: { tour: 1, remparts: 1, auberge: 1, forge: 1 }, progres: { ...s.progres, pose: V.plus(jour, -8) }, attaque: { ...s.attaque, faites: 5, arrive: null }, degats: { choses: ["auberge", "forge", "remparts", "tour"], semaine: V.lundi(jour), reste: 1, ferme: false } }) });
  const { page } = await village(t, { liste: true, reglesDuSite: false, depart }), garde = depart.V.aGarder(depart.etat, depart.etat.jour);
  assert.ok(garde > 0);
  await page.locator('[data-rang="reparer"]').click();
  await feuille(page).getByText(`On garde ${garde} pièces pour ton prochain chantier.`).waitFor();
  await axe(page, "village, des pièces gardées pour le chantier");
});

test("hors ligne dès l'arrivée : la liste tout de suite, le jeu au retour du réseau", async (t) => {
  const f = await village(t, { chemin: "/training" }), { page, context } = f;
  await f.aller("/adventure");
  await debout(f.page);
  await page.locator('[data-vers="carnet"]').click();
  await page.waitForFunction(() => document.querySelector(".cr-main").dataset.vue === "carnet");
  await context.setOffline(true);
  await page.goBack();
  await liste(page).waitFor();
  assert.equal(await page.locator("iframe").count(), 0);
  await context.setOffline(false);
  await debout(f.page);
});

/** Une vague trop forte pour ce village, dans tant de jours. */
const vagueDans = (n) => partie({ il_y_a: 20, actifs: [0, 2, 4, 7, 9, 11, 18], fin: (s, { jour, V }) => ({ ...s, pieces: 300, degats: null, malus: null, batiments: { auberge: 2, forge: 1, marche: 1 }, attaque: { ...s.attaque, faites: 5, finie: V.plus(jour, -6), arrive: V.plus(jour, n) }, progres: { ...s.progres, dit: jour, pieges: [], poses: {} } }) });

test("dès l'annonce, avant le jour de la vague : son nombre, un conseil, et les pièges à poser", async (t) => {
  const depart = await vagueDans(2), f = await village(t, { liste: true, reglesDuSite: false, depart }), { page } = f;
  await page.locator('[data-rang="vague"]').click();
  await feuille(page).getByText(/^Trop forte\s: /).waitFor();
  await axe(page, "village, la vague annoncée");
  await feuille(page).locator('[data-id="poser.lanternes"]').click();
  await feuille(page).getByRole("button", { name: "Payer 50 pièces" }).click();
  await refermee(page);
  assert.equal(await compte(page), "250 pièces");
  assert.deepEqual(await gestes(f, 1), [{ v: "poser", piege: "lanternes" }]);
});

test("le jour de la vague : un piège se paie en deux touches, et se rend à son prix", async (t) => {
  const depart = await vagueDans(0), f = await village(t, { liste: true, reglesDuSite: false, depart }), { page } = f, a = depart.V.prevision(depart.etat);
  assert.ok(a.passent > 0 && a.choses.length > 0);
  await page.locator('[data-rang="vague"]').click();
  await feuille(page).getByText(`Trop forte : ${a.choses.length} chose`).waitFor();
  assert.ok(plat(await feuille(page).innerText()).includes(`Réparer coûtera ${a.cout} pièces.`));
  await axe(page, "village, la vague est là");
  await feuille(page).locator('[data-id="poser.lanternes"]').click();
  await feuille(page).getByText("Il te restera 250 pièces.").waitFor();
  assert.deepEqual(await gestes(f, 0), []);
  await feuille(page).getByRole("button", { name: "Payer 50 pièces" }).click();
  await refermee(page);
  await page.locator(".toast").getByText("Des lanternes, c’est posé.").waitFor();
  assert.equal(await compte(page), "250 pièces");
  await page.locator('[data-rang="vague"]').click();
  await feuille(page).getByRole("button", { name: /^Reprendre : des lanternes/ }).click();
  await refermee(page);
  assert.equal(await compte(page), "300 pièces");
  assert.deepEqual(await gestes(f, 2), [{ v: "poser", piege: "lanternes" }, { v: "retirer", piege: "lanternes" }]);
});

test("les monstres sont là : un seul bouton, et ce qu'ils font est ce qui était prévu", async (t) => {
  const depart = await vagueDans(0), f = await village(t, { liste: true, depart }), { page } = f, a = depart.V.prevision(depart.etat);
  await page.locator('.vi-geste[data-geste="defendre"]').getByRole("button").click();
  await page.locator(".toast").getByText(/^Les monstres sont repartis\.\sÀ réparer\s: /).waitFor();
  assert.deepEqual(await gestes(f, 1), [{ v: "regarder" }]);
  assert.deepEqual((await f.serveur()).etat.degats.choses, a.choses);
});

test("le village se repose : aucune vague montrée, on bâtit quand même, et revenir le jour même ne change rien", async (t) => {
  const f = await village(t, { liste: true, depart: await vagueDans(2) }), { page } = f;
  await page.locator('[data-rang="autres"]').click();
  await feuille(page).getByText("Ni monstre ni pièce, pendant cinq jours au moins.").waitFor();
  await feuille(page).locator('[data-vi="pause"]').click();
  await refermee(page);
  await page.locator('.vi-geste[data-geste="reprendre"]').waitFor();
  assert.equal(await page.locator('[data-rang="vague"]').count(), 0);
  await page.locator('[data-rang="batir"]').click();
  await feuille(page).locator('[data-id="tour"]').click();
  await feuille(page).getByRole("button", { name: "Construire la tour : 70 pièces" }).click();
  await refermee(page);
  assert.equal(await compte(page), "230 pièces");
  await page.locator('.vi-geste[data-geste="reprendre"]').getByRole("button").click();
  await page.locator(".toast").getByText("Le village reprend. Rien n’a changé.").waitFor();
  await page.locator('[data-rang="vague"]').waitFor();
  assert.deepEqual((await gestes(f, 3)).map((g) => g.v), ["pause", "batir", "reprendre"]);
});

test("hors ligne : le geste s'affiche et attend ; refusé plus tard, une phrase le dit et les pièces reviennent", async (t) => {
  const f = await village(t, { liste: true, depart: await partie({ actifs: [0], pieces: 500 }) }), { page } = f;
  await liste(page).waitFor();
  await page.waitForFunction(() => window.TitanVillageEtat.statut() === "pret");
  await page.evaluate(() => { villageSrv.mode = "echec"; });
  await liste(page).getByRole("button").click();
  await feuille(page).locator('[data-vi="fiche"][data-id="tour"]').click();
  await feuille(page).locator('[data-vi="batir"][data-id="tour"]').click();
  await page.locator('[data-attend="1"]').waitFor();
  assert.equal(await compte(page), "430 pièces");
  await page.evaluate(() => { villageSrv.mode = "VILLAGE_ABIME"; dispatchEvent(new Event("online")); });
  await page.locator(".toast").getByText("Le village a changé ailleurs. Ton dernier geste est annulé. Tes pièces sont intactes.").waitFor();
  assert.equal(await compte(page), "500 pièces");
  assert.equal(await page.locator("[data-attend]").count(), 0);
});

test("les habitants : un moment se vit une fois, puis la personne parle de la dernière séance", async (t) => {
  const f = await village(t, { liste: true, depart: await partie({ il_y_a: 12, actifs: [0, 2, 9, 12] }) }), { page } = f;
  await page.locator('[data-rang="gens"]').click();
  await feuille(page).locator('[data-id="isaure"]').click();
  assert.match(plat(await feuille(page).locator(".t-titre").innerText()), /^Isaure pose deux bols/);
  assert.deepEqual(await gestes(f, 1), [{ v: "vivre", id: "isaure-1" }]);
  await feuille(page).locator("[data-fermer]").first().click();
  await refermee(page);
  await page.locator('[data-rang="gens"]').click();
  await feuille(page).locator('[data-id="isaure"]').click();
  const dit = plat(await feuille(page).locator(".t-titre").innerText());
  assert.ok(dit.length > 5 && !/deux bols/.test(dit), dit);
});

test("quitter l'onglet enlève le jeu, revenir le repose ; la liste se choisit et se garde", async (t) => {
  const { page } = await village(t);
  await debout(page);
  await page.locator('[data-vers="carnet"]').click();
  await page.waitForFunction(() => document.querySelector(".cr-main").dataset.vue === "carnet");
  assert.equal(await page.locator("iframe").count(), 0);
  await page.goBack();
  await debout(page);
  await page.getByRole("button", { name: "Voir en liste" }).click();
  await liste(page).waitFor();
  assert.equal(await page.locator("iframe").count(), 0);
  await page.reload();
  await liste(page).waitFor();
  await page.getByRole("button", { name: "Voir le village" }).click();
  await debout(page);
});

test("village ouvert : l'Accueil y mène, sans l'ancienne mission ni le personnage ; l'Atlas, le hameau et les trouvailles restent fermés, même drapeaux ouverts", async (t) => {
  const { page } = await village(t, { chemin: "/aujourdhui", changerAussi: (data) => {
    for (const nom of ["screens.atlas", "screens.hameau", "screens.trouvailles", "screens.personnage"]) data.flags[nom] = data.rpc.titan_feature_flags_v1.flags[nom] = true;
  } });
  const rangee = page.locator('#qg [data-aventure="village"]');
  await rangee.waitFor();
  assert.equal(plat(await rangee.innerText()), "Ton village Chaque séance rapporte des pièces pour construire");
  assert.equal(await page.locator("[data-aventure]").count(), 1);
  assert.deepEqual(await page.evaluate(() => ["screens.atlas", "screens.hameau", "screens.trouvailles", "screens.personnage", "screens.village"].map((nom) => window.titanFlags.enabled(nom))), [false, false, false, true, true]);
  // Le personnage garde sa place dans le Profil : l'Accueil ne lui demande rien.
  assert.equal(await page.locator('#qg [data-partie="jeu"]').innerText(), "");
  assert.equal(await page.evaluate(() => performance.getEntriesByType("resource").filter((r) => /hameau|atlas|trouvailles|personnage/.test(r.name)).length), 0);
  await rangee.click();
  await page.locator(".vi-cadre").waitFor();
});
