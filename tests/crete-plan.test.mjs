// F20 : la crête du plan. Une cime par semaine d'un objectif daté, faite des séances du coach (ou du programme de la personne). Le calcul
// seul, sans dessin : ce qui est plein est relié à une séance du journal, ce qui est en contour reste à venir.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
require("../js/core/format.js");
require("../js/training-store.js");
require("../js/core/sports-catalog.js");
require("../js/core/sports.js");
globalThis.TitanSports.ensure();
const W = require("../js/core/week-plan.js");
const B = require("../js/core/training-block.js");
const C = require("../js/core/crete-plan.js");

const DEBUT = "2026-11-23", FIN = "2027-02-14", AUJOURDHUI = "2027-01-06";
const OBJECTIF = { start_date: DEBUT, end_date: FIN, metric: "distance", target: 380, sport: "running" };
const PREVU = [3, 4, 4, 2, 4, 5, 5, 2, 5, 5, 3, 2], FAIT = [3, 4, 3, 2, 4, 5, 2], JOURS = [1, 3, 5, 6, 0];
const jour = (semaine, i) => W.addDays(DEBUT, 7 * semaine + JOURS[i]);
const seance = (id, le) => ({ id, client_event_id: `appareil-${id}`, sport: "running", date: `${le}T17:00:00Z`, val: 8, unit: "km", details: { duration: 45 } });
/** Une préparation de douze semaines : les séances telles que le portail du coach les donne, et le journal. Le mercredi 6 janvier, en
    semaine 7, lundi et mardi sont faits. */
function preparation() {
  const lignes = [], journal = [];
  PREVU.forEach((n, s) => {
    const jours = (s === 6 ? [0, 1, 2, 3, 5] : JOURS.slice(0, n)).slice(0, n);
    jours.forEach((j, i) => {
      const le = W.addDays(DEBUT, 7 * s + j), id = `s${s + 1}-${i + 1}`, faite = i < (FAIT[s] ?? 0);
      if (faite) journal.push(seance(`j-${id}`, le));
      lignes.push({ id, link_id: "lea", title: "Footing", sport: "running", planned_date: le, moved_date: null, status: faite ? "completed" : "accepted", session_id: faite ? `j-${id}` : null });
    });
  });
  return { lignes, journal };
}
const crete = (lignes, journal, o = {}) => {
  const today = o.today || AUJOURDHUI;
  return C.crete(o.objectif || OBJECTIF, { coach: C.duCoach(lignes, journal, { today, ...o }), plan: o.plan || [], today });
};
const champ = (c, k) => c.semaines.map((s) => s[k]);

test("douze semaines : le fait, le reste et la semaine en cours", () => {
  const { lignes, journal } = preparation(), c = crete(lignes, journal);
  assert.equal(c.semaines.length, 12);
  assert.equal(c.ici, 6);
  assert.equal(c.source, "coach");
  assert.deepEqual(champ(c, "prevu"), PREVU);
  assert.deepEqual(champ(c, "fait"), [...FAIT, 0, 0, 0, 0, 0]);
  assert.deepEqual(champ(c, "reste"), [0, 0, 0, 0, 0, 0, 3, 2, 5, 5, 3, 2]);
  assert.deepEqual(champ(c, "etat"), [...Array(6).fill("passee"), "encours", ...Array(5).fill("avenir")]);
  assert.deepEqual([c.semaines[0].lundi, c.semaines[0].dimanche, c.semaines[11].dimanche], ["2026-11-23", "2026-11-29", FIN]);
  assert.deepEqual([c.fait, c.reste], [23, 20]);
});

test("le plein est toujours le nombre exact de séances reliées", () => {
  const { lignes, journal } = preparation(), c = crete(lignes, journal);
  assert.equal(c.fait, lignes.filter((l) => l.session_id).length);
  assert.deepEqual([...c.semaines.flatMap((s) => s.seances)].sort(), journal.map((l) => l.id).sort());
});

test("une semaine allégée est petite exprès : elle est complète, comme une grande", () => {
  const { lignes, journal } = preparation(), c = crete(lignes, journal);
  assert.deepEqual(champ(c, "legere").flatMap((v, i) => (v ? [i + 1] : [])), [4, 8, 11, 12]);
  assert.deepEqual(champ(c, "complete").flatMap((v, i) => (v ? [i + 1] : [])), [1, 2, 4, 5, 6]);
});

test("une semaine manquée est vide, et rien ne reste à rattraper", () => {
  const { lignes, journal } = preparation(), sans = lignes.map((l) => (l.id.startsWith("s5-") ? { ...l, status: "accepted", session_id: null } : l));
  const s = crete(sans, journal).semaines[4];
  assert.deepEqual([s.fait, s.reste, s.complete, s.etat], [0, 0, false, "passee"]);
});

test("cette semaine, un jour passé sans séance n'est pas réclamé", () => {
  const { lignes, journal } = preparation(), sans = lignes.map((l) => (l.id === "s7-1" ? { ...l, status: "accepted", session_id: null } : l));
  const s = crete(sans, journal).semaines[6];
  assert.deepEqual([s.prevu, s.fait, s.reste, s.complete], [5, 1, 3, false]);
});

test("une séance déplacée change de semaine avec sa date", () => {
  const { lignes, journal } = preparation(), bouge = lignes.map((l) => (l.id === "s9-1" ? { ...l, moved_date: "2027-01-12" } : l)), c = crete(bouge, journal);
  assert.deepEqual([c.semaines[7].reste, c.semaines[8].reste], [3, 4]);
});

test("la date de l'objectif avance ou recule : la crête suit", () => {
  const { lignes, journal } = preparation();
  const loin = crete(lignes, journal, { objectif: { ...OBJECTIF, end_date: "2027-02-28" } });
  assert.equal(loin.semaines.length, 14);
  assert.deepEqual(champ(loin, "prevu").slice(12), [0, 0]);
  const pres = crete(lignes, journal, { objectif: { ...OBJECTIF, end_date: "2027-01-31" } });
  assert.equal(pres.semaines.length, 10);
  assert.equal(pres.fait, 23);
});

test("seules comptent les séances entre les deux dates, tous sports confondus", () => {
  const { lignes, journal } = preparation();
  const ligne = (id, le, sport = "running") => ({ id, link_id: "lea", sport, planned_date: le, status: "accepted", session_id: null });
  const c = crete([...lignes, ligne("avant", "2026-11-22"), ligne("apres", "2027-02-15"), ligne("muscu", "2027-01-14", "musculation")], journal);
  assert.deepEqual(champ(c, "prevu"), PREVU.map((n, i) => n + (i === 7 ? 1 : 0)));
  const milieu = crete(lignes, journal, { objectif: { ...OBJECTIF, start_date: "2026-11-26" } });
  assert.equal(milieu.semaines.length, 12);
  assert.equal(milieu.semaines[0].prevu, 2, "un objectif commencé jeudi garde jeudi et samedi, pas mardi");
});

test("proposée : en contour tant qu'elle peut être acceptée ; déclinée ou annulée : absente", () => {
  const ligne = (id, le, status, plus) => ({ id, link_id: "lea", sport: "running", planned_date: le, status, session_id: null, ...plus });
  const c = crete([ligne("a", "2027-01-12", "proposed"), ligne("b", "2027-01-05", "proposed"), ligne("c", "2027-01-12", "declined"), ligne("d", "2027-01-12", "cancelled")], []);
  assert.equal(c.semaines[7].reste, 1);
  assert.equal(c.semaines[6].prevu, 0, "jamais acceptée et passée, elle n'a jamais été prévue");
});

test("une séance retirée du journal se vide, une séance pas encore chargée reste pleine", () => {
  const { lignes, journal } = preparation(), plein = (l, j, o) => crete(l, j, o).semaines[0].fait;
  assert.equal(plein(lignes.map((l) => (l.id === "s1-1" ? { ...l, session_id: null } : l)), journal), 2, "supprimée : le serveur rompt le lien");
  assert.equal(plein(lignes, journal.map((l) => (l.id === "j-s1-1" ? { ...l, archived_at: "2026-12-01T00:00:00Z" } : l))), 2, "archivée");
  assert.equal(plein(lignes, journal.filter((l) => l.id !== "j-s1-1")), 3, "le journal peut n'être chargé qu'en partie");
  assert.equal(plein(lignes, journal.filter((l) => l.id !== "j-s1-1"), { journalEntier: true }), 2);
});

test("le coach s'en va : ce qui est fait reste, ce qui était prévu disparaît", () => {
  const { lignes, journal } = preparation(), c = crete(lignes, journal, { liens: { lea: "revoked" } });
  assert.deepEqual(champ(c, "fait"), [...FAIT, 0, 0, 0, 0, 0]);
  assert.equal(c.reste, 0);
  assert.equal(c.arrete, true);
  assert.equal(c.semaines[2].complete, false, "une semaine incomplète ne devient pas complète parce que le coach est parti");
  assert.equal(crete(lignes.map((l) => ({ ...l, link_state: "revoked" })), journal).arrete, true, "l'état du suivi peut venir avec la ligne");
});

test("un suivi en pause garde l'accepté, pas ce que personne ne peut plus accepter", () => {
  const ligne = (id, status) => ({ id, link_id: "lea", sport: "running", planned_date: "2027-01-12", status, session_id: null });
  const c = crete([ligne("a", "accepted"), ligne("b", "proposed")], [], { liens: { lea: "paused" } });
  assert.deepEqual([c.semaines[7].reste, c.arrete], [1, false]);
});

test("rien à dessiner : pas de crête", () => {
  assert.equal(crete([], []), null, "plan vide");
  assert.equal(C.crete({ start_date: null, end_date: FIN }, { coach: [], today: AUJOURDHUI }), null, "sans date");
  const { lignes, journal } = preparation();
  assert.equal(crete(lignes, journal, { objectif: { start_date: "2026-01-01", end_date: "2026-12-31" } }), null, "une année entière n'est pas une préparation");
  assert.equal(crete(lignes, journal, { objectif: { start_date: AUJOURDHUI, end_date: "2027-01-08" } }), null, "une seule semaine ne fait pas une crête");
  assert.equal(crete(lignes, journal, { objectif: { start_date: FIN, end_date: DEBUT } }), null);
});

test("avant le départ et après la fin, aucune semaine n'est en cours", () => {
  const { lignes, journal } = preparation();
  const avant = crete(lignes.map((l) => ({ ...l, status: "accepted", session_id: null })), [], { today: "2026-11-20" });
  assert.deepEqual([avant.ici, avant.fait, avant.reste], [-1, 0, 44]);
  const apres = crete(lignes, journal, { today: "2027-03-01" });
  assert.deepEqual([apres.ici, apres.reste, apres.fait], [-1, 0, 23]);
});

test("deux pages qui se recouvrent, ou une ligne abîmée, ne comptent rien deux fois", () => {
  const { lignes, journal } = preparation();
  assert.deepEqual(crete([...lignes, ...lignes.slice(-10), null, { id: "x", status: "accepted", planned_date: "bientôt" }], journal), crete(lignes, journal));
});

test("sans coach, le programme de la personne dessine la crête", () => {
  const jours = (n) => Array.from({ length: 7 }, (_, i) => (i < n ? { sport: "running", minutes: 45, note: "" } : null));
  const semaines = [3, 3, 3, 1, 3, 4].map((n, i) => ({ days: jours(n), kind: "plan", n: i + 1, ...(i === 3 ? { light: true } : {}) }));
  const planning = { monday: { sport: "cycling", minutes: 60 }, blocks: { p: { id: "p", title: "Mon semi", layouts: { "2026-12-07": { start: "2026-12-07", weeks: semaines, at: "2026-12-01T10:00:00.000Z" } } } } };
  const journal = ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-28"].map((le) => seance(`j${le}`, le));
  const objectif = { start_date: "2026-11-30", end_date: "2027-01-17" }, today = "2026-12-30";
  const plan = C.duPlan(planning, journal, { objectif, today, zone: "Europe/Paris" }), c = C.crete(objectif, { coach: [], plan, today });
  assert.equal(c.source, "plan");
  assert.deepEqual(champ(c, "prevu"), [0, 3, 3, 3, 1, 3, 4], "la semaine type, hors du programme, ne fait pas de cime");
  assert.deepEqual(champ(c, "fait"), [0, 3, 0, 0, 1, 0, 0]);
  assert.deepEqual(champ(c, "reste"), [0, 0, 0, 0, 0, 3, 4]);
  assert.deepEqual([c.semaines[4].legere, c.semaines[4].complete, c.semaines[1].complete], [true, true, true]);
  assert.ok(B.VERSION);
});

test("avec un coach, son plan passe devant ; parti, il laisse la suite au programme de la personne", () => {
  const { lignes, journal } = preparation();
  const plan = [{ id: "p1", jour: "2027-01-13", etat: "avenir", session: null, legere: false }, { id: "p2", jour: "2026-11-24", etat: "faite", session: "j-s1-1", legere: false }];
  assert.deepEqual(champ(crete(lignes, journal, { plan }), "prevu"), PREVU, "une séance posée au planning n'est pas comptée deux fois");
  const c = crete(lignes, journal, { plan, liens: { lea: "revoked" } });
  assert.deepEqual([c.semaines[0].fait, c.semaines[7].reste, c.fait], [3, 1, 23]);
});

test("les réponses réelles du serveur se lisent dans leurs deux formes", () => {
  const FX = JSON.parse(readFileSync(new URL("./fixtures/coach-program.json", import.meta.url), "utf8")), rows = FX.assignments_sent.rows;
  const dates = rows.map((r) => r.planned_date).sort(), today = W.addDays(dates[0], -1);
  const lues = C.duCoach(rows, [], { today });
  assert.equal(lues.length, rows.length);
  assert.ok(lues.every((s) => s.etat === "avenir"));
  const suivie = { id: "z", link_id: "l", link_state: "active", planned_date: "2027-01-05", moved_date: null, status: "completed", state: "linked", linked: { session_id: "j", archived: false } };
  assert.equal(C.duCoach([suivie], [], { today: AUJOURDHUI })[0].etat, "faite");
  assert.equal(C.duCoach([{ ...suivie, linked: { session_id: "j", archived: true } }], [], { today: AUJOURDHUI })[0].etat, "passee");
});

test("les données reçues ne changent pas", () => {
  const { lignes, journal } = preparation(), gele = (o) => { if (o && typeof o === "object") { Object.values(o).forEach(gele); Object.freeze(o); } return o; };
  assert.doesNotThrow(() => crete(gele(lignes), gele(journal), { objectif: gele({ ...OBJECTIF }) }));
});

/* ---------- La lecture des séances du coach, avec un serveur simulé ---------- */
/** liens : ceux du serveur ; rangs : { lien: lignes }. Répond comme titan_coach_portal et titan_coach_followup_v1, cent lignes à la fois. */
function serveur({ liens, rangs, suivi = true, page = 100 }) {
  const appels = [], refus = (code) => Object.assign(new Error(code), { code: "42501" });
  const appeler = async (fonction, action, data) => {
    appels.push([fonction, action, data.offset ?? null]);
    if (fonction === "titan_coach_followup_v1" && !suivi) throw refus("FEATURE_DISABLED");
    if (action === "snapshot") return { links: liens.filter((l) => !l.revoked_at) };
    if (action === "athlete") return { links: liens.map((l) => ({ id: l.id, coach_name: l.coach_name, revoked_at: l.revoked_at || null, state: l.revoked_at ? "revoked" : l.paused ? "paused" : "active" })), rows: [] };
    const l = liens.find((x) => x.id === data.link_id), lignes = rangs[l.id] || [];
    if (action === "assignments" && l.revoked_at) throw refus("SHARING_UNAVAILABLE");
    if (action === "assignments" && l.paused) throw refus("COACH_CAPACITY_PAUSED");
    return { total: lignes.length, offset: data.offset, rows: lignes.slice(data.offset, data.offset + page) };
  };
  return { appeler, appels };
}
const LEA = { id: "lea", athlete_id: "moi", coach_id: "c1", coach_name: "Léa" };

test("toutes les pages du coach sont lues, et son nom est su", async () => {
  const { lignes, journal } = preparation(), s = serveur({ liens: [LEA], rangs: { lea: lignes }, page: 20 });
  const lu = await C.lireCoach(s.appeler, { moi: "moi" });
  assert.equal(lu.rows.length, lignes.length);
  assert.deepEqual(lu.noms, { lea: "Léa" });
  assert.deepEqual(s.appels.map((a) => a[2]), [null, 0, 20, 40]);
  assert.equal(C.crete(OBJECTIF, { coach: C.duCoach(lu.rows, journal, { today: AUJOURDHUI, liens: lu.liens }), today: AUJOURDHUI }).fait, 23);
});

test("sans coach : une seule lecture. Les sportifs que cette personne accompagne ne sont pas les siens", async () => {
  const s = serveur({ liens: [{ id: "x", athlete_id: "autre", coach_id: "moi", coach_name: "Moi" }], rangs: {} });
  assert.deepEqual(await C.lireCoach(s.appeler, { moi: "moi" }), { rows: [], liens: {}, noms: {} });
  assert.equal(s.appels.length, 1);
});

test("le coach est parti, suivi fermé : le serveur ne le dit plus, la page garde sa forme d'avant", async () => {
  const { lignes, journal } = preparation(), s = serveur({ liens: [{ ...LEA, revoked_at: "2027-01-05T10:00:00Z" }], rangs: { lea: lignes }, suivi: false });
  const lu = await C.lireCoach(s.appeler, { moi: "moi", suivi: false });
  assert.deepEqual(lu.rows, []);
  assert.equal(C.crete(OBJECTIF, { coach: C.duCoach(lu.rows, journal, { today: AUJOURDHUI, liens: lu.liens }), today: AUJOURDHUI }), null);
});

test("le coach est parti, suivi ouvert : ce qui a été fait reste, rien n'est plus prévu", async () => {
  const { lignes, journal } = preparation(), s = serveur({ liens: [{ ...LEA, revoked_at: "2027-01-05T10:00:00Z" }], rangs: { lea: lignes } });
  const lu = await C.lireCoach(s.appeler, { moi: "moi", suivi: true }), c = C.crete(OBJECTIF, { coach: C.duCoach(lu.rows, journal, { today: AUJOURDHUI, liens: lu.liens }), today: AUJOURDHUI });
  assert.deepEqual([c.fait, c.reste, c.arrete], [23, 0, true]);
});

test("un suivi ouvert ici mais fermé au serveur se lit par le portail", async () => {
  const { lignes } = preparation(), s = serveur({ liens: [LEA], rangs: { lea: lignes }, suivi: false });
  assert.equal((await C.lireCoach(s.appeler, { moi: "moi", suivi: true })).rows.length, lignes.length);
});

test("un suivi en pause ne se lit pas par le portail : il ne fait pas échouer les autres", async () => {
  const { lignes } = preparation(), noe = lignes.slice(0, 5).map((l) => ({ ...l, id: `n-${l.id}`, link_id: "noe" }));
  const s = serveur({ liens: [{ ...LEA, paused: true }, { ...LEA, id: "noe", coach_name: "Noé" }], rangs: { lea: lignes, noe } });
  const lu = await C.lireCoach(s.appeler, { moi: "moi" });
  assert.deepEqual([lu.rows.length, lu.noms], [5, { noe: "Noé" }]);
});

test("une lecture coupée n'est pas une crête à moitié : elle échoue", async () => {
  const { lignes } = preparation();
  const coupe = serveur({ liens: [LEA], rangs: { lea: lignes }, page: 20 }), panne = async (f, a, d) => { if (d.offset === 20) throw new TypeError("Failed to fetch"); return coupe.appeler(f, a, d); };
  await assert.rejects(C.lireCoach(panne, { moi: "moi" }), /Failed to fetch/);
  await assert.rejects(C.lireCoach(async (f, a, d) => (a === "snapshot" ? { links: [LEA] } : { total: 90, offset: d.offset, rows: d.offset ? [] : lignes.slice(0, 20) }), { moi: "moi" }), /INCOMPLETE/);
  await assert.rejects(C.lireCoach(async () => null, { moi: "moi" }), /UNAVAILABLE/);
});

test("rien de fait et plus rien à venir : la page garde sa forme d'avant", () => {
  const { lignes } = preparation(), sans = lignes.map((l) => ({ ...l, status: "accepted", session_id: null }));
  assert.equal(crete(sans, [], { today: "2027-03-01" }), null);
});

test("la crête dit de quels suivis elle vient", () => {
  const { lignes, journal } = preparation();
  assert.deepEqual(crete(lignes, journal).liens, ["lea"]);
  assert.deepEqual(C.crete(OBJECTIF, { coach: C.duCoach([...lignes, { ...lignes[40], id: "n1", link_id: "noe" }], journal, { today: AUJOURDHUI }), today: AUJOURDHUI }).liens, ["lea", "noe"]);
});

test("les phrases : cette semaine, le coach nommé s'il est seul et encore là", () => {
  const { lignes, journal } = preparation(), noms = { lea: "Léa" }, d = C.dire(crete(lignes, journal), noms);
  assert.deepEqual(d.titre, ["semaine", { n: 7, total: 12 }]);
  assert.deepEqual(d.detail, ["avec", { quoi: ["encore", { faites: ["faites", { n: 2 }], reste: 3 }], coach: "Léa" }]);
  assert.deepEqual(d.semaines.slice(1, 4), [["complete", { faites: ["faites", { n: 4 }] }], ["faites", { n: 3 }], ["allegeeComplete", { faites: ["faites", { n: 2 }] }]]);
  assert.deepEqual(d.semaines[7], ["allegee", { quoi: ["prevues", { n: 2 }] }]);
  assert.deepEqual(C.dire(crete(lignes, journal, { liens: { lea: "revoked" } }), noms).detail, ["faites", { n: 2 }], "ce qui restait de la semaine est parti avec le suivi : elle n'est dite ni complète, ni allégée");
  assert.deepEqual(C.dire(crete(lignes, journal, { today: "2026-11-01" }), noms).titre, ["semaines", { n: 12 }]);
});

test("les phrases : une semaine sans séance ne réclame rien", () => {
  const { lignes, journal } = preparation(), sans = lignes.map((l) => (l.id.startsWith("s5-") ? { ...l, status: "accepted", session_id: null } : l));
  assert.deepEqual(C.dire(crete(sans, journal)).semaines[4], ["aucune", {}]);
});
