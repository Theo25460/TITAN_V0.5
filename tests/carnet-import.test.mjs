// Mission F21 : relire un carnet pour rendre les séances qui manquent (js/core/history-migration.js). Un fichier modifié est refusé, un carnet
// d'un autre compte ne rend pas les trente derniers jours, un serveur sans la migration garde l'import d'avant, et rien ne se double.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Migration as M, Carnet as C, nacl, MARQUE, compte, seance, cleJetable, carnetScelle } from "./carnet-fixture.mjs";

const JOUR = 86400000, NOW = Date.UTC(2026, 11, 1), AUTRE = "ab".repeat(16);
const brut = (n = 5, recentes = 2) => {
  const b = compte({ seances: n });
  b.trainingLogs = b.trainingLogs.map((l, i) => ({ ...l, date: new Date(NOW - (i < recentes ? (i + 1) * 3 : 40 + i) * JOUR).toISOString() }));
  return b;
};
const lireSur = (cle, marque) => ({ cles: cle ? [].concat(cle.ligne ?? cle) : [], nacl, marque: async () => marque });
const options = (c) => ({ now: NOW, tz: "Europe/Paris", appareil: "Europe/Paris", ...c });

test("un carnet du même compte : tout revient, avec les exercices, les mesures et la note", async () => {
  const { fichier, cle } = await carnetScelle({ brut: brut() }), texte = C.ecrire(fichier);
  assert.equal(M.detect(texte, "x.json"), "titan_carnet");
  const c = await M.carnet(texte, lireSur(cle, MARQUE));
  assert.deepEqual([c.etat, c.refus, c.rendre, c.recentes, c.ailleurs, c.marque], ["scelle", null, true, true, false, MARQUE]);
  const p = M.parse(texte, options({ carnet: c }));
  assert.equal(p.format, "titan_carnet");
  assert.equal(p.rows.filter((r) => r.status === "ready").length, 5, JSON.stringify(p.rows.filter((r) => r.status !== "ready")));
  const [lot] = M.lots(p, 0), muscu = lot.find((x) => x.sport === "muscu_gym"), source = fichier.contenu.seances.find((s) => s.sport === "muscu_gym");
  assert.deepEqual([muscu.ref, muscu.value, muscu.unit, muscu.minutes, muscu.startedAt], [source.ref, source.valeur, source.unite, source.minutes, new Date(source.debut).toISOString()]);
  assert.deepEqual(muscu.details.exercises, source.details.exercises);
  assert.equal(muscu.note, source.note ?? undefined);
  for (const x of lot) for (const k of ["xp", "credits", "historical", "serverReward", "corrections", "effort"]) assert.ok(!(k in x) && !(k in (x.details || {})), k);
  const a = M.appels(p, { hash: M.fileHash(texte), name: "carnet.json" });
  assert.deepEqual(a.ouvrir, ["titan_carnet_open_v1", { p_file_hash: M.fileHash(texte), p_total: 5, p_file_name: "carnet.json" }]);
  assert.deepEqual(a.lignes("id", lot), ["titan_carnet_rows_v1", { p_batch: "id", p_items: lot, p_mark: MARQUE }]);
});

test("le même identifiant qu'avec l'ancien export : importer l'un puis l'autre ne double rien", async () => {
  const b = brut(6, 0), { fichier, cle } = await carnetScelle({ brut: b }), texte = C.ecrire(fichier);
  const ids = (p) => p.rows.filter((r) => r.status === "ready").map((r) => r.item.id).sort();
  const carnet = M.parse(texte, options({ carnet: await M.carnet(texte, lireSur(cle, MARQUE)) })), ancien = M.parse(JSON.stringify(b), options());
  assert.equal(ancien.format, "titan_json");
  assert.deepEqual(ids(carnet), ids(ancien));
});

test("un carnet modifié ne rentre pas, et le dit ; aucune demande n'est faite au serveur", async () => {
  const { fichier, cle } = await carnetScelle({ brut: brut() });
  fichier.contenu.seances[0].valeur = 42.195;
  let demandes = 0;
  const c = await M.carnet(C.ecrire(fichier), { ...lireSur(cle, MARQUE), marque: async () => { demandes++; return MARQUE; } });
  assert.deepEqual([c.etat, c.refus, c.rendre, demandes], ["modifie", "modifie", false, 0]);
  assert.throws(() => M.parse(C.ecrire(fichier), options({ carnet: c })), (e) => e.code === "CARNET_MODIFIE");
  // Sans être passé par la vérification, un carnet ne se lit pas : l'oubli d'un écran ne rend jamais les séances d'un fichier retouché.
  assert.throws(() => M.parse(C.ecrire(fichier), options()), (e) => e.code === "CARNET_NON_VERIFIE");
});

test("autre compte, clé inconnue, pas de sceau : les trente derniers jours attendent", async () => {
  const { fichier, cle } = await carnetScelle({ brut: brut() }), texte = C.ecrire(fichier), libre = C.ecrire({ ...fichier, sceau: null });
  for (const [quoi, t, outils, etat, ailleurs] of [
    ["un autre compte", texte, lireSur(cle, AUTRE), "scelle", true],
    ["une clé que cette version ne connaît pas", texte, lireSur(null, MARQUE), "cle_inconnue", false],
    ["une clé perdue", texte, lireSur({ ...cle.ligne, perdue: true }, MARQUE), "cle_retiree", false],
    ["jamais scellé", libre, lireSur(cle, MARQUE), "libre", false],
  ]) {
    const c = await M.carnet(t, outils), p = M.parse(t, options({ carnet: c }));
    assert.deepEqual([c.etat, c.refus, c.rendre, c.recentes, c.ailleurs, c.marque], [etat, null, true, false, ailleurs, null], quoi);
    assert.deepEqual(p.rows.filter((r) => r.status !== "ready").map((r) => r.reason), ["recent", "recent"], quoi);
    assert.equal(M.appels(p, { hash: "0123456789abcdef", name: "x" }).lignes("id", [])[1].p_mark, null, quoi);
    // Le jour où tout ce qui attend peut revenir : trente jours après la dernière de ces séances.
    assert.equal(new Date(M.preview(p, []).revient).toISOString().slice(0, 10), new Date(NOW - 3 * JOUR + 30 * JOUR).toISOString().slice(0, 10), quoi);
  }
});

test("un carnet scellé sans la marque du compte : ce n'est pas celui d'un autre, il suffit d'en enregistrer un nouveau", async () => {
  const { fichier, cle } = await carnetScelle({ brut: brut(), marque: null }), texte = C.ecrire(fichier);
  assert.equal(fichier.sceau.compte, C.SANS_MARQUE);
  const c = await M.carnet(texte, lireSur(cle, MARQUE));
  assert.deepEqual([c.etat, c.refus, c.rendre, c.recentes, c.ailleurs, c.sansMarque, c.marque], ["scelle", null, true, false, false, true, null]);
  assert.equal(M.parse(texte, options({ carnet: c })).rows.filter((r) => r.reason === "recent").length, 2);
  const avec = await carnetScelle({ brut: brut() });
  assert.equal((await M.carnet(C.ecrire(avec.fichier), lireSur(avec.cle, AUTRE))).sansMarque, false);
});

test("un serveur qui ne connaît pas les carnets : l'import d'avant, sans les trente derniers jours", async () => {
  const { fichier, cle } = await carnetScelle({ brut: brut() }), texte = C.ecrire(fichier), c = await M.carnet(texte, lireSur(cle, null));
  assert.deepEqual([c.etat, c.rendre, c.recentes, c.ailleurs], ["scelle", false, false, false], "rien ne dit que c'est un autre compte");
  const p = M.parse(texte, options({ carnet: c })), a = M.appels(p, { hash: "0123456789abcdef", name: "x" }), [lot] = M.lots(p, 0);
  assert.deepEqual(a.ouvrir, ["titan_import_batch_open_v1", { p_format: "titan_json", p_file_hash: "0123456789abcdef", p_total: 5, p_file_name: "x" }]);
  assert.deepEqual(a.lignes("id", lot), ["titan_import_batch_rows_v1", { p_batch: "id", p_items: lot }]);
  assert.equal(lot.filter((x) => x.skip === "recent").length, 2);
  for (const x of lot.filter((y) => !y.skip)) assert.ok(!("details" in x) && !("ref" in x) && String(x.note ?? "").length <= M.LIMITS.noteMax);
});

test("une donnée de santé sans accord reste dans le fichier", async () => {
  const b = brut(1, 0); b.trainingLogs[0].details = { ...b.trainingLogs[0].details, extras: { avg_hr: 151, pain_before: 2, sets: 3 } };
  const { fichier, cle } = await carnetScelle({ brut: b }), texte = C.ecrire(fichier), c = await M.carnet(texte, lireSur(cle, MARQUE));
  assert.deepEqual(M.lots(M.parse(texte, options({ carnet: c, sante: false })), 0)[0][0].details.extras, { sets: 3 });
  assert.deepEqual(M.lots(M.parse(texte, options({ carnet: c, sante: true })), 0)[0][0].details.extras, { avg_hr: 151, pain_before: 2, sets: 3 });
});

test("une séance sans durée revient telle quelle, une séance archivée reste rangée", async () => {
  const b = brut(3, 0);
  b.trainingLogs[0] = { ...b.trainingLogs[0], val: 7, unit: "km", details: { client_event_id: b.trainingLogs[0].client_event_id } };
  b.trainingLogs[1] = { ...b.trainingLogs[1], archived_at: "2025-06-01T00:00:00Z" };
  const { fichier, cle } = await carnetScelle({ brut: b }), texte = C.ecrire(fichier);
  const p = M.parse(texte, options({ carnet: await M.carnet(texte, lireSur(cle, MARQUE)) })), sans = p.rows.find((r) => r.item && r.item.minutes === null);
  assert.ok(sans, "sans durée");
  assert.equal(p.rows.filter((r) => r.reason === "archived_in_export").length, 1);
  assert.ok(!("minutes" in M.lots(p, 0)[0].find((x) => x.id === sans.item.id)), "aucune durée inventée");
  const { counts } = M.preview(p, []); assert.equal(counts.add, 2);
  const avant = M.parse(texte, options({ carnet: await M.carnet(texte, lireSur(cle, null)) }));
  assert.equal(avant.rows.filter((r) => r.reason === "invalid_duration").length, 1, "l'ancien chemin demande une durée");
});

test("ce qui est déjà au journal est annoncé avant l'envoi", async () => {
  const b = brut(4, 0), { fichier, cle } = await carnetScelle({ brut: b }), texte = C.ecrire(fichier), p = M.parse(texte, options({ carnet: await M.carnet(texte, lireSur(cle, MARQUE)) }));
  const ici = [b.trainingLogs[0], { ...b.trainingLogs[2], archived_at: "2026-01-01T00:00:00Z" }], v = M.preview(p, ici);
  assert.deepEqual([v.counts.add, v.counts.link, v.counts.skip], [2, 1, 1], JSON.stringify(v.counts));
  assert.equal(v.reasons.server_archived, 1);
  assert.ok(M.REASONS.server_archived);
});

test("une séance récente déjà au journal n'est pas annoncée en attente ; le serveur la reconnaît aussi", async () => {
  const b = brut(5, 2), { fichier, cle } = await carnetScelle({ brut: b, marque: null }), texte = C.ecrire(fichier), p = M.parse(texte, options({ carnet: await M.carnet(texte, lireSur(cle, MARQUE)) }));
  const v = M.preview(p, [b.trainingLogs[0]]), recentes = M.lots(p, 0)[0].filter((x) => x.skip === "recent");
  assert.deepEqual([v.counts.add, v.counts.link, v.counts.skip, v.reasons.recent], [3, 1, 1, 1]);
  assert.equal(new Date(v.revient).toISOString().slice(0, 10), new Date(NOW - 6 * JOUR + 30 * JOUR).toISOString().slice(0, 10), "la date de celle qui attend, pas de celle qui est là");
  assert.deepEqual(recentes.map((x) => x.ref).sort(), b.trainingLogs.slice(0, 2).map((l) => l.client_event_id).sort());
  assert.ok(recentes.every((x) => Object.keys(x).join() === "row,skip,ref"), "le numéro de la séance, rien d'autre");
  const rangee = M.preview(p, [{ ...b.trainingLogs[0], archived_at: "2026-11-30T00:00:00Z" }]);
  assert.deepEqual([rangee.reasons.server_archived, rangee.reasons.recent], [1, 1], "rangée ici, elle le reste");
  const avant = M.parse(texte, options({ carnet: await M.carnet(texte, lireSur(cle, null)) }));
  assert.ok(M.lots(avant, 0)[0].filter((x) => x.skip).every((x) => Object.keys(x).join() === "row,skip"), "l'ancien serveur reçoit ce qu'il connaît");
  assert.equal(M.preview(avant, [b.trainingLogs[0]]).counts.link, 1);
});

test("corrigée ici, ou revenue puis rangée : l'annonce dit ce que le serveur fera", async () => {
  const b = brut(5, 0), { fichier, cle } = await carnetScelle({ brut: b }), texte = C.ecrire(fichier);
  const p = M.parse(texte, options({ carnet: await M.carnet(texte, lireSur(cle, MARQUE)) })), [une, deux] = p.rows;
  // La date et le sport ont été corrigés depuis : rien ne se recouvre, mais c'est la même séance, et le serveur la reconnaît à sa référence.
  const corrigee = { ...b.trainingLogs.find((l) => l.client_event_id === une.rendu.ref), id: "ici", sport: "yoga", date: new Date(NOW - 200 * JOUR).toISOString() };
  const rangee = { id: "la", client_event_id: "f2100000-0000-4000-8000-0000000000aa", sport: deux.item.sport, date: deux.item.startedAt, archived_at: new Date(NOW).toISOString(), details: { restored: true, historical: true }, val: 1, unit: "km" };
  const a = M.preview(p, [corrigee, rangee]);
  assert.deepEqual([a.counts.add, a.counts.link, a.counts.skip, a.reasons.server_archived], [3, 1, 1, 1]);
  assert.deepEqual([a.rows[0].plan, a.rows[0].with.id, a.rows[1].plan], ["link", "ici", "skip"]);
  // Un serveur sans la migration ne regarde pas la référence : il fait ce que fait tout import.
  const sans = M.parse(texte, options({ carnet: await M.carnet(texte, lireSur(cle, null)) }));
  assert.deepEqual([M.preview(sans, [corrigee, rangee]).counts.add, M.preview(sans, [corrigee, rangee]).counts.skip], [5, 0]);
});

test("ce que la personne lit d'un carnet, avant et après : revenues, déjà là, en attente, de côté", () => {
  assert.deepEqual(M.bilan({ counts: { add: 10, link: 28, review: 2, skip: 8 }, reasons: { recent: 6, archived_in_export: 2 } }), { reviennent: 10, la: 30, attendent: 6, reste: 2 });
  assert.deepEqual(M.bilan({ counts: { added: 12, linked: 4, duplicate: 30, skipped: 7, review: 1 }, reasons: { recent: 6, server_archived: 1 } }), { reviennent: 12, la: 34, attendent: 6, reste: 1 });
  assert.deepEqual(M.bilan({ counts: { added: 0, linked: 0, duplicate: 0, skipped: 0 } }), { reviennent: 0, la: 0, attendent: 0, reste: 0 });
});

test("le même fichier rouvert plus tard : un nouveau passage, même sur un serveur sans la migration", async () => {
  const { fichier, cle } = await carnetScelle({ brut: brut() }), texte = C.ecrire(fichier), h = M.fileHash(texte), lire = async (marque, now) => M.parse(texte, { ...options({ carnet: await M.carnet(texte, lireSur(cle, marque)) }), now });
  assert.equal(M.empreinte(await lire(AUTRE, NOW), texte), h, "le serveur qui connaît les carnets rouvre lui-même un lot terminé");
  const [jour, demain, plusTard, apres] = await Promise.all([0, 1, 25, 60].map((j) => lire(null, NOW + j * JOUR).then((p) => M.empreinte(p, texte))));
  assert.equal(jour, demain, "coupé par la limite du jour, il reprend le lendemain");
  assert.equal(new Set([jour, plusTard, apres]).size, 3, "les séances qui attendaient ont leur passage");
  assert.equal(apres, h); assert.ok([jour, plusTard].every((x) => /^[0-9a-f]{16}$/.test(x)));
  assert.equal(M.empreinte({ rows: [{ reason: "recent" }] }, "date;sport"), M.fileHash("date;sport"), "un autre fichier garde la sienne");
});

test("5 000 séances partent par petits lots, et une coupure reprend au bon endroit", async () => {
  const debut = Date.now(), { fichier, cle } = await carnetScelle({ brut: brut(5000, 3) }), texte = C.ecrire(fichier), p = M.parse(texte, options({ carnet: await M.carnet(texte, lireSur(cle, MARQUE)) })), lots = M.lots(p, 0);
  assert.equal(lots.flat().length, 5000);
  assert.ok(lots.every((l) => l.length <= 50 && JSON.stringify(l).length <= 420 * 1024), "petits");
  assert.ok(lots.length >= 100 && lots.length < 400, `${lots.length} appels, sous la limite de 400 par heure`);
  const suite = M.lots(p, lots[9][0].row);
  assert.deepEqual(suite.flat().map((x) => x.row), lots.slice(9).flat().map((x) => x.row));
  assert.ok(Date.now() - debut < 20000);
  // Des séances très détaillées : le lot se coupe au poids, jamais au-delà de ce que le serveur accepte.
  const lourd = brut(40, 0); for (const l of lourd.trainingLogs) l.details = { ...l.details, exercises: Array.from({ length: 25 }, (_, i) => ({ name: `Exercice ${i} ${"x".repeat(100)}`, setRows: Array.from({ length: 12 }, () => ({ reps: 8, weight: 80, note: "y".repeat(40) })) })) };
  const g = await carnetScelle({ brut: lourd }), tg = C.ecrire(g.fichier), pl = M.lots(M.parse(tg, options({ carnet: await M.carnet(tg, lireSur(g.cle, MARQUE)) })), 0);
  assert.ok(pl.length > 1 && pl.every((l) => l.length === 1 || JSON.stringify(l).length <= 420 * 1024), pl.map((l) => JSON.stringify(l).length).join());
  assert.equal(pl.flat().length, 40);
});

test("un fichier abîmé, trop gros, trop récent ou d'une autre version : une phrase claire, jamais une erreur technique", async () => {
  const { fichier } = await carnetScelle({ brut: brut() }), texte = C.ecrire(fichier);
  for (const [t, code] of [[texte.slice(0, 900), "ABIME"], [JSON.stringify({ ...fichier, version: 99 }), "VERSION"], [`${texte.slice(0, 40)}${" ".repeat(C.LIMITES.octets)}`, "TROP_GROS"]]) {
    const e = await M.carnet(t, lireSur(cleJetable(), MARQUE)).then(() => null, (x) => x);
    assert.equal(e?.code, code);
    assert.ok(e.message.length > 20 && !/JSON|undefined|token|position/i.test(e.message), e.message);
  }
});

test("les autres fichiers gardent leur chemin, leurs lots et leur limite", () => {
  const csv = "date;heure;sport;durée;distance;unité\n12/03/2024;07:15;Course à pied;52;10,4;km\n13/03/2024;07:15;Course à pied;52;10,4;km", p = M.parse(csv, options());
  assert.equal(p.format, "csv_profile");
  assert.deepEqual(M.lots(p, 0), M.chunks(p, 0));
  assert.deepEqual(M.appels(p, { hash: "0123456789abcdef", name: "a.csv" }).ouvrir, ["titan_import_batch_open_v1", { p_format: "csv_profile", p_file_hash: "0123456789abcdef", p_total: 2, p_file_name: "a.csv" }]);
  assert.deepEqual(M.appels(p, { hash: "x", name: "a" }).lignes("id", [1]), ["titan_import_batch_rows_v1", { p_batch: "id", p_items: [1] }]);
});

test("l'application et le site disent la même raison, et le serveur la connaît", () => {
  const sql = readFileSync(new URL("../supabase/migrations/20270105330100_carnet_scelle.sql", import.meta.url), "utf8");
  for (const k of ["recent", "server_archived", "server_invalid", "unknown_sport", "invalid_duration", "future", "too_old"]) { assert.ok(M.REASONS[k], k); assert.match(sql, new RegExp(`'${k}'`), k); }
});
void seance;
