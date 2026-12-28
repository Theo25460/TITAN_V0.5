// F15 : « Pierre après pierre ». Une nageuse et un grimpeur avancent ensemble : la mesure notée pose la pierre, les autres lisent un mot. Réseau coupé.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { MECHANT, demarrer, envoye, fautes, fermee, fermerTout, feuille, lit, nombre, paramsDe, plat, releve } from "./_communaute.mjs";
import { LINA, MOI, NOE, SACHA, cordee } from "./_commune.mjs";
import { AVANT, ajouter, cairn, jour, mienne, nage, ouvrirCairn, personne } from "./_cairn.mjs";
demarrer();
const CALQUES = createRequire(import.meta.url)("../../js/core/cairn-calques.js");

const finir = async (f) => { assert.deepEqual(f.erreurs, []); await f.context.close(); };
const texte = async (page) => plat(await page.locator("#communaute").innerText());
const clic = (page, nom, role = "button") => page.getByRole(role, { name: nom, exact: typeof nom === "string" }).first().click();
const la = (page) => page.waitForFunction(() => window.TitanCairnVue && document.querySelector("#communaute")?.getAttribute("aria-busy") === "false" && (!location.search.includes("cairn") || document.querySelector(".ca-page")));
const ouvrir = async (...a) => { const f = await ouvrirCairn(...a); await la(f.page); return f; };
const pierres = (page) => page.locator("[data-pierres]").getAttribute("data-pierres").then(Number);
const aPierres = (page, n) => page.waitForFunction((n) => document.querySelector("[data-pierres]")?.dataset.pierres === String(n), n);
const lignes = async (page) => (await page.locator(".ca-gens > li").allInnerTexts()).map(plat);
/** Ce qui ne doit se lire nulle part : un retard, un manque, une comparaison, un gain. */
const JAMAIS = /moins bien|en retard|absent|manqu|dernier\b|premier\b|classement|rang\b|pire|baisse|recul|perdu|échou|rat[ée]|XP|crédit|Élan|récompense|calorie|poids|tu n’as pas/i;
const NOTES = [nage(11, 12, 20.4), nage(12, 6, 19.2), nage(13, 1, 20.1)];

test("premier jour : on choisit sa mesure en un geste, le cairn commence, rien ne manque et personne n'attend", async () => {
  const f = await ouvrir({ cairn: null }, { journal: AVANT }), { page } = f;
  assert.match(await texte(page), /^Pendant quatre semaines, chacun note une mesure de son sport\. Chaque jour noté pose une pierre, quel que soit le résultat\. Avec Cordée du lac/);
  await clic(page, "Commencer un cairn");
  const d = feuille(page);
  assert.match(plat(await d.innerText()), /Aucun effort maximal n’est demandé/);
  assert.equal(await d.getByRole("button", { name: "Natation" }).getAttribute("aria-pressed"), "true", "le sport le plus fait est proposé");
  assert.deepEqual(await fautes(page), []);
  await clic(page, "Prendre cette mesure");
  assert.deepEqual(await envoye(page, "titan_cairn_act_v1"), { p_action: "choose", p: { sport: "swimming", measure: "nage" } });
  await fermee(page);
  await aPierres(page, 0);
  assert.deepEqual(await lignes(page), ["Toi Natation, allure Choisie"]);
  assert.match(await texte(page), /^Le cairn commence ici Jusqu’au [^.]*? Natation : ta prochaine séance pose ta première pierre\. À noter : [^.]*distance[^.]*\. Quel que soit le résultat, la pierre est la même\./, "le premier jour dit le geste à faire et ce qui s'y note");
  assert.doesNotMatch(await texte(page), JAMAIS);
  assert.equal(await nombre(page, "titan_cairn_note"), 0, "aucune séance d'avant ne pose de pierre");
  await finir(f);
});

test("avant sa première note, chacun lit quoi faire : l'exercice choisi, ou rien de plus quand la séance suffit", async () => {
  for (const [sport, measure, exercise, attendu] of [
    ["muscu_gym", "charge", "Squat", /Musculation en salle : ta prochaine séance pose ta première pierre\. À noter : Squat\. Quel que soit/],
    ["yoga", "seance", null, /Yoga : ta prochaine séance pose ta première pierre\. Quel que soit/],
  ]) {
    const f = await ouvrir({ cairn: cairn({ mine: mienne({ sport, measure, exercise }) }) }, { journal: AVANT });
    await aPierres(f.page, 38);
    assert.match(await texte(f.page), attendu);
    await finir(f);
  }
});

test("un groupe en cours : les séances déjà notées posent leurs pierres une fois ; les autres lisent un mot, tous de la même couleur, dans l'ordre reçu", async () => {
  const f = await ouvrir({}, { journal: [...NOTES, ...AVANT] }), { page } = f;
  await aPierres(page, 41);
  const [{ p }] = await paramsDe(page, "titan_cairn_note_v1");
  assert.equal(p.logs.length, 3);
  assert.equal(p.word, "amelioree");
  assert.ok(!("figure" in p), "aucun chiffre ne part");
  assert.deepEqual(await lignes(page), ["Toi Natation, allure Améliorée", "Lina Moreau Escalade, meilleure cotation Améliorée", "Noé Petit Course à pied, allure Notée", "Sacha Roux Au refuge"]);
  const mots = await page.locator(".ca-gens .d > .t-secondaire").evaluateAll((xs) => [...new Set(xs.map((x) => { const c = getComputedStyle(x); return [c.color, c.fontWeight, c.fontSize, x.className].join("|"); }))]);
  assert.equal(mots.length, 1, `un seul style pour tous les mots : ${mots}`);
  const autres = (await lignes(page)).slice(1).join(" ");
  assert.doesNotMatch(autres, /\d/, "aucun chiffre d'une autre personne");
  assert.doesNotMatch(await texte(page), JAMAIS);
  assert.deepEqual(await fautes(page), []);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("titan:history-updated")));
  await page.evaluate(() => window.TitanCairnVue.demander(true));
  assert.equal(await nombre(page, "titan_cairn_note"), 1, "relire n'envoie rien de plus");
  await finir(f);
});

test("de deux à dix personnes, une nouvelle séance pose une pierre de plus, quel que soit son résultat", async () => {
  for (const [n, minutes] of [[2, 26.4], [10, 19.2]]) {
    const gens = Array.from({ length: n - 1 }, (_, i) => personne(`90000000-0000-4000-8000-${String(i).padStart(12, "0")}`, `Membre ${i + 1}`, "running", "allure", ["notee", "egalee", null][i % 3]));
    const f = await ouvrir({ cairn: cairn({ people: [personne(MOI, "Camille", "swimming", "nage", null), ...gens] }) }, { journal: AVANT }), { page } = f;
    assert.equal(await pierres(page), 38);
    assert.equal((await lignes(page)).length, n);
    await ajouter(page, nage(20, 0, minutes));
    await aPierres(page, 39);
    await ajouter(page, nage(21, 0, 22.2));
    await page.waitForFunction(() => window.TitanCairnSuivi.suivi({ cairn: window.modele.cairn }).envoi === null);
    assert.equal(await pierres(page), 39, "une deuxième séance le même jour ne pose rien de plus");
    assert.doesNotMatch(await texte(page), JAMAIS);
    assert.ok((await releve(page)).large <= 0);
    await finir(f);
  }
});

test("mon chiffre se montre à une personne, se retire, et ne part que pendant l'accord", async () => {
  const f = await ouvrir({}, { journal: [...NOTES, ...AVANT] }), { page } = f;
  await aPierres(page, 41);
  await page.locator('[data-geste="ca-mienne"]').click();
  const d = feuille(page), lina = d.getByRole("switch", { name: "Lina Moreau" });
  assert.match(plat(await d.innerText()), /Ton départ : 2:03 \/100 m.*Ta dernière mesure : 2:01 \/100 m, hier.*Ces chiffres restent pour toi/);
  assert.equal(await d.getByRole("switch").count(), 2, "personne au refuge n'attend mon chiffre");
  assert.deepEqual(await fautes(page), []);
  await lina.click();
  assert.deepEqual(await envoye(page, "titan_cairn_act_v1"), { p_action: "show", p: { cairn: cairn().id, person: LINA } });
  const { p } = await envoye(page, "titan_cairn_note_v1", 2);
  assert.deepEqual(p.figure, { log: NOTES[2].id, v: 2.01 });
  await lit(page, "dialog[open]", /Ta dernière mesure se lit chez les personnes choisies/);
  assert.equal(await lina.getAttribute("aria-checked") ?? String(await lina.isChecked()), "true");
  await lina.click();
  assert.deepEqual(await envoye(page, "titan_cairn_act_v1", 2), { p_action: "hide", p: { cairn: cairn().id, person: LINA } });
  await lit(page, "dialog[open]", /Ces chiffres restent pour toi/);
  assert.equal(await page.evaluate(() => window.modele.cairn.mine.figure), null);
  assert.equal(await nombre(page, "titan_cairn_note"), 2, "l'accord retiré, plus aucun chiffre ne part");
  await lina.click();
  assert.deepEqual((await envoye(page, "titan_cairn_note_v1", 3)).p.figure, { log: NOTES[2].id, v: 2.01 }, "remontré, il repart");
  await fermerTout(page);
  await finir(f);
});

test("le chiffre d'une autre personne se lit seulement s'il est arrivé ; retiré en cours de route, il disparaît", async () => {
  const montre = cairn({ people: cairn().people.map((p) => (p.id === LINA ? { ...p, figure: { v: 21, text: "6b" } } : p)) });
  const f = await ouvrir({ cairn: montre }), { page } = f;
  assert.equal((await lignes(page))[1], "Lina Moreau Escalade, meilleure cotation Chiffre partagé avec toi : 6b Améliorée");
  await page.evaluate((id) => { delete window.modele.cairn.people.find((p) => p.id === id).figure; return window.TitanCairnVue.demander(true).then(() => window.TitanCommunaute.dessiner()); }, LINA);
  assert.equal((await lignes(page))[1], "Lina Moreau Escalade, meilleure cotation Améliorée");
  await finir(f);
});

test("une personne bloquée ou partie n'est plus là ; lui montrer son chiffre est refusé sans rien envoyer, et la page se remet à jour", async () => {
  const f = await ouvrir({}, { journal: [...NOTES, ...AVANT] }), { page } = f;
  await aPierres(page, 41);
  await page.locator('[data-geste="ca-mienne"]').click();
  await page.evaluate((id) => { const c = window.modele.cairn; c.people = c.people.filter((p) => p.id !== id); }, NOE);
  await feuille(page).getByRole("switch", { name: "Noé Petit" }).click();
  await lit(page, "dialog[open]", /plus dans ce cairn/);
  assert.equal(await feuille(page).getByRole("switch", { name: "Noé Petit" }).count(), 0);
  assert.ok((await paramsDe(page, "titan_cairn_note_v1")).every(({ p }) => !("figure" in p)));
  await fermerTout(page);
  assert.equal((await lignes(page)).some((x) => /Noé/.test(x)), false);
  assert.equal(await pierres(page), 41, "les pierres restent");
  await finir(f);
});

test("changer de mesure garde les pierres ; quitter les laisse aux autres", async () => {
  const f = await ouvrir({}, { journal: [...NOTES, ...AVANT] }), { page } = f;
  await aPierres(page, 41);
  await page.locator('[data-geste="ca-mienne"]').click();
  await clic(page, "Changer de mesure");
  await feuille(page).getByRole("radio", { name: /Ma séance/ }).click();
  await clic(page, "Prendre cette mesure");
  assert.deepEqual(await envoye(page, "titan_cairn_act_v1"), { p_action: "choose", p: { cairn: cairn().id, sport: "swimming", measure: "seance" } });
  await lit(page, "dialog[open]", /Ta séance suffit/);
  assert.equal(await feuille(page).locator("[data-montrer]").count(), 0, "sans chiffre, rien à montrer");
  assert.equal(await pierres(page), 41);
  await clic(page, "Quitter ce cairn");
  assert.match(plat(await feuille(page).innerText()), /pierres restent/i);
  await feuille(page).getByRole("button", { name: /^Quitter/ }).click();
  assert.deepEqual(await envoye(page, "titan_cairn_act_v1", 2), { p_action: "leave", p: { cairn: cairn().id } });
  await fermee(page);
  assert.equal(await pierres(page), 41);
  assert.deepEqual((await lignes(page)).map((x) => x.split(" ")[0]), ["Lina", "Noé", "Sacha"]);
  assert.equal(await page.getByRole("button", { name: "Choisir ma mesure" }).count(), 1, "on peut revenir");
  assert.doesNotMatch(await texte(page), JAMAIS);
  await finir(f);
});

test("fini : le cairn reste avec ses pierres, un autre peut commencer, et rien ne dit que c'était raté", async () => {
  const fin = cairn({ over: true, startsOn: jour(-30), endsOn: jour(-3), stones: 61, before: [{ endsOn: jour(-60), stones: 44 }], mine: mienne({ since: jour(-30), word: "amelioree", days: [jour(-12), jour(-6)] }) });
  const f = await ouvrir({ cairn: fin }, { journal: NOTES }), { page } = f;
  assert.equal(await pierres(page), 61);
  assert.match(await texte(page), /^61 pierres Terminé le .* Ce cairn reste plus bas dans la page quand un autre commence\./);
  assert.match(await texte(page), /44 pierres Terminé en/);
  assert.doesNotMatch(await texte(page), JAMAIS);
  assert.deepEqual(await fautes(page), []);
  await clic(page, "Commencer un nouveau cairn");
  await clic(page, "Prendre cette mesure");
  assert.ok(!("cairn" in (await envoye(page, "titan_cairn_act_v1")).p), "un nouveau cairn, pas une correction de l'ancien");
  await fermee(page);
  await aPierres(page, 0);
  assert.match(await texte(page), /61 pierres Terminé en .* 44 pierres Terminé en/);
  await finir(f);
});

test("hors ligne : la page garde ce qu'elle a, rien ne part ; au retour, la pierre se pose une seule fois", async () => {
  const f = await ouvrir({}, { journal: AVANT }), { page } = f;
  await f.context.setOffline(true);
  await ajouter(page, nage(20, 0, 20.4));
  assert.equal(await pierres(page), 38);
  assert.equal(await nombre(page, "titan_cairn_note"), 0);
  await f.context.setOffline(false);
  await page.evaluate(() => { for (let i = 0; i < 3; i++) window.dispatchEvent(new CustomEvent("titan:history-updated")); });
  await aPierres(page, 39);
  assert.equal(await nombre(page, "titan_cairn_note"), 1, "trois signaux, un envoi");
  await finir(f);
});

test("une séance pas encore confirmée attend sa pierre, et la page le dit sans presser", async () => {
  const attend = nage(20, 0, 20.4, { syncStatus: "pending" });
  const f = await ouvrir({}, { journal: AVANT }), { page } = f;
  await ajouter(page, attend);
  await page.locator('[data-geste="ca-mienne"]').click();
  assert.match(plat(await feuille(page).innerText()), /réseau/);
  assert.equal(await nombre(page, "titan_cairn_note"), 0);
  await fermerTout(page);
  await finir(f);
});

test("la Cordée et les Défis mènent au cairn ; sans la migration ou drapeau fermé, rien ne change nulle part", async () => {
  for (const chemin of ["/social?vue=equipe", "/social?vue=defis"]) {
    const f = await ouvrir({}, { chemin }), { page } = f;
    await page.locator("[data-cairn-rangee]").first().waitFor();
    assert.match(plat(await page.locator("[data-cairn-rangee]").first().innerText()), /^Pierre après pierre 38 pierres, jusqu’au \d+/);
    await finir(f);
    for (const o of [{ absent: ["titan_cairn_v1", "titan_cairn_act_v1", "titan_cairn_note_v1"] }, { drapeaux: { "screens.cairn": false } }]) {
      const g = await ouvrirCairn({}, { chemin, ...o });
      await g.page.waitForFunction(() => window.TitanProfilSportif && window.TitanCommune && document.querySelector("#communaute")?.getAttribute("aria-busy") === "false");
      assert.equal(await g.page.locator("[data-cairn-rangee]").count(), 0);
      if (o.drapeaux) assert.equal(await nombre(g.page, "titan_cairn"), 0, "drapeau fermé : aucune question au serveur");
      await finir(g);
    }
  }
  for (const o of [{ absent: ["titan_cairn_v1"] }, { drapeaux: { "screens.cairn": false } }]) {
    const f = await ouvrirCairn({}, o), { page } = f;
    await lit(page, "#communaute", /Cette page n’est pas encore ouverte/);
    assert.equal(await page.getByRole("link", { name: "Défis" }).count(), 1);
    await finir(f);
  }
});

test("une séance confirmée sur une autre page pose sa pierre ; sans mesure choisie, cette page ne demande rien", async () => {
  for (const suivi of [true, false]) {
    const f = await ouvrirCairn({}, { chemin: "/training", journal: AVANT }), { page } = f, id = await page.evaluate(() => window.state.user.id);
    await page.waitForFunction(() => window.titanFlags?.enabled("screens.cairn", false));
    if (suivi) await page.evaluate(([cle, j]) => localStorage.setItem(cle, j), [`titan_cairn_v1:${id}`, jour(14)]);
    await page.evaluate(([s, id]) => { window.state.history.unshift(s); window.dispatchEvent(new CustomEvent("titan:session-confirmed", { detail: { ownerId: id } })); }, [nage(20, 0, 20.4), id]);
    if (suivi) assert.equal((await envoye(page, "titan_cairn_note_v1")).p.logs.length, 1);
    else { await page.evaluate(() => new Promise((ok) => setTimeout(ok, 1700))); assert.equal(await nombre(page, "titan_cairn"), 0); }
    await finir(f);
  }
});

test("seul, sans Cordée, la même page sans personne à qui montrer ; un nom piégé reste du texte", async () => {
  const seul = cairn({ alone: true, stones: 4, people: [personne(MOI, "Camille", "swimming", "nage", null)] });
  const f = await ouvrir({ crew: null, cairn: seul }), { page } = f;
  assert.doesNotMatch(await texte(page), /autres|Cordée/);
  await page.locator('[data-geste="ca-mienne"]').click();
  assert.equal(await feuille(page).getByRole("switch").count(), 0);
  await fermerTout(page);
  await finir(f);
  const g = await ouvrir({ crew: cordee({ name: MECHANT }), cairn: cairn({ people: [cairn().people[0], personne(LINA, MECHANT, "climbing", "cotation", "notee", { figure: { v: 1, text: MECHANT } })] }) });
  assert.equal(await g.page.evaluate(() => window.pwned), undefined);
  assert.ok((await texte(g.page)).includes("<img src=x"));
  await finir(g);
});

test("l'image montre le hameau et les pierres comptées, en deux fichiers ; la pierre qui arrive se pose seule", { skip: !CALQUES.max && "les images ne sont pas encore calculées" }, async () => {
  const f = await ouvrir({ cairn: cairn({ stones: 34 }) }, { journal: [...NOTES, ...AVANT] }), { page } = f;
  await aPierres(page, 37);
  const image = () => page.evaluate(async () => {
    const svg = document.querySelector(".ca-vue > svg"), morceaux = svg.querySelectorAll("g").length, arrivent = svg.querySelectorAll("g.arrive").length;
    const fichiers = [...new Set([...svg.querySelectorAll("image")].map((i) => i.getAttribute("href")))];
    const tailles = await Promise.all(fichiers.map((src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i.naturalWidth); i.onerror = () => ok(0); i.src = src; })));
    return { dit: svg.getAttribute("aria-label"), fichiers, tailles, morceaux, arrivent };
  });
  const vu = await image();
  assert.equal(vu.fichiers.length, 2, vu.fichiers.join(" "));
  assert.match(vu.fichiers.join(" "), /^\/assets\/atlas\/cairn\/(jour|soir|hiver)-fond\.webp \/assets\/atlas\/cairn\/\1-3\.webp$/);
  assert.ok(vu.tailles.every((t) => t > 100), `images absentes : ${vu.tailles}`);
  assert.match(vu.dit, /37 pierres/);
  assert.equal(vu.morceaux, 8, "le cairn de trente pierres, puis sept pierres");
  assert.equal(vu.arrivent, 0, "avec des animations réduites, les pierres sont là sans mouvement");
  // Avec le mouvement : deux pierres qui se suivent de près finissent toutes les deux leur geste. L'horloge du geste est arrêtée pour l'essai.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(() => { const horloge = window.setTimeout; window.setTimeout = (f, d, ...x) => (d === 1200 ? 0 : horloge(f, d, ...x)); });
  await ajouter(page, nage(21, 0, 20)); await aPierres(page, 38);
  assert.equal((await image()).arrivent, 1, "la pierre du jour se pose seule");
  await ajouter(page, nage(22, 2, 20)); await aPierres(page, 39);
  const deux = await image();
  assert.deepEqual([deux.morceaux, deux.arrivent], [10, 2]);
  await finir(f);
});

test("la page tient en 320, 390 et 1440 px, avec des cibles de 44 px, et se lit sans image", async () => {
  for (const [width, height] of [[320, 640], [390, 844], [1440, 900]]) {
    const f = await ouvrir({ cairn: cairn({ people: cairn().people.map((p) => (p.id === SACHA ? { ...p, name: "Maximilienne-Alexandrine de la Tour du Pin" } : p)) }) }, { width, height, journal: [...NOTES, ...AVANT] }), r = await releve(f.page);
    assert.ok(r.large <= 0, `${width} px déborde de ${r.large}`);
    assert.deepEqual(r.petites, [], `${width} px`);
    assert.ok(r.vus <= 90, `${r.vus} mots`);
    await finir(f);
  }
});

test("sur un ordinateur, le cairn occupe la page seul : aucun classement des amis par jours à côté", async () => {
  const f = await ouvrir({}, { width: 1440, height: 900, journal: [...NOTES, ...AVANT] }), { page } = f;
  assert.equal(await page.locator("#cm-cote").isVisible(), false);
  assert.doesNotMatch(await page.locator("main").innerText(), /\d jours?\b/);
  if (CALQUES.max) {
    const [image, gens] = await page.evaluate(() => [".ca-vue", ".ca-gens"].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x, y: r.y, l: r.width, bas: r.bottom }; }));
    assert.ok(gens.x >= image.x + image.l && gens.y < image.bas, "l'image à gauche, la mesure de chacun à côté");
    assert.ok(image.bas <= 900, `l'image tient dans l'écran : ${image.bas}`);
  }
  await page.click('main a[href="/social?vue=defis"], [data-retour]').catch(() => page.goBack());
  await page.waitForFunction(() => new URL(location.href).searchParams.get("vue") !== "cairn");
  await page.waitForSelector("#cm-cote:not([hidden])");
  await finir(f);
});

test("un compte qui change oublie le cairn du précédent", async () => {
  const f = await ouvrir({}, { journal: AVANT }), { page } = f;
  assert.equal(await pierres(page), 38);
  await page.evaluate(() => { window.modele.cairn = null; const t = window.titanAccountTransition; window.titanAccountTransition = { ...t, epoch: t.epoch + 1 }; window.dispatchEvent(new CustomEvent("titan:account-changing")); window.dispatchEvent(new CustomEvent("titan:account-changed")); });
  await page.waitForFunction(() => !document.querySelector("[data-pierres]"));
  await finir(f);
});
