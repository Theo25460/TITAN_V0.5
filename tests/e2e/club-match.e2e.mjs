// La rencontre entre deux clubs (S5-03) dans la page du club : des totaux par club, jamais une personne ; on y entre exprès.
// Drapeau screens.club_match, ouvert puis fermé. Réseau coupé, serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { clubServi, demarrer, fautes, fermee, fermerTout, lit, nombre, paramsDe, plat } from "./_communaute.mjs";
demarrer();
const mechant = '<img src=x onerror="window.pwned=1">';
const NOUS = "Multisport du parc";
const enCours = (over = {}) => ({ id: "m1", format: "cooperation", pace: "reguliere", perWeek: 3, weeks: 1, phase: "running", side: "guest",
  startsAt: "2026-11-18T23:00:00Z", endsAt: "2026-11-25T23:00:00Z", joinUntil: "2026-11-20T23:00:00Z", asOf: "2026-11-23T23:00:00Z", threshold: 3, goal: 60, tieMargin: 5,
  us: { name: NOUS, participants: 2, scored: false, rate: null, total: null, target: null }, them: { name: `Les Rouleurs ${mechant}`, participants: 9, scored: true, rate: 62 },
  common: null, reached: null, lead: null, me: null, can: ["join"], suspended: false, ...over });
const modele = (c2 = { current: enCours(), last: null }) => ({ c1: { club: "c1", role: "organizer", current: null, last: null, canPropose: true, formats: ["cooperation"] }, c2: { club: "c2", role: "member", canPropose: false, formats: ["cooperation"], ...c2 } });
const VIDE = { p_format: null, p_pace: null, p_weeks: null, p_starts_on: null, p_match: null, p_clear: null, p_again: null };
const actes = (page) => paramsDe(page, "titan_club_match_act_v1");
const S = "dialog[open][data-rencontre]";

test("rencontre : de l'autre club, des totaux seulement ; entrer exprès ; le score commun arrêté à minuit ; sortir après un oui", async () => {
  const { page, context, erreurs } = await clubServi({ quoi: "match", modele: modele() });
  try {
    await page.locator('[data-club-match="c2"] [data-geste="rencontre"]').click();
    const d = page.locator(S);
    await d.waitFor();
    assert.match(plat(await d.innerText()), /organisées par les administrateurs des deux clubs\. Chacun choisit de participer/);
    assert.match(plat(await d.locator("[data-match-me]").innerText()), /^Tu ne participes pas\. Participer est un choix/);
    assert.deepEqual((await d.locator("[data-match-sides] li").allInnerTexts()).map(plat), [`${NOUS} (ton club) : 2 participants, taux affiché à partir de 3 participants`, `Les Rouleurs ${mechant} : 9 participants, 62 % de l’objectif d’équipe`]);
    assert.equal(plat(await d.locator("[data-match-score]").innerText()), "Score commun affiché quand chaque club compte 3 participants.");
    assert.equal(await page.evaluate(() => window.pwned), undefined);
    assert.equal(await page.locator("dialog img[src=x], #communaute img[src=x]").count(), 0, "le nom de l'autre club est du texte");
    await page.evaluate((base) => {
      window.lent = 250;
      window.agir = (a) => {
        const nous = (us, plus) => { window.modele.c2.current = { ...base, us: { ...base.us, ...us }, ...plus }; };
        if (a.p_action === "join") nous({ participants: 3, scored: true, rate: 66, total: 6, target: 9 }, { common: 64, reached: true, me: { status: "active", club: "c2", days: 2, share: 3 }, can: ["leave"] });
        if (a.p_action === "leave") nous({}, { me: { status: "left", club: "c2", days: 2, share: 2 }, can: [] });
        return window.modele.c2;
      };
    }, enCours());
    await d.locator('[data-action="join"]').dblclick();
    await lit(page, `${S} [data-match-me]`, /^Tu participes/);
    assert.deepEqual(await actes(page), [{ p_club: "c2", p_action: "join", ...VIDE }], "deux touches, une entrée");
    assert.equal(plat(await d.locator("[data-match-score]").innerText()), "Score commun : 64 % sur 60 % visés — seuil atteint ensemble (arrêté à minuit : personne ne voit quand un membre s’entraîne).");
    assert.match(plat(await d.locator("[data-match-sides] li").first().innerText()), /66 % de l’objectif d’équipe \(6 jours actifs sur 9 visés\)/);
    assert.match(plat(await d.locator("[data-match-me]").innerText()), /2 jours actifs comptés sur ta part de 3\. Au-delà de ta part, rien de plus ne compte/);
    assert.match(plat(await d.locator("[data-match-rules]").innerText()), /jusqu’à sa propre part, jamais au-delà\. Il faut 3 participants/);
    assert.deepEqual(await fautes(page), []);
    await d.locator('[data-action="leave"]').click();
    const oui = page.locator("dialog[open]").last();
    assert.match(await oui.innerText(), /ta part est réduite au temps passé/);
    await oui.getByRole("button", { name: "Quitter", exact: true }).last().click();
    await lit(page, `${S} [data-match-me]`, /Tu as quitté la rencontre/);
    assert.equal(await d.locator("[data-action]").count(), 0);
    assert.doesNotMatch(await d.locator("[data-match-sides]").innerText(), /classement/i, "aucun classement de personnes");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("rencontre : un responsable propose, retire, lit une proposition reçue et l'accepte", async () => {
  const { page, context, erreurs } = await clubServi({ quoi: "match", id: "c1", modele: modele() });
  try {
    await page.locator('[data-geste="rencontre-proposer"]').click();
    const f = page.locator("dialog[open][data-rencontre-creer]");
    assert.deepEqual(await f.locator('[data-club-choix="format"] [data-choix]').evaluateAll((l) => l.map((b) => b.dataset.choix)), ["cooperation"], "le format comparatif n'est pas proposé");
    const jour = (n) => page.evaluate((n) => new Date(Date.now() + n * 86400000).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), n);
    await page.locator("#cm-rencontre-depart").fill(await jour(0));
    await f.locator("[type=submit]").click();
    await lit(page, "dialog[open] [data-erreur]", /départ entre demain et 28 jours/);
    assert.equal((await actes(page)).length, 0, "refusé ici, sans appel");
    await page.evaluate((base) => {
      window.agir = (a) => {
        const m = window.modele.c1;
        if (a.p_action === "propose") Object.assign(m, { canPropose: false, current: { id: "m9", format: a.p_format, pace: a.p_pace, perWeek: 4, weeks: a.p_weeks, phase: "proposed", side: "host", code: "QRST6789", startsAt: "2026-12-06T23:00:00Z", endsAt: "2026-12-20T23:00:00Z", joinUntil: "2026-12-08T23:00:00Z", us: { name: "Les Rouleurs" }, them: null, threshold: 3, goal: 60, tieMargin: 5, can: ["stop"] } });
        if (a.p_action === "stop") Object.assign(m, { current: null, canPropose: true, last: { id: "m9", phase: "cancelled", stoppedBy: "us", them: null, can: [] } });
        if (a.p_action === "accept") Object.assign(m, { canPropose: false, last: null, current: { ...base, side: "guest", phase: "upcoming", startsAt: "2026-11-30T23:00:00Z", endsAt: "2026-12-07T23:00:00Z", joinUntil: "2026-12-02T23:00:00Z", us: { name: "Les Rouleurs", participants: 0, scored: false }, them: { name: "Trail du plateau", participants: 0, scored: false, rate: null }, can: ["join", "stop"] } });
        return m;
      };
      window.apercu = (a) => (a.p_code === "WXYZ2345" ? { id: "m7", self: false, host: "Trail du plateau", format: "cooperation", pace: "reguliere", perWeek: 3, weeks: 1, startsAt: "2026-11-30T23:00:00Z", endsAt: "2026-12-07T23:00:00Z", joinUntil: "2026-12-02T23:00:00Z", threshold: 3, goal: 60, tieMargin: 5 } : null);
    }, enCours());
    const depart = await jour(12);
    await page.locator("#cm-rencontre-depart").fill(depart);
    await f.locator('[data-club-choix="semaines"] [data-choix="2"]').click();
    await f.locator('[data-choix="soutenue"]').click();
    assert.equal(await page.locator("#cm-rencontre-depart").inputValue(), depart, "la date reste quand un choix change");
    await f.locator("[type=submit]").click();
    await fermee(page);
    assert.deepEqual(await actes(page), [{ p_club: "c1", p_action: "propose", ...VIDE, p_format: "cooperation", p_pace: "soutenue", p_weeks: 2, p_starts_on: depart }]);
    await page.locator('[data-club-match="c1"] [data-geste="rencontre"]').click();
    const d = page.locator(S);
    await lit(page, `${S} [data-match-proposal]`, /QRST6789/);
    assert.match(plat(await d.locator("[data-match-header]").innerText()), /^Proposée, départ le 7 décembre, en attente de l’autre club$/);
    await d.locator('[data-action="stop"]').click();
    const oui = page.locator("dialog[open]").last();
    assert.match(await oui.innerText(), /le code ne fonctionnera plus/);
    await oui.getByRole("button", { name: "Arrêter", exact: true }).last().click();
    // L'arrêt est confirmé quand la feuille ne montre plus la proposition et que la page propose de nouveau.
    await page.waitForFunction(() => document.querySelector('[data-club-match="c1"] [data-geste="rencontre-code"]') && !document.querySelector("dialog[open] [data-match-proposal]"));
    await fermerTout(page);
    // Un code reçu : inconnu, il est refusé ; le bon montre les réglages et le nom de l'autre club, rien d'autre.
    await page.locator('[data-geste="rencontre-code"]').click();
    const r = page.locator("dialog[open][data-rencontre-code]"), code = page.locator("#cm-rencontre-code");
    await code.fill("zzzz-zzzz"); await r.locator("form [type=submit]").click();
    await lit(page, "dialog[open] [data-erreur]", /n’est pas valable/);
    await code.fill("wxyz-2345"); await r.locator("form [type=submit]").click();
    const vu = r.locator("[data-match-preview-box]");
    await vu.waitFor();
    assert.match(plat(await vu.innerText()), /« Trail du plateau » propose une rencontre/); assert.match(plat(await vu.innerText()), /Jamais un nom, une séance ou une présence/);
    assert.deepEqual((await paramsDe(page, "titan_club_match_preview_v1")).map((a) => a.p_code), ["ZZZZZZZZ", "WXYZ2345"]);
    assert.deepEqual(await fautes(page), []);
    await vu.getByRole("button", { name: "Accepter", exact: true }).click();
    await fermee(page);
    assert.equal((await actes(page)).at(-1).p_match, "m7", "acceptée par son identifiant, jamais par le code");
    await page.locator('[data-club-match="c1"] [data-geste="rencontre"]').click();
    await lit(page, `${S} [data-match-header]`, /Départ le 1 décembre, avec « Trail du plateau »/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("rencontre : le bilan montre des totaux par club et sa propre part, puis pose deux questions ; sans résultat, il dit pourquoi", async () => {
  const last = { id: "m1", phase: "closed", format: "cooperation", pace: "reguliere", weeks: 1, startsAt: "2026-11-18T23:00:00Z", endsAt: "2026-11-25T23:00:00Z", side: "guest", threshold: 3, goal: 60, tieMargin: 5, stoppedBy: null,
    us: { name: NOUS, participants: 3, scored: true, rate: 66, total: 6, target: 9 }, them: { name: "Les Rouleurs", participants: 7, scored: true, rate: 62 }, common: 64, reached: true, lead: null, me: { days: 3, share: 3, left: false, answered: false }, can: ["feedback"] };
  const { page, context, erreurs } = await clubServi({ quoi: "match", modele: modele({ current: null, last }) });
  try {
    await page.evaluate(() => { window.agir = () => { const l = window.modele.c2.last; window.modele.c2.last = { ...l, me: { ...l.me, answered: true }, can: [] }; return window.modele.c2; }; });
    const rangee = page.locator('[data-club-match="c2"] [data-geste="rencontre"]');
    assert.match(plat(await rangee.innerText()), /Rencontre terminée avec « Les Rouleurs »/);
    await rangee.click();
    const d = page.locator(S), bilan = plat(await d.locator("[data-match-report]").innerText());
    assert.match(bilan, /Score commun : 64 % — seuil de 60 % atteint ensemble\./); assert.match(bilan, /Ta part : 3 jours actifs comptés sur 3\. Elle n’est montrée qu’à toi\./); assert.match(bilan, /Aucun classement de personnes/);
    const envoyer = d.locator('[data-forme="rencontre-avis"] [type=submit]');
    await envoyer.click();
    assert.equal((await actes(page)).length, 0, "les deux réponses sont demandées");
    assert.notEqual(await d.locator("[data-erreur]").innerText(), "");
    await d.locator('[data-club-choix="clair"] [data-choix="no"]').click();
    await d.locator('[data-club-choix="encore"] [data-choix="yes"]').click();
    assert.deepEqual(await fautes(page), []);
    await envoyer.click();
    await envoyer.waitFor({ state: "detached" });
    assert.deepEqual(await actes(page), [{ p_club: "c2", p_action: "feedback", ...VIDE, p_clear: false, p_again: true }]);
    await page.evaluate(() => { window.modele.c2.last = { ...window.modele.c2.last, phase: "short", them: { name: "Les Rouleurs", participants: 2, scored: false, rate: null }, common: null, reached: null, can: [] }; return window.TitanCommunaute.relectures["club-ensemble"](); });
    await lit(page, S, /sans résultat/);
    assert.match(plat(await d.locator("[data-match-report]").innerText()), /moins de 3 participants à la fin : pas de résultat, pour que personne ne puisse en déduire la part d’un autre/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une lecture qui arrive laisse la feuille ouverte telle quelle : le refus affiché, la date écrite", async () => {
  const { page, context, erreurs } = await clubServi({ quoi: "match", id: "c1", modele: modele() });
  try {
    await page.locator('[data-geste="rencontre-proposer"]').click();
    const f = page.locator("dialog[open][data-rencontre-creer]"), trop = await page.evaluate(() => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }));
    await page.locator("#cm-rencontre-depart").fill(trop);
    await f.locator("[type=submit]").click();
    await lit(page, "dialog[open] [data-erreur]", /départ entre demain et 28 jours/);
    await f.locator("form").evaluate((el) => { el.dataset.temoin = "1"; });
    await page.evaluate(() => window.dispatchEvent(new Event("titan:adventure-updated")));
    assert.equal(await f.locator("form").getAttribute("data-temoin"), "1", "le même dessin ne remplace rien");
    await lit(page, "dialog[open] [data-erreur]", /départ entre demain et 28 jours/);
    assert.equal(await page.locator("#cm-rencontre-depart").inputValue(), trop);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("rencontre : drapeau fermé, rien ne s'affiche et le serveur n'est pas interrogé", async () => {
  const { page, context, erreurs } = await clubServi({ quoi: "match", modele: modele(), ouvert: false });
  try {
    await page.locator('[data-club="c2"]').waitFor(); await page.waitForTimeout(300);
    assert.equal(await page.locator("[data-club-match]").count(), 0);
    assert.equal(await nombre(page, "titan_club_match"), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
