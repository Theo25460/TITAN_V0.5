// Le grand jeu, préparation : la région des Marées (tools/grand-jeu/marees). Aucun écran ne la lit encore.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { AUBE, PROFILS } from "../tools/atlas/robot.mjs";
import { sansSuite } from "../tools/atlas/controle.mjs";
import { BANNIES, MOTS_PAR_PHRASE } from "../tools/ecriture.mjs";
import { MAREES as P, Atlas, agir, entrer, maree, neuf, sorties } from "../tools/grand-jeu/marees/maree.mjs";
import T from "../tools/grand-jeu/marees/textes.mjs";
import { COMMUN, INTERIEURS, debut, jouer, possibles } from "../tools/grand-jeu/marees/interieurs.mjs";
import { DEFENSES, EFFACES } from "../tools/grand-jeu/marees/effaces.mjs";
import { FANTIN, MINUTES, QUETES, demande, etat, proposables } from "../tools/grand-jeu/marees/quetes-sport.mjs";
import { ETAPES_MAREES } from "../tools/grand-jeu/marees/passage.mjs";
import { epreuves, parties, profils, reprise, situations, visites } from "../tools/grand-jeu/marees/preuve.mjs";
import { fichiers } from "../tools/grand-jeu/marees/batir.mjs";
import ATLAS from "../js/textes/atlas.js";

const code = (f) => { try { f(); return null; } catch (e) { return e.code || e.message; } };
/** Tous les textes d'un objet, avec leur clé. Une fonction de l'énigme se lit à part. */
const plat = (o, c = "") => (typeof o === "string" ? [[c, o]] : o && typeof o === "object" ? Object.entries(o).flatMap(([k, v]) => plat(v, c ? `${c}.${k}` : k)) : []);
const cles = (o) => new Set(plat(o).map(([c]) => c));

test("la région : 22 lieux, 27 chemins, 9 balises, 15 % de plus que l'Aube", () => {
  const t = Atlas.totaux(P);
  assert.deepEqual([t.lieux, t.chemins, t.balises, t.total], [22, 27, 9, 151]);
  assert.equal(t.total, Math.round(Atlas.totaux(AUBE).total * 1.15));
});

test("le paquet se tient : chaque renvoi existe et rien ne double un nom de l'Aube", () => {
  assert.deepEqual(Object.keys(P).filter((k) => !(k in AUBE)), ["maree"]);
  for (const [id, c] of Object.entries(P.chemins)) { assert.equal(id, `${c.a}~${c.b}`); assert.ok(P.lieux[c.a] && P.lieux[c.b], id); assert.ok([undefined, "basse", "haute"].includes(c.maree), id); assert.equal(P.carte.traces[id].length, 9); }
  for (const [id, l] of Object.entries(P.lieux)) { assert.ok(P.carte.lieux[id], id); for (const e of [l.epreuve, l.epreuveBasse].filter(Boolean)) assert.ok(P.epreuves[e], e); }
  for (const o of Object.values(P.ouvrages)) assert.ok(P.lieux[o.lieu]);
  for (const [id, s] of Object.entries(P.scenes)) { assert.ok(P.lieux[s.lieu], id); for (const o of s.donne || []) assert.ok(P.objets[o], o); if (s.interieur) assert.equal(INTERIEURS[s.interieur].scene, id); }
  const jetons = JSON.stringify(P).matchAll(/"!?((?:aube:)?)(vu|chemin|balise|ouvrage|epreuve|scene|objet|talisman)\.([\w~]+)(?:=(\w+))?"/g);
  for (const [tout, aube, famille, nom, valeur] of jetons) {
    const pack = aube ? AUBE : P, boite = { vu: pack.lieux, balise: pack.lieux, epreuve: pack.lieux, chemin: pack.chemins, ouvrage: pack.ouvrages, scene: pack.scenes, objet: pack.objets, talisman: pack.objets }[famille];
    assert.ok(boite[nom], tout);
    if (valeur) assert.ok((famille === "scene" ? boite[nom].reponses : boite[nom].choix)[valeur], tout);
  }
  for (const famille of ["lieux", "chemins", "ouvrages", "epreuves", "scenes"]) assert.deepEqual(Object.keys(P[famille]).filter((k) => AUBE[famille][k]), [], famille);
  assert.deepEqual(P.quetes.filter((q) => AUBE.quetes.some((x) => x.id === q.id)), []);
  for (const [id, o] of Object.entries(AUBE.objets)) assert.equal(P.objets[id]?.genre, o.genre, id);
  for (const id of Object.keys(AUBE.capes)) assert.ok(P.capes[id], id);
});

test("un choix payant a toujours une suite", () => assert.deepEqual(sansSuite(P).filter((x) => !P.carte.marques[x.replace(/^\w+\.(\w+)=/, "$1-")]), []));

test("la marée tourne à chaque voyage, le sable demande la basse, le canot la haute, attendre est gratuit", () => {
  let s = { ...neuf(20) };
  assert.equal(maree(P, s), "basse");
  s = agir(P, s, { v: "voyager", chemin: "port~cale" }).etat;
  assert.equal(maree(P, s), "haute");
  s = agir(P, s, { v: "voyager", chemin: "port~cale" }).etat;
  const avant = s.elan;
  s = agir(P, s, { v: "voyager", attendre: true }).etat;
  assert.deepEqual([s.elan, maree(P, s), Atlas.ici(P, s).lieu], [avant, "haute", "port"]);
  assert.equal(code(() => agir(P, s, { v: "voyager", chemin: "port~estran" })), "ATLAS_MAREE");
  assert.equal(sorties(P, s).find((x) => x.id === "port~estran").attend, "basse");
  assert.equal(agir(P, agir(P, s, { v: "voyager", attendre: true }).etat, { v: "voyager", chemin: "port~estran" }).cout, 1);
});

test("on arrive de l'Aube avec ce que l'on porte", () => {
  const a = { ...Atlas.nouveau(AUBE), elan: 9, objets: ["lanterne", "corde"], outil: "corde" }, s = entrer(a);
  assert.deepEqual([s.region, s.elan, s.outil, Atlas.ici(P, s).lieu], ["marees", 9, "corde", "port"]);
  assert.ok(s.regions.aube);
  assert.deepEqual(entrer(s), s);
});

test("personne ne reste coincé : toutes les situations, puis le retour au port sans un seul Élan", () => {
  const s = situations();
  assert.ok(s.situations > 20000);
  assert.deepEqual([s.impasses, s.sansPorte, s.tousLesLieux], [[], 0, true]);
  assert.ok(situations({ eviter: "seche~passe" }).impasses.length, "la preuve sait échouer");
  for (let n = 0; n <= 9; n++) assert.deepEqual(situations({ depart: Object.keys(Atlas.ici(P, reprise(n)).faits) }).impasses, [], `reprise ${n}`);
  const h = parties(20, 400);
  assert.ok(h.aSec > 100 && h.attentesMax <= 8);
});

test("l'ancienne Aventure : neuf chapitres, neuf balises, des chemins qui se suivent", () => {
  assert.deepEqual(new Set(ETAPES_MAREES.map((e) => e.balise)), new Set(Object.keys(P.lieux).filter((l) => P.lieux[l].balise)));
  const vus = new Set(["port"]);
  for (const e of ETAPES_MAREES) { for (const id of e.chemins) { const c = P.chemins[id]; assert.ok(vus.has(c.a) || vus.has(c.b), id); vus.add(c.a).add(c.b); } assert.ok(vus.has(e.balise)); }
});

test("les huit profils ouvrent la passe et finissent tout, quel que soit le choix", () => {
  for (const p of profils()) { assert.ok(p.porte <= 12, p.profil); for (const c of p.complets) { assert.ok(c.fin <= 24, p.profil); assert.equal(c.depense, 151); } }
});

test("les épreuves : deux façons de gagner aussi larges l'une que l'autre, et courir échoue toujours", () => {
  for (const e of epreuves()) {
    assert.ok(e.franchi && e.reconnu && Math.min(e.franchi, e.reconnu) / Math.max(e.franchi, e.reconnu) > 0.8, e.id);
    assert.ok(e.court >= 7 && e.court <= 13 && e.hasard < 0.15, e.id);
    assert.deepEqual([e.presse, e.immobile], ["rate", "rate"], e.id);
    for (const o of e.outils) assert.ok(o.franchi && o.reconnu, `${e.id} ${o.outil}`);
    assert.ok(e.reactions.length, "lire les annonces suffit");
  }
  const partout = epreuves().map((e) => new Set(e.reactions)).reduce((a, b) => new Set([...a].filter((x) => b.has(x))));
  assert.ok(partout.size >= 1 && partout.size <= 6);
});

test("trois lieux où l'on entre : trois à cinq salles, trois à six minutes, jamais d'impasse", () => {
  assert.deepEqual(Object.keys(INTERIEURS).sort(), ["epave", "grotte", "phare"]);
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

test("trois Effacés : une origine, un point faible, trois niveaux de guet, un lieu qui les apaise", () => {
  assert.equal(new Set(Object.values(EFFACES).map((e) => e.faible)).size, 3);
  for (const [id, e] of Object.entries(EFFACES)) {
    assert.ok(DEFENSES.includes(e.faible) && P.lieux[e.lieu].balise && P.lieux[e.lieu].epreuve === e.epreuve, id);
    assert.deepEqual([e.guet.length, e.approche.length, e.apres.fait.length], [3, 2, 2]);
    for (const k of ["nom", "origine", "geste", "arrivee", "casse", "bien", "mal", "apaisement", "son"]) assert.ok(e[k], `${id}.${k}`);
    assert.equal(T.epreuve[e.epreuve], e.nom);
  }
});

test("quatre personnages, quatre scènes chacun au moins", () => {
  // Mahaut, Kelig, Yuna, et la Gardienne. Solenne finit ici l'histoire commencée dans l'Aube.
  const n = {};
  for (const s of Object.values(P.scenes)) if (s.qui) n[s.qui] = (n[s.qui] || 0) + 1;
  assert.deepEqual(n, { mahaut: 4, kelig: 4, yuna: 4, solenne: 2, gardienne: 4 });
});

test("les quêtes de sport : n'importe quel sport, jamais plus que d'habitude, jamais pressé", () => {
  assert.equal(Object.keys(QUETES).length, 5);
  assert.deepEqual([undefined, 0, 1, 2, 3, 7].map(demande), [1, 1, 1, 2, 3, 3]);
  assert.doesNotMatch(readFileSync(new URL("../tools/grand-jeu/marees/quetes-sport.mjs", import.meta.url), "utf8"), /Date|setTimeout|expire/);
  for (const p of PROFILS) {
    // Une année du profil, sans une séance de plus que d'habitude.
    const seances = [], actives = [];
    for (let w = 0; w < 52; w++) { const n = p.jours(w); if (n) actives.push(n); for (let j = 0; j < n; j++) seances.push({ jour: w * 7 + Math.floor((j * 7) / n), minutes: p.minutes }); }
    const habitude = [...actives].sort((a, b) => a - b)[Math.floor(actives.length / 2)];
    for (const id of proposables(habitude)) for (const n of QUETES[id].choix?.(habitude) || [1]) for (const accepte of [0, 80, 150]) {
      const fin = Array.from({ length: 160 }, (_, i) => i + 1).find((d) => etat(id, accepte, seances.filter((x) => x.jour < accepte + d), n).finie);
      // Le profil actif chaque jour ne prend jamais de jour vide : sa quête du repos l'attend, sans rien perdre.
      if (id === "repos" && p.jours(0) === 7) { assert.equal(fin, undefined); continue; }
      assert.ok(fin <= (accepte === 80 ? 70 : 28), `${p.nom} ${id} ${n} : ${fin} jours`);
      if (id === "parole") assert.ok(n <= habitude && n <= 3);
    }
  }
  assert.equal(etat("minuscule", 0, [{ jour: 1, minutes: MINUTES }]).finie, true);
  assert.equal(etat("minuscule", 5, [{ jour: 1, minutes: 60 }]).finie, false);
  assert.equal(etat("repos", 0, [0, 1].map((jour) => ({ jour, minutes: 20 }))).finie, false);
  assert.equal(etat("repos", 0, [0, 1, 3].map((jour) => ({ jour, minutes: 20 }))).finie, true);
  for (const q of Object.values(QUETES)) { assert.equal(q.pieces, "petit"); assert.ok(q.signe && q.offre.length <= 2 && q.fin.length <= 2); }
});

test("chaque élément a son texte, et aucun texte n'est de trop", () => {
  const v = new Set(), herite = (f, id) => ATLAS[f]?.[id] !== undefined || cles(ATLAS).has(`${f}.${id}`);
  for (const [id, l] of Object.entries(P.lieux)) {
    v.add(`lieu.${id}`); v.add(`vue.${id}`); v.add(`type.${l.type}`);
    const o = l.releve[0]?.startsWith("ouvrage.") && l.releve[0].slice(8), choix = o && P.ouvrages[o].choix, repris = choix && ETAPES_MAREES.some((e) => e.faits.includes(`ouvrage.${o}`));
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
  for (const id of Object.keys(P.objets)) if (!AUBE.objets[id]) { v.add(`objet.${id}`); v.add(`objetAide.${id}`); } else assert.ok(herite("objet", id));
  for (const [id, c] of Object.entries(P.capes)) if (!AUBE.capes[id]) { v.add(`cape.${id}`); if (c.si) v.add(`capeAide.${id}`); } else assert.ok(herite("cape", id));
  for (const q of P.quetes) { v.add(`quete.${q.id}`); for (const e of q.etapes) v.add(`etape.${q.id}-${e.id}`); }
  for (const m of Object.keys(P.carte.marques)) v.add(`marque.${m}`);
  const a = cles(T);
  assert.deepEqual([...v].filter((c) => !a.has(c)), []);
  assert.deepEqual([...a].filter((c) => !v.has(c) && !/^(attendre|ferme|carte)\.|\.l[23]$/.test(c)), []);
});

test("le ton : douze mots par phrase, pas de tiret long, aucun genre supposé, personne n'est pressé ni jugé", () => {
  const textes = [...plat(T), ...plat(INTERIEURS), ...plat(COMMUN), ...plat(EFFACES), ...plat(FANTIN), ...plat(QUETES)].filter(([c]) => !/\.(lieu|scene|entree|trouvaille|epreuve|faible|si|pieces)$/.test(c));
  // Les phrases que l'énigme choisit elle-même.
  const vus = new Set();
  for (const i of Object.values(INTERIEURS)) for (const file = [debut(i)]; file.length;) { const e = file.pop(), k = JSON.stringify([i.nom, e]); if (vus.has(k)) continue; vus.add(k); textes.push(["enigme", i.enigme.dire(e.enigme)]); for (const g of Object.values(i.enigme.gestes)) if (g.si && !g.si(e.enigme)) textes.push(["enigme", g.sinon(e.enigme)]); if (!e.finie) for (const a of possibles(i, e)) file.push(jouer(i, e, a)); }
  assert.ok(textes.length > 600);
  const fautes = [], refuser = (c, t, pourquoi) => fautes.push(`${pourquoi} · ${c} · ${t}`);
  for (const [c, t] of textes) {
    for (const phrase of t.split(/(?<=[.!?…:])\s+/)) if (phrase.replace(/[«»]/g, "").trim().split(/\s+/).length > MOTS_PAR_PHRASE) refuser(c, phrase, "trop long");
    for (const [mot, re] of BANNIES) { re.lastIndex = 0; if (re.test(t)) refuser(c, t, mot); }
    if (/[—–']/.test(t)) refuser(c, t, "tiret long ou apostrophe droite");
    if (/\b(?:tu|t’|te|toi) ?(?:es|étais|seras|voilà) (?!au )(?:\p{L}+ )?\p{L}+(?:é|ée|i|ie|u|ue|if|ive|eux|euse|êt|ête|eul|eule)(?!\p{L})/iu.test(t)) refuser(c, t, "genre supposé");
    if (/\bXP\b|crédit|calorie|performance|dernière chance|vite avant|expire|dépêche|bravo|félicitations|tu aurais|tu devrais|il faut que tu|n’abandonne/i.test(t)) refuser(c, t, "pression");
  }
  assert.deepEqual(fautes, []);
});

test("les fichiers dessinés sont à jour, et la région a la forme de celle de l'Aube", () => {
  const dossier = new URL("../tools/grand-jeu/marees/", import.meta.url), lire = (u) => readFileSync(u, "utf8");
  for (const [f, contenu] of Object.entries(fichiers())) assert.equal(lire(new URL(f, dossier)), contenu, `node tools/grand-jeu/marees/batir.mjs (${f})`);
  const aube = JSON.parse(lire(new URL("../tools/atlas-3d/donnees/aube.region.json", import.meta.url))), m = JSON.parse(fichiers()["marees.region.json"]);
  assert.deepEqual(Object.keys(aube).filter((k) => !(k in m)), ["pano"]);
  assert.deepEqual(Object.keys(m).filter((k) => !(k in aube)), ["tide"]);
  const formes = (l) => new Set(l.flatMap(Object.keys));
  for (const [k, plus] of [["places", ["trialLow"]], ["paths", ["tide"]]]) assert.deepEqual([...formes(m[k])].filter((x) => !formes(aube[k]).has(x)), plus);
  for (const f of readdirSync(dossier)) assert.doesNotMatch(lire(new URL(f, dossier)), /[—–]/, f);
});
