// Mission N2 : trois séances types par famille de saisie. Le serveur reçoit exactement la même séance, que le drapeau soit fermé ou ouvert.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { bibliothequeSimulee, demarrer, ouvrir } from "./_modeles.mjs";
let s;
before(async () => { s = await demarrer(); });
after(async () => { await s?.fermer(); });

const VALEURS = { durH: "1", durM: "12", durS: "", distance: "9,4", meters: "1500", value: "14", elevation: "120", note: "Bonne séance", reps: "8", weight: "42,5", seconds: "40" };
/** Une séance simple comme elle se note : l'exercice, toutes les mesures visibles, le ressenti, puis « Enregistrer ». */
async function noter({ page, aller, serveur }, sport) {
  await aller(`/training?sport=${sport}`); await page.locator(".saisie").waitFor();
  if (await page.locator('[data-act="add-ex"]').count()) {
    await page.locator('[data-act="add-ex"]').click();
    // « Squat » et « Pompes » sont dans la liste d'avant et dans la bibliothèque : la première réponse porte ce nom exact.
    const nom = await page.evaluate(id => window.TitanSports.formOf(id) === "bodyweight" ? "Pompes" : "Squat", sport), rang = page.locator("dialog[open] [data-exercice]").filter({ has: page.locator(`.t-ligne:text-is("${nom}")`) });
    await page.locator("dialog[open] input[type=search]").fill(nom);
    await rang.first().click();
    await page.locator('[data-ex="0"]').waitFor();
    await page.waitForFunction(() => !document.querySelector("dialog[open]") && !history.state?.titanCouche);
  }
  // Toutes les mesures proposées s'ouvrent d'abord, dans l'ordre de l'écran.
  for (const id of await page.locator("[data-ajouter]").evaluateAll(l => l.map(e => e.dataset.ajouter).filter(Boolean))) {
    // R7 : la première donnée de santé demande l'accord ; ensuite, la question ne revient pas.
    const demande = await page.evaluate(x => window.TitanAccords.CHAMPS_SANTE.includes(x) && !window.TitanAccordsCompte.accordee(), id);
    await page.locator(`[data-ajouter="${id}"]`).click();
    if (demande) { await page.locator("dialog[open]").getByRole("button", { name: "J’accepte" }).click(); await page.locator(`[data-mesure="${id}"]`).waitFor(); await page.locator("dialog[open]").waitFor({ state: "detached" }); }
  }
  await page.evaluate(valeurs => {
    for (const c of document.querySelectorAll(".saisie [data-k]")) {
      const k = c.dataset.k, v = valeurs[k.split(".").pop()] ?? (c.inputMode === "text" ? "test" : "6");
      if (!c.checkVisibility() || c.type === "checkbox" || c.value === v) continue;
      c.value = v; c.dispatchEvent(new Event("input", { bubbles: true })); c.dispatchEvent(new Event("change", { bubbles: true }));
    }
    const plus = document.querySelector('.saisie [data-cote][data-pas="1"]'); if (plus) { plus.click(); document.querySelector('.saisie [data-cote][data-pas="1"]').click(); }
  }, VALEURS);
  const n = serveur.seances.length;
  await page.locator('[data-act="save"]').click();
  for (let i = 0; i < 100 && serveur.seances.length === n; i++) await new Promise(r => setTimeout(r, 40));
  assert.equal(serveur.seances.length, n + 1, `${sport} : ${await page.locator("#seance-status, [role=alert]").allInnerTexts().catch(() => "")}`);
  const { p_date: _, p_details: { client_event_id: __, performedAt: ___, ...details }, ...reste } = serveur.seances[n];
  return { ...reste, details };
}

test("trois séances types par famille : la même séance part, drapeau fermé ou ouvert", async () => {
  const cotes = await Promise.all([false, true].map(async drapeau => ({ ...await ouvrir(s, { nom: "coach", drapeau, serveur: bibliothequeSimulee() }), drapeau })));
  try {
    await cotes[0].aller("/training"); await cotes[0].page.locator("[data-pick-title]").waitFor();
    const familles = await cotes[0].page.evaluate(() => { const g = {}; for (const x of window.TitanSports.all()) (g[`${x.family}, ${x.form}`] ||= []).push(x.id); return Object.entries(g).map(([nom, ids]) => [nom, [ids[0], ids[Math.floor(ids.length / 2)], ids.at(-1)]]); });
    assert.equal(familles.length, 10, familles.map(f => f[0]).join(" ; "));
    const sports = familles.flatMap(([nom, ids]) => ids.map(id => [nom, id]));
    const [ferme, ouvert] = await Promise.all(cotes.map(async c => { const l = []; for (const [, id] of sports) l.push(await noter(c, id)); return l; }));
    for (const [i, [nom, id]] of sports.entries()) { assert.deepEqual(ouvert[i], ferme[i], `${nom} : ${id}`); assert.equal(ouvert[i].details.structure, undefined, `${id} : rien de structuré sans modèle`); }
    assert.ok(ferme.some(x => Number(x.details.extras?.avg_hr) > 0), "la fréquence cardiaque acceptée part avec la séance");
    for (const c of cotes) assert.deepEqual(c.erreurs, []);
  } finally { await Promise.all(cotes.map(c => c.context.close())); }
});

test("les outils arrivent un fichier après l'autre : « Ajouter un exercice » ouvre une liste à tout moment", async () => {
  const { page, context, aller, erreurs } = await ouvrir(s, { nom: "coach", drapeau: true, serveur: bibliothequeSimulee() });
  let lacher; const retenu = new Promise(ok => { lacher = ok; });
  try {
    // La saisie structurée est là, la liste d'exercices pas encore : c'est l'instant où le toucher se perdait.
    await context.route(url => url.pathname === "/js/app/choix-exercice.js", async route => { await retenu; await route.continue(); });
    await aller("/training?sport=powerlifting"); await page.locator(".saisie").waitFor();
    await page.waitForFunction(() => window.TitanSaisieStructure && !window.TitanChoixExercice);
    await page.locator('[data-act="add-ex"]').click();
    await page.locator("dialog[open] input[type=search]").fill("Squat");
    await page.locator("dialog[open] [data-exercice]").first().click();
    await page.locator('[data-ex="0"]').waitFor(); await page.waitForFunction(() => !document.querySelector("dialog[open]") && !history.state?.titanCouche);
    lacher(); await page.waitForFunction(() => window.TitanChoixExercice && window.TitanMesModeles);
    assert.equal(await page.locator("[data-ex]").count(), 1, "l'exercice choisi reste quand la suite arrive");
    await page.locator('[data-act="add-ex"]').click(); await page.locator("dialog[open] [data-filtres]").waitFor();
    assert.deepEqual(erreurs, []);
  } finally { lacher(); await context.close(); }
});
