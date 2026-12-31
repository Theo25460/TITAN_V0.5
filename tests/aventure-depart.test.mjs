// D3 (L5) : l'aventure démarre toute seule, une fois, sans jamais retenir une séance. Le module seul, avec un moteur simulé ;
// les parcours complets sont dans tests/e2e/aventure-depart.e2e.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const code = readFileSync(new URL("../js/app/aventure-depart.js", import.meta.url), "utf8");
const MOI = "compte-1", AUTRE = "compte-2", INVITE = "guest_1";

/** Un serveur pour tous les onglets ; chaque onglet a son relevé. comportement : ce que fait l'appel « start ». */
function monde({ lance = false, xp = 0, comportement = "ok" } = {}) {
  const serveur = { lance, xp, appels: [], comportement }, stock = new Map(), verrous = new Map();
  const locks = { request: (nom, faire) => { const p = (verrous.get(nom) || Promise.resolve()).then(faire, faire); verrous.set(nom, p.catch(() => {})); return p; } };
  const releve = (id) => ({ owner: id, level: 1, xp: serveur.xp, campaigns: [{ id: "aube", chapter: serveur.lance ? 1 : 0 }] });
  const minuteurs = [];
  // tarde : cet onglet reçoit en retard, à « livrer », ce qu'un autre écrit dans le stockage. Le verrou, lui, passe tout de suite.
  const onglet = ({ id = MOI, history = [], pret = true, tarde = false } = {}) => {
    const vu = new Map(stock);
    const w = { state: { user: { id }, history }, navigator: { locks }, localStorage: { getItem: (k) => (tarde ? vu : stock).get(k) ?? null, setItem: (k, v) => { stock.set(k, v); vu.set(k, v); } } };
    w.livrer = () => stock.forEach((v, k) => vu.set(k, v));
    w.TitanAdventure = {
      snapshot: pret ? releve(id) : null, status: pret ? "ready" : "loading",
      async refresh() { serveur.appels.push("lecture"); await null; if (serveur.panne) { this.status = "error"; return; } this.snapshot = releve(w.state.user.id); this.status = "ready"; },
      async action(nom, p) {
        serveur.appels.push(`${nom}:${p.world}:${p.route}`);
        if (serveur.comportement === "echec") throw new Error("Failed to fetch");
        if (serveur.comportement === "muet") return new Promise(() => {});
        if (serveur.comportement === "attend") await new Promise((ok) => { serveur.lacher = ok; });
        if (serveur.lance) throw new Error("ADVENTURE_CONFLICT");
        serveur.lance = true; this.snapshot = releve(id);
      },
    };
    vm.runInNewContext(code, { window: w, setTimeout: (f, n) => minuteurs.push([f, n]) });
    return w;
  };
  const etat = (id = MOI) => JSON.parse(stock.get(`titan_depart_v1:${id}`) || "null")?.etat ?? null;
  const starts = () => serveur.appels.filter((a) => a.startsWith("start"));
  return { serveur, onglet, etat, starts, minuteurs };
}
const tours = async (n = 12) => { for (let i = 0; i < n; i++) await null; };

test("première séance : « start » une fois, La vallée de l'Aube, régularité ; ensuite plus aucun appel", async () => {
  const m = monde(), w = m.onglet();
  assert.equal(await w.TitanDepart.avant(MOI), "parti");
  assert.deepEqual(m.serveur.appels, ["start:aube:rhythm"]);
  assert.equal(m.etat(), "fait");
  assert.equal(await w.TitanDepart.avant(MOI), "deja");
  assert.equal(await m.onglet({ pret: false }).TitanDepart.avant(MOI), "deja");
  assert.equal(m.serveur.appels.length, 1);
});

test("sans relevé frais, il est lu d'abord ; un compte déjà parti n'envoie rien", async () => {
  const m = monde({ lance: true }), w = m.onglet({ pret: false });
  assert.equal(await w.TitanDepart.avant(MOI), "deja");
  assert.deepEqual(m.serveur.appels, ["lecture"]);
  assert.equal(m.etat(), "fait");
});

test("un historique, aventure jamais ouverte : rien à l'envoi, départ à l'ouverture de l'onglet", async () => {
  const m = monde({ xp: 900 }), w = m.onglet({ history: [{ id: "a", syncStatus: "confirmed" }, { id: "b", syncStatus: "pending" }] });
  assert.equal(await w.TitanDepart.avant(MOI), "plus-tard");
  assert.deepEqual(m.serveur.appels, []);
  assert.equal(await w.TitanDepart.ouverture(MOI), "parti");
  assert.deepEqual(m.starts(), ["start:aube:rhythm"]);
  // Les séances ne sont pas encore arrivées dans la page : le serveur dit que ce compte a déjà une histoire.
  const n = monde({ xp: 900 }), neuf = n.onglet({ history: [{ id: "b", syncStatus: "pending" }] });
  assert.equal(await neuf.TitanDepart.avant(MOI), "plus-tard");
  assert.deepEqual(n.serveur.appels, []);
  // Une personne sans compte suit la même règle.
  const g = monde(), invite = g.onglet({ id: INVITE, history: [{ id: "a", syncStatus: "local" }] });
  assert.equal(await invite.TitanDepart.avant(INVITE), "plus-tard");
  assert.equal(await invite.TitanDepart.ouverture(INVITE), "parti");
});

test("départ refusé : l'appelant reprend la main, le départ est refait à l'envoi suivant", async () => {
  const m = monde({ comportement: "echec" }), w = m.onglet();
  assert.equal(await w.TitanDepart.avant(MOI), "echec");
  assert.equal(m.etat(), "a-refaire");
  m.serveur.comportement = "ok";
  w.state.history = [{ id: "a", syncStatus: "confirmed" }]; m.serveur.xp = 200; w.TitanAdventure.snapshot.xp = 200;
  assert.equal(await w.TitanDepart.avant(MOI), "parti");
  assert.equal(m.starts().length, 2);
});

test("départ sans réponse : six secondes au plus, et le départ reste à refaire", async () => {
  const m = monde({ comportement: "muet" }), w = m.onglet(), rendu = w.TitanDepart.avant(MOI);
  await tours();
  assert.deepEqual(m.minuteurs.map(([, n]) => n), [6000]);
  m.minuteurs[0][0]();
  assert.equal(await rendu, "lent");
  assert.equal(m.etat(), "a-refaire");
});

test("relevé illisible : aucun départ à l'aveugle", async () => {
  const m = monde(); m.serveur.panne = true;
  const w = m.onglet({ pret: false });
  assert.equal(await w.TitanDepart.avant(MOI), "echec");
  assert.deepEqual(m.starts(), []);
  assert.equal(m.etat(), "a-refaire");
});

test("changement de compte pendant l'attente : aucun départ, ni pour l'un ni pour l'autre", async () => {
  const m = monde(), w = m.onglet({ pret: false }), rendu = w.TitanDepart.avant(MOI);
  w.state.user.id = AUTRE;
  assert.equal(await rendu, "indisponible");
  assert.deepEqual(m.starts(), []);
  assert.equal(m.etat(MOI), null);
  assert.equal(m.etat(AUTRE), null);
});

test("deux onglets : un seul « start » ; un autre appareil parti avant nous n'est pas une erreur", async () => {
  const m = monde({ comportement: "attend" }), un = m.onglet(), deux = m.onglet();
  const a = un.TitanDepart.ouverture(MOI), b = deux.TitanDepart.ouverture(MOI);
  await tours();
  m.serveur.lacher();
  assert.equal(await a, "parti");
  assert.equal(await b, "deja", "le second relève la carte déjà ouverte");
  assert.equal(m.starts().length, 1);
  assert.equal(m.serveur.lance, true);
  assert.equal(m.etat(), "fait");
  assert.equal(deux.TitanAdventure.snapshot.campaigns[0].chapter, 1);
  // Un autre appareil : le serveur refuse le doublon, le relevé suivant montre la carte ouverte.
  const n = monde(), w = n.onglet(); n.serveur.lance = true;
  assert.equal(await w.TitanDepart.ouverture(MOI), "parti");
  assert.deepEqual(n.serveur.appels, ["start:aube:rhythm", "lecture"]);
  assert.equal(n.etat(), "fait");
});

test("deux onglets : le tour arrive avant la note de l'autre ; elle est attendue, un seul « start »", async () => {
  const m = monde({ comportement: "attend" }), un = m.onglet(), deux = m.onglet({ tarde: true });
  const a = un.TitanDepart.ouverture(MOI), b = deux.TitanDepart.ouverture(MOI);
  await tours();
  deux.livrer(); // la note « à refaire », écrite avant l'appel, a tout le temps de l'appel pour arriver
  m.serveur.lacher();
  assert.equal(await a, "parti");
  await tours();
  assert.equal(m.starts().length, 1, "le second a le tour, pas encore la note : il n'envoie rien");
  assert.equal(m.minuteurs.length, 1);
  deux.livrer();
  m.minuteurs.shift()[0]();
  assert.equal(await b, "deja");
  assert.deepEqual(m.serveur.appels, ["start:aube:rhythm", "lecture"]);
  assert.equal(m.etat(), "fait");
  assert.equal(m.minuteurs.length, 0);
});

test("deux onglets : l'autre a échoué ; après un quart de seconde au plus, celui-ci part, puis n'attend plus sa propre note", async () => {
  const m = monde({ comportement: "echec" }), un = m.onglet(), deux = m.onglet();
  assert.equal(await un.TitanDepart.ouverture(MOI), "echec");
  const b = deux.TitanDepart.ouverture(MOI);
  let attente = 0;
  for (await tours(); m.minuteurs.length; await tours()) { const [suite, n] = m.minuteurs.shift(); attente += n; suite(); }
  assert.equal(await b, "echec");
  assert.ok(attente > 0 && attente <= 250, `${attente} ms`);
  assert.deepEqual(m.serveur.appels, ["start:aube:rhythm", "start:aube:rhythm"], "aucune lecture de plus pendant une panne");
  m.serveur.comportement = "ok";
  assert.equal(await deux.TitanDepart.ouverture(MOI), "parti");
  assert.equal(m.minuteurs.length, 0);
});

test("village ouvert : l'ancienne Aventure ne part plus, ni à l'envoi ni à l'ouverture, et rien n'est noté", async () => {
  const m = monde(), w = m.onglet();
  w.titanFlags = { enabled: (cle) => cle === "screens.village" };
  assert.equal(await w.TitanDepart.avant(MOI), "village");
  assert.deepEqual(m.serveur.appels, []);
  assert.equal(m.etat(), null);
});
