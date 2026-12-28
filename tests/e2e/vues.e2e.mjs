// L3 : Mes vues, gardées depuis Comparer ou Bilan. Réponses du serveur simulé, réseau coupé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, feuille, ouvrir, plat, tenirServeur } from "./_progres.mjs";
demarrer();
const ecrits = (page) => page.evaluate(() => window.srv.appels.filter(([n]) => n === "titan_mutate_analysis_view").map(([, p]) => p));
const calcule = async (page) => { await page.locator("dialog[open] [data-titre]").waitFor(); await page.locator('dialog[open] [data-corps][aria-busy="false"]').waitFor(); };
const comparer = async (page) => { await page.locator("[data-comparer]").click(); await calcule(page); };
async function garder(page, nom) {
  await feuille(page).getByRole("button", { name: "Garder cette vue" }).click();
  const f = feuille(page), champ = f.getByLabel("Nom de la vue");
  if (nom !== undefined) await champ.fill(nom);
  return { f, champ, envoyer: () => f.getByRole("button", { name: "Garder", exact: true }).click() };
}

test("garder, retrouver, rouvrir : la vue rend ses réglages et recalcule", async () => {
  const { page, context, erreurs } = await ouvrir("abonne", "/stats?sport=running");
  try {
    await tenirServeur(page, "compare_periods|practice_report|analysis_view");
    await comparer(page);
    assert.equal(await feuille(page).locator("[data-mes-vues]").count(), 0, "aucune vue : aucune entrée");
    const g = await garder(page);
    assert.equal(plat(await g.champ.inputValue()), "4 semaines, course", "un nom est déjà proposé");
    await g.champ.fill("Ma forme");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector('dialog[open] [data-dit]')?.textContent.startsWith("Vue gardée"));
    assert.equal(plat(await feuille(page).locator("[data-mes-vues]").innerText()), "Mes vues 1", "l'entrée apparaît à la place du bouton");
    assert.equal(await feuille(page).locator("[data-garder]").count(), 0, "ce réglage est déjà gardé");
    assert.equal((await ecrits(page)).length, 1);
    const [p] = await ecrits(page);
    assert.deepEqual({ ...p, p_id: "" }, { p_action: "save", p_id: "", p_expected_revision: 0, p_name: "Ma forme", p_kind: "comparison", p_options: { weeks: 4, sport: "running" } });
    // Autre réglage, puis la vue.
    await feuille(page).locator('[data-choisir="semaines"]').click();
    await feuille(page).getByRole("radio", { name: "26 semaines" }).click();
    await calcule(page);
    await feuille(page).locator("[data-mes-vues]").click();
    await feuille(page).getByRole("button", { name: /^Ma forme/ }).click();
    await page.waitForFunction(() => window.srv.appels.filter(([n]) => n === "titan_compare_periods").at(-1)[1].p_weeks === 4);
    await calcule(page);
    assert.equal(plat(await feuille(page).locator('[data-choisir="semaines"]').innerText()), "4 semaines");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("renommer et supprimer : l'erreur sous le champ, la question avant d'effacer, le focus à sa place", async () => {
  const { page, context, erreurs } = await ouvrir("abonne", "/stats");
  try {
    await tenirServeur(page, "analysis_view");
    await comparer(page);
    const seule = () => page.waitForFunction(() => document.querySelectorAll("dialog[open]").length === 1);
    let g = await garder(page, "Un"); await g.envoyer(); await seule();
    await page.waitForFunction(() => !document.querySelector("[data-garder]"));
    // Ce réglage est gardé : le bouton revient avec un autre.
    await feuille(page).locator('[data-choisir="semaines"]').click();
    await feuille(page).getByRole("radio", { name: "12 semaines" }).click();
    await calcule(page);
    g = await garder(page, "Deux"); await g.envoyer(); await seule();
    await feuille(page).locator("[data-mes-vues]").click();
    assert.equal(await feuille(page).locator("[data-vue]").count(), 2);
    await feuille(page).getByRole("button", { name: "Options de Un" }).click();
    await feuille(page).getByRole("button", { name: "Renommer" }).click();
    const champ = feuille(page).getByLabel("Nom de la vue");
    assert.equal(await champ.inputValue(), "Un");
    await champ.fill("   ");
    await page.keyboard.press("Enter");
    assert.equal(await champ.getAttribute("aria-invalid"), "true");
    assert.match(plat(await page.locator(`#${(await champ.getAttribute("aria-describedby")).split(" ").at(-1)}`).innerText()), /40/);
    assert.equal(await champ.evaluate((e) => e === document.activeElement), true);
    await champ.fill("Deux");
    assert.equal(await champ.getAttribute("aria-invalid"), null, "la phrase disparaît dès qu'on corrige");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector("dialog[open]:last-of-type input")?.getAttribute("aria-invalid") === "true");
    assert.match(plat(await feuille(page).innerText()), /Ce nom est déjà pris/);
    await champ.fill("Trois");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelectorAll("dialog[open]").length === 2);
    const trois = feuille(page).getByRole("button", { name: /^Trois/ });
    await trois.waitFor();
    assert.equal((await ecrits(page)).at(-1).p_expected_revision, 1);

    await feuille(page).getByRole("button", { name: "Options de Trois" }).click();
    await feuille(page).getByRole("button", { name: "Supprimer" }).click();
    await page.getByRole("heading", { name: "Supprimer « Trois » ?" }).waitFor();
    await feuille(page).getByRole("button", { name: "Annuler" }).click();
    assert.equal((await ecrits(page)).filter((p) => p.p_action === "delete").length, 0);
    await page.waitForFunction(() => document.querySelectorAll("dialog[open]").length === 2);
    await feuille(page).getByRole("button", { name: "Options de Trois" }).click();
    await feuille(page).getByRole("button", { name: "Supprimer" }).click();
    await feuille(page).getByRole("button", { name: "Supprimer la vue" }).click();
    await page.waitForFunction(() => document.querySelectorAll("dialog[open]").length === 2 && document.querySelectorAll("[data-vue]").length === 1);
    assert.equal(await page.evaluate(() => document.activeElement?.closest("dialog[open]") !== null && document.activeElement !== document.body), true);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une réponse perdue : le nom reste, et réessayer ne fait pas deux vues", async () => {
  const { page, context } = await ouvrir("abonne", "/stats");
  try {
    await tenirServeur(page, "analysis_view");
    await comparer(page);
    const g = await garder(page, "Hiver");
    await page.evaluate(() => { window.srv.perdre = true; });
    await g.envoyer();
    await g.f.getByRole("alert").getByText(/Réessaie/).waitFor();
    assert.equal(await g.champ.inputValue(), "Hiver");
    await page.evaluate(() => { window.srv.perdre = false; });
    await g.envoyer();
    await page.waitForFunction(() => document.querySelectorAll("dialog[open]").length === 1);
    const [a, b] = await ecrits(page);
    assert.equal(a.p_id, b.p_id);
    await feuille(page).locator("[data-mes-vues]").click();
    assert.equal(await feuille(page).locator("[data-vue]").count(), 1);
  } finally { await context.close(); }
});

test("dix vues au plus ; une vue changée ailleurs se relit avant d'être touchée", async () => {
  const { page, context } = await ouvrir("abonne", "/stats");
  try {
    await tenirServeur(page, "analysis_view");
    await page.evaluate(async () => { for (let i = 0; i < 10; i++) await window.titanClient.rpc("titan_mutate_analysis_view", { p_action: "save", p_id: crypto.randomUUID(), p_expected_revision: 0, p_name: `Vue ${i}`, p_kind: "report", p_options: { period: "month", offset: 0 } }); });
    await comparer(page);
    const g = await garder(page, "Onzième"); await g.envoyer();
    await g.f.getByText(/Dix vues au plus/).waitFor();
    await g.f.getByRole("button", { name: "Fermer" }).click();
    await feuille(page).locator("[data-mes-vues]").click();
    await page.evaluate(() => { window.srv.erreur = null; window.srv.changer = null; const vrai = window.titanClient.rpc; let une = true; window.titanClient.rpc = (n, p) => (une && n === "titan_mutate_analysis_view" ? (une = false, Promise.resolve({ data: null, error: { code: "PT409", message: "VIEW_VERSION_CONFLICT" } })) : vrai(n, p)); });
    await feuille(page).getByRole("button", { name: "Options de Vue 3" }).click();
    await feuille(page).getByRole("button", { name: "Supprimer" }).click();
    await feuille(page).getByRole("button", { name: "Supprimer la vue" }).click();
    await page.locator(".messages .toast").getByText(/changé ailleurs/).waitFor();
    assert.equal(await page.locator("[data-vue]").count(), 10, "la liste relue est à jour");
  } finally { await context.close(); }
});

test("après TITAN+, les vues gardées se lisent et se suppriment encore", async () => {
  const { page, context } = await ouvrir("abonne", "/stats");
  try {
    await tenirServeur(page, "analysis_view|compare_periods");
    await page.evaluate(async () => {
      await window.titanClient.rpc("titan_mutate_analysis_view", { p_action: "save", p_id: crypto.randomUUID(), p_expected_revision: 0, p_name: "Avant", p_kind: "report", p_options: { period: "month", offset: 0 } });
      window.srv.changer = (d, nom) => (nom === "titan_mutate_analysis_view" ? d : nom === "titan_compare_periods" ? { version: 1, owner: d.owner, available: false, reason: "premium_required" } : { ...d, available: false, reason: "premium_required" });
    });
    await page.locator("[data-comparer]").click();
    // F38 : ses 4 semaines restent ; 12 semaines mènent à l'offre.
    await feuille(page).locator("table.comparaison").waitFor();
    assert.equal(await feuille(page).locator("[data-garder]").count(), 0);
    await feuille(page).locator('[data-choisir="semaines"]').click();
    await feuille(page).getByRole("radio", { name: "12 semaines" }).click();
    await feuille(page).getByRole("link", { name: "Voir TITAN+" }).waitFor();
    await feuille(page).locator("[data-mes-vues]").click();
    assert.equal(await feuille(page).getByRole("button", { name: /^Avant/ }).count(), 0, "elle ne s'ouvre plus");
    assert.match(plat(await feuille(page).innerText()), /Avant/);
    await feuille(page).getByRole("button", { name: "Options de Avant" }).click();
    assert.equal(await feuille(page).getByRole("button", { name: "Renommer" }).count(), 0);
    await feuille(page).getByRole("button", { name: "Supprimer" }).click();
    await feuille(page).getByRole("button", { name: "Supprimer la vue" }).click();
    await page.waitForFunction(() => document.querySelectorAll("[data-vue]").length === 0);
    assert.equal((await ecrits(page)).at(-1).p_action, "delete");
  } finally { await context.close(); }
});

test("l'ancienne adresse #vues ouvre Mes vues", async () => {
  const { page, context } = await ouvrir("abonne", "/stats#vues");
  try { await feuille(page).getByText("Tu n’as gardé aucune vue").waitFor(); } finally { await context.close(); }
});

test("un seul envoi à la fois ; changer de compte ferme tout et ignore la réponse", async () => {
  const { page, context, erreurs } = await ouvrir("abonne", "/stats");
  try {
    await tenirServeur(page, "mutate_analysis_view");
    await comparer(page);
    const g = await garder(page, "Lente");
    await page.evaluate(() => { window.srv.tenir = true; });
    await g.champ.focus();
    await page.keyboard.press("Enter"); await page.keyboard.press("Enter");
    await g.f.getByRole("button", { name: "Garder", exact: true }).click({ force: true });
    assert.deepEqual((await ecrits(page)).map((p) => p.p_name), ["Lente"]);
    await page.keyboard.press("Escape");
    assert.equal(await g.champ.inputValue(), "Lente", "la feuille reste pendant l'envoi");
    await page.evaluate(() => { window.titanAccountTransition = { active: true, epoch: (window.titanAccountTransition?.epoch || 0) + 1 }; window.dispatchEvent(new Event("titan:account-changing")); window.srv.sorties[0](); });
    await page.locator("dialog[open]").waitFor({ state: "detached" });
    assert.equal(await page.locator(".toast").count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une liste qui se contredit n'est pas montrée ; « Réessayer » la redemande", async () => {
  const { page, context } = await ouvrir("abonne", "/stats");
  try {
    await tenirServeur(page, "titan_analysis_views");
    await page.evaluate(() => { window.srv.changer = (d) => ({ ...d, count: 3 }); window.TitanVues.ouvrir(); });
    await feuille(page).getByText("Tes vues ne sont pas arrivées").waitFor();
    await page.evaluate(() => { window.srv.changer = null; });
    await feuille(page).getByRole("button", { name: "Réessayer" }).click();
    await feuille(page).getByText("Tu n’as gardé aucune vue").waitFor();
  } finally { await context.close(); }
});

test("sans TITAN+ ni vue gardée, l'écran montre l'offre, pas un conseil impossible à suivre", async () => {
  const { page, context } = await ouvrir("regulier", "/stats#vues");
  try {
    await feuille(page).getByRole("link", { name: "Voir TITAN+" }).waitFor();
    assert.doesNotMatch(plat(await feuille(page).innerText()), /Garde un réglage/);
    const ecart = await feuille(page).evaluate((d) => d.querySelector("[data-liste] a").getBoundingClientRect().top - d.querySelector("[data-liste] p").getBoundingClientRect().bottom);
    assert.ok(ecart >= 16, `la phrase et le bouton ne se touchent pas (${ecart} px)`);
  } finally { await context.close(); }
});
