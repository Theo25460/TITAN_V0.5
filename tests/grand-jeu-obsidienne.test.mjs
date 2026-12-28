// Le grand jeu, préparation : les forges d'Obsidienne (tools/grand-jeu/obsidienne). Aucun écran ne les lit encore.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { AUBE, PROFILS, hasard } from "../tools/atlas/robot.mjs";
import { sansSuite } from "../tools/atlas/controle.mjs";
import { enigmes, fautes, plat } from "../tools/grand-jeu/commun/ton.mjs";
import { MAREES, neuf as neufMarees } from "../tools/grand-jeu/marees/maree.mjs";
import TEXTES_MAREES from "../tools/grand-jeu/marees/textes.mjs";
import { INTERIEURS as VISITES_MAREES } from "../tools/grand-jeu/marees/interieurs.mjs";
import { INTERIEURS as VISITES_AUBE, TEXTES as TEXTES_AUBE } from "../tools/grand-jeu/aube/interieurs.mjs";
import { OBSIDIENNE as P, Atlas, agir, alliage, avecSac, entrer, neuf, possibles, recettes } from "../tools/grand-jeu/obsidienne/alliage.mjs";
import T from "../tools/grand-jeu/obsidienne/textes.mjs";
import { INTERIEURS } from "../tools/grand-jeu/obsidienne/interieurs.mjs";
import { debut, jouer } from "../tools/grand-jeu/commun/visites.mjs";
import { DEFENSES, DEFENSES_FABRIQUEES, EFFACES } from "../tools/grand-jeu/obsidienne/effaces.mjs";
import { MINUTES, OTTILIE, QUETES, demande, etat, proposables } from "../tools/grand-jeu/obsidienne/quetes-sport.mjs";
import { ETAPES_OBSIDIENNE } from "../tools/grand-jeu/obsidienne/passage.mjs";
import { epreuves, parties, profils, reprise, sansRecette, situations, visites } from "../tools/grand-jeu/obsidienne/preuve.mjs";
import { fichiers } from "../tools/grand-jeu/obsidienne/batir.mjs";
import ATLAS from "../js/textes/atlas.js";

const code = (f) => { try { f(); return null; } catch (e) { return e.code || e.message; } };
const cles = (o) => new Set(plat(o).map(([c]) => c));
const avec = (...objets) => ({ ...neuf(20), objets: ["lanterne", ...objets] });

test("la région : 23 lieux, 29 chemins, 9 balises, 30 % de plus que l'Aube", () => {
  const t = Atlas.totaux(P);
  assert.deepEqual([t.lieux, t.chemins, t.balises, t.total], [23, 29, 9, 170]);
  assert.equal(t.total, Math.round(Atlas.totaux(AUBE).total * 1.3));
});

test("le paquet se tient : chaque renvoi existe et rien ne double un nom des deux premières régions", () => {
  assert.deepEqual(Object.keys(P).filter((k) => !(k in AUBE)), ["alliages"]);
  for (const [id, c] of Object.entries(P.chemins)) { assert.equal(id, `${c.a}~${c.b}`); assert.ok(P.lieux[c.a] && P.lieux[c.b], id); assert.equal(P.carte.traces[id].length, 9); }
  for (const [id, l] of Object.entries(P.lieux)) { assert.ok(P.carte.lieux[id], id); for (const e of [l.epreuve, l.epreuveAvec?.epreuve].filter(Boolean)) assert.ok(P.epreuves[e], e); if (l.epreuveAvec) assert.ok(P.alliages[l.epreuveAvec.objet]); }
  for (const o of Object.values(P.ouvrages)) assert.ok(P.lieux[o.lieu]);
  for (const [id, s] of Object.entries(P.scenes)) { assert.ok(P.lieux[s.lieu], id); for (const o of s.donne || []) assert.ok(P.objets[o], o); if (s.interieur) assert.equal(INTERIEURS[s.interieur].scene, id); }
  const packs = { "": P, "aube:": AUBE, "marees:": MAREES };
  for (const [tout, region, famille, nom, valeur] of JSON.stringify(P).matchAll(/"!?((?:aube:|marees:)?)(vu|chemin|balise|ouvrage|epreuve|scene|objet|talisman)\.([\w~]+)(?:=(\w+))?"/g)) {
    const pack = packs[region], boite = { vu: pack.lieux, balise: pack.lieux, epreuve: pack.lieux, chemin: pack.chemins, ouvrage: pack.ouvrages, scene: pack.scenes, objet: pack.objets, talisman: pack.objets }[famille];
    assert.ok(boite[nom], tout);
    if (valeur) assert.ok((famille === "scene" ? boite[nom].reponses : boite[nom].choix)[valeur], tout);
  }
  for (const avant of [AUBE, MAREES]) {
    for (const famille of ["lieux", "chemins", "ouvrages", "epreuves", "scenes"]) assert.deepEqual(Object.keys(P[famille]).filter((k) => avant[famille][k]), [], `${avant.id} ${famille}`);
    assert.deepEqual(P.quetes.filter((q) => avant.quetes.some((x) => x.id === q.id)), []);
    // Ce que la personne porte la suit, avec le même genre et la même condition.
    for (const [id, o] of Object.entries(avant.objets)) assert.equal(P.objets[id]?.genre, o.genre, id);
    for (const [id, c] of Object.entries(avant.capes)) assert.deepEqual(P.capes[id]?.si, c.si?.map((j) => (j.includes(":") ? j : `${avant.id}:${j}`)), id);
  }
});

test("un choix payant a toujours une suite", () => assert.deepEqual(sansSuite(P).filter((x) => !P.carte.marques[x.replace(/^\w+\.(\w+)=/, "$1-")]), []));

test("combiner : gratuit, partout, dans les deux sens, et on garde tout", () => {
  const s = avec("semelle", "ponce", "laine"), r = agir(P, s, { v: "combiner", avec: ["ponce", "semelle"] });
  assert.deepEqual([r.cout, r.etat.elan, r.etat.objets], [0, 20, ["lanterne", "semelle", "ponce", "laine", "semelles"]]);
  assert.deepEqual(s.objets.length, 4, "l'état d'avant ne bouge pas");
  const rate = agir(P, s, { v: "combiner", avec: ["ponce", "laine"] });
  assert.deepEqual([rate.etat, rate.evenements[0].t], [s, "rien"]);
  assert.equal(code(() => agir(P, s, { v: "combiner", avec: ["ponce", "verre"] })), "ATLAS_OBJET");
  assert.equal(code(() => agir(P, s, { v: "combiner", avec: ["ponce", "ponce"] })), "ATLAS_OBJET");
  assert.equal(code(() => agir(P, s, { v: "combiner" })), "ATLAS_OBJET");
  assert.equal(code(() => agir(P, r.etat, { v: "combiner", avec: ["semelle", "ponce"] })), "ATLAS_DEJA");
  assert.deepEqual(possibles(P, s), ["semelles"]);
  assert.deepEqual(possibles(P, r.etat), []);
});

test("les recettes : sept, une seule par paire, lisibles sans les avoir faites, et jamais obligatoires pour la porte", () => {
  const paires = Object.values(P.alliages).map((a) => [...a.de].sort().join());
  assert.equal(new Set(paires).size, 7);
  for (const [id, a] of Object.entries(P.alliages)) {
    assert.ok(a.de.length === 2 && a.de.every((o) => P.objets[o].genre === "trouvaille" && Object.values(P.scenes).some((s) => s.donne?.includes(o))), id);
    assert.ok(P.scenes[a.ecrite] && !Object.values(P.scenes).some((s) => s.donne?.includes(id)), id);
    assert.ok(sansRecette(id) && situations({ sans: [`objet.${id}`] }).lieux >= P.balisesPorte, id);
    assert.ok(JSON.stringify([P.chemins, P.scenes, P.lieux]).includes(id), `${id} sert à quelque chose`);
  }
  assert.ok(sansRecette(...Object.keys(P.alliages)), "la porte, sans rien combiner");
  assert.ok(!situations({ sans: ["objet.semelles", "objet.masque", "ouvrage.dalles", "ouvrage.benne"] }).tousLesLieux);
  const s = neuf(9); assert.deepEqual(recettes(P, s), []);
  s.regions.obsidienne.faits["scene.clous"] = "avec"; assert.deepEqual(recettes(P, s), ["carillon"]);
  for (const k of Object.keys(T.presque)) { const [a, b] = k.split("-"); assert.ok(P.objets[a] && P.objets[b] && !alliage(P, a, b), k); }
});

test("le couvre-feu change l'épreuve de l'Artisan, et seulement elle", () => {
  assert.equal(avecSac(P, neuf()), P);
  const q = avecSac(P, avec("couvrefeu"));
  assert.deepEqual([P.lieux.gueule.epreuve, q.lieux.gueule.epreuve], ["artisan", "artisanCouvert"]);
  assert.deepEqual(Object.keys(P.lieux).filter((l) => q.lieux[l] !== P.lieux[l]), ["gueule"]);
});

test("on arrive des Marées avec ce que l'on porte", () => {
  const a = { ...neufMarees(9), objets: ["lanterne", "corde", "table", "sterne"], outil: "corde", talisman: "table", compagnon: "sterne" }, s = entrer(a);
  assert.deepEqual([s.region, s.elan, s.outil, Atlas.ici(P, s).lieu], ["obsidienne", 9, "corde", "marmite"]);
  assert.ok(s.regions.marees);
  assert.deepEqual(entrer(s), s);
  assert.equal(agir(P, s, { v: "equiper", talisman: "lanterne" }).etat.talisman, "lanterne");
});

test("personne ne reste coincé : toutes les situations, puis le retour au village sans un seul Élan", () => {
  const s = situations();
  assert.ok(s.situations > 1_000_000);
  assert.deepEqual([s.bloques, s.sansPorte, s.tousLesLieux], [0, 0, true]);
  assert.ok(situations({ eviter: ["palier~gueule"] }).bloques, "la preuve sait échouer");
  for (let n = 1; n <= 9; n++) { const x = situations({ depart: Object.keys(Atlas.ici(P, reprise(n)).faits) }); assert.deepEqual([x.bloques, x.tousLesLieux], [0, true], `reprise ${n}`); }
  const h = parties(20, 400);
  assert.ok(h.aSec > 100 && h.essais > 500 && h.trouves > 10);
});

test("l'ancienne Aventure : neuf chapitres, neuf balises, des chemins qui se suivent, sans rien combiner", () => {
  assert.deepEqual(new Set(ETAPES_OBSIDIENNE.map((e) => e.balise)), new Set(Object.keys(P.lieux).filter((l) => P.lieux[l].balise)));
  const vus = new Set([P.depart]);
  for (const e of ETAPES_OBSIDIENNE) {
    for (const id of e.chemins) { const c = P.chemins[id]; assert.ok(vus.has(c.a) || vus.has(c.b), id); assert.ok(!JSON.stringify(c.si || []).includes("objet."), id); vus.add(c.a).add(c.b); }
    assert.ok(vus.has(e.balise));
    for (const f of (P.lieux[e.balise].balise || []).filter((x) => !x.startsWith("scene."))) assert.ok(e.faits.includes(f), f);
  }
});

test("les huit profils ouvrent la porte et finissent tout, quel que soit le choix", () => {
  for (const p of profils()) { assert.ok(p.porte <= 12, p.profil); for (const c of p.complets) { assert.ok(c.fin <= 26, `${p.profil} ${c.fin}`); assert.deepEqual([c.depense, c.combines], [170, 7]); } }
});

test("les épreuves : deux façons de gagner aussi larges l'une que l'autre, et courir échoue toujours", () => {
  const liste = epreuves();
  for (const e of liste) {
    assert.ok(e.franchi && e.reconnu && Math.min(e.franchi, e.reconnu) / Math.max(e.franchi, e.reconnu) > 0.8, e.id);
    assert.ok(e.court >= 7 && e.court <= 13 && e.hasard < 0.15, e.id);
    assert.deepEqual([e.presse, e.immobile], ["rate", "rate"], e.id);
    for (const o of e.outils) assert.ok(o.franchi && o.reconnu, `${e.id} ${o.outil}`);
    assert.ok(e.reactions.length, "lire les annonces suffit");
  }
  const suites = [AUBE, MAREES, P].flatMap((x) => Object.values(x.epreuves).map((e) => e.suite.join()));
  assert.equal(new Set(suites).size, suites.length, "aucune suite d'annonces ne revient d'une région à l'autre");
});

test("trois lieux où l'on entre : trois à cinq salles, trois à six minutes, jamais d'impasse", () => {
  assert.deepEqual(Object.keys(INTERIEURS).sort(), ["fonderie", "four", "galerie"]);
  for (const v of visites()) assert.ok(v.salles >= 3 && v.salles <= 5 && !v.impasses && v.court >= 6, v.id);
  for (const i of Object.values(INTERIEURS)) {
    assert.ok(i.minutes >= 3 && i.minutes <= 6);
    assert.deepEqual([P.scenes[i.scene].lieu, P.scenes[i.scene].donne, Object.keys(P.scenes[i.scene].reponses).length], [i.lieu, [i.trouvaille], 2]);
    assert.ok(Object.values(P.scenes[i.scene].reponses).every((r) => !r.cout));
    assert.equal(i.enigme.indices.length, 3);
    assert.ok(!i.enigme.gagne(i.enigme.depart));
    assert.throws(() => jouer(i, debut(i), { t: "finir" }));
    assert.deepEqual(JSON.parse(JSON.stringify(debut(i))), debut(i), "la visite se range telle quelle");
  }
});

test("les indices disent vrai : le dernier suffit à résoudre l'énigme", () => {
  const suivre = (i, gestes) => gestes.reduce((e, g) => { const x = i.enigme.gestes[g]; assert.ok(!x.si || x.si(e), g); return x.faire(e); }, i.enigme.depart);
  assert.ok(INTERIEURS.fonderie.enigme.gagne(suivre(INTERIEURS.fonderie, ["premier", "deuxieme", "troisieme", "quatrieme"])));
  assert.ok(INTERIEURS.galerie.enigme.gagne(suivre(INTERIEURS.galerie, ["garer", "garer", "partir", "sortir", "sortir"])));
  assert.ok(INTERIEURS.four.enigme.gagne(suivre(INTERIEURS.four, ["droite", "droite", "haut", "gauche", "gauche", "haut", "droite", "droite"])));
});

test("trois Effacés : une origine, un point faible, trois niveaux de guet, un lieu qui les apaise", () => {
  assert.equal(new Set(Object.values(EFFACES).map((e) => e.faible)).size, 3);
  for (const [id, e] of Object.entries(EFFACES)) {
    assert.ok(DEFENSES.includes(e.faible) && P.lieux[e.lieu].balise && P.lieux[e.lieu].epreuve === e.epreuve, id);
    assert.deepEqual([e.guet.length, e.approche.length, e.apres.fait.length], [3, 2, 2]);
    for (const k of ["nom", "origine", "geste", "arrivee", "casse", "bien", "mal", "apaisement", "son"]) assert.ok(e[k], `${id}.${k}`);
    assert.equal(T.epreuve[e.epreuve], e.nom);
  }
  for (const [o, d] of Object.entries(DEFENSES_FABRIQUEES)) assert.ok(P.alliages[o] && DEFENSES.includes(d), o);
});

test("les personnages : quatre scènes chacun, seul, à deux, ou sur deux régions", () => {
  const n = {};
  for (const s of [...Object.values(P.scenes), ...Object.values(AUBE.scenes).filter((x) => x.qui === "balt")]) if (s.qui) n[s.qui] = (n[s.qui] || 0) + 1;
  assert.deepEqual([n.brune, n.odile + n.marceau, n.artisan], [4, 4, 4]);
  assert.ok(n.balt >= 4, `Balt : ${n.balt}`);
});

test("les quêtes de sport : n'importe quel sport, jamais plus que d'habitude, jamais pressé", () => {
  assert.equal(Object.keys(QUETES).length, 5);
  assert.doesNotMatch(readFileSync(new URL("../tools/grand-jeu/obsidienne/quetes-sport.mjs", import.meta.url), "utf8"), /Date|setTimeout|expire/);
  for (const p of PROFILS) for (const melange of [false, true]) {
    // Une année du profil, sans une séance de plus. « melange » : des jours tirés au hasard dans la semaine.
    const h = hasard(17), seances = [], actives = [];
    for (let w = 0; w < 52; w++) {
      const n = p.jours(w), jours = [0, 1, 2, 3, 4, 5, 6]; if (n) actives.push(n);
      for (let j = 0; j < n; j++) seances.push({ jour: w * 7 + (melange ? jours.splice(Math.floor(h() * jours.length), 1)[0] : Math.floor((j * 7) / n)), minutes: p.minutes });
    }
    const habitude = [...actives].sort((a, b) => a - b)[Math.floor(actives.length / 2)];
    for (const id of proposables(habitude)) for (const n of QUETES[id].choix?.(habitude) || [1]) for (const accepte of [0, 80, 150]) {
      const fin = Array.from({ length: 160 }, (_, i) => i + 1).find((d) => etat(id, accepte, seances.filter((x) => x.jour < accepte + d), n).finie);
      assert.ok(fin <= (accepte === 80 ? 90 : 35), `${p.nom} ${id} ${n} : ${fin} jours`);
      if (id === "adresse") assert.ok(n <= demande(habitude) && n <= 3);
    }
  }
  const jours = (...l) => l.map((jour) => ({ jour, minutes: MINUTES }));
  assert.equal(etat("tournee", 0, jours(0, 1, 2)).finie, false);
  assert.equal(etat("tournee", 0, jours(0, 40, 90)).finie, true);
  assert.equal(etat("memejour", 0, jours(0, 1, 2, 3, 4, 5, 6)).finie, false);
  assert.equal(etat("memejour", 0, jours(0, 1, 2, 3, 4, 5, 6, 11)).finie, true, "au plus tard au huitième jour actif");
  assert.equal(etat("reponse", 0, jours(6, 7)).finie, false);
  assert.equal(etat("ligne", 5, jours(1)).finie, false);
  for (const q of Object.values(QUETES)) { assert.equal(q.pieces, "petit"); assert.ok(q.signe && q.offre.length <= 2 && q.fin.length <= 2); }
});

test("chaque élément a son texte, et aucun texte n'est de trop", () => {
  const v = new Set(), avant = [cles(ATLAS), cles(TEXTES_MAREES)], herite = (c) => avant.some((x) => x.has(c));
  for (const [id, l] of Object.entries(P.lieux)) {
    v.add(`lieu.${id}`); v.add(`vue.${id}`); v.add(`type.${l.type}`);
    const o = l.releve[0]?.startsWith("ouvrage.") && l.releve[0].slice(8), choix = o && P.ouvrages[o].choix, repris = choix && ETAPES_OBSIDIENNE.some((e) => e.faits.includes(`ouvrage.${o}`));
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
  for (const id of Object.keys(P.objets)) if (!AUBE.objets[id] && !MAREES.objets[id]) { v.add(`objet.${id}`); v.add(`objetAide.${id}`); } else assert.ok(herite(`objet.${id}`), id);
  for (const [id, c] of Object.entries(P.capes)) if (!AUBE.capes[id] && !MAREES.capes[id]) { v.add(`cape.${id}`); if (c.si) v.add(`capeAide.${id}`); } else assert.ok(herite(`cape.${id}`), id);
  for (const id of Object.keys(P.alliages)) { v.add(`alliage.${id}`); v.add(`recette.${id}`); }
  for (const q of P.quetes) { v.add(`quete.${q.id}`); for (const e of q.etapes) v.add(`etape.${q.id}-${e.id}`); }
  for (const m of Object.keys(P.carte.marques)) v.add(`marque.${m}`);
  const a = cles(T);
  assert.deepEqual([...v].filter((c) => !a.has(c)), []);
  assert.deepEqual([...a].filter((c) => !v.has(c) && !/^(combiner|presque|ferme|carte)\.|\.l[23]$/.test(c)), []);
});

test("le ton : douze mots par phrase, pas de tiret long, aucun genre supposé, personne n'est pressé ni jugé", () => {
  const textes = [...plat(T), ...plat(INTERIEURS), ...plat(EFFACES), ...plat(OTTILIE), ...plat(QUETES), ...enigmes(INTERIEURS)];
  assert.ok(textes.length > 700);
  assert.deepEqual(fautes(textes), []);
});

test("rien n'est recopié d'une région à l'autre : ni une phrase, ni un titre", () => {
  // Les mots des règles et des quêtes se répètent exprès : on ne réapprend pas un geste à chaque région.
  const phrases = (o) => plat(o).flatMap(([c, t]) => (/^(geste|gesteAide|etape|carte|ferme|type|parler|qui)\./.test(c) ? [] : t.split(/(?<=[.!?…])\s+/).map((x) => x.replace(/[«»\s]+/g, " ").trim()).filter((x) => x.split(" ").length >= 4)));
  const deja = new Set([...phrases(ATLAS), ...phrases(TEXTES_MAREES), ...phrases(VISITES_MAREES), ...phrases(VISITES_AUBE), ...phrases(TEXTES_AUBE)]), ici = [...phrases(T), ...phrases(INTERIEURS), ...phrases(EFFACES), ...phrases(QUETES)];
  // Le refrain du Premier Passeur revient exprès dans chaque région.
  assert.deepEqual([...new Set(ici.filter((x) => deja.has(x)))].filter((x) => !/C’est encore loin/.test(x)), []);
  const titres = (x) => Object.values(x.scene).map((s) => s.titre).filter(Boolean), avant = new Set([...titres(ATLAS), ...titres(TEXTES_MAREES)]);
  assert.deepEqual(titres(T).filter((t) => avant.has(t)), []);
  assert.equal(new Set(titres(T)).size, titres(T).length);
});

test("les fichiers dessinés sont à jour, et la région a la forme de celle de l'Aube", () => {
  const dossier = new URL("../tools/grand-jeu/obsidienne/", import.meta.url), lire = (u) => readFileSync(u, "utf8");
  for (const [f, contenu] of Object.entries(fichiers())) assert.equal(lire(new URL(f, dossier)), contenu, `node tools/grand-jeu/obsidienne/batir.mjs (${f})`);
  const aube = JSON.parse(lire(new URL("../tools/atlas-3d/donnees/aube.region.json", import.meta.url))), m = JSON.parse(fichiers()["obsidienne.region.json"]);
  assert.deepEqual(Object.keys(aube).filter((k) => !(k in m)), ["pano"]);
  assert.deepEqual(Object.keys(m).filter((k) => !(k in aube)), ["recipes"]);
  const formes = (l) => new Set(l.flatMap(Object.keys));
  for (const [k, plus] of [["places", ["trialWith"]], ["paths", []]]) assert.deepEqual([...formes(m[k])].filter((x) => !formes(aube[k]).has(x)), plus);
  for (const f of readdirSync(dossier)) assert.doesNotMatch(lire(new URL(f, dossier)), /[—–]/, f);
});
