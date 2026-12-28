// F23 : le personnage qui grandit. Le nombre annoncé est exact, rien ne se perd, rien ne se rejoue, et seul l'équipement change.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
globalThis.window = undefined;
for (const f of ["core/format", "training-store", "core/effort", "sport-insights", "core/sports-catalog", "core/sports", "core/progress", "core/career"]) vm.runInThisContext(read(`js/${f}.js`));
const P = require("../js/core/personnage.js");
const G = require("../js/core/grande-scene.js");

const NOW = new Date("2026-12-20T20:00:00Z");
const jourIl = (n) => new Date(NOW.getTime() - n * 86400000 - 3600000).toISOString();
let n = 0;
const seance = (date, champs = {}, details = { duration: 40 }) => ({ id: `s${++n}`, client_event_id: `e${n}`, sport: "running", date, unit: "km", val: 7, syncStatus: "confirmed", details, ...champs });
/** k jours actifs, un jour sur deux, le dernier aujourd'hui. */
const journal = (k, champs) => Array.from({ length: k }, (_, i) => seance(jourIl((k - 1 - i) * 2), champs));
const etat = (logs, o = {}) => P.etat(logs, { now: NOW, ...o });

test("Au moins douze étapes, serrées au début, puis espacées jusqu'au-delà d'un an", () => {
  const seuils = P.PIECES.map((p) => p.jours);
  assert.ok(seuils.length >= 12);
  assert.deepEqual(seuils.slice(0, 4), [1, 3, 6, 10]);
  const ecarts = seuils.slice(1).map((s, i) => s - seuils[i]);
  assert.ok(ecarts.every((e, i) => e > 0 && (!i || e >= ecarts[i - 1])), `${ecarts} : jamais plus serré ensuite`);
  assert.ok(seuils.includes(365) && seuils.at(-1) > 365);
  assert.equal(new Set(P.PIECES.map((p) => p.id)).size, seuils.length);
});

test("0, 1, 10, 100 et 365 jours actifs : la pièce portée, la suivante et le nombre exact de jours", () => {
  const attendu = (k) => { const portees = P.PIECES.filter((p) => p.jours <= k), suivante = P.PIECES[portees.length]; return [portees.map((p) => p.id), suivante && { id: suivante.id, jours: suivante.jours, reste: suivante.jours - k }]; };
  for (const k of [0, 1, 2, 3, 9, 10, 99, 100, 364, 365, 366]) {
    const e = etat(journal(k)), [pieces, suivante] = attendu(k);
    assert.equal(e.jours, k);
    assert.deepEqual(e.pieces, pieces, `${k} jours`);
    assert.deepEqual(e.suivante, suivante, `${k} jours`);
    assert.equal(e.piece, pieces.at(-1) ?? null);
  }
});

test("Le nombre annoncé tient sa promesse : après exactement ce nombre de jours actifs, la pièce est là, pas avant", () => {
  for (const k of [0, 1, 4, 11, 31, 101]) {
    const { suivante } = etat(journal(k));
    assert.ok(!etat(journal(k + suivante.reste - 1)).pieces.includes(suivante.id));
    assert.ok(etat(journal(k + suivante.reste)).pieces.includes(suivante.id));
  }
});

test("Après la dernière pièce, il n'en est plus annoncé", () => {
  const e = etat(journal(P.PIECES.at(-1).jours + 5));
  assert.equal(e.suivante, null);
  assert.equal(e.pieces.length, P.PIECES.length);
});

test("Les jours actifs sont ceux du reste de TITAN : dix minutes dans la journée, une fois par jour, sans regarder la performance", () => {
  const deux = [seance(jourIl(0)), seance(jourIl(0), { val: 42 }, { duration: 300 }), seance(jourIl(2), {}, { duration: 6 })];
  assert.equal(etat(deux).jours, 1, "deux séances le même jour, puis six minutes");
  const longue = journal(9);
  assert.equal(etat(longue).jours, TitanCareer.build(longue, { range: "all", now: NOW }).totals.activeDays);
  assert.equal(etat(longue).jours, TitanProgress.activeDays(TitanProgress.activeLogs(longue, NOW)).size);
});

test("Un long arrêt ne retire rien et ne dit rien", () => {
  const vieux = Array.from({ length: 12 }, (_, i) => seance(jourIl(400 + i * 3))), e = etat(vieux);
  assert.equal(e.jours, 12);
  assert.ok(e.pieces.includes(P.PIECES[3].id));
  assert.deepEqual(Object.keys(e).sort(), ["entier", "jours", "objets", "piece", "pieces", "rang", "suivante"], "aucune date limite, aucune absence");
});

test("Chaque famille de sport pratiquée ajoute son objet, une seule fois", () => {
  assert.deepEqual(Object.keys(P.OBJETS).sort(), Object.keys(TitanSports.FAMILY_LABEL).sort());
  const sports = Object.keys(P.OBJETS).map((f) => TitanSports.all().find((s) => s.family === f)?.id);
  const logs = [...sports, sports[0]].map((sport, i) => seance(jourIl(i), { sport, unit: "min", val: 40 }));
  assert.deepEqual(etat(logs).objets.sort(), Object.keys(P.OBJETS).sort());
  assert.deepEqual(etat(logs.slice(0, 1)).objets, [TitanSports.familyOf(sports[0])]);
});

test("Une séance en attente, refusée, archivée, suspecte ou en vérification ne crée aucune étape", () => {
  const deux = journal(2);
  for (const champs of [{ syncStatus: "pending" }, { syncStatus: "error" }, { archived_at: jourIl(0) }, { is_suspicious: true }, { status: "pending_review" }, { status: "rejected" }]) {
    const logs = [...deux, seance(jourIl(5), champs)];
    assert.equal(etat(logs).jours, 2, JSON.stringify(champs));
    assert.equal(P.scene(logs.at(-1), logs, { now: NOW }), null, JSON.stringify(champs));
  }
  // Sans compte, rien ne part au serveur : la séance de l'appareil compte tout de suite.
  assert.equal(etat([...deux, seance(jourIl(5), { syncStatus: "local" })], { visiteur: true }).jours, 3);
});

test("La scène se joue à la séance qui fait franchir l'étape, et seulement à elle", () => {
  const logs = journal(3), derniere = logs.at(-1);
  const s = P.scene(derniere, logs, { now: NOW });
  assert.deepEqual([s.piece, s.avant.piece, s.etat.piece], [P.PIECES[1].id, P.PIECES[0].id, P.PIECES[1].id]);
  assert.equal(P.scene(logs[0], [...logs, seance(jourIl(0))], { now: NOW })?.piece, P.PIECES[1].id, "une séance ancienne ajoutée après coup compte aussi");
  const quatre = journal(4);
  assert.equal(P.scene(quatre.at(-1), quatre, { now: NOW }), null, "quatrième jour : rien de neuf");
  const doublon = [...logs, seance(derniere.date)];
  assert.equal(P.scene(doublon.at(-1), doublon, { now: NOW }), null, "deuxième séance du jour");
});

test("Jamais deux fois la même scène : corrigée, supprimée puis refaite, ou rouverte", () => {
  const logs = journal(3), s = P.scene(logs.at(-1), logs, { now: NOW });
  const memoire = P.retenir(null, s.etat, { vue: true });
  assert.equal(P.scene(logs.at(-1), logs, { now: NOW, memoire }), null, "rouverte");
  const refaite = [...logs.slice(0, 2), seance(jourIl(0))];
  assert.equal(P.scene(refaite.at(-1), refaite, { now: NOW, memoire }), null, "supprimée puis refaite");
});

test("Un écran qui retient la pièce avant que la scène soit jouée ne la fait pas perdre", () => {
  // L'Accueil de l'application reste ouvert derrière le résultat : il lit le même journal, et retient ce qui est acquis, au même moment.
  const avant = journal(9), derniere = seance(jourIl(20.2), {}), logs = [...avant, derniere], depart = P.retenir(null, etat(avant), { vue: true });
  const memoire = P.retenir(depart, etat(logs, { memoire: depart }));
  assert.equal(memoire.acquis, 10);
  const s = P.scene(derniere, logs, { now: NOW, memoire });
  assert.equal(s?.piece, "sac");
  assert.equal(s.avant.rang, 3, "le personnage d'avant porte ce qui avait déjà été montré, rien de plus");
  assert.equal(P.scene(derniere, logs, { now: NOW, memoire: P.retenir(memoire, s.etat, { vue: true }) }), null);
  // La même chose pour l'objet d'un sport nouveau.
  const bloc = seance(jourIl(0), { sport: "bouldering" }), tout = [...avant, bloc], m = P.retenir(depart, etat(tout, { memoire: depart }));
  assert.equal(P.scene(bloc, tout, { now: NOW, memoire: m })?.objets.length, 1);
  assert.equal(P.scene(bloc, tout, { now: NOW, memoire: P.retenir(m, etat(tout, { memoire: m }), { vue: true }) }), null);
});

test("Une pièce acquise ne se retire jamais, et le nombre annoncé reste vrai", () => {
  const logs = journal(10), memoire = P.retenir(null, etat(logs), { vue: true });
  const e = etat(logs.slice(0, 8), { memoire });
  assert.ok(e.pieces.includes(P.PIECES[3].id), "le sac reste");
  assert.equal(e.jours, 8);
  assert.deepEqual(e.suivante, { id: P.PIECES[4].id, jours: P.PIECES[4].jours, reste: P.PIECES[4].jours - 8 }, "compté depuis les vrais jours");
  assert.deepEqual(etat([], { memoire }).objets, ["endurance"]);
  assert.deepEqual(P.retenir(memoire, etat([])), memoire, "un journal vide n'efface rien");
});

test("Une mémoire abîmée ou d'un autre temps ne donne rien et ne casse rien", () => {
  for (const memoire of [undefined, null, {}, { acquis: "x", vu: NaN }, { acquis: 1e9 }, "zut", [], { objets: ["inconnu", 4] }]) {
    const e = etat(journal(1), { memoire });
    assert.ok(e.rang >= 1 && e.rang <= P.PIECES.length);
    assert.deepEqual(e.objets, ["endurance"]);
  }
});

test("Un ancien joueur reçoit d'un coup ce que son histoire a gagné, sans rejouer chaque étape", () => {
  const logs = journal(120), e = etat(logs);
  assert.equal(e.pieces.length, P.PIECES.filter((p) => p.jours <= 120).length);
  assert.equal(P.scene(logs.at(-1), logs, { now: NOW }), null);
});

test("Un journal qui n'est pas là en entier n'annonce aucun nombre", () => {
  const e = etat(journal(12), { entier: false });
  assert.equal(e.suivante, null);
  assert.equal(e.jours, null);
  assert.ok(e.pieces.length >= 4, "ce qui est prouvé reste porté");
  const logs = journal(3);
  assert.equal(P.scene(logs.at(-1), logs, { now: NOW, entier: false }), null, "une étape peut-être déjà passée ne se fête pas");
});

test("Le jour est celui de la séance, dans son fuseau", () => {
  // 23 h 30 à Paris et 0 h 30 le lendemain : deux jours là-bas, un seul jour UTC.
  const logs = [seance("2026-07-01T21:30:00Z", {}, { duration: 20, utcOffset: 120 }), seance("2026-07-01T22:30:00Z", {}, { duration: 20, utcOffset: 120 })];
  assert.equal(etat(logs).jours, new Set(logs.map((l) => TitanTraining.dayOf(l))).size);
});

test("« Avant / maintenant » : la même règle, arrêtée à la fin d'un jour choisi", () => {
  const logs = journal(12), jour = TitanTraining.dayOf(logs[4]);
  const avant = P.etatAu(logs, jour, { now: NOW });
  assert.equal(avant.jours, 5);
  assert.equal(avant.piece, P.PIECES[1].id);
  assert.equal(P.etatAu(logs, "2020-01-01", { now: NOW }).jours, 0);
  assert.equal(P.premierJour(logs, { now: NOW }), TitanTraining.dayOf(logs[0]));
  assert.equal(P.premierJour([], { now: NOW }), null);
});

test("Les dates proposées pour comparer existent, et montrent chacune un personnage différent", () => {
  const logs = journal(120), c = P.comparaisons(logs, { now: NOW });
  assert.equal(c[0].id, "premier");
  assert.equal(c[0].jour, P.premierJour(logs, { now: NOW }));
  const rangs = c.map((x) => P.etatAu(logs, x.jour, { now: NOW }).rang);
  assert.equal(new Set([...rangs, etat(logs).rang]).size, c.length + 1);
  assert.deepEqual(P.comparaisons([], { now: NOW }), []);
  assert.deepEqual(P.comparaisons(journal(1), { now: NOW }), [], "un seul jour : rien à comparer");
});

test("Ce que dit un jour sans pièce : ce qui s'est rapproché, et rien si la séance n'a pas compté un jour de plus", () => {
  const quatre = journal(4), rien = seance(quatre.at(-1).date);
  assert.equal(P.rapproche(quatre.at(-1), quatre, { now: NOW }), true);
  assert.equal(P.rapproche(rien, [...quatre, rien], { now: NOW }), false);
});

test("Le chef d'orchestre : une seule grande scène, dans l'ordre, le reste en une ligne", () => {
  assert.deepEqual(G.ORDRE, ["sommet", "personnage", "trouvaille", "hameau"]);
  assert.ok(G.DUREE_MS <= 3000);
  assert.deepEqual(G.choisir({ hameau: 1, personnage: 2, sommet: null }), { grande: { quoi: "personnage", donnee: 2 }, lignes: [{ quoi: "hameau", donnee: 1 }] });
  assert.deepEqual(G.choisir({ trouvaille: 3, sommet: 1, personnage: 2 }).lignes.map((l) => l.quoi), ["personnage", "trouvaille"]);
  assert.deepEqual(G.choisir({}), { grande: null, lignes: [] });
  assert.deepEqual(G.choisir(null), { grande: null, lignes: [] });
});
