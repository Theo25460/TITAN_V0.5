// F25 : le carnet de trouvailles. Une journée active, une trouvaille ; la condition annoncée est toujours exacte ; rien ne se perd, rien ne se tire
// au sort, et la collection entière se fait avec un seul sport.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
globalThis.window = undefined;
for (const f of ["core/format", "training-store", "core/effort", "sport-insights", "core/sports-catalog", "core/sports", "core/progress", "core/career"]) vm.runInThisContext(read(`js/${f}.js`));
const C = require("../js/core/trouvailles.js");

const MAINTENANT = new Date("2026-12-20T20:00:00Z");
const jourIl = (n) => new Date(MAINTENANT.getTime() - n * 86400000 - 3600000).toISOString();
let n = 0;
const seance = (date, sport = "running", champs = {}, details = { duration: 40 }) => ({ id: `s${++n}`, client_event_id: `e${n}`, sport, date, unit: "min", val: 40, syncStatus: "confirmed", details, ...champs });
/** Un jour actif par sport donné, tous les jours, le dernier aujourd'hui. */
const journal = (sports, ecart = 1) => sports.map((s, i) => seance(jourIl((sports.length - 1 - i) * ecart), s));
const fois = (k, sport = "running") => Array(k).fill(sport);
const etat = (logs, o = {}) => C.etat(logs, { now: MAINTENANT, ...o });
const page = (e, id) => e.pages.find((p) => p.id === id);
const eues = (e) => e.pages.flatMap((p) => p.trouvailles.filter((t) => t.eue).map((t) => t.id));
/** Un sport pour chaque milieu. */
const SPORT = { chemin: "running", clairiere: "yoga", rive: "swimming", pre: "football", cretes: "hiking", forge: "muscu_gym", place: "ballet", ruines: "judo" };
const COMPLET = C.PAGES.flatMap((p) => p.trouvailles).length;

/** Une journée de plus, demain, dans ce sport ; toutes les dates reculent d'un jour. */
const demain = (logs, sport) => [...logs.map((l) => ({ ...l, date: new Date(Date.parse(l.date) - 86400000).toISOString() })), seance(jourIl(0), sport)];

test("Huit milieux, dix trouvailles chacun, aucun nom deux fois", () => {
  assert.equal(C.PAGES.length, 8);
  for (const p of C.PAGES) {
    assert.equal(p.trouvailles.length, 10, p.id);
    assert.equal(p.trouvailles.filter((t) => t.condition).length, 2, `${p.id} : deux demandent de la variété`);
  }
  assert.equal(new Set(C.PAGES.flatMap((p) => p.trouvailles.map((t) => t.id))).size, COMPLET);
  assert.equal(COMPLET, 80);
});

test("Chaque sport du catalogue ouvre un milieu, et chaque milieu a ses sports", () => {
  const ids = new Set(C.PAGES.map((p) => p.id)), vus = new Set();
  for (const { id } of TitanSports.all()) { const m = C.milieuDe(id); assert.ok(ids.has(m), `${id} → ${m}`); vus.add(m); }
  assert.deepEqual([...vus].sort(), [...ids].sort());
  for (const [m, s] of Object.entries(SPORT)) assert.equal(C.milieuDe(s), m, s);
  for (const [s, m] of [["trail", "cretes"], ["climbing", "cretes"], ["open_water_swimming", "rive"], ["kayak", "rive"], ["water_polo", "rive"], ["walking", "chemin"], ["cycling", "chemin"], ["handbike", "chemin"],
    ["wheelchair_basketball", "pre"], ["tennis", "pre"], ["boxing", "ruines"], ["pilates", "clairiere"], ["archery", "place"], ["street_workout", "forge"], ["sport_inconnu", "chemin"]]) assert.equal(C.milieuDe(s), m, s);
});

test("La première journée active donne une trouvaille, puis chaque journée aussi, jusqu'à ce que la page soit pleine", () => {
  assert.equal(eues(etat([])).length, 0);
  for (let k = 1; k <= 8; k++) {
    const e = etat(journal(fois(k)));
    assert.deepEqual(eues(e).filter((id) => !C.trouvaille(id).condition), C.PAGES.find((p) => p.id === "chemin").trouvailles.filter((t) => !t.condition).slice(0, k).map((t) => t.id));
  }
});

test("Le sport du jour ouvre son milieu", () => {
  for (const [m, sport] of Object.entries(SPORT)) {
    const e = etat([seance(jourIl(0), sport)]);
    assert.deepEqual(e.pages.filter((p) => p.eues).map((p) => p.id), [m], sport);
  }
});

test("Une trouvaille par jour, jamais deux pour en faire plus : la séance qui rend la journée active choisit le milieu", () => {
  const matin = "2026-12-18T08:00:00Z", soir = "2026-12-18T18:00:00Z";
  const un = etat([seance(matin, "swimming")]), deux = etat([seance(matin, "swimming"), seance(soir, "yoga"), seance(soir, "running", {}, { duration: 300 })]);
  const simples = (e, id) => page(e, id).trouvailles.filter((t) => t.eue && !t.condition).length;
  assert.equal(simples(deux, "rive"), 1);
  assert.equal(simples(deux, "clairiere") + simples(deux, "chemin"), 0);
  assert.equal(un.jours, deux.jours);
  // cinq minutes de marche ne font pas une journée ; la natation qui suit, si
  assert.equal(simples(etat([seance(matin, "walking", { val: 5 }, { duration: 5 }), seance(soir, "swimming")]), "rive"), 1);
  assert.equal(etat([seance(matin, "walking", { val: 5 }, { duration: 5 })]).total, 0, "la règle des jours actifs est celle de TITAN");
});

test("Les jours actifs sont ceux du reste de TITAN", () => {
  const logs = [...journal(fois(9)), seance(jourIl(0), "yoga"), seance(jourIl(40), "yoga", {}, { duration: 6 })];
  assert.equal(etat(logs).jours, TitanProgress.activeDays(TitanProgress.activeLogs(logs, MAINTENANT)).size);
});

test("Avec un seul sport, la page se finit, puis les autres : la collection entière est possible", () => {
  for (const sport of Object.values(SPORT)) {
    let k = 0, e;
    do { k += 1; e = etat(journal(fois(k, sport), 1)); } while (e.total < COMPLET && k < 400);
    assert.equal(e.total, COMPLET, `${sport} : ${e.total} trouvailles en ${k} jours`);
    assert.ok(k <= 160, `${sport} : ${k} jours actifs`);
    assert.ok(page(etat(journal(fois(12, sport), 1)), C.milieuDe(sport)).complete, `${sport} : sa page est finie en douze jours au plus`);
    assert.equal(etat(journal(fois(k + 30, sport), 1)).total, COMPLET, "rien de plus ensuite, et aucun double");
  }
});

test("La condition annoncée est exacte : le nombre de journées dit pour chaque milieu, ni plus tôt ni plus tard", () => {
  const cas = [[], fois(1), fois(7), fois(8), fois(9), fois(12), fois(13), fois(40, "swimming"), ["running", "yoga", "yoga", "judo"], [...fois(12), ...fois(3, "yoga"), ...fois(12, "judo")], [...fois(30, "hiking"), "ballet"], fois(150)];
  for (const sports of cas) for (const [m, sport] of Object.entries(SPORT)) {
    let logs = journal(sports);
    const avant = etat(logs), dit = avant.annonces[m];
    if (!dit) { assert.equal(avant.total, COMPLET, `${sports} → ${m}`); continue; }
    const variees = (e) => eues(e).filter((id) => C.trouvaille(id).condition).length;
    for (let k = 1; k <= dit.dans; k++) {
      logs = demain(logs, sport);
      const e = etat(logs), la = eues(e).includes(dit.id);
      // Une trouvaille de variété, gagnée entre-temps, peut avancer celle qui est annoncée ; rien ne la retarde.
      if (variees(e) > variees(avant)) assert.ok(la || k < dit.dans);
      else assert.equal(la, k >= dit.dans, `${sports.length} jours puis ${k} × ${sport} : ${dit.id} annoncée dans ${dit.dans}`);
    }
  }
});

test("Avant la séance, chaque page dit comment avancer : avec son sport, ou par un autre chemin", () => {
  const debut = etat([]);
  for (const p of C.PAGES) assert.deepEqual(C.versLaPage(debut, p.id), { ici: { dans: 1, id: p.trouvailles[0].id }, ailleurs: null });
  // La page du coureur est pleine : la suivante sur le sentier s'ouvre aussi en courant.
  const e = etat(journal(fois(12))), suite = C.versLaPage(e, "clairiere");
  assert.equal(C.versLaPage(e, "chemin"), null, "page finie");
  assert.deepEqual(suite.ici.dans, 1);
  assert.equal(suite.ailleurs.milieu, "chemin");
  assert.equal(C.versLaPage(e, "ruines").ailleurs, null, "plus loin sur le sentier : aucun nombre n'est promis");
  const apres = etat([...Array(suite.ailleurs.dans)].reduce((l) => demain(l, "running"), journal(fois(12))));
  assert.ok(eues(apres).includes(suite.ailleurs.id));
  // Personne ne reste sans rien à faire : il y a toujours une page qui avance avec le sport que l'on pratique.
  for (const [m, sport] of Object.entries(SPORT)) for (const k of [1, 8, 12, 30, 90]) {
    const x = etat(journal(fois(k, sport)));
    assert.ok(C.PAGES.some((p) => { const v = C.versLaPage(x, p.id); return v?.ici && p.id === m || v?.ailleurs?.milieu === m; }), `${sport}, ${k} jours`);
  }
  assert.equal(C.versLaPage(etat(journal(fois(4)), { entier: false }), "rive"), null);
});

test("Une silhouette dit comment la trouver : avec les sports de son milieu, avec ceux que la personne pratique, ou par la variété", () => {
  const logs = journal(fois(3)), e = etat(logs);
  // La quatrième du chemin, pour quelqu'un qui court : une journée ; la suivante, deux.
  assert.deepEqual(C.chemins(e, "gland"), { page: "chemin", ici: 1, ailleurs: null, condition: null });
  assert.equal(C.chemins(e, "escargot").ici, 2);
  // Une trouvaille de la rive : une journée dans l'eau, ou plus tard en courant. L'autre chemin est toujours donné.
  const rive = C.chemins(e, "nenuphar");
  assert.equal(rive.ici, 1);
  assert.equal(rive.ailleurs.milieu, "chemin");
  assert.deepEqual(C.chemins(e, "herisson").condition, { genre: "familles-mois", sur: 2, fait: 1 });
  assert.equal(C.chemins(e, "rougegorge"), null, "déjà trouvée");
  assert.equal(C.chemins(e, "inconnue"), null);
  assert.equal(C.chemins(etat(logs, { entier: false }), "gland"), null, "un journal incomplet n'annonce rien");
  // Sans aucune séance, personne ne connaît encore ses sports : le milieu de la page suffit.
  assert.deepEqual(C.chemins(etat([]), "machaon"), { page: "clairiere", ici: 1, ailleurs: null, condition: null });
});

test("Chaque chemin annoncé est exact, pour les quatre-vingts, seul ou à plusieurs sports", () => {
  for (const depart of [fois(3), [...fois(9), "swimming", "yoga"], fois(23, "handbike")]) {
    let logs = journal(depart), e = etat(logs);
    for (const { id } of C.PAGES.flatMap((p) => p.trouvailles)) {
      const c = C.chemins(e, id);
      if (!c) { assert.ok(eues(e).includes(id), id); continue; }
      assert.ok(c.ici > 0 && (c.ici <= 12 || c.ailleurs), id);
    }
    // Les trois premières d'une page, et la plus lointaine : jamais plus tard qu'annoncé.
    for (const id of ["gland", "machaon", "nenuphar", "sceau"].filter((x) => !eues(e).includes(x))) {
      const c = C.chemins(e, id), pas = c.ailleurs || { milieu: c.page, dans: c.ici };
      let suite = logs, avant = false;
      for (let k = 1; k <= pas.dans; k++) { avant = eues(etat(suite)).includes(id); suite = demain(suite, depart.includes("handbike") && pas.milieu === "chemin" ? "handbike" : SPORT[pas.milieu]); }
      assert.ok(eues(etat(suite)).includes(id), `${id} : ${pas.dans} journées suffisent`);
      // Une trouvaille de variété gagnée en route peut avancer un long chemin ; un chemin court, dans la page, tombe juste.
      if (pas.milieu === c.page && !c.condition) assert.equal(avant, false, `${id} : pas une de moins`);
    }
  }
});

test("Les sports nommés dans une condition sont de ce milieu, et ceux de la personne passent en premier", () => {
  for (const { id } of C.PAGES) {
    const nommes = C.exemples(id, []);
    assert.equal(nommes.length, 3, id);
    for (const s of nommes) assert.equal(C.milieuDe(s), id, s);
  }
  assert.deepEqual(C.exemples("chemin", journal([...fois(1), ...fois(3, "handbike"), "yoga"])), ["handbike", "running", "walking"]);
});

test("Ce que l'on peut aller chercher : la suivante de chaque sport pratiqué, puis un peu de variété ; jamais une trouvaille déjà là ni deux fois la même", () => {
  assert.deepEqual(C.aChercher(etat([])).map((x) => x.id), ["rougegorge", "pepite", "machaon"]);
  const e = etat(journal(["running", "running", "swimming"])), liste = C.aChercher(e);
  assert.deepEqual(liste.slice(0, 2), [{ id: "fer", dans: 1, milieu: "chemin" }, { id: "galet", dans: 1, milieu: "rive" }]);
  assert.ok(liste.length > 2 && liste.slice(2).every((x) => x.dans === null && C.trouvaille(x.id).condition));
  for (const l of [fois(23), [...fois(9), "swimming", "yoga"], fois(60, "handbike")]) {
    const e2 = etat(journal(l)), x = C.aChercher(e2).map((y) => y.id);
    assert.equal(new Set(x).size, x.length);
    assert.deepEqual(x.filter((id) => eues(e2).includes(id)), []);
  }
  assert.deepEqual(C.aChercher(etat(journal(fois(3)), { entier: false })), []);
});

test("Une page complète donne son paysage, derrière le compagnon ; il ne se perd pas et se choisit", () => {
  assert.deepEqual(C.decors(etat([])), ["aube"], "le premier est là dès le départ");
  assert.equal(C.decor(etat([]), "chemin"), "aube", "un paysage pas encore gagné ne s'affiche jamais, même demandé");
  const jours = journal(fois(12)), e = etat(jours);
  assert.deepEqual(C.decors(e), ["aube", "chemin"]);
  assert.equal(C.decor(e, "chemin"), "chemin");
  for (const non of [undefined, null, "", "rive", "nimporte", 3, {}]) assert.equal(C.decor(e, non), "aube");
  const apres = etat(jours.slice(6), { memoire: C.retenir(null, e) });
  assert.equal(C.decor(apres, "chemin"), "chemin", "une séance supprimée ne reprend pas le paysage");
  // Tout le carnet : un paysage par page, et la scène de fin de séance nomme la page qui vient de le donner.
  let l = [], pages = [];
  for (let i = 0; i < 160 && pages.length < 8; i++) { l = demain(l, "running"); const s = C.scene(l.at(-1), l, { now: MAINTENANT }); if (s?.page) pages.push(s.page); }
  assert.deepEqual([...new Set(pages)].sort(), C.PAGES.map((p) => p.id).sort());
});

test("Une trouvaille de variété dit ce qui est fait et ce qui reste, et vient dès que c'est fait", () => {
  for (const p of C.PAGES) for (const t of p.trouvailles.filter((x) => x.condition)) {
    assert.ok(C.CONDITIONS.includes(t.condition.genre), t.id);
    assert.ok(t.condition.sur >= 1);
  }
  const trouve = (genre, sur) => C.PAGES.flatMap((p) => p.trouvailles).find((t) => t.condition?.genre === genre && t.condition.sur === sur)?.id;
  const deux = trouve("familles-mois", 2), vue = (logs) => etat(logs).pages.flatMap((p) => p.trouvailles).find((t) => t.id === deux);
  assert.deepEqual([vue([seance("2026-12-03T10:00:00Z")]).fait, vue([seance("2026-12-03T10:00:00Z")]).eue], [1, false]);
  assert.equal(vue([seance("2026-12-03T10:00:00Z"), seance("2026-12-19T10:00:00Z", "yoga")]).eue, true, "deux familles dans le mois");
  assert.equal(vue([seance("2026-11-30T10:00:00Z"), seance("2026-12-01T10:00:00Z", "yoga")]).eue, false, "deux mois différents");
  assert.equal(vue([seance("2026-12-03T10:00:00Z"), seance("2026-12-19T10:00:00Z", "cycling")]).eue, false, "la même famille");
});

test("Le repos compte aussi : une journée active après deux jours de repos", () => {
  const id = C.PAGES.flatMap((p) => p.trouvailles).find((t) => t.condition?.genre === "repos").id, a = (logs) => eues(etat(logs)).includes(id);
  assert.equal(a([seance(jourIl(1)), seance(jourIl(0))]), false);
  assert.equal(a([seance(jourIl(2)), seance(jourIl(0))]), false, "un seul jour de repos");
  assert.equal(a([seance(jourIl(3)), seance(jourIl(0))]), true);
  assert.equal(a([seance(jourIl(3))]), false, "se reposer sans revenir ne suffit pas encore");
});

test("Aucune condition ne parle de nuit, de météo, de lieu, de durée, de distance, de série ni de performance", () => {
  assert.deepEqual([...C.CONDITIONS].sort(), ["familles", "familles-mois", "mois", "repos", "saisons", "sports", "sports-mois"].sort());
  const dur = journal(["running", "yoga", "judo"]), leger = dur.map((l) => ({ ...l, val: 10, details: { duration: 10 } }));
  assert.deepEqual(eues(etat(dur)), eues(etat(leger)), "dix minutes suffisent, dans tous les sports");
});

test("Ajouter une séance ne retire jamais rien : l'ordre d'arrivée ne compte pas", () => {
  let g = 7;
  const hasard = (k) => { g = (g * 1103515245 + 12345) % 2147483648; return g % k; };
  const sports = Object.values(SPORT);
  for (let essai = 0; essai < 12; essai++) {
    const logs = Array.from({ length: 60 }, () => seance(jourIl(hasard(200)), sports[hasard(essai % 2 ? 8 : 3)]));
    let avant = [], memoire = null;
    for (let k = 5; k <= logs.length; k += 5) {
      const e = etat(logs.slice(0, k), { memoire });
      assert.ok(avant.every((id) => eues(e).includes(id)));
      avant = eues(e);
      memoire = C.retenir(memoire, e);
    }
    const melange = [...logs].sort((a, b) => (a.id < b.id ? 1 : -1));
    assert.deepEqual(eues(etat(melange)), eues(etat(logs)));
  }
});

test("Une séance supprimée ou refusée après coup ne reprend rien, et ne fait pas gagner deux fois", () => {
  const logs = journal(fois(6)), m = C.retenir(null, etat(logs)), moins = logs.slice(0, 5), e = etat(moins, { memoire: m });
  assert.deepEqual(eues(e).sort(), eues(etat(logs)).sort());
  assert.equal(e.annonces.chemin.dans, 2, "il faut refaire la journée supprimée, puis une autre : c'est ce qui est annoncé");
  assert.equal(etat(demain(moins, "running"), { memoire: m }).total, e.total);
  assert.equal(etat(demain(demain(moins, "running"), "running"), { memoire: m }).total, e.total + 1);
});

test("Un long arrêt ne coûte rien et ne se dit pas", () => {
  const vieux = Array.from({ length: 6 }, (_, i) => seance(jourIl(500 + i))), e = etat(vieux);
  assert.equal(e.total, etat(journal(fois(6))).total);
  assert.doesNotMatch(JSON.stringify(e), /perdu|absence|retard|expire/);
});

test("Pas encore confirmée, une séance ne compte pas ; sans compte, celle de l'appareil suffit", () => {
  const attente = [seance(jourIl(0), "running", { syncStatus: "pending" })];
  assert.equal(etat(attente).total, 0);
  assert.equal(etat(attente, { visiteur: true }).total, 1);
  assert.equal(etat([seance(jourIl(0), "running", { archived_at: jourIl(0) })]).total, 0);
  assert.equal(etat([seance(new Date(MAINTENANT.getTime() + 86400000 * 3).toISOString())]).total, 0, "une date à venir");
});

test("Un journal incomplet n'annonce aucun nombre", () => {
  const e = etat(journal(fois(4)), { entier: false });
  assert.equal(e.jours, null);
  assert.deepEqual(e.annonces, {});
  assert.ok(e.pages.every((p) => p.trouvailles.every((t) => t.fait === undefined)));
});

test("Fin de séance : ce que cette séance a rapporté, une seule fois", () => {
  const logs = journal(fois(3)), derniere = logs.at(-1), o = { now: MAINTENANT };
  const s = C.scene(derniere, logs, o);
  assert.equal(s.trouvailles.length, 1);
  assert.equal(s.trouvailles[0], C.PAGES.find((p) => p.id === "chemin").trouvailles.filter((t) => !t.condition)[2].id);
  const m = C.retenir(null, s.etat, { vue: true });
  assert.equal(C.scene(derniere, logs, { ...o, memoire: m }), null, "déjà montrée");
  assert.ok(C.scene(derniere, logs, { ...o, memoire: C.retenir(null, s.etat) }), "retenue par un autre écran, mais pas encore montrée");
  assert.equal(C.scene(seance(jourIl(0), "yoga"), [...logs, seance(jourIl(0), "yoga")], o), null, "une deuxième séance le même jour ne rapporte rien");
  assert.equal(C.scene(derniere, logs, { ...o, entier: false }), null);
  assert.equal(C.scene({ ...derniere, syncStatus: "pending" }, logs.map((l) => (l === derniere ? { ...l, syncStatus: "pending" } : l)), o), null);
});

test("Fin de séance : la page finie est annoncée avec sa dernière trouvaille", () => {
  const logs = journal(fois(12)), s = C.scene(logs.at(-1), logs, { now: MAINTENANT });
  assert.equal(s.page, "chemin");
});

test("Une mémoire abîmée ou venue d'ailleurs est relue sans confiance", () => {
  const logs = journal(fois(2)), sain = eues(etat(logs));
  for (const memoire of [undefined, null, 7, "x", [], { eues: "tout" }, { eues: ["inconnue", 3, null, "__proto__"] }, { eues: { length: 5 } }, { vues: 1 }]) assert.deepEqual(eues(etat(logs, { memoire })), sain);
  assert.deepEqual(C.retenir({ eues: ["__proto__"] }, etat([])), { eues: [], vues: [] });
});

/* Deux ans, six personnes. */
const DEBUT = new Date("2026-01-05T17:00:00Z").getTime();
function deuxAns(rythme) {
  const logs = [];
  for (let j = 0; j < 730; j++) { const s = rythme(j); if (s) logs.push(seance(new Date(DEBUT + j * 86400000).toISOString(), s)); }
  return logs;
}
const PROFILS = {
  "une nageuse, deux fois par semaine": (j) => (j % 7 === 1 || j % 7 === 4 ? "swimming" : null),
  "un coureur, tous les jours": () => "running",
  "une personne en fauteuil, trois fois par semaine": (j) => ([0, 2, 5].includes(j % 7) ? (j % 7 === 5 ? "wheelchair_basketball" : "handbike") : null),
  "musculation et yoga, quatre fois par semaine": (j) => ([0, 1, 3, 5].includes(j % 7) ? (j % 2 ? "yoga" : "muscu_gym") : null),
  "un peu de tout, le week-end": (j) => (j % 7 === 5 ? Object.values(SPORT)[Math.floor(j / 7) % 8] : null),
  "de longues pauses": (j) => (Math.floor(j / 45) % 3 === 0 && j % 2 === 0 ? "walking" : null),
};
test("Deux ans, six profils : on revient toujours avec quelque chose, jamais plus de deux journées de suite sans trouvaille, et la collection dure", () => {
  const fin = new Date(DEBUT + 731 * 86400000);
  for (const [nom, rythme] of Object.entries(PROFILS)) {
    const logs = deuxAns(rythme);
    let avant = 0, vide = 0, pire = 0, fini = 0;
    for (let k = 1; k <= logs.length; k++) {
      const { total } = C.etat(logs.slice(0, k), { now: fin });
      assert.ok(total >= avant, nom);
      vide = total > avant ? 0 : vide + 1;
      if (total < COMPLET) pire = Math.max(pire, vide);
      else if (!fini) fini = k;
      avant = total;
      if (fini) break;
    }
    assert.ok(pire <= 2, `${nom} : ${pire} journées de suite sans trouvaille`);
    assert.ok(avant >= 70 || logs.length < 120, `${nom} : ${avant} trouvailles en ${logs.length} jours`);
    assert.ok(!fini || fini >= 60, `${nom} : tout trouvé en ${fini} jours`);
  }
});

test("Cinq mille séances : le carnet se calcule en moins de 400 ms", () => {
  const logs = Array.from({ length: 5000 }, (_, i) => seance(jourIl(i % 1800), Object.values(SPORT)[i % 8]));
  etat(logs);
  const t = performance.now();
  for (let i = 0; i < 3; i++) etat(logs);
  assert.ok((performance.now() - t) / 3 < 400, `${(performance.now() - t) / 3} ms`);
});
