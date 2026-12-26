// Mission N2 : la séance structurée, les modèles et la bibliothèque, du premier modèle à la séance reprise après une fermeture.
// Un serveur simulé garde les modèles et les séances ; aucun hôte externe n'est joint.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { axe } from "./_aventure.mjs";
import { FEUILLE, SQUAT, TRIATHLON, bibliothequeSimulee, demarrer, ouvrir, plat } from "./_modeles.mjs";
let s;
before(async () => { s = await demarrer(); });
after(async () => { await s?.fermer(); });

const garni = () => { const serveur = bibliothequeSimulee(); serveur.templates.push(structuredClone(SQUAT), structuredClone(TRIATHLON)); return serveur; };
const feuille = page => page.locator(FEUILLE).last();
const bouton = (page, name) => feuille(page).getByRole("button", { name, exact: typeof name === "string" });
const commencer = async (page, titre) => { await feuille(page).locator("[data-m]").filter({ hasText: titre }).click(); await bouton(page, "Commencer").click(); await page.locator(".saisie").waitFor(); };
const serie = (page, i, j, champ) => page.locator(`[data-i="${i}"][data-j="${j}"] [data-serie="${champ}"]`);
const fermees = page => page.waitForFunction(() => !document.querySelector("dialog[open]") && !history.state?.titanCouche);
const recue = async (serveur, n = 1) => { for (let i = 0; i < 80 && serveur.seances.length < n; i++) await new Promise(r => setTimeout(r, 50)); assert.equal(serveur.seances.length, n); return serveur.seances[n - 1]; };

test("créer un modèle, l'ouvrir, le noter 8, 8 et 6 : 22 répétitions, 1 320 kg, et le prévu gardé à côté du fait", async () => {
  const serveur = bibliothequeSimulee(), { page, context, aller, erreurs } = await ouvrir(s, { serveur });
  try {
    await aller("/training?vue=modeles");
    await bouton(page, "Créer un modèle").click();
    await feuille(page).locator('[role="searchbox"], input[type="search"]').first().fill("musculation");
    await feuille(page).locator('[data-sport="muscu_gym"]').first().click();
    await page.locator("#e-titre").fill("Jambes");
    await bouton(page, "Ajouter un exercice").click();
    await feuille(page).locator("input").first().fill("squat");
    await feuille(page).locator("[data-exercice]").filter({ hasText: /^Squat\s*(?:Jambes|$)/ }).first().click();
    await page.locator("#e-0-0-series").waitFor();
    // Une cible oubliée se demande : l'exercice ne disparaît jamais du modèle en silence.
    await bouton(page, "Garder le modèle").click();
    assert.match(plat(await feuille(page).locator("[data-erreur]").innerText()), /squat/i);
    await page.locator("#e-0-0-reps").fill("8");
    await page.locator("#e-0-0-kg").fill("60");
    await axe(page, "l'éditeur");
    await bouton(page, "Garder le modèle").click();
    await bouton(page, "Commencer").waitFor();
    assert.equal(serveur.templates.length, 1);
    await bouton(page, "Commencer").click();
    await page.locator(".saisie").waitFor(); await fermees(page);

    assert.equal(await serie(page, 0, 0, "repetitions").inputValue(), "", "rien n'est rempli d'avance");
    assert.equal(await serie(page, 0, 0, "repetitions").getAttribute("placeholder"), "8");
    assert.match(plat(await page.locator(".serie.h").innerText()), /Prévu/i);
    for (const [j, reps] of [8, 8, 6].entries()) { await serie(page, 0, j, "charge").fill("60"); await serie(page, 0, j, "repetitions").fill(String(reps)); }
    await page.locator('[data-k="durM"]').first().fill("40");
    await page.locator('[data-act="save"]').click();
    const envoi = await recue(serveur), ex = envoi.p_details.exercises[0];
    assert.deepEqual([ex.totalReps, ex.volume, envoi.p_val, envoi.p_unit], [22, 1320, 1320, "kg"]);
    const [bloc] = envoi.p_details.structure.parts[0].blocks;
    assert.deepEqual(bloc.sets.map(x => [x.plan.reps, x.done.reps]), [[8, 8], [8, 8], [8, 6]]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("réseau coupé pendant l'enregistrement : la séance et le modèle restent sur l'appareil, puis partent une seule fois", async () => {
  const serveur = garni(), { page, context, aller, erreurs } = await ouvrir(s, { serveur });
  try {
    await aller("/training?vue=modeles");
    await feuille(page).locator("[data-m]").filter({ hasText: "Bas du corps" }).waitFor();
    serveur.coupee = true; await context.setOffline(true);
    await feuille(page).locator("[data-m]").filter({ hasText: "Bas du corps" }).click();
    await bouton(page, "Dupliquer").click();
    await page.waitForFunction(() => window.TitanBibliotheque.etat().templates.length === 3);
    assert.equal(serveur.templates.length, 2, "rien n'est parti");
    await page.keyboard.press("Escape"); await feuille(page).locator("[data-m]").first().waitFor();
    assert.match(plat(await feuille(page).innerText()), /pas encore|appareil/i, "la copie dit qu'elle attend");
    await commencer(page, /^\s*Bas du corps\s*(?!.*copie)/); await fermees(page);
    for (const j of [0, 1, 2]) { await serie(page, 0, j, "charge").fill("60"); await serie(page, 0, j, "repetitions").fill("8"); }
    await page.locator('[data-k="durM"]').first().fill("30");
    await page.locator('[data-act="save"]').click();
    await page.waitForFunction(() => window.TitanQueue.list().length === 1);
    assert.equal(serveur.seances.length, 0);
    serveur.coupee = false; await context.setOffline(false);
    await page.waitForFunction(() => window.TitanQueue.list().length === 0, null, { timeout: 15000 });
    await recue(serveur);
    await page.evaluate(() => Promise.all([window.flushPendingTrainingLogs(), window.TitanBibliotheque.accorder()]));
    assert.equal(serveur.seances.length, 1, "jamais deux fois");
    assert.equal(serveur.templates.length, 3);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("l'application fermée à chaque étape : la saisie revient telle quelle, prévu, séries cochées et remplacement compris", async () => {
  const serveur = garni(), { page, context, aller, erreurs } = await ouvrir(s, { serveur });
  const rouvrir = async () => { await page.waitForFunction(() => Object.keys(localStorage).some(k => /session_draft|draft/i.test(k) && localStorage[k].includes("muscu_gym"))); await aller("/training?sport=muscu_gym"); await page.locator(".serie").first().waitFor(); };
  try {
    await aller("/training?vue=modeles"); await commencer(page, "Bas du corps"); await fermees(page);
    await serie(page, 0, 0, "charge").fill("60"); await serie(page, 0, 0, "repetitions").fill("8");
    await rouvrir();
    assert.equal(await serie(page, 0, 0, "repetitions").inputValue(), "8");
    assert.equal(await serie(page, 0, 1, "repetitions").getAttribute("placeholder"), "8", "les cibles sont encore là");
    // Remplacer après une série : ce qui est fait reste au squat, la suite passe à la presse, pour aujourd'hui seulement.
    await page.locator('[data-act="options-ex"][data-i="0"]').click();
    await bouton(page, "Remplacer").click();
    await feuille(page).locator("input").first().fill("presse à cuisses");
    await feuille(page).locator("[data-exercice]").filter({ hasText: "Presse à cuisses" }).first().click();
    await feuille(page).locator('[data-choix="jour"]').click();
    await page.locator(".ex h2").filter({ hasText: "Presse à cuisses" }).waitFor(); await fermees(page);
    await rouvrir();
    assert.match(plat(await page.locator(".saisie").innerText()), /Squat.*Presse à cuisses/);
    const presse = Number(await page.locator(".ex").filter({ hasText: "Presse à cuisses" }).getAttribute("data-ex"));
    assert.equal(await page.locator(`[data-i="${presse}"] [data-serie="repetitions"]`).count(), 2, "les deux séries qui restaient");
    for (const j of [0, 1]) { await serie(page, presse, j, "charge").fill("100"); await serie(page, presse, j, "repetitions").fill("8"); }
    await page.locator('[data-k="durM"]').first().fill("35");
    await page.locator('[data-act="save"]').click();
    const { structure, exercises } = (await recue(serveur)).p_details;
    assert.deepEqual(exercises.slice(0, 2).map(x => [x.name, x.sets]), [["Squat", 1], ["Presse à cuisses", 2]]);
    assert.equal(structure.parts[0].blocks.find(b => b.name === "Presse à cuisses").swap, "Squat", "le remplacement du jour est écrit");
    assert.equal(serveur.templates.find(x => x.id === SQUAT.id).structure.parts[0].blocks[0].name, "Squat", "le modèle n'a pas changé");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("triathlon : trois sports, deux transitions, une seule ligne au journal et un jour actif ; le total ne compte rien deux fois", async () => {
  const serveur = garni(), { page, context, aller, erreurs } = await ouvrir(s, { serveur });
  try {
    await aller("/training?vue=modeles"); await commencer(page, "Triathlon court"); await fermees(page);
    const avant = await page.evaluate(() => window.state.history.length);
    assert.equal(await page.locator(".partie").count(), 5);
    for (let n = await page.locator('[data-act="comme-prevu"]').count(); n > 0; n--) await page.locator('[data-act="comme-prevu"]').first().click();
    assert.equal(await page.locator("[data-rappel]").count(), 3);
    for (const k of [1, 3]) await page.locator(`[data-k="parties.${k}.durM"]`).fill("2");
    assert.match(plat(await page.locator("[data-total-parties]").innerText()), /25,75 km, 1 h 23|25,8 km, 1 h 23/);
    await axe(page, "la séance combinée");
    await page.locator('[data-act="save"]').click();
    const envoi = await recue(serveur), { p_sport, p_details } = envoi;
    assert.equal(p_sport, "triathlon");
    assert.equal(p_details.structure.parts.length, 5);
    assert.equal(await page.evaluate(() => window.state.history.length), avant + 1, "une ligne");
    const lus = await page.evaluate(() => { const l = [...window.state.history].sort((a, b) => new Date(b.created_at || b.date) - new Date(a.created_at || a.date))[0], S = window.TitanStructure; return { natation: S.duSport([l], "swimming").length, course: S.duSport([l], "running").map(x => x.val), minutes: S.partager([l]).reduce((n, x) => n + x.details.duration, 0) }; });
    assert.deepEqual(lus, { natation: 1, course: [5], minutes: 83 });
    assert.deepEqual(erreurs, []);
    // Sur un autre appareil : une ligne au journal, et la page de la séance dit chaque sport, prévu et fait.
    const id = p_details.client_event_id, ailleurs = await ouvrir(s, { serveur, preparer: data => { data.history.unshift({ ...data.history[0], id, client_event_id: id, sport: p_sport, category: envoi.p_category, val: envoi.p_val, unit: envoi.p_unit, date: envoi.p_date, details: p_details, created_at: new Date().toISOString() }); } });
    try {
      await ailleurs.aller("/journal");
      const lignes = ailleurs.page.locator("main a, main button").filter({ hasText: /Triathlon/ });
      await lignes.first().waitFor(); assert.equal(await lignes.count(), 1);
      await lignes.first().click();
      await ailleurs.page.locator("[data-garder-modele]").waitFor();
      assert.match(plat(await ailleurs.page.locator(`${FEUILLE}, main`).last().innerText()), /Natation.*Cyclisme sur route.*Course à pied/);
      assert.deepEqual(ailleurs.erreurs, []);
    } finally { await ailleurs.context.close(); }
  } finally { await context.close(); }
});

test("course puis musculation : le titre dit les deux sports, la ligne du journal est en minutes", async () => {
  const serveur = bibliothequeSimulee(), { page, context, aller, erreurs } = await ouvrir(s, { serveur });
  try {
    await aller("/training?sport=running");
    await page.locator('[data-k="distance"]').fill("8"); await page.locator('[data-k="durM"]').fill("45");
    await page.locator('[data-ajouter=""]').click(); await feuille(page).getByText("Ajouter un sport").click();
    await feuille(page).locator("input[type=search]").fill("musculation"); await feuille(page).locator('[data-sport="muscu_gym"]').first().click();
    await page.locator(".parties").waitFor(); await fermees(page);
    assert.match(plat(await page.locator("h1").first().innerText()), /^Course à pied, Musculation en salle$/);
    assert.equal(await page.inputValue('[data-k="parties.0.distance"]'), "8", "ce qui était tapé reste");
    // Chaque sport a sa durée : l'oubli se dit au bon endroit, avec le clavier dedans.
    await page.locator('[data-act="save"]').click();
    await page.waitForFunction(() => document.activeElement?.dataset?.k === "parties.1.durM");
    assert.equal(serveur.seances.length, 0);
    await page.locator('[data-k="parties.1.durM"]').fill("30"); await page.locator('[data-act="save"]').click();
    const e = await recue(serveur);
    assert.deepEqual([e.p_sport, e.p_val, e.p_unit, e.p_details.structure.parts.length], ["running", 75, "min", 2]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("ouvrir plusieurs sports ne fait rien perdre sans le dire : « Annuler » remet le total ou les cotations", async () => {
  const { page, context, aller, erreurs } = await ouvrir(s);
  const annuler = () => page.locator(".toast").getByRole("button", { name: "Annuler" }).last();
  try {
    await aller("/training?sport=triathlon");
    await page.locator('[data-k="durH"]').fill("2"); await page.locator('[data-k="distance"]').fill("51,5");
    await page.getByRole("button", { name: "Détailler chaque sport" }).click();
    await page.locator(".parties").waitFor();
    assert.match(plat(await page.locator(".toast").last().innerText()), /Le total viendra de chaque sport/);
    await annuler().click();
    await page.locator('[data-k="durH"]').waitFor();
    assert.deepEqual([await page.inputValue('[data-k="durH"]'), await page.inputValue('[data-k="distance"]'), await page.locator(".parties").count()], ["2", "51,5", 0]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
  // Une épreuve dont l'application ne connaît pas les sports garde sa saisie : rien ne propose de la détailler.
  const autre = await ouvrir(s);
  try {
    await autre.aller("/training?sport=obstacle_course");
    await autre.page.locator('[data-k="durM"]').waitFor();
    assert.equal(await autre.page.locator('[data-act="detailler"]').count(), 0);
  } finally { await autre.context.close(); }
});

test("trail puis musculation : le dénivelé et le cardio affichés sont enregistrés, une valeur impossible se dit", async () => {
  const serveur = bibliothequeSimulee(), { page, context, aller, erreurs } = await ouvrir(s, { serveur });
  const mesure = async (id, v) => { const champ = page.locator(`[data-mesure="${id}"] input`); if (!(await champ.count())) await page.locator(`[data-ajouter="${id}"]`).click(); await champ.fill(v); };
  try {
    await aller("/training?sport=trail");
    await page.locator('[data-k="distance"]').fill("8"); await page.locator('[data-k="durM"]').fill("50");
    await mesure("elevation", "310");
    await page.locator('[data-ajouter=""]').click(); await feuille(page).getByText("Ajouter un sport").click();
    await feuille(page).locator("input[type=search]").fill("musculation"); await feuille(page).locator('[data-sport="muscu_gym"]').first().click();
    await page.locator(".parties").waitFor(); await fermees(page);
    assert.equal(await page.inputValue('[data-mesure="elevation"] input'), "310");
    // R7 : la première donnée de santé demande l'accord, à plusieurs sports aussi.
    await page.locator('[data-ajouter="avg_hr"]').click();
    await page.locator("dialog[open]").getByRole("button", { name: "J’accepte" }).click();
    await page.locator('[data-mesure="avg_hr"] input').fill("148"); // le champ s'ouvre avec l'accord
    await page.locator('[data-k="parties.1.durM"]').fill("30"); await page.locator('[data-k="parties.0.distance"]').fill("-8");
    await page.locator('[data-act="save"]').click();
    await page.waitForFunction(() => document.activeElement?.dataset?.k === "parties.0.distance");
    assert.equal(serveur.seances.length, 0);
    await page.locator('[data-k="parties.0.distance"]').fill("8"); await page.locator('[data-act="save"]').click();
    const { p_sport, p_val, p_unit, p_details: d } = await recue(serveur);
    assert.deepEqual([p_sport, p_val, p_unit, d.elevation, Number(d.extras.avg_hr)], ["trail", 80, "min", 310, 148]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("« Mes modèles » s'ouvre aussi quand la réponse sur les fonctions ouvertes arrive après la page", async () => {
  const { page, context, erreurs } = await ouvrir(s, { serveur: garni(), tardifs: true });
  try {
    await page.goto(`${s.base}/training?vue=modeles`, { waitUntil: "load" });
    await page.locator("[data-tous]").first().waitFor();
    assert.equal(await page.locator(FEUILLE).count(), 0);
    await page.evaluate(() => window.lacherDrapeaux());
    await feuille(page).locator("[data-m]").filter({ hasText: "Bas du corps" }).waitFor();
    assert.equal(new URL(page.url()).search, "", "l'adresse ne la rouvrira pas au retour");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("TITAN+ terminé : les douze modèles restent utilisables et modifiables, seul un treizième est refusé", async () => {
  const serveur = bibliothequeSimulee(), { page, context, aller, erreurs } = await ouvrir(s, { serveur });
  for (let n = 1; n <= 12; n++) serveur.templates.push({ ...structuredClone(SQUAT), id: `00000000-0000-4000-8000-0000000008${String(n).padStart(2, "0")}`, title: `Séance ${String.fromCharCode(64 + n)}` });
  try {
    await aller("/training?vue=modeles");
    await feuille(page).locator("[data-m]").nth(11).waitFor(); assert.equal(await feuille(page).locator("[data-m]").count(), 12);
    await bouton(page, "Créer un modèle").click();
    await page.locator(".toast").filter({ hasText: "Tu as déjà 5 modèles." }).waitFor();
    await feuille(page).locator("[data-m]").filter({ hasText: "Séance L" }).click(); await bouton(page, "Modifier").click();
    await page.locator("#e-titre").fill("Séance changée"); await page.locator("#e-0-0-reps").fill("5"); await bouton(page, "Garder le modèle").click();
    await bouton(page, "Commencer").waitFor();
    assert.equal(serveur.templates.length, 12);
    assert.equal(serveur.templates.find(m => m.title === "Séance changée").structure.parts[0].blocks[0].sets[0].plan.reps, 5);
    await bouton(page, "Commencer").click(); await page.locator(".saisie").waitFor(); await fermees(page);
    assert.equal(await serie(page, 0, 0, "repetitions").getAttribute("placeholder"), "5");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("les routines d'avant restent modifiables à côté des modèles ; sans routine, seul le modèle se propose", async () => {
  const ancienne = { id: "r-1", label: "Haut du corps", exercises: [{ name: "Développé couché", variant: "", kind: "weighted", setRows: [{ weight: 50, reps: 8 }] }] };
  for (const routines of [[ancienne], []]) {
    const { page, context, aller, erreurs } = await ouvrir(s, { serveur: garni(), preparer: d => { d.profile.game_state.user.gymRoutines = routines; } });
    try {
      if (routines.length) {
        await aller("/training?sport=muscu_gym"); await page.locator('[data-act="load-routine"]').click();
        await feuille(page).locator("[data-r]").filter({ hasText: "Haut du corps" }).click(); await fermees(page);
        await serie(page, 0, 0, "charge").fill("55"); await serie(page, 0, 0, "repetitions").fill("8");
        await page.locator('[data-act="garder-modele"]').waitFor();
        await page.locator('[data-act="save-routine"]').click(); await feuille(page).locator("[data-garder] button").click();
        await page.locator(".toast").filter({ hasText: "Routine gardée" }).waitFor();
        const gardees = await page.evaluate(() => window.state.user.gymRoutines);
        assert.deepEqual(gardees.map(r => [r.id, r.label, Number(r.exercises[0].setRows[0].weight)]), [["r-1", "Haut du corps", 55]]);
      } else {
        await aller("/training?vue=modeles"); await commencer(page, "Bas du corps"); await fermees(page);
        await serie(page, 0, 0, "charge").fill("60"); await serie(page, 0, 0, "repetitions").fill("8");
        await page.locator('[data-act="add-set"]').first().click(); // les boutons suivent au prochain dessin du formulaire
        await page.locator('[data-act="garder-modele"]').waitFor();
        assert.equal(await page.locator('[data-act="save-routine"]').count(), 0);
      }
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("un compte déjà plein : le modèle écrit hors ligne reste sur l'appareil, puis part quand une place se libère", async () => {
  const serveur = bibliothequeSimulee({ coupee: true }), { page, context, aller, erreurs } = await ouvrir(s, { serveur });
  const relire = () => page.evaluate(() => window.TitanBibliotheque.accorder({ relire: true })), titres = () => page.evaluate(() => window.TitanBibliotheque.etat().templates.map(m => m.title));
  try {
    await aller("/training?vue=modeles"); await bouton(page, "Créer un modèle").waitFor();
    await page.evaluate(m => window.TitanBibliotheque.changer({ do: "template", ...m }), SQUAT);
    for (let n = 0; n < 5; n++) serveur.templates.push({ ...structuredClone(TRIATHLON), id: `00000000-0000-4000-8000-00000000070${n}`, title: `Du compte ${n}` });
    serveur.coupee = false;
    await relire();
    assert.match(plat(await page.locator(".toast").last().innerText()), /Ton compte est plein : « Bas du corps » reste sur cet appareil/);
    assert.equal((await titres()).length, 6); assert.equal(serveur.templates.length, 5);
    await aller("/training?vue=modeles");
    const ligne = feuille(page).locator("[data-m]").filter({ hasText: "Bas du corps" });
    await ligne.waitFor(); assert.match(plat(await ligne.innerText()), /Gardé sur cet appareil/);
    serveur.templates.pop();
    await relire();
    assert.ok(serveur.templates.some(m => m.title === "Bas du corps"), "une place s'est libérée : il est parti");
    assert.equal((await titres()).filter(x => x === "Bas du corps").length, 1);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("la séance prévue aujourd'hui vient en premier dans « Nouvelle séance » et s'ouvre en cibles", async () => {
  const jour = new Date().toLocaleDateString("en-US", { weekday: "long", timeZone: "Europe/Paris" }).toLowerCase(), prevoir = p => data => { data.profile.game_state.user.schedule = { ...data.profile.game_state.user.schedule, [jour]: p }; };
  const { page, context, aller, erreurs } = await ouvrir(s, { preparer: prevoir({ sport: "running", minutes: 45, note: "" }) });
  try {
    await aller("/training");
    const prevue = page.locator("[data-prevue]");
    await prevue.first().waitFor();
    const premier = await page.evaluate(() => { const p = document.querySelector("[data-prevue]"), r = document.querySelector("[data-refaire], [data-modele], [data-sport]"); return Boolean(p.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING); });
    assert.ok(premier);
    await prevue.first().click(); await page.locator('[data-k="distance"]').waitFor();
    assert.equal(await page.inputValue('[data-k="distance"]'), "");
    await page.locator('[data-act="comme-prevu"]').click();
    assert.equal(await page.inputValue('[data-k="durM"]'), "45");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
  // Prévue sous le nom d'un modèle, elle ouvre ce modèle.
  const b = await ouvrir(s, { serveur: garni(), preparer: prevoir({ sport: "muscu_gym", minutes: 60, note: "Bas du corps" }) });
  try {
    await b.aller("/training"); await b.page.locator("[data-prevue]").first().click();
    await b.page.locator(".serie.h").first().waitFor();
    assert.equal(await serie(b.page, 0, 0, "repetitions").getAttribute("placeholder"), "8");
    assert.deepEqual(b.erreurs, []);
  } finally { await b.context.close(); }
});

test("drapeau fermé : aucun modèle à l'écran, aucun appel, et une séance structurée d'avant se lit sans rien perdre", async () => {
  const serveur = garni(), structure = { v: 1, parts: [{ sport: "muscu_gym", blocks: [{ name: "Squat", kind: "weighted", sets: [{ plan: { reps: 8, kg: 60 }, done: { reps: 6, kg: 60 } }] }] }] };
  const { page, context, aller, erreurs } = await ouvrir(s, { serveur, drapeau: false, preparer: data => { const l = data.history.find(x => x.sport === "muscu_gym"); l.details = { ...l.details, structure, exercises: [{ name: "Squat", kind: "weighted", sets: [{ reps: 6, weight: 60 }] }] }; } });
  try {
    await aller("/training"); await page.locator("[data-pick-title]").waitFor();
    assert.equal(await page.locator("[data-mes-modeles], [data-prevue], [data-modele]").count(), 0);
    await aller("/training?sport=muscu_gym"); await page.locator(".saisie").waitFor();
    assert.equal(await page.locator('[data-act="garder-modele"], [data-act="ajouter-sport"]').count(), 0);
    assert.equal(serveur.appels.length, 0);
    const garde = await page.evaluate(() => window.state.history.filter(l => l.details?.structure).length);
    assert.equal(garde, 1);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("au clavier : la liste, la page d'un modèle, l'éditeur et sa question avant de perdre un changement ; le focus revient à sa place", async () => {
  const { page, context, aller, erreurs } = await ouvrir(s, { serveur: garni(), width: 1280, height: 900 });
  try {
    await aller("/training"); await page.locator("[data-mes-modeles]").waitFor();
    await page.locator("[data-mes-modeles]").focus(); await page.keyboard.press("Enter");
    await feuille(page).locator("[data-m]").first().waitFor(); await axe(page, "la liste");
    await feuille(page).locator("[data-m]").first().focus(); await page.keyboard.press("Enter");
    await bouton(page, "Modifier").waitFor(); await axe(page, "la page d'un modèle");
    await bouton(page, "Modifier").focus(); await page.keyboard.press("Enter");
    await page.locator("#e-titre").fill("Autre nom"); await page.keyboard.press("Escape");
    await feuille(page).getByRole("button", { name: /Continuer|Garder/ }).first().waitFor();
    assert.match(plat(await feuille(page).innerText()), /garder/i);
    await feuille(page).getByRole("button", { name: /Jeter|Ne pas garder|Abandonner/ }).first().click();
    await bouton(page, "Modifier").waitFor();
    await page.waitForFunction(() => document.activeElement?.closest("dialog"));
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("320 px, et 390 px avec un texte à 200 % : rien ne déborde, chaque commande garde 44 px", async () => {
  for (const [width, zoom] of [[320, 1], [390, 2]]) {
    const { page, context, aller } = await ouvrir(s, { serveur: garni(), width });
    try {
      const mesurer = ou => page.evaluate(() => { const zone = [...document.querySelectorAll("dialog[open]")].at(-1) || document.querySelector("main"); return { large: document.documentElement.scrollWidth - innerWidth, dedans: zone.scrollWidth - zone.clientWidth, petits: [...zone.querySelectorAll("button, a[href]")].filter(e => e.checkVisibility() && !e.closest(".filtres, .puces, .series")).filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < 43.5; }).map(e => `${e.outerHTML.slice(0, 80)} ${e.getBoundingClientRect().height}`) }; })
        .then(m => assert.deepEqual(m, { large: 0, dedans: 0, petits: [] }, `${ou} à ${width} px, ${zoom * 100} %`));
      await aller("/training?vue=modeles"); if (zoom > 1) await page.addStyleTag({ content: `html { font-size: ${zoom * 100}% !important; }` });
      await feuille(page).locator("[data-m]").first().waitFor(); await mesurer("la liste");
      await feuille(page).locator("[data-m]").filter({ hasText: "Triathlon" }).click(); await bouton(page, "Modifier").waitFor(); await mesurer("la page");
      await bouton(page, "Modifier").click(); await page.locator("#e-titre").waitFor(); await mesurer("l'éditeur");
      await page.keyboard.press("Escape"); await bouton(page, "Commencer").click(); await page.locator(".parties").waitFor(); await fermees(page); await mesurer("la saisie");
    } finally { await context.close(); }
  }
});
