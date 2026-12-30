// L3 : la page d'une séance (PRO-16 à PRO-23, PRO-34). Le tracé d'abord, six mesures au plus, une phrase ou rien, le découpage, la note,
// « Refaire ». Les protections des anciens parcours (rapprochement, envoi refusé, correction, archives) sont rejouées ici.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, feuille, ouvrir, plat, releve, tenirServeur } from "./_progres.mjs";
demarrer();

const fiche = (page) => page.locator("[data-fiche]");
const pose = async (page) => { await fiche(page).waitFor(); await page.locator('[data-fiche][data-pret="true"]').waitFor(); };
const jour = (recul, heure = 7) => { const d = new Date(); d.setHours(heure, 10, 0, 0); d.setDate(d.getDate() - recul); return d.toISOString(); };
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const COURSE = id(1), FORCE = id(2), BLOC = id(3);
const ligne = (cle, sport, recul, plus = {}) => ({ id: cle, client_event_id: cle, sport, unit: "min", val: 40, xp: 0, revision: 1, date: jour(recul), created_at: jour(recul, 9), syncStatus: "confirmed", ...plus, details: { duration: 40, ...plus.details } });
const course = (cle, recul, km, min, plus = {}) => ligne(cle, "running", recul, { unit: "km", val: km, ...plus, details: { duration: min, ...plus.details } });
/** La sortie de la maquette, et cinq sorties semblables un peu plus lentes. */
const carnet = (data) => {
  data.history = [
    course(COURSE, 2, 11.3, 62.2, { xp: 886, details: { note: "Bonnes jambes.", elevation: 96, bio: { rpe: 6 }, extras: { avg_hr: 151, cadence: 172 },
      gpxStats: { analysisVersion: "gpx-v2", kind: "recorded", ascent: 96, splits: [342, 333, 330, 324, 321, 326, 318].map((s, k) => ({ index: k + 1, distanceKm: 1, durationSeconds: s })), profile: [0, 2, 4, 6, 8, 10].map((x) => ({ distanceKm: x, altitude: 220 + x * 9, segment: 0 })) } } }),
    ...[9, 16, 23, 30, 37].map((r, k) => course(id(10 + k), r, 11, 61.5 + k * 0.1)),
    ligne(FORCE, "muscu_gym", 1, { unit: "kg", val: 1970, details: { duration: 65, exercises: [
      { name: "Squat", variant: "barre", kind: "weighted", equipment: "", volume: 1970, totalReps: 20, setRows: [{ weight: 100, reps: 10, rir: 3 }, { weight: 97.5, reps: 10, rir: null }] },
      { name: "Gainage", kind: "hold", setRows: [{ seconds: 45 }, { seconds: 60 }] }] } }),
    ligne(BLOC, "bouldering", 3, { details: { duration: 90, extras: { max_done: "6C", successful_routes: 11, attempts: 20, location: "En salle", climbing_discipline: "Bloc", grade_system: "Fontainebleau bloc", grades: "6A ×4, 6C ×7" } } }),
  ];
};
const connu = (chemin, options = {}) => ouvrir("regulier", chemin, { changer: carnet, ...options });
/** Le compte a un parcours pour cette séance : une boucle de sept points, à 2,5 m/s. */
const avecTrace = (page, evenement = COURSE) => page.evaluate((evenement) => {
  const boucle = Array.from({ length: 60 }, (_, k) => [Math.round((45.18 + Math.sin(k / 9.5) * 0.02) * 1e5), Math.round((5.72 + Math.cos(k / 9.5) * 0.03) * 1e5), k * 60, 2200 + k]);
  const vrai = window.titanClient.rpc.bind(window.titanClient);
  const route = { id: "r1", sport: "running", name: null, startedAt: new Date(Date.now() - 2 * 864e5).toISOString(), distanceM: 11300, durationS: 3732, ascentM: 96, clientEventId: evenement, track: { v: 1, t0: Date.now() - 2 * 864e5, segs: [boucle] } };
  window.titanClient.rpc = (nom, a) => (nom === "titan_route_for_event_v1" ? Promise.resolve({ data: a.p_event_id === evenement ? route : null }) : nom === "titan_route_get_v1" ? Promise.resolve({ data: route }) : vrai(nom, a));
}, evenement);
/** Chaque mesure, puis la même chose sans ses espaces : l'unité est un petit bloc que seule la mise en page sépare du chiffre. */
const mesures = (page) => fiche(page).locator("[data-mesure]").evaluateAll((xs) => xs.map((x) => x.innerText.replace(/\s+/g, "")));
const serre = (xs) => xs.map((x) => x.replace(/\s+/g, ""));

test("PRO-16 : une séance avec tracé montre sa carte en premier, puis six mesures, les kilomètres et la phrase", async () => {
  const { page, context, erreurs } = await connu("/journal");
  try {
    await avecTrace(page);
    await page.locator(`[data-open="${COURSE}"]`).click();
    await pose(page);
    const carte = await fiche(page).locator("[data-trace]").boundingBox(), nom = await fiche(page).locator("h2").first().boundingBox();
    assert.ok(carte.y <= 1 && carte.height >= 150 && carte.y + carte.height <= nom.y + 1, "la carte est tout en haut, d'un bord à l'autre");
    assert.ok(carte.width >= 389);
    assert.equal(await fiche(page).locator("[data-trace] polyline").count() > 0, true);
    assert.match(plat(await fiche(page).innerText()), /^Course à pied \p{Lu}\p{L}+ \d+(er)? \p{L}+, \d\d:10/u);
    assert.deepEqual(await mesures(page), serre(["11,3 km Distance", "1:02:12 Durée", "5:30 /km Allure", "96 m Dénivelé", "151 Cardio moyen", "6 sur 10, soutenu Ressenti"]));
    // Plus la barre est longue, plus le kilomètre est rapide ; le plus rapide est plein et le lecteur d'écran l'entend.
    const km = await fiche(page).locator("[data-km]").evaluateAll((xs) => xs.map((x) => ({ x: x.querySelector("i").getBoundingClientRect().width, dit: x.textContent.replace(/\s+/g, " ").trim(), vite: x.hasAttribute("data-rapide") })));
    assert.equal(km.length, 7);
    const ordre = [...km.keys()].sort((a, b) => km[a].x - km[b].x);
    assert.deepEqual(ordre, [0, 1, 2, 5, 3, 4, 6]);
    assert.deepEqual(km.map((k) => k.vite), [false, false, false, false, false, false, true]);
    assert.match(km[6].dit, /5:18.*le plus rapide/);
    assert.match(plat(await fiche(page).locator("[data-phrase]").innerText()), /^Ta sortie la plus rapide sur cette distance depuis \p{L}+\.$/u);
    assert.match(plat(await fiche(page).locator("[data-note]").innerText()), /Note Bonnes jambes\./);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("PRO-16 : sans tracé, le dessin de la séance et les chiffres ; une séance qui annonce une trace garde sa place", async () => {
  const { page, context } = await connu(`/journal?session=${BLOC}`);
  try {
    await pose(page);
    assert.equal(await fiche(page).locator("[data-trace]").count(), 0);
    assert.equal(await fiche(page).getByRole("img", { name: /11/ }).count(), 1, "le mur dessine les onze réussites (F39)");
    assert.deepEqual(await mesures(page), serre(["6C Cotation", "1 h 30 Durée", "11/20 Réussites"]));
    const lu = plat(await fiche(page).innerText());
    assert.match(lu, /Bloc, en salle(?!,)/i, "deux informations au plus sur la ligne (DES-10)");
    assert.match(lu, /Échelle Fontaine/, "l'échelle de la cotation reste dite, dans « Autres mesures »");
  } finally { await context.close(); }
});

test("PRO-17, PRO-18 : une phrase ou rien ; une séance moins bonne garde ses chiffres sans commentaire", async () => {
  const { page, context, aller } = await connu(`/journal?session=${id(14)}`);
  try {
    await pose(page);
    const INTERDITS = /moins (vite|bien|bon)|plus lent|baisse|recul|régress|méthode|règle|comparable|estimé|calcul|non vérifié|serveur|officiel|référence|identifiant|synchronis/i;
    assert.equal(await fiche(page).locator("[data-phrase]").count(), 0, "la première sortie n'a rien à quoi se comparer");
    assert.doesNotMatch(plat(await fiche(page).innerText()), INTERDITS);
    // Une sortie nettement plus lente que les autres.
    await aller("/journal");
    await page.evaluate((l) => { window.state.history.push(l); window.dispatchEvent(new Event("titan:history-updated")); }, course(id(30), 1, 11.1, 75));
    await page.locator(`[data-open="${id(30)}"]`).click();
    await pose(page);
    assert.equal(await fiche(page).locator("[data-phrase]").count(), 0);
    assert.doesNotMatch(plat(await fiche(page).innerText()), INTERDITS);
  } finally { await context.close(); }
});

test("PRO-19, PRO-20 : Partager et le menu sont visibles à l'ouverture, « Refaire » est le seul bouton du bas", async () => {
  for (const [width, height] of [[320, 640], [360, 780], [390, 844], [834, 1112], [1440, 900]]) {
    const { page, context } = await connu(`/journal?session=${COURSE}`, { width, height });
    try {
      await pose(page);
      const haut = [page.locator('[data-action="partager"]'), page.locator('[data-action="menu"]')];
      // F39 (changé exprès, avis du 28/12) : sur ordinateur, ils ne couvrent plus l'image. Ils sont sur la ligne du titre, à sa droite, dans la fenêtre.
      const titre = await fiche(page).locator("h1, h2").first().boundingBox();
      for (const b of haut) {
        const r = await b.boundingBox();
        assert.ok(r.x > (width < 1100 ? width / 2 : width * 0.6), `${width} px : ${r.x}`);
        if (width < 1100) assert.ok(r.y >= 0 && r.y + r.height < 200, `${width} px : ${r.y}`);
        else { assert.ok(r.y >= 0 && r.y + r.height <= height, `${width} px : ${r.y}`); assert.ok(Math.abs(r.y + r.height / 2 - titre.y - titre.height / 2) < 30 && r.x >= titre.x + titre.width - 1, JSON.stringify({ r, titre })); }
      }
      assert.equal(await fiche(page).locator(".bt").count(), 1);
      assert.equal(plat(await fiche(page).locator(".bt").innerText()), "Refaire cette séance");
      const r = await releve(page);
      assert.deepEqual(r.petites, [], `${width} px`); assert.equal(r.large, 0, `${width} px`);
    } finally { await context.close(); }
  }
});

test("une nouvelle du carnet qui ne change rien à la séance ne remplace pas ses boutons ; une vraie correction, si", async () => {
  const { page, context } = await connu(`/journal?session=${COURSE}`);
  try {
    await pose(page);
    const menu = await page.locator('[data-action="menu"]').elementHandle();
    await page.evaluate(() => { window.dispatchEvent(new Event("titan:history-updated")); window.dispatchEvent(new Event("titan:history-updated")); });
    await page.waitForTimeout(150);
    assert.equal(await menu.evaluate((e) => e.isConnected), true, "le bouton sous le doigt est resté le même");
    const avant = await mesures(page);
    await page.evaluate((id) => { const l = window.state.history.find((x) => x.client_event_id === id); l.val = 15.5; l.revision = 2; window.dispatchEvent(new Event("titan:history-updated")); }, COURSE);
    await page.waitForFunction(() => document.querySelector("[data-fiche]")?.textContent.includes("15,5"));
    assert.notDeepEqual(await mesures(page), avant);
  } finally { await context.close(); }
});

test("Le menu : corriger, archiver, signaler, et ce que la séance a d'autre", async () => {
  const { page, context } = await connu("/journal");
  try {
    await avecTrace(page);
    await page.locator(`[data-open="${COURSE}"]`).click();
    await pose(page);
    await page.locator('[data-action="menu"]').click();
    assert.deepEqual((await feuille(page).locator(".lig").allInnerTexts()).map(plat), ["Corriger", "Voir le parcours", "Séances comparables 5", "Archiver", "Signaler une anomalie"]);
    await feuille(page).locator('[data-menu="comparables"]').click();
    const semblables = feuille(page).locator("[data-open]");
    assert.equal(await semblables.count(), 5);
    await semblables.first().click();
    await page.waitForFunction((x) => document.querySelector("[data-fiche]")?.dataset.fiche === x, id(10));
    await page.goBack();
    await page.waitForFunction((x) => document.querySelector("[data-fiche]")?.dataset.fiche === x, COURSE);
    // Hors ligne, ce qui demande le compte le dit et ne s'ouvre pas.
    await page.evaluate(() => { Object.defineProperty(Navigator.prototype, "onLine", { configurable: true, get: () => false }); });
    await page.locator('[data-action="menu"]').click();
    assert.match(plat(await feuille(page).locator('[data-menu="corriger"]').innerText()), /Corriger Connexion nécessaire/);
    assert.equal(await feuille(page).locator('button[data-menu="corriger"], button[data-menu="archiver"]').count(), 0);
  } finally { await context.close(); }
});

test("PRO-22 : « +886 XP », sans serveur ni officiel ; en vérification, plafond et ancienne séance le disent en deux mots", async () => {
  const cas = [[{ xp: 886 }, /\+886 XP/], [{ xp: 0, details: { serverReward: { reward_held: true, held_xp: 120, release_at: new Date(Date.now() + 5e6).toISOString() } } }, /120 XP en vérification/], [{ xp: 0, details: { serverReward: { xp: 0, requested_xp: 300 } } }, /Plafond d’XP atteint/], [{ xp: 0, date: jour(60), created_at: jour(1) }, /Sans XP/],
    // Envoyée à temps, relue plus tard sur le même appareil : le reçu du serveur passe avant l'âge de la séance.
    [{ xp: 140, date: jour(32), created_at: undefined, details: { serverReward: { xp: 140, requested_xp: 140 } } }, /\+140 XP/]];
  const { page, context, aller } = await connu("/journal");
  try {
    for (const [plus, attendu] of cas) {
      await aller("/journal");
      await page.evaluate((l) => { window.state.history = [l]; window.dispatchEvent(new Event("titan:history-updated")); }, course(id(40), 1, 9, 50, plus));
      await page.locator(`[data-open="${id(40)}"]`).click();
      await pose(page);
      const dit = plat(await fiche(page).innerText());
      assert.match(dit, attendu);
      assert.doesNotMatch(dit, /serveur|officiel|confirmée|reçu/i);
    }
  } finally { await context.close(); }
});

test("La force : une ligne par série, le maintien en secondes, la réserve quand elle est notée", async () => {
  const { page, context } = await connu(`/journal?session=${FORCE}`);
  try {
    await pose(page);
    const tables = await fiche(page).locator("table[data-series]").evaluateAll((ts) => ts.map((t) => [...t.rows].map((r) => [...r.cells].map((c) => c.innerText.replace(/\s+/g, " ").trim()))));
    assert.deepEqual(tables[0], [["Série", "Kilos", "Répétitions", "En réserve"], ["1", "100", "10", "3"], ["2", "97,5", "10", ""]]);
    assert.deepEqual(tables[1], [["Série", "Durée"], ["1", "45 s"], ["2", "60 s"]]);
    assert.match(plat(await fiche(page).innerText()), /Squat, barre/);
  } finally { await context.close(); }
});

test("Un record qui s'écrit comme l'ancien ne s'annonce pas : « Ancien record : 11,3 km » sous 11,3 km ne dit rien", async () => {
  const { page, context } = await connu("/journal");
  try {
    await page.evaluate((l) => { window.state.history.push(l); window.dispatchEvent(new Event("titan:history-updated")); }, course(id(51), 0, 11.31, 80));
    await page.locator(`[data-open="${id(51)}"]`).click();
    await pose(page);
    assert.doesNotMatch(plat(await fiche(page).innerText()), /Ancien record : 11,3 km/);
  } finally { await context.close(); }
});

test("Un record de cette séance se lit et mène à sa page", async () => {
  const { page, context } = await connu("/journal");
  try {
    await page.evaluate((l) => { window.state.history.push(l); window.dispatchEvent(new Event("titan:history-updated")); }, course(id(50), 0, 18, 100));
    await page.locator(`[data-open="${id(50)}"]`).click();
    await pose(page);
    const r = fiche(page).locator("[data-record]").first();
    assert.match(plat(await r.innerText()), /Plus longue distance .*Ancien record : 11,3 km.* 18\s?km/);
    await r.click();
    await page.waitForURL(/\/records\?sport=running&record=distance/);
    await page.locator("[data-marque]").waitFor();
  } finally { await context.close(); }
});

/* ---------- Corriger ---------- */
const corriger = async (page) => { await page.locator('[data-action="menu"]').click(); await feuille(page).locator('[data-menu="corriger"]').click(); await page.locator("form[data-corriger]").waitFor(); };
/** Le serveur simulé applique la correction comme titan_update_training_session, et note ce qu'il a reçu. */
const serveurCorrige = (page) => page.evaluate(() => {
  const vrai = window.titanClient.rpc.bind(window.titanClient); window.recus = [];
  window.titanClient.rpc = (nom, a) => {
    if (nom !== "titan_update_training_session") return vrai(nom, a);
    window.recus.push(structuredClone(a.p_patch));
    const l = [...window.state.history, ...(window.state.archivedHistory || [])].find((x) => x.id === a.p_id);
    const reponse = window.refuser ? { data: null, error: { message: window.refuser } } : { data: { ...window.TitanSessions.applyLocally(l, a.p_patch), user_id: window.state.user.id, syncStatus: "confirmed" }, error: null };
    const p = Promise.resolve(reponse); return Object.assign(p, { setHeader: () => p });
  };
});

test("Corriger : seules les valeurs changées partent, la séance se met à jour et le retour reste juste", async () => {
  const { page, context, erreurs } = await connu("/journal");
  try {
    await serveurCorrige(page);
    await page.locator(`[data-open="${COURSE}"]`).click(); await pose(page);
    await corriger(page);
    const f = page.locator("form[data-corriger]");
    assert.equal(await f.locator('[data-k="distance"]').inputValue(), "11,3");
    assert.equal(await f.locator('[data-k="elevation"]').inputValue(), "96");
    assert.equal(await f.locator('[data-k="note"]').inputValue(), "Bonnes jambes.");
    await page.locator("[data-enregistrer]").click();
    await feuille(page).locator('[role="alert"]', { hasText: "Rien n’a changé" }).waitFor();
    assert.deepEqual(await page.evaluate(() => window.recus), []);
    await f.locator('[data-k="distance"]').fill("12,4");
    await f.locator('[data-k="note"]').fill("Encore meilleures jambes.");
    await page.locator("[data-enregistrer]").click();
    await page.waitForFunction(() => window.recus.length === 1);
    assert.deepEqual(await page.evaluate(() => window.recus[0]), { val: 12.4, note: "Encore meilleures jambes." });
    await page.locator("form[data-corriger]").waitFor({ state: "detached" });
    await page.locator(".toast", { hasText: "Séance corrigée" }).waitFor();
    assert.equal((await mesures(page))[0], "12,4kmDistance");
    await page.goBack();
    await page.waitForFunction(() => !location.search);
    assert.match(plat(await page.locator(`[data-open="${COURSE}"]`).innerText()), /12,4\s?km/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("R4 : corriger la durée d'une sortie : la fiche et le journal disent la durée corrigée, le message dit que l'XP ne change pas", async () => {
  const { page, context, erreurs } = await connu("/journal");
  try {
    await serveurCorrige(page);
    // Une sortie lue dans un fichier : 180 minutes, et l'effort que le compte avait calculé dessus.
    await page.evaluate(() => {
      window.state.history = [...window.state.history, { id: "fixture-sortie", client_event_id: "fixture-sortie", user_id: window.state.user.id, sport: "hiking", val: 12, unit: "km", xp: 1350, revision: 1, date: new Date(Date.now() - 5 * 3600000).toISOString(), syncStatus: "confirmed",
        details: { client_event_id: "fixture-sortie", duration: 180, val2: 180, hasGpx: true, gpxStats: { movingMinutes: 180, elapsedMinutes: 200 }, effort: { minutes: 180, effort_minutes: 135, xp: 1350, estimated: false } } }];
      window.dispatchEvent(new Event("titan:history-updated"));
    });
    await page.locator('[data-open="fixture-sortie"]').click(); await pose(page); await corriger(page);
    const f = page.locator("form[data-corriger]");
    await f.locator('[data-k="durH"]').fill("2");
    await page.locator("[data-enregistrer]").click();
    await page.locator("form[data-corriger]").waitFor({ state: "detached" });
    assert.deepEqual(await page.evaluate(() => window.recus), [{ duration: 120 }]);
    assert.match(plat(await page.locator(".toast", { hasText: "Séance corrigée" }).innerText()), /Séance corrigée : 2 h au lieu de 3 h\. Ton XP ne change pas\./);
    const lue = await page.evaluate(() => { const l = window.state.history.find((x) => x.id === "fixture-sortie"), e = window.TitanProgress.effortOf(l); return { xp: l.xp, fichier: l.details.gpxStats.movingMinutes, source: l.details.gpxStats.durationSource, minutes: e.minutes, effortXp: e.xp }; });
    assert.deepEqual(lue, { xp: 1350, fichier: 180, source: "declared", minutes: 120, effortXp: 1350 });
    assert.ok((await mesures(page)).some((m) => /2\s?h/.test(m)), "la fiche dit deux heures");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Corriger : une ancienne séance garde toutes ses auto-évaluations", async () => {
  const JUGEES = { sparring_intensity: 8, pain_before: 2, pain_after: 5, technical_difficulty: 7 };
  const { page, context, erreurs } = await connu("/journal");
  try {
    await serveurCorrige(page);
    await page.evaluate((extras) => {
      window.state.history = [...window.state.history, { id: "fixture-boxe", client_event_id: "fixture-boxe", user_id: window.state.user.id, sport: "boxing", val: 60, unit: "min", xp: 200, date: new Date(Date.now() - 3600000).toISOString(),
        details: { client_event_id: "fixture-boxe", duration: 60, bio: { rpe: 7 }, extras: { rounds: 6, ...extras } } }];
      window.dispatchEvent(new Event("titan:history-updated"));
    }, JUGEES);
    await page.locator('[data-open="fixture-boxe"]').click(); await pose(page); await corriger(page);
    const f = page.locator("form[data-corriger]");
    assert.equal(await f.locator('[data-k="extras.sparring_intensity"]').inputValue(), "8", "ce que le sport connaît encore se lit et se corrige");
    await f.locator('[data-k="extras.rounds"]').fill("7");
    await page.locator("[data-enregistrer]").click();
    await page.waitForFunction(() => window.recus.length === 1);
    await page.locator("form[data-corriger]").waitFor({ state: "detached" });
    const extras = await page.evaluate(() => window.state.history.find((x) => x.id === "fixture-boxe").details.extras);
    for (const [k, v] of Object.entries({ ...JUGEES, rounds: 7 })) assert.equal(Number(extras[k]), v, k);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Corriger : une valeur impossible se dit à sa place, rien ne part", async () => {
  const { page, context } = await connu(`/journal?session=${COURSE}`);
  try {
    await pose(page); await serveurCorrige(page); await corriger(page);
    const f = page.locator("form[data-corriger]"), envoyer = page.locator("[data-enregistrer]");
    const essais = [["distance", "0", /supérieure à zéro|distance/i], ["durH", "30", /24 heures/], ["elevation", "15000", /12\s000 m/], ["distance", "400", /./], ["date", "2099-01-01T10:00", /date/i]];
    for (const [champ, valeur, dit] of essais) {
      const c = f.locator(`[data-k="${champ}"]`), avant = await c.inputValue();
      await c.fill(valeur); await envoyer.click();
      const alerte = f.locator('[role="alert"]:not(:empty)');
      await alerte.waitFor(); assert.match(plat(await alerte.innerText()), dit, champ);
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.k), champ, "le champ à corriger prend le curseur");
      await c.fill(avant);
    }
    assert.deepEqual(await page.evaluate(() => window.recus), []);
    // Un refus du compte garde la saisie.
    await page.evaluate(() => { window.refuser = "CONFLICT"; });
    await f.locator('[data-k="distance"]').fill("12"); await envoyer.click();
    await feuille(page).locator('[role="alert"]', { hasText: /autre appareil/ }).waitFor();
    assert.equal(await f.locator('[data-k="distance"]').inputValue(), "12");
    assert.equal(await envoyer.isDisabled(), false);
  } finally { await context.close(); }
});

test("Corriger la force et l'escalade : les séries gardent leur nature, le détail par cotation ne ment pas", async () => {
  const { page, context, aller } = await connu("/journal", { changer: (d) => { carnet(d); d.history.find((l) => l.id === FORCE).details.exercises.pop(); } });
  try {
    await serveurCorrige(page);
    await page.locator(`[data-open="${FORCE}"]`).click(); await pose(page); await corriger(page);
    const f = page.locator("form[data-corriger]");
    await f.locator('[data-k="poids"]').nth(1).fill("102,5");
    await f.locator("[data-ajouter-serie]").click();
    assert.equal(await f.locator('[data-k="poids"]').nth(2).inputValue(), "102,5", "la nouvelle série reprend la précédente");
    await f.locator("[data-retirer-serie]").first().click();
    await page.locator("[data-enregistrer]").click();
    await page.waitForFunction(() => window.recus.length === 1);
    assert.deepEqual(await page.evaluate(() => window.recus[0]), { exercises: [{ name: "Squat", kind: "weighted", variant: "barre", equipment: "", setRows: [{ weight: 102.5, reps: 10, rir: null }, { weight: 102.5, reps: 10, rir: null }] }] });
    await aller("/journal"); await serveurCorrige(page);
    await page.locator(`[data-open="${BLOC}"]`).click(); await pose(page); await corriger(page);
    await f.locator('[data-k="best"]').fill("9Z"); await page.locator("[data-enregistrer]").click();
    await f.locator('[role="alert"]', { hasText: /9Z/ }).waitFor();
    await f.locator('[data-k="best"]').fill("7A"); await f.locator('[data-k="successes"]').fill("30"); await page.locator("[data-enregistrer]").click();
    await f.locator('[role="alert"]', { hasText: /essais/ }).waitFor();
    await f.locator('[data-k="successes"]').fill("12"); await page.locator("[data-enregistrer]").click();
    await page.waitForFunction(() => window.recus.length === 1);
    assert.deepEqual(await page.evaluate(() => window.recus[0]), { extras: { max_done: "7A", attempts: 20, successful_routes: 12, grades: null } });
  } finally { await context.close(); }
});

test("Un maintien chronométré ne se corrige pas série par série : le reste, si", async () => {
  const { page, context } = await connu(`/journal?session=${FORCE}`);
  try {
    await pose(page); await corriger(page);
    const f = page.locator("form[data-corriger]");
    assert.equal(await f.locator('[data-k="poids"]').count(), 0);
    assert.equal(await f.locator('[data-k="durM"]').count(), 1);
  } finally { await context.close(); }
});

test("Archiver se fait tout de suite et se défait ; une séance archivée se restaure, sans se corriger ni se partager", async () => {
  const { page, context, aller, erreurs } = await connu("/journal");
  try {
    await serveurCorrige(page);
    await page.locator(`[data-open="${COURSE}"]`).click(); await pose(page);
    await page.locator('[data-action="menu"]').click(); await feuille(page).locator('[data-menu="archiver"]').click();
    await page.locator(".toast", { hasText: "Séance archivée" }).waitFor();
    await page.waitForFunction(() => !location.search);
    assert.equal(await page.locator(`[data-liste] [data-open="${COURSE}"]`).count(), 0);
    await page.locator(".toast .bt").click();
    await page.locator(`[data-liste] [data-open="${COURSE}"]`).waitFor();
    await page.locator(`[data-open="${COURSE}"]`).click(); await pose(page);
    await page.locator('[data-action="menu"]').click(); await feuille(page).locator('[data-menu="archiver"]').click();
    await page.waitForFunction(() => !location.search);
    // Les séances du serveur d'abord : arrivées plus tard, elles remplaceraient le carnet que cet essai modifie.
    await aller(`/journal?session=${BLOC}`); await pose(page); await serveurCorrige(page);
    await page.evaluate((x) => { const l = window.state.history.find((h) => h.id === x); window.state.history = window.state.history.filter((h) => h !== l); window.state.archivedHistory = [{ ...l, archived_at: new Date().toISOString() }]; window.dispatchEvent(new Event("titan:history-updated")); }, BLOC);
    await fiche(page).getByText("Archivée").waitFor();
    assert.equal(await page.locator('[data-action="partager"]').count(), 0);
    await page.locator('[data-action="menu"]').click();
    assert.deepEqual((await feuille(page).locator(".lig").allInnerTexts()).map(plat), ["Restaurer", "Signaler une anomalie"]);
    await feuille(page).locator('[data-menu="archiver"]').click();
    await page.locator(".toast", { hasText: "Séance restaurée" }).waitFor();
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

/* ---------- Une ou deux séances ? ---------- */
test("Deux sources pour un effort : un signe sur la rangée, une question et deux réponses dans la page", async () => {
  const { page, context, erreurs } = await connu("/journal");
  try {
    await page.evaluate((log) => {
      const lien = { source: "garmin", external_id: "g1", status: "linked", log_id: log, linked_log_id: log, split_log_id: null, sport: "running", started_at: new Date(Date.now() - 2 * 864e5).toISOString(), duration_minutes: 40, distance_km: 8, imported_at: new Date().toISOString(), needs_review: true, reasons: ["duration_gap"], decision: null, events: [] };
      const vrai = window.titanClient.rpc.bind(window.titanClient); window.decisions = [];
      window.titanClient.rpc = (nom, a) => {
        if (nom === "titan_session_matches_v1") return Promise.resolve({ data: [lien], error: null });
        if (nom === "titan_resolve_session_match_v1") { window.decisions.push(a); Object.assign(lien, { needs_review: false, decision: a.p_decision }); return Promise.resolve({ data: lien, error: null }); }
        return vrai(nom, a);
      };
      window.TitanMatches.invalidate(); window.dispatchEvent(new Event("titan:history-updated"));
    }, COURSE);
    const rang = page.locator(`[data-liste] [data-open="${COURSE}"]`);
    await rang.locator("[data-alerte]", { hasText: "À vérifier" }).waitFor();
    await rang.click(); await pose(page);
    await fiche(page).locator("[data-verifier]").click();
    const q = feuille(page);
    assert.equal(plat(await q.locator("h2").first().innerText()), "Une ou deux séances ?");
    assert.match(plat(await q.innerText()), /Garmin/); assert.match(plat(await q.innerText()), /Durée/);
    assert.deepEqual((await q.locator("[data-decision]").allInnerTexts()).map(plat), ["Oui, même séance", "Non, deux séances"]);
    await q.locator('[data-decision="same"]').click();
    await page.waitForFunction(() => window.decisions.length === 1);
    assert.deepEqual(await page.evaluate(() => window.decisions[0]), { p_source: "garmin", p_external_id: "g1", p_decision: "same" });
    await fiche(page).locator("[data-verifier]").waitFor({ state: "detached" });
    // Le choix reste réversible, dans le menu.
    await page.locator('[data-action="menu"]').click(); await feuille(page).locator('[data-menu="sources"]').click();
    assert.equal(plat(await feuille(page).locator("[data-decision]").innerText()), "Séparer en deux séances");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Une séance corrigée garde l'histoire de ses modifications, dans le menu", async () => {
  const { page, context } = await connu("/journal");
  try {
    await page.evaluate((x) => {
      window.state.history.find((l) => l.id === x).revision = 2;
      const vrai = window.titanClient.rpc.bind(window.titanClient);
      window.titanClient.rpc = (nom, a) => (nom === "titan_session_changes_v1" ? Promise.resolve({ data: [{ at: "2026-10-02T08:00:00Z", revision: 2, changes: [{ field: "val", unit: "km", before: 10.4, after: 11.3 }] }], error: null }) : vrai(nom, a));
    }, COURSE);
    await page.locator(`[data-open="${COURSE}"]`).click(); await pose(page);
    await page.locator('[data-action="menu"]').click(); await feuille(page).locator('[data-menu="modifications"]').click();
    assert.match(plat(await feuille(page).innerText()), /Modifications .*Distance : 10,4 → 11,3 km/);
  } finally { await context.close(); }
});

/* ---------- Pas encore dans le compte ---------- */
const enFile = (page, etat) => page.evaluate(([x, etat]) => {
  const l = { ...window.state.history.find((h) => h.id === x), syncStatus: etat.status, syncReason: etat.reason };
  window.state.history = window.state.history.map((h) => (h.id === x ? l : h));
  window.TitanQueue.list = () => [{ key: "q1", ownerId: window.state.user.id, attempts: 1, payload: { ...l, details: { ...l.details, client_event_id: x } }, ...etat }];
  window.dispatchEvent(new Event("titan:history-updated"));
}, [COURSE, etat]);

test("Corriger : un nombre mal écrit se dit, il ne devient jamais zéro", async () => {
  const force = await connu(`/journal?session=${FORCE}`);
  try {
    const { page } = force;
    await page.evaluate((f) => { const l = window.state.history.find((x) => x.id === f); l.details.exercises = l.details.exercises.slice(0, 1); window.dispatchEvent(new Event("titan:history-updated")); }, FORCE);
    await pose(page); await serveurCorrige(page); await corriger(page);
    const f = page.locator("form[data-corriger]"), envoyer = page.locator("[data-enregistrer]");
    for (const [champ, valeur] of [["poids", "82,5 kg"], ["poids", "abc"], ["reps", "dix"], ["rir", "?"], ["durH", "1h"], ["durM", "douze"]]) {
      const c = f.locator(`[data-k="${champ}"]`).first(), avant = await c.inputValue();
      await c.fill(valeur); await envoyer.click();
      const alerte = f.locator('[role="alert"]:not(:empty)');
      await alerte.waitFor(); assert.match(plat(await alerte.innerText()), /Il faut un nombre/, `${champ} : ${valeur}`);
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.k), champ);
      await c.fill(avant);
    }
    assert.deepEqual(await page.evaluate(() => window.recus), []);
  } finally { await force.context.close(); }
  const { page, context } = await connu(`/journal?session=${BLOC}`);
  try {
    await pose(page); await serveurCorrige(page); await corriger(page);
    const f = page.locator("form[data-corriger]"), c = f.locator('[data-k="attempts"]');
    await c.fill("vingt"); await page.locator("[data-enregistrer]").click();
    await f.locator('[role="alert"]', { hasText: "Il faut un nombre" }).waitFor();
    assert.deepEqual(await page.evaluate(() => window.recus), []);
  } finally { await context.close(); }
});

test("Envoyer depuis la page d'une séance dit combien sont parties", async () => {
  const { page, context } = await connu(`/journal?session=${COURSE}`);
  try {
    await pose(page);
    await enFile(page, { status: "pending" });
    await page.evaluate(() => { window.flushPendingTrainingLogs = async () => ({ sent: 3, remaining: 0 }); });
    await fiche(page).locator('[data-envoi-action="send"]').click();
    await page.locator(".toast", { hasText: "3 séances envoyées" }).waitFor();
  } finally { await context.close(); }
});

test("Une séance refusée : son motif, « Corriger et renvoyer », et la retirer se confirme", async () => {
  const { page, context, erreurs } = await connu("/journal");
  try {
    await enFile(page, { status: "error", reason: "Distance impossible", code: "SESSION_INVALID" });
    const rang = page.locator(`[data-liste] [data-open="${COURSE}"]`);
    assert.match(plat(await rang.locator("[data-alerte]").innerText()), /À corriger/);
    await rang.click(); await pose(page);
    const etat = fiche(page).locator("[data-envoi]");
    assert.match(plat(await etat.innerText()), /Distance impossible/);
    assert.equal(await page.locator('[data-action="partager"]').count(), 0, "une séance refusée ne se partage pas");
    await page.evaluate(() => { window.TitanQueue.remove = async (cle) => { window.retiree = cle; window.TitanQueue.list = () => []; }; });
    await etat.locator('[data-envoi-action="discard"]').click();
    await feuille(page).getByRole("button", { name: "Retirer", exact: true }).click();
    await page.waitForFunction(() => window.retiree === "q1" && !location.search);
    assert.equal(await page.locator(`[data-liste] [data-open="${COURSE}"]`).count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Une séance refusée repart corrigée, à la place de l'ancienne", async () => {
  const { page, context } = await connu("/journal");
  try {
    await enFile(page, { status: "error", reason: "Distance impossible", code: "SESSION_INVALID" });
    await page.locator(`[data-liste] [data-open="${COURSE}"]`).click(); await pose(page);
    await page.route("**/training?**", (r) => r.fulfill({ contentType: "text/html", body: "<p>saisie</p>" }));
    await fiche(page).locator('[data-envoi-action="correct"]').click();
    await page.waitForURL(/\/training\?sport=running/);
    const pris = await page.evaluate(() => JSON.parse(sessionStorage.getItem("titan_duplicate_session")));
    assert.equal(pris.replaces, "q1"); assert.equal(pris.log.client_event_id, COURSE);
  } finally { await context.close(); }
});

test("Refaire reprend la séance dans la saisie", async () => {
  const { page, context } = await connu(`/journal?session=${COURSE}`);
  try {
    await pose(page);
    await fiche(page).locator("[data-refaire]").click();
    await page.waitForURL(/\/training/);
    await page.locator('[data-k="distance"]').waitFor();
    assert.equal(await page.locator('[data-k="distance"]').inputValue(), "11,3");
    assert.equal(await page.locator("[data-rpe]").getAttribute("data-vide"), "", "l'effort de ce jour-là ne se recopie pas");
  } finally { await context.close(); }
});

test("Signaler une anomalie ouvre l'assistance avec la séance déjà nommée", async () => {
  const { page, context } = await connu(`/journal?session=${COURSE}`);
  try {
    await pose(page);
    await page.locator('[data-action="menu"]').click(); await feuille(page).locator('[data-menu="anomalie"]').click();
    await page.waitForURL(/\/service/);
    // Le formulaire est ouvert ou fermé selon le réglage du site : la séance est nommée dans l'un comme dans l'autre.
    await page.waitForFunction(() => /Course à pied/.test(document.querySelector("main textarea")?.value || "")
      || [...document.querySelectorAll('a[href^="mailto:"]')].some((a) => /Course à pied/.test(decodeURIComponent(a.href))));
    assert.equal(await page.evaluate(() => sessionStorage.getItem("titan_signaler_seance")), null, "la note est lue une seule fois");
  } finally { await context.close(); }
});

test("Le tracé va d'un bord à l'autre, sur les courbes de niveau de la marque ; les boutons ne touchent pas la cloche", async () => {
  for (const [width, height] of [[360, 740], [390, 844], [834, 1112]]) {
    const { page, context } = await connu("/journal", { width, height });
    try {
      await avecTrace(page);
      await page.locator(`[data-open="${COURSE}"]`).click();
      await pose(page);
      const vu = await page.evaluate(() => {
        const boite = (e) => { const r = e?.getBoundingClientRect(); return r && r.width ? { g: Math.round(r.left), d: Math.round(r.right), h: r.top, b: r.bottom } : null; }, trace = document.querySelector("[data-trace]");
        return { trace: boite(trace), bord: Math.round(document.querySelector("main").getBoundingClientRect().left), cloche: boite(document.querySelector(".coq-cloche")), actions: boite(document.querySelector(".pg-actions")),
          fond: getComputedStyle(trace, "::before").maskImage, ronds: trace.querySelectorAll("circle").length };
      });
      assert.deepEqual([vu.trace.g, vu.trace.d], [vu.bord, width], `${width} px`);
      assert.ok(!vu.cloche || vu.actions.d <= vu.cloche.g || vu.actions.g >= vu.cloche.d || vu.actions.b <= vu.cloche.h, `${width} px : boutons ${JSON.stringify(vu.actions)}, cloche ${JSON.stringify(vu.cloche)}`);
      assert.match(vu.fond, /contours/);
      const dessine = await page.evaluate(async (adresse) => { const image = new Image(); image.src = adresse; return image.decode().then(() => true, () => false); }, vu.fond.match(/url\("([^"]+)"\)/)[1]);
      assert.ok(dessine, "les courbes de niveau se dessinent vraiment");
      assert.equal(vu.ronds, 1, "un seul anneau : le départ");
      await page.goto(page.url().replace(COURSE, FORCE)); await pose(page);
      const sans = await page.evaluate(() => { const b = (q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r && r.width ? r : null; }, c = b(".coq-cloche"), a = b(".pg-actions"); return !c || a.right <= c.left || a.bottom <= c.top; });
      assert.ok(sans, `${width} px, sans tracé : les boutons touchent la cloche`);
    } finally { await context.close(); }
  }
});
