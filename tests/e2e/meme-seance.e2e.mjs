// F18 : la même séance, chacun son sport (js/app/meme-seance.js). Réseau coupé, serveur simulé, comptes inventés.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { demarrer, envoye, fermee, feuille, lit, nombre, plat } from "./_communaute.mjs";
import { LINA, MEME, MOI, NOE, SACHA, commune, defi, fait, jour, meme } from "./_commune.mjs";
demarrer();

const AXE = readFileSync(new URL("../../node_modules/axe-core/axe.min.js", import.meta.url), "utf8");
const OUVERT = { "screens.meme_seance": true };
const ouvrir = (memes, reste = {}) => commune("/social?vue=defis", { ...reste, modele: { memes, ...reste.modele }, drapeaux: { ...OUVERT, ...reste.drapeaux } });
const la = (page) => page.waitForFunction(() => document.querySelector("#communaute")?.getAttribute("aria-busy") === "false" && window.TitanMemes?.prete?.());
const carte = (page) => page.locator("[data-meme]");
const recue = (page) => page.locator("[data-meme-recue]");
const texte = async (page) => plat(await page.locator("#communaute").innerText());
const finir = async (f) => { assert.deepEqual(f.erreurs, []); await f.context.close(); };
const INTERDITS = /classement|premier|dernier|retard|expir|dépêche|manqu|absent|en attente de|n’a pas|n’ont pas/i;
async function axe(page, quoi) {
  await page.evaluate(AXE);
  const r = await page.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] }));
  assert.deepEqual(r.violations.map((v) => `${v.id} ${v.nodes[0].target}`), [], quoi);
}
/** Choisit ce sport depuis la carte, puis attend la saisie avec ses cibles. */
async function choisir(page, sport, nom, { courte = false } = {}) {
  await carte(page).locator('[data-geste="ms-sport"]').click();
  await feuille(page).locator(".ms-sports").waitFor();
  if (courte) await feuille(page).locator("#ms-courte").click();
  const tuile = feuille(page).locator(`[data-geste="ms-partir"][data-sport="${sport}"]`);
  if (await tuile.count()) await tuile.click();
  else {
    await feuille(page).locator('[data-geste="ms-tous"]').click();
    await page.locator("#sport-q").fill(nom);
    await page.locator(`dialog[open] [data-sport="${sport}"]`).first().click();
  }
  await page.waitForURL(/\/training/);
  await page.locator("[data-ensemble]").waitFor();
}
/** Le serveur garde la séance que la page envoie : ce qu'elle contient, et une seule fois. */
const garder = (page) => page.evaluate(() => {
  window.envois = [];
  const avant = window.fetch;
  window.fetch = async (u, o) => {
    if (!/\/rpc\/titan_submit_training_session$/.test(String(u?.url || u))) return avant(u, o);
    window.envois.push(JSON.parse(o.body));
    return new Response(JSON.stringify([{ log_id: "12121212-1212-4212-8212-121212121212", xp: 20, credits: 2, credits_after: 5, xp_after: 20, level_after: 1 }]), { status: 200, headers: { "content-type": "application/json" } });
  };
});
async function enregistrer(page) {
  await page.locator('[data-act="save"]').click();
  await page.waitForFunction(() => window.envois.length > 0);
  return page.evaluate(() => window.envois[0]);
}

test("MEM-01 : course, vélo et natation suivent la même forme jusqu'au bout : « Vous l'avez tous faite »", async () => {
  const faites = [];
  for (const [sport, nom] of [["running", "course"], ["cycling", "vélo"], ["swimming", "natation"]]) {
    const f = await ouvrir([meme({ done: 0, total: 3, people: [] })]), { page } = f;
    await carte(page).waitFor();
    assert.match(plat(await carte(page).innerText()), /45 min, dont 5 fois 4 min difficiles.*Qui commence \?/);
    await choisir(page, sport, nom);
    assert.match(plat(await page.locator("[data-ensemble]").innerText()), /^La même séance : 45 min, dont 5 fois 4 min difficiles$/);
    assert.equal(await page.locator('[data-k="durM"]').inputValue(), "", "une cible, jamais une valeur");
    await garder(page);
    await page.locator(sport === "swimming" ? '[data-k="meters"]' : '[data-k="distance"]').fill({ running: "8", cycling: "20", swimming: "1500" }[sport]);
    await page.locator('[data-k="durM"]').fill("45");
    const p = await enregistrer(page), d = p.p_details;
    assert.deepEqual([p.p_sport, d.together, d.structure.parts.length], [sport, MEME, 1]);
    const [bloc] = d.structure.parts[0].blocks, dit = JSON.stringify(d.structure);
    assert.deepEqual([bloc.kind, bloc.sets.length, bloc.sets[0].plan, bloc.rest], ["effort", 5, { s: 240 }, 120], `la forme, ${sport}`);
    assert.doesNotMatch(dit, /pace|allure|hr|watt/i, "aucune allure n'est imposée");
    faites.push({ sport: p.p_sport, together: d.together, forme: { kind: bloc.kind, n: bloc.sets.length, s: bloc.sets[0].plan.s, rest: bloc.rest } });
    await finir(f);
  }
  assert.equal(new Set(faites.map((x) => JSON.stringify(x.forme))).size, 1, "la même forme pour les trois sports");
  assert.ok(faites.every((x) => x.together === MEME));
  const gens = [[MOI, "Camille", true], [NOE, "Noé Petit"], [SACHA, "Sacha Roux"]].map(([id, nom, moi], i) => ({ ...fait(id, nom, faites[i].sport), ...(moi ? { me: true } : {}) }));
  const f = await ouvrir([meme({ done: 3, total: 3, iDid: "running", people: gens })]), { page } = f;
  await carte(page).waitFor();
  assert.match(plat(await carte(page).innerText()), /Vous l’avez tous faite/);
  assert.equal(await carte(page).locator('[data-geste="ms-sport"]').count(), 0, "déjà faite : plus rien à faire");
  await carte(page).locator('[data-geste="ms-ouvrir"]').click();
  const dit = plat(await feuille(page).innerText());
  for (const nom of ["Course à pied", "Natation", "Vélo"]) assert.match(dit, new RegExp(nom));
  assert.doesNotMatch(dit, /km|min\/|bpm|kg|\d+ h/, "ni allure, ni distance, ni heure");
  await finir(f);
});

test("MEM-02 : une séance plus courte garde le lien, et son total s'écrit", async () => {
  const f = await ouvrir([meme({ done: 0, total: 3, people: [] })]), { page } = f;
  await carte(page).waitFor();
  await carte(page).locator('[data-geste="ms-sport"]').click();
  await lit(page, "dialog[open]", /Les deux comptent pareil/);
  const min = Number(/Plus courte, (\d+) min/.exec(plat(await feuille(page).innerText()))[1]);
  assert.ok(min < 45, String(min));
  await feuille(page).locator("#ms-courte").click();
  await feuille(page).locator('#ms-courte[aria-pressed="true"]').waitFor();
  await feuille(page).locator('[data-geste="ms-partir"][data-sport="running"]').click();
  await page.waitForURL(/\/training/); await page.locator("[data-ensemble]").waitFor();
  assert.match(plat(await page.locator("[data-ensemble]").innerText()), new RegExp(`${min} min, dont`));
  await garder(page);
  await page.locator('[data-k="distance"]').fill("4"); await page.locator('[data-k="durM"]').fill(String(min));
  assert.equal((await enregistrer(page)).p_details.together, MEME);
  await finir(f);
});

test("MEM-03 : changer de sport dans la saisie garde la forme et le lien", async () => {
  const f = await ouvrir([meme({ done: 0, total: 3, people: [] })]), { page } = f;
  await carte(page).waitFor();
  await choisir(page, "running", "course");
  await page.getByRole("button", { name: /^Changer/ }).or(page.getByRole("link", { name: /^Changer/ })).first().click();
  await page.locator("#sport-q").fill("vélo");
  await page.locator('[data-sport="cycling"]:visible').first().click();
  await page.waitForFunction(() => /V[ée]lo|Cyclisme/i.test(document.querySelector("h1")?.textContent || ""));
  await page.locator("[data-ensemble]").waitFor();
  await garder(page);
  await page.locator('[data-k="distance"]').fill("20"); await page.locator('[data-k="durM"]').fill("45");
  const p = await enregistrer(page);
  assert.deepEqual([p.p_sport, p.p_details.together, p.p_details.structure.parts[0].blocks[0].sets.length], ["cycling", MEME, 5]);
  await finir(f);
});

test("MEM-04 : l'envoyer : une forme, des proches, trois jours ; dix personnes au plus, et rien ne part avant", async () => {
  const f = await ouvrir([]), { page } = f;
  await la(page);
  assert.equal(await page.locator('[data-geste="ms-nouvelle"]').count(), 1, "une seule porte d'entrée");
  await page.locator('[data-geste="ms-nouvelle"]').click();
  await feuille(page).getByRole("button", { name: "Envoyer la séance" }).click();
  await lit(page, "dialog[open] [data-erreur]", /\S/);
  assert.equal(await nombre(page, "titan_meme_seance_create_v1"), 0);
  // La forme et sa phrase d'abord ; les réglages ne s'ouvrent qu'avec « Modifier », et personne n'est choisi d'avance.
  assert.equal(await feuille(page).locator('#ms-min-30, #ms-times-5, #ms-seconds-240').count(), 0);
  assert.equal(await feuille(page).locator('[data-geste="ms-ami"][aria-pressed="true"]').count(), 0);
  const modifier = feuille(page).locator("#ms-modifier");
  assert.equal(await modifier.getAttribute("aria-expanded"), "false");
  await modifier.click();
  await feuille(page).locator('#ms-modifier[aria-expanded="true"]').waitFor();
  await feuille(page).locator("#ms-min-30").click();
  await feuille(page).locator('#ms-min-30[aria-pressed="true"]').waitFor();
  await feuille(page).getByRole("button", { name: "Lina Moreau" }).click();
  await feuille(page).getByRole("button", { name: "Noé Petit" }).click();
  await feuille(page).getByRole("button", { name: "Envoyer la séance" }).click();
  const { p } = await envoye(page, "titan_meme_seance_create_v1");
  assert.deepEqual([p.min, p.friends], [30, [LINA, NOE]]);
  assert.deepEqual(Object.keys(p).sort(), ["friends", "min", "seconds", "times"], "ni sport, ni allure, ni lieu");
  await fermee(page);
  assert.match(plat(await carte(page).innerText()), /30 min.*Envoyée à 2 personnes/);
  assert.doesNotMatch(await texte(page), INTERDITS);
  await finir(f);
});

test("MEM-15 : l'envoi se voit sans défiler, à 320, 390 et 1440 px, même avec beaucoup de relations ou les réglages ouverts", async () => {
  const amis = Array.from({ length: 24 }, (_, i) => ({ id: `${String(i).padStart(8, "0")}-0000-4000-8000-000000000000`, name: `Prénom${i} Nom` }));
  for (const [width, height] of [[320, 640], [390, 844], [1440, 900]]) {
    const f = await ouvrir([], { width, height, amis }), { page } = f, envoi = feuille(page).getByRole("button", { name: "Envoyer la séance" });
    await la(page);
    await page.locator('[data-geste="ms-nouvelle"]').click();
    await envoi.waitFor();
    const visible = () => envoi.evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); });
    assert.ok(await visible(), `${width} px, à l'ouverture`);
    await feuille(page).locator("#ms-modifier").click();
    await feuille(page).locator("#ms-min-45").waitFor();
    assert.ok(await visible(), `${width} px, réglages ouverts`);
    await finir(f);
  }
});

test("MEM-16 : une personne que je ne connais pas est comptée, et dite telle ; à deux, la phrase change", async () => {
  const f = await ouvrir([meme()]), { page } = f;
  await carte(page).locator('[data-geste="ms-ouvrir"]').click();
  await lit(page, "dialog[open]", /Et une personne hors de tes relations/);
  await finir(f);
  const g = await ouvrir([meme({ done: 2, total: 2, iDid: "running", people: [fait(MOI, "Camille", "running"), fait(LINA, "Lina Moreau", "swimming")] })]);
  assert.match(plat(await carte(g.page).innerText()), /Vous l’avez tous les deux faite/);
  await finir(g);
});

test("MEM-05 : une invitation se lit sans rien dire des autres ; le refus est silencieux, et l'invitation part", async () => {
  const f = await ouvrir([meme({ me: "invited" })]), { page } = f;
  await recue(page).waitFor();
  const dit = plat(await recue(page).innerText());
  assert.match(dit, /^Lina te propose la même séance 45 min, dont 5 fois 4 min difficiles Je la fais Pas cette fois$/);
  assert.equal(await carte(page).count(), 0);
  await recue(page).locator('[data-geste="ms-ouvrir"]').click();
  await lit(page, "dialog[open]", /Chacun choisit son sport et son allure\. Vous avez trois jours\./);
  assert.doesNotMatch(await feuille(page).innerText(), /sur 6|Noé|Sacha/, "personne n'est nommé avant l'accord");
  await feuille(page).getByRole("button", { name: "Pas cette fois" }).click();
  assert.deepEqual(await envoye(page, "titan_challenge_respond"), { p_id: MEME, p_action: "decline" });
  await fermee(page);
  await page.waitForFunction(() => !document.querySelector("[data-meme-recue]"));
  await page.getByText("C’est noté. Personne n’est prévenu.").first().waitFor();
  assert.equal(await nombre(page, "titan_challenge_respond"), 1);
  await finir(f);
});

test("MEM-06 : accepter, puis partir : le choix du sport suit, et quitter se demande", async () => {
  const f = await ouvrir([meme({ me: "invited" })]), { page } = f;
  await recue(page).getByRole("button", { name: "Je la fais" }).click();
  await carte(page).waitFor();
  assert.match(plat(await carte(page).innerText()), /4 sur 7 l’ont faite/);
  assert.equal(await carte(page).locator('[data-geste="ms-sport"]').count(), 1);
  await carte(page).locator('[data-geste="ms-ouvrir"]').click();
  await feuille(page).locator('[data-action="leave"]').click();
  await page.getByText("Le groupe continue sans toi. Personne n’est prévenu.").waitFor();
  await page.locator("dialog[open]").last().getByRole("button", { name: /^(Quitter|Oui)/ }).click();
  assert.deepEqual(await envoye(page, "titan_challenge_respond", 2), { p_id: MEME, p_action: "leave" });
  await page.waitForFunction(() => !document.querySelector("[data-meme]"));
  await finir(f);
});

test("MEM-07 : la date est passée : une ligne calme, elle se fait encore, sans un mot de reproche", async () => {
  const f = await ouvrir([meme({ startsAt: jour(-5), endsAt: jour(-2) })], { modele: { defis: [defi()] } }), { page } = f;
  await la(page);
  assert.equal(await carte(page).count(), 0, "plus de grande carte");
  const ligne = page.locator(`[data-geste="ms-ouvrir"][data-id="${MEME}"]`);
  assert.match(plat(await ligne.innerText()), /Tu peux encore la faire/);
  assert.doesNotMatch(await texte(page), INTERDITS);
  await ligne.click();
  const dit = plat(await feuille(page).innerText());
  assert.match(dit, /4 sur 6 l’ont faite/);
  assert.doesNotMatch(dit, INTERDITS);
  await feuille(page).locator('[data-geste="ms-sport"]').waitFor();
  await finir(f);
});

test("MEM-08 : « Je l'ai déjà faite » : une de mes séances, avec son sport ; le lien peut changer", async () => {
  const f = await ouvrir([meme()]), { page } = f;
  await carte(page).waitFor();
  const id = "34343434-3434-4434-8434-343434343434";
  await page.evaluate((id) => { window.state.history.unshift({ id, sport: "rowing", date: new Date(Date.now() - 3600000).toISOString(), val: 30, unit: "min", details: { duration: 30 } }); }, id);
  await carte(page).locator('[data-geste="ms-ouvrir"]').click();
  await lit(page, "dialog[open] [data-deja]", /Je l’ai déjà faite.*Son sport s’affiche, le reste ne se voit pas/s);
  await feuille(page).locator(`[data-log="${id}"]`).click();
  assert.deepEqual(await envoye(page, "titan_meme_seance_done_v1"), { p_challenge: MEME, p_log: id });
  await lit(page, "dialog[open]", /5 sur 6 l’ont faite/);
  await lit(page, "dialog[open] [data-deja]", /Choisir une autre séance/);
  await finir(f);
});

test("MEM-09 : drapeau fermé, ou serveur qui ne la connaît pas : rien à l'écran, aucun appel, aucune erreur", async () => {
  const ferme = await commune("/social?vue=defis", { modele: { memes: [meme()], defis: [defi()] } });
  await ferme.page.locator(".cv-versants").waitFor();
  assert.equal(await ferme.page.locator('[data-meme], [data-geste^="ms-"]').count(), 0);
  assert.equal(await nombre(ferme.page, "titan_meme_seance_v1"), 0);
  await finir(ferme);
  const vieux = await ouvrir([meme()], { modele: { defis: [defi()] }, absent: ["titan_meme_seance_v1", "titan_meme_seance_create_v1", "titan_meme_seance_done_v1"] });
  await vieux.page.locator(".cv-versants").waitFor(); await la(vieux.page);
  assert.equal(await vieux.page.locator('[data-meme], [data-geste^="ms-"]').count(), 0, "ni carte, ni bouton mort");
  assert.doesNotMatch(await texte(vieux.page), /n’a pas répondu/);
  await finir(vieux);
});

test("MEM-10 : le drapeau arrive tard : la carte prend sa place sans recharger", async () => {
  const f = await ouvrir([meme()], { drapeauxTardifs: true }), { page } = f;
  assert.equal(await carte(page).count(), 0);
  await page.evaluate(() => window.laisserPasser());
  await carte(page).waitFor();
  assert.match(plat(await carte(page).innerText()), /4 sur 6 l’ont faite/);
  await finir(f);
});

test("MEM-11 : le serveur répond en erreur : une phrase et « Réessayer », le reste de l'écran marche", async () => {
  const f = await ouvrir([meme()], { modele: { defis: [defi()] } }), { page } = f;
  await carte(page).waitFor();
  await page.evaluate(() => { window.bonne = window.reponses.titan_meme_seance_v1; window.reponses.titan_meme_seance_v1 = () => { throw new Error("panne"); }; window.TitanMemes.oublier(); return window.TitanMemes.demander(true).then(() => window.TitanCommunaute.dessiner(), () => window.TitanCommunaute.dessiner()); });
  await page.getByText("Cette séance n’a pas répondu.").waitFor();
  assert.equal(await page.locator(".cv-versants").count(), 1);
  await page.evaluate(() => { window.reponses.titan_meme_seance_v1 = window.bonne; });
  await page.getByRole("button", { name: "Réessayer" }).first().click();
  await carte(page).waitFor();
  await finir(f);
});

test("MEM-12 : un nom piégé reste du texte ; l'envoi d'une personne qui n'est plus une relation se lit sans nom", async () => {
  const PIEGE = '<img src=x onerror="window.pirate=1">';
  const f = await ouvrir([meme({ people: [fait(LINA, PIEGE, "swimming")], done: 1 }), meme({ id: "88888888-8888-4888-8888-888888888889", me: "invited", from: null })]), { page } = f;
  await carte(page).waitFor(); await recue(page).waitFor();
  assert.doesNotMatch(await recue(page).innerText(), /undefined|null/);
  await carte(page).locator('[data-geste="ms-ouvrir"]').click();
  await feuille(page).getByText("onerror", { exact: false }).first().waitFor();
  assert.equal(await page.evaluate(() => window.pirate), undefined);
  assert.equal(await page.locator("#communaute img[src=x], dialog img[src=x]").count(), 0);
  await finir(f);
});

test("MEM-13 : signaler reste possible à la personne invitée ; changer de compte n'emporte rien", async () => {
  const f = await ouvrir([meme({ me: "invited" })]), { page } = f;
  await recue(page).locator('[data-geste="ms-ouvrir"]').click();
  await feuille(page).getByText(/Signaler/).first().waitFor();
  await page.keyboard.press("Escape"); await fermee(page);
  await page.evaluate(() => {
    window.titanAccountTransition = { active: true, owner: "autre", epoch: (window.titanAccountTransition?.epoch || 0) + 1 };
    window.dispatchEvent(new CustomEvent("titan:account-changing"));
  });
  await page.waitForFunction(() => !document.querySelector("[data-meme-recue], [data-meme]"));
  await finir(f);
});

test("MEM-14 : 320, 390 et 1440 px : rien ne déborde, 44 px au doigt, accessible, et la forme se lit au clavier", async () => {
  for (const width of [320, 390, 1440]) {
    const f = await ouvrir([meme(), meme({ id: "88888888-8888-4888-8888-888888888889", me: "invited" })], { width, height: 900 }), { page } = f;
    await carte(page).waitFor(); await recue(page).waitFor();
    const mesure = () => page.evaluate(() => ({ trop: document.documentElement.scrollWidth - innerWidth, /* une puce se touche 3 px au-dessus et au-dessous (.puce::after) */ petits: [...document.querySelectorAll('[data-geste^="ms-"]')].filter((e) => e.offsetParent && e.getBoundingClientRect().height + (e.matches(".puce") ? 6 : 0) < 44).map((e) => e.outerHTML.slice(0, 90)) }));
    assert.deepEqual(await mesure(), { trop: 0, petits: [] }, `${width} px`);
    await axe(page, `la vue Défis à ${width} px`);
    await carte(page).locator('[data-geste="ms-ouvrir"]').focus(); await page.keyboard.press("Enter");
    await feuille(page).locator(".ms-sentier").waitFor();
    assert.deepEqual(await mesure(), { trop: 0, petits: [] }, `la feuille à ${width} px`);
    await axe(page, `la feuille à ${width} px`);
    await page.keyboard.press("Escape"); await fermee(page);
    await page.locator('[data-geste="ms-nouvelle"]').click(); await feuille(page).locator("#ms-modifier").waitFor();
    assert.deepEqual(await mesure(), { trop: 0, petits: [] }, `l'envoi à ${width} px`);
    await axe(page, `l'envoi à ${width} px`);
    await feuille(page).locator("#ms-modifier").click(); await feuille(page).locator("#ms-min-45").waitFor();
    assert.deepEqual(await mesure(), { trop: 0, petits: [] }, `le formulaire à ${width} px`);
    await axe(page, `le formulaire à ${width} px`);
    await finir(f);
  }
});
test("MEM-17 : le sentier dit la séance ; un cairn quand tout le monde l'a faite ; rien ne bouge, et le texte peut doubler", async () => {
  const trois = [fait(LINA, "Lina Moreau", "swimming"), fait(NOE, "Noé Petit", "cycling"), fait(MOI, "Camille", "running")];
  for (const [quoi, m, durs, cairn] of [
    ["cinq moments", meme(), 5, 0], ["sans moment difficile", meme({ min: 30, times: 0, seconds: 0, rest: 0 }), 0, 0], ["huit moments", meme({ min: 90, times: 8 }), 8, 0],
    ["tout le monde", meme({ done: 3, total: 3, iDid: "running", people: trois }), 5, 1], ["seule dans la séance", meme({ done: 1, total: 1, iDid: "running", people: [trois[2]] }), 5, 0]]) {
    const f = await ouvrir([m], { width: 320, height: 900 }), { page } = f;
    await carte(page).waitFor();
    const lu = () => page.evaluate(() => {
      const s = document.querySelector("[data-meme] .ms-sentier"), r = s.getBoundingClientRect(), t = [...s.querySelectorAll(".ms-dur")], c = s.querySelector(".ms-cairn")?.getBoundingClientRect(), k = s.closest(".bloc").getBoundingClientRect();
      return { durs: t.length, cairn: s.querySelectorAll(".ms-cairn").length, muet: s.getAttribute("aria-hidden"), dedans: !c || (c.left >= r.left && c.right <= r.right && c.top >= r.top), bords: Math.round(r.left - k.left) + Math.round(k.right - r.right),
        bouge: s.getAnimations({ subtree: true }).length, trop: document.documentElement.scrollWidth - innerWidth, coupes: [...document.querySelectorAll("[data-meme] :is(h2, p, button, span)")].filter((e) => !e.closest(".ms-sentier, .hors-ecran") && !e.matches(".ms-ouvrir") && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").map((e) => e.className) };
    });
    const attendu = { durs, cairn, muet: "true", dedans: true, bords: 0, bouge: 0, trop: 0, coupes: [] };
    assert.deepEqual(await lu(), attendu, quoi);
    await page.emulateMedia({ reducedMotion: "reduce" }); assert.deepEqual(await lu(), attendu, `${quoi}, animations réduites`);
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    assert.deepEqual(await lu(), attendu, `${quoi}, texte à 200 %`);
    await finir(f);
  }
});
