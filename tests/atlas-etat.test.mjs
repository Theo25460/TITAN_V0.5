// L'Atlas du site et son compte : l'action s'affiche tout de suite, part dans l'ordre, attend hors ligne, et un refus se rattrape seul.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const FICHIERS = ["js/core/atlas-moteur.js", "js/core/atlas-aube.js", "js/core/atlas-passage.js", "js/core/atlas-partie.js", "js/app/atlas-etat.js"].map((f) => new vm.Script(readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), { filename: f }));
const pur = (x) => JSON.parse(JSON.stringify(x)); // les objets viennent d'un autre contexte
const COMPTE = "11111111-1111-4111-8111-111111111111", VISITEUR = "guest_1700000000000", JOUR = "2026-12-24", LUNDI = "2026-12-21";
const seance = (jour, minutes = 30) => ({ id: jour, date: `${jour}T10:00:00.000Z`, created_at: `${jour}T10:00:00.000Z`, minutes });

/** Une page, avec son appareil et, si demandé, un compte qui applique les vraies règles. */
function page({ id = COMPTE, appareil = {}, seances = [], drapeau = true, serveur = null, attente = [] } = {}) {
  const evenements = new EventTarget(), appels = [], vus = [], srv = { panne: "", refus: {}, ...serveur };
  const disque = new Map(Object.entries(appareil));
  const w = {
    console, JSON, Math, Date, setTimeout: (f, n) => setTimeout(f, n).unref(), clearTimeout, CustomEvent, Event, structuredClone,
    crypto: { randomUUID: () => crypto.randomUUID() },
    addEventListener: evenements.addEventListener.bind(evenements), dispatchEvent: (e) => { if (e.type === "titan:atlas-updated") vus.push(e.detail); return evenements.dispatchEvent(e); },
    localStorage: { getItem: (k) => disque.get(k) ?? null, setItem: (k, v) => { if (srv.plein) throw new Error("QuotaExceededError"); disque.set(k, String(v)); } },
    state: { user: { id }, history: seances }, TitanQueue: { list: () => attente }, titanAccountTransition: { epoch: 1, active: false }, titanFlags: { enabled: (k, d) => (k === "screens.atlas" ? drapeau : d) },
    TitanFormat: { dateKey: () => JOUR }, TitanTraining: { counted: (l) => !l.archived_at, dayOf: (l) => l.date.slice(0, 10) }, TitanProgress: { minutesOf: (l) => ({ minutes: l.minutes }) },
  };
  w.window = w; w.globalThis = w;
  const ctx = vm.createContext(w);
  for (const f of FICHIERS) f.runInContext(ctx);
  const A = w.TitanAtlas, pack = w.TitanAtlasAube;
  srv.etat ||= { state: { ...A.nouveau(pack), elan: srv.elan ?? 12 }, journal: [] };
  const reponse = () => ({ data: pur({ version: 1, opened: LUNDI, weeks: { [LUNDI]: 12 }, ...(srv.sansPassage ? {} : { passage: srv.passage || null }), ...srv.etat }), error: null });
  w.titanClient = {
    auth: { getSession: async () => ({ data: { session: { access_token: "jeton", user: { id: w.state.user.id } } } }) },
    rpc: (nom, p) => ({ setHeader: async (h, v) => {
      appels.push(nom === "titan_atlas_v1" ? "lire" : nom === "titan_atlas_passage_v1" ? "passage" : pur(p.p_action).v);
      assert.equal(v, "Bearer jeton");
      if (srv.panne) throw new TypeError("Failed to fetch");
      if (srv.absente) return { data: null, error: { code: "PGRST202", message: "Could not find the function" } };
      if (nom === "titan_atlas_v1") { srv.ouvert = p.p_opened; return reponse(); }
      if (nom === "titan_atlas_passage_v1") {
        if (srv.refus.passage) return { data: null, error: { code: "22023", message: srv.refus.passage } };
        const relu = w.TitanAtlasPassage.relu({ mondes: pur(p.p_mondes) });
        srv.etat = { ...srv.etat, state: w.TitanAtlasPassage.poser(pack, srv.etat.state, relu) }; srv.passage = { le: JOUR, ...pur(relu) };
        return reponse();
      }
      if (srv.illisible) return { data: {}, error: null };
      assert.match(p.p_action_id, /^[0-9a-f-]{36}$/);
      if (srv.refus[p.p_action.v]) return { data: null, error: { code: "22023", message: srv.refus[p.p_action.v] } };
      try {
        const r = A.agir(pack, srv.etat.state, p.p_action);
        srv.etat = { state: r.etat, journal: r.note ? [{ ...r.note, le: JOUR, n: -r.cout }, ...srv.etat.journal] : srv.etat.journal };
        return reponse();
      } catch (e) { return { data: null, error: { code: "22023", message: e.code } }; }
    } }),
  };
  return { w, E: w.TitanAtlasEtat, srv, appels, vus, disque, envoyer: (nom) => evenements.dispatchEvent(new Event(nom)) };
}
const calme = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((ok) => setTimeout(ok, 1)); };

test("drapeau fermé, ou serveur qui ne connaît pas l'Atlas : l'Aventure garde son écran", async () => {
  assert.equal(page({ drapeau: false }).E.ouvert(), false);
  const { E } = page({ serveur: { absente: true } });
  assert.equal(E.ouvert(), true);
  await E.relire();
  assert.equal(E.ouvert(), false); assert.equal(E.vue(), null); assert.equal(E.statut(), "ferme");
});

test("sans compte : l'Atlas naît avec l'Élan des jours actifs, se joue sans réseau, et une séance de plus rapporte la suite", async () => {
  const f = page({ id: VISITEUR, seances: [seance("2026-12-21"), seance("2026-12-22"), seance("2026-12-23", 5)] });
  assert.equal(f.E.vue(), null);
  await f.E.relire();
  assert.equal(f.E.vue().etat.elan, 10, "un jour de cinq minutes ne compte pas");
  assert.deepEqual(pur(f.E.semaine()), { jours: 2, prochain: 2 });
  f.E.agir({ v: "allumer" });
  const apres = f.E.vue().etat.elan;
  assert.ok(apres < 10);
  f.w.state.history.push(seance(JOUR));
  f.envoyer("titan:history-updated");
  await calme();
  assert.equal(f.E.vue().etat.elan, apres + 2);
  assert.deepEqual(f.appels, [], "aucun appel au serveur");
  assert.throws(() => f.E.agir({ v: "allumer" }), (e) => e.code === "ATLAS_DEJA");
});

test("sans compte et sans place sur l'appareil : l'écran le sait", async () => {
  const f = page({ id: VISITEUR, serveur: { plein: true } });
  await f.E.relire();
  assert.equal(f.E.statut(), "appareil"); assert.equal(f.E.vue(), null);
});

test("avec un compte : l'action s'affiche avant la réponse, puis part dans l'ordre", async () => {
  const f = page();
  await f.E.relire();
  assert.equal(f.E.vue().etat.elan, 12);
  f.E.agir({ v: "allumer" });
  assert.equal(f.E.vue().attend, 1, "affichée sans attendre");
  f.E.agir({ v: "voyager", chemin: "hameau~pont" });
  assert.equal(f.E.vue().etat.regions.aube.lieu, "pont");
  await calme();
  assert.deepEqual(f.appels, ["lire", "allumer", "voyager"]);
  assert.equal(f.E.vue().attend, 0); assert.equal(f.E.statut(), "pret");
  assert.deepEqual(pur(f.E.vue().etat), pur(f.srv.etat.state));
  assert.deepEqual(pur(f.E.vue().journal).map((x) => x.t), ["vu", "balise"]);
});

test("hors ligne : les actions attendent, survivent à la page, et partent au retour du réseau", async () => {
  const f = page();
  await f.E.relire();
  f.srv.panne = "oui";
  f.E.agir({ v: "allumer" }); f.E.agir({ v: "voyager", chemin: "hameau~pont" });
  await calme();
  assert.equal(f.E.statut(), "attend"); assert.equal(f.E.vue().attend, 2);
  const g = page({ appareil: Object.fromEntries(f.disque) });
  assert.equal(g.E.vue().etat.regions.aube.lieu, "pont", "la page suivante montre la même carte");
  g.envoyer("online");
  await calme();
  assert.deepEqual(g.appels, ["allumer", "voyager"]);
  assert.equal(g.E.vue().attend, 0);
});

test("un refus : l'action et ce qui en dépend disparaissent, l'Élan revient, l'écran est prévenu une fois", async () => {
  const f = page({ serveur: { elan: 12 } });
  await f.E.relire();
  // Un autre appareil a tout dépensé entre-temps.
  f.srv.etat.state = { ...f.srv.etat.state, elan: 0 };
  f.E.agir({ v: "allumer" }); f.E.agir({ v: "voyager", chemin: "hameau~pont" }); f.E.agir({ v: "equiper", nom: "Lou" });
  await calme(10);
  assert.deepEqual(f.appels, ["lire", "allumer", "lire", "equiper"]);
  assert.equal(f.E.vue().etat.elan, 0); assert.equal(f.E.vue().etat.perso.nom, "Lou"); assert.equal(f.E.vue().attend, 0);
  assert.equal(f.vus.filter((x) => x.annule).length, 1);
});

test("un compte créé sur cet appareil reprend la partie du visiteur, seulement si ses séances l'ont suivi", async () => {
  const v = page({ id: VISITEUR, seances: [seance("2026-12-21"), seance("2026-12-22")] });
  await v.E.relire();
  v.E.agir({ v: "allumer" }); v.E.agir({ v: "voyager", chemin: "hameau~pont" });
  const garde = { ...Object.fromEntries(v.disque), titan_guest_device_id_v1: VISITEUR };
  const sans = page({ appareil: garde });
  await sans.E.relire();
  assert.deepEqual(sans.appels, ["lire"]); assert.equal(sans.E.vue().etat.regions.aube.lieu, "hameau");
  const avec = page({ appareil: { ...garde, titan_guest_imported_v1: JSON.stringify({ account: COMPTE, ids: [] }) } });
  await avec.E.relire();
  await calme();
  assert.deepEqual(avec.appels, ["lire", "allumer", "voyager"]);
  assert.equal(avec.srv.etat.state.regions.aube.lieu, "pont");
});

test("la partie du visiteur : le compte compte les mêmes semaines, et elle suit aussi quand l'Atlas a été ouvert avant la reprise des séances", async () => {
  const v = page({ id: VISITEUR, seances: [seance("2026-12-21")] });
  await v.E.relire();
  v.E.agir({ v: "allumer" });
  const garde = { ...Object.fromEntries(v.disque), titan_guest_device_id_v1: VISITEUR }, repris = JSON.stringify({ account: COMPTE, ids: ["a"] });
  const direct = page({ appareil: { ...garde, titan_guest_imported_v1: repris } });
  await direct.E.relire(); await calme();
  assert.equal(direct.srv.ouvert, JOUR, "le compte sait quel jour le visiteur a ouvert l'Atlas");
  // L'Atlas du compte est ouvert d'abord, sans rien y faire ; les séances suivent ensuite, puis attendent d'être confirmées.
  const attente = [], f = page({ appareil: garde, attente });
  await f.E.relire(); await calme();
  assert.deepEqual(f.appels, ["lire"]); assert.equal(f.srv.ouvert, undefined);
  f.disque.set("titan_guest_imported_v1", repris);
  attente.push({ status: "pending", payload: { details: { client_event_id: "a" } } });
  f.envoyer("titan:history-updated"); await calme();
  assert.deepEqual(f.appels, ["lire", "lire"], "sans ses séances, les gestes seraient refusés un à un");
  attente.length = 0;
  f.envoyer("titan:history-updated"); await calme();
  assert.deepEqual(f.appels, ["lire", "lire", "lire", "allumer"]);
  // Une seule fois, même si rien n'avait pu être rejoué.
  const g = page({ appareil: garde, serveur: { elan: 0 } });
  await g.E.relire();
  g.disque.set("titan_guest_imported_v1", repris);
  await g.E.relire(); await calme();
  const n = g.appels.filter((x) => x === "allumer").length;
  await g.E.relire(); await calme();
  assert.deepEqual([n, g.appels.filter((x) => x === "allumer").length, g.E.vue().attend], [1, 1, 0]);
});

test("une réponse illisible n'est pas un refus : le geste attend et repart", async () => {
  const f = page();
  await f.E.relire();
  f.srv.illisible = true;
  f.E.agir({ v: "allumer" }); await calme();
  assert.equal(f.E.vue().attend, 1); assert.equal(f.E.statut(), "attend");
  assert.equal(f.vus.filter((x) => x.annule).length, 0);
  f.srv.illisible = false;
  f.envoyer("online"); await calme();
  assert.equal(f.E.vue().attend, 0); assert.equal(f.srv.etat.journal.length, 1);
});

test("une séance confirmée pendant un envoi : le compte est relu juste après", async () => {
  const f = page();
  await f.E.relire();
  f.E.agir({ v: "allumer" }); f.E.agir({ v: "voyager", chemin: "hameau~pont" });
  f.envoyer("titan:history-updated"); await calme(10);
  assert.deepEqual(f.appels, ["lire", "allumer", "voyager", "lire"]);
});

test("un compte sur un appareil plein joue quand même : la réponse reste en mémoire", async () => {
  const f = page({ serveur: { plein: true } });
  await f.E.relire();
  f.E.agir({ v: "allumer" }); await calme();
  assert.equal(f.E.vue().attend, 0); assert.deepEqual(f.appels, ["lire", "allumer"]);
  assert.equal(f.srv.etat.journal.length, 1);
  f.w.titanAccountTransition = { epoch: 2, active: true };
  f.envoyer("titan:account-changing");
  f.w.titanAccountTransition = { epoch: 2, active: false };
  assert.equal(f.E.vue(), null, "et part avec le changement de compte");
});

test("pendant un changement de compte, rien ne s'affiche ni ne se joue", async () => {
  const f = page();
  await f.E.relire();
  f.w.titanAccountTransition = { epoch: 2, active: true };
  f.envoyer("titan:account-changing");
  assert.equal(f.E.vue(), null);
  assert.throws(() => f.E.agir({ v: "allumer" }), /AUTH_REQUIRED/);
});

/* ---------------------------------------------------------------- N6 : ce qui vient de l'ancienne Aventure */
const ancienne = (chapter, jours = 0) => JSON.stringify({ campaigns: [{ id: "aube", chapter, target: [1, 2, 2, 2, 3, 2, 3, 3, 3][chapter - 1], evidence: { days: jours, effort: 0 } }], rewards: Array.from({ length: Math.max(0, chapter - 1) }, (_, i) => ({ world: "aube", chapter: i + 1, earned_at: "2026-11-02T10:00:00Z" })) });
const allumees = (f) => Object.keys(f.E.vue().etat.regions.aube.faits).filter((k) => k.startsWith("balise.")).length;

test("un serveur sans la reprise : l'Atlas reste fermé, l'ancienne Aventure garde son écran et rien n'est gardé", async () => {
  const f = page({ serveur: { sansPassage: true }, appareil: { [`titan_adventure_v1:${COMPTE}`]: ancienne(4) } });
  await f.E.relire();
  assert.deepEqual([f.E.ouvert(), f.E.vue(), f.E.statut(), f.disque.has(`titan_atlas_v1:${COMPTE}`)], [false, null, "ferme", false]);
});

test("un compte : ce qui est repris se dit une fois, puis plus, même après avoir rouvert la page", async () => {
  const passage = { le: JOUR, elan: 6, mondes: { aube: { n: 3, dates: [] } } };
  const f = page({ serveur: { passage } });
  assert.equal(f.E.passage(), null, "rien à dire avant la réponse");
  await f.E.relire();
  assert.deepEqual(pur(f.E.passage()), passage);
  f.E.passageLu();
  assert.equal(f.E.passage(), null);
  assert.deepEqual(pur(f.E.vue().passage), passage, "l'histoire le garde");
  await f.E.relire();
  assert.equal(f.E.passage(), null, "relire le compte ne le redit pas");
  const encore = page({ appareil: Object.fromEntries(f.disque), serveur: { passage } });
  await encore.E.relire();
  assert.equal(encore.E.passage(), null);
  const autre = page({ serveur: { passage: { ...passage, vu: true } } });
  await autre.E.relire();
  assert.equal(autre.E.passage(), null, "déjà lu sur un autre appareil : la personne a joué depuis");
  const rien = page();
  await rien.E.relire();
  assert.equal(rien.E.passage(), null, "rien à reprendre, rien à dire");
});

test("sans compte : l'ancienne Aventure de l'appareil est reprise une fois, et son enregistrement n'est pas touché", async () => {
  const cle = `titan_adventure_v1:${VISITEUR}`, f = page({ id: VISITEUR, appareil: { [cle]: ancienne(4, 1) } });
  await f.E.relire();
  assert.deepEqual([allumees(f), f.E.vue().etat.elan, f.E.passage().mondes.aube.dates.length], [3, 6, 3]);
  f.E.passageLu();
  f.E.agir({ v: "voyager", chemin: "hameau~pont" });
  await f.E.relire();
  assert.deepEqual([f.E.vue().etat.elan, f.E.passage(), f.disque.get(cle)], [6, null, ancienne(4, 1)]);
  // Le drapeau s'est refermé, la personne a continué l'ancienne Aventure, puis il s'est rouvert.
  f.disque.set(cle, ancienne(6, 1));
  await f.E.relire();
  assert.deepEqual([allumees(f), f.E.vue().etat.elan, f.E.vue().etat.regions.aube.lieu], [5, 6, "pont"]);
});

test("sans compte : une partie d'Atlas commencée avant la reprise la reçoit aussi", async () => {
  const f = page({ id: VISITEUR });
  await f.E.relire();
  const cle = `titan_atlas_v1:${VISITEUR}`, p = JSON.parse(f.disque.get(cle));
  delete p.base.passage;
  const g = page({ id: VISITEUR, appareil: { [cle]: JSON.stringify(p), [`titan_adventure_v1:${VISITEUR}`]: ancienne(3) } });
  await g.E.relire();
  assert.equal(allumees(g), 2);
});

test("le compte créé sur cet appareil reçoit les balises du visiteur avant ses gestes, sans redire l'écran", async () => {
  const v = page({ id: VISITEUR, appareil: { [`titan_adventure_v1:${VISITEUR}`]: ancienne(4, 1) } });
  await v.E.relire();
  v.E.passageLu();
  v.E.agir({ v: "voyager", chemin: "hameau~pont" }); v.E.agir({ v: "voyager", chemin: "pont~halte" });
  const suivi = { titan_guest_device_id_v1: VISITEUR, titan_guest_imported_v1: JSON.stringify({ account: COMPTE, ids: [] }) };
  const f = page({ appareil: { ...Object.fromEntries(v.disque), ...suivi }, serveur: { elan: 0 } });
  await f.E.relire(); await calme();
  assert.deepEqual(f.appels, ["lire", "passage", "voyager", "voyager"]);
  assert.deepEqual([allumees(f), f.E.vue().etat.regions.aube.lieu, f.E.vue().attend, f.E.passage()], [3, "halte", 0, null]);
  // Coupure pendant la reprise : elle attend, puis part dans le même ordre.
  const g = page({ appareil: { ...Object.fromEntries(v.disque), ...suivi }, serveur: { elan: 0 } }), rpc = g.w.titanClient.rpc;
  g.w.titanClient.rpc = (nom, p) => (nom === "titan_atlas_passage_v1" && !g.repris ? { setHeader: async () => { g.repris = true; throw new TypeError("Failed to fetch"); } } : rpc(nom, p));
  await g.E.relire(); await calme();
  assert.equal(g.E.vue().attend, 3);
  assert.equal(allumees(g), 3, "elles se voient déjà");
  await g.E.relire(); await calme();
  assert.deepEqual([g.appels.slice(-3), g.E.vue().attend, allumees(g)], [["passage", "voyager", "voyager"], 0, 3]);
});

test("un compte créé avant l'ouverture de l'Atlas retrouve les balises laissées sans compte sur cet appareil", async () => {
  const f = page({ appareil: { [`titan_adventure_v1:${VISITEUR}`]: ancienne(6), titan_guest_device_id_v1: VISITEUR, titan_guest_imported_v1: JSON.stringify({ account: COMPTE, ids: [] }) } });
  await f.E.relire(); await calme();
  assert.deepEqual([f.appels, allumees(f)], [["lire", "passage"], 5]);
  assert.equal(f.E.passage().mondes.aube.n, 5, "la personne ne l'a jamais lu : l'écran le dit");
  await f.E.relire(); await calme();
  assert.deepEqual(f.appels, ["lire", "passage", "lire"], "une seule fois");
});

test("hors ligne, un compte jamais lu sur cet appareil garde son ancienne Aventure, jusqu'au retour du réseau", async () => {
  const f = page({ appareil: { [`titan_adventure_v1:${COMPTE}`]: ancienne(4) }, serveur: { panne: "réseau" } });
  await f.E.relire();
  assert.deepEqual([f.E.ouvert(), f.E.statut()], [false, "erreur"]);
  f.srv.panne = "";
  f.envoyer("online"); await calme();
  assert.deepEqual([f.E.ouvert(), f.E.statut()], [true, "pret"]);
  f.srv.panne = "réseau";
  await f.E.relire();
  assert.equal(f.E.ouvert(), true, "une fois lu ici, l'Atlas se joue sans réseau");
  const neuf = page({ serveur: { panne: "réseau" } });
  await neuf.E.relire();
  assert.deepEqual([neuf.E.ouvert(), neuf.E.statut()], [true, "erreur"], "sans ancienne Aventure, l'écran dit qu'il faut le réseau");
});
