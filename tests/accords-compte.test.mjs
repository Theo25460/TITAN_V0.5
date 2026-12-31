// Mission R7 : aucune donnée de santé ne quitte l'appareil sans un accord enregistré sur le compte (js/app/accords-compte.js, js/main.js,
// js/app/sessions.js). Le navigateur, le compte et le serveur sont simulés : rien ne quitte cette machine.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const A = createRequire(import.meta.url)("../js/core/accords.js");
const MOI = "00000000-0000-4000-8000-000000000001", ESSAI = "guest_123";

/** Une page : son compte, ce qu'elle garde, et la réponse que donnera la personne. */
function page({ id = MOI, meta = {}, tranche = null, cree = "2026-01-02T00:00:00Z", reponse = null, reseau = true, chemin = "/training" } = {}) {
  const stock = new Map(), ecrits = [], questions = [], allers = [], messages = [];
  const user = { id, created_at: cree, user_metadata: { ...meta } };
  if (!id.startsWith("guest_")) stock.set("titan_supabase_auth_v1", JSON.stringify({ access_token: "synthetique", user }));
  const w = {
    state: { user: { id } }, navigator: { onLine: reseau }, console, setTimeout, clearTimeout, TypeError, CustomEvent: class { constructor(t) { this.type = t; } },
    localStorage: { getItem: (k) => stock.get(k) ?? null, setItem: (k, v) => stock.set(k, String(v)), removeItem: (k) => stock.delete(k) },
    document: { readyState: "complete", addEventListener() {} }, dispatchEvent() {},
    location: { pathname: chemin, search: "", hash: "", replace: (v) => allers.push(v) },
    TitanUI: { texte: (c) => c, ecrire: (x) => x, message: (m) => messages.push(m.texte), choisir: async (q) => { questions.push(q); return tranche; }, demander: async (q) => { questions.push(q); return reponse; } },
    titanClient: { auth: { updateUser: async ({ data }) => {
      if (!w.navigator.onLine) return { data: {}, error: { message: "Failed to fetch" } };
      ecrits.push(data); Object.assign(user.user_metadata, data);
      stock.set("titan_supabase_auth_v1", JSON.stringify({ access_token: "synthetique", user }));
      return { data: { user: { ...user, user_metadata: { ...user.user_metadata } } }, error: null };
    } } },
  };
  w.window = w; w.globalThis = w;
  vm.createContext(w);
  for (const f of ["js/core/accords.js", "js/app/accords-compte.js"]) vm.runInContext(lire(f), w, { filename: f });
  return { w, C: w.TitanAccordsCompte, stock, ecrits, questions, allers, messages, user, session: () => ({ access_token: "synthetique", user: { id, user_metadata: { ...user.user_metadata } } }), repond: (v) => { reponse = v; } };
}
const seance = () => ({ client_event_id: "e1", extras: { avg_hr: 151, pain_after: 3, cadence: 170 } });
const ADULTE = { age_band: "15+" }, ACCORD = { health_consent: { granted: true, at: "2026-12-01T00:00:00.000Z", version: 1 } };
const propre = (x) => JSON.parse(JSON.stringify(x));

test("sans réponse, la séance part sans ses données de santé", async () => {
  const p = page();
  assert.deepEqual(propre(await p.C.pourEnvoi(seance(), p.session())), { client_event_id: "e1", extras: { cadence: 170 } });
  assert.deepEqual(p.ecrits, []);
  assert.deepEqual(p.questions, [], "un envoi en arrière-plan ne pose aucune question");
});

test("la question se pose une fois ; l'accord est écrit sur le compte avec sa date, puis la séance part entière", async () => {
  const p = page({ meta: ADULTE, reponse: true });
  assert.equal(await p.C.demanderSante(), true);
  assert.equal(p.questions.length, 1);
  assert.equal(p.ecrits[0].health_consent.granted, true);
  assert.ok(Date.now() - Date.parse(p.ecrits[0].health_consent.at) < 5000);
  assert.equal(await p.C.demanderSante(), true);
  assert.equal(p.questions.length, 1, "une réponse donnée n'est pas redemandée");
  assert.deepEqual(propre(await p.C.pourEnvoi(seance(), p.session())), seance());
});

test("N7 : l'accord retiré fait aussi sortir le cœur des sorties lues par le laboratoire, même quand il n'est pas ouvert", async () => {
  const p = page({ meta: { health_consent: { granted: true, at: "2026-12-01T00:00:00.000Z", version: 1 } } }), cle = `titan_labo_traces_v1:${MOI}`;
  p.stock.set(cle, JSON.stringify({ r: { s1: { v: 1, metres: 9000, coeur: { fc: 150 } }, s2: { v: 1, metres: 5000 } }, sans: { s3: 4 } }));
  p.stock.set("titan_labo_traces_v1:autre", JSON.stringify({ r: { s1: { coeur: { fc: 140 } } } }));
  await p.C.repondreSante(false);
  assert.deepEqual(JSON.parse(p.stock.get(cle)), { r: { s1: { v: 1, metres: 9000 }, s2: { v: 1, metres: 5000 } }, sans: { s3: 4 } });
  assert.match(p.stock.get("titan_labo_traces_v1:autre"), /coeur/, "un autre compte garde les siennes");
});

test("un refus garde sa date et ne laisse partir aucune valeur ; fermer la question n'écrit rien", async () => {
  const p = page({ meta: ADULTE, reponse: false });
  assert.equal(await p.C.demanderSante(), false);
  assert.equal(p.ecrits[0].health_consent.granted, false);
  assert.equal(A.porteSante(await p.C.pourEnvoi(seance(), p.session())), false);
  const q = page({ meta: ADULTE, reponse: null });
  assert.equal(await q.C.demanderSante(), null);
  assert.deepEqual(q.ecrits, []);
  assert.equal(q.stock.has(`titan_accords_v1:${MOI}`), false);
});

test("sans âge déclaré : l'âge d'abord, puis l'accord ; fermer n'écrit rien", async () => {
  const p = page({ tranche: "15+", reponse: true });
  assert.equal(p.C.droitSante(), "age");
  assert.equal(await p.C.demanderSante(), true);
  assert.deepEqual(p.questions.map((q) => q.titre), ["accords.age.dabord", "accords.sante.titre"]);
  assert.deepEqual(p.ecrits.map((e) => Object.keys(e)[0]), ["age_band", "health_consent"]);
  assert.equal(p.C.peutNoter(), true);
  const q = page({ meta: ACCORD, tranche: "15+" });
  assert.equal(q.C.peutNoter(), false, "un ancien accord ne suffit pas sans l'âge");
  assert.equal(await q.C.demanderSante(), true);
  assert.equal(q.questions.length, 1, "l'accord déjà donné n'est pas redemandé");
  const r = page({ reponse: true });
  assert.equal(await r.C.demanderSante(), null);
  assert.deepEqual(r.ecrits, []);
  const s = page({ tranche: "15+", reseau: false });
  assert.equal(await s.C.demanderSante(), null);
  assert.deepEqual(s.messages, ["accords.age.echec"]);
});

test("avant 15 ans : rien de nouveau ne se note, l'accord n'est jamais demandé, et ce qui est déjà noté part encore", async () => {
  const p = page({ tranche: "13-14", reponse: true });
  assert.equal(await p.C.demanderSante(), false);
  assert.deepEqual([p.questions.length, p.messages], [1, ["accords.sante.quinze"]]);
  assert.equal(p.ecrits.some((e) => "health_consent" in e), false);
  const q = page({ meta: { age_band: "13-14", ...ACCORD } });
  assert.deepEqual([q.C.accordee(), q.C.droitSante(), q.C.peutNoter()], [true, "non", false]);
  assert.deepEqual(propre(await q.C.pourEnvoi(seance(), q.session())), seance());
  const e = page({ id: ESSAI, reponse: true }), n = page({ meta: { age_band: "13-14" } });
  assert.equal(await e.C.demanderSante(), true, "sans compte, rien ne quitte l'appareil");
  n.stock.set("titan_guest_device_id_v1", ESSAI);
  n.stock.set(`titan_accords_v1:${ESSAI}`, e.stock.get(`titan_accords_v1:${ESSAI}`));
  await n.C.reprendre(MOI);
  assert.equal(n.C.accordee(), false, "l'accord de l'essai ne suit pas avant 15 ans");
});

test("hors ligne : l'accord attend sur l'appareil, et la séance attend l'accord", async () => {
  const p = page({ meta: ADULTE, reponse: true, reseau: false });
  assert.equal(await p.C.demanderSante(), true);
  assert.deepEqual(p.ecrits, []);
  await assert.rejects(p.C.pourEnvoi(seance(), p.session()), (e) => e.name === "TypeError", "une panne de réseau, jamais un refus : la séance repartira");
  p.w.navigator.onLine = true;
  assert.deepEqual(propre(await p.C.pourEnvoi(seance(), p.session())), seance());
  assert.equal(p.ecrits.length, 1, "l'accord est écrit avant l'envoi");
  assert.equal(p.stock.has(`titan_accords_v1:${MOI}`), false);
});

test("un retrait fait hors ligne vaut tout de suite, même si le compte dit encore oui", async () => {
  const p = page({ meta: A.repondreSante(true, Date.now() - 60000), reseau: false });
  assert.equal(p.C.accordee(), true);
  await p.C.repondreSante(false);
  assert.equal(p.C.accordee(), false);
  assert.equal(A.porteSante(await p.C.pourEnvoi(seance(), p.session())), false);
});

test("la réponse d'un essai sans compte reste sur l'appareil, puis suit ses séances dans le compte", async () => {
  const e = page({ id: ESSAI, reponse: true });
  assert.equal(await e.C.demanderSante(), true);
  assert.deepEqual(e.ecrits, []);
  const p = page();
  p.stock.set("titan_guest_device_id_v1", ESSAI);
  p.stock.set(`titan_accords_v1:${ESSAI}`, e.stock.get(`titan_accords_v1:${ESSAI}`));
  await p.C.reprendre(MOI);
  assert.deepEqual(propre(await p.C.pourEnvoi(seance(), p.session())), seance());
  assert.equal(p.ecrits.length, 1);
  const deja = page({ meta: A.repondreSante(false) });
  deja.stock.set("titan_guest_device_id_v1", ESSAI);
  deja.stock.set(`titan_accords_v1:${ESSAI}`, e.stock.get(`titan_accords_v1:${ESSAI}`));
  await deja.C.reprendre(MOI);
  assert.equal(deja.C.accordee(), false, "un refus écrit sur le compte n'est pas remplacé");
});

test("la correction d'une séance suit la même règle", async () => {
  const p = page();
  assert.deepEqual(propre(await p.C.patchPourEnvoi({ note: "x", extras: { avg_hr: 140 } }, p.session())), { note: "x" });
  assert.deepEqual(propre(await p.C.patchPourEnvoi({ extras: { avg_hr: null } }, p.session())), { extras: { avg_hr: null } });
});

test("le point de la semaine part après l'accord, jamais sans lui", async () => {
  await assert.rejects(page().C.exiger(), /HEALTH_CONSENT_REQUIRED/);
  const p = page({ meta: ADULTE, reponse: true, reseau: false });
  await p.C.demanderSante();
  await assert.rejects(p.C.exiger(), (e) => e.name === "TypeError");
  p.w.navigator.onLine = true;
  await p.C.exiger();
  assert.equal(p.ecrits.length, 1);
  assert.match(lire("js/app/coach-tools.js"), /TitanAccordsCompte\.exiger\(\)\.then\(\(\) => C\.rpc\([^\n]*"titan_coach_checkin_v1"/);
});

test("un compte neuf sans âge répond d'abord ; un compte ancien, un essai ou un téléphone hors ligne continuent", () => {
  assert.deepEqual(page({ cree: "2026-12-28T00:00:00Z" }).allers, ["/login?age=1&next=%2Ftraining"]);
  assert.deepEqual(page({ cree: "2026-12-28T00:00:00Z", meta: A.declarerAge("15+") }).allers, []);
  assert.deepEqual(page().allers, []);
  assert.deepEqual(page({ id: ESSAI }).allers, []);
  assert.deepEqual(page({ cree: "2026-12-28T00:00:00Z", reseau: false }).allers, []);
});

test("les deux envois du site passent par cette règle, sur toutes les pages qui envoient", () => {
  const main = lire("js/main.js"), corps = main.slice(main.indexOf("async function submitTrainingSessionToCloud"), main.indexOf("titanDiscardRefusedSessions"));
  assert.match(corps, /TitanAccordsCompte\.pourEnvoi\(details,session\)/);
  assert.match(corps, /p_details:details/);
  assert.equal(corps.match(/"\(\?:([a-z_|]+)\)":/)?.[1], A.CHAMPS_SANTE.join("|"), "les mêmes champs que js/core/accords.js");
  assert.doesNotMatch(corps, /p_details:payload\.details/);
  assert.match(lire("js/app/sessions.js"), /p_patch: envoi \}/);
  const envois = ["js", "js/app", "js/core"].flatMap((d) => readdirSync(new URL(`../${d}`, import.meta.url)).filter((f) => f.endsWith(".js")).map((f) => `${d}/${f}`))
    .filter((f) => /(?:rpc\/|rpc\(")titan_(?:submit|update)_training_session/.test(lire(f)));
  assert.deepEqual(envois, ["js/main.js", "js/app/sessions.js"], "un nouvel envoi passe par la même règle");
  for (const f of readdirSync(new URL("..", import.meta.url)).filter((x) => x.endsWith(".html"))) {
    const html = lire(f);
    if (!html.includes("/js/main.js")) continue;
    const regle = html.indexOf("/js/core/accords.js"), compte = html.indexOf("/js/app/accords-compte.js");
    assert.ok(regle > 0 && regle < html.indexOf("/js/main.js") && compte > regle, `${f} charge la règle avant l'envoi`);
  }
});

test("l'inscription refuse de partir sans âge, et l'écrit avec les conditions acceptées", () => {
  const auth = lire("js/app/auth.js");
  assert.match(auth, /if \(!fd\.get\("age"\)\) return invalidField\("age"/);
  assert.match(auth, /declarerAge\(String\(fd\.get\("age"\)\)\), \.\.\.window\.TitanAccords\.accepterConditions\(\)/);
  const champ = lire("login.html").match(/<template id="age-champ">([\s\S]*?)<\/template>/)[1];
  assert.deepEqual([...champ.matchAll(/value="([^"]+)"/g)].map((m) => m[1]), [...A.TRANCHES]);
  assert.doesNotMatch(champ, /checked/, "aucune réponse n'est choisie d'avance");
  assert.match(champ, new RegExp(`à partir de ${A.AGE_MIN} ans[\\s\\S]*Avant ${A.AGE_PUBLICITE} ans, demande l’accord d’un parent`));
  assert.match(auth, /ageObligatoire\(session\.user\)\) return demanderAge\(/, "le retour de Google pose la question");
});
