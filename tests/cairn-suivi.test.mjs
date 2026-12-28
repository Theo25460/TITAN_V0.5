// F15 : ce qui part du journal vers le cairn (js/app/cairn-suivi.js). Hors ligne, double envoi, refus, autre compte : aucune pierre en trop, aucun chiffre
// sans accord. Le serveur est simulé ici ; ses propres refus sont dans sql/tests/300_shared_cairn.sql.
process.env.TZ = "UTC";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const require = createRequire(import.meta.url);
for (const f of ["core/format", "training-store", "core/effort", "core/sports-catalog", "core/sports", "core/sport-contracts", "core/progression", "sport-insights", "core/repere"]) require(`../js/${f}.js`);
globalThis.TitanSports.ensure();
const K = require("../js/core/cairn.js"), CODE = readFileSync(new URL("../js/app/cairn-suivi.js", import.meta.url), "utf8");
const MOI = "aaaaaaaa-0000-4000-8000-000000000001", CAIRN = "bbbbbbbb-0000-4000-8000-000000000001", LINA = "cccccccc-0000-4000-8000-000000000001";
const jour = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
let suite = 0;
const nage = (n, minutes, o = {}) => { const id = `00000000-0000-4000-8000-${String(++suite).padStart(12, "0")}`; return { id, client_event_id: `c${suite}`, date: n ? `${jour(-n)}T08:00:00Z` : new Date(Date.now() - 60000).toISOString(), sport: "swimming", val: 1, unit: "km", syncStatus: "confirmed", details: { timezone: "UTC", val1: 1, duration: minutes, serverReward: true }, ...o }; };
const vue = (mine = {}, c = {}) => ({ crew: null, cairn: { id: CAIRN, alone: false, startsOn: jour(-20), endsOn: jour(7), over: false, stones: 5, before: [], people: [], mine: { sport: "swimming", measure: "nage", exercise: null, since: jour(-20), word: null, days: [], shows: [], figure: null, ...mine }, ...c } });

/** Une page ouverte avec ce journal. Le serveur garde les séances reçues : la même ne compte jamais deux fois. */
function page(history, { serveur = vue(), refus = null } = {}) {
  const appels = [], range = new Map(), etat = { serveur, refus };
  const client = {
    auth: { getSession: async () => ({ data: { session: { access_token: "jeton", user: { id: w.state.user.id } } }, error: null }) },
    rpc: (nom, params) => ({ setHeader: async () => {
      appels.push([nom, params && JSON.parse(JSON.stringify(params))]);
      if (etat.refus) return { data: null, error: etat.refus };
      if (nom === "titan_cairn_note_v1") {
        const c = etat.serveur.cairn, jours = new Set(c.mine.days), neufs = params.p.logs.map((id) => history.find((l) => l.id === id).date.slice(0, 10)).filter((j) => !jours.has(j));
        etat.serveur = { ...etat.serveur, cairn: { ...c, stones: c.stones + neufs.length, mine: { ...c.mine, days: [...jours, ...neufs].sort(), word: params.p.word || c.mine.word, figure: params.p.figure || c.mine.figure } } };
      }
      return { data: JSON.parse(JSON.stringify(etat.serveur)), error: null };
    } }),
  };
  const w = { state: { user: { id: MOI }, history }, titanClient: client, navigator: { onLine: true }, TitanCairn: K, localStorage: { setItem: (k, v) => range.set(k, v), removeItem: (k) => range.delete(k), getItem: (k) => range.get(k) ?? null } };
  vm.runInNewContext(CODE, { window: w, setTimeout: (f) => setTimeout(f, 5), clearTimeout, Date, JSON, Promise, Boolean, String });
  return { w, S: w.TitanCairnSuivi, appels, range, etat, envois: () => appels.filter(([n]) => n === "titan_cairn_note_v1").map(([, a]) => a.p) };
}
const AVANT = () => [nage(30, 21), nage(26, 20), nage(22, 20.5)];

test("les séances notées partent une fois : la même réponse relue n'envoie plus rien", async () => {
  const p = page([nage(1, 20.1), nage(6, 19.2), ...AVANT()]);
  const neuve = await p.S.envoyer(vue());
  assert.equal(neuve.cairn.stones, 7);
  assert.equal(p.envois().length, 1);
  assert.equal(p.envois()[0].word, "amelioree");
  assert.ok(!("figure" in p.envois()[0]), "aucun chiffre ne part quand personne ne peut le lire");
  assert.doesNotMatch(JSON.stringify(p.envois()), /20\.1|19\.2|2\.01|1\.92/, "ni en clair, ni dans un autre champ");
  assert.equal(await p.S.envoyer(neuve), null);
  assert.equal(p.envois().length, 1);
});

test("deux demandes en même temps ne font qu'un envoi", async () => {
  const p = page([nage(1, 20.1), ...AVANT()]);
  const [a, b] = await Promise.all([p.S.envoyer(vue()), p.S.envoyer(vue())]);
  assert.equal(p.envois().length, 1);
  assert.equal(a, b);
});

test("hors ligne, rien ne part et rien n'est perdu : la pierre se pose au retour du réseau", async () => {
  const p = page([nage(1, 20.1), ...AVANT()]);
  p.w.navigator.onLine = false;
  assert.equal(await p.S.envoyer(vue()), null);
  assert.equal(p.appels.length, 0);
  p.w.navigator.onLine = true;
  assert.equal((await p.S.envoyer(vue())).cairn.stones, 6);
});

test("une séance que le serveur n'a pas encore reçue attend, puis part", async () => {
  const faite = nage(0, 20.1, { syncStatus: "pending", details: { timezone: "UTC", val1: 1, duration: 20.1 } }), p = page([faite, ...AVANT()]);
  assert.equal(await p.S.envoyer(vue()), null);
  assert.equal(p.S.suivi(vue()).bilan.enAttente.length, 1);
  Object.assign(faite, { syncStatus: "confirmed" }); faite.details.serverReward = true;
  assert.equal((await p.S.envoyer(vue())).cairn.stones, 6);
});

test("un refus du serveur ne se répète pas en boucle ; une coupure, si", async () => {
  const p = page([nage(1, 20.1), ...AVANT()], { refus: { code: "P0001", message: "CAIRN_CLOSED" } });
  await p.S.envoyer(vue()); await p.S.envoyer(vue());
  assert.equal(p.envois().length, 1);
  p.S.oublier();
  p.etat.refus = { message: "TypeError: Failed to fetch", code: "" };
  await p.S.envoyer(vue()); await p.S.envoyer(vue());
  assert.equal(p.envois().length, 3, "une panne de réseau se réessaie à la visite suivante");
});

test("quelqu'un peut lire le chiffre : le dernier part, et lui seul ; l'accord retiré, plus rien ne part", async () => {
  const p = page([nage(1, 20.1), nage(6, 19.2), ...AVANT()]);
  await p.S.envoyer(vue({ shows: [LINA] }));
  const [e] = p.envois();
  assert.deepEqual(Object.keys(e.figure).sort(), ["log", "v"]);
  assert.equal(e.figure.v, 2.01);
  p.S.oublier();
  await p.S.envoyer(vue());
  assert.ok(!("figure" in p.envois().at(-1)));
});

test("le compte a changé pendant l'envoi : la réponse de l'autre compte n'est pas rendue", async () => {
  const p = page([nage(1, 20.1), ...AVANT()]), vol = p.S.envoyer(vue());
  p.w.state = { user: { id: "dddddddd-0000-4000-8000-000000000001" }, history: [] };
  assert.equal(await vol, null);
});

test("cet appareil ne retient qu'une date, et seulement tant qu'une pierre peut encore se poser", () => {
  const p = page(AVANT()), cle = `titan_cairn_v1:${MOI}`;
  p.S.retenir(vue());
  assert.deepEqual([...p.range], [[cle, jour(7 + K.REGLES.retardJours + 1)]]);
  p.S.retenir({ cairn: { ...vue().cairn, mine: null } });
  assert.equal(p.range.size, 0, "sans mesure choisie, rien à retenir");
});

test("plusieurs séances confirmées à la suite ne font qu'une lecture", async () => {
  const p = page([nage(1, 20.1), ...AVANT()]);
  p.S.apresSeance(); p.S.apresSeance(); p.S.apresSeance();
  await new Promise((f) => setTimeout(f, 60));
  assert.deepEqual(p.appels.map(([n]) => n), ["titan_cairn_v1", "titan_cairn_note_v1"]);
});
