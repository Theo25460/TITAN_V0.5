// Coupe des tracés renforcée : la règle de l'appareil (js/core/coupe-trace.js) donne, sur les cas de référence, ce que donne le serveur.
// Les cas sont ceux de sql/tests/300_trace_cut.sql, partie D : un seul texte, lu ici et par Postgres.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const C = require("../js/core/coupe-trace.js");
const reference = JSON.parse(readFileSync(new URL("../sql/tests/300_trace_cut.sql", import.meta.url), "utf8").split("$cas$")[1]);
const points = (segs, t0 = 1793600000000) => segs.map((s) => s.map(([lat, lon, s2]) => ({ lat: lat / 1e5, lon: lon / 1e5, t: t0 + s2 * 1000 })));
const metres = (a, b) => Math.hypot((a.lat - b.lat) * 111195.08, (a.lon - b.lon) * 111195.08 * Math.cos((a.lat * Math.PI) / 180));

test("l'empreinte est celle de SHA-256", () => {
  for (const t of ["", "abc", "a".repeat(55), "a".repeat(56), "a".repeat(64), `${reference.cle}place:11475:1530`, "x".repeat(300)])
    assert.equal(Buffer.from(C.empreinte(t)).toString("hex"), createHash("sha256").update(t).digest("hex"), t.length + " signes");
});

test("le même décalage que le serveur, pour un même lieu et un même compte", () => {
  assert.equal(reference.decalages.length, 8);
  for (const [lat, lon, est, nord] of reference.decalages) {
    const d = C.decalage(reference.cle, lat, lon);
    assert.ok(Math.abs(d.est - est) < 1e-3 && Math.abs(d.nord - nord) < 1e-3, `${lat}, ${lon} : ${JSON.stringify(d)}`);
    assert.ok(Math.hypot(d.est, d.nord) <= 200);
  }
  assert.notDeepEqual(C.decalage("autre", 45.9, 6.12), C.decalage(reference.cle, 45.9, 6.12));
});

test("les mêmes points montrés que par le serveur, dans chaque cas de référence sans zone privée", () => {
  const cas = reference.cas.filter((c) => !c.zones.length);
  assert.equal(cas.length, 12);
  for (const { nom, segs, garde } of cas) {
    const avant = points(segs), tous = avant.flat(), apres = C.coupe(avant, reference.cle);
    assert.deepEqual(apres && apres.map((l) => [tous.indexOf(l[0]), tous.indexOf(l.at(-1))]), garde, nom);
    if (apres) assert.ok(apres.every((l) => l.every((p, i) => p === tous[tous.indexOf(l[0]) + i])), nom + " : une suite de points, sans trou");
    // Sans heure (un fichier importé), le départ et l'arrivée restent cachés.
    const sans = C.coupe(avant.map((s) => s.map(({ lat, lon }) => ({ lat, lon }))), reference.cle);
    if (sans) assert.ok(sans.flat().every((p) => metres(p, tous[0]) >= 300 && metres(p, tous.at(-1)) >= 298), nom);
  }
});

test("la partie visible a sa longueur et son temps, ceux que dit le serveur", () => {
  const t0 = 1793600000000, cas = reference.cas.filter((c) => !c.zones.length);
  assert.ok(cas.some((c) => c.pauses) && cas.some((c) => !c.partie), "une pause, un tracé trop court");
  for (const { nom, segs, partie, pauses } of cas) {
    const avant = points(segs), p = C.partie(avant, reference.cle, (pauses || []).map(([a, b]) => [t0 + a * 1000, t0 + b * 1000]));
    assert.deepEqual(p && [p.m, p.s], partie, nom);
    assert.deepEqual(p && p.segs, C.coupe(avant, reference.cle), nom + " : les mêmes points");
    const sans = C.partie(avant.map((s) => s.map(({ lat, lon }) => ({ lat, lon }))), reference.cle);
    if (sans) assert.equal(sans.s, null, nom + " : sans heure, pas de temps");
  }
});

test("rien ne part sans clé, sans tracé, ou quand trop peu reste", () => {
  const bon = points(reference.cas[0].segs);
  assert.ok(C.coupe(bon, reference.cle));
  for (const cle of [null, undefined, ""]) assert.equal(C.coupe(bon, cle), null);
  for (const rien of [[], [[]], [[bon[0][0]]], null]) assert.equal(C.coupe(rien, reference.cle), null);
});

test("la clé d'un compte est sa première identité de connexion, dans l'ordre du serveur", () => {
  const id = (identity_id, created_at) => ({ identity_id, id: "fournisseur", provider: "email", created_at });
  assert.equal(C.cleDe({ id: "u", identities: [id("b", "2026-12-02T10:00:00.5Z"), id("a", "2026-12-02T10:00:00.51Z")] }), "b");
  assert.equal(C.cleDe({ id: "u", identities: [id("b", "2026-12-02T10:00:00.123001Z"), id("a", "2026-12-02T10:00:00.123999Z")] }), "a", "la même milliseconde : l'ordre des numéros");
  assert.equal(C.cleDe({ id: "u", identities: [id("b", undefined), id("a", "2026-12-02T10:00:00Z")] }), "a", "sans date, en dernier");
  assert.equal(C.cleDe({ id: "u", identities: [id("b", "2026-12-02T10:00:00Z"), id("a", "2026-12-02T10:00:00+00:00")] }), "a");
  for (const u of [null, {}, { id: "u" }, { id: "u", identities: [] }, { id: "u", identities: [{ id: "fournisseur" }] }]) assert.equal(C.cleDe(u), null, "le numéro du compte ne la remplace jamais");
});
