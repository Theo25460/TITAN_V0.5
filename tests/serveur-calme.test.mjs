// F14 — Une panne calme : après trois erreurs du serveur de suite, les lectures secondaires attendent, avec un délai tiré au hasard, et une
// seule essaie à la fois. Une séance qui part, un compte qui se connecte ou un réglage enregistré ne passent jamais par cette attente.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
const C = createRequire(import.meta.url)("../js/core/serveur-calme.js");

const S = "https://exemple.supabase.co", REST = `${S}/rest/v1`;
const LECTURE = `${REST}/profiles?select=*`, ENVOI = `${REST}/rpc/titan_submit_training_session`, APERCU = `${REST}/rpc/titan_social_overview`;

/** Un serveur simulé, une horloge à la main et un hasard choisi. `etat` : 200, 503, "coupe" (aucune réponse lisible) ou "muet". */
function scene({ etat = 503, hasard = 0.5, garde = null, enLigne = true } = {}) {
  const s = { etat, hasard, enLigne, t: 1_000_000, appels: [], minuteries: new Map(), essais: 0, retours: 0, garde, retenus: [] };
  let n = 0;
  const fetch = (url, init = {}) => {
    s.appels.push(`${init.method || "GET"} ${String(url).replace(REST, "").replace(S, "")}`);
    const repondre = () => (s.etat === "coupe" ? Promise.reject(new TypeError("Failed to fetch"))
      : s.etat === "annule" ? Promise.reject(new DOMException("annulé", "AbortError"))
      : s.etat === "muet" ? new Promise(() => {})
      : Promise.resolve(new Response(JSON.stringify(s.etat >= 400 ? { code: "PGRST001", message: "panne" } : []), { status: s.etat, headers: { "content-type": "application/json" } })));
    if (!s.retenir) return repondre();
    return new Promise((ok, non) => s.retenus.push(() => repondre().then(ok, non)));
  };
  s.ouvrirPage = () => {
    s.minuteries.clear();
    s.calme = C.creer({
      fetch, maintenant: () => s.t, hasard: () => s.hasard, enLigne: () => s.enLigne,
      minuterie: { poser: (f, ms) => { s.minuteries.set(++n, { a: s.t + ms, f }); return n; }, retirer: (id) => s.minuteries.delete(id) },
      memoire: { lire: () => s.garde, ecrire: (v) => { s.garde = v; } },
      surEssai: () => { s.essais++; }, surRetour: () => { s.retours++; },
    });
    s.lire = async (url = LECTURE, init) => (await s.calme.fetch(url, init)).status;
  };
  s.avancer = async (ms) => {
    const fin = s.t + ms;
    for (;;) {
      const [id, m] = [...s.minuteries].filter(([, m]) => m.a <= fin).sort((a, b) => a[1].a - b[1].a)[0] || [];
      if (!m) break;
      s.minuteries.delete(id); s.t = m.a; m.f();
      await new Promise((r) => setImmediate(r));
    }
    s.t = fin;
  };
  s.ouvrirPage();
  return s;
}
const enPause = async (options) => { const s = scene(options); for (let i = 0; i < 3; i++) await s.lire().catch(() => {}); s.appels.length = 0; return s; };

test("trois erreurs de suite : la quatrième lecture n'atteint plus le serveur et échoue tout de suite", async () => {
  const s = scene();
  for (let i = 0; i < 3; i++) assert.equal(await s.lire(), 503);
  const r = await s.calme.fetch(LECTURE);
  assert.equal(s.appels.length, 3);
  assert.equal(r.ok, false);
  assert.equal((await r.json()).code, "TITAN_PAUSE");
  assert.equal(r.status, 504, "supabase-js recommence trois fois après un 503 : pas après cette réponse");
});

test("deux erreurs, puis une réponse : le compte repart de zéro", async () => {
  const s = scene();
  await s.lire(); await s.lire(); s.etat = 200; await s.lire(); s.etat = 503; await s.lire(); await s.lire();
  s.etat = 200;
  assert.equal(await s.lire(), 200);
  assert.equal(s.appels.length, 6);
});

test("un refus n'est pas une panne : droit manquant, fonction absente ou trop de demandes ne font rien attendre", async () => {
  for (const etat of [400, 401, 404, 409, 429]) {
    const s = scene({ etat });
    for (let i = 0; i < 6; i++) await s.lire();
    assert.equal(s.appels.length, 6, String(etat));
  }
});

test("l'envoi d'une séance, le compte et les écritures passent toujours, même en pleine pause", async () => {
  const s = await enPause();
  const ecritures = [[ENVOI, { method: "POST" }], [`${S}/auth/v1/token?grant_type=refresh_token`, { method: "POST" }], [`${S}/auth/v1/user`, {}], [`${REST}/rpc/titan_update_training_session`, { method: "POST" }],
    [`${REST}/rpc/titan_save_profile_state`, { method: "POST" }], [`${REST}/rpc/titan_block_user`, { method: "POST" }], [`${REST}/sport_goals`, { method: "POST" }], [`${REST}/sport_goals?id=eq.1`, { method: "DELETE" }],
    [`${REST}/rpc/titan_fonction_inconnue`, { method: "POST" }], [`${S}/storage/v1/object/x`, {}], ["https://exemple.org/rest/", {}]];
  for (const [url, init] of ecritures) assert.equal(await s.lire(url, init), 503, url);
  assert.equal(s.appels.length, ecritures.length);
  assert.equal(await s.lire(APERCU, { method: "POST" }), 504, "un écran à relire, lui, attend");
});

test("une écriture réussie dit que le serveur est revenu : les lectures repartent", async () => {
  const s = await enPause();
  s.etat = 200;
  await s.lire(ENVOI, { method: "POST" });
  assert.equal(await s.lire(), 200);
});

test("le délai est tiré au hasard, et s'allonge : 10 à 30 secondes, 30 à 90, puis 90 à 270", async () => {
  for (const [hasard, attentes] of [[0, [10, 30, 90, 90]], [0.5, [20, 60, 180, 180]], [0.999999, [30, 90, 270, 270]]]) {
    const s = await enPause({ hasard });
    for (const [i, a] of attentes.entries()) {
      await s.avancer(a * 1000 - 1000);
      assert.equal(await s.lire(), 504, `hasard ${hasard}, attente ${i + 1} : rien avant ${a} secondes`);
      await s.avancer(1001);
      assert.equal(await s.lire(), 503, `hasard ${hasard} : un essai après ${a} secondes`);
      assert.equal(s.appels.length, i + 1);
    }
  }
});

test("à la fin de l'attente, la page est prévenue une fois ; quand le serveur répond, elle peut tout relire", async () => {
  const s = await enPause();
  await s.lire();
  assert.deepEqual([s.essais, s.retours], [0, 0]);
  await s.avancer(20_001);
  assert.equal(s.essais, 1);
  await s.lire();
  await s.avancer(60_001);
  assert.equal(s.essais, 2);
  s.etat = 200;
  assert.equal(await s.lire(), 200);
  assert.equal(s.retours, 1);
  await s.avancer(3_600_000);
  assert.deepEqual([s.essais, s.retours], [2, 1], "plus rien n'est demandé tout seul");
});

test("une seule lecture essaie : les autres attendent sa réponse, puis partent ou échouent avec elle", async () => {
  const s = await enPause();
  await s.avancer(20_001);
  s.retenir = true;
  let dix = Array.from({ length: 10 }, () => s.lire());
  await new Promise((r) => setImmediate(r));
  assert.equal(s.appels.length, 1);
  s.retenir = false; s.retenus.splice(0).forEach((f) => f());
  assert.deepEqual((await Promise.all(dix)).sort(), [503, ...Array(9).fill(504)]);
  assert.equal(s.appels.length, 1);
  await s.avancer(60_001);
  s.etat = 200; s.retenir = true; dix = Array.from({ length: 10 }, () => s.lire());
  await new Promise((r) => setImmediate(r));
  assert.equal(s.appels.length, 2);
  s.retenir = false; s.retenus.splice(0).forEach((f) => f());
  assert.deepEqual(await Promise.all(dix), Array(10).fill(200));
  assert.equal(s.appels.length, 11);
});

test("un essai sans réponse ne retient pas les autres plus de huit secondes", async () => {
  const s = await enPause();
  await s.avancer(20_001);
  s.etat = "muet";
  void s.lire();
  const suivante = s.lire();
  await new Promise((r) => setImmediate(r));
  await s.avancer(8_001);
  assert.equal(await suivante, 504);
});

test("un geste de la personne vaut un essai, un seul ; le délai suivant ne bouge pas à chaque geste", async () => {
  const s = await enPause();
  s.calme.geste();
  assert.deepEqual([await s.lire(), await s.lire(), await s.lire()], [503, 504, 504]);
  s.calme.geste();
  s.etat = 200;
  assert.equal(await s.lire(), 200);
  // Un geste oublié ne laisse pas passer une lecture automatique bien plus tard.
  const u = await enPause();
  u.calme.geste();
  await u.avancer(5_001);
  assert.equal(await u.lire(), 504);
});

test("la page suivante se souvient de la panne : un essai à l'ouverture, pas quinze", async () => {
  const s = await enPause();
  s.ouvrirPage();
  s.retenir = true;
  const quinze = Array.from({ length: 15 }, () => s.lire());
  await new Promise((r) => setImmediate(r));
  s.retenir = false; s.retenus.splice(0).forEach((f) => f());
  await Promise.all(quinze);
  assert.equal(s.appels.length, 1);
  // Le serveur est revenu : la page suivante n'attend rien.
  s.etat = 200; s.ouvrirPage(); s.appels.length = 0;
  assert.deepEqual(await Promise.all(Array.from({ length: 15 }, () => s.lire())), Array(15).fill(200));
  assert.equal(s.retours, 0, "rien n'avait été refusé sur cette page : rien à relire");
  assert.equal(s.garde, null);
});

test("une page lente à s'ouvrir garde son essai : sa première lecture part, même une minute plus tard", async () => {
  const s = await enPause({ hasard: 0.999999 });
  await s.avancer(30_001); await s.lire(); // deuxième attente : 90 secondes
  s.ouvrirPage(); s.appels.length = 0; s.etat = 200;
  s.calme.geste(); // le navigateur annonce la page (pageshow), la personne touche l'écran : l'essai gardé ne se raccourcit pas
  await s.avancer(60_000);
  assert.equal(await s.lire(), 200);
  assert.equal(s.appels.length, 1);
});

test("une mémoire illisible, trop vieille ou écrite par une horloge fausse ne bloque rien", async () => {
  for (const garde of ["{", "[]", JSON.stringify({ jusqua: 1_000_000 + 86_400_000, pas: 2 }), JSON.stringify({ jusqua: 5, pas: 3 }), JSON.stringify({ jusqua: "demain", pas: "x" })]) {
    const s = scene({ etat: 200, garde });
    assert.deepEqual(await Promise.all([s.lire(), s.lire()]), [200, 200], garde);
  }
  const s = scene();
  s.calme = C.creer({ fetch: async () => new Response("[]"), memoire: { lire: () => { throw new Error("stockage fermé"); }, ecrire: () => { throw new Error("stockage fermé"); } } });
  assert.equal((await s.calme.fetch(LECTURE)).status, 200);
});

test("une coupure d'un instant n'est pas une panne : quinze lectures perdues ensemble ne font rien attendre", async () => {
  const s = scene({ etat: "coupe" });
  await Promise.all(Array.from({ length: 15 }, () => assert.rejects(s.lire(), TypeError)));
  await s.avancer(9_000);
  await assert.rejects(s.lire(), TypeError);
  s.etat = 200;
  assert.equal(await s.lire(), 200);
  // Une réponse remet tout à zéro : la coupure suivante a de nouveau dix secondes.
  s.etat = "coupe";
  await s.avancer(9_000);
  for (let i = 0; i < 5; i++) await assert.rejects(s.lire(), TypeError);
  assert.equal(s.appels.length, 22);
});

test("aucune réponse lisible depuis dix secondes : même attente, mais elle ne s'allonge pas ; hors ligne, rien n'est compté", async () => {
  const s = scene({ etat: "coupe" });
  for (let i = 0; i < 2; i++) await assert.rejects(s.lire(), TypeError);
  await s.avancer(10_000);
  await assert.rejects(s.lire(), TypeError);
  assert.equal(await s.lire(), 504);
  for (let i = 0; i < 3; i++) { await s.avancer(20_001); await assert.rejects(s.lire(), TypeError); }
  assert.equal(s.appels.length, 6, "toujours vingt secondes");
  const h = scene({ etat: "coupe", enLigne: false });
  for (let i = 0; i < 8; i++) { await assert.rejects(h.lire(), TypeError); await h.avancer(5_000); }
  assert.equal(h.appels.length, 8);
});

test("une lecture annulée par la page ne compte pas comme une panne, et rend l'essai", async () => {
  const s = scene({ etat: "annule" });
  for (let i = 0; i < 6; i++) await assert.rejects(s.lire(), { name: "AbortError" });
  assert.equal(s.appels.length, 6);
  const p = await enPause();
  await p.avancer(20_001);
  p.etat = "annule";
  await assert.rejects(p.lire(), { name: "AbortError" });
  p.etat = 200;
  assert.equal(await p.lire(), 200);
});

test("avec le vrai supabase-js : une page entière en panne fait quelques demandes, et l'erreur arrive sans attendre", async () => {
  const s = scene();
  const client = createClient(S, "anon", { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (...a) => s.calme.fetch(...a) } });
  for (let i = 0; i < 3; i++) await client.rpc("titan_social_overview");
  s.appels.length = 0;
  const debut = Date.now();
  const [lecture, rpc, ecriture] = await Promise.all([client.from("profiles").select("*"), client.rpc("titan_feature_flags_v1"), client.rpc("titan_submit_training_session", {})]);
  assert.deepEqual([lecture.error.code, rpc.error.code, ecriture.error.code], ["TITAN_PAUSE", "TITAN_PAUSE", "PGRST001"]);
  assert.deepEqual(s.appels, ["POST /rpc/titan_submit_training_session"]);
  assert.ok(Date.now() - debut < 900, "sans les trois reprises de supabase-js");
});

test("la liste des lectures ne contient aucune action", () => {
  assert.ok(C.LECTURES.length > 40 && new Set(C.LECTURES).size === C.LECTURES.length);
  for (const nom of C.LECTURES) assert.doesNotMatch(nom, /_(save|set|submit|delete|create|report_app|content_report|send|join|leave|claim|act|action|accept|respond|remove|import_activity|import_daily|mark|vote|close|open|start|settle|sync|update|withdraw|purchase|block|unblock|choose|share|cheer|turn)(_|$)/, nom);
});

test("la base vérifie la même liste : sql/tests/300_reads_that_wait.sql", () => {
  const sql = readFileSync(new URL("../sql/tests/300_reads_that_wait.sql", import.meta.url), "utf8");
  assert.deepEqual([...new Set(sql.slice(sql.indexOf("reads text[]"), sql.indexOf("name text; found")).match(/titan_[a-z0-9_]+/g))], C.LECTURES);
});
