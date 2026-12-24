// L8 (section 5, Planning : « Une séance proposée par un coach porte son portrait »). Un cas par essai : la ligne déjà là, sa ligne à elle,
// à accepter, déjà faite, passée, et tout ce qui efface la mémoire de l'appareil. Aucun mot libre du coach n'y entre.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const require = createRequire(import.meta.url), ROOT = new URL("..", import.meta.url).pathname;
const boite = new Map(), ecoutes = {};
globalThis.localStorage = new Proxy({ getItem: (k) => (boite.has(k) ? boite.get(k) : null), setItem: (k, v) => boite.set(k, String(v)), removeItem: (k) => boite.delete(k) },
  { ownKeys: () => [...boite.keys()], getOwnPropertyDescriptor: (_c, k) => (boite.has(k) ? { enumerable: true, configurable: true, value: boite.get(k) } : undefined) });
globalThis.sessionStorage = { clear() {} };
globalThis.titanIcon = (n) => `<svg data-i="${n}"></svg>`;
globalThis.window = globalThis;
globalThis.addEventListener = (nom, f) => (ecoutes[nom] ||= []).push(f);
const annoncer = (nom) => (ecoutes[nom] || []).forEach((f) => f());
require("../js/textes/fr.js");
Object.assign(globalThis.TitanUI = globalThis.TitanUI || {}, require("../js/ui/base.js"), require("../js/ui/commandes.js"));
for (const f of ["core/sports-catalog", "core/sports", "training-store"]) vm.runInThisContext(readFileSync(`${ROOT}js/${f}.js`, "utf8"));
globalThis.TitanFormat = require("../js/core/format.js");
globalThis.TitanEffort = require("../js/core/effort.js");
globalThis.TitanProgress = require("../js/core/progress.js");
globalThis.TitanWeekPlan = require("../js/core/week-plan.js");
globalThis.TitanPrevision = require("../js/core/prevision.js");
TitanSports.ensure();
globalThis.TitanNouvelle = require("../js/app/nouvelle-seance.js");
globalThis.TitanObjectif = require("../js/app/objectif.js");
globalThis.TitanPrevoir = require("../js/app/prevoir-seance.js");
const M = require("../js/app/coach-memoire.js"), V = require("../js/app/planning.js");
let compte = "u1";
globalThis.TitanData = { owner: () => compte };

const W = TitanWeekPlan, AUJ = TitanFormat.dateKey(new Date()), LUNDI = W.addDays(AUJ, 1); // sept jours à venir
const DEMAIN = LUNDI, NOM = "Hélène Marchetti", LIEN = { id: "l1", coach_name: NOM };
const jour = (plus = {}, k = DEMAIN) => ({ jour: k, index: 0, aujourdhui: false, passe: false, faites: [], prevues: [], ...plus });
const prevue = (plus = {}) => ({ id: `${LUNDI}/0`, jour: DEMAIN, sport: "running", minutes: 45, km: null, note: "Footing", titre: "Footing", etat: "avenir", candidats: [], ...plus });
const du = (plus = {}) => ({ id: "t1", title: "Côtes courtes", sport: "running", status: "accepted", planned_date: DEMAIN, instructions: "PRIVÉ 6 x 1 min", ...plus });
const retenir = (...taches) => M.retenir("u1", { liens: [LIEN], seances: { l1: taches } });
const semaine = (j) => V.joursHtml({ jours: [j] });
const lignes = (h) => [...h.matchAll(/class="lig pl-seance/g)].length, portraits = (h) => [...h.matchAll(/class="av pl-coach"/g)].length;
beforeEach(() => { boite.clear(); compte = "u1"; });

test("acceptée et déjà dans la semaine type ou le programme : le portrait va sur cette ligne, aucune seconde ligne", () => {
  retenir(du());
  const h = semaine(jour({ prevues: [prevue()] }));
  assert.equal(lignes(h), 1);
  assert.match(h, /data-seance="[^"]+"[\s\S]*Footing[\s\S]*pl-coach" aria-hidden="true">H<[\s\S]*proposée par Hélène Marchetti/);
  assert.doesNotMatch(h, /Côtes courtes/);
});
test("deux lignes du même sport : le portrait va sur celle qui porte le titre du coach", () => {
  retenir(du());
  const h = semaine(jour({ prevues: [prevue(), prevue({ id: `${LUNDI}/1`, note: "Côtes courtes", titre: "Côtes courtes" })] }));
  assert.equal(portraits(h), 1);
  assert.ok(h.indexOf("pl-coach") > h.indexOf("Côtes courtes"), "sur la seconde ligne");
});
test("acceptée sans ligne prévue : elle a la sienne, qui mène à Mon coach", () => {
  retenir(du());
  const h = semaine(jour());
  assert.equal(lignes(h), 1); assert.equal(portraits(h), 1);
  assert.match(h, /href="\/coaching" data-du-coach="accepted"[\s\S]*Côtes courtes[\s\S]*Acceptée/);
  assert.doesNotMatch(h, /Repos/);
});
test("proposée : « À accepter » sur sa propre ligne, même un jour où ce sport est prévu", () => {
  retenir(du({ status: "proposed" }));
  const h = semaine(jour({ prevues: [prevue()] }));
  assert.equal(lignes(h), 2); assert.equal(portraits(h), 1);
  assert.match(h, /data-du-coach="proposed"[\s\S]*À accepter/);
});
test("acceptée et le sport est fait : la ligne faite suffit", () => {
  retenir(du());
  const h = semaine(jour({ faites: [{ log: { id: "a", client_event_id: "a", sport: "running", unit: "km", val: 8, date: `${DEMAIN}T09:00:00Z`, details: { duration: 45 } }, prevue: "" }] }));
  assert.equal(lignes(h), 1); assert.equal(portraits(h), 0);
});
test("refusée, annulée, faite ou passée : rien ne se montre", () => {
  retenir(du({ id: "a", status: "declined" }), du({ id: "b", status: "cancelled" }), du({ id: "c", status: "completed" }), du({ id: "d", planned_date: W.addDays(AUJ, -1) }));
  assert.equal(portraits(semaine(jour())), 0);
  retenir(du());
  assert.equal(portraits(semaine(jour({ passe: true }))), 0, "un jour passé");
});
test("le mois : la puce porte le portrait, la petite case le dit", () => {
  retenir(du());
  const m = { mois: DEMAIN.slice(0, 7), semaines: [[jour()]] };
  assert.match(V.moisHtml(m, { today: AUJ, large: true }), /class="pl-puce prevue" href="\/coaching"[\s\S]*Côtes courtes[\s\S]*pl-coach[\s\S]*proposée par Hélène Marchetti/);
  assert.match(V.moisHtml(m, { today: AUJ, large: false }), /aria-label="[^"]*[Cc]ourse à pied prévue"/);
});
test("aucun mot libre du coach n'entre dans l'appareil : ni consigne, ni message", () => {
  retenir(du({ note: "PRIVÉ", history: [{ note: "PRIVÉ" }] }));
  assert.doesNotMatch([...boite.values()].join(), /PRIVÉ/);
  assert.deepEqual(Object.keys(JSON.parse([...boite.values()][0]).seances[0]).sort(), ["etat", "jour", "lien", "sport", "titre"]);
});
test("arrêt du suivi, autre compte, déconnexion et « Vider le cache » effacent la mémoire", () => {
  retenir(du());
  M.retenir("u1", { liens: [] });
  assert.equal(portraits(semaine(jour())), 0, "suivi arrêté");
  retenir(du());
  globalThis.titanAccountTransition = { owner: "u2" }; compte = "u2"; annoncer("titan:account-changing");
  assert.equal([...boite.keys()].filter((k) => k.startsWith("titan_mon_coach")).length, 0, "changement de compte");
  compte = "u1"; retenir(du());
  globalThis.titanAccountTransition = { owner: null }; globalThis.state = { user: { id: "guest_x" } }; annoncer("titan:account-changed");
  assert.equal([...boite.keys()].filter((k) => k.startsWith("titan_mon_coach")).length, 0, "déconnexion");
  compte = "u1"; retenir(du());
  globalThis.titanSafeClearCache();
  assert.equal([...boite.keys()].filter((k) => k.startsWith("titan_mon_coach")).length, 0, "vider le cache");
});
