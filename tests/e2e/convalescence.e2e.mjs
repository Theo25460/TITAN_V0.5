// « Une blessure ? » (lot K) : le Profil, l'accord, la ligne de l'Accueil et du village, « Tu reprends ? » après une séance, les Réglages. Serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { axe, demarrer, feuille, ouvrir, partie, plat, refermee } from "./_village.mjs";
demarrer();

const ilya = (n) => new Date(Date.now() - n * 86400000).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
async function pret(t, options) {
  const f = await ouvrir({ reglesDuSite: false, ...options });
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  return f;
}
const rangee = (page) => page.locator('[data-rangee="blessure"]');
/** Ce que le navigateur garde, sauf le serveur simulé : la date n'y est jamais, ni son nom. */
const garde = (page, date) => page.evaluate((date) => [localStorage, sessionStorage].flatMap((s) => Object.entries(s)).filter(([k]) => !k.startsWith("__")).filter(([k, v]) => /convalescence|blessure|soin/i.test(k + v) || (date && k.includes("soin"))).map(([k]) => k), date);

test("drapeau fermé : le Profil n'en parle pas, et rien n'est demandé", async (t) => {
  const { page } = await pret(t, { drapeau: false, chemin: "/profile" });
  await page.locator('[data-rangee="titan-plus"]').waitFor();
  assert.equal(await rangee(page).count(), 0);
  assert.match(plat(await page.locator('[data-rangee="personnaliser"]').innerText()), /crédits/);
  assert.equal(await page.evaluate(() => performance.getEntriesByType("resource").filter((r) => /convalescence|platre/.test(r.name)).length), 0);
});

test("du Profil : ce qui s'arrête est dit avant, un seul appui, puis « Je reprends » dit quand les pièces reviennent", async (t) => {
  const { page } = await pret(t, { chemin: "/profile" });
  await rangee(page).waitFor();
  const solde = page.locator('[data-rangee="personnaliser"]');
  await solde.getByText(/pièces/).waitFor();
  assert.doesNotMatch(await solde.innerText(), /crédits/, "village ouvert, une seule monnaie, un seul mot");
  await rangee(page).click();
  const f = feuille(page), texte = plat(await f.innerText());
  for (const phrase of ["Ton personnage enfile un plâtre, et le village veille sur toi.", "Pas d’attaque et pas de pièces, pendant cinq jours au moins.", "Si la douleur dure, vois un professionnel de santé.", "TITAN garde la date de début, et rien d’autre.", "C’est une information de santé. En appuyant, tu acceptes que TITAN garde cette date."]) assert.ok(texte.includes(phrase), phrase);
  assert.equal(await f.locator(".bt").count(), 1);
  await axe(page);
  assert.deepEqual(await page.evaluate(() => window.soinSrv.appels), [{}], "ouvrir la feuille n'écrit rien");
  await f.getByRole("button", { name: "D’accord, je me repose" }).click();
  await refermee(page);
  await page.locator(".toast").getByText("C’est noté. Repose-toi bien.").waitFor();
  await page.locator(".cv-ligne").getByText("Tu te reposes").waitFor();
  assert.deepEqual(await page.evaluate(() => window.soinSrv.appels), [{}, { p_on: true }]);
  // La semaine rejoint les semaines en pause ; la date et son nom ne vont nulle part sur l'appareil.
  assert.equal(await page.evaluate(() => window.TitanData.cadenceSettings().pauses.includes(window.TitanFormat.dateKey(window.TitanFormat.weekStart(new Date())))), true);
  assert.deepEqual(await garde(page), []);
  await page.locator(".cv-ligne").getByRole("button", { name: "Je reprends" }).click();
  await page.locator(".toast").getByText(/^Te revoilà\s! Tes pièces reviennent le (?:1er|\d{1,2})\s(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\.$/).waitFor();
  await page.locator(".cv-ligne").waitFor({ state: "detached" });
});

test("à 13 ou 14 ans, ou sans âge déclaré : « Une blessure ? » ne se propose pas, et le repos déjà commencé peut toujours finir", async (t) => {
  for (const age of ["13-14", undefined]) {
    const changerAussi = (data) => { data.authUser.user_metadata.age_band = age; };
    const { page } = await pret(t, { chemin: "/profile", changerAussi });
    await page.waitForFunction(() => window.soinSrv?.appels.length === 1 && window.TitanConvalescence?.ouvert());
    await page.locator('[data-rangee="titan-plus"]').waitFor();
    assert.equal(await rangee(page).count(), 0, String(age));
    await page.evaluate(() => window.TitanConvalescence.ouvrir());
    assert.equal(await page.locator("dialog[open]").count(), 0, "aucun autre chemin n'ouvre la feuille");
    const { page: repos } = await pret(t, { chemin: "/profile", soin: ilya(9), changerAussi });
    await repos.locator(".cv-ligne").getByRole("button", { name: "Je reprends" }).click();
    await repos.locator(".cv-ligne").waitFor({ state: "detached" });
    await rangee(repos).waitFor({ state: "detached" });
  }
});

test("sans réseau, rien ne change et l'écran le dit", async (t) => {
  const { page } = await pret(t, { chemin: "/profile" });
  await rangee(page).click();
  await page.evaluate(() => { window.soinSrv.mode = "echec"; });
  await feuille(page).getByRole("button", { name: "D’accord, je me repose" }).click();
  await page.getByText("Pas de réseau. Réessaie dans un moment.").waitFor();
  assert.equal(await feuille(page).getByRole("button", { name: "D’accord, je me repose" }).isEnabled(), true);
  assert.equal(await page.evaluate(() => window.TitanConvalescence.depuis()), null);
});

test("l'Accueil ne pousse plus au sport : ni but, ni séance proposée ; la ligne et un seul bouton pour reprendre", async (t) => {
  const { page } = await pret(t, { soin: ilya(9), chemin: "/aujourdhui", depart: await partie({ il_y_a: 12, actifs: [0, 2, 4, 7, 12] }) });
  const ligne = page.locator('[data-partie="soin"] .cv-ligne');
  await ligne.getByText("Tu te reposes").waitFor();
  assert.equal(await page.locator('#qg > :first-child [data-partie="soin"], #qg > [data-partie="soin"]:first-child').count(), 1, "tout en haut");
  const texte = plat(await page.locator("#qg").innerText());
  assert.doesNotMatch(texte, /sur \d|encore \d|que ta moyenne|Refaire|C’est quand/i);
  assert.equal(await page.locator('[data-partie="objectif"] > *, [data-partie="aujourdhui"] > *').count(), 0);
  await axe(page);
  assert.deepEqual(await garde(page), []);
  await ligne.getByRole("button", { name: "Je reprends" }).click();
  await page.locator(".toast").getByText("Te revoilà !", { exact: true }).waitFor();
  await ligne.waitFor({ state: "detached" });
});

test("après une séance : « Pas encore » ne change rien, « Oui, je reprends » met fin au repos", async (t) => {
  const { page } = await pret(t, { soin: ilya(9), chemin: "/aujourdhui" });
  await page.locator(".cv-ligne").waitFor();
  const noter = () => page.evaluate(() => window.dispatchEvent(new CustomEvent("titan:session-stored", { detail: { ownerId: window.state.user.id, logId: "essai" } })));
  await noter();
  await feuille(page).getByText("Ta séance est enregistrée. Si tu reprends, elle rapporte ses pièces.").waitFor();
  await feuille(page).getByRole("button", { name: "Pas encore" }).click();
  await refermee(page);
  assert.equal(await page.evaluate(() => window.soinSrv.appels.length), 1);
  await noter();
  await feuille(page).getByRole("button", { name: "Oui, je reprends" }).click();
  await page.locator(".cv-ligne").waitFor({ state: "detached" });
  assert.deepEqual(await page.evaluate(() => window.soinSrv.appels), [{}, { p_on: false }]);
});

test("avant cinq jours : la question et « Je reprends » disent la date, jamais que la séance rapporte ses pièces", async (t) => {
  const le = new Date(`${ilya(-3)}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }).replace(/^1 /, "1er ");
  const { page } = await pret(t, { soin: ilya(2), chemin: "/aujourdhui" });
  await page.locator(".cv-ligne").waitFor();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("titan:session-stored", { detail: { ownerId: window.state.user.id, logId: "essai" } })));
  await feuille(page).getByRole("button", { name: "Pas encore" }).waitFor();
  const dit = plat(await feuille(page).innerText());
  assert.ok(dit.includes(`Ta séance est enregistrée. Si tu reprends, tes pièces reviennent le ${le}.`), dit);
  assert.doesNotMatch(dit, /rapporte/);
  await feuille(page).getByRole("button", { name: "Pas encore" }).click();
  await refermee(page);
  await page.locator(".cv-ligne").getByRole("button", { name: "Je reprends" }).click();
  await page.waitForFunction((fin) => [...document.querySelectorAll(".toast")].some((e) => e.innerText.replace(/\s/g, " ").includes(fin)), `Te revoilà ! Tes pièces reviennent le ${le}.`);
});

test("le village dit la même chose et le même bouton y met fin", async (t) => {
  const f = await pret(t, { soin: ilya(3), liste: true, depart: await partie({ il_y_a: 6, actifs: [0, 2], gestes: [[3, { v: "pause" }]] }) }), { page } = f, geste = page.locator('.vi-geste[data-geste="reprendre"]');
  await geste.getByRole("heading", { name: "Tu te reposes" }).waitFor();
  await geste.getByRole("button", { name: "Je reprends" }).click();
  await geste.waitFor({ state: "detached" });
  await page.waitForFunction(() => window.TitanConvalescence.depuis() === null);
  assert.deepEqual((await f.serveur()).gestes.filter((g) => g.v !== "visite").at(-1), { v: "reprendre" });
});

test("les Réglages montrent la date gardée, et la retirer, c'est reprendre", async (t) => {
  const { page } = await pret(t, { soin: ilya(9), chemin: "/reglages#confidentialite" });
  const la = page.locator("[data-cv-ouvrir]");
  await la.getByText("Ma date de convalescence").waitFor();
  await la.click();
  await page.locator("dialog[open]").last().getByRole("button", { name: "Je reprends" }).click();
  await la.waitFor({ state: "detached" });
});
