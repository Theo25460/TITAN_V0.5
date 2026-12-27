// F6 : « est-ce que je progresse ? », sport par sport. Compte de démonstration, huit sports inventés, réseau coupé, horloge du serveur simulé.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { RESULTAT } from "./_seance.mjs";
import { demarrer, feuille, ouvrir, plat, releve } from "./_progres.mjs";
demarrer();
const { avecReperes, journal } = createRequire(import.meta.url)("../fixtures/reperes.cjs");
const NOW = new Date("2026-12-24T12:00:00+01:00");
const compte = (chemin, { faire = (d) => avecReperes(d, NOW), ...o } = {}) => ouvrir("regulier", chemin, { now: NOW, ...o, changer: faire });
const texteDe = async (loc) => plat(await loc.innerText());
const REPERE = '[data-reponse-id="repere"]';

const DITS = {
  golf: /Tu progresses : 96 coups, contre 103 avant Coups, 18 trous\./,
  plank: /Tu progresses : 80 s, contre 65 avant Planche, plus longue tenue\./,
  tennis: /Tu gagnes plus : 4 victoires sur 5, contre 1 avant/,
  archery: /Stable : 7,6 points Moyenne par flèche, 30 m, arc nu\./,
  rowing_machine: /2:00 \/500 m ces derniers temps, contre 1:55 avant Allure, 2 000 m\./,
  football: /Tes 5 derniers matchs : 1 nul, 4 défaites Les 5 d’avant : 4 victoires, 1 nul\./,
  shooting: /Encore 5 séances comparables pour savoir si tu progresses Score, 60 tirs, 10 m, debout\. Déjà 3 notées ainsi\./,
  disc_golf: /Pas encore de quoi comparer À noter la prochaine fois : le nombre de lancers\./,
};

test("huit sports, huit réponses : la première de l'écran, en mots simples, sans rien qui dépasse de 320 à 1 440 px", async () => {
  const { page, context, erreurs, aller } = await compte("/stats?sport=golf");
  try {
    for (const [sport, dit] of Object.entries(DITS)) {
      await aller(`/stats?sport=${sport}`);
      const premiere = page.locator("[data-reponse-id]").first();
      assert.equal(await premiere.getAttribute("data-reponse-id"), "repere", sport);
      const lu = await texteDe(premiere);
      if (process.env.LISTE) console.log(sport, lu);
      assert.match(lu, dit, sport);
      assert.doesNotMatch(lu, /undefined|NaN|\{\w+\}|repere\.|blessure|médecin|force-toi/i, sport);
      for (const width of [320, 390, 1440]) {
        await page.setViewportSize({ width, height: 844 });
        const r = await releve(page);
        assert.equal(r.large, 0, `${sport}, ${width} px : rien ne déborde`);
        assert.deepEqual(r.petites, [], `${sport}, ${width} px`);
      }
      await page.setViewportSize({ width: 390, height: 844 });
    }
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("golf : les valeurs se lisent, la courbe monte quand les coups baissent, et le record est la meilleure carte", async () => {
  const { page, context, erreurs, aller } = await compte("/stats?sport=golf");
  try {
    assert.match(await texteDe(page.locator(REPERE)), /Plus haut, c’est mieux/, "la courbe d'un golf est retournée : elle le dit");
    await page.locator(`${REPERE} [data-valeurs="repere"]`).click();
    assert.match(await texteDe(feuille(page)), /93 coups/);
    await page.keyboard.press("Escape");
    await aller("/records?sport=golf");
    const records = await texteDe(page.locator("main"));
    assert.match(records, /93 ?coups/);
    assert.match(records, /Ton meilleur score sur 18 trous\. Avant : 95 coups, le \d+(er)? \S+\./);
    assert.doesNotMatch(records, /[−-]2 coups/, "la valeur d'avant se lit seule");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("tennis et football : cinq résultats, chacun a son mot et sa date, jamais la couleur seule", async () => {
  const { page, context, erreurs, aller } = await compte("/stats?sport=tennis");
  try {
    for (const [sport, lettres] of [["tennis", "VVDVV"], ["football", "DDNDD"]]) {
      await aller(`/stats?sport=${sport}`);
      const cases = page.locator(`${REPERE} .bilan li`);
      assert.equal(await cases.count(), 5, sport);
      const lus = (await cases.allInnerTexts()).map(plat);
      assert.equal(lus.map((x) => x.match(/\b[VND]\b/)?.[0] || "?").join(""), lettres, `${sport} : ${lus.join(" | ")}`);
      const dits = await cases.evaluateAll((l) => l.map((e) => e.textContent + " " + (e.getAttribute("aria-label") || "")));
      for (const d of dits) assert.match(d, /Victoire|Nul|Défaite/);
      assert.match(plat(dits.at(-1)), /Dernier match, \d+(er)? \S+ 2026, (Victoire|Défaite)/, "le côté du dernier match se dit");
      assert.match(await texteDe(page.locator(REPERE)), /Dernier match à droite/);
    }
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("rien pour le parachutisme ; et neuf trous ne se comparent pas à dix-huit", async () => {
  const autre = (d) => {
    avecReperes(d, NOW);
    const neuf = journal("golf", NOW, { faire: (strokes) => ({ holes: 9, strokes }), valeurs: [45, 44, 46, 45] }).map((l, k) => ({ ...l, id: `10000000-0000-4000-8000-00000000000${k}`, client_event_id: `10000000-0000-4000-8000-00000000000${k}` }));
    const saut = { ...structuredClone(d.history.find((l) => l.sport === "disc_golf")), id: "20000000-0000-4000-8000-000000000001", client_event_id: "20000000-0000-4000-8000-000000000001", sport: "skydiving" };
    saut.details.extras = { flights: 4, max_altitude_m: 4000 };
    const chute = (k) => ({ ...saut, id: `20000000-0000-4000-8000-00000000000${k}`, client_event_id: `20000000-0000-4000-8000-00000000000${k}`, date: new Date(NOW.getTime() - k * 5 * 86400000).toISOString() });
    d.history = [...neuf, ...[1, 2, 3, 4, 5].map(chute), ...d.history].sort((a, b) => (a.date < b.date ? 1 : -1));
  };
  const { page, context, erreurs, aller } = await compte("/stats?sport=skydiving", { faire: autre });
  try {
    assert.equal(await page.locator(REPERE).count(), 0);
    assert.doesNotMatch(await texteDe(page.locator("main")), /progresses|de quoi comparer|séances comparables/i);
    await aller("/stats?sport=golf");
    assert.match(await texteDe(page.locator(REPERE)), /^Tu progresses : 96 coups, contre 103 avant Coups, 18 trous\./, "quatre parties de neuf trous n'y changent rien");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("noter un match nul au football, puis un rameur à la seconde : deux gestes, et la séance garde ce qui se compare", async () => {
  const { page, context, erreurs, aller } = await compte("/training?sport=football");
  const derniere = () => page.evaluate(() => { const l = window.state.history.reduce((a, b) => (new Date(b.date) > new Date(a.date) ? b : a)); return { sport: l.sport, minutes: l.details.duration, extras: l.details.extras }; });
  try {
    await page.locator(".saisie").waitFor();
    await page.locator('[data-k="durH"]').fill("1");
    await page.locator('[data-k="durM"]').fill("30");
    await page.locator('[data-pick="extras.match_result"][data-v="Nul"]').click();
    await page.locator('[data-k="extras.score_for"]').fill("2");
    await page.locator('[data-k="extras.score_against"]').fill("2");
    await page.locator('[data-act="save"]').click();
    await page.locator(RESULTAT).waitFor();
    assert.deepEqual(await derniere(), { sport: "football", minutes: 90, extras: { match_result: "Nul", score_for: 2, score_against: 2 } });
    await aller("/training?sport=rowing_machine");
    await page.locator(".saisie").waitFor();
    await page.locator('[data-k="durM"]').fill("7");
    await page.locator('[data-k="durS"]').fill("30");
    if (!await page.locator('[data-k="extras.distance_m"]').count()) await page.locator('.puce[data-ajouter="distance_m"]').click();
    await page.locator('[data-k="extras.distance_m"]').fill("2000");
    await page.locator('[data-act="save"]').click();
    await page.locator(RESULTAT).waitFor();
    const rame = await derniere();
    assert.deepEqual([rame.sport, rame.minutes, rame.extras.distance_m], ["rowing_machine", 7.5, 2000]);
    assert.match(await texteDe(page.locator(RESULTAT)), /Meilleur temps, 2.000 m/i, "7 min 30, plus vite que les dix autres : une vraie progression");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

/** Le serveur d'aujourd'hui, sans la migration de F6 : son catalogue ne connaît ni le résultat d'un match de football, ni la distance d'un rameur, et
    il refuse de corriger un champ qu'il ne connaît pas (private.titan_merge_session_metrics_v1). Il note tout ce qu'il reçoit. */
const serveur = (inconnus) => `;(() => {
  const c = window.titanClient, from = c.from.bind(c), rpc = c.rpc.bind(c), fetch_ = window.fetch, inconnus = ${JSON.stringify(inconnus)};
  window.envoyees = []; window.corrigees = [];
  c.from = (table) => { const b = from(table); if (table !== "sports") return b; const suite = b.then;
    b.then = (oui, non) => suite.call(b, (r) => ({ ...r, data: Array.isArray(r.data) ? r.data.map((s) => (inconnus[s.id] ? { ...s, extra_fields: s.extra_fields.filter((f) => !inconnus[s.id].includes(f.id)) } : s)) : r.data })).then(oui, non); return b; };
  window.fetch = (ou, o) => { if (!/titan_submit_training_session/.test(String(ou?.url || ou))) return fetch_(ou, o);
    const x = JSON.parse(o.body); window.envoyees.push(x);
    return Promise.resolve(new Response(JSON.stringify([{ log_id: x.p_details.client_event_id, xp: 300, credits: 30, requested_xp: 300, level_after: 14, xp_after: 4797, leveled_up: 0 }]), { headers: { "content-type": "application/json" } })); };
  c.rpc = (nom, a) => { if (nom !== "titan_update_training_session") return rpc(nom, a);
    window.corrigees.push(structuredClone(a.p_patch));
    const l = window.state.history.find((x) => x.id === a.p_id), refus = Object.keys(a.p_patch.extras || {}).some((k) => (inconnus[l.sport] || []).includes(k));
    const p = Promise.resolve(refus ? { data: null, error: { message: "EXTRAS_INVALID" } } : { data: { ...window.TitanSessions.applyLocally(l, a.p_patch), user_id: window.state.user.id, syncStatus: "confirmed" }, error: null });
    return Object.assign(p, { setHeader: () => p }); };
})();`;
const SANS_MIGRATION = serveur({ football: ["match_result"], rowing_machine: ["distance_m"] });

/** Ouvre la correction de la n-ième séance inventée (tests/fixtures/reperes.cjs), depuis le journal. */
const corriger = async (page, n) => {
  await page.locator(`[data-open="00000000-0000-4000-8000-00000000${n}"]`).click();
  await page.locator('[data-fiche][data-pret="true"]').waitFor();
  await page.locator('[data-action="menu"]').click();
  await feuille(page).locator('[data-menu="corriger"]').click();
  await page.locator("form[data-corriger]").waitFor();
};

test("deux scores choisissent le résultat ; un choix de la personne reste", async () => {
  const { page, context, erreurs } = await compte("/training?sport=football");
  const choisi = () => page.locator('[data-pick="extras.match_result"][aria-pressed="true"]').evaluateAll((l) => l.map((b) => b.dataset.v));
  const score = (cle, v) => page.locator(`[data-k="extras.${cle}"]`).fill(v);
  try {
    await page.locator(".saisie").waitFor();
    assert.match(await texteDe(page.locator(".saisie")), /buts/, "un score de football se compte en buts");
    await score("score_for", "2");
    assert.deepEqual(await choisi(), [], "un seul score ne dit rien");
    await score("score_against", "1");
    assert.deepEqual(await choisi(), ["Victoire"]);
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("data-k")), "extras.score_against", "le champ tapé garde la main");
    await score("score_against", "3");
    assert.deepEqual(await choisi(), ["Defaite"]);
    await page.locator('[data-pick="extras.match_result"][data-v="Defaite"]').click();
    assert.deepEqual(await choisi(), ["Defaite"], "toucher le résultat déjà choisi le confirme, ne l'efface pas");
    await page.locator('[data-pick="extras.match_result"][data-v="Victoire"]').click();
    await score("score_against", "4");
    assert.deepEqual(await choisi(), ["Victoire"], "gagné aux tirs au but : la personne a le dernier mot");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("les secondes du rameur s'écrivent dès l'ouverture ; sans elles, TITAN les demande au lieu de conclure", async () => {
  const rondes = (d) => { avecReperes(d, NOW); for (const l of d.history) if (l.sport === "rowing_machine") { l.val = 8; Object.assign(l.details, { duration: 8, val1: 8, val2: 8 }); } };
  const { page, context, erreurs, aller } = await compte("/training?sport=rowing_machine", { faire: rondes, ajout: serveur({}) });
  try {
    await page.locator('[data-k="durS"]').waitFor();
    await aller("/stats?sport=rowing_machine");
    assert.match(await texteDe(page.locator(REPERE)), /^Pas encore de quoi comparer À noter la prochaine fois : les secondes\./);
    // Et elles s'ajoutent après coup, dans la correction.
    await aller("/journal?sport=rowing_machine");
    await corriger(page, 5009);
    const f = page.locator("form[data-corriger]");
    assert.deepEqual([await f.locator('[data-k="durM"]').inputValue(), await f.locator('[data-k="durS"]').inputValue()], ["8", ""]);
    await f.locator('[data-k="durS"]').fill("6");
    await page.locator("[data-enregistrer]").click();
    await f.waitFor({ state: "detached" });
    assert.deepEqual(await page.evaluate(() => window.corrigees), [{ duration: 8.1, val: 8.1 }]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("sans la migration : la séance s'enregistre, se corrige, et rien ne part que le serveur d'aujourd'hui refuse", async () => {
  const { page, context, erreurs, aller } = await compte("/training?sport=football", { ajout: SANS_MIGRATION });
  try {
    await page.locator(".saisie").waitFor();
    assert.equal(await page.locator('[data-pick="extras.match_result"]').count(), 0, "un champ que le serveur ne connaît pas n'est pas demandé");
    await page.locator('[data-k="durH"]').fill("1");
    await page.locator('[data-k="durM"]').fill("30");
    await page.locator('[data-k="extras.score_for"]').fill("2");
    await page.locator('[data-k="extras.score_against"]').fill("1");
    await page.locator('[data-act="save"]').click();
    await page.locator(RESULTAT).waitFor();
    await page.waitForFunction(() => window.envoyees.length);
    const envoye = await page.evaluate(() => window.envoyees.map((x) => ({ sport: x.p_sport, val: x.p_val, extras: x.p_details.extras })));
    assert.deepEqual(envoye, [{ sport: "football", val: 90, extras: { score_for: 2, score_against: 1 } }]);
    await aller("/stats?sport=football");
    assert.match(await texteDe(page.locator(REPERE)), DITS.football, "le résultat se lit dans le score");
    await aller("/journal?sport=football");
    await corriger(page, 6009);
    await page.locator('form[data-corriger] [data-k="extras.score_against"]').fill("5");
    await page.locator("[data-enregistrer]").click();
    await page.locator("form[data-corriger]").waitFor({ state: "detached" });
    assert.deepEqual(await page.evaluate(() => window.corrigees), [{ extras: { score_against: 5 } }]);
    await aller("/training?sport=rowing_machine");
    await page.locator(".saisie").waitFor();
    assert.equal(await page.locator('[data-k="extras.distance_m"], [data-ajouter="distance_m"]').count(), 0);
    await page.locator('[data-k="durM"]').fill("7");
    await page.locator('[data-k="durS"]').fill("45");
    await page.locator('[data-act="save"]').click();
    await page.locator(RESULTAT).waitFor();
    const rame = () => window.envoyees.filter((x) => x.p_sport === "rowing_machine").map((x) => [x.p_val, x.p_details.extras]);
    await page.waitForFunction(() => window.envoyees.some((x) => x.p_sport === "rowing_machine"));
    assert.deepEqual(await page.evaluate(rame), [[7.75, {}]], "les secondes partent, pas un champ inconnu");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
