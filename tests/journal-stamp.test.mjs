// F14 — L'empreinte du carnet : quand rien n'a changé, une seule question au serveur. Le danger serait de croire que rien n'a changé : chaque
// façon de changer un carnet est essayée ici, avec le vrai constructeur de requêtes de supabase-js et le PostgREST en mémoire du banc d'essai.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { generate, OWNER } from "../tools/journal-profile/dataset.mjs";
import { query, stamp } from "../tools/journal-profile/fake-postgrest.mjs";

const W = createRequire(import.meta.url)("../js/core/history-window.js");
const HEURE = 3600_000, AUTRE = "00000000-0000-4000-8000-00000000000b";
const digest = async (texte) => createHash("sha256").update(texte).digest("hex");
const absente = { status: 404, body: { code: "PGRST202", message: "Could not find the function public.titan_journal_stamp_v1 without parameters in the schema cache" } };

/** Un serveur et ses appels. empreinte(rows) : ce que répond la fonction, ou { status, body } pour un refus. */
function serveur(rows, { empreinte = (r) => stamp(r, OWNER) } = {}) {
  const etat = { rows, empreinte, appels: [] };
  const fetch = async (input, init = {}) => {
    const url = new URL(input), h = new Headers(init.headers);
    const rpc = url.pathname.endsWith("/rpc/titan_journal_stamp_v1");
    etat.appels.push(rpc ? "empreinte" : /select=\*/.test(url.search) ? "séances" : "liste");
    if (rpc) {
      const r = etat.empreinte(etat.rows);
      if (r === "muet") return new Promise(() => {});
      return new Response(JSON.stringify(r?.status ? r.body : r), { status: r?.status || 200, headers: { "content-type": "application/json" } });
    }
    const r = query(etat.rows, url, { prefer: h.get("prefer") || "", range: h.get("range") || "" });
    return new Response(JSON.stringify(r.body), { status: 200, headers: { "content-type": "application/json", "content-range": r.contentRange } });
  };
  etat.client = createClient("https://example.supabase.co", "anon", { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch } });
  return etat;
}
const memoire = (at = 0) => ({ at, get() { return this.at; }, set(v) { this.at = v; } });
async function pose(n = 2300, options = {}) {
  const { logs } = generate({ n, randomIds: true });
  const s = serveur(logs.map((l) => structuredClone(l)), options);
  const copie = await W.refresh(s.client, OWNER, null);
  s.appels.length = 0;
  const relire = (extra = {}) => W.refresh(s.client, OWNER, { rows: copie.rows, coverage: copie.coverage }, { stamp: { digest, memory: memoire() }, ...extra });
  return { s, copie, relire };
}

test("rien n'a changé : une seule requête, et la copie de l'appareil reste entière", async () => {
  const { s, copie, relire } = await pose();
  const r = await relire({ now: () => Date.parse("2026-12-26T10:00:00Z") });
  assert.deepEqual(s.appels, ["empreinte"]);
  assert.deepEqual(r.stats, { mode: "stamp", requests: 1, read: 0, removed: 0, kept: 2300 });
  assert.deepEqual(r.rows, copie.rows);
  assert.deepEqual(r.removed, []);
  assert.deepEqual([r.coverage.complete, r.coverage.count, r.coverage.total, r.coverage.checkedAt], [true, 2300, 2300, "2026-12-26T10:00:00.000Z"]);
});

test("le site et la base écrivent la même empreinte : la valeur de sql/tests/300_journal_stamp.sql", async () => {
  const rows = [
    { id: "ffffffff-0000-4000-8000-000000000001", revision: 1, archived_at: null, status: "validated", is_suspicious: false },
    { id: "0a000000-0000-4000-8000-000000000002", revision: 4, archived_at: "2026-12-03T08:09:10.123456+00:00", status: "validated", is_suspicious: false },
    { id: "9a000000-0000-4000-8000-000000000003", revision: 1, archived_at: "2026-12-05T08:09:10+00:00", status: "flagged", is_suspicious: true },
  ];
  assert.equal(await digest(W.journalText(rows)), "04edbc47496fd28a21a9bf51a9e336f0ae5b3ed20b314447a9d3f407df9b15a8");
  assert.equal(W.journalText([...rows].reverse()), W.journalText(rows), "l'ordre des lignes sur l'appareil ne compte pas");
  assert.equal(await digest(W.journalText([])), createHash("sha256").update("").digest("hex"));
});

const CHANGEMENTS = {
  "une séance d'un autre appareil": (rows) => { rows.push({ ...structuredClone(rows[0]), id: "5a000000-0000-4000-8000-000000000001", client_event_id: "5a000000-0000-4000-8000-000000000001" }); },
  "une très vieille séance corrigée": (rows) => { const l = rows.at(-1); l.revision += 1; l.details = { ...l.details, elevation: 1800 }; },
  "une séance archivée ailleurs": (rows) => { rows[10].archived_at = "2026-12-20T10:00:00+00:00"; },
  "une séance retenue par une vérification": (rows) => { rows[11].status = "pending_review"; },
  "une séance signalée": (rows) => { rows[12].is_suspicious = true; },
  "une séance supprimée": (rows) => { rows.splice(13, 1); },
  "une séance supprimée et une autre ajoutée : le même nombre": (rows) => { const [l] = rows.splice(14, 1); rows.push({ ...l, id: "5a000000-0000-4000-8000-000000000002", client_event_id: "5a000000-0000-4000-8000-000000000002" }); },
};
for (const [nom, changer] of Object.entries(CHANGEMENTS)) test(`${nom} : l'appareil le voit et finit avec le carnet du serveur`, async () => {
  const { s, relire } = await pose(1200);
  changer(s.rows);
  const r = await relire();
  assert.equal(s.appels[0], "empreinte");
  assert.ok(s.appels.includes("liste"), "l'empreinte diffère : la liste est relue");
  assert.equal(r.stats.requests, s.appels.length, "chaque requête est comptée");
  assert.deepEqual(r.rows, [...s.rows].sort(W.order));
  // Une fois à jour, plus rien à lire.
  s.appels.length = 0;
  await W.refresh(s.client, OWNER, { rows: r.rows, coverage: r.coverage }, { stamp: { digest, memory: memoire() } });
  assert.deepEqual(s.appels, ["empreinte"]);
});

test("une copie abîmée sur l'appareil est réparée, même si le serveur n'a pas bougé", async () => {
  const { s, copie } = await pose(1200);
  const trouee = copie.rows.filter((_, i) => i !== 40), vieille = trouee.map((l, i) => (i === 7 ? { ...l, revision: 0.5 } : l));
  const r = await W.refresh(s.client, OWNER, { rows: vieille, coverage: { ...copie.coverage } }, { stamp: { digest, memory: memoire() } });
  assert.deepEqual(r.rows.map((l) => l.id), copie.rows.map((l) => l.id));
  assert.equal(r.rows[7].revision, copie.rows[7].revision);
});

test("la réponse d'un autre compte ne vaut rien, même avec un carnet vide des deux côtés", async () => {
  const s = serveur([], { empreinte: () => stamp([], AUTRE) });
  const vide = { rows: [], coverage: W.coverageOf([], { complete: true, total: 0 }) };
  const r = await W.refresh(s.client, OWNER, vide, { stamp: { digest, memory: memoire() } });
  assert.deepEqual(s.appels, ["empreinte", "liste"]);
  assert.equal(r.stats.mode, "manifest");
});

const DOUTES = {
  "réponse vide": () => null, "réponse d'une autre forme": () => [], "nombre absent": (rows) => ({ ...stamp(rows, OWNER), count: null }),
  "nombre différent": (rows) => ({ ...stamp(rows, OWNER), count: 3 }), "empreinte absente": (rows) => ({ ...stamp(rows, OWNER), stamp: undefined }),
  "erreur du serveur": () => ({ status: 500, body: { code: "57014", message: "canceling statement due to statement timeout" } }),
};
for (const [nom, empreinte] of Object.entries(DOUTES)) test(`dans le doute (${nom}), la liste est relue comme avant`, async () => {
  const { s, relire } = await pose(1200, { empreinte });
  const r = await relire();
  assert.deepEqual(s.appels, ["empreinte", "liste", "liste"]);
  assert.equal(r.stats.mode, "manifest");
});

test("une empreinte qui ne répond pas ne retient pas le carnet", async () => {
  const { s, relire } = await pose(1200, { empreinte: () => "muet" });
  const r = await relire({ stamp: { digest, memory: memoire(), limit: 20 } });
  assert.deepEqual(s.appels, ["empreinte", "liste", "liste"]);
  assert.equal(r.rows.length, 1200);
});

test("sans calcul possible sur l'appareil, rien n'est demandé de plus qu'avant", async () => {
  const { s, relire } = await pose(1200);
  for (const d of [undefined, async () => null, async () => { throw new Error("pas de calcul ici"); }]) {
    s.appels.length = 0;
    const r = await relire({ stamp: { digest: d, memory: memoire() } });
    assert.deepEqual([s.appels, r.stats.mode], [["liste", "liste"], "manifest"]);
  }
  s.appels.length = 0;
  await relire({ stamp: undefined });
  assert.deepEqual(s.appels, ["liste", "liste"], "une page ou une application sans l'option lit comme avant");
});

test("serveur sans la fonction : une question par jour, puis comme avant ; une horloge fausse ne bloque rien", async () => {
  const { s, relire } = await pose(1200, { empreinte: () => absente });
  const memory = memoire();
  let t = Date.parse("2026-12-26T10:00:00Z");
  const lire = async () => { s.appels.length = 0; const r = await relire({ stamp: { digest, memory }, now: () => t }); return [s.appels.filter((a) => a === "empreinte").length, r.stats.mode]; };
  assert.deepEqual(await lire(), [1, "manifest"]);
  assert.deepEqual(await lire(), [0, "manifest"], "absente : on ne redemande pas à chaque page");
  t += 23 * HEURE;
  assert.deepEqual(await lire(), [0, "manifest"]);
  // L'horloge recule de dix ans : l'absence notée « dans le futur » ne compte plus.
  t -= 10 * 365 * 24 * HEURE;
  assert.deepEqual(await lire(), [1, "manifest"]);
  t = memory.at + 24 * HEURE;
  s.empreinte = (rows) => stamp(rows, OWNER);
  assert.deepEqual(await lire(), [1, "stamp"], "le lendemain, la fonction est là");
  assert.equal(memory.at, 0, "et l'absence est oubliée");
});

test("sans copie complète, l'empreinte n'est pas demandée : tout est lu", async () => {
  const { s, copie } = await pose(1200);
  const partielle = { rows: copie.rows.slice(0, 500), coverage: W.coverageOf(copie.rows.slice(0, 500), { complete: false, total: 1200 }) };
  const r = await W.refresh(s.client, OWNER, partielle, { stamp: { digest, memory: memoire() } });
  assert.ok(!s.appels.includes("empreinte"));
  assert.equal(r.rows.length, 1200);
});
