// L2 (SEA-21 à SEA-25) : le résultat d'une séance. D'abord le sport, puis une phrase utile ou rien, puis l'XP et la balise.
import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readdirSync, readFileSync } from "node:fs";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
globalThis.titanIcon = (n, c = "") => `<svg class="t-icon ${c}" data-i="${n}"></svg>`;
globalThis.window = globalThis;
require("../js/textes/fr.js");
Object.assign(globalThis.TitanUI = globalThis.TitanUI || {}, require("../js/ui/base.js"), require("../js/ui/commandes.js"));
for (const f of ["renaissance-catalog", "renaissance-engine", "sport-insights", "core/sports-catalog", "core/sports", "core/sport-contracts"]) vm.runInThisContext(read(`js/${f}.js`));
globalThis.TitanFormat = require("../js/core/format.js");
globalThis.TitanEffort = require("../js/core/effort.js");
globalThis.TitanProgress = require("../js/core/progress.js");
globalThis.TitanProgression = require("../js/core/progression.js");
vm.runInThisContext(read("js/training-store.js"));
TitanSports.ensure();
vm.runInThisContext(read("js/app/nom.js"));
const M = require("../js/app/moment.js");
const { BANNIES, MOTS_PAR_PHRASE } = await import("../tools/ecriture.mjs");
const plat = (html) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;| /g, " ").replace(/\s+/g, " ").trim();
const MAINTENANT = new Date("2026-12-23T19:00:00");
// Toute la page vit à cette heure : une séance de plus de trente jours est « ancienne », donc ces essais tomberaient seuls le 23/01/2027.
mock.timers.enable({ apis: ["Date"], now: MAINTENANT });
let suite = 0;
const seance = (sport, jour, champs = {}, details = {}) => ({ id: `s${++suite}`, client_event_id: `e${suite}`, sport, date: new Date(`${jour}T18:30:00`).toISOString(), created_at: new Date(`${jour}T18:31:00`).toISOString(), unit: "km", val: 0, xp: 0, syncStatus: "confirmed", ...champs, details: { ...details } });
const course = (jour, km, min, plus = {}) => seance("running", jour, { val: km, ...plus }, { duration: min });
const muscu = (jour, kg, reps, min = 45) => seance("weightlifting", jour, { unit: "min", val: min }, { duration: min, exercises: [{ name: "Développé couché", kind: "weighted", setRows: [{ weight: kg, reps }, { weight: kg, reps }], volume: kg * reps * 2, totalReps: reps * 2 }] });
const phrase = (log, logs, semaine = null) => { const p = M.phrase(log, { logs, semaine, maintenant: MAINTENANT }); return p && plat(`${p.fort}${p.suite}`); };

test("SEA-21, SEA-22 : le premier chiffre est une mesure du sport ; trois autres au plus, jamais le ressenti", () => {
  const cas = [
    [course("2026-12-23", 8.2, 45.17), ["8,2", "km"], ["Durée", "Allure"]],
    [seance("running", "2026-12-23", { val: 8.2 }, { duration: 45, elevation: 86, bio: { rpe: 7 } }), ["8,2", "km"], ["Durée", "Allure", "Dénivelé"]],
    [seance("cycling", "2026-12-23", { val: 30 }, { duration: 67 }), ["30", "km"], ["Durée", "Vitesse"]],
    [seance("swimming", "2026-12-23", { unit: "m", val: 1400 }, { duration: 31 }), ["1 400", "m"], ["Durée", "Allure"]],
    [seance("tennis", "2026-12-23", { unit: "min", val: 90 }, { duration: 90, bio: { rpe: 5 } }), ["1 h 30", ""], []],
    [seance("bouldering", "2026-12-23", { unit: "min", val: 75 }, { duration: 75, extras: { max_done: "6b", successful_routes: 22, attempts: 32 } }), ["6b", ""], ["Durée", "Réussites"]],
  ];
  for (const [log, grand, autres] of cas) {
    const [premiere, ...suite] = M.mesures(log);
    assert.deepEqual([premiere.valeur.replace(/[\s  ]/g, " "), premiere.unite], grand, log.sport);
    assert.deepEqual(suite.map((m) => m.nom), autres, log.sport);
  }
  const [volume, ...reste] = M.mesures(muscu("2026-12-23", 80, 8));
  assert.equal(volume.nom, "Volume");
  assert.ok(reste.length <= 3 && reste.every((m) => m.nom !== "Ressenti"));
});

test("SEA-21 : pour les 260 sports, il y a toujours une grande mesure", () => {
  for (const { id } of TitanSports.all()) for (const log of [seance(id, "2026-12-23", { unit: "min", val: 40 }, { duration: 40 }), seance(id, "2026-12-23", { unit: "min", val: 40 })]) {
    const [premiere, ...suite] = M.mesures(log);
    assert.ok(premiere?.valeur, id);
    assert.ok(suite.length <= 3, id);
  }
});

test("SEA-25 : un record se dit d'abord, avec l'ancien", () => {
  const avant = course("2026-12-01", 14.2, 80), log = course("2026-12-23", 15.8, 82);
  assert.equal(phrase(log, [avant, log]), "Ta plus longue distance : 15,8 km, contre 14,2 km avant.");
  const a = muscu("2026-12-10", 80, 8), b = muscu("2026-12-23", 82.5, 8);
  assert.equal(phrase(b, [a, b]), "Nouveau record : Développé couché à 82,5 kg, contre 80 kg avant.");
});

test("SEA-25 : sans record, la dernière séance semblable, seulement si c'est mieux", () => {
  const longue = course("2026-11-01", 20, 130), avant = course("2026-12-12", 8, 46), mieux = course("2026-12-23", 8.2, 44);
  assert.match(phrase(mieux, [longue, avant, mieux]), /^\d+ s par kilomètre plus vite que le 12 décembre\.$/);
  const moins = course("2026-12-23", 8.2, 52);
  assert.equal(phrase(moins, [longue, avant, moins]), null, "moins vite : silence");
  const pareil = course("2026-12-23", 8.05, 46.3);
  assert.equal(phrase(pareil, [longue, avant, pareil]), null, "pareil : silence");
});

test("SEA-25 : une cotation de bloc ne se compare pas à une cotation de voie", () => {
  const bloc = (jour, cote, discipline) => seance("bouldering", jour, { unit: "min", val: 60 }, { duration: 60, extras: { grading_system: "font", ...(discipline ? { discipline } : {}), max_done: cote } });
  const [avant, log] = [bloc("2026-12-12", "6a"), bloc("2026-12-23", "6b")];
  const c = TitanProgression.compare(log, [avant, log]);
  assert.notEqual(c?.selection?.status, "ok", "le cas est bien celui d'une discipline non renseignée");
  const records = M.records(log, [avant, log]).filter((r) => !r.first);
  assert.equal(phrase(log, [avant, log]) !== null, records.length > 0, "sans record, silence");
});

test("SEA-25 : puis la semaine, une seule fois, le jour où le but est atteint", () => {
  const lundi = course("2026-12-21", 5, 30), mardi = seance("yoga", "2026-12-22", { unit: "min", val: 30 }, { duration: 30 }), log = seance("tennis", "2026-12-23", { unit: "min", val: 60 }, { duration: 60 });
  const semaine = { target: 3, pauses: [] };
  assert.equal(phrase(log, [lundi, mardi, log], semaine), "Semaine tenue : 3 jours sur 3.");
  const encore = seance("tennis", "2026-12-23", { unit: "min", val: 50 }, { duration: 50 });
  assert.equal(phrase(encore, [lundi, mardi, log, encore], semaine), null, "une deuxième séance le même jour ne le redit pas");
  assert.equal(phrase(log, [lundi, log], semaine), null, "but pas encore atteint : silence");
  assert.equal(phrase(log, [lundi, mardi, log], { target: 3, pauses: ["2026-12-21"] }), null, "semaine en pause : silence");
});

test("SEA-25 : rien à dire, rien d'écrit", () => {
  const log = seance("tennis", "2026-12-23", { unit: "min", val: 60 }, { duration: 60 });
  assert.equal(phrase(log, [log], { target: 3, pauses: [] }), null);
  const html = M.ecran(M.modele(log, { logs: [log], compte: "moi", maintenant: MAINTENANT }));
  assert.match(html, /data-zone="phrase"><\/div>/);
  assert.doesNotMatch(plat(html), /\+0 XP/, "« +0 XP » ne dit rien : « Sans XP »");
});

test("L'XP n'est gagnée qu'une fois confirmée ; hors ligne, elle est comptée plus tard", () => {
  const recu = { xp: 312, requested_xp: 312, level_after: 14, xp_after: 4797, credits: 31 };
  const x = (log, o = {}) => { const r = M.xp(log, { compte: "moi", enLigne: true, maintenant: MAINTENANT, ...o }); return [r.etat, plat(r.titre), plat(r.note || "")]; };
  const log = course("2026-12-23", 8.2, 45);
  assert.deepEqual(x({ ...log, details: { ...log.details, serverReward: recu } }).slice(0, 2), ["confirmee", "+312 XP"]);
  assert.match(x({ ...log, details: { ...log.details, serverReward: recu } })[2], /^Niveau 14, encore [\d\s]+$/);
  assert.deepEqual(x({ ...log, details: { ...log.details, serverReward: { ...recu, leveled_up: 1, level_after: 15, xp_after: 20 } } }), ["confirmee", "+312 XP", "Niveau 15 atteint"]);
  assert.deepEqual(x({ ...log, details: { ...log.details, serverReward: { ...recu, xp: 120 } } }), ["confirmee", "+120 XP", "Plafond atteint"]);
  assert.deepEqual(x({ ...log, details: { ...log.details, serverReward: { ...recu, xp: 0 } } }), ["confirmee", "Plafond d’XP atteint", ""]);
  assert.deepEqual(x({ ...log, details: { ...log.details, serverReward: { xp: 0, reward_held: true, held_xp: 300, held_credits: 30, release_at: new Date(Date.now() + 86400000).toISOString() } } }), ["verification", "300 XP en vérification", "24 h au plus"]);
  const attente = { ...log, syncStatus: "pending" };
  const [etat, titre] = x(attente);
  assert.equal(etat, "attente");
  assert.match(titre, /^\d[\d\s]* XP à confirmer$/);
  assert.doesNotMatch(titre, /\+/, "jamais de « + » avant la confirmation");
  assert.deepEqual(x(attente, { enLigne: false }), ["attente", "XP comptée à la prochaine connexion", ""]);
  assert.deepEqual(x(course("2026-10-01", 8, 45)), ["ancienne", "Sans XP", "Plus de 30 jours"]);
  assert.equal(x({ ...log, syncStatus: "local" }, { compte: "guest_1" })[2], "Sur cet appareil");
});

test("Un refus du serveur se dit, avec « Corriger »", () => {
  const log = { ...course("2026-12-23", 8.2, 45), syncStatus: "error" };
  const html = M.ecran(M.modele(log, { logs: [log], compte: "moi", refus: { motif: "", corrigible: true }, maintenant: MAINTENANT }));
  assert.match(plat(html), /Cette séance a été refusée\./);
  assert.match(html, /data-resultat="corriger"/);
  assert.doesNotMatch(plat(html), /\d XP/);
});

test("SEA-24 : un seul bouton plein, le partage en icône, le compte en une ligne pour les visiteurs", () => {
  const log = { ...course("2026-12-23", 8.2, 45), syncStatus: "local" };
  const html = M.ecran(M.modele(log, { logs: [log], compte: "guest_1", partage: true, maintenant: MAINTENANT }));
  assert.equal((html.match(/class="bt j/g) || []).length, 1);
  // Changé exprès (29/12/2026) : sans compte la séance peut se perdre, garder la séance est donc le bouton plein et « Plus tard » ferme.
  assert.match(html, /class="bt j[^"]*" href="\/login\?mode=signup" data-resultat="compte"/);
  assert.match(html, /class="bt t[^"]*"[^>]*data-resultat="terminer"[^>]*>(?:<[^>]+>)*Plus tard/);
  assert.match(M.ecran(M.modele({ ...log, syncStatus: "confirmed" }, { logs: [log], compte: "moi", maintenant: MAINTENANT })), /class="bt j[^"]*"[^>]*data-resultat="terminer"/);
  assert.match(html, /class="ib"[^>]*aria-label="Partager"/);
  assert.match(plat(html), /Crée ton compte pour garder cette séance/);
  assert.equal((html.match(/href="\/login\?mode=signup"/g) || []).length, 1, "une seule fois");
  assert.doesNotMatch(html, /<img/, "aucune image de décor");
  assert.doesNotMatch(plat(M.ecran(M.modele({ ...log, syncStatus: "confirmed" }, { logs: [log], compte: "moi", maintenant: MAINTENANT }))), /compte/i);
});

test("ENT-02 : « Choisir ton nom » en dernière ligne, tant que le nom est celui posé par défaut ; jamais pour un visiteur ni sur un refus", () => {
  const log = course("2026-12-23", 8.2, 45), etat = globalThis.state;
  const ecran = (nom, { compte = "moi", refus = null, l = log } = {}) => { globalThis.state = { user: { id: compte, name: nom } }; return M.ecran(M.modele(l, { logs: [l], compte, refus, partage: true, maintenant: MAINTENANT })); };
  try {
    for (const nom of ["Athlète", "Recrue Titan", "Agent"]) {
      const html = ecran(nom);
      assert.match(plat(html), /Choisir ton nom/, nom);
      assert.match(html, /<a class="lig" href="\/reglages#identite"[^>]*data-resultat="nom"/);
      assert.equal((html.match(/class="bt j/g) || []).length, 1, "« Terminer » reste le seul bouton plein");
      const place = (motif) => html.search(motif);
      assert.ok(place(/data-zone="phrase"/) < place(/data-xp=/) && place(/data-xp=/) < place(/data-resultat="nom"/), "après la phrase et l'XP");
    }
    assert.doesNotMatch(plat(ecran("Camille")), /Choisir ton nom/, "un nom choisi");
    for (const nom of ["Athlète", "Recrue Titan", "Agent"]) assert.doesNotMatch(plat(ecran(nom, { compte: "guest_1", l: { ...log, syncStatus: "local" } })), /Choisir ton nom/, "un visiteur crée d'abord son compte");
    assert.doesNotMatch(plat(ecran("Athlète", { l: { ...log, syncStatus: "error" }, refus: { motif: "", corrigible: true } })), /Choisir ton nom/, "un refus passe avant");
  } finally { globalThis.state = etat; }
});

test("ENT-02 : une seule liste des noms provisoires sur le site ; le nom posé à l'inscription en fait partie", () => {
  assert.deepEqual([...TitanNom.PROVISOIRES], ["Athlète", "Recrue Titan", "Agent"]);
  assert.ok(TitanNom.provisoire(read("js/app/auth.js").match(/const NOM_PROVISOIRE = "([^"]+)"/)[1]));
  for (const nom of ["Camille", "athlète du dimanche", "", null]) assert.equal(TitanNom.provisoire(nom), false, String(nom));
  for (const f of ["moment", "communaute", "share", "notifications", "defi", "carte-publique"]) assert.doesNotMatch(read(`js/app/${f}.js`), /"Athlète"|"Recrue Titan"/, f);
});

test("ENT-02 : chaque geste qui montre ton nom à quelqu'un passe par la question, chaque page qui en porte un charge la feuille", () => {
  const gestes = { "communaute-amis": ["titan_friend_link_accept_v1", "titan_social_request", "titan_friend_link_create_v1"], "communaute-defis": ["titan_challenge_open_create_v1"], "communaute-equipe": ["titan_create_guild", "titan_join_guild"],
    duels: ["titan_challenge_link_create_v1"], cordee: ["titan_challenge_link_create_v1", "titan_moment_share"] };
  for (const [f, noms] of Object.entries(gestes)) for (const nom of noms) assert.match(read(`js/app/${f}.js`).split("\n").find((l) => l.includes(`"${nom}"`)), /social: true/, `${f} : ${nom}`);
  assert.match(read("js/app/communaute-amis.js"), /titan_social_respond", \{ p_user: r\.id, p_accept: true \}[^\n]*social: true/);
  assert.match(read("js/app/communaute-defis.js"), /social: action === "join"/);
  for (const nom of ["titan_club_join_v1", "titan_club_create_v1"]) assert.match(read("js/app/clubs.js").split("\n").find((l) => l.includes(`"${nom}"`)), /social: true/, nom);
  for (const nom of ["titan_buddy_invite_v1", "titan_buddy_respond_v1"]) for (const l of read("js/app/binome.js").split("\n").filter((x) => x.includes(`"${nom}"`))) assert.match(l, /, j\), (true|b\.dataset\.oui === "true")\)/, nom);
  for (const nom of ["titan_cordee_create_v1", "p_action: \"propose\""]) assert.match(read("js/app/cordee.js").split("\n").find((l) => l.includes(nom)), /, true\);/, nom);
  for (const f of ["share", "notifications", "defi", "carte-publique"]) assert.match(read(`js/app/${f}.js`), /TitanNom\.avant\(\)/, f);
  for (const page of readdirSync(new URL("..", import.meta.url)).filter((f) => f.endsWith(".html"))) {
    const html = read(page);
    if (/js\/app\/(communaute|share|notifications|defi|carte-publique|moment)\.js/.test(html) && !["aujourdhui.html", "objectifs.html"].includes(page)) assert.match(html, /js\/app\/nom\.js/, page);
  }
});

test("La balise : seulement si cette séance l'a fait avancer", () => {
  const log = course("2026-12-23", 8.2, 45);
  const photo = (c) => ({ owner: "moi", selected_world: "marees", campaigns: [{ id: "marees", chapter: 4, target: 3, evidence: { days: 2, effort: 0, source_ids: [log.id] }, ...c }] });
  const b = (snapshot, l = log, compte = "moi") => { const r = M.balise(l, { snapshot, compte, maintenant: MAINTENANT }); return r && [plat(r.titre), plat(r.note), r.gagnee]; };
  assert.deepEqual(b(photo({})), ["Balise 4", "2 jours sur 3", false]);
  assert.deepEqual(b(photo({ evidence: { days: 3, effort: 0, source_ids: [log.id] } })), ["Balise 4", "3 jours sur 3", true]);
  assert.deepEqual(b(photo({ chapter: 9, target: 3, effort_target: 150, evidence: { days: 3, effort: 110, source_ids: [log.id] } })), ["Balise 9", "encore 40 min d’effort", false]);
  assert.equal(b(photo({ evidence: { days: 2, effort: 0, source_ids: ["autre"] } })), null, "une autre séance");
  assert.equal(b({ ...photo({}), owner: "quelqu'un" }), null, "un autre compte");
  assert.equal(b(photo({}), { ...log, syncStatus: "pending" }), null, "pas encore confirmée");
  assert.equal(b(photo({ chapter: 0 })), null);
  assert.equal(b(null), null);
});

test("Aucun mot banni, douze mots par phrase au plus, tout est échappé", () => {
  const mauvais = "<img src=x onerror=alert(1)>";
  const log = { ...muscu("2026-12-23", 80, 8), details: { ...muscu("2026-12-23", 80, 8).details, exercises: [{ name: mauvais, kind: "weighted", setRows: [{ weight: 90, reps: 5 }], volume: 450, totalReps: 5 }] } };
  const avant = { ...log, id: "x", client_event_id: "x", date: new Date("2026-12-10T18:00:00").toISOString(), details: { ...log.details, exercises: [{ name: mauvais, kind: "weighted", setRows: [{ weight: 80, reps: 5 }], volume: 400, totalReps: 5 }] } };
  assert.doesNotMatch(M.ecran(M.modele(log, { logs: [avant, log], compte: "moi", maintenant: MAINTENANT })), /<img/);
  const T = globalThis.TITAN_TEXTES?.resultat || {};
  const textes = [];
  assert.ok(Object.keys(T).length > 20, "les textes du résultat sont lus");
  (function lire(v) { if (typeof v === "string") textes.push(v); else Object.values(v || {}).forEach(lire); })(T);
  for (const t of textes) {
    for (const [nom, re] of BANNIES) assert.equal(t.match(re), null, `${nom} : ${t}`);
    for (const p of t.split(/[.!?]\s/)) assert.ok(p.split(/\s+/).length <= MOTS_PAR_PHRASE, t);
  }
});

test("Le journal et l'image à partager gardent les mêmes mesures qu'avant", () => {
  assert.deepEqual(Object.keys(M).filter((k) => ["metrics", "records"].includes(k)).sort(), ["metrics", "records"]);
  assert.deepEqual(M.metrics(seance("running", "2026-12-23", { val: 8.2 }, { duration: 45, bio: { rpe: 7 } })).map(([k]) => k), ["Distance", "Durée", "Allure", "Ressenti"]);
});

/* ---------- F7 : une réussite se voit ---------- */
test("Une séance dont le tracé est montré en partie se dit avec les chiffres de cette partie", () => {
  const course = seance("running", "2026-12-23", { val: 8.24 }, { duration: 45, elevation: 60, bio: { rpe: 7 } }), dit = (l, p) => Object.fromEntries(M.metrics(l, p));
  assert.deepEqual(dit(course), { Distance: "8,2 km", Durée: "45 min", Allure: "5:28 /km", Dénivelé: "+60 m", Ressenti: "7/10" }, "la personne lit toujours les siens");
  assert.deepEqual(dit(course, { m: 7100, s: 2343 }), { Distance: "7,1 km", Durée: "39:03", Allure: "5:30 /km", Dénivelé: "+60 m", Ressenti: "7/10" });
  assert.deepEqual(dit(course, { m: 7100, s: null }), { Distance: "7,1 km", Dénivelé: "+60 m", Ressenti: "7/10" }, "sans temps connu, ni durée ni allure");
  assert.deepEqual(dit(seance("cycling_road", "2026-12-23", { val: 40 }, { duration: 90 }), { m: 36000, s: 4500 }), { Distance: "36 km", Durée: "1 h 15", Vitesse: "28,8 km/h" });
  // Gardée en mètres, ou en minutes : la même règle.
  assert.equal(dit({ ...seance("running", "2026-12-23", { val: 5000, unit: "m" }, { duration: 25 }) }, { m: 4100, s: 1200 }).Distance.replace(/\s/g, " "), "4 100 m");
  const minutes = seance("running", "2026-12-23", { val: 52, unit: "min" }, { duration: 52 });
  assert.deepEqual([dit(minutes, { m: 7100, s: 2343 }), dit(minutes, { m: 7100, s: null })], [{ Durée: "39 min" }, {}]);
});

globalThis.TitanSommets = require("../js/core/sommets.js");
const modele = (log, logs, o = {}) => M.modele(log, { logs, compte: "moi", maintenant: MAINTENANT, ...o });

test("F7 : un record prend le grand chiffre et son sommet ; la mesure n'est pas dite deux fois", () => {
  const avant = course("2026-12-01", 14.2, 80), autre = course("2026-12-08", 9, 52), log = course("2026-12-23", 15.8, 95), logs = [avant, autre, log];
  const m = modele(log, logs), html = M.ecran(m);
  assert.equal(m.reussite, "record");
  assert.deepEqual([m.mesures[0].nom, m.mesures[0].valeur, m.mesures[0].unite], ["Distance", "15,8", "km"]);
  assert.equal(m.mesures.filter((x) => x.valeur === "15,8").length, 1);
  assert.match(html, /t-tres-grand-chiffre/);
  assert.equal(m.sommets.match(/class="dernier"/g).length, 1);
  assert.equal(m.sommets.match(/<g transform=/g).length, 3, "les deux courses d'avant, puis celle-ci");
  assert.match(m.sommets, /aria-hidden="true"/, "la phrase le dit déjà à voix haute");
});

test("F7 : le grand chiffre est celui du record, avec son nom quand il ne se comprend pas seul", () => {
  const a = muscu("2026-12-10", 80, 8), b = muscu("2026-12-23", 82.5, 8), m = modele(b, [a, b]);
  assert.deepEqual([m.mesures[0].nom, m.mesures[0].valeur, m.mesures[0].unite], ["Développé couché", "82,5", "kg"]);
  assert.ok(m.mesures.some((x) => x.nom === "Volume"), "les mesures de la séance restent");
  const longue = course("2026-11-01", 20, 130), lente = course("2026-12-10", 10, 58), vite = course("2026-12-23", 10, 52), t = modele(vite, [longue, lente, vite]);
  assert.equal(t.mesures[0].nom, "10 km");
  assert.ok(!t.mesures.slice(1).some((x) => x.nom === "Durée"), "le temps n'est pas répété");
});

test("F7 : une séance ordinaire et une première séance ne fêtent rien", () => {
  const longue = course("2026-11-01", 20, 130), avant = course("2026-12-12", 8, 46), log = course("2026-12-23", 8.2, 52);
  for (const [l, logs] of [[log, [longue, avant, log]], [log, [log]], [muscu("2026-12-23", 80, 8), null], [course("2026-12-23", 10, 50), null]]) {
    const m = modele(l, logs || [l]), html = M.ecran(m);
    assert.deepEqual([m.reussite, m.sommets], ["", ""]);
    assert.doesNotMatch(html, /tres-grand|<svg viewBox="0 0 390/);
    assert.match(html, /data-zone="sommets"><\/div>/);
  }
});

test("F7 : la toute première séance se dit, seulement quand on sait que le journal n'en a aucune autre", () => {
  const log = course("2026-12-23", 5, 31), dit = (l, logs, plus) => { const m = modele(l, logs, { entier: true, ...plus }); return [m.reussite, m.sommets, m.phrase ? plat(`${m.phrase.fort}${m.phrase.suite}`) : ""]; };
  const PREMIERE = ["", "", "Ta première séance est enregistrée."], RIEN = ["", "", ""];
  assert.deepEqual(dit(log, [log]), PREMIERE);
  assert.deepEqual(dit(log, [log], { entier: false }), RIEN, "journal pas encore chargé en entier");
  const autre = seance("yoga", "2026-10-02", { unit: "min", val: 30 }, { duration: 30 });
  assert.deepEqual(dit(log, [autre, log]), RIEN, "un autre sport compte");
  assert.deepEqual(dit(log, [{ ...autre, archived_at: "2026-10-03T08:00:00Z" }, log]), RIEN, "une séance archivée aussi");
  const attente = { ...log, syncStatus: "pending" };
  assert.deepEqual(dit(attente, [attente]), RIEN, "pas encore enregistrée");
});

test("F7 : la semaine tenue pose son sommet, sans prendre les couleurs d'un record ; elle passe avant une comparaison", () => {
  const vieux = course("2026-12-01", 20, 130), lundi = course("2026-12-21", 8, 50), mardi = seance("yoga", "2026-12-22", { unit: "min", val: 30 }, { duration: 30 }), log = course("2026-12-23", 8.1, 45), logs = [vieux, lundi, mardi, log];
  const m = modele(log, logs, { semaine: { target: 3, pauses: [] } });
  assert.equal(m.reussite, "semaine");
  assert.equal(plat(`${m.phrase.fort}${m.phrase.suite}`), "Semaine tenue : 3 jours sur 3.");
  assert.match(m.sommets, /#3DD9E8/);
  assert.doesNotMatch(m.sommets, /#F4BB54/i, "l'ambre reste au record");
  assert.doesNotMatch(M.ecran(m), /tres-grand/);
  assert.equal(modele(log, logs, { semaine: { target: 4, pauses: [] } }).reussite, "", "pas encore atteinte");
  const record = course("2026-12-23", 21, 125);
  assert.equal(modele(record, [vieux, lundi, mardi, record], { semaine: { target: 3, pauses: [] } }).reussite, "record", "un record d'abord");
});

test("F7 : aucune fausse réussite, si la séance est refusée, supprimée, archivée, écartée ou corrigée", () => {
  const avant = course("2026-12-01", 14.2, 80), lundi = course("2026-12-21", 5, 30), mardi = course("2026-12-22", 5, 30), log = course("2026-12-23", 15.8, 95), autres = [avant, lundi, mardi], semaine = { target: 3, pauses: [] };
  assert.equal(modele(log, [...autres, log], { semaine }).reussite, "record");
  const cas = {
    refusée: [{ ...log, syncStatus: "error" }, true], supprimée: [log, false], archivée: [{ ...log, archived_at: "2026-12-23T19:00:00Z" }, true],
    écartée: [{ ...log, is_suspicious: true }, true],
  };
  for (const [nom, [l, presente]] of Object.entries(cas)) {
    const m = modele(l, presente ? [...autres, l] : autres, { semaine });
    assert.deepEqual([m.reussite, m.sommets, m.phrase], ["", "", null], nom);
  }
  const corrigee = { ...log, val: 1.58, details: { duration: 9 } };
  assert.notEqual(modele(corrigee, [...autres, corrigee], { semaine }).reussite, "record", "15,8 km corrigés en 1,58 km");
  assert.equal(M.recordBattu({ ...log, val: 14.2004 }, [...autres, { ...log, val: 14.2004 }])?.kind === "distance", false, "une valeur qui s'écrit pareil n'est pas battue");
});

test("F7 : sans le dessin des sommets (hors ligne), le record reste un record", () => {
  const garde = globalThis.TitanSommets; delete globalThis.TitanSommets;
  try {
    const avant = course("2026-12-01", 14.2, 80), log = course("2026-12-23", 15.8, 95), m = modele(log, [avant, log]);
    assert.deepEqual([m.reussite, m.sommets], ["record", ""]);
  } finally { globalThis.TitanSommets = garde; }
});
