// L'agenda d'un club (S5-02) dans sa page : le rendez-vous s'ouvre en feuille. Un membre lit des nombres, jamais qui a répondu quoi.
// Drapeau screens.club_agenda, ouvert puis fermé. Réseau coupé, serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { clubServi, demarrer, fautes, fermee, fermerTout, feuille, lit, nombre, paramsDe, plat } from "./_communaute.mjs";
demarrer();
const mechant = '<img src=x onerror="window.pwned=1">', JOUR = 86400000, iso = (ms) => new Date(ms).toISOString();
function rdv(over = {}) {
  const debut = Date.now() + 3 * JOUR;
  return { id: "s2", event: "e2", n: 1, occurrences: 1, recurrence: "once", title: `Sortie du samedi ${mechant}`, area: "Parc de la Tête d’Or", durationMin: 120,
    startsAt: iso(debut), endsAt: iso(debut + 2 * 3600000), plannedAt: iso(debut), moved: false, phase: "upcoming", series: "active",
    fallback: "Si pluie : séance de renfo au gymnase", fallbackOn: false, capacity: 3, full: false, counts: { yes: 2, maybe: 1, waitlist: 0, no: 1 },
    hasPlace: true, place: null, code: null, me: null, can: ["yes", "maybe", "no"], report: null, suspended: false,
    history: [{ kind: "created", n: null, from: null, to: iso(debut), at: iso(Date.now() - 3600000) }], roster: null, ...over };
}
const modele = (over = {}) => ({ c1: { club: "c1", role: "organizer", canCreate: true, upcoming: [], past: [] }, c2: { club: "c2", role: "member", canCreate: false, upcoming: [rdv()], past: [] }, ...over });
const agenda = (plus = {}) => clubServi({ quoi: "agenda", modele: modele(), ...plus });
const actes = (page) => paramsDe(page, "titan_club_agenda_act_v1");
const relire = (page) => page.evaluate(() => window.TitanCommunaute.relectures["club-ensemble"]());
const S = "dialog[open][data-agenda-slot]";

test("agenda : un membre lit des nombres et jamais un nom, répond une fois même en deux touches, attend une place, confirme un report, change d'avis", async () => {
  const { page, context, erreurs } = await agenda();
  try {
    await page.locator('[data-club-agenda="c2"] [data-geste="rdv"]').click();
    const d = page.locator(S);
    await d.waitFor();
    assert.equal(plat(await d.locator("[data-agenda-counts]").innerText()), "2 viennent, 1 peut-être, 1 ne vient pas, 2 places prises sur 3");
    assert.match(plat(await d.locator("[data-agenda-place]").innerText()), /Le lieu précis est donné à ceux qui viennent/);
    assert.match(plat(await d.innerText()), /En cas de changement : Si pluie : séance de renfo au gymnase/);
    assert.equal(await d.locator("[data-agenda-roster]").count(), 0, "un membre ne lit jamais qui a répondu");
    assert.equal(await d.locator("[data-agenda-code]").count(), 0, "ni le lien d'invitation");
    assert.equal(await page.evaluate(() => window.pwned), undefined);
    assert.equal(await page.locator("#communaute img[src=x], dialog img[src=x]").count(), 0, "le titre est du texte");
    await page.evaluate(() => {
      window.lent = 250;
      window.agir = (a) => {
        const s = window.modele.c2.upcoming[0];
        if (a.p_action === "answer" && a.p_answer === "yes") Object.assign(s, { full: true, counts: { yes: 3, maybe: 1, waitlist: 1, no: 1 }, place: "Parking nord, portail vert", me: { answer: "waitlist", position: 1, reminder: false, toConfirm: false, promoted: false }, can: ["maybe", "no", "remind"] });
        if (a.p_action === "remind") s.me = { ...s.me, reminder: a.p_on };
        if (a.p_action === "answer" && a.p_answer === "no") Object.assign(s, { place: null, counts: { yes: 3, maybe: 1, waitlist: 0, no: 2 }, me: { answer: "no", reminder: false }, can: ["yes", "maybe"] });
        return window.modele.c2;
      };
    });
    await d.locator('[data-action="answer"][data-answer="yes"]').dblclick();
    await lit(page, `${S} [data-agenda-me]`, /En attente d’une place/);
    const faits = await actes(page);
    assert.equal(faits.length, 1, "deux touches, une réponse");
    assert.deepEqual(faits[0], { p_club: "c2", p_action: "answer", p_slot: "s2", p_event: null, p_answer: "yes", p_on: null, p_starts_at: null, p_log: null, p_form: null });
    await page.getByText(/C’est complet\s: tu es 1re dans la file d’attente/).waitFor();
    assert.equal(plat(await d.locator("[data-agenda-place]").innerText()), "Lieu précis : Parking nord, portail vert");
    assert.match(plat(await d.locator("[data-agenda-counts]").innerText()), /3 places prises sur 3 \(complet\)/);
    await d.locator('[data-action="remind"]').click();
    await lit(page, `${S} [data-agenda-me]`, /Rappel demandé/);
    assert.equal((await actes(page))[1].p_on, true);
    // Un responsable l'a déplacé et a activé le repli : la réponse reste, à confirmer ; l'historique dit de quand à quand, jamais qui.
    await page.evaluate(() => {
      const s = window.modele.c2.upcoming[0], avant = s.startsAt, vers = new Date(Date.parse(avant) + 86400000 + 3600000).toISOString();
      Object.assign(s, { startsAt: vers, moved: true, fallbackOn: true, me: { answer: "yes", promoted: true, toConfirm: true, reminder: true }, counts: { yes: 3, maybe: 1, waitlist: 0, no: 1 }, history: [...s.history, { kind: "moved", n: null, from: avant, to: vers, at: new Date().toISOString() }, { kind: "fallback_on", n: null, from: vers, to: vers, at: new Date().toISOString() }] });
    });
    await relire(page);
    await lit(page, `${S} [data-agenda-me]`, /confirme-la ou change d’avis/);
    assert.match(plat(await d.innerText()), /Déplacé : prévu d’abord /); assert.match(plat(await d.innerText()), /Plan de repli activé : Si pluie/);
    const histoire = plat(await d.locator("[data-agenda-history]").innerText());
    assert.match(histoire, /Déplacé le \d+ \p{L}+ : de \p{L}+ \d+ \p{L}+ à \d+\sh\s\d\d à \p{L}+ \d+ \p{L}+ à \d+\sh\s\d\d\./u); assert.match(histoire, /Passé au plan de repli le/);
    assert.doesNotMatch(histoire, /qa_|par /, "l'historique ne dit jamais qui");
    assert.deepEqual(await fautes(page), []);
    await d.locator('[data-action="answer"][data-answer="no"]').click();
    await lit(page, `${S} [data-agenda-me]`, /Ta réponse : Je ne viens pas/);
    assert.match(plat(await d.innerText()), /Plan de repli activé/);
    assert.match(plat(await d.locator("[data-agenda-place]").innerText()), /Le lieu précis est donné à ceux qui viennent/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("agenda : un responsable propose une série à l'heure de Paris, déplace, passe au repli, annule et reprend, chaque annulation confirmée", async () => {
  const { page, context, erreurs } = await agenda({ id: "c1" });
  try {
    await page.locator('[data-geste="rdv-proposer"]').click();
    const f = page.locator("dialog[open][data-agenda-creer]");
    await page.locator("#cm-rdv-titre").fill("ab");
    await f.locator("[type=submit]").click();
    await lit(page, "dialog[open] [data-erreur]", /Vérifie le titre/);
    assert.equal((await actes(page)).length, 0, "refusé ici, sans appel");
    await page.evaluate((base) => {
      window.agir = (a) => {
        const m = window.modele.c1, s = m.upcoming[0], tout = ["yes", "maybe", "no", "move", "fallback", "cancel"], note = (kind, x = {}) => { s.history = [...s.history, { kind, at: new Date().toISOString(), ...x }]; };
        if (a.p_action === "create") { const x = a.p_form; m.upcoming = [{ ...structuredClone(base), id: "s1", event: "e1", title: x.title, area: x.area, recurrence: x.recurrence, occurrences: x.occurrences, n: 1, capacity: x.capacity, startsAt: x.startsAt, plannedAt: x.startsAt, place: x.place, fallback: x.fallback, code: "QRST2345", counts: { yes: 0, maybe: 0, waitlist: 0, no: 0 }, can: tout, roster: [{ name: "Basile", answer: "yes" }] }]; }
        if (a.p_action === "move") { note("moved", { from: s.plannedAt, to: a.p_starts_at }); Object.assign(s, { startsAt: a.p_starts_at, moved: true }); }
        if (a.p_action === "fallback") s.fallbackOn = a.p_on;
        if (a.p_action === "cancel") { note("cancelled", { n: 1 }); Object.assign(s, { phase: "cancelled", can: ["restore"] }); }
        if (a.p_action === "restore") Object.assign(s, { phase: "upcoming", can: tout });
        if (a.p_action === "cancel_series") { note("series_cancelled"); Object.assign(s, { phase: "cancelled", series: "cancelled", can: [] }); }
        if (a.p_action === "resume_series") { note("series_resumed"); Object.assign(s, { phase: "upcoming", series: "active", can: tout }); }
        return m;
      };
    }, rdv());
    const jour = await page.evaluate(() => new Date(Date.now() + 10 * 86400000).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }));
    for (const [id, v] of [["titre", "Footing du jeudi"], ["date", jour], ["heure", "18:30"], ["duree", "60"], ["lieu", "Quais du Rhône"], ["precis", "Pont Lafayette, rive gauche"], ["repli", "Si orage : renfo à la salle du club"], ["places", "8"]]) await page.locator(`#cm-rdv-${id}`).fill(v);
    await f.locator("[data-hebdo]").click({ force: true });
    await page.locator("#cm-rdv-fois").fill("6");
    assert.equal(await page.locator("#cm-rdv-titre").inputValue(), "Footing du jeudi", "ce qui est écrit reste quand un champ s'ajoute");
    await f.locator("[type=submit]").click();
    await fermee(page);
    const cree = (await actes(page)).find((a) => a.p_action === "create").p_form;
    const paris = await page.evaluate((x) => new Date(x).toLocaleString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }), cree.startsAt);
    assert.equal(paris, `${jour.slice(8, 10)}/${jour.slice(5, 7)}/${jour.slice(0, 4)} 18:30`, "l'instant envoyé est 18 h 30 à Paris");
    assert.deepEqual({ ...cree, startsAt: null }, { title: "Footing du jeudi", area: "Quais du Rhône", place: "Pont Lafayette, rive gauche", fallback: "Si orage : renfo à la salle du club", durationMin: 60, capacity: 8, recurrence: "weekly", occurrences: 6, startsAt: null });
    await page.locator('[data-club-agenda="c1"] [data-geste="rdv"]').click();
    const d = page.locator(S);
    assert.match(plat(await d.innerText()), /rendez-vous 1 sur 6, chaque semaine/);
    assert.match(await d.locator("[data-agenda-code]").inputValue(), /\/social(\.html)?\?rdv=QRST2345$/);
    assert.match(plat(await d.locator("[data-agenda-roster]").innerText()), /Basile, je viens/, "un responsable lit les réponses");
    assert.deepEqual(await fautes(page), []);
    // Déplacer : une date et une heure de Paris, envoyées en un instant.
    await d.locator('[data-geste="rdv-deplacer"]').click();
    await page.locator("#cm-rdv-heure").fill("19:00");
    await page.locator('dialog[open] [data-forme="rdv-deplacer"] [type=submit]').click();
    await lit(page, S, /Déplacé : prévu d’abord/);
    const deplace = (await actes(page)).find((a) => a.p_action === "move");
    assert.equal(await page.evaluate((x) => new Date(x).toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }), deplace.p_starts_at), "19:00");
    await page.getByText(/les réponses restent, à confirmer par chacun/).waitFor();
    await d.locator('[data-action="fallback"]').click();
    await lit(page, S, /Plan de repli activé/);
    assert.equal((await actes(page)).find((a) => a.p_action === "fallback").p_on, true);
    // Annuler demande un oui ; la série s'annule et reprend avec les mêmes rendez-vous.
    const confirmer = async (dit, oui) => { const q = page.locator("dialog[open]").last(); assert.match(await q.innerText(), dit); await q.getByRole("button", { name: oui, exact: true }).last().click(); };
    await d.locator('[data-action="cancel"]').click();
    await confirmer(/Tu pourras le rétablir avant l’heure prévue/, "Annuler le rendez-vous");
    await lit(page, S, /Annulé par les administrateurs du club/);
    await d.locator('[data-action="restore"]').click();
    await d.locator('[data-action="cancel_series"]').click();
    await confirmer(/sans rien effacer/, "Annuler la série");
    await lit(page, S, /la série a été annulée/);
    await d.locator('[data-action="resume_series"]').click();
    await page.getByText(/Série reprise, avec les mêmes rendez-vous/).waitFor();
    assert.deepEqual((await actes(page)).filter((a) => a.p_action.endsWith("_series")).map((a) => [a.p_action, a.p_event]), [["cancel_series", "e1"], ["resume_series", "e1"]]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("agenda : « Déplacer » un rendez-vous du matin s'ouvre sur son heure, prête à être renvoyée", async () => {
  // 9 h à Paris dans trois jours, à l'heure d'hiver comme à l'heure d'été.
  const jour = new Date(Date.now() + 3 * JOUR).toISOString().slice(0, 10), aParis = (x) => new Date(x).toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });
  const debut = ["07", "08"].map((h) => `${jour}T${h}:00:00.000Z`).find((x) => aParis(x) === "09:00");
  const { page, context, erreurs } = await agenda({ id: "c1", modele: modele({ c1: { club: "c1", role: "organizer", canCreate: true, upcoming: [rdv({ startsAt: debut, plannedAt: debut, can: ["move", "cancel"] })], past: [] } }) });
  try {
    await page.locator('[data-club-agenda="c1"] [data-geste="rdv"]').click();
    await page.locator(S).locator('[data-geste="rdv-deplacer"]').click();
    assert.equal(await page.locator("#cm-rdv-heure").inputValue(), "09:00", "le champ garde l'heure du rendez-vous");
    await page.evaluate(() => { window.agir = (a) => { Object.assign(window.modele.c1.upcoming[0], { startsAt: a.p_starts_at }); return window.modele.c1; }; });
    await page.locator('dialog[open] [data-forme="rdv-deplacer"] [type=submit]').click();
    await page.waitForFunction(() => document.querySelectorAll('dialog[open] [data-forme="rdv-deplacer"]').length === 0);
    assert.equal((await actes(page)).find((a) => a.p_action === "move").p_starts_at, debut);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("agenda : après le rendez-vous, une présence se dit et sa propre séance s'associe par choix ; le bilan montre des totaux à partir de trois", async () => {
  const debut = Date.now() - 5 * 3600000;
  const passe = rdv({ id: "p1", title: "Sortie de dimanche", startsAt: iso(debut), endsAt: iso(debut + 7200000), plannedAt: iso(debut), phase: "ended", can: ["attend"], counts: { yes: 4, maybe: 0, waitlist: 0, no: 1 }, me: { answer: "yes" }, report: { present: 2, linked: 2, threshold: 3, visible: false } });
  const { page, context, erreurs } = await agenda({ modele: modele({ c2: { club: "c2", role: "member", canCreate: false, upcoming: [], past: [passe] } }) });
  try {
    await page.evaluate(() => {
      const seance = { id: "log-1", sport: "cycling", minutes: 90, unit: "km", val: 42 };
      window.agir = (a) => {
        const s = window.modele.c2.past[0];
        if (a.p_action === "attend" && a.p_on) Object.assign(s, { can: ["attend", "link"], me: { answer: "yes", attended: true, linked: null, candidates: [seance] }, report: { ...s.report, present: 3 } });
        if (a.p_action === "link") Object.assign(s, { can: ["attend", "unlink"], me: { answer: "yes", attended: true, linked: { id: "log-1", sport: "cycling", minutes: 90 } }, report: { present: 3, linked: 3, threshold: 3, visible: true, minutes: 280, km: 121, sports: 2 } });
        if (a.p_action === "unlink") Object.assign(s, { can: ["attend", "link"], me: { answer: "yes", attended: true, linked: null, candidates: [seance] }, report: { present: 3, linked: 2, threshold: 3, visible: false } });
        return window.modele.c2;
      };
    });
    const rangee = page.locator('[data-club-agenda="c2"] [data-geste="rdv"]');
    assert.match(plat(await rangee.innerText()), /Sortie de dimanche/);
    await rangee.click();
    const d = page.locator(S);
    assert.match(plat(await d.innerText()), /Tu peux dire si tu y étais\. Rien n’est écrit dans ton journal\./);
    assert.match(plat(await d.innerText()), /Les totaux du groupe s’affichent à partir de 3 séances associées/);
    await d.locator('[data-action="attend"][data-on="true"]').click();
    const lier = d.locator('[data-geste="rdv-associer"]');
    await lier.waitFor();
    assert.equal(plat(await lier.innerText()), "Vélo, 90 min, 42 km");
    await lier.click();
    await lit(page, `${S} [data-agenda-report]`, /280 min d’effort ensemble, 121 km, 2 disciplines/);
    assert.equal((await actes(page)).find((a) => a.p_action === "link").p_log, "log-1");
    assert.match(plat(await d.innerText()), /Ta séance associée : Vélo, 90 min\./);
    assert.match(plat(await d.innerText()), /Aucune séance n’est écrite à ta place/);
    assert.equal(await nombre(page, "training|log_create|session_create"), 0, "aucune séance n'est jamais écrite");
    await d.locator('[data-action="unlink"]').click();
    await lit(page, S, /Les totaux du groupe s’affichent à partir de 3/);
    assert.deepEqual(await fautes(page), []);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("agenda : un lien expiré ne dit rien du rendez-vous ; un lien ouvert l'ouvre", async () => {
  const expire = await agenda({ chemin: "/social?rdv=abcd-efgh#clubs", invitation: { status: "expired" } });
  try {
    const { page } = expire;
    await lit(page, "[data-club-avis]", /Cette invitation a expiré/);
    assert.deepEqual(await paramsDe(page, "titan_club_agenda_invite_v1"), [{ p_code: "ABCDEFGH" }], "le code est demandé une fois, nettoyé");
    assert.equal(await page.evaluate(() => new URLSearchParams(location.search).get("rdv")), null, "le code quitte l'adresse");
    assert.doesNotMatch(await page.locator("[data-club-avis]").innerText(), /Sortie|Parc|h\s\d\d/, "ni titre, ni lieu, ni heure");
    assert.deepEqual(expire.erreurs, []);
  } finally { await expire.context.close(); }
  const ouvert = await agenda({ chemin: "/social?rdv=QRST2345", invitation: { status: "open", club: "c2", slot: rdv() } });
  try {
    const { page } = ouvert;
    await page.locator('dialog[open][data-agenda-slot="s2"]').waitFor();
    assert.equal(await page.evaluate(() => document.querySelector('[data-agenda-slot="s2"]').contains(document.activeElement)), true, "le rendez-vous ouvert prend le focus");
    assert.deepEqual(await paramsDe(page, "titan_club_agenda_invite_v1"), [{ p_code: "QRST2345" }]);
    await fermerTout(page);
    assert.equal(await page.evaluate(() => location.search), "?vue=club&id=c2");
    assert.equal(await page.locator("[data-club-avis]").count(), 0, "rien à expliquer");
    assert.deepEqual(ouvert.erreurs, []);
  } finally { await ouvert.context.close(); }
});

test("agenda : drapeau fermé, rien ne s'affiche et le serveur n'est pas interrogé", async () => {
  const { page, context, erreurs } = await agenda({ ouvert: false, chemin: "/social?rdv=ABCDEFGH" });
  try {
    await page.goto(`${new URL(page.url()).origin}/social?vue=club&id=c2`);
    await page.locator('[data-club="c2"]').waitFor(); await page.waitForTimeout(300);
    assert.equal(await page.locator("[data-club-agenda]").count(), 0);
    assert.equal(await nombre(page, "titan_club_agenda"), 0);
    assert.equal(await feuille(page).count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
