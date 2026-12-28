// Le hameau vivant (F24) : ses dix états, ses habitants, sa lumière, et ce qui bouge après une séance. Les règles seules, sans page.
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
const require = createRequire(import.meta.url);
globalThis.window = undefined;
for (const f of ["core/format", "training-store", "core/effort", "sport-insights", "core/sports-catalog", "core/sports", "core/progress"]) vm.runInThisContext(readFileSync(new URL(`../js/${f}.js`, import.meta.url), "utf8"));
const S = globalThis.TitanSports;
const H = require("../js/core/hameau.js");

const jour = (n) => { const d = new Date(2026, 0, 1 + n, 12); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
let suite = 0;
const seance = (n, sport = "running", plus = {}) => ({ id: `s${suite++}`, sport, date: `${jour(n)}T10:00:00.000Z`, details: { duration: 45 }, syncStatus: "confirmed", ...plus });
const jours = (n, sport) => Array.from({ length: n }, (_, i) => seance(i, sport));
const now = new Date(2027, 11, 31, 12);
const etat = (logs, o = {}) => H.etat(logs, { now, ...o });
const atlas = (...faits) => ({ regions: { aube: { faits: Object.fromEntries(faits.map((f) => [f, 1])) } }, objets: [] });
const OUVRAGES = ["puits", "salle", "forge", "pont", "refuge", "barque", "tour", "roue", "archive"].map((x) => `ouvrage.${x}`);

test("dix états, de la ruine à la fête, et jamais deux seuils qui se confondent", () => {
  assert.equal(H.STADES.length, 10);
  assert.equal(etat([]).stade, 1);
  for (let i = 1; i < 10; i++) assert.ok(H.STADES[i].points > H.STADES[i - 1].points);
  for (const [i, s] of H.STADES.entries()) assert.equal(etat(jours(s.points)).stade, i + 1, `${s.points} jours`);
});

test("les ouvrages de l'Atlas avancent le village ; sans l'Atlas, il grandit aussi", () => {
  const sans = etat(jours(20)), avec = etat(jours(20), { atlas: atlas(...OUVRAGES) });
  assert.ok(avec.stade > sans.stade);
  assert.equal(etat(jours(H.STADES[9].points), { atlas: null }).stade, 10);
  // Une seconde lecture de la région ne compte pas deux fois le même ouvrage.
  const deux = atlas(...OUVRAGES); deux.regions["aube#2"] = deux.regions.aube;
  assert.equal(etat(jours(20), { atlas: deux }).points, avec.points);
});

test("deux séances le même jour ne valent pas deux jours, une séance refusée ou en attente ne compte pas", () => {
  assert.equal(etat([seance(0), seance(0)]).points, 1);
  assert.equal(etat([seance(0), seance(1, "running", { syncStatus: "pending" }), seance(2, "running", { syncStatus: "error" })]).points, 1);
  assert.equal(etat([seance(0, "running", { syncStatus: "pending" })], { visiteur: true }).points, 1);
});

test("rien ne se dégrade : ni l'absence, ni une séance supprimée, ni un journal incomplet", () => {
  const logs = jours(50), plein = etat(logs), memoire = H.retenir(null, plein);
  assert.equal(etat(logs, { now: new Date(2030, 0, 1) }).stade, plein.stade);
  const apres = etat(logs.slice(0, 5), { memoire });
  assert.equal(apres.stade, plein.stade);
  assert.deepEqual(apres.habitants, plein.habitants);
  assert.equal(etat([], { memoire, entier: false }).stade, plein.stade);
  assert.equal(etat(jours(3), { entier: false }).reste, null, "un journal incomplet n'annonce aucun nombre");
});

test("sur un appareil neuf, l'état n'est connu qu'avec le journal entier : jamais la ruine à la place d'un village bâti", () => {
  assert.equal(etat(jours(3), { entier: false }).connu, false);
  assert.equal(etat([], { entier: false, memoire: "x" }).connu, false, "une mémoire abîmée ne dit rien");
  assert.equal(etat([], { entier: false, memoire: H.retenir(null, etat(jours(50))) }).connu, true, "ce que l'appareil a retenu se montre");
  assert.equal(etat([], { entier: true }).connu, true, "un compte vraiment neuf a sa ruine");
  assert.equal(etat([], { visiteur: true }).connu, true);
});

test("une mémoire abîmée ne casse rien et ne donne rien", () => {
  for (const memoire of ["x", 3, [], { stade: 99, habitants: "tous" }, { stade: -1, habitants: ["inconnu", null] }, { stade: "10" }]) {
    const e = etat([], { memoire });
    assert.equal(e.stade, 1);
    assert.deepEqual(e.habitants, []);
  }
});

test("dix habitants, chacun avec un lien ; le lien fait venir plus tôt, personne n'est jamais hors d'atteinte", () => {
  assert.equal(H.HABITANTS.length, 10);
  assert.deepEqual(H.HABITANTS.filter((h) => h.famille).map((h) => h.famille).sort(), Object.keys(S.FAMILY_LABEL).sort());
  for (const h of H.HABITANTS) assert.ok(Boolean(h.famille) !== Boolean(h.fait), h.id);
  assert.deepEqual(etat([]).habitants, [], "la ruine est vide");
  assert.equal(etat(jours(H.STADES[9].points + 40)).habitants.length, 10, "un seul sport, sans l'Atlas : tous finissent par venir");
  const force = H.HABITANTS.find((h) => h.famille === "force"), sport = S.all().find((s) => s.family === "force").id;
  assert.ok(etat(jours(H.STADES[force.stade - 1].points, sport)).habitants.includes(force.id));
  assert.ok(!etat(jours(H.STADES[force.stade - 1].points)).habitants.includes(force.id));
  const conte = H.HABITANTS.find((h) => h.fait), points = H.STADES[conte.stade - 1].points;
  assert.ok(etat(jours(points), { atlas: atlas(conte.fait) }).habitants.includes(conte.id));
});

test("la lumière suit l'heure et la saison du téléphone, dans les deux hémisphères", () => {
  const l = (m, h, sud = false) => H.lumiere(new Date(2026, m, 15, h), { sud });
  assert.deepEqual(l(0, 12), { saison: "hiver", moment: "jour" });
  assert.deepEqual(l(3, 8), { saison: "printemps", moment: "matin" });
  assert.deepEqual(l(6, 13), { saison: "ete", moment: "jour" });
  assert.deepEqual(l(9, 18), { saison: "automne", moment: "soir" });
  assert.equal(l(0, 18).moment, "nuit", "en hiver il fait nuit à 18 h");
  assert.equal(l(6, 20).moment, "soir", "en été il fait encore jour à 20 h");
  assert.equal(l(6, 2).moment, "nuit");
  assert.equal(l(0, 12, true).saison, "ete");
  for (let m = 0; m < 12; m++) for (let h = 0; h < 24; h++) { const x = l(m, h); assert.ok(H.SAISONS.includes(x.saison) && H.MOMENTS.includes(x.moment)); }
});

test("après une séance, une chose bouge, et une seule", () => {
  const logs = jours(30);
  for (let n = 1; n <= 30; n++) {
    const l = logs.slice(0, n), m = H.mouvement(l.at(-1), l, { now });
    assert.ok(["stade", "habitant", "geste"].includes(m.genre), `séance ${n}`);
    if (m.genre === "stade") assert.equal(m.a, m.de + 1);
    if (m.genre === "geste") assert.ok(H.GESTES.some((g) => g.id === m.id && g.stade <= etat(l).stade));
  }
  const deux = [...logs, seance(29)];
  assert.equal(H.mouvement(deux.at(-1), deux, { now }).genre, "geste", "une seconde séance le même jour se voit aussi");
  // Le même appel redit la même chose : rien n'est tiré au hasard.
  assert.deepEqual(H.mouvement(logs[20], logs, { now }), H.mouvement(logs[20], logs, { now }));
  const attente = [...logs, seance(31, "running", { syncStatus: "pending" })];
  assert.equal(H.mouvement(attente.at(-1), attente, { now }), null);
  assert.equal(H.mouvement(logs.at(-1), logs, { now, entier: false }), null);
});

test("un état déjà montré n'est pas annoncé deux fois", () => {
  const logs = jours(H.STADES[3].points), m = H.mouvement(logs.at(-1), logs, { now });
  assert.equal(m.genre, "stade");
  const memoire = H.retenir(null, etat(logs), { vu: true });
  assert.equal(H.mouvement(logs.at(-1), logs, { now, memoire }).genre, "geste");
});

test("au retour après 60 jours, on est accueilli : rien n'a bougé, rien n'est compté", () => {
  const logs = jours(40), retour = new Date(2026, 0, 40 + 60, 12);
  assert.equal(H.accueil(logs, { now: retour }), "retour");
  assert.equal(H.accueil(logs, { now: new Date(2026, 0, 41, 12) }), "seance");
  assert.equal(H.accueil(logs, { now: new Date(2026, 0, 47, 12) }), "calme");
  assert.equal(H.accueil([], { now }), "calme");
  assert.equal(etat(logs, { now: retour }).stade, etat(logs).stade);
});

test("les décors : un par place, connus, déjà offerts ; le reste est écarté sans rien casser", () => {
  const { village } = etat(jours(200), { village: { nom: "Le Val", decors: { source: "banc", chemin: "banc", nulle: "banc", rive: "chateau" } } });
  assert.deepEqual(village, { nom: "Le Val", decors: { source: "banc", chemin: "banc" } });
  assert.deepEqual(etat([], { village: { nom: 3, decors: [] } }).village, { nom: "", decors: {} });
  const tard = H.DECORS.find((d) => d.stade > 1), place = H.PLACES[0].id;
  assert.deepEqual(etat([], { village: { decors: { [place]: tard.id } } }).village.decors, { [place]: tard.id }, "ce qui a été posé reste, même si l'état baisse sur un autre appareil");
  assert.ok(!etat([]).offerts.includes(tard.id));
});

test("poser et retirer rendent un nouvel objet et refusent ce qui n'est pas encore offert", () => {
  const v = { nom: "", decors: {} }, un = H.poser(v, "source", "banc", 10);
  assert.deepEqual(un.decors, { source: "banc" });
  assert.deepEqual(v.decors, {});
  assert.deepEqual(H.poser(un, "source", "", 10).decors, {});
  assert.equal(H.poser(v, "source", H.DECORS.find((d) => d.stade > 1).id, 1), null);
  assert.equal(H.poser(v, "ailleurs", "banc", 10), null);
});

test("le nom du village : court, lisible, sans code", () => {
  assert.equal(H.nomPropre("  Val   d'Été-2 <b>"), "Val d'Été-2 b");
  assert.equal(H.nomPropre("x".repeat(60)).length, 24);
  assert.equal(H.nomPropre(null), "");
});

test("un habitant se présente d'abord, puis reconnaît son sport, et accueille sans compter après 60 jours", () => {
  const now = new Date(2026, 5, 20, 12);
  const le = (jour, sport) => [seance(0, sport, { date: `${jour}T10:00:00.000Z` })];
  const dit = (id, logs, parles = ["odile", "tomaz"]) => H.parole(id, logs, { now, parles, visiteur: true });
  assert.equal(dit("odile", le("2026-06-20", "running"), null), "arrivee");
  assert.equal(dit("odile", le("2026-06-20", "running")), "sienne");
  assert.equal(dit("tomaz", le("2026-06-20", "running")), "seance");
  assert.equal(dit("odile", le("2026-06-14", "running")), "calme");
  assert.equal(dit("odile", le("2026-04-21", "running")), "retour");
});

test("les couches : le fond, puis les morceaux jusqu'à l'état, jamais au-delà ; une ambiance absente laisse la place à l'été", () => {
  const c = { "ete-jour": { 10: [1, 1, 5, 5], 2: [10, 20, 30, 40], 7: [0, 0, 9, 9] }, "hiver-nuit": { 2: [1, 2, 3, 4] } };
  const noms = (n, l) => H.couches(n, l, c).images.map((x) => x.fichier);
  assert.deepEqual(noms(1, { saison: "ete", moment: "jour" }), ["ete-jour-1"]);
  assert.deepEqual(noms(7, { saison: "ete", moment: "jour" }), ["ete-jour-1", "ete-jour-2", "ete-jour-7"]);
  assert.deepEqual(noms(10, { saison: "ete", moment: "jour" }).at(-1), "ete-jour-10");
  assert.deepEqual([H.couches(3, { saison: "hiver", moment: "nuit" }, c).ambiance, H.couches(3, { saison: "hiver", moment: "nuit" }, c).voile], ["hiver-nuit", ""]);
  assert.deepEqual([H.couches(3, { saison: "ete", moment: "nuit" }, c).ambiance, H.couches(3, { saison: "ete", moment: "nuit" }, c).voile], ["ete-jour", "nuit"]);
  assert.equal(H.couches(3, { saison: "hiver", moment: "soir" }, c).voile, "soir");
  assert.equal(H.couches(3, { saison: "ete", moment: "jour" }, {}), null);
});

test("une image déjà éclairée par le matin ou le soir ne reçoit pas un second voile", () => {
  const c = { "printemps-jour": {}, "ete-jour": {}, "automne-jour": {} }, voile = (saison, moment) => H.couches(3, { saison, moment }, c).voile;
  assert.deepEqual([voile("printemps", "matin"), voile("automne", "soir")], ["", ""]);
  assert.deepEqual([voile("printemps", "soir"), voile("automne", "matin"), voile("ete", "matin"), voile("ete", "soir")], ["soir", "matin", "matin", "soir"]);
});

test("le village d'un appareil à l'autre : ce qui vient d'être arrangé ici gagne, puis part ; sinon c'est celui du compte", () => {
  const ici = { nom: "Val", decors: { rive: "banc" } }, la = { nom: "Haut", decors: { source: "ruche" } }, vide = { nom: "", decors: {} };
  assert.deepEqual(H.accorder(null, null), { village: vide, envoyer: false });
  assert.deepEqual(H.accorder({ village: ici, attend: true }, null), { village: ici, envoyer: false }, "sans l'Atlas, il reste ici");
  assert.deepEqual(H.accorder({ village: ici, attend: true }, { etat: {}, sait: false }), { village: ici, envoyer: false }, "un serveur sans la migration ne reçoit rien");
  assert.deepEqual(H.accorder({ village: ici, attend: true }, { etat: { hameau: la }, sait: true }), { village: ici, envoyer: true });
  assert.deepEqual(H.accorder({ village: ici }, { etat: { hameau: la }, sait: true }), { village: la, envoyer: false }, "arrangé depuis un autre appareil");
  assert.deepEqual(H.accorder({ village: ici }, { etat: {}, sait: true }), { village: ici, envoyer: false });
});

test("l'Atlas garde les mêmes places et les mêmes décors que le hameau, et ses noms", () => {
  const A = require("../js/core/atlas-moteur.js");
  assert.deepEqual(A.HAMEAU, { places: H.PLACES.map((p) => p.id), decors: H.DECORS.map((d) => d.id) });
  assert.equal(A.NOM_MAX, H.NOM_MAX);
  for (const nom of ["  Val   d'Été-2 <b>", "Ça & là", "L’été. 3", "x".repeat(40), "東の村"]) assert.equal(A.nomPropre(H.nomPropre(nom)), H.nomPropre(nom), nom);
});

test("les décors posés : l'objet calculé dans la même lumière que le village, sinon son repère", () => {
  const c = { "ete-jour": { 2: [0, 0, 50, 50], "banc-rive": [70, 80, 10, 8] }, "hiver-jour": { "ruche-rive": [71, 79, 6, 9] } }, jour = { saison: "ete", moment: "jour" };
  const v = { nom: "", decors: { rive: "banc", source: "ruche" } };
  assert.deepEqual(H.poses(v, jour, c), [{ place: "source", decor: "ruche", fichier: null, cadre: null }, { place: "rive", decor: "banc", fichier: "ete-jour-banc-rive", cadre: [70, 80, 10, 8] }]);
  assert.deepEqual(H.poses({ nom: "", decors: { rive: "ruche" } }, { saison: "hiver", moment: "soir" }, c)[0].fichier, "hiver-jour-ruche-rive");
  assert.deepEqual(H.poses(v, jour, {}).map((x) => x.fichier), [null, null]);
  assert.deepEqual(H.couches(10, jour, c).images.map((x) => x.fichier), ["ete-jour-1", "ete-jour-2"], "un décor n'est pas une couche du village");
});

test("les habitants dans l'image : ceux qui vivent ici, du plus loin au plus près ; un habitant caché par un toit reste dans la liste seulement", () => {
  const c = { "ete-jour": { "gens-odile": [48, 60, 3, 9], "gens-tomaz": [60, 50, 3, 7], "gens-perrine": [40, 58, 3, 8] } }, jour = { saison: "ete", moment: "jour" };
  assert.deepEqual(H.presents(["odile", "tomaz", "gil"], jour, 9, c), [{ id: "tomaz", fichier: "ete-jour-gens-tomaz", cadre: [60, 50, 3, 7] }, { id: "odile", fichier: "ete-jour-gens-odile", cadre: [48, 60, 3, 9] }]);
  assert.deepEqual(H.presents(["odile"], jour, 9, {}), []);
});

test("le jour de la fête, chacun prend sa place dans la ronde ; sans ces images, il reste à sa place de tous les jours", () => {
  const c = { "ete-jour": { "gens-odile": [48, 60, 3, 9], "gens-sacha": [47, 55, 3, 8], "fete-odile": [49, 66, 3, 9] } }, jour = { saison: "ete", moment: "jour" };
  assert.deepEqual(H.presents(["odile", "sacha"], jour, 10, c), [{ id: "odile", fichier: "ete-jour-fete-odile", cadre: [49, 66, 3, 9] }]);
  assert.equal(H.presents(["odile", "sacha"], jour, 9, c).length, 2);
  assert.equal(H.presents(["odile"], jour, 10, { "ete-jour": { "gens-odile": [48, 60, 3, 9] } })[0].fichier, "ete-jour-gens-odile");
});

test("après la grande scène, seule la chose montrée est vue : une arrivée du même jour garde son annonce", () => {
  const e = { stade: 5, habitants: ["odile", "tomaz"] }, avant = { stade: 4, habitants: ["odile"], vu: 4, vus: ["odile"] };
  assert.deepEqual(H.apresScene(avant, e, { genre: "stade", de: 4, a: 5, id: "jardin" }), { stade: 5, habitants: ["odile", "tomaz"], vu: 5, vus: ["odile"] });
  assert.deepEqual(H.apresScene(avant, e, { genre: "habitant", id: "tomaz" }), { stade: 5, habitants: ["odile", "tomaz"], vu: 4, vus: ["odile", "tomaz"] });
});
