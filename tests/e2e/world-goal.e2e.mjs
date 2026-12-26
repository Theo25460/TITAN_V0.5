// L'objectif collectif (V11-70, COM-B5), dans la feuille « Avec tout TITAN » : on y entre exprès, on n'y voit que des totaux et sa part.
// Aucune récompense n'est promise. Derrière screens.worldgoal. Réseau coupé, serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, envoye, fautes, fermee, feuille, nombre, ouvrir, plat, servi } from "./_communaute.mjs";
demarrer();
const BUT = { id: "g1", title: "Quarante mille minutes ensemble", detail: "Tous les sports comptent.", startsOn: "2026-12-01", endsOn: "2026-12-31", levels: [5000, 15000, 40000], minutes: 2000, members: 30, joined: false, mine: 0, level: 0, state: "open" };
const serveur = ({ but }) => {
  window.but = but;
  window.reponses = {
    titan_common_quest_v1: () => null,
    titan_world_goal_v1: () => window.but,
    titan_world_goal_join_v1: ({ p_join }) => { if (window.refus) throw new Error("NOT_ELIGIBLE"); window.but = { ...window.but, joined: p_join, mine: p_join ? 25 : 0 }; return p_join; },
  };
};
const defis = (but = BUT, plus = {}) => servi("/social?vue=defis", { serveur, donnees: { but }, changer: (d) => { d.rpc.titan_social_overview.expedition = null; }, ...plus });
const ouvre = async (page) => { await page.locator('[data-geste="communs"]').click(); await feuille(page).locator('[data-commun="objectif"]').waitFor(); return feuille(page).locator('[data-commun="objectif"]'); };

test("objectif collectif : totaux et paliers, on y entre exprès, on ne voit que sa part ; aucune récompense promise", async () => {
  const { page, context, erreurs } = await defis();
  try {
    assert.match(plat(await page.locator('[data-geste="communs"]').innerText()), /30 personnes/);
    const bloc = await ouvre(page);
    const texte = plat(await bloc.innerText());
    assert.match(texte, /30 personnes, un tiers du chemin/); assert.match(texte, /Jusqu’au 31 décembre/);
    assert.doesNotMatch(texte, /Ta part/); assert.doesNotMatch(plat(await feuille(page).innerText()), /XP|crédit|récompense|gagne/i);
    const barre = bloc.getByRole("progressbar");
    assert.deepEqual([await barre.getAttribute("aria-valuenow"), await barre.getAttribute("aria-valuemax")], ["2000", "5000"], "le prochain palier est le but");
    await bloc.getByRole("button", { name: `Rejoindre : ${BUT.title}`, exact: true }).click();
    assert.deepEqual(await envoye(page, "titan_world_goal_join_v1"), { p_goal: "g1", p_join: true });
    await bloc.getByText("Ta part", { exact: false }).waitFor();
    assert.match(plat(await bloc.innerText()), /Ta part : 25 min/);
    assert.deepEqual(await fautes(page), []);
    await bloc.locator('[data-geste="commun-participer"][data-oui="false"]').click();
    assert.deepEqual(await envoye(page, "titan_world_goal_join_v1", 2), { p_goal: "g1", p_join: false });
    await bloc.getByText("Ta part", { exact: false }).waitFor({ state: "detached" });
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("objectif collectif : un palier atteint se dit et se partage sans nom ; un refus s'explique", async () => {
  const atteint = await defis({ ...BUT, minutes: 16000, level: 2, joined: true, mine: 60 });
  try {
    const bloc = await ouvre(atteint.page);
    assert.match(plat(await bloc.innerText()), /Deuxième palier atteint/i);
    assert.equal(await bloc.getByRole("progressbar").getAttribute("aria-valuemax"), "40000", "la barre va vers le troisième palier");
    await bloc.getByRole("button", { name: "Partager", exact: true }).click();
    await atteint.page.waitForFunction(() => document.querySelector(".cd-preview img")?.getAttribute("src")?.startsWith("data:image/png"));
    const nom = atteint.page.locator("dialog[open] [data-name]");
    if (await nom.count()) assert.equal(await nom.isChecked(), false);
  } finally { await atteint.context.close(); }
  const refus = await defis();
  try {
    await refus.page.evaluate(() => { window.refus = true; });
    const bloc = await ouvre(refus.page);
    await bloc.locator('[data-geste="commun-participer"]').click();
    await refus.page.getByText(/un jour après/i).waitFor();
    assert.equal(await bloc.locator('[data-geste="commun-participer"][data-oui="true"]').count(), 1);
    await refus.page.keyboard.press("Escape"); await fermee(refus.page);
  } finally { await refus.context.close(); }
});

test("objectif collectif : rien quand le drapeau est fermé, sans compte, sans objectif ou sans la fonction du serveur", async () => {
  for (const [but, plus, lu] of [[BUT, { drapeaux: { "screens.worldgoal": false } }, 0], [null, {}, 1]]) {
    const { page, context, erreurs } = await defis(but, plus);
    try {
      await page.waitForTimeout(300);
      assert.equal(await page.locator('[data-geste="communs"]').count(), 0);
      assert.equal(await nombre(page, "titan_world_goal"), lu);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
  const visiteur = await ouvrir(null, "/social?vue=defis");
  try { assert.equal(await visiteur.page.locator('[data-geste="communs"]').count(), 0); } finally { await visiteur.context.close(); }
  const absent = await servi("/social?vue=defis", { changer: (d) => { d.rpc.titan_social_overview.expedition = null; }, serveur: () => { const manque = () => { throw Object.assign(new Error("Could not find the function"), { code: "PGRST202" }); }; window.reponses = { titan_world_goal_v1: manque, titan_common_quest_v1: manque }; } });
  try { await absent.page.waitForTimeout(300); assert.equal(await absent.page.locator('[data-geste="communs"]').count(), 0); } finally { await absent.context.close(); }
});
