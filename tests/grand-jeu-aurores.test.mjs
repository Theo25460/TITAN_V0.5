// Le grand jeu, préparation : la citadelle des Aurores (tools/grand-jeu/aurores). Aucun écran ne la lit encore.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { AUBE } from "../tools/atlas/robot.mjs";
import { sansSuite } from "../tools/atlas/controle.mjs";
import { enigmes, fautes, plat } from "../tools/grand-jeu/commun/ton.mjs";
import { repetees } from "../tools/grand-jeu/commun/repetitions.mjs";
import { debut, jouer } from "../tools/grand-jeu/commun/visites.mjs";
import { neuf as neufObsidienne } from "../tools/grand-jeu/obsidienne/alliage.mjs";
import TEXTES_MAREES from "../tools/grand-jeu/marees/textes.mjs";
import TEXTES_OBSIDIENNE from "../tools/grand-jeu/obsidienne/textes.mjs";
import { AURORES as P, Atlas, agir, entrer, hauteurs, lisibles, motif, neuf, sousLaNeige, tropPlats } from "../tools/grand-jeu/aurores/neige.mjs";
import T from "../tools/grand-jeu/aurores/textes.mjs";
import { INTERIEURS } from "../tools/grand-jeu/aurores/interieurs.mjs";
import { DEFENSES, EFFACES } from "../tools/grand-jeu/aurores/effaces.mjs";
import { ETAPES_AURORES } from "../tools/grand-jeu/aurores/passage.mjs";
import { comparer, epreuves, parties, profils, reprise, situations, visites } from "../tools/grand-jeu/aurores/preuve.mjs";
import { fichiers } from "../tools/grand-jeu/aurores/batir.mjs";
import ATLAS from "../js/textes/atlas.js";

const require = createRequire(import.meta.url), MAREES = require("../tools/grand-jeu/marees/atlas-marees.js"), OBSIDIENNE = require("../tools/grand-jeu/obsidienne/atlas-obsidienne.js");
const AVANT = [AUBE, MAREES, OBSIDIENNE], code = (f) => { try { f(); return null; } catch (e) { return e.code || e.message; } };
const cles = (o) => new Set(plat(o).map(([c]) => c));
const a = (lieu, ...faits) => { const s = neuf(20); Atlas.ici(P, s).lieu = lieu; for (const f of [`vu.${lieu}`, ...faits]) Atlas.ici(P, s).faits[f] = 1; return s; };
const lignes = (id) => ["l1", "l2", "l3"].map((k) => T.scene[id][k]).filter(Boolean);
const scenesDe = (qui) => Object.keys(P.scenes).filter((id) => P.scenes[id].qui === qui);

test("la région : 22 lieux, 29 chemins, 9 balises, 45 % de plus que l'Aube", () => {
  const t = Atlas.totaux(P);
  assert.deepEqual([t.lieux, t.chemins, t.balises, t.total], [22, 29, 9, 190]);
  assert.equal(t.total, Math.round(Atlas.totaux(AUBE).total * 1.45));
});

test("le paquet se tient : chaque renvoi existe et rien ne double un nom des trois premières régions", () => {
  assert.deepEqual(Object.keys(P).filter((k) => !(k in AUBE)), []);
  for (const [id, c] of Object.entries(P.chemins)) { assert.equal(id, `${c.a}~${c.b}`); assert.ok(P.lieux[c.a] && P.lieux[c.b], id); assert.equal(P.carte.traces[id].length, 9); assert.equal(!!c.neige, (c.si || []).includes(`lu.${id}`), id); }
  for (const [id, l] of Object.entries(P.lieux)) { assert.ok(P.carte.lieux[id], id); if (l.epreuve) assert.ok(P.epreuves[l.epreuve], id); }
  for (const o of Object.values(P.ouvrages)) assert.ok(P.lieux[o.lieu]);
  for (const [id, s] of Object.entries(P.scenes)) { assert.ok(P.lieux[s.lieu], id); for (const o of s.donne || []) assert.ok(P.objets[o], o); if (s.interieur) assert.equal(INTERIEURS[s.interieur].scene, id); }
  const packs = { "": P, "aube:": AUBE, "marees:": MAREES, "obsidienne:": OBSIDIENNE };
  for (const [tout, region, famille, nom, valeur] of JSON.stringify(P).matchAll(/"!?((?:aube:|marees:|obsidienne:)?)(vu|lu|chemin|balise|ouvrage|epreuve|scene|objet|talisman)\.([\w~]+)(?:=(\w+))?"/g)) {
    const pack = packs[region], boite = { vu: pack.lieux, balise: pack.lieux, epreuve: pack.lieux, chemin: pack.chemins, lu: pack.chemins, ouvrage: pack.ouvrages, scene: pack.scenes, objet: pack.objets, talisman: pack.objets }[famille];
    assert.ok(boite[nom], tout);
    if (famille === "lu") assert.ok(boite[nom].neige, tout);
    if (valeur) assert.ok((famille === "scene" ? boite[nom].reponses : boite[nom].choix)[valeur], tout);
  }
  for (const avant of AVANT) {
    for (const famille of ["lieux", "chemins", "ouvrages", "epreuves", "scenes"]) assert.deepEqual(Object.keys(P[famille]).filter((k) => avant[famille][k]), [], `${avant.id} ${famille}`);
    assert.deepEqual(P.quetes.filter((q) => avant.quetes.some((x) => x.id === q.id)), []);
    // Ce que la personne porte la suit, avec le même genre et la même condition.
    for (const [id, o] of Object.entries(avant.objets)) assert.equal(P.objets[id]?.genre, o.genre, id);
    for (const [id, c] of Object.entries(avant.capes)) assert.deepEqual(P.capes[id]?.si, c.si?.map((j) => (j.includes(":") ? j : `${avant.id}:${j}`)), id);
  }
});

test("un choix payant a toujours une suite", () => assert.deepEqual(sansSuite(P).filter((x) => !P.carte.marques[x.replace(/^\w+\.(\w+)=/, "$1-")]), []));

test("lire la neige : d'en haut, gratuit, et ce qui est lu reste lu", () => {
  const s = a("creneaux"), r = agir(P, s, { v: "voyager", lire: true });
  assert.deepEqual([r.cout, r.etat.elan, Atlas.ici(P, r.etat).lieu], [0, 20, "creneaux"]);
  assert.deepEqual(r.evenements[0].chemins.sort(), ["remise~crevasse", "sapin~clocher", "serre~chute"]);
  assert.deepEqual(lisibles(P, s).length, 3, "l'état d'avant ne bouge pas");
  const encore = agir(P, r.etat, { v: "voyager", lire: true });
  assert.deepEqual([encore.etat, encore.evenements[0].chemins], [r.etat, []], "regarder deux fois n'est pas une erreur");
  assert.equal(code(() => agir(P, a("borne"), { v: "voyager", lire: true })), "ATLAS_HAUTEUR");
  const avant = a("sapin"), apres = a("sapin", "lu.sapin~clocher"), sortie = (x) => Atlas.sorties(P, x).find((o) => o.id === "sapin~clocher");
  assert.equal(sortie(avant), undefined, "sans la lanterne, on ne sait même pas qu'il y a un sentier");
  assert.equal(sortie({ ...avant, talisman: "lanterne" }).ok, false, "avec elle, on voit que quelque chose dort là, pas où il mène");
  assert.deepEqual([sortie(apres).ok, sortie(apres).cout], [true, 2]);
  assert.notEqual(code(() => agir(P, avant, { v: "voyager", chemin: "sapin~clocher" })), null);
  assert.equal(Atlas.ici(P, agir(P, apres, { v: "voyager", chemin: "sapin~clocher" }).etat).lieu, "clocher");
});

test("un sentier ne se lit jamais depuis l'un de ses bouts, et trois demandent une lumière de côté", () => {
  assert.deepEqual(hauteurs().sort(), ["aiguille", "clocher", "creneaux", "observatoire", "terrasse"]);
  assert.equal(sousLaNeige().length, 15);
  for (const id of sousLaNeige()) assert.ok(!Object.keys(P.chemins[id].neige).some((h) => id.split("~").includes(h)), id);
  const rasants = sousLaNeige().filter((id) => Object.values(P.chemins[id].neige).some((si) => si.length));
  assert.deepEqual(rasants.sort(), ["cuisine~biblio", "plaine~observatoire", "terrasse~pente"]);
  assert.deepEqual([tropPlats(P, a("terrasse")), lisibles(P, a("terrasse"))], [["plaine~observatoire"], []]);
  assert.deepEqual(lisibles(P, a("terrasse", "balise.plaine")), ["plaine~observatoire"]);
  assert.deepEqual(motif(P, neuf(), "lu.sapin~clocher"), { cle: "neige" });
  assert.deepEqual(motif(P, { ...neuf(), objets: ["plis"], talisman: "plis" }, "lu.sapin~clocher"), { cle: "neige", depuis: ["creneaux"] });
  assert.deepEqual(motif(P, neuf(), "balises.6"), Atlas.motif(P, neuf(), "balises.6"));
});

test("le tour du Premier Passeur se voit dès le premier jour, et se referme sur lui-même", () => {
  const ronde = Object.values(P.chemins).filter((c) => c.trace), n = {};
  for (const c of ronde) { assert.ok(!c.neige && !c.si); for (const l of [c.a, c.b]) n[l] = (n[l] || 0) + 1; }
  assert.deepEqual(n, { borne: 2, sapin: 2, foyers: 2, etoiles: 2 });
  assert.deepEqual(P.scenes.boucle.si.filter((x) => x.startsWith("chemin.")).length, ronde.length, "la borne ne revient qu'une fois le tour fait");
});

test("on arrive d'Obsidienne avec ce que l'on porte", () => {
  const o = { ...neufObsidienne(9), objets: ["lanterne", "corde", "diapason", "agnelle"], outil: "corde", talisman: "diapason", compagnon: "agnelle" }, s = entrer(o);
  assert.deepEqual([s.region, s.elan, s.outil, s.talisman, Atlas.ici(P, s).lieu], ["aurores", 9, "corde", "diapason", "cuisine"]);
  assert.ok(s.regions.obsidienne);
  assert.deepEqual(entrer(s), s);
  assert.equal(agir(P, s, { v: "equiper", talisman: "lanterne" }).etat.talisman, "lanterne");
});

test("personne ne reste coincé : toutes les situations, puis le retour au village sans un seul Élan", () => {
  const s = situations();
  assert.ok(s.situations > 30_000);
  assert.deepEqual([s.bloques, s.sansPorte, s.tousLesLieux], [0, 0, true]);
  assert.ok(situations({ eviter: ["terrasse~pente"] }).bloques, "la preuve sait échouer");
  assert.ok(situations({ aveugles: ["creneaux"] }).sansPorte, "sans les créneaux, elle le dit aussi");
  for (let n = 1; n <= 9; n++) { const x = situations({ depart: Object.keys(Atlas.ici(P, reprise(n)).faits) }); assert.deepEqual([x.bloques, x.tousLesLieux], [0, true], `reprise ${n}`); }
  const h = parties(20, 400);
  assert.ok(h.aSec > 100 && h.regards > 100 && h.lus > 50);
});

test("l'ancienne Aventure : neuf chapitres, neuf balises, des chemins qui se suivent, et chacun déjà lu", () => {
  assert.deepEqual(new Set(ETAPES_AURORES.map((e) => e.balise)), new Set(Object.keys(P.lieux).filter((l) => P.lieux[l].balise)));
  const vus = new Set([P.depart]);
  for (const e of ETAPES_AURORES) {
    for (const id of e.chemins) { const c = P.chemins[id]; assert.ok(vus.has(c.a) || vus.has(c.b), id); if (c.neige) assert.ok(e.faits.includes(`lu.${id}`), id); vus.add(c.a).add(c.b); }
    assert.ok(vus.has(e.balise));
    for (const f of (P.lieux[e.balise].balise || []).filter((x) => !x.startsWith("scene."))) assert.ok(e.faits.includes(f), f);
  }
});

test("les huit profils ouvrent la porte et finissent tout, quel que soit le choix", () => {
  for (const p of profils()) { assert.ok(p.porte <= 12, p.profil); for (const c of p.complets) { assert.ok(c.fin <= 28, `${p.profil} ${c.fin}`); assert.equal(c.depense, 190); } }
});

test("de une à cinq séances par semaine : la région est un peu plus longue que la précédente, jamais beaucoup", () => {
  for (const x of comparer()) {
    assert.ok(x.aurores[0] - x.obsidienne[0] <= 1 && x.aurores[0] >= x.obsidienne[0], `porte, ${x.seances}`);
    assert.ok(x.aurores[1] > x.obsidienne[1] && x.aurores[1] - x.obsidienne[1] <= 3, `fin, ${x.seances}`);
  }
});

test("les épreuves : deux façons de gagner aussi larges l'une que l'autre, et courir échoue toujours", () => {
  for (const e of epreuves()) {
    assert.ok(e.franchi && e.reconnu && Math.min(e.franchi, e.reconnu) / Math.max(e.franchi, e.reconnu) > 0.8, e.id);
    assert.ok(e.court >= 7 && e.court <= 13 && e.hasard < 0.15, e.id);
    assert.deepEqual([e.presse, e.immobile], ["rate", "rate"], e.id);
    for (const o of e.outils) assert.ok(o.franchi && o.reconnu, `${e.id} ${o.outil}`);
    assert.ok(e.reactions.length, "lire les annonces suffit");
  }
  const suites = [...AVANT, P].flatMap((x) => Object.values(x.epreuves).map((e) => e.suite.join()));
  assert.equal(new Set(suites).size, suites.length, "aucune suite d'annonces ne revient d'une région à l'autre");
});

test("trois lieux où l'on entre : trois à cinq salles, trois à six minutes, jamais d'impasse", () => {
  assert.deepEqual(Object.keys(INTERIEURS).sort(), ["biblio", "crevasse", "observatoire"]);
  for (const v of visites()) assert.ok(v.salles >= 3 && v.salles <= 5 && !v.impasses && v.court >= 6, v.id);
  for (const i of Object.values(INTERIEURS)) {
    assert.ok(i.minutes >= 3 && i.minutes <= 6);
    assert.deepEqual([P.scenes[i.scene].lieu, P.scenes[i.scene].donne], [i.lieu, [i.trouvaille]]);
    assert.ok(Object.values(P.scenes[i.scene].reponses).every((r) => !r.cout));
    assert.equal(i.enigme.indices.length, 3);
    assert.ok(!i.enigme.gagne(i.enigme.depart));
    assert.throws(() => jouer(i, debut(i), { t: "finir" }));
    assert.deepEqual(JSON.parse(JSON.stringify(debut(i))), debut(i), "la visite se range telle quelle");
  }
});

test("les indices disent vrai : le dernier suffit à résoudre l'énigme", () => {
  const suivre = (i, gestes) => gestes.reduce((e, g) => { const x = i.enigme.gestes[g]; assert.ok(!x.si || x.si(e), g); return x.faire(e); }, i.enigme.depart);
  for (const [id, gestes] of [["biblio", ["traces", "lievre", "animaux", "hermine"]], ["observatoire", ["droite", "droite", "baisser", "baisser"]], ["crevasse", ["dort", "encore", "dernier", "prochain", "nuit"]]]) assert.ok(INTERIEURS[id].enigme.gagne(suivre(INTERIEURS[id], gestes)), id);
});

test("trois Effacés : une origine, un point faible, trois niveaux de guet, un lieu qui les apaise", () => {
  assert.equal(new Set(Object.values(EFFACES).map((e) => e.faible)).size, 3);
  for (const [id, e] of Object.entries(EFFACES)) {
    assert.ok(DEFENSES.includes(e.faible) && P.lieux[e.lieu].balise, id);
    // Deux s'apaisent par une épreuve. À la cloche, on rapporte ce qu'elle a perdu.
    if (e.rend) assert.ok(!P.lieux[e.lieu].epreuve && P.lieux[e.lieu].balise.includes(e.rend), id); else { assert.equal(P.lieux[e.lieu].epreuve, e.epreuve, id); assert.equal(T.epreuve[e.epreuve], e.nom); }
    assert.deepEqual([e.guet.length, e.approche.length, e.apres.fait.length], [3, 2, 2]);
    for (const k of ["nom", "origine", "geste", "arrivee", "casse", "bien", "mal", "apaisement", "son"]) assert.ok(e[k], `${id}.${k}`);
  }
  assert.equal(Object.values(EFFACES).filter((e) => e.rend).length, 1);
});

test("les personnages : quatre scènes chacun, et chacun sa voix", () => {
  for (const qui of ["edda", "siv", "halvard", "nils", "sentinelle"]) assert.equal(scenesDe(qui).length, 4, qui);
  // Edda compte. Tout le temps.
  for (const id of scenesDe("edda")) assert.match(Object.values(T.scene[id]).join(" "), /(?<!\p{L})(deux|neuf|dix|trente-deux|cent|soixante|trois)(?!\p{L})/iu, id);
  // Nils ne fait que poser des questions. Sauf une fois, tout à la fin.
  const dits = (id) => [...lignes(id), ...Object.keys(P.scenes[id].reponses).flatMap((c) => [...T.scene[id][`${c}Suite`].matchAll(/«([^»]+)»/g)].map((m) => m[1].trim()))];
  for (const id of scenesDe("nils")) for (const x of id === "ciel" ? lignes(id) : dits(id)) assert.match(x, /\?$/, `${id} · ${x}`);
  assert.equal(dits("ciel").filter((x) => /\.$/.test(x)).length, 2, "les deux réponses de Nils");
  // Siv dit ce que pense le chien. Il est dans chaque scène.
  for (const id of scenesDe("siv")) assert.match(Object.values(T.scene[id]).join(" "), /Ours/, id);
  assert.match(lignes("peur").at(-1), /J’ai eu peur\. Moi\./);
  // Halvard range tout, lui compris.
  for (const id of scenesDe("halvard")) assert.match(Object.values(T.scene[id]).join(" "), /rayon|rang|fiche|étagère/i, id);
  // La Sentinelle regarde derrière. Son prénom n'arrive que dans la scène qui le rend.
  for (const id of scenesDe("sentinelle")) { assert.match(Object.values(T.scene[id]).join(" "), /derrière|compte/i, id); if (id !== "sentinelle") assert.doesNotMatch(JSON.stringify(T.scene[id]), /Hermine/, id); }
});

test("les scènes ne sortent pas du même moule", () => {
  const part = (pack, t) => { const n = {}; for (const [id, sc] of Object.entries(pack.scenes)) { const k = `${["l1", "l2", "l3"].filter((l) => t[id][l]).length}x${Object.keys(sc.reponses).length}`; n[k] = (n[k] || 0) + 1; } return Math.max(...Object.values(n)) / Object.keys(pack.scenes).length; };
  const ici = part(P, T.scene);
  assert.ok(ici < 0.4 && ici < part(MAREES, TEXTES_MAREES.scene), `${ici}`);
  const seules = Object.values(P.scenes).filter((s) => Object.keys(s.reponses).length === 1);
  assert.ok(seules.length >= 8, "des scènes où il n'y a rien à choisir");
});

test("chaque élément a son texte, et aucun texte n'est de trop", () => {
  const v = new Set(), avant = [cles(ATLAS), cles(TEXTES_MAREES), cles(TEXTES_OBSIDIENNE)], herite = (c) => avant.some((x) => x.has(c)), ancien = (famille, id) => AVANT.some((x) => x[famille][id]);
  for (const [id, l] of Object.entries(P.lieux)) {
    v.add(`lieu.${id}`); v.add(`vue.${id}`); v.add(`type.${l.type}`);
    const o = l.releve[0]?.startsWith("ouvrage.") && l.releve[0].slice(8), choix = o && P.ouvrages[o].choix, repris = choix && ETAPES_AURORES.some((e) => e.faits.includes(`ouvrage.${o}`));
    if (choix) for (const c of [...Object.keys(choix), ...(repris ? ["ancien"] : [])]) v.add(`refait.${id}-${c}`); else if (l.releve.length) v.add(`refait.${id}`);
  }
  for (const [id, o] of Object.entries(P.ouvrages)) { v.add(`ouvrage.${id}`); v.add(`ouvrageFait.${id}`); for (const c of Object.keys(o.choix || {})) v.add(`maniere.${id}-${c}`); }
  for (const [id, sc] of Object.entries(P.scenes)) {
    v.add(`scene.${id}.titre`); v.add(`scene.${id}.l1`);
    if (sc.qui) { v.add(`qui.${sc.qui}`); v.add(`parler.${sc.qui}`); }
    for (const [c, r] of Object.entries(sc.reponses)) { v.add(`scene.${id}.${c}`); if (!r.attendre) v.add(`scene.${id}.${c}Suite`); }
    const l = Object.keys(T.scene[id]).filter((k) => /^l\d$/.test(k)); assert.ok(l.length <= 3); l.forEach((k, i) => assert.equal(k, `l${i + 1}`));
  }
  for (const [id, ep] of Object.entries(P.epreuves)) { v.add(`epreuve.${id}`); for (const g of ep.suite) { v.add(`geste.${g}`); v.add(`gesteAide.${g}`); } }
  for (const id of Object.keys(P.objets)) if (!ancien("objets", id)) { v.add(`objet.${id}`); v.add(`objetAide.${id}`); } else assert.ok(herite(`objet.${id}`) || herite(`alliage.${id}`), id);
  for (const [id, c] of Object.entries(P.capes)) if (!ancien("capes", id)) { v.add(`cape.${id}`); if (c.si) v.add(`capeAide.${id}`); } else assert.ok(herite(`cape.${id}`), id);
  for (const q of P.quetes) { v.add(`quete.${q.id}`); for (const e of q.etapes) v.add(`etape.${q.id}-${e.id}`); }
  for (const m of Object.keys(P.carte.marques)) v.add(`marque.${m}`);
  const ecrits = cles(T);
  assert.deepEqual([...v].filter((c) => !ecrits.has(c)), []);
  assert.deepEqual([...ecrits].filter((c) => !v.has(c) && !/^(neige|ferme|carte)\.|\.l[23]$/.test(c)), []);
});

test("le ton : douze mots par phrase, pas de tiret long, aucun genre supposé, personne n'est pressé ni jugé", () => {
  const textes = [...plat(T), ...plat(INTERIEURS), ...plat(EFFACES), ...enigmes(INTERIEURS)];
  assert.ok(textes.length > 650, `${textes.length}`);
  assert.deepEqual(fautes(textes), []);
});

test("rien n'est recopié d'une région à l'autre : ni une phrase, ni un titre, ni un prénom", () => {
  assert.deepEqual(repetees({ textes: [T, INTERIEURS, EFFACES], scenes: T.scene, gens: T.qui, plus: ["Hermine", "Ours"] }, "aurores"), []);
});

test("les fichiers dessinés sont à jour, et la région a la forme de celle de l'Aube", () => {
  const dossier = new URL("../tools/grand-jeu/aurores/", import.meta.url), lire = (u) => readFileSync(u, "utf8");
  for (const [f, contenu] of Object.entries(fichiers())) assert.equal(lire(new URL(f, dossier)), contenu, `node tools/grand-jeu/aurores/batir.mjs (${f})`);
  const aube = JSON.parse(lire(new URL("../tools/atlas-3d/donnees/aube.region.json", import.meta.url))), m = JSON.parse(fichiers()["aurores.region.json"]);
  assert.deepEqual(Object.keys(aube).filter((k) => !(k in m)), ["pano"]);
  assert.deepEqual(Object.keys(m).filter((k) => !(k in aube)), []);
  const formes = (l) => new Set(l.flatMap(Object.keys));
  for (const [k, plus] of [["places", ["lookout"]], ["paths", ["ring", "snow"]]]) assert.deepEqual([...formes(m[k])].filter((x) => !formes(aube[k]).has(x)).sort(), plus);
  for (const f of readdirSync(dossier)) assert.doesNotMatch(lire(new URL(f, dossier)), /[—–]/, f);
});
