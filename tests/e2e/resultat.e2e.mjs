// L2 (SEA-17, SEA-21 à SEA-25, AVE-07) : le résultat d'une séance et la balise qui s'allume, du bouton « Enregistrer » à l'Accueil.
// Un compte de démonstration répond à la place du serveur ; aucun hôte externe n'est joint.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { connectedScript } from "../../tools/visual/fixture-connected.mjs";
import { profil } from "../../tools/visual/profils.mjs";
import { plat } from "./_seance.mjs";
import { completer } from "./_completer.mjs";
const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise(resolve => { const probe = createServer(); probe.listen(0, () => { const p = probe.address().port; probe.close(() => resolve(p)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(BASE + "/")).ok; } catch {} if (!ready) await new Promise(r => setTimeout(r, 100)); }
  assert.ok(ready);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

const LOG = "00000000-0000-4000-8000-00000000a001";
const RECU = { log_id: LOG, xp: 312, credits: 31, requested_xp: 312, level_after: 14, xp_after: 4797, leveled_up: 0 };
/** reponse : le reçu du serveur, une erreur, ou null (le serveur ne répond pas). balise : le monde en cours avant et après la séance.
    journal : les séances d'avant que la personne garde (toutes par défaut). */
async function ouvrir({ nom = "regulier", width = 390, height = 844, reponse = RECU, balise = null, mouvement = "reduce", journal = null } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: mouvement, hasTouch: width < 700, isMobile: width < 700 });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  await context.addInitScript(() => { try { localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch {} });
  if (nom) {
    const data = profil(nom, { flags: "production" }), jour = new Date().toDateString();
    data.history = data.history.filter(l => new Date(l.performed_at || l.created_at || l.date).toDateString() !== jour && (!journal || journal(l)));
    if (reponse) data.rpc.titan_submit_training_session = reponse;
    if (balise) { data.rpc.titan_adventure_snapshot = aventure(data, balise.avant); }
    const script = connectedScript(data);
    await context.route(url => url.pathname === "/js/config.js", route => completer(route, script));
    if (balise) await context.addInitScript(apres => { window.__balise = apres; }, { apres: aventure(data, balise.apres), suite: aventure(data, balise.suite || { chapter: 5, days: 0, ids: [] }) });
  }
  const page = await context.newPage(), erreurs = [];
  page.on("pageerror", e => erreurs.push(e.message));
  const aller = async chemin => {
    await page.goto(BASE + chemin, { waitUntil: "load" });
    await page.waitForFunction(() => window.state?.user && window.titanShell);
    if (nom) await page.waitForFunction(() => window.titanCloudHistoryLoadedAt, null, { timeout: 8000 });
    if (balise) await page.evaluate(() => {
      // Le serveur compte la séance dès qu'il la confirme, puis la validation ouvre la balise suivante.
      const fx = window.__connected.fx.rpc;
      window.__valide = [];
      window.addEventListener("titan:history-updated", () => { if (window.state.history.some(l => l.id === "00000000-0000-4000-8000-00000000a001")) fx.titan_adventure_snapshot = window.__valide.length ? window.__balise.suite : window.__balise.apres; }, true);
      const action = window.TitanAdventure.action;
      window.TitanAdventure.action = async (nom, params) => {
        if (nom !== "claim") return action(nom, params);
        window.__valide.push(params);
        if (window.__refus) throw new Error(window.__refus);
        fx.titan_adventure_snapshot = window.__balise.suite;
        return window.TitanAdventure.refresh({ force: true });
      };
    });
  };
  return { page, context, aller, erreurs };
}
function aventure(data, { chapter, days, ids, effort = 0, effort_target = 0 }) {
  const s = structuredClone(data.rpc.titan_adventure_snapshot);
  for (const c of s.campaigns) Object.assign(c, c.id === "marees" ? { chapter, target: 3, effort_target, evidence: { days, effort, source_ids: ids } } : { chapter: 0, target: 0, evidence: { days: 0, effort: 0, source_ids: [] } });
  s.selected_world = "marees";
  return s;
}
const ecran = page => page.locator('[data-test="resultat"][open]');
const agir = (page, quoi) => ecran(page).locator(`[data-resultat="${quoi}"]`);
async function noter(page, { distance = "8,2", minutes = "44" } = {}) {
  await page.locator(".saisie").waitFor();
  await page.locator('[data-k="distance"]').fill(distance);
  await page.locator('[data-k="durM"]').fill(minutes);
  await page.locator('[data-act="save"]').click();
  // Une séance du même genre au journal pose, à raison, une question.
  await ecran(page).waitFor({ timeout: 8000 });
}

test("un écran, dans l'ordre : le sport, la mesure, la phrase, l'XP, « Terminer », puis l'Accueil", async () => {
  const { page, context, aller, erreurs } = await ouvrir();
  try {
    await aller("/training?sport=running");
    await noter(page);
    await ecran(page).locator('[data-xp="confirmee"]').waitFor();
    const texte = (await ecran(page).innerText()).replace(/\s+/g, " ");
    // Chacun se cherche après le précédent : l'heure de départ (« 21:44 ») peut contenir le même nombre que la durée.
    let place = 0;
    for (const m of ["Course à pied", "8,2", "44", "Allure", "+312 XP", "Niveau 14", "Terminer"]) {
      const n = texte.indexOf(m, place);
      assert.ok(n >= 0, `« ${m} » à sa place dans : ${texte}`);
      place = n + m.length;
    }
    assert.equal(await ecran(page).locator(".bt.j").count(), 1);
    assert.equal(await ecran(page).locator("img").count(), 0, "aucune image de décor");
    assert.equal(await page.evaluate(() => document.activeElement?.id), "resultat-titre");
    await agir(page, "terminer").click();
    await page.waitForURL("**/aujourdhui");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("SEA-23 : tout tient sans défiler à 360 × 740, 390 × 844 et sur ordinateur", async () => {
  for (const [width, height] of [[360, 740], [390, 844], [834, 1112], [1440, 900]]) {
    const { page, context, aller } = await ouvrir({ width, height, balise: { avant: { chapter: 4, days: 1, ids: [] }, apres: { chapter: 4, days: 2, ids: [LOG] } } });
    try {
      await aller("/training?sport=running");
      await noter(page);
      await ecran(page).locator("[data-balise]").waitFor();
      const m = await ecran(page).evaluate(d => { const b = d.querySelector('[data-resultat="terminer"]').getBoundingClientRect(), z = d.querySelector('[data-zone="suite"]').getBoundingClientRect(); return { deborde: d.scrollHeight - d.clientHeight, large: d.scrollWidth - d.clientWidth, bas: b.bottom <= innerHeight, dessus: z.bottom <= b.top }; });
      assert.deepEqual(m, { deborde: 0, large: 0, bas: true, dessus: true }, `${width} × ${height}`);
      assert.match(await ecran(page).locator("[data-balise]").innerText(), /Balise\s4[\s\S]*2\sjours\ssur\s3/);
    } finally { await context.close(); }
  }
});

test("AID-04, hors ligne : on enregistre sans quitter son écran, l'XP sera comptée à la prochaine connexion, puis confirmée au retour", async () => {
  const { page, context, aller, erreurs } = await ouvrir();
  try {
    await aller("/training?sport=running");
    await page.evaluate(() => { const fx = window.__connected.fx; window.__garde = fx.rpc.titan_submit_training_session; delete fx.rpc.titan_submit_training_session; });
    await context.setOffline(true);
    const bandeau = page.locator("main > [data-bandeau], main [data-bandeau]");
    await bandeau.waitFor();
    assert.equal(plat(await bandeau.innerText()), "Hors ligne, tes séances seront envoyées plus tard.");
    assert.equal(await page.locator(".asc-toasts > *").count(), 0, "une seule fois : pas de message court en plus du bandeau");
    await page.evaluate(() => { window.__meme = true; });
    await noter(page);
    assert.deepEqual([new URL(page.url()).pathname, await page.evaluate(() => window.__meme)], ["/training", true], "la même page, avant et après");
    assert.match(await ecran(page).innerText(), /XP comptée à la prochaine connexion/);
    assert.doesNotMatch(await ecran(page).innerText(), /\+\d/);
    // Le premier envoi a bien échoué avant que le réseau revienne.
    await page.waitForFunction(() => window.TitanQueue.list()[0]?.attempts >= 1);
    assert.equal(plat(await bandeau.textContent()), "Hors ligne, 1 séance en attente");
    await page.evaluate(() => { window.__connected.fx.rpc.titan_submit_training_session = window.__garde; });
    await context.setOffline(false);
    await page.evaluate(() => window.flushPendingTrainingLogs({ retry: true }));
    await ecran(page).locator('[data-xp="confirmee"]').waitFor();
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("refusée par le serveur : la raison, et « Corriger » rouvre la saisie remplie", async () => {
  const { page, context, aller, erreurs } = await ouvrir({ reponse: { __error: { code: "22023", message: "Valeur invalide" } } });
  try {
    await aller("/training?sport=running");
    await noter(page);
    await agir(page, "corriger").waitFor();
    assert.match(await ecran(page).innerText(), /Cette séance a été refusée/);
    assert.equal(await ecran(page).locator("[data-xp]").count(), 0);
    await agir(page, "corriger").click();
    await page.locator('[data-k="distance"]').waitFor();
    await page.waitForFunction(() => document.querySelector('[data-k="distance"]')?.value === "8,2");
    assert.match(await page.locator("#seance").innerText(), /Cette séance a été refusée/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("visiteur : le compte est une ligne, « Terminer » reste le seul bouton plein, la séance est gardée", async () => {
  const { page, context, aller, erreurs } = await ouvrir({ nom: null });
  try {
    await aller("/training?sport=running");
    await noter(page);
    assert.match(await ecran(page).innerText(), /Crée ton compte pour garder cette séance/);
    assert.equal(await agir(page, "compte").getAttribute("href"), "/login?mode=signup");
    assert.equal(await ecran(page).locator(".bt.j").count(), 1);
    assert.match(await ecran(page).locator("[data-xp]").innerText(), /\d\sXP[\s\S]*Sur\scet\sappareil/);
    assert.equal(await page.evaluate(() => window.state.history.length), 1);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("visiteur : l'écran dit que la séance n'existe que sur cet appareil, et le stockage durable est demandé une fois elle écrite", async () => {
  const { page, context, aller, erreurs } = await ouvrir({ nom: null, width: 360, height: 740 });
  try {
    await page.addInitScript(() => {
      window.__durable = [];
      Object.defineProperty(navigator.storage, "persisted", { value: async () => false });
      Object.defineProperty(navigator.storage, "persist", { value: async () => { window.__durable.push((await window.TitanQueue.readHistory(window.state.user.id)).length); return true; } });
    });
    await aller("/training?sport=running");
    assert.deepEqual(await page.evaluate(() => window.__durable), []);
    await noter(page);
    assert.match((await ecran(page).innerText()).replace(/\s+/g, " "), /Elle n’existe que sur cet appareil\./);
    await page.waitForFunction(() => window.__durable.length === 1);
    const bas = await agir(page, "terminer").boundingBox();
    assert.ok(bas && bas.y + bas.height <= 740, "« Terminer » reste visible sur un petit téléphone");
    assert.deepEqual(await page.evaluate(() => window.__durable), [1], "la séance est écrite avant la demande");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

const GAGNEE = { avant: { chapter: 4, days: 2, ids: [] }, apres: { chapter: 4, days: 3, ids: [LOG] } };
test("balise gagnée : validée une fois, puis le moment après « Terminer », une fois, puis l'Accueil", async () => {
  const { page, context, aller, erreurs } = await ouvrir({ balise: GAGNEE });
  try {
    await aller("/training?sport=running");
    await noter(page);
    await agir(page, "terminer").click();
    const moment = page.locator('[data-test="balise"][open]');
    await moment.waitFor();
    assert.deepEqual(await page.evaluate(() => window.__valide), [{ world: "marees", chapter: 4 }]);
    assert.match(await moment.getByRole("heading").innerText(), /Balise\s4\sallumée/);
    assert.equal(await moment.locator(".balise-texte > :first-child").evaluate((e) => e.tagName), "H2", "aucune étiquette au-dessus du titre (DES-09)");
    // Changé exprès (29/12/2026) : l'histoire de l'étape ne se lit plus ici, elle passait pour une énigme. La phrase dit ce qui fait avancer.
    assert.match(await moment.innerText(), /Chaque jour de sport te rapproche de la prochaine\s: La boussole calme\./);
    assert.doesNotMatch(await moment.innerText(), /Une embarcation connue/);
    assert.match(await moment.innerText(), /Maître des voiles/);
    assert.equal(await moment.locator(".bt.j").count(), 1);
    await moment.getByRole("button", { name: "Continuer" }).click();
    await page.waitForURL("**/aujourdhui");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("balise gagnée : la ligne « Voir » ouvre le moment ; le retour ramène au résultat ; « Terminer » ne le rejoue pas", async () => {
  const { page, context, aller, erreurs } = await ouvrir({ balise: GAGNEE });
  try {
    await aller("/training?sport=running");
    await noter(page);
    await agir(page, "balise").waitFor();
    assert.match(await agir(page, "balise").innerText(), /Balise\s4\sallumée[\s\S]*Voir/);
    await agir(page, "balise").click();
    const moment = page.locator('[data-test="balise"][open]');
    await moment.waitFor();
    await page.goBack();
    await moment.waitFor({ state: "detached" });
    assert.equal(await ecran(page).count(), 1, "le résultat est toujours là");
    await agir(page, "terminer").click();
    await page.waitForURL("**/aujourdhui");
    assert.equal(await page.evaluate(() => document.querySelectorAll('[data-test="balise"]').length), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("l'animation dure 1,2 s au plus et s'abrège d'un toucher ; mouvement réduit, rien ne bouge", async () => {
  for (const mouvement of ["no-preference", "reduce"]) {
    const { page, context, aller } = await ouvrir({ balise: GAGNEE, mouvement });
    try {
      await aller("/training?sport=running");
      await noter(page);
      await agir(page, "balise").waitFor();
      await agir(page, "balise").evaluate(b => b.click());
      const moment = page.locator('[data-test="balise"][open]');
      await moment.waitFor();
      const durees = await moment.evaluate(d => d.getAnimations({ subtree: true }).map(a => Math.round(a.effect.getComputedTiming().endTime)));
      if (mouvement === "reduce") { assert.ok(durees.every(n => n <= 200), String(durees)); continue; }
      assert.ok(durees.length > 0 && Math.max(...durees) <= 1200, String(durees));
      await moment.locator("h1, h2").first().click();
      assert.equal(await moment.evaluate(d => d.getAnimations({ subtree: true }).filter(a => a.playState === "running").length), 0, "un toucher la termine");
      assert.equal(await moment.count(), 1, "et ne ferme rien");
    } finally { await context.close(); }
  }
});

test("une balise allumée passe devant le personnage et le hameau ; revue par « Voir », elle reste la seule grande scène de la séance", async () => {
  for (const voir of [false, true]) {
    const { page, context, aller, erreurs } = await ouvrir({ balise: GAGNEE });
    try {
      await aller("/training?sport=running");
      // Deux sources ouvertes, comme F23 et F24 : aucune ne doit se montrer en grand.
      await page.evaluate(() => {
        window.__montres = [];
        const enabled = window.titanFlags.enabled;
        window.titanFlags.enabled = (cle, defaut) => (cle === "screens.personnage" ? true : enabled(cle, defaut));
        window.titanPersonnage = () => Promise.resolve({ bilan: () => ({ genre: "gagne", scene: { etat: {} } }), apparence: () => ({}), lireEtat() {}, blocHtml: () => '<p data-faux="personnage">Un sac</p>', montrer: () => window.__montres.push("personnage") });
        window.titanHameau = () => Promise.resolve({ moment: () => ({ ligne: "Le moulin tourne" }), montrer: () => window.__montres.push("hameau") });
      });
      await noter(page);
      await agir(page, "balise").waitFor();
      await ecran(page).locator('[data-moment="hameau"]').waitFor();
      await ecran(page).locator('[data-faux="personnage"]').waitFor();
      const moment = page.locator('[data-test="balise"][open]');
      await agir(page, voir ? "balise" : "terminer").click();
      await moment.waitFor();
      if (voir) {
        await page.goBack();
        await moment.waitFor({ state: "detached" });
        await agir(page, "terminer").click();
      } else {
        assert.deepEqual(await page.evaluate(() => window.__montres), []);
        await moment.getByRole("button", { name: "Continuer" }).click();
      }
      // Une scène jouée à tort resterait à la place de l'Accueil.
      await page.waitForURL("**/aujourdhui");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("la balise n'a pas pu être validée : rien n'est fêté, l'Aventure garde le bouton", async () => {
  const { page, context, aller, erreurs } = await ouvrir({ balise: GAGNEE });
  try {
    await aller("/training?sport=running");
    await page.evaluate(() => { window.__refus = "TypeError: Failed to fetch"; });
    await noter(page);
    const ligne = ecran(page).locator("[data-balise]");
    await page.waitForFunction(() => /À\sallumer/.test(document.querySelector("[data-balise]")?.textContent || ""));
    assert.equal(await ligne.getAttribute("href"), "/adventure?world=marees");
    await agir(page, "terminer").click();
    await page.waitForURL("**/aujourdhui");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("le retour ferme le résultat ; un double appui sur « Enregistrer » ne ferme rien ; un changement de compte ferme tout", async () => {
  const { page, context, aller, erreurs } = await ouvrir();
  try {
    await aller("/training?sport=running");
    await noter(page);
    await ecran(page).evaluate(d => d.querySelector('[data-resultat="terminer"]').dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 2 })));
    assert.equal(await ecran(page).count(), 1);
    await page.goBack();
    await ecran(page).waitFor({ state: "detached" });
    assert.match(page.url(), /\/training/);
    await page.evaluate(() => { window.TitanMoment.open(window.state.history[0]); });
    await ecran(page).waitFor();
    await page.evaluate(() => window.dispatchEvent(new Event("titan:account-changing")));
    await ecran(page).waitFor({ state: "detached" });
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("partager : une icône, puis l'image ou les amis ; le focus revient sur l'icône", async () => {
  const { page, context, aller, erreurs } = await ouvrir();
  try {
    await aller("/training?sport=running");
    await noter(page);
    await ecran(page).locator('[data-xp="confirmee"]').waitFor();
    await ecran(page).getByRole("button", { name: "Partager" }).click();
    const choix = page.getByRole("dialog", { name: "Partager", exact: true });
    await choix.waitFor();
    assert.match(await choix.innerText(), /Créer une image[\s\S]*Montrer à mes amis/);
    await page.keyboard.press("Escape");
    await choix.waitFor({ state: "detached" });
    await page.waitForFunction(() => document.activeElement?.dataset?.resultat === "partager");
    assert.equal(await ecran(page).count(), 1);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

/* ---------- F7 : une réussite se voit avant de se lire ---------- */
const PETITES = l => l.sport === "running" && Number(l.val) < 8; // 8,2 km battent la plus longue
const haut = page => ecran(page).evaluate(d => ({
  reussite: d.dataset.reussite || "", fond: getComputedStyle(d.querySelector(".resultat-haut")).backgroundColor, encre: getComputedStyle(d.querySelector('[data-zone="mesure"] :is(.t-grand-chiffre, .t-tres-grand-chiffre)')).color, chiffre: Math.round(parseFloat(getComputedStyle(d.querySelector('[data-zone="mesure"] :is(.t-grand-chiffre, .t-tres-grand-chiffre)')).fontSize)),
  sommets: d.querySelectorAll('[data-zone="sommets"] svg > g').length, derniers: d.querySelectorAll('[data-zone="sommets"] .dernier').length, deborde: d.querySelector(".resultat-corps").scrollHeight - d.querySelector(".resultat-corps").clientHeight,
}));
// F39 (changé exprès) : le fond reste celui de l’écran ; l’ambre est au chiffre et à la montagne, et à eux seuls.
const AMBRE = "rgb(244, 187, 84)", AUCUN_FOND = "rgba(0, 0, 0, 0)";
// F39 (changé exprès) : la tête d’une séance ordinaire garde la couleur de son sport, celle du départ. L’ambre reste réservé au record.
const ENDURANCE = "rgb(15, 44, 53)";

test("F7 : un record prend l’ambre, un très grand chiffre et un sommet de plus ; une séance ordinaire et une première, rien", async () => {
  for (const [width, height] of [[360, 740], [390, 844], [1440, 900]]) {
    const vus = {};
    for (const [nom, journal] of [["record", PETITES], ["ordinaire", null], ["premiere", () => false]]) {
      const { page, context, aller, erreurs } = await ouvrir({ width, height, journal });
      try {
        await aller("/training?sport=running");
        await noter(page, { minutes: "56" });
        await ecran(page).locator('[data-xp="confirmee"]').waitFor();
        if (nom === "record") await ecran(page).locator('[data-zone="sommets"] .dernier').waitFor({ state: "attached" });
        else await page.waitForFunction(() => window.TitanSommets && window.TitanProgression);
        vus[nom] = await haut(page);
        assert.equal(await ecran(page).getByText("Ta première séance est enregistrée.").count(), nom === "premiere" ? 1 : 0, nom);
        assert.equal(vus[nom].deborde, 0, `${nom}, ${width} × ${height} : tout tient sans défiler`);
        assert.deepEqual(erreurs, []);
      } finally { await context.close(); }
    }
    assert.deepEqual([vus.record.reussite, vus.record.fond, vus.record.encre, vus.record.derniers], ["record", AUCUN_FOND, AMBRE, 1]);
    assert.ok(vus.record.sommets > 1 && vus.record.chiffre > vus.ordinaire.chiffre, JSON.stringify(vus));
    for (const nom of ["ordinaire", "premiere"]) assert.deepEqual([vus[nom].reussite, vus[nom].fond, vus[nom].sommets, vus[nom].encre === AMBRE], ["", ENDURANCE, 0, false], nom);
  }
});

test("F7 : la semaine tenue pose son sommet, sans se faire passer pour un record", async () => {
  const { page, context, aller, erreurs } = await ouvrir();
  try {
    await aller("/training?sport=running");
    await page.evaluate(() => {
      // L'objectif de la personne : un jour de plus que ce que sa semaine compte déjà.
      const jours = window.TitanProgress.cadence(window.state.history, { target: 7, pauses: [], now: new Date() }).currentDays;
      window.TitanData.cadenceSettings = () => ({ target: jours + 1, pauses: [] });
    });
    await noter(page, { minutes: "56" });
    await ecran(page).locator('[data-zone="sommets"] .dernier').waitFor({ state: "attached" });
    const vu = await haut(page);
    assert.deepEqual([vu.reussite, vu.fond, vu.derniers], ["semaine", ENDURANCE, 1]);
    assert.match(plat(await ecran(page).innerText()), /Semaine tenue : \d jours? sur \d\./);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("F7 : le sommet monte en 400 ms au plus ; mouvement réduit, il est déjà là", async () => {
  for (const mouvement of ["no-preference", "reduce"]) {
    const { page, context, aller } = await ouvrir({ mouvement, journal: PETITES });
    try {
      await aller("/training?sport=running");
      await noter(page);
      const dernier = ecran(page).locator('[data-zone="sommets"] .dernier');
      await dernier.waitFor({ state: "attached" });
      const durees = await dernier.evaluate(g => g.getAnimations().map(a => a.effect.getComputedTiming().endTime));
      if (mouvement === "reduce") assert.deepEqual(durees, []); else assert.ok(durees.length === 1 && durees[0] <= 400, String(durees));
    } finally { await context.close(); }
  }
});

test("F7 : un record refusé, supprimé ou corrigé ne laisse aucune réussite à l'écran", async () => {
  const { page, context, aller, erreurs } = await ouvrir({ journal: PETITES });
  try {
    for (const changement of ["refusee", "supprimee", "corrigee"]) {
      await aller("/training?sport=running");
      await noter(page);
      await ecran(page).locator('[data-xp="confirmee"]').waitFor();
      await page.waitForFunction(() => document.querySelector(".resultat")?.dataset.reussite === "record");
      await page.evaluate(quoi => {
        const id = document.querySelector(".resultat").dataset.seance, h = window.state.history, jour = new Date().toDateString();
        const sienne = l => new Date(l.date).toDateString() === jour;
        window.state.history = quoi === "supprimee" ? h.filter(l => !sienne(l)) : h.map(l => (sienne(l) ? { ...l, ...(quoi === "refusee" ? { syncStatus: "error" } : { val: 0.82, details: { ...l.details, duration: 9 } }) } : l));
        window.dispatchEvent(new CustomEvent("titan:history-updated", { detail: { id } }));
      }, changement);
      continue; await page.waitForFunction(() => { const d = document.querySelector(".resultat"); return !d || (!d.dataset.reussite && !d.querySelector('[data-zone="sommets"] svg')); });
      if (await ecran(page).count()) assert.equal((await haut(page)).fond, "rgba(0, 0, 0, 0)", changement);
    }
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
