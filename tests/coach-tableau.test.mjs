// L8 (COA-02) : le tableau de l'Espace coach compte ce que le serveur a donné, et range « à voir d'abord ». Et la mémoire de l'appareil
// pour le Planning et le Profil : rien de libre, rien de passé, rien d'un autre compte.
import assert from "node:assert/strict";
import { test, beforeEach } from "node:test";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.TitanFormat = require("../js/core/format.js");
require("../js/training-store.js"); // la vraie durée et le vrai jour d’une séance
const boite = new Map();
globalThis.localStorage = new Proxy({ getItem: (k) => (boite.has(k) ? boite.get(k) : null), setItem: (k, v) => boite.set(k, String(v)), removeItem: (k) => boite.delete(k) },
  { ownKeys: () => [...boite.keys()], getOwnPropertyDescriptor: (_c, k) => (boite.has(k) ? { enumerable: true, configurable: true, value: boite.get(k) } : undefined) });
const T = require("../js/app/coach-tableau.js"), M = require("../js/app/coach-memoire.js");
const F = globalThis.TitanFormat;
const now = new Date(2026, 11, 24, 15, 0); // un jeudi
const il = (j, h = 12) => { const d = new Date(now); d.setDate(d.getDate() - j); d.setHours(h, 0, 0, 0); return d; };
const cle = (j) => F.dateKey(il(j));
const seance = (j, duree, plus = {}) => ({ id: `s${j}`, date: il(j).toISOString(), sport: "running", val: 5, unit: "km", details: duree === null ? {} : { duration: duree }, ...plus });

test("douze semaines, du lundi au dimanche, la dernière est celle en cours", () => {
  assert.equal(T.depuis(now), "2026-10-05");
  const r = T.resumer([seance(0, 40), seance(3, 60), seance(4, 30), seance(80, 90), seance(200, 500)], now);
  assert.equal(r.minutes.length, 12);
  assert.equal(r.minutes[11], 100, "lundi 21 et jeudi 24");
  assert.equal(r.minutes[10], 30, "dimanche 20 appartient à la semaine d'avant");
  assert.equal(r.minutes[0], 90, "lundi 5 octobre");
  assert.equal(r.minutes.reduce((a, b) => a + b), 220, "hors des douze semaines, rien n'est compté");
  assert.deepEqual(r.semaine, { minutes: 100, seances: 2, sansDuree: 0 });
  assert.equal(r.jours, 0);
});
test("une séance sans durée compte comme une séance, jamais comme des minutes inventées", () => {
  const r = T.resumer([seance(1, null)], now);
  assert.deepEqual(r.semaine, { minutes: 0, seances: 1, sansDuree: 1 });
  assert.equal(r.derniere.id, "s1");
  assert.deepEqual(T.resumer(null, now), { minutes: Array(12).fill(0), semaine: { minutes: 0, seances: 0, sansDuree: 0 }, derniere: null, jours: null });
});
test("prévu : ce que le sportif a accepté cette semaine, jamais ce qu'il a refusé ou pas encore lu", () => {
  const t = (jour, status) => ({ planned_date: jour, status });
  assert.deepEqual(T.prevu([t(cle(3), "completed"), t(cle(0), "accepted"), t(cle(-2), "accepted"), t(cle(-1), "proposed"), t(cle(1), "declined"), t(cle(5), "completed"), t(cle(-9), "accepted")], now), { sur: 3, faites: 1, avenir: true });
  assert.deepEqual(T.prevu([t(cle(2), "completed"), t(cle(1), "proposed")], now), { sur: 1, faites: 1, avenir: false }, "une proposition d'hier n'est plus à venir");
});
test("une seule chose à faire, dans l'ordre : répondre, décider, prendre des nouvelles, proposer", () => {
  const lien = { id: "a", accepted_at: il(40).toISOString() }, rien = { avenir: false }, plein = { avenir: true };
  assert.equal(T.action({ lien, nonLus: 1, prevues: rien, lu: true, jours: 30 }, now), "repondre");
  assert.equal(T.action({ lien, decision: true, prevues: rien, lu: true, jours: 30 }, now), "decision");
  assert.equal(T.action({ lien, prevues: plein, lu: true, jours: 10 }, now), "nouvelles");
  assert.equal(T.action({ lien, prevues: plein, lu: true, jours: 9 }, now), "");
  assert.equal(T.action({ lien, prevues: rien, lu: true, jours: 2 }, now), "proposer");
  assert.equal(T.action({ lien, prevues: plein, lu: true, jours: null }, now), "nouvelles", "suivi depuis quarante jours, aucune séance");
  assert.equal(T.action({ lien: { ...lien, accepted_at: il(2).toISOString() }, prevues: plein, lu: true, jours: null }, now), "", "un suivi tout neuf n'est pas un silence");
  assert.equal(T.action({ lien, prevues: plein, lu: false, jours: null }, now), "", "des séances pas encore lues ne disent rien");
  assert.equal(T.action({ lien, prevues: null, lu: false }, now), "", "« Prévu » illisible ne fait pas proposer à tort");
  assert.equal(T.action({ lien: { ...lien, paused: true }, nonLus: 3, prevues: rien, lu: true, jours: 40 }, now), "");
});
test("à voir d'abord : ce qui attend, puis la séance la plus ancienne, puis le nom ; la pause en dernier", () => {
  const l = (id, nom, action, jours, paused = false) => ({ lien: { id, athlete_name: nom, paused }, action, jours });
  const ordre = T.ranger([l("1", "Zoé", "", 1), l("2", "Ana", "", 1), l("3", "Bob", "", 5), l("4", "Cid", "proposer", 0), l("5", "Dan", "repondre", 0), l("6", "Eve", "nouvelles", 22), l("7", "Fay", "nouvelles", 12), l("8", "Gil", "repondre", 0, true)]);
  assert.deepEqual(ordre.map((x) => x.lien.athlete_name), ["Dan", "Eve", "Fay", "Cid", "Bob", "Ana", "Zoé", "Gil"]);
});

/* F3 : trente sportifs. Le nom ne dit rien de l'urgence : les absents sont rangés loin dans l'alphabet. */
const ABSENTS = { Omar: 22, Xavier: 22, Yanis: 13 };
const NOMS = ["Alix", "Bruno", "Camille", "Dora", "Elio", "Fanny", "Gael", "Hugo", "Ines", "Jade", "Karim", "Lina", "Malo", "Nora", "Omar", "Paul", "Quentin", "Rose", "Sami", "Tess", "Ugo", "Vera", "Wael", "Xavier", "Yael", "Yanis", "Zelie", "Zineb", "Zoe", "Zora"];
const TRENTE = NOMS.map((nom, i) => ({ id: `l${String(i).padStart(2, "0")}`, athlete_name: nom, accepted_at: il(90).toISOString() }));
const DERNIERES = Object.fromEntries(TRENTE.map((l) => [l.id, il(ABSENTS[l.athlete_name] ?? 1).toISOString()]));
const rangees = (dernieres) => TRENTE.map((lien) => { const s = T.silence({ derniere: dernieres?.[lien.id] }, now); return { lien, ...s, action: T.action({ lien, prevues: { avenir: true }, lu: s.su, jours: s.jours }, now) }; });
test("trente sportifs : les absents passent en tête sans que leurs douze semaines soient lues ; sans la lecture légère, l'ancien ordre reste", () => {
  assert.equal(TRENTE.length, 30);
  assert.deepEqual(T.ranger(rangees(DERNIERES)).slice(0, 4).map((x) => [x.lien.athlete_name, x.action]), [["Omar", "nouvelles"], ["Xavier", "nouvelles"], ["Yanis", "nouvelles"], ["Alix", ""]]);
  assert.deepEqual(T.ranger(rangees(null)).map((x) => x.lien.athlete_name), NOMS, "sans réponse du serveur : le nom, comme avant");
});
test("le silence se lit dans la dernière séance connue, même plus vieille que les douze semaines ; jamais reçue n'est pas « aucune »", () => {
  assert.deepEqual(T.silence({}, now), { su: false, jours: null });
  assert.deepEqual(T.silence({ derniere: null }, now), { su: true, jours: null }, "le serveur dit : aucune séance");
  assert.deepEqual(T.silence({ derniere: il(120).toISOString() }, now), { su: true, jours: 120 });
  assert.deepEqual(T.silence({ resume: T.resumer([], now), derniere: il(120).toISOString() }, now), { su: true, jours: 120 });
  assert.deepEqual(T.silence({ resume: T.resumer([seance(3, 40)], now), derniere: il(5).toISOString() }, now), { su: true, jours: 3 }, "les séances lues disent plus");
  assert.deepEqual(T.silence({ resume: T.resumer([], now) }, now), { su: true, jours: null });
  assert.deepEqual(T.silence({ derniere: "abîmé" }, now), { su: false, jours: null });
});
test("la semaine passée se montre du lundi matin au mardi soir, puis c'est la semaine en cours", () => {
  const le = (j, h, m = 0) => new Date(2026, 11, j, h, m), t = (planned_date, status) => ({ planned_date, status });
  for (const [quand, passee, debut] of [[le(20, 23, 59), false, "2026-12-14"], [le(21, 0), true, "2026-12-14"], [le(21, 8), true, "2026-12-14"], [le(22, 23, 59), true, "2026-12-14"], [le(23, 0), false, "2026-12-21"]]) {
    assert.equal(T.passee(quand), passee, String(quand)); assert.equal(T.debut(quand), debut, String(quand));
  }
  const lundi = le(21, 8), faite = (j, duree) => ({ id: `d${j}`, date: le(j, 18).toISOString(), sport: "running", val: 5, unit: "km", details: duree === null ? {} : { duration: duree } });
  const rows = [faite(13, 500), faite(14, 60), faite(17, 45), faite(20, null), faite(21, 30)];
  assert.deepEqual(T.semaineDe(rows, 1, lundi), { minutes: 105, seances: 3, sansDuree: 1 });
  assert.deepEqual(T.semaineDe(rows, 0, le(21, 20)), T.resumer(rows, le(21, 20)).semaine);
  const taches = [t("2026-12-13", "completed"), t("2026-12-14", "completed"), t("2026-12-17", "completed"), t("2026-12-20", "accepted"), t("2026-12-19", "declined"), t("2026-12-18", "proposed"), t("2026-12-21", "accepted")];
  assert.deepEqual(T.prevuPasse(taches, lundi), { sur: 3, faites: 2 }, "acceptée et non faite, elle compte ; refusée ou sans réponse, non");
  assert.deepEqual(T.prevuPasse(null, lundi), { sur: 0, faites: 0 });
});
test("un refus se voit : cette semaine et à venir, la semaine passée jusqu'au mardi soir ; il passe devant les autres séances à proposer", () => {
  const t = (title, planned_date, status) => ({ title, planned_date, status });
  const taches = [t("Vieux", "2026-12-13", "declined"), t("Mercredi", "2026-12-16", "declined"), t("Jeudi", "2026-12-24", "declined"), t("Bientôt", "2027-01-05", "declined"), t("Oui", "2026-12-24", "accepted")];
  assert.deepEqual(T.refus(taches, now).map((x) => x.title), ["Bientôt", "Jeudi"]);
  assert.deepEqual(T.refus(taches, new Date(2026, 11, 21, 8)).map((x) => x.title), ["Bientôt", "Jeudi", "Mercredi"]);
  assert.deepEqual(T.refus(undefined, now), []);
  const l = (nom, action, refus = []) => ({ lien: { id: nom, athlete_name: nom }, action, jours: 1, refus });
  assert.deepEqual(T.ranger([l("Ana", "proposer"), l("Bob", "proposer", taches), l("Cid", "", taches), l("Dan", "nouvelles")]).map((x) => x.lien.athlete_name), ["Dan", "Bob", "Ana", "Cid"]);
});

beforeEach(() => boite.clear());
const today = "2026-12-24";
const liens = [{ id: "l1", coach_name: "Hélène" }, { id: "l2", coach_name: "Paul" }];
const tache = (jour, status = "accepted", plus = {}) => ({ id: jour, title: "Footing", sport: "running", planned_date: jour, status, instructions: "PRIVÉ", ...plus });
test("la mémoire ne garde que le nom, le titre, le sport, le jour et l'identité de la proposition", () => {
  M.retenir("moi", { liens, seances: { l1: [tache("2026-12-26"), tache("2026-12-23"), tache("2026-12-27", "declined"), tache("2026-12-28", "proposed")] } }, today);
  const brut = boite.get("titan_mon_coach_v1:moi");
  assert.ok(!brut.includes("PRIVÉ"), "aucune consigne");
  // role (F3) : cet appareil a aussi lu si la personne accompagne des sportifs. Un oui ou non, sans rien d'eux.
  assert.deepEqual(JSON.parse(brut), { role: true, coachs: [{ id: "l1", nom: "Hélène" }, { id: "l2", nom: "Paul" }], seances: [{ id: "2026-12-26", lien: "l1", titre: "Footing", sport: "running", jour: "2026-12-26", etat: "accepted" }, { id: "2026-12-28", lien: "l1", titre: "Footing", sport: "running", jour: "2026-12-28", etat: "proposed" }] });
});
test("une fois le jour passé, la séance ne ressort plus, même sans nouvelle lecture", () => {
  M.retenir("moi", { liens, seances: { l1: [tache("2026-12-26")] } }, today);
  assert.equal(M.lire("moi", "2026-12-26").seances.length, 1);
  assert.equal(M.lire("moi", "2026-12-27").seances.length, 0);
});
test("un suivi arrêté emporte ses séances ; un suivi pas relu garde les siennes", () => {
  M.retenir("moi", { liens, seances: { l1: [tache("2026-12-26")], l2: [tache("2026-12-25")] } }, today);
  M.retenir("moi", { liens }, today);
  assert.equal(M.lire("moi", today).seances.length, 2);
  M.retenir("moi", { liens: [liens[1]] }, today);
  assert.deepEqual(M.lire("moi", today).seances.map((s) => s.lien), ["l2"]);
  M.retenir("moi", { liens: [] }, today);
  assert.deepEqual(M.lire("moi", today), { coachs: [], seances: [] });
});
test("un autre compte, un visiteur ou une mémoire abîmée ne donnent rien", () => {
  M.retenir("moi", { liens, seances: { l1: [tache("2026-12-26")] } }, today);
  assert.equal(M.lire("autre", today), null);
  M.balayer("autre");
  assert.equal(boite.size, 0, "le compte qui arrive ne garde rien de l'ancien");
  M.retenir("guest_1", { liens }, today);
  assert.equal(boite.size, 0);
  boite.set("titan_mon_coach_v1:moi", "{abîmé");
  assert.equal(M.lire("moi", today), null);
  boite.set("titan_mon_coach_v1:moi", JSON.stringify({ coachs: [{ id: "l1" }], seances: [{ lien: "l1", titre: 3, sport: "running", jour: "2026-12-26", etat: "accepted" }, { lien: "inconnu", titre: "x", sport: "running", jour: "2026-12-26", etat: "accepted" }] }));
  assert.deepEqual(M.lire("moi", today).seances, []);
});
