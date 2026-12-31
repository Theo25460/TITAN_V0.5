// Le village dans l'onglet Aventure : drapeau fermé, cadre isolé, messages hostiles, liste, clavier, refus, hors ligne. Serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { axe, demarrer, feuille, ouvrir, partie, plat, refermee } from "./_village.mjs";
import { NOMS } from "../../tools/grand-jeu/village/jeu/textes.mjs";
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
/** Sans carte graphique, le jeu dessine quelques images par seconde et son temps ralentit : on avance le sien jusqu'au bout de ce qu'il montre. Les ombres,
    elles, ne se refont qu'en dessinant. */
const finirChantier = (cadre) => cadre.waitForFunction(() => { const { m, p } = window.J; for (let i = 0; i < 40 && p.occupe; i++) if (m.travail) m.image(0.05); else m.avance(0.05); return !p.occupe; }, null, { timeout: 180000 });
/** Ce que le jeu annonce ne reste que quelques secondes : on note chaque phrase au moment où elle est vraiment à l'écran, au lieu d'arriver peut-être après. */
const noterAnnonces = (cadre) => cadre.evaluate(() => {
  const a = document.querySelector(".annonce"), vues = window.annoncesVues = [], noter = () => { const t = a.querySelector("b")?.textContent; if (t && a.checkVisibility() && vues.at(-1) !== t) vues.push(t); };
  new MutationObserver(noter).observe(a, { attributes: true, childList: true, subtree: true });
});
const annonceVue = (cadre, phrase) => cadre.waitForFunction((p) => window.annoncesVues.includes(p), phrase);
const lieux = (cadre) => cadre.evaluate(() => Object.fromEntries(Object.entries(window.J.l.sites).map(([n, s]) => [n, `${s.niveau}${s.etape ? `+${s.etape}` : ""}${s.abime ? " abîmé" : ""}${s.bord ? " rafistolé" : ""}`])));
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
  await f.jeu().getByRole("button", { name: /^Construire\sTon sport te donne \d étapes? à construire/ }).click();
  await feuille(page).locator('[data-vi="fiche"][data-id="auberge"]').waitFor();
  await page.keyboard.press("Escape");
  await refermee(page);
  // Toucher le nom du bâtiment ouvre sa fiche ; seul le bouton dépense.
  const nom = f.jeu().locator(".etiquette", { hasText: "L’auberge" });
  await nom.dispatchEvent("click");
  await f.jeu().getByText("Il t’en restera 370.").waitFor();
  assert.deepEqual(await gestes(f, 0), []);
  await noterAnnonces(cadre);
  await f.jeu().getByRole("button", { name: "Construire" }).click();
  await page.getByText("Les habitants construisent l’auberge.").waitFor();
  assert.deepEqual(await gestes(f, 1), [{ v: "batir", id: "auberge" }]);
  assert.equal(await bourse(f), "370");
  await finirChantier(cadre);
  await annonceVue(cadre, "L’auberge est ouverte. Un voyageur viendra bientôt.");
  assert.equal((await lieux(cadre)).auberge, "1");
  await f.jeu().getByRole("button", { name: "Faire une séance" }).waitFor();
});

test("annuler pendant le chantier : les pièces reviennent, et la ruine aussi", async (t) => {
  const f = await village(t, { depart: await partie({ actifs: [0], pieces: 500 }) }), { page } = f, cadre = await debout(page);
  await f.jeu().getByRole("button", { name: /^Construire\sTon sport te donne \d étapes? à construire/ }).click();
  await feuille(page).locator('[data-vi="fiche"][data-id="tour"]').click();
  await feuille(page).getByRole("button", { name: "Construire la tour : 70 pièces" }).click();
  await refermee(page);
  await page.locator(".toast").getByRole("button", { name: "Annuler" }).click();
  await cadre.waitForFunction(() => document.querySelector(".bourse b").textContent === "500");
  assert.deepEqual((await gestes(f, 2)).map((g) => g.v), ["batir", "annuler"]);
  // Le chantier commencé finit son mouvement, puis le jeu montre ce que dit TITAN.
  await finirChantier(cadre);
  await cadre.waitForFunction(() => window.J.l.sites.tour.bati === false && window.J.l.sites.tour.niveau === 0 && !window.J.p.occupe);
  await f.jeu().getByRole("button", { name: /^Construire\sTon sport te donne \d étapes? à construire/ }).waitFor();
});

test("une seule monnaie : le Profil et Personnaliser montrent le solde du village, même quand la relecture échoue", async (t) => {
  const f = await village(t, { liste: true, depart: await partie({ actifs: [0], pieces: 500 }) }), { page } = f;
  await page.locator('[data-vi="ouvrir"][data-id="batir"]').first().click();
  // Ceux qui attendent un habitant tiennent en une ligne, qui s'ouvre : aucun bâtiment ne disparaît.
  assert.equal(await feuille(page).getByText("Possible quand un nouvel habitant arrivera").count(), 0);
  const visibles = await feuille(page).locator("[data-batiment]").count(), reste = feuille(page).locator('[data-id="autresBatiments"]'), n = Number(plat(await reste.innerText()).match(/^(\d+) autres bâtiments/)[1]);
  await reste.click();
  await feuille(page).getByRole("heading", { name: "Avec les prochains habitants" }).waitFor();
  assert.equal(await feuille(page).locator("[data-batiment]").count(), n);
  assert.equal(visibles + n, Object.keys((await partie()).V.BATIMENTS).length);
  await feuille(page).getByRole("button", { name: "Fermer" }).click();
  await refermee(page);
  await page.locator('[data-vi="ouvrir"][data-id="batir"]').first().click();
  await feuille(page).locator('[data-vi="fiche"][data-id="tour"]').click();
  await feuille(page).locator('[data-vi="batir"][data-id="tour"]').click();
  await gestes(f, 1);
  const { etat } = await f.serveur(), solde = `${etat.pieces} pièces`;
  assert.ok(etat.pieces < 500);
  await page.waitForFunction((n) => window.TitanAdventure.snapshot?.credits === n, etat.pieces);
  assert.equal(await compte(page), solde);
  await page.evaluate(() => window.srv.mode("snapshot", "echec"));
  await f.aller("/profile");
  await page.locator('[data-rangee="personnaliser"]').getByText(solde).waitFor();
  await page.evaluate(() => window.srv.mode("snapshot", ""));
  await f.aller("/boutique");
  await page.getByRole("button", { name: new RegExp(`^${solde}`) }).waitFor();
});

/** Un village avancé : ses seize habitants, un chantier entamé, 465 pièces. */
const avance = (plus) => partie({ il_y_a: 20, actifs: [0, 2, 4, 7, 9, 11, 18], fin: (s, { jour }) => ({ ...s, pieces: 465, malus: null, degats: null, rafistoles: {}, batiments: { tour: 2, remparts: 1, auberge: 3, forge: 1, marche: 1, ecurie: 1, renard: 1, infirmerie: 1 },
  progres: { ...s.progres, poses: { forge: 1 }, habitants: Object.fromEntries(Object.keys(NOMS).map((h) => [h, jour])) }, ...plus(s, jour) }) });

test("à l'ouverture, le village est déjà comme TITAN le dit : dégâts, planches, chantier entamé, tous les habitants ; puis on répare", async (t) => {
  const f = await village(t, { depart: await avance((s, jour) => ({ rafistoles: { ecurie: 1 }, degats: { choses: ["auberge", "marche", "tour", "forge", "cloture"], semaine: jour, reste: 1, ferme: false } })) }), cadre = await debout(f.page), jeu = f.jeu();
  assert.deepEqual(await lieux(cadre), { puits: "1", auberge: "3 abîmé", tour: "2 abîmé", remparts: "1", forge: "1+1 abîmé", ecurie: "1 rafistolé", renard: "1", infirmerie: "1", marche: "1 abîmé", four: "0", moulin: "0", scene: "0" });
  assert.equal(await cadre.evaluate(() => window.J.h.tous.length), 16);
  await jeu.locator(".etiquette", { hasText: "Le marché" }).dispatchEvent("click");
  await jeu.getByRole("button", { name: "Laisser faire les habitants" }).waitFor();
  await jeu.locator(".payer").click();
  assert.deepEqual(await gestes(f, 1), [{ v: "reparer", id: "marche" }]);
  await finirChantier(cadre);
  // Une réparation finie propose la suite, en un seul appui : autant que les pièces le permettent.
  const reste = await jeu.locator(".payer").innerText().then(plat), prix = Number(reste.match(/\d+$/)[0]), avant = Number(await bourse(f));
  await jeu.locator(".payer").click();
  assert.deepEqual((await gestes(f, 2)).at(-1), { v: "reparer" });
  assert.equal(Number(await bourse(f)), avant - prix, reste);
  await finirChantier(cadre);
  const apres = await lieux(cadre), { etat } = await f.serveur();
  assert.deepEqual(Object.keys(apres).filter((n) => apres[n].includes("abîmé")).sort(), (etat.degats?.choses || []).filter((n) => n !== "cloture").sort());
});

test("chaque chose arrive quand elle sert : un village neuf ne demande que la base, et qui n'ouvre pas l'Aventure ne demande rien", async (t) => {
  const f = await village(t, { chemin: "/aujourdhui", depart: await partie({ actifs: [0], pieces: 500 }) }), { page } = f, lus = [];
  page.on("request", (r) => { const { pathname } = new URL(r.url()); if (pathname.startsWith("/village/")) lus.push(pathname.slice(9)); });
  await page.locator('#qg [data-aventure="village"]').waitFor();
  await page.waitForLoadState("networkidle");
  assert.deepEqual(lus, []);
  assert.doesNotMatch(await page.evaluate(() => fetch("/sw.js").then((r) => r.text())), /["']\/village\//, "rien du village n'est mis en réserve d'avance");
  await f.aller("/adventure");
  const cadre = await debout(page);
  // Rien d'autre avant que le village soit debout ; ensuite les images des fiches. Un habitant de plus, un bâtiment dont la fiche s'ouvre : leur lot, et lui seul.
  // Les sons attendent un premier appui.
  const paquets = () => lus.filter((x) => x.endsWith(".bin")), ouverture = ["donnees.bin", "lots/fiches-1.bin"];
  const jusqua = async (nom) => { if (!paquets().includes(nom)) await page.waitForRequest((r) => r.url().endsWith(`/village/${nom}`)); };
  await jusqua(ouverture[1]);
  assert.deepEqual(paquets(), ouverture);
  assert.equal(await cadre.evaluate(() => window.J.h.lire("lison").then(() => "là")), "là");
  assert.deepEqual(paquets(), [...ouverture, "lots/gens-lison.bin"]);
  await cadre.evaluate(() => window.J.p.montrer("tour"));
  await jusqua("lots/sons-1.bin");
  await jusqua("lots/tour-1.bin");
  assert.equal(paquets().length, 5);
});

/** Un village à la forge debout, une attaque ce jour-là, et de quoi acheter. */
const assiege = (pieces, forge = 1) => partie({ il_y_a: 60, actifs: [0, 2, 4, 58], fin: (s, { jour, V }) => ({ ...s, graine: 1, pieces, degats: null, malus: null, batiments: { tour: 1, auberge: 3, forge, ecurie: 3, renard: 3, infirmerie: 2, marche: 2 }, attaque: { ...s.attaque, faites: 10, finie: V.plus(jour, -6), arrive: jour }, progres: { ...s.progres, dit: jour, pieges: [], poses: {}, abime: true } }) });
test("une attaque dans le jeu : la même phrase et le même bouton que la liste, un piège choisi chez Thaïs, puis le combat du serveur", async (t) => {
  const depart = await assiege(600), { V } = depart, f = await village(t, { depart }), cadre = await debout(f.page), jeu = f.jeu(), x = V.secours(depart.etat);
  assert.ok(x.casses > 0 && x.pieges.length > 1, "rien n'y suffit : la fiche dit ce qui restera abîmé");
  await jeu.locator(".seance").click();
  await jeu.locator(".conseil").waitFor({ timeout: 60000 });
  const dit = plat(await jeu.locator(".conseil p").innerText());
  assert.match(dit, /^Avec .+, (?:un seul bâtiment sera abîmé|seulement [a-z]+ bâtiments seront abîmés) : \d+ pièces\.$/);
  assert.ok(dit.includes(`: ${x.prix} pièces`));
  // Chez Thaïs : un par un. Chacun dit ce qu'il change, comme la liste.
  await jeu.getByRole("button", { name: "Choisir chez Thaïs" }).click();
  const pieges = jeu.locator(".piege");
  await pieges.first().waitFor();
  const { offres } = await cadre.evaluate(() => ({ offres: Object.fromEntries([...document.querySelectorAll(".piege")].map((b) => [b.dataset.n, window.J.p.vague.sert(b.dataset.n).effet])) }));
  for (const n of ["lanternes", "clochettes", "braises"]) {
    const { cle, n: k } = offres[n], vu = plat(await jeu.locator(`.piege[data-n="${n}"]`).innerText());
    assert.ok(vu.includes({ sauve: k > 1 ? `${k} réparations de moins` : "1 réparation de moins", plus: k > 1 ? `Arrête ${k} monstres` : "Arrête 1 monstre", avec: "Utile avec un autre piège", plusieurs: "Un seul ne suffit pas", peu: "Ne suffit pas", forge: `Forge, niveau ${k}` }[cle]), `${n} : ${vu}`);
  }
  const seul = x.pieges[0];
  await jeu.locator(`.piege[data-n="${seul}"]`).click();
  await jeu.locator(`.piege[data-n="${seul}"] .deja`).waitFor();
  assert.equal(await bourse(f), String(600 - V.PIEGES[seul].prix));
  // De retour à la fiche : ce qui manque encore, et tout d'un coup.
  await jeu.getByRole("button", { name: "Retour" }).click();
  await jeu.locator(".conseil").waitFor();
  assert.match(plat(await jeu.locator(".conseil p").innerText()), /^Avec encore /);
  await jeu.locator(".acheter").click();
  await jeu.locator(".conseil").waitFor({ state: "detached" });
  const [un, tous] = await gestes(f, 2), apres = await f.serveur();
  assert.deepEqual([un, tous.v], [{ v: "poser", piege: seul }, "parer"]);
  assert.deepEqual(await cadre.evaluate(() => window.J.p.vague.achats), apres.etat.progres.pieges);
  await cadre.waitForFunction(() => !window.J.p.vague.aPoser);
  assert.equal(await cadre.evaluate(() => window.J.p.vague.pieges.places.length), apres.etat.progres.pieges.length, "chaque piège acheté est sur le chemin, même deux fois le même");
  const prevu = V.prevision(apres.etat).choses, reste = String(apres.etat.pieces);
  assert.equal(await bourse(f), reste);
  await jeu.getByRole("button", { name: "Défendre le village" }).click();
  assert.deepEqual((await gestes(f, 3)).at(-1), { v: "regarder" });
  await cadre.waitForFunction(() => window.J.p.occupe);
  await finirChantier(cadre);
  const { etat } = await f.serveur(), casse = (etat.degats?.choses || []).filter((n) => n !== "cloture").sort();
  assert.deepEqual(casse, prevu.filter((n) => n !== "cloture").sort()); assert.equal(casse.length, x.casses, "ce qui était annoncé");
  await jeu.locator(".payer").waitFor();
  const la = await lieux(cadre);
  assert.deepEqual(Object.keys(la).filter((n) => la[n].includes("abîmé")).sort(), casse);
  // Laisser faire les habitants : gratuit, et le jeu le dit une fois.
  await jeu.getByRole("button", { name: "Laisser faire les habitants" }).click();
  assert.deepEqual((await gestes(f, 4)).at(-1), { v: "laisser" });
  assert.equal(await bourse(f), reste);
});

test("la fin de l'attaque : un appui qui visait « Passer » ne ferme pas le bilan ; la croix, elle, le ferme", async (t) => {
  const f = await village(t, { depart: await assiege(900), viewport: { width: 390, height: 844 } }), cadre = await debout(f.page), jeu = f.jeu();
  await jeu.locator(".seance").click();
  await jeu.getByRole("button", { name: "Défendre le village" }).click({ timeout: 60000 });
  const passer = await jeu.getByRole("button", { name: "Passer" }).boundingBox({ timeout: 60000 });
  await finirChantier(cadre);
  const bilan = jeu.locator(".fiche.bilan");
  await bilan.waitFor();
  const dit = await bilan.innerText(), toucher = async (x, y) => { await f.page.mouse.click(x, y); assert.equal(await bilan.isVisible(), true, `un appui en ${Math.round(x)}, ${Math.round(y)} a fermé le bilan`); assert.equal(await bilan.innerText(), dit); };
  await toucher(passer.x + passer.width / 2, passer.y + passer.height / 2);
  // Partout ailleurs dans le décor aussi : quelqu'un, un bâtiment ou rien du tout, selon l'endroit.
  const haut = (await bilan.boundingBox()).y;
  for (const y of [0.25, 0.5, 0.75]) for (const x of [0.2, 0.5, 0.8]) await toucher(390 * x, haut * y);
  await jeu.getByRole("button", { name: "Fermer" }).click();
  await bilan.waitFor({ state: "hidden" });
});

test("la boîte aux lettres et la tanière se touchent dans le jeu ; ce qu'elles ouvrent est à TITAN", async (t) => {
  const f = await village(t, { depart: await avance((s) => ({ batiments: { tour: 1, remparts: 1, renard: 3 }, progres: { ...s.progres, poses: {} } })) }), { page } = f, cadre = await debout(page);
  await cadre.evaluate(() => window.J.p.courrier());
  await feuille(page).getByRole("heading", { name: "Boîte aux lettres" }).waitFor();
  await page.keyboard.press("Escape");
  await refermee(page);
  // Finie, la tanière s'ouvre d'un seul toucher.
  await f.jeu().locator(".etiquette", { hasText: "La tanière" }).dispatchEvent("click");
  await page.locator(".tr-compagnon").waitFor();
  assert.equal(await page.locator(".cr-nom h1").innerText().then(plat), "Tanière du renard");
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

/** L'attaque est là, mais le fichier des monstres ne vient pas. fermer() le coupe, ouvrir() le rend. */
async function sansMonstres(t, options = {}) {
  let coupe = true;
  const f = await village(t, { chemin: null, depart: await assiege(600), ...options }), demandes = [];
  await f.context.route(/\/village\/lots\/attaque\.bin$/, (r) => { demandes.push(coupe); return coupe ? r.abort() : r.fallback(); });
  await f.aller("/adventure");
  return { ...f, cadre: await debout(f.page), demandes, rendre: () => { coupe = false; } };
}
test("les monstres ne se chargent pas : rien n'est joué ni enregistré, le bouton propose de réessayer, puis la fiche s'ouvre avec ses pièges", async (t) => {
  const f = await sansMonstres(t), jeu = f.jeu(), bouton = jeu.locator(".seance"), avant = await f.serveur();
  await jeu.getByRole("button", { name: "Défendre le village" }).click();
  for (let i = 0; i < 2; i++) {
    await jeu.getByRole("button", { name: "Réessayer" }).waitFor();
    assert.equal(plat(await bouton.innerText()), "Réessayer Le chargement a échoué. La vague t’attend.");
    assert.deepEqual((await f.serveur()).gestes, [], "aucun geste : la vague n'est pas jouée");
    assert.deepEqual((await f.serveur()).etat, avant.etat);
    if (!i) await bouton.click();
  }
  f.rendre();
  await bouton.click();
  await jeu.locator(".conseil").waitFor({ timeout: 60000 });
  await jeu.getByRole("button", { name: "Choisir chez Thaïs" }).waitFor();
  assert.deepEqual((await f.serveur()).gestes, []);
  assert.deepEqual([await jeu.locator(".conseil .lot img").count(), plat(await jeu.locator(".conseil .fois").innerText())], [1, "× 3"], "un même piège se montre une fois, avec son nombre");
});
test("une vague annoncée charge ses monstres d'avance ; un appui pendant l'attente se voit et n'en compte qu'un", async (t) => {
  const f = await village(t, { chemin: null, depart: await assiege(600) });
  let laisser; const attente = new Promise((r) => { laisser = r; }), demandes = [];
  await f.context.route(/\/village\/lots\/attaque\.bin$/, async (r) => { demandes.push(1); await attente; return r.fallback(); });
  await f.aller("/adventure");
  await debout(f.page);
  const jeu = f.jeu(), bouton = jeu.locator(".seance");
  for (let i = 0; i < 50 && !demandes.length; i++) await new Promise((r) => setTimeout(r, 100));
  assert.equal(demandes.length, 1, "demandé avant tout appui");
  await bouton.click();
  await jeu.locator(".seance:disabled").waitFor();
  assert.equal(plat(await bouton.innerText()), "Chargement");
  laisser();
  await jeu.locator(".conseil").waitFor({ timeout: 60000 });
  assert.equal(demandes.length, 1);
  assert.deepEqual((await f.serveur()).gestes, []);
});
/** L'attaque jouée jusqu'au bilan, avec ces pièces. */
async function bilanAvec(t, pieces, options = {}) {
  const f = await village(t, { depart: await assiege(pieces), ...options }), cadre = await debout(f.page), jeu = f.jeu();
  await jeu.locator(".seance").click();
  await jeu.locator(".conseil").waitFor({ timeout: 60000 });
  await jeu.locator(".lancer").click();
  await cadre.waitForFunction(() => window.J.p.occupe);
  await finirChantier(cadre);
  await jeu.locator(".payer").waitFor();
  return { ...f, cadre, jeu, titre: await jeu.locator(".fiche h2").innerText(), dit: plat(await jeu.locator(".fiche .dit p").innerText()), bouton: plat(await jeu.locator(".payer").innerText()) };
}
test("après l'attaque, 600 pièces sur 756 : le titre et le bouton comptent les mêmes bâtiments, et la phrase dit ce qui manque, sur une ligne à 360 px", async (t) => {
  const { cadre, jeu, titre, dit, bouton } = await bilanAvec(t, 600, { width: 360, height: 740 });
  assert.deepEqual([titre, dit, bouton], ["Sept bâtiments abîmés", "Clôture comprise. Il manque 156 pièces pour tout réparer.", "En réparer 5 sur 7 470"]);
  const lignes = await jeu.locator(".payer").evaluate((b) => { const r = document.createRange(); r.selectNodeContents(b.firstChild); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size; });
  assert.equal(lignes, 1);
  await jeu.locator(".payer").click();
  await jeu.getByText("Les habitants réparent cinq bâtiments et la clôture.").waitFor();
  await finirChantier(cadre);
  await jeu.getByText("Encore deux bâtiments abîmés").waitFor();
});
test("après l'attaque, assez de pièces pour tout : le bouton répare tout, et rien ne manque", async (t) => {
  const { titre, dit, bouton } = await bilanAvec(t, 2000);
  assert.deepEqual([titre, dit, bouton], ["Tout le village est abîmé", "Personne n’est blessé.", "Tout réparer 756"]);
});
test("à 360 px : le nom du village est au milieu de sa ligne, et un message ne couvre ni la phrase du jeu ni son bouton", async (t) => {
  const f = await village(t, { depart: await partie({ actifs: [0], pieces: 500 }), width: 360, height: 740 }), { page } = f;
  await debout(page);
  await page.evaluate(() => { window.TitanUI.message({ texte: "Quête gagnée : Varier les sports", duree: 60000 }); });
  await page.locator(".messages > .toast").getByText("Varier les sports").waitFor();
  const m = await page.evaluate(() => { const c = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { haut: r.top, bas: r.bottom, milieu: (r.top + r.bottom) / 2 }; }, h = document.querySelector(".cr-nom h1"), l = document.createRange(); l.selectNodeContents(h); const r = l.getBoundingClientRect(); return { nom: (r.top + r.bottom) / 2, portrait: c(".coq-portrait"), message: c(".toast"), cadre: c(".vi-cadre") }; });
  assert.ok(Math.abs(m.nom - m.portrait.milieu) <= 2, JSON.stringify(m));
  const pieces = await f.jeu().locator(".bourse").boundingBox(), geste = await f.jeu().locator(".seance").boundingBox();
  assert.ok(m.message.haut >= pieces.y + pieces.height && m.message.bas < m.cadre.haut + (m.cadre.bas - m.cadre.haut) / 2, JSON.stringify([m, pieces, geste]));
});

test("un jeu qui s'emballe : trente messages passent, pas trois cents", async (t) => {
  const f = await village(t, { depart: await partie({ actifs: [0], pieces: 500 }) });
  await debout(f.page);
  const jeu = f.page.frames().find((x) => x.url().endsWith("/village/"));
  const refus = await jeu.evaluate(() => new Promise((ok) => {
    // Fini quand plus aucune réponse n'arrive depuis une seconde. Une machine lente répond tard : le compte ne part qu'à la première.
    let n = 0, calme = 0;
    addEventListener("message", (e) => { if (e.data.type !== "refus") return; n++; clearTimeout(calme); calme = setTimeout(() => ok(n), 1000); });
    for (let i = 0; i < 300; i++) parent.postMessage({ titan: "titan-village", version: 1, type: "geste", n: i, action: { v: "crediter" } }, "*");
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

test("un piège qui ne change rien se voit mais ne s'achète pas ; utile avec un autre, il le dit, et tout se recalcule", async (t) => {
  // Le géant casse une chose : les lanternes seules n'y changent rien, les clochettes non plus, les deux ensemble l'arrêtent.
  const depart = await partie({ il_y_a: 60, actifs: [0, 2, 4, 58], fin: (s, { jour, V }) => ({ ...s, graine: 4, pieces: 140, degats: null, malus: null, batiments: { tour: 3, remparts: 3, ecurie: 3, infirmerie: 3, renard: 3, marche: 2, forge: 2 }, attaque: { ...s.attaque, faites: 7, finie: V.plus(jour, -6), arrive: jour }, progres: { ...s.progres, dit: jour, pieges: [], poses: {}, abime: true } }) });
  const f = await village(t, { liste: true, reglesDuSite: false, depart }), { page } = f, offre = (nom) => feuille(page).locator(".lig", { hasText: nom }).first(), achat = (id) => feuille(page).locator(`[data-id="poser.${id}"]`);
  await page.locator('[data-rang="vague"]').click();
  assert.match(plat(await achat("lanternes").innerText()), /Utile avec un autre piège/);
  assert.match(plat(await achat("clochettes").innerText()), /Utile avec un autre piège/);
  assert.match(plat(await achat("braises").innerText()), /1 réparation de moins/);
  await achat("lanternes").click();
  await feuille(page).getByText("Utile avec un autre piège").waitFor();
  await feuille(page).getByRole("button", { name: "Payer 50 pièces" }).click();
  await refermee(page);
  await page.locator('[data-rang="vague"]').click();
  assert.match(plat(await achat("clochettes").innerText()), /1 réparation de moins/);
  assert.match(plat(await offre("Des lanternes").innerText()), /Ne suffit pas/);
  assert.equal(await achat("lanternes").count(), 0, "visible, mais rien à toucher");
  await axe(page, "village, un piège inutile");
  assert.deepEqual(await gestes(f, 1), [{ v: "poser", piege: "lanternes" }]);
});

test("pour que rien ne passe : une phrase, son prix, un seul bouton, et tout est posé d'un coup ; avant la forge, rien n'est en vente", async (t) => {
  const forge = (n, pieces) => partie({ il_y_a: 60, actifs: [0, 2, 4, 58], fin: (s, { jour, V }) => ({ ...s, graine: 4, pieces, degats: null, malus: null, batiments: { tour: 3, remparts: 3, ecurie: 3, infirmerie: 3, renard: 3, marche: 2, ...(n && { forge: n }) }, attaque: { ...s.attaque, faites: 7, finie: V.plus(jour, -6), arrive: V.plus(jour, 2) }, progres: { ...s.progres, dit: jour, pieges: [], poses: {}, abime: true } }) });
  const f = await village(t, { liste: true, reglesDuSite: false, depart: await forge(2, 140) }), { page } = f;
  await page.locator('[data-rang="vague"]').click();
  assert.equal(plat(await feuille(page).locator("[data-parade]").innerText()), "Pour que rien ne passe : un piège à lanternes et un piège à clochettes, 135 pièces.");
  await axe(page, "village, pour que rien ne passe");
  await feuille(page).getByRole("button", { name: "Acheter les deux pièges" }).click();
  await refermee(page);
  await page.locator(".toast").getByText("C’est posé. Rien ne passera.").waitFor();
  assert.equal(await compte(page), "5 pièces");
  assert.deepEqual(await gestes(f, 1), [{ v: "parer", pieges: ["lanternes", "clochettes"] }]);
  assert.deepEqual((await f.serveur()).etat.progres.pieges, ["lanternes", "clochettes"]);
  const pauvre = await village(t, { liste: true, reglesDuSite: false, depart: await forge(2, 100) });
  await pauvre.page.locator('[data-rang="vague"]').click();
  await feuille(pauvre.page).locator("[data-parade]").waitFor();
  assert.match(plat(await feuille(pauvre.page).innerText()), /Il manque 35 pièces/); assert.equal(await feuille(pauvre.page).locator('[data-vi="parer"]').count(), 0);
  const avant = await village(t, { liste: true, reglesDuSite: false, depart: await forge(0, 900) });
  await avant.page.locator('[data-rang="vague"]').click();
  await feuille(avant.page).getByText("Thaïs vendra des pièges quand sa forge sera debout.").waitFor();
  assert.equal(await feuille(avant.page).locator("[data-parade], .lig").count(), 0);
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
