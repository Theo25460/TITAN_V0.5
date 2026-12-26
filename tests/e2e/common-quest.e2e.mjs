// La quête commune de la semaine (V11-62, COM-B1), dans la feuille « Avec tout TITAN » : des totaux, sa part, jamais celle d'un autre.
// Aucune récompense promise. Derrière screens.commonquest. Réseau coupé, serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, envoye, fautes, feuille, nombre, ouvrir, plat, servi } from "./_communaute.mjs";
demarrer();
const QUETE = { id: "q1", title: "Mille minutes ensemble", detail: "90 minutes au plus par jour.", weekStart: "2026-12-21", endsAt: "2026-12-27T23:00:00Z", target: 1000, minutes: 400, members: 12, joined: false, mine: 0, state: "open" };
const serveur = ({ quete }) => {
  window.quete = quete;
  window.reponses = {
    titan_world_goal_v1: () => null,
    titan_common_quest_v1: () => window.quete,
    titan_common_quest_join_v1: ({ p_join }) => { if (window.refus) throw new Error("NOT_ELIGIBLE"); window.quete = { ...window.quete, joined: p_join, mine: p_join ? 25 : 0 }; return p_join; },
  };
};
const defis = (quete = QUETE, plus = {}) => servi("/social?vue=defis", { serveur, donnees: { quete }, changer: (d) => { d.rpc.titan_social_overview.expedition = null; }, ...plus });
const ouvre = async (page) => { await page.locator('[data-geste="communs"]').click(); await feuille(page).locator('[data-commun="quete"]').waitFor(); return feuille(page).locator('[data-commun="quete"]'); };

test("quête commune : des totaux, on y entre exprès, on ne voit que sa part ; aucune récompense promise", async () => {
  const { page, context, erreurs } = await defis();
  try {
    const bloc = await ouvre(page), texte = plat(await bloc.innerText());
    assert.match(texte, /12 personnes/); assert.doesNotMatch(texte, /Ta part/);
    assert.doesNotMatch(plat(await feuille(page).innerText()), /XP|crédit|récompense|gagne/i);
    const barre = bloc.getByRole("progressbar");
    assert.deepEqual([await barre.getAttribute("aria-valuenow"), await barre.getAttribute("aria-valuemax")], ["400", "1000"]);
    await bloc.getByRole("button", { name: `Rejoindre : ${QUETE.title}`, exact: true }).click();
    assert.deepEqual(await envoye(page, "titan_common_quest_join_v1"), { p_quest: "q1", p_join: true });
    await bloc.getByText("Ta part", { exact: false }).waitFor();
    assert.match(plat(await bloc.innerText()), /Ta part : 25 min/);
    assert.deepEqual(await fautes(page), []);
    await bloc.locator('[data-geste="commun-participer"][data-oui="false"]').click();
    assert.deepEqual(await envoye(page, "titan_common_quest_join_v1", 2), { p_quest: "q1", p_join: false });
    await bloc.getByText("Ta part", { exact: false }).waitFor({ state: "detached" });
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("quête commune : un but atteint et une semaine finie se disent ; un refus s'explique", async () => {
  const fait = await defis({ ...QUETE, minutes: 1200, state: "done", joined: true, mine: 60 });
  try {
    const bloc = await ouvre(fait.page), barre = bloc.getByRole("progressbar");
    assert.match(plat(await bloc.innerText()), /objectif atteint Atteint ensemble/);
    assert.equal(await barre.getAttribute("aria-valuenow"), await barre.getAttribute("aria-valuemax"), "la barre s'arrête au but");
  } finally { await fait.context.close(); }
  const fini = await defis({ ...QUETE, state: "closed" });
  try {
    const bloc = await ouvre(fini.page);
    assert.equal(await bloc.locator('[data-geste="commun-participer"]').count(), 0, "on n'entre plus une fois la semaine finie");
  } finally { await fini.context.close(); }
  const refus = await defis();
  try {
    await refus.page.evaluate(() => { window.refus = true; });
    await (await ouvre(refus.page)).locator('[data-geste="commun-participer"]').click();
    await refus.page.getByText(/un jour après/i).waitFor();
  } finally { await refus.context.close(); }
});

test("quête commune : rien quand le drapeau est fermé, sans compte, sans quête ou sans la fonction du serveur", async () => {
  for (const [quete, plus, lu] of [[QUETE, { drapeaux: { "screens.commonquest": false } }, 0], [null, {}, 1]]) {
    const { page, context } = await defis(quete, plus);
    try {
      await page.waitForTimeout(300);
      assert.equal(await page.locator('[data-geste="communs"]').count(), 0);
      assert.equal(await nombre(page, "titan_common_quest"), lu);
    } finally { await context.close(); }
  }
  const visiteur = await ouvrir(null, "/social?vue=defis");
  try { assert.equal(await visiteur.page.locator('[data-geste="communs"]').count(), 0); } finally { await visiteur.context.close(); }
  const absent = await servi("/social?vue=defis", { changer: (d) => { d.rpc.titan_social_overview.expedition = null; }, serveur: () => { const manque = () => { throw Object.assign(new Error("Could not find the function"), { code: "PGRST202" }); }; window.reponses = { titan_world_goal_v1: manque, titan_common_quest_v1: manque }; } });
  try { await absent.page.waitForTimeout(300); assert.equal(await absent.page.locator('[data-geste="communs"]').count(), 0); } finally { await absent.context.close(); }
});

test("quête commune : un but atteint se partage en image, sans nom tant qu'on ne l'a pas coché (COM-E1)", async () => {
  const { page, context, erreurs } = await defis({ ...QUETE, minutes: 1200, state: "done", joined: true, mine: 60 });
  try {
    await (await ouvre(page)).getByRole("button", { name: "Partager", exact: true }).click();
    const image = () => page.locator(".cd-preview img").getAttribute("src"), nom = page.locator("dialog[open] [data-name]");
    await page.waitForFunction(() => document.querySelector(".cd-preview img")?.getAttribute("src")?.startsWith("data:image/png"));
    const premiere = await image();
    assert.equal(await nom.isChecked(), false);
    await nom.check();
    await page.waitForFunction((avant) => { const s = document.querySelector(".cd-preview img")?.getAttribute("src"); return s && s !== avant && s.startsWith("data:image/png"); }, premiere);
    const code = page.locator("dialog[open] [data-qr]");
    if (await code.count()) assert.equal(await code.isChecked(), false);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
