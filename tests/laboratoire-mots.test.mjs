// N7 — Ce que le laboratoire écrit sur le site : chaque réponse possible, chaque manque et chaque raison a sa phrase, courte et sans promesse.
process.env.TZ = "UTC";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { BANNIES, phrasesLongues } from "../tools/ecriture.mjs";
import { NOW, SCENES, VIDES, calculer } from "./fixtures/labo-scenes.mjs";
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
globalThis.titanIcon = (n) => `<svg data-i="${n}"></svg>`;
require("../js/textes/fr.js");
const { TEXTES } = require("../js/textes/laboratoire.js");
for (const f of ["base", "commandes", "graphiques"]) require(`../js/ui/${f}.js`);
for (const f of ["core/format", "training-store", "core/effort", "core/sports-catalog", "core/sports", "sport-insights", "core/progress", "core/progression", "core/structure", "core/week-plan", "core/exercices", "core/exercices-fr", "core/questions", "core/reponses", "core/laboratoire", "core/laboratoire-mots"]) require(`../js/${f}.js`);
TitanSports.ensure();
const L = TitanLaboratoire;
require("../js/ui/graphiques-labo.js");
require("../js/app/progres.js");
const M = require("../js/app/laboratoire-mots.js");
const lire = (cle) => cle.split(".").reduce((o, k) => o?.[k], TEXTES);
const tout = (d) => [d.question, d.detail, d.chiffre, d.phrase, ...d.suite, d.base, d.manque?.phrase, d.detailManque, ...d.ecartees.map((e) => e.nom), ...d.prudence, d.comparaison?.phrase, ...(d.comparaison?.lignes || []).flat()].filter(Boolean);
const propre = (nom, t) => {
  assert.doesNotMatch(t, /laboratoire\.|analyses\.|reponses\.|manque\.|raisons\.|\{\w+\}|undefined|NaN|null|Infinity|\[object/, `${nom} : ${t}`);
  assert.deepEqual(phrasesLongues(t.replace(/\u00a0/g, " ")), [], `${nom} : trop long`);
  for (const [mot, re] of BANNIES) { re.lastIndex = 0; assert.ok(!re.test(t), `${nom} : « ${mot} » dans « ${t} »`); }
};

test("chaque clé que le calcul peut rendre a ses mots", () => {
  const code = readFileSync(new URL("../js/core/laboratoire.js", import.meta.url), "utf8"), manque = [];
  const doit = (cle) => { if (lire(cle) === undefined) manque.push(cle); };
  for (const id of Object.keys(L.ANALYSES)) for (const x of ["nom", "question", "detail", "court"]) doit(`analyses.${id}.${x}`);
  for (const [, cle] of code.matchAll(/manquer\([^"]*?"(\w+)"/g)) doit(`manque.${cle}`);
  for (const [, cle] of code.matchAll(/(?:non|ecarter\([^,]+,) ?\(?"(\w+)"/g)) if (!/^(meme|contient|un_sport|un_seul_groupe|pas_ce_sport|inconnu|sommeil_en_second)$/.test(cle)) doit(`raisons.${cle}`);
  for (const [, cle] of code.matchAll(/return non\("(\w+)"\)/g)) doit(`reponses.refus.${cle}`);
  for (const [, cle] of code.matchAll(/prudence\.push\(\{ cle: "(\w+)"/g)) doit(`prudence.${cle}`);
  for (const [, a, b] of code.matchAll(/"((?:rythme|charge|coeur|efforts|pente|force|muscles|cotations|nage|cycle|jours|sommeil|equilibre|composer))\.(\w+)"/g)) doit(`reponses.${a}.${b}`);
  for (const m of [...L.MESURES, ...L.REGROUPEMENTS]) doit(`raisons.sans_${m}`);
  for (const m of L.MESURES) doit(`composer.mesures.${m}`);
  for (const g of L.REGROUPEMENTS) doit(`composer.groupes.${g}`);
  for (const d of L.DUREES) doit(`composer.durees.${d}`);
  for (const n of L.PERIODES) { doit(`periodes.${n}`); doit(`comparaison.ici.${n}`); doit(`comparaison.avant.${n}`); }
  assert.deepEqual([...new Set(manque)], []);
});

test("chaque réponse possible se lit : une clé attendue, des phrases courtes, un dessin et ses valeurs", () => {
  const vues = new Set();
  for (const [nom, quoi, ctx, cle] of SCENES) {
    const r = calculer(L, quoi, ctx), d = M.dire(r);
    assert.equal(r.cle, cle, nom);
    vues.add(cle);
    for (const t of tout(d)) propre(nom, t);
    if (cle.startsWith("refus.")) { assert.ok(d.phrase); continue; }
    assert.ok(d.phrase && d.base, nom);
    const html = M.dessiner(r, { now: NOW, cycles: ctx.cycle ? [ctx.cycle] : [] }), lignes = M.rangs(r, { now: NOW });
    assert.ok(html.includes("<figure"), `${nom} : rien de dessiné`);
    assert.doesNotMatch(html, /NaN|undefined|Infinity|laboratoire\.\w/, nom);
    assert.ok(lignes.length && lignes.every(([a, b]) => a && b), nom);
    for (const t of lignes.flat()) propre(nom, String(t));
  }
  // Les phrases qui complètent une réponse, et « dates_egal », ont leurs propres essais plus bas.
  const possibles = Object.entries(TEXTES.reponses).flatMap(([id, x]) => (typeof x === "string" || ["refus"].includes(id) ? [] : Object.keys(x).filter((k) => !/Reps$|Pendant$|Suite$|^(creux|sansCreux|bande|part|partAvant|rien|tout|mesures|sansSortie|sansPuissance|dates_egal)$/.test(k)).map((k) => `${id}.${k}`)));
  assert.deepEqual(possibles.filter((k) => !vues.has(k)), [], "chaque réponse écrite est rejouée ici");
});

test("ce qui est laissé de côté porte le bon nom : des séances, ou des exercices que TITAN ne connaît pas", () => {
  const sans = (ecartees, id = "coeur") => M.dire({ id, etat: "rien", manque: { cle: "seance" }, ecartees }).titreEcartees;
  assert.equal(sans([]), "");
  assert.equal(sans([{ raison: "montee", n: 1 }]), "1 séance laissée de côté");
  assert.equal(sans([{ raison: "montee", n: 2 }, { raison: "sans_altitude", n: 1 }]), "3 séances laissées de côté");
  // Trois exercices inconnus ne font pas trois séances.
  assert.equal(sans([{ raison: "exercice_inconnu", n: 3 }], "muscles"), "Laissé de côté");
});

test("à égalité, aucun n'est dit premier : les ex aequo sont nommés, et au-delà de trois rien ne se détache", () => {
  const phrase = (nom) => { const [, q, ctx] = SCENES.find((s) => s[0] === nom); return M.dire(calculer(L, q, ctx)).phrase.replace(/\u00a0/g, " "); };
  assert.equal(phrase("jours à égalité"), "À égalité en tête : mardi et dimanche.");
  assert.equal(phrase("jours, début à égalité"), "À égalité en tête : mardi, vendredi et dimanche.");
  assert.equal(phrase("jours, rien ne se détache"), "Rien ne se détache.");
  assert.equal(phrase("jours tenus à égalité"), "À égalité en tête : lundi et jeudi.");
  assert.equal(phrase("muscles à égalité"), "À égalité en tête : jambes et poitrine.");
  assert.equal(phrase("types à égalité"), "À égalité en tête : Entraînement et Match.");
  // Un seul premier : la phrase d'avant.
  assert.equal(phrase("jours sans programme"), "Le mardi est ton jour le plus fréquent.");
  const ici = (nom) => { const [, q, ctx] = SCENES.find((s) => s[0] === nom); return M.modele(calculer(L, q, ctx), { now: NOW }).ici; };
  assert.deepEqual([ici("jours sans programme"), ici("jours à égalité")], [1, -1], "aucune barre n'est mise en avant quand deux jours se valent");
});

test("une ligne de valeurs commence par une majuscule", () => {
  for (const [nom, quoi, ctx, cle] of SCENES) if (!cle.startsWith("refus.")) for (const [a] of M.rangs(calculer(L, quoi, ctx), { now: NOW })) assert.equal(a[0], a[0].toUpperCase(), `${nom} : ${a}`);
});

test("ce qui manque est dit, avec le geste qui aide quand il existe", () => {
  for (const [nom, quoi, ctx, cle] of VIDES) {
    const r = calculer(L, quoi, ctx), d = M.dire(r);
    assert.equal(r.etat, "rien", nom);
    assert.equal(d.manque.cle, cle, nom);
    assert.equal(d.phrase, d.manque.phrase);
    assert.equal(M.dessiner(r, { now: NOW }), "", nom);
    for (const t of tout(d)) propre(nom, t);
  }
  assert.deepEqual(["accord_sante", "a_lire", "seance", "cycle", "ressenti"].map((c) => M.dire(calculer(L, ...VIDES.find((v) => v[3] === c).slice(1, 3))).manque.action), ["accord", "lire", "noter", "planning", ""]);
  assert.equal(M.dire(calculer(L, ...VIDES.find((v) => v[3] === "sante_quinze").slice(1, 3))).manque.action, "", "avant 15 ans, aucun bouton ne propose d'accepter");
});

test("les nombres : une allure en secondes, un signe toujours écrit, la bonne unité", () => {
  assert.equal(M.ecart("min/km", -14 / 60), "−14 s/km");
  assert.equal(M.ecart("min/km", 72 / 60), "+1:12 /km");
  assert.equal(M.ecart("km/h", 1.25), "+1,3 km/h");
  assert.equal(M.ecart("kg", 5), "+5 kg");
  assert.equal(M.ecart("min/100 m", 3 / 60), "+3 s/100 m");
  assert.equal(M.valeur("cotation", 63, "Français voie"), "6b");
  assert.equal(M.valeur("/10", 6.5), "6,5 sur 10");
  assert.equal(M.court("min/km", 5.5), "5:30");
  const scene = (n) => { const [, q, ctx] = SCENES.find((s) => s[0] === n); return M.dire(calculer(L, q, ctx)); };
  assert.match(scene("coeur plus vite").chiffre, /^−\d+ s\/km$/);
  assert.match(scene("force plus lourde").chiffre, /^\+\d+(,\d)? kg$/);
  assert.equal(scene("série qui ralentit").chiffre, "+9 s/100 m");
  assert.equal(scene("série régulière").chiffre, "1:30 /100 m");
  assert.equal(scene("cotations en hausse").chiffre, "7A");
  assert.match(scene("efforts à vélo").chiffre, /km\/h$/);
  assert.equal(scene("jours tenus").chiffre, "7 sur 8");
});

test("aller ensemble n'est jamais une cause, et rien ne conseille d'en faire plus", () => {
  for (const [nom, quoi, ctx, cle] of SCENES.filter((s) => /\.(ensemble|oppose)$/.test(s[3]))) assert.ok(M.dire(calculer(L, quoi, ctx)).suite.includes(TEXTES.reponses.cause), `${nom} ${cle}`);
  const feuilles = (o) => (typeof o === "string" ? [o] : Object.values(o).flatMap(feuilles));
  for (const t of feuilles(TEXTES)) assert.doesNotMatch(t, /(?<!\p{L})(à cause|grâce à|provoque|blessure|risque|surentra|médecin|devrais|repose-toi|fais-en plus|score global|1RM|en forme)(?!\p{L})/iu, t);
});

test("deux périodes comparées : deux valeurs, une phrase, le hasard dit", () => {
  const [, q, ctx] = SCENES.find((s) => s[0] === "efforts comparés"), d = M.dire(calculer(L, q, ctx));
  assert.match(d.comparaison.phrase, /^Mieux sur 1, 5, 10, 20 et 30 min\.$/);
  const [, q2, ctx2] = SCENES.find((s) => s[0] === "force plus lourde");
  assert.equal(M.dire(calculer(L, q2, ctx2)).comparaison.phrase, "Les 6 mois d’avant ont trop peu de séances comparables.", "rien avant : la comparaison dit quelle période, et pourquoi");
});

const deScene = (nom, o = {}) => { const [, q, ctx] = SCENES.find((s) => s[0] === nom); return M.dire(calculer(L, q, { ...ctx, ...o })); };
const plat = (t) => t.replace(/\u00a0/g, " ");

test("ce qui ne se compare pas est nommé : cette période, ou celle d'avant, avec sa durée", () => {
  const phrase = (semaines, logs) => { const [, q, ctx] = SCENES.find((s) => s[0] === "force plus lourde"); return M.dire(calculer(L, q, { ...ctx, semaines, comparer: true, ...(logs ? { logs: logs(ctx.logs) } : {}) })).comparaison.phrase; };
  assert.equal(phrase(26), "Les 6 mois d’avant ont trop peu de séances comparables.");
  assert.equal(phrase(52), "L’année d’avant a trop peu de séances comparables.");
  assert.equal(phrase(12, (x) => x.slice(-6)), "Les 12 semaines d’avant ont trop peu de séances comparables.");
  assert.equal(phrase(26, (x) => x.slice(-2)), "Cette période a trop peu de séances comparables.");
});

test("sans changement net, rien n'est dit « pareil » à côté de deux valeurs différentes ; la différence reste dans la variation habituelle", () => {
  const durees = deScene("composer : durée stable");
  assert.equal(plat(durees.phrase), "De 50 min à 1 h : pas de changement net.");
  assert.deepEqual(durees.suite.map(plat), ["La différence reste dans ta variation habituelle, de 10 min."]);
  for (const nom of ["coeur sans changement", "force égale", "composer : durée stable"]) {
    const d = deScene(nom), dit = plat([d.phrase, ...d.suite].join(" "));
    assert.match(dit, /nettement|changement net/, nom);
    assert.match(dit, /La différence reste dans ta variation habituelle, de /, nom);
  }
  // Des séances toutes identiques : une seule valeur, et aucune « variation de 0 ».
  const egales = deScene("composer : durée stable", { logs: SCENES.find((s) => s[0] === "composer : durée stable")[2].logs.map((l) => ({ ...l, details: { ...l.details, duration: 45 } })) });
  assert.equal(plat(egales.phrase), "Au début comme à la fin : 45 min.");
  assert.deepEqual(egales.suite, []);
  // Une nage mêlée à une autre change d'allure sans que rien ne progresse : ni « stable », ni « dans ta variation ».
  const melee = deScene("nage qui change, plusieurs nages");
  assert.equal(melee.phrase, "Ton allure change, mais tes séances ne se comparent pas.");
  assert.deepEqual(melee.suite, []);
  assert.ok(melee.prudence.includes("Tes séances mélangent 2 nages."));
  const feuilles = (o) => (typeof o === "string" ? [o] : Object.values(o).flatMap(feuilles));
  for (const t of feuilles(TEXTES.reponses)) assert.doesNotMatch(t, /reste(nt)? (la|les|le) mêmes?(?!\p{L})/u, t);
  for (const t of feuilles(TEXTES.comparaison)) assert.doesNotMatch(t, /pareil/iu, t);
});

test("une sortie dure est un fait ; ce qu'elle change à la courbe reste une possibilité", () => {
  assert.equal(M.dire({ ...calculer(L, ...SCENES.find((s) => s[0] === "coeur plus vite").slice(1, 3)), prudence: [{ cle: "dures", valeurs: { n: 14 } }] }).prudence[0], "14 sorties ont été ressenties dures : elles peuvent changer la courbe.");
  const feuilles = (o) => (typeof o === "string" ? [o] : Object.values(o).flatMap(feuilles));
  for (const t of feuilles(TEXTES.prudence)) assert.doesNotMatch(t, /ralenti|accélèr|fausse(nt)?(?!\p{L})/iu, t);
});

test("meilleurs efforts : quand la courbe s'arrête avant 90 minutes, la réponse dit pourquoi", () => {
  assert.deepEqual(deScene("efforts à vélo").suite.map(plat), ["Aucune sortie lue n’atteint 1 h."]);
  const [, q, ctx] = SCENES.find((s) => s[0] === "efforts à vélo"), avec = (o, options) => M.dire(calculer(L, q, { ...ctx, options, resumes: Object.fromEntries(Object.entries(ctx.resumes).map(([k, r]) => [k, { ...r, ...o }])) })).suite.map(plat);
  assert.deepEqual(avec({ efforts: { 1: 600, 60: 30000, 90: 44000 } }), [], "toutes les durées y sont : rien à ajouter");
  assert.deepEqual(avec({ puissance: { 5: 260, 30: 220 } }, { mesure: "puissance" }), ["Aucune mesure de puissance n’atteint 1 h."]);
});

test("l'exemple d'une analyse fermée se dessine comme les vrais, sans rien annoncer sur la personne", () => {
  assert.equal(TEXTES.exemple.titre, "Exemple");
  for (const t of Object.values(TEXTES.exemple)) propre("exemple", t);
  for (const [id, sport] of [["coeur", "running"], ["efforts", "cycling"], ["pente", "hiking"], ["muscles", "muscu_gym"], ["cycle", "running"], ["cycle", "football"], ["cycle", "swimming"], ["jours", "running"], ["jours", null], ["sommeil", null], ["composer", "running"], ["composer", null]]) {
    const html = M.exemple(id, { sport, now: NOW }), nom = `${id}, ${sport}`;
    assert.match(html, /<figure/, nom);
    assert.equal((html.match(/<figure/g) || []).length, 1, nom);
    assert.match(html, /<h3[^>]*>Exemple<\/h3>/, `${nom} : son titre est « Exemple »`);
    assert.ok(html.includes(TEXTES.exemple.note), nom);
    assert.match(html, /^<div [^>]*role="img" aria-label="Exemple\. [^"]+"[^>]*><div inert>/, `${nom} : un lecteur d'écran entend « exemple », jamais ses valeurs`);
    assert.doesNotMatch(html, /NaN|undefined|Infinity|laboratoire\.\w/, nom);
  }
});

test("ce qu'une analyse laisse choisir : un vrai choix seulement, et le suivant se calcule", () => {
  const voir = (nom, o) => { const [, q, ctx] = SCENES.find((s) => s[0] === nom); return M.choix(calculer(L, q, ctx), o); };
  assert.deepEqual(voir("force plus lourde"), [], "un seul exercice, un seul nombre de répétitions : rien à choisir");
  assert.deepEqual(voir("rythme régulier"), []);
  const efforts = voir("efforts à vélo");
  assert.ok(efforts.every((c) => c.options.length > 1 && c.options.some((o) => o.id === c.actif) && c.titre && c.libelle));
  const cycles = [{ id: "c1", title: "10 km de février", start: "2026-09-07", end: "2026-11-01" }, { id: "c0", title: "Reprise", start: "2026-06-01", end: "2026-07-05" }];
  const [cycle, contre] = voir("cycle qui aide", { cycles, cycle: "c1" });
  assert.deepEqual([cycle.id, cycle.libelle, cycle.actif, cycle.options.length, cycle.options[1].note], ["cycle", "10 km de février", "c1", 2, "Du 1er juin au 5 juil."]);
  for (const c of [cycle, contre].filter(Boolean)) for (const t of [c.libelle, c.titre, ...c.options.flatMap((o) => [o.libelle, o.note || ""])]) propre(c.id, t);
  assert.deepEqual(M.choisir({ exercice: "a", reps: 8 }, "exercice", "b"), { exercice: "b", reps: undefined }, "un autre exercice a ses propres répétitions");
  assert.deepEqual(M.choisir({}, "reps", "5"), { reps: 5 });
});

test("composer : chaque champ a son nom, ses choix et sa suite ; un filtre retiré disparaît", () => {
  const def = { x: "temps", y: "duree", filtres: { sport: "running" }, semaines: 26 }, vus = M.champs(def, { sports: ["running", "cycling"], terrains: ["Route"], cycles: [{ id: "c1", title: "Reprise", start: "2026-06-01", end: "2026-07-05" }] });
  assert.deepEqual(vus.map((c) => c.id), ["y", "x", "sport", "semaines", "duree", "terrain", "cycle", "jour"]);
  assert.deepEqual(M.champs(def).map((c) => c.id), ["y", "x", "sport", "semaines", "duree", "jour"], "sans terrain ni cycle, rien à filtrer");
  assert.deepEqual(vus.filter((c) => c.rempli).map((c) => c.id), ["sport"]);
  for (const c of vus) { assert.ok(c.options.some((o) => o.id === c.actif), c.id); for (const t of [c.libelle, c.titre, ...c.options.map((o) => o.libelle)]) propre(c.id, t); }
  assert.ok(!vus[0].options.some((o) => o.id === "sommeil") && !vus[1].options.some((o) => o.id === "duree"), "le sommeil reste second, une mesure ne se croise pas avec elle-même");
  assert.deepEqual(M.remplir(def, "sport", ""), { ...def, filtres: {} });
  assert.deepEqual(M.remplir(def, "jour", "0").filtres, { sport: "running", jour: 0 }, "le lundi est un jour comme un autre");
  assert.equal(M.remplir(def, "semaines", "52").semaines, 52);
  assert.deepEqual(def.filtres, { sport: "running" }, "la composition de départ ne change pas");
  assert.deepEqual([M.nomPropose(def), M.nomPropose({ ...def, x: "ressenti" })], ["Durée dans le temps", "Durée selon ressenti"]);
});
