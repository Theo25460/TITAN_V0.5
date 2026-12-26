// N2 : les modèles vivent d'abord sur l'appareil. Rien ne se perd sans réseau, rien ne part deux fois, rien ne passe d'un compte à l'autre.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
globalThis.TitanStructure = require("../js/core/structure.js");
globalThis.TitanModeles = require("../js/core/modeles.js");
const memoire = new Map();
globalThis.localStorage = { getItem: (k) => memoire.get(k) ?? null, setItem: (k, v) => { if (globalThis.pleine) throw new Error("quota"); memoire.set(k, String(v)); }, removeItem: (k) => memoire.delete(k) };
globalThis.CustomEvent = globalThis.CustomEvent || class { constructor(type) { this.type = type; } };
const B = require("../js/app/bibliotheque.js");

const ID = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, A = ID(901), C = ID(902);
const structure = { v: 1, parts: [{ sport: "running", plan: { km: 8 } }] };
const poser = (n, title = `Modèle ${n}`) => ({ do: "template", id: ID(n), title, structure });
let appels = [], serveur = null, messages = [];
function compte(id, { drapeau = true, enLigne = true } = {}) {
  memoire.clear(); appels = []; messages = [];
  globalThis.pleine = false;
  globalThis.state = { user: { id } };
  globalThis.titanFlags = { enabled: () => drapeau };
  Object.defineProperty(globalThis, "navigator", { value: { onLine: enLigne }, configurable: true, writable: true });
  globalThis.titanClient = { rpc: async (nom, args) => { appels.push([nom, args?.p_ops?.map((o) => o.title || o.id)]); return serveur(nom, args); } };
  globalThis.TitanUI = { texte: (cle, v) => `${cle} ${v?.nom || ""}`, message: ({ texte }) => messages.push(texte) };
}
/** Un compte sur le serveur : il garde les opérations et rend toute la bibliothèque. */
function compteSimule({ refuse = [], deja = 0 } = {}) {
  const templates = Array.from({ length: deja }, (_, n) => ({ id: ID(500 + n), title: `Du compte ${n}`, structure }));
  return (nom, args) => {
    for (const { do: quoi, at: _, ...m } of args?.p_ops || []) { if (refuse.includes(m.id)) continue; const i = templates.findIndex((x) => x.id === m.id); if (i >= 0) templates.splice(i, 1); if (quoi === "template") templates.unshift(m); }
    const library = { v: 1, templates: [...templates], exercises: [], limits: { templates: 5, exercises: 100 } };
    return { data: args ? { refused: (args.p_ops || []).filter((o) => refuse.includes(o.id)).map((o) => ({ id: o.id, code: "FULL" })), library } : library, error: null };
  };
}

test("un modèle se voit tout de suite, part une fois, et n'attend plus", async () => {
  compte(A); serveur = compteSimule();
  assert.equal(B.changer(poser(1)), null);
  assert.equal(B.etat().templates[0].title, "Modèle 1");
  assert.ok(B.enAttente(ID(1)));
  await B.accorder();
  assert.ok(!B.enAttente(ID(1)));
  assert.deepEqual(appels.filter(([n]) => n.endsWith("save_v1")).length, 1);
  await B.accorder();
  assert.equal(appels.filter(([n]) => n.endsWith("save_v1")).length, 1, "rien ne repart");
});

test("sans réseau, puis avec un serveur qui ne connaît pas les modèles : tout reste sur l'appareil", async () => {
  compte(A, { enLigne: false }); serveur = compteSimule();
  B.changer(poser(1)); B.changer(poser(2));
  await B.accorder();
  assert.deepEqual([appels.length, B.etat().templates.length, B.etat().attente.length], [0, 2, 2]);
  navigator.onLine = true;
  serveur = () => ({ data: null, error: { code: "PGRST202" } });
  await B.accorder();
  assert.deepEqual([B.etat().templates.length, B.etat().attente.length], [2, 2]);
  serveur = compteSimule();
  await B.accorder();
  assert.deepEqual([B.etat().templates.length, B.etat().attente.length], [2, 0]);
});

test("le réseau revient pendant un envoi qui échoue : le modèle repart tout de suite, une seule fois de plus", async () => {
  for (const reparee of [true, false]) {
    compte(A);
    let echouer;
    serveur = () => new Promise((_, non) => { echouer = () => non(new TypeError("Failed to fetch")); });
    B.changer(poser(1));
    const suite = B.accorder({ retour: true });
    serveur = reparee ? compteSimule() : () => { throw new TypeError("Failed to fetch"); };
    echouer();
    await suite;
    assert.deepEqual([appels.length, B.etat().attente.length], reparee ? [2, 0] : [2, 1]);
  }
});

test("drapeau fermé : aucun appel", async () => {
  compte(A, { drapeau: false }); serveur = compteSimule();
  await B.accorder({ relire: true });
  assert.equal(appels.length, 0);
});

test("un visiteur garde ses modèles ici, sans file d'attente ni appel", async () => {
  compte("guest_1"); serveur = compteSimule();
  assert.equal(B.changer(poser(1)), null);
  await B.accorder();
  assert.deepEqual([B.etat().templates.length, B.etat().attente.length, appels.length], [1, 0, 0]);
});

test("la limite de l'offre se dit avant l'envoi ; TITAN+ en a vingt", () => {
  compte(A, { enLigne: false }); serveur = compteSimule();
  for (let n = 1; n <= 5; n++) assert.equal(B.changer(poser(n)), null);
  assert.equal(B.changer(poser(6)), "plein");
  globalThis.titanIsElite = () => true;
  memoire.set(`${B.DEBUT}${A}`, JSON.stringify({ ...B.etat(), v: 1 }) + " ");
  assert.equal(B.changer(poser(6)), null);
  delete globalThis.titanIsElite;
});

test("un modèle refusé par le compte se dit, et la réponse d'un ancien compte ne s'écrit pas dans le nouveau", async () => {
  compte(A); serveur = compteSimule({ refuse: [ID(1)], deja: 5 });
  B.changer(poser(1, "Bas du corps"));
  await B.accorder();
  assert.deepEqual([B.etat().templates[0].title, B.etat().templates.length, B.etat().attente.length], ["Bas du corps", 6, 0], "il reste sur l'appareil");
  assert.ok(B.enAttente(ID(1)));
  assert.match(messages[0], /comptePlein Bas du corps/);
  await B.accorder({ relire: true });
  assert.deepEqual([messages.length, B.etat().templates.length], [1, 6], "dit une fois, gardé ensuite");

  compte(A);
  let suite; const attendre = new Promise((ok) => { suite = ok; }), simule = compteSimule();
  serveur = async (...a) => { await attendre; return simule(...a); };
  B.changer(poser(2));
  const envoi = B.accorder();
  globalThis.state = { user: { id: C } };
  suite();
  await envoi;
  assert.equal(memoire.get(`${B.DEBUT}${C}`), undefined);
  assert.equal(B.etat().templates.length, 0);
  assert.equal(JSON.parse(memoire.get(`${B.DEBUT}${A}`)).attente.length, 1, "il repartira avec son compte");
});

test("un changement fait pendant que le compte se relit part aussitôt après", async () => {
  compte(A); const simule = compteSimule();
  let suite; const attendre = new Promise((ok) => { suite = ok; });
  serveur = async (nom, args) => { if (!args) await attendre; return simule(nom, args); };
  const lecture = B.accorder({ relire: true });
  await Promise.resolve();
  B.changer(poser(1));
  assert.ok(B.enAttente(ID(1)));
  suite();
  await lecture;
  assert.ok(!B.enAttente(ID(1)));
  assert.equal(B.etat().templates.length, 1);
});

test("supprimer puis annuler remet le modèle, même quand TITAN+ est fini", async () => {
  compte(A); serveur = compteSimule(); globalThis.titanIsElite = () => true;
  for (let n = 1; n <= 7; n++) assert.equal(B.changer(poser(n)), null);
  globalThis.titanIsElite = () => false;
  await B.accorder({ relire: true });
  const la = B.modele(ID(2));
  B.changer({ do: "template_remove", id: ID(2) });
  assert.equal(B.changer({ do: "template", ...la }), "plein");
  assert.equal(B.changer({ do: "template", ...la }, { retour: true }), null);
  assert.equal(B.etat().templates.length, 7);
  delete globalThis.titanIsElite;
});

test("un appareil plein le dit au lieu de faire croire que c'est gardé", () => {
  compte(A, { enLigne: false }); serveur = compteSimule();
  globalThis.pleine = true;
  assert.equal(B.changer(poser(1)), "appareil");
  assert.equal(B.etat().templates.length, 0);
});

test("« Réunir » : les modèles du visiteur suivent dans le compte, une seule fois, et sa copie ne bouge pas", async () => {
  compte("guest_1", { enLigne: false }); serveur = compteSimule();
  B.changer(poser(1)); B.changer(poser(2));
  B.changer({ do: "exercise", id: ID(50), name: "Presse du club", kind: "weighted" });
  const copie = memoire.get(`${B.DEBUT}guest_1`);
  assert.equal(B.reprendre("guest_1"), 0, "un visiteur ne reprend rien");
  globalThis.state = { user: { id: A } };
  assert.equal(B.reprendre("guest_1"), 3);
  assert.deepEqual([B.etat().templates.length, B.etat().exercises.length, B.etat().attente.length], [2, 1, 3]);
  assert.equal(B.reprendre("guest_1"), 0, "déjà là");
  assert.equal(memoire.get(`${B.DEBUT}guest_1`), copie);
  assert.equal(B.reprendre(C), 0, "jamais depuis un autre compte");
});
