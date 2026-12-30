// La liste du village : ce qu'elle propose est toujours permis par les règles, ses nombres sont les leurs, et chaque chose a son mot.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { catalogue, contenu, sortie } from "../tools/build-atlas-textes.mjs";

const require = createRequire(import.meta.url), lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
globalThis.TitanAtlas ||= require("../js/core/atlas-moteur.js");
const V = globalThis.TitanVillageMoteur = require("../js/core/village-moteur.js"), W = globalThis.TitanVillageVie = require("../js/core/village-vie.js"), L = require("../js/core/village-liste.js"), langues = catalogue("village");

/** Un autre piège, d'une sorte pas encore posée et que l'on peut aussi payer, rend-il celui-ci utile ? Refait ici, sans la règle du moteur. */
const autre = (s, la, id) => V.vendus(s).some((q) => {
  if (q === id || la.includes(q) || la.length + 2 > V.PIEGES_MAX || V.PIEGES[q].prix + V.PIEGES[id].prix > s.pieces) return false;
  const sans = V.prevision(s, [...la, q]), avec = V.prevision(s, [...la, q, id]);
  return avec.entrent < sans.entrent || avec.choses.length < sans.choses.length;
});

/** Une partie au hasard : chaque jour, on joue ce que la liste propose. Rend tous les écrans vus. */
function* parties(n) {
  for (let g = 1; g <= n; g++) {
    let x = g * 7919;
    const de = () => ((x = (x * 48271) % 2147483647) / 2147483647), rythme = 0.2 + de() * 0.6, seances = [];
    let s = V.nouvelle({ ouvert: "2027-01-04", graine: g, pieces: 200, paye: g % 3 ? "2027-01-04" : null });
    for (let d = 0; d < 260; d++) {
      const jour = V.plus("2027-01-04", d);
      if (de() < rythme) seances.push({ jour, minutes: 30, cree: jour });
      s = V.avancer(s, seances, jour).etat;
      for (let i = 0; i < 3; i++) {
        const ecran = L.ecran(s, jour, { moment: W.aVoir({ partie: s, memoire: {}, changes: {} }, { jour }).moment }), possibles = [];
        const { geste: q } = ecran;
        if (q.genre === "batir") possibles.push({ v: "batir", id: q.id });
        if (q.genre === "reprendre") possibles.push({ v: "reprendre" });
        if (q.genre === "defendre") possibles.push({ v: "regarder" });
        for (const o of ecran.attaque?.offres || []) if (!o.non) possibles.push({ v: "poser", piege: o.id });
        if (ecran.attaque?.parade && !ecran.attaque.parade.manque) possibles.push({ v: "parer", pieges: ecran.attaque.parade.pieges });
        for (const p of ecran.attaque?.pieges || []) possibles.push({ v: "retirer", piege: p });
        for (const b of ecran.batiments) if (!b.non) possibles.push({ v: "batir", id: b.id });
        for (const r of ecran.finir) if (!r.manque) possibles.push({ v: "finir", id: r.id });
        for (const c of ecran.degats?.choses || []) if (!c.manque) possibles.push({ v: "reparer", id: c.id });
        if (ecran.degats && !ecran.degats.laisse) possibles.push({ v: "laisser" });
        if (ecran.degats?.tout) possibles.push({ v: "reparer" });
        if (ecran.expedition?.libre) possibles.push({ v: "partir" });
        if (ecran.quete?.etat === "offerte") possibles.push({ v: "accepter" }, { v: "refuser" });
        if (ecran.pacte) possibles.push({ v: "pactiser" });
        if (ecran.annuler) possibles.push({ v: "annuler" });
        if (ecran.moment) possibles.push({ v: "vivre", id: ecran.moment.id });
        possibles.push({ v: ecran.pause ? "reprendre" : "pause" });
        yield { s, jour, ecran, possibles };
        const utiles = possibles.filter((a) => !["annuler", "pause", "pactiser", "retirer"].includes(a.v) || de() < 0.03);
        if (!utiles.length) break;
        s = V.agir(s, utiles[Math.floor(de() * utiles.length)]).etat;
      }
    }
  }
}

test("douze parties de neuf mois : chaque geste proposé passe, chaque prix est le bon, chaque bouton existe", () => {
  const genres = new Set(), vus = { expedition: 0, degats: 0, finir: 0, quete: 0, attaque: 0, pacte: 0, moment: 0, sansPieces: 0 }, vague = { grande: 0, sauve: 0, plus: 0, avec: 0, plusieurs: 0, peu: 0, forge: 0, parade: 0, offres: 0, pieges: 0, sauver: 0, fragile: 0 };
  for (const { s, jour, ecran, possibles } of parties(12)) {
    const avant = JSON.stringify(s);
    genres.add(ecran.geste.genre);
    for (const a of possibles) assert.equal(L.refus(s, a), null, `${jour} ${JSON.stringify(a)}`);
    for (const b of ecran.batiments) if (b.non === null) assert.equal(V.agir(s, { v: "batir", id: b.id }).etat.pieces, s.pieces - b.prix);
    for (const r of ecran.finir) if (!r.manque) assert.equal(V.agir(s, { v: "finir", id: r.id }).etat.pieces, s.pieces - r.prix);
    for (const c of ecran.degats?.choses || []) if (!c.manque) assert.equal(V.agir(s, { v: "reparer", id: c.id }).etat.pieces, s.pieces - c.prix);
    if (ecran.degats?.tout) assert.ok(s.pieces - ecran.degats.tout.prix >= ecran.degats.tout.garde, "les pièces gardées restent"); if (ecran.degats && ecran.degats.total <= s.pieces && !ecran.degats.tout?.garde && L.refus(s, { v: "reparer" }) !== "RESERVE") assert.equal(ecran.degats.tout.prix, ecran.degats.total);
    if (ecran.degats?.tout) { const t = V.agir(s, { v: "reparer" }).etat; assert.deepEqual([s.pieces - t.pieces, ecran.degats.choses.length - (t.degats?.choses.length || 0)], [ecran.degats.tout.prix, ecran.degats.tout.n]); } else if (ecran.degats) { const non = L.refus(s, { v: "reparer" }); assert.ok(non === "RESERVE" || ecran.degats.choses.every((c) => c.manque) && non === "PIECES", non); }
    const a = ecran.attaque;
    if (a) {
      // La prévision dit exactement ce que la vague fera, et un piège arrête ce qu'il annonce.
      const e = V.agir(a.la ? s : { ...s, attaque: { ...s.attaque, arrive: jour } }, { v: "regarder" }), r = e.evenements.find((x) => x.type === "regarder");
      assert.deepEqual([r.ombres, r.grande, r.force, r.arretees, r.passent, r.fuient, r.choses, r.pieges], [a.ombres, a.grande, a.force, a.arretees, a.passent, a.fuient, a.choses, a.pieges]);
      assert.deepEqual(r.coups.map((c) => c.chose), r.choses, "les coups, dans l'ordre, sont ce qui est abîmé");
      assert.ok(langues.fr[`village.${L.apres(r, e.etat).cle}`]);
      assert.deepEqual([a.entrees.length, a.entrees.at(-1)], [a.pieges.length + 1, a.entrent], "un nombre par piège posé, le dernier est le vrai");
      assert.ok(a.entrees.every((n, i) => !i || n <= a.entrees[i - 1]), "un piège n'en laisse jamais entrer plus");
      if (!s.degats) assert.equal(a.cout, e.etat.degats ? V.note(e.etat) : 0);
      for (const o of a.offres) if (!o.non) { const t = V.agir(s, { v: "poser", piege: o.id }).etat, b = L.ecran(t, jour).attaque; assert.equal(t.pieces, s.pieces - o.prix); const arrete = a.entrent - b.entrent, sauve = a.choses.length - b.choses.length, change = { arrete, affaiblit: b.passent < a.passent, sauve, effet: a.grande && sauve > 0 ? { cle: "sauve", n: sauve } : arrete > 0 ? { cle: "plus", n: arrete } : { cle: autre(s, a.pieges, o.id) ? "avec" : "plusieurs", n: 0 } }; assert.deepEqual(change.effet, o.effet); if (!a.pieges.includes(o.id)) assert.deepEqual(change, a.sert[o.id], "ce que la fiche du piège annonce"); assert.deepEqual(change, b.sert[o.id], "et redit une fois posé"); assert.ok(langues.fr[`village.vague.${change.effet.cle}`]); vague[change.effet.cle] += 1; assert.equal(b.arretees - a.arretees, Math.min(a.passent, o.plus)); assert.deepEqual(V.agir(t, { v: "retirer", piege: o.id }).etat.pieces, s.pieces, "un piège se rend à son prix"); }
      // Un piège qui ne change rien reste montré, dit « Ne suffit pas », et ne s'achète pas ; les autres raisons restent les mêmes.
      for (const o of a.offres) { const peu = o.effet.cle === "peu"; if (peu) { assert.notEqual(o.non, null); vague.peu += 1; assert.ok(langues.fr["village.vague.peu"]); } if (o.non === "INUTILE") assert.ok(peu && !o.manque, "refusé seulement quand il ne sert à rien"); }
      // Avant la forge, rien n'est en vente ; ensuite, un piège qui attend un niveau de plus le dit.
      assert.equal(a.vente, Boolean(s.batiments.forge)); if (!a.vente) assert.deepEqual([a.offres, a.parade], [[], null]);
      for (const o of a.offres) { const attend = (s.batiments.forge || 0) < V.PIEGES[o.id].forge; assert.equal(o.effet.cle === "forge", attend); if (attend) { assert.deepEqual([o.non, o.effet.n], ["FORGE", V.PIEGES[o.id].forge]); vague.forge += 1; } }
      // « Pour que rien ne passe » : un seul geste, le prix annoncé, et rien ne passe. Quand le moins cher y suffit déjà, c'est le même.
      if (a.parade) {
        vague.parade += 1; assert.equal(a.parade.manque, Math.max(0, a.parade.prix - s.pieces)); vague.sauver += a.parade.casses > 0;
        if (a.parade.manque) assert.equal(L.refus(s, { v: "parer", pieges: a.parade.pieges }), "PIECES");
        else { const t = V.agir(s, { v: "parer", pieges: a.parade.pieges }), b = L.ecran(t.etat, jour).attaque; assert.deepEqual([t.etat.pieces, b.passent > 0, b.choses.filter((id) => id !== V.CLOTURE).length, b.pieges, t.evenements.length], [s.pieces - a.parade.prix, a.parade.casses > 0, a.parade.casses, [...a.pieges, ...a.parade.pieges], 1]); }
      }
      if (!a.passent) assert.deepEqual([a.offres, a.parade], [[], null], "rien à vendre quand le village tient");
      assert.ok(langues.fr[`village.${L.presage(a).cle}`]);
      for (const k of ["grande"]) vague[k] += Boolean(a[k]);
      for (const k of ["offres", "pieges"]) vague[k] += a[k].length;
    }
    vague.fragile += ecran.batiments.filter((b) => b.fragile).length;
    if (s.attaque.arrive && !a && !s.pause) assert.ok(s.attaque.arrive > jour, "une vague pas encore annoncée n'est pas montrée");
    for (const k of Object.keys(vus)) { const x = ecran[k]; if (Array.isArray(x) ? x.length : x) vus[k]++; }
    assert.equal(JSON.stringify(s), avant, "lire ne change rien");
  }
  assert.deepEqual([...genres].sort(), ["batir", "choisir", "defendre", "reprendre", "seance"]);
  for (const [k, n] of Object.entries({ ...vus, ...vague })) assert.ok(n > 5, `${k} : ${n}`);
});

test("le retour d'un repos dit quand les pièces et les ombres reviennent, et l'écran le garde", () => {
  const depuis = "2027-02-01", s = { ...V.nouvelle({ ouvert: "2027-01-04", graine: 7, pieces: 200 }), jour: depuis }, vague = { ...s, attaque: { ...s.attaque, faites: 1, finie: "2027-01-26", arrive: "2027-02-03" }, progres: { ...s.progres, dit: depuis } };
  const pose = V.agir(vague, { v: "pause" }).etat, le = (n) => { const jour = V.plus(depuis, n), r = V.agir(V.avancer(pose, [], jour).etat, { v: "reprendre" }); return [L.retour(r.evenements[0], jour).map((x) => x.cle), L.ecran(r.etat, jour)]; };
  assert.equal(L.ecran(pose, depuis).attaque, null, "au repos, aucune vague n'est montrée");
  assert.deepEqual(le(0)[0], ["repos.rien"]);
  const [tot, apres] = le(2);
  assert.deepEqual(tot, ["repos.fini", "repos.pieces", "repos.vague"]);
  assert.equal(apres.sansPieces, V.plus(depuis, V.SANS_PIECES));
  const [tard, ecran] = le(9);
  assert.deepEqual(tard, ["repos.fini", "repos.vague"]);
  assert.equal(ecran.sansPieces, null);
});

test("une semaine sans étape, et tout réparer empêcherait la suivante : la liste propose le chantier d'abord", () => {
  const n = V.nouvelle({ ouvert: "2027-01-04", graine: 7, pieces: 200 }), jour = "2027-02-01", s = (pose, pieces) => ({ ...n, jour, pieces, comptes: { "2027-01-04": 5 }, batiments: { tour: 1, remparts: 1, auberge: 1 }, attaque: { ...n.attaque, faites: 1, finie: "2027-01-28" },
    degats: { choses: ["remparts"], semaine: "2027-01-25", reste: 1, ferme: false }, progres: { ...n.progres, pose, etapes: 6, poses: { tour: 1 }, habitants: { isaure: "2027-01-04", joren: "2027-01-04" } } });
  const dabord = (...x) => L.ecran(s(...x), jour).degats.dabord, prix = L.ecran(s("2027-01-10", 200), jour).batiments.find((b) => b.id === "tour").prix, note = L.ecran(s("2027-01-10", 200), jour).degats.total;
  assert.equal(dabord("2027-01-10", prix + note - 1), "tour");
  assert.equal(dabord("2027-01-10", prix + note), null, "assez pour les deux");
  assert.equal(dabord("2027-01-10", prix - 1), null, "pas assez pour l'étape");
  assert.equal(dabord("2027-01-26", prix + note - 1), null, "une étape récente");
});

test("le site lit le français de l'application ; chaque mot existe en trois langues, et chaque mot écrit sert", () => {
  assert.equal(lire(sortie("village")), contenu(langues.fr, "village"), "lance « node tools/build-atlas-textes.mjs »");
  for (const l of ["en", "de"]) assert.deepEqual(Object.keys(langues[l]), Object.keys(langues.fr), l);
  const cles = Object.keys(langues.fr).map((c) => c.slice(8)), code = lire("js/app/village.js");
  const demandees = new Set([...code.matchAll(/T\("([\w.]+)"/g)].map((m) => m[1]));
  for (const m of code.matchAll(/T\([^()]*?\? "([\w.]+)" : "([\w.]+)"/g)) { demandees.add(m[1]); demandees.add(m[2]); }
  for (const m of code.matchAll(/\bl\("(\w+)", "\w+"\)/g)) { demandees.add(`autres.${m[1]}`); demandees.add(`autres.${m[1]}Detail`); }
  const calculees = [...Object.entries(V.BATIMENTS).flatMap(([id, { prix }]) => [`nom.${id}`, `sert.${id}`, `le.${id}`, ...prix.map((_, i) => L.effet(id, i + 1))]), "geste.construire", "geste.continuer", "nom.cloture", ...Object.keys(V.PIEGES).map((p) => `piege.${p}`), ...V.PHASES.map((_, i) => `bati.phase.${i + 1}`),
    "vague.sauve", "vague.plus", "vague.avec", "vague.plusieurs", "vague.peu", "vague.forge", "vague.lanternes", "vague.clochettes", "vague.braises", "vague.parer", "vague.parerEncore", "vague.sauver", "vague.sauverEncore", ...Array.from({ length: 10 }, (_, i) => `nombre.${i + 2}`), "vague.suffit", "vague.suffitPieges", "vague.trop", "vague.choses", "vague.tout", "vague.gagne", "vague.gagnePieces", "vague.abime", "vague.abimes", "vague.fuite", "repos.rien", "repos.fini", "repos.pieces", "repos.vague", "repos.la"];
  assert.deepEqual([...demandees, ...calculees].filter((c) => !cles.includes(c)), [], "un mot demandé manque");
  assert.deepEqual(cles.filter((c) => !demandees.has(c) && !calculees.includes(c)), [], "un mot ne sert à rien");
});

// Un piège s'achète avec les pièces du village, jamais avec de l'argent : son bouton, et lui seul, a le droit de le dire.
const ACHETER = "village.vague.acheter", VERBE = /^Acheter |^Buy | kaufen$/;
const INVITATION = ["village.album.plus", "village.album.voirPlus"];
test("une phrase tient en douze mots en français, vingt ailleurs ; aucun reproche, aucune vente, aucun compte à rebours", () => {
  for (const [l, max] of [["fr", 12], ["en", 20], ["de", 20]]) for (const [c, t] of Object.entries(langues[l])) for (const x of typeof t === "string" ? [t] : Object.values(t)) {
    for (const phrase of x.split(/(?<=[.!?…])\s+/)) assert.ok(phrase.split(/\s+/).filter((m) => /[\p{L}\p{N}{]/u.test(m)).length <= max, `${l} ${c} : ${phrase}`);
    // Une seule invitation à TITAN+, dans l'album et nulle part ailleurs ; elle non plus ne vend ni ne presse.
    const dit = INVITATION.includes(c) ? x.replace("TITAN+", "") : c === ACHETER ? x.replace(VERBE, "") : x;
    assert.doesNotMatch(dit, /TITAN\+|abonn|achet|offre|vite|dépêche|dernière chance|hurry|buy|subscri|kaufen|beeil|calorie|poids/i, `${l} ${c}`);
  }
});

test("ce que dit la fiche d'un bâtiment est ce que les règles font", () => {
  const phrase = (id, n) => langues.fr[`village.${L.effet(id, n)}`], nombres = (t) => (t.match(/\d+/g) || []).map(Number), EN_LETTRES = { quatre: 4, six: 6, huit: 8, deux: 2 };
  const lettres = (t) => (t.toLowerCase().match(/quatre|six|huit|deux/g) || []).map((x) => EN_LETTRES[x]);
  const arrete = (batiments, pieges = []) => V.arret({ batiments }, pieges);
  for (const n of [1, 2, 3]) {
    assert.deepEqual(nombres(phrase("tour", n)), [arrete({ tour: n }) - arrete({})], `tour ${n}`);
    assert.deepEqual(nombres(phrase("remparts", n)), [arrete({ remparts: n }) - arrete({})], `rempart ${n}`);
    assert.deepEqual(nombres(phrase("forge", n)), [Math.round((V.FORGE[n] - 1) * 100)], `forge ${n}`);
    for (const l of ["en", "de"]) for (const id of ["tour", "remparts", "forge"]) assert.deepEqual(nombres(langues[l][`village.${L.effet(id, n)}`]), nombres(phrase(id, n)), `${l} ${id} ${n}`);
  }
  assert.match(langues.fr["village.autres.pauseDetail"], { 5: /cinq jours au moins/ }[V.SANS_PIECES]);
  assert.match(langues.fr["village.vague.complet"], { 3: /^Trois pièges au plus/ }[V.PIEGES_MAX]);
  assert.deepEqual([1, 2, 3].map((n) => nombres(phrase("infirmerie", n))[0]), [1, 2, 3].map((n) => V.REMISE[n] * 100));
  assert.deepEqual([1, 2, 3].map((n) => lettres(phrase("marche", n))[0]), [1, 2, 3].map((n) => V.ETAL[n]));
  // « Rien d'autre ne change » : ces trois niveaux n'ouvrent vraiment rien dans les règles. Le jour où l'un d'eux ouvre quelque chose, sa phrase doit changer.
  const PARTIS = V.M["economie/regles.mjs"].PARTIS;
  assert.equal(PARTIS[1], PARTIS[2]);
  assert.equal(PARTIS[3], 2);
  assert.deepEqual(Object.keys(V.BATIMENTS).flatMap((id) => V.BATIMENTS[id].prix.map((_, i) => [id, i + 1])).filter(([id, n]) => L.effet(id, n) === "effet.beau").join(" "), "auberge,2 auberge,3 ecurie,2 renard,2 renard,3");
  // Deux parties pareilles, avec et sans le niveau de plus : au bout de cent jours, rien d'autre ne diffère.
  const suivre = (id, n) => {
    const seances = Array.from({ length: 40 }, (_, i) => { const jour = V.plus("2027-01-04", i * 2 + 1); return { jour, minutes: 30, cree: jour }; });
    let s = { ...V.nouvelle({ ouvert: "2027-01-04", graine: 7, pieces: 200 }), batiments: { tour: 1, [id]: n } };
    for (let d = 1; d < 100; d++) {
      s = V.avancer(s, seances, V.plus("2027-01-04", d)).etat;
      for (const v of ["accepter", "partir"]) if (L.refus(s, { v }) === null) s = V.agir(s, { v }).etat;
    }
    return { ...s, batiments: null };
  };
  for (const [id, a, b] of [["auberge", 1, 2], ["auberge", 1, 3], ["ecurie", 1, 2], ["renard", 1, 2], ["renard", 1, 3]]) assert.deepEqual(suivre(id, a), suivre(id, b), `${id} ${b}`);
  assert.notDeepEqual(suivre("ecurie", 1), suivre("ecurie", 3), "deux habitants dehors, cela se voit");
  // Le pacte : trois semaines, un rempart de moins, une page si une bête est venue.
  assert.equal(V.M["economie/malus.mjs"].MALUS.pacte.jours, nombres(langues.fr["village.autres.pacteDetail"])[0] * 7);
  // « Construire » une seule fois par bâtiment.
  assert.equal(L.verbe({ niveau: 0, etape: 1 }), "geste.construire");
  for (const b of [{ niveau: 0, etape: 2 }, { niveau: 1, etape: 1 }]) assert.equal(L.verbe(b), "geste.continuer");
});

test("après une vague, on nomme trois choses au plus, puis on compte ; un village abîmé en entier se dit", () => {
  const n = V.nouvelle({ ouvert: "2027-01-04", graine: 7, pieces: 170 }), choses = ["auberge", "remparts", "forge", "tour"], s = { ...n, jour: "2027-02-01", batiments: { tour: 1, remparts: 1, auberge: 1, forge: 1 } };
  const abime = (x) => ({ ...s, degats: { choses: x, semaine: "2027-01-25", reste: 1, ferme: false } }), dit = (e, x) => L.apres({ type: "regarder", ...e }, abime(x));
  assert.deepEqual(dit({ passent: 2, fuient: 0 }, choses.slice(0, 3)), { cle: "vague.abime", choses: choses.slice(0, 3) });
  assert.deepEqual(dit({ passent: 9, fuient: 0 }, choses), { cle: "vague.abimes", n: 4 });
  assert.deepEqual(dit({ passent: 30, fuient: 12 }, choses), { cle: "vague.fuite", n: 4 });
  assert.equal(L.presage({ passent: 30, fuient: 12, choses, pieges: [] }).cle, "vague.tout");
  // Cent soixante-dix pièces pour quatre choses à 90 : la tour. Le reste attend, et les habitants en feront deux.
  const { degats } = L.ecran(abime(choses), "2027-02-01");
  assert.deepEqual([degats.choses.map((c) => c.id), degats.tout, degats.aide], [["tour", "remparts", "auberge", "forge"], { n: 1, prix: 90, garde: 0 }, 2]);
  assert.deepEqual(L.ecran({ ...abime(choses), pieces: 270 }, "2027-02-01").degats.tout, { n: 3, prix: 270, garde: 0 });
  // Huit jours sans une étape : la prochaine reste payable, et le reste seulement sert à réparer.
  const lent = { ...abime(choses), pieces: 400, progres: { ...s.progres, pose: "2027-01-24" } }, etape = V.aGarder(lent, "2027-02-01"), { tout } = L.ecran(lent, "2027-02-01").degats;
  assert.ok(etape > 0); assert.deepEqual([tout.garde, tout.prix, tout.n], [etape, Math.floor((400 - etape) / 90) * 90, Math.floor((400 - etape) / 90)]);
  const pauvre = { ...lent, pieces: etape };
  assert.equal(L.refus(pauvre, { v: "reparer" }), "RESERVE"); assert.equal(L.ecran(pauvre, "2027-02-01").degats.tout, null);
});

/* Le géant, un soir où il casse une seule chose. Les lanternes seules n'y changent rien, les clochettes non plus ; les deux ensemble l'arrêtent, pour 135 pièces. */
const geant = (pieces, pieges = [], plus = {}) => { const s = V.nouvelle({ ouvert: "2027-01-04", graine: 4, pieces }); return { ...s, jour: "2027-06-01", batiments: { tour: 3, remparts: 3, ecurie: 3, infirmerie: 3, renard: 3, marche: 2, forge: 2 }, attaque: { ...s.attaque, faites: 7, arrive: "2027-06-01" }, progres: { ...s.progres, dit: "2027-05-30", abime: true, pieges }, ...plus }; };
const dits = (s) => { const { attaque: a } = L.ecran(s, "2027-06-01"); return Object.fromEntries(a.offres.map((o) => [o.id, [o.effet.cle, o.non]])); };
test("un piège faible seul mais utile avec un autre s'achète, le dit, et tout se recalcule après lui", () => {
  const s = geant(140), choses = (l) => V.prevision(s, l).choses.length;
  assert.deepEqual([choses([]), choses(["lanternes"]), choses(["clochettes"]), choses(["lanternes", "clochettes"])], [1, 1, 1, 0]);
  assert.deepEqual(dits(s), { lanternes: ["avec", null], clochettes: ["avec", null], braises: ["sauve", null] });
  const un = V.agir(s, { v: "poser", piege: "lanternes" }).etat;
  assert.deepEqual(dits(un), { lanternes: ["peu", "INUTILE"], clochettes: ["sauve", null], braises: ["sauve", "PIECES"] }, "il reste 90 pièces : les clochettes finissent le travail, d'autres lanternes non");
  assert.equal(L.ecran(un, "2027-06-01").attaque.sert.lanternes.effet.cle, "avec", "les lanternes posées redisent la même chose");
  const deux = V.agir(un, { v: "poser", piege: "clochettes" }).etat;
  assert.deepEqual([deux.pieces, V.agir(deux, { v: "regarder" }).evenements.find((e) => e.type === "regarder").choses], [5, []]);
});
test("quand il faut deux fois le même piège, l'écran ne parle pas d'un autre", () => {
  const s = geant(100, [], { graine: 5 });
  const pose = (...l) => { const { entrent, choses } = V.prevision(s, l); return [entrent, choses.length]; };
  assert.deepEqual(pose("lanternes"), pose()); assert.notDeepEqual(pose("lanternes", "lanternes"), pose());
  assert.deepEqual(dits(s).lanternes, ["plusieurs", null]);
  const un = V.agir(s, { v: "poser", piege: "lanternes" }).etat;
  assert.deepEqual(dits(un).lanternes, ["sauve", null], "le second finit le travail");
});
test("un piège qui ne change rien, seul ou avec ceux que l'on peut encore payer, ne s'achète pas", () => {
  const s = geant(134); // une pièce de moins que les deux pièges
  assert.deepEqual(dits(s), { lanternes: ["peu", "INUTILE"], clochettes: ["peu", "INUTILE"], braises: ["sauve", "PIECES"] });
  assert.throws(() => V.agir(s, { v: "poser", piege: "lanternes" }), (e) => e.code === "INUTILE");
  // Posé quand il servait encore, il se reprend toujours à son prix.
  assert.equal(V.agir(geant(0, ["lanternes"]), { v: "retirer", piege: "lanternes" }).etat.pieces, 50);
});
test("tous les pièges d'un seul appui, ou aucun ; la liste payée est celle que l'on a vue", () => {
  const s = geant(140), code = (e, pieges) => L.refus(e, { v: "parer", pieges }), { attaque: a } = L.ecran(s, "2027-06-01");
  assert.deepEqual(a.parade, { pieges: ["lanternes", "clochettes"], prix: 135, manque: 0, casses: 0 }, "le moins cher serait de laisser venir : la phrase le dit quand même, la personne choisit");
  const r = V.agir(s, { v: "parer", pieges: a.parade.pieges });
  assert.deepEqual([r.etat.pieces, r.etat.progres.pieges, r.evenements], [5, ["lanternes", "clochettes"], [{ type: "parer", pieges: ["lanternes", "clochettes"], prix: 135, casses: 0 }]]);
  assert.equal(V.agir(r.etat, { v: "regarder" }).evenements.find((e) => e.type === "regarder").passent, 0);
  assert.equal(L.ecran(geant(100), "2027-06-01").attaque.parade.manque, 35, "trop cher : le prix se montre quand même, pour savoir quoi garder");
  assert.equal(code(geant(134), ["lanternes", "clochettes"]), "PIECES");
  // L'autre appareil a déjà posé des lanternes : la vieille liste est refusée, rien n'est pris.
  assert.equal(code(geant(900, ["lanternes"]), ["lanternes", "clochettes"]), "INUTILE");
  assert.equal(code(geant(900, ["lanternes", "lanternes"]), ["clochettes", "braises"]), "COMPLET", "trois pièges au plus");
  assert.deepEqual([code(geant(900), ["lanternes"]), code(geant(900), ["braises", "lanternes"]), code(geant(900), ["lanternes", "lanternes", "lanternes", "lanternes"]), code(geant(900), []), code(geant(900), "braises")], ["INUTILE", "INUTILE", "INCONNU", "INCONNU", "INCONNU"]);
});
test("Thaïs vend les pièges à sa forge : rien avant, les braises au deuxième niveau, et une forge abîmée vend toujours", () => {
  const forge = (n, plus = {}) => { const s = geant(900, [], plus); s.batiments = { ...s.batiments, forge: n }; if (!n) delete s.batiments.forge; return s; }, a = (n) => L.ecran(forge(n), "2027-06-01").attaque;
  assert.deepEqual([a(0).vente, a(0).offres, a(0).parade], [false, [], null]); assert.ok(a(0).passent > 0);
  assert.deepEqual(a(1).offres.map((o) => o.non === "FORGE" && o.effet.n), [false, false, 2]);
  assert.ok(a(2).offres.every((o) => o.effet.cle !== "forge"));
  assert.equal(L.refus(forge(0), { v: "poser", piege: "lanternes" }), "FORGE"); assert.equal(L.refus(forge(1), { v: "parer", pieges: ["braises"] }), "FORGE");
  assert.equal(L.refus(forge(2, { degats: { choses: ["forge"], semaine: "2027-05-31", reste: 1, ferme: false } }), { v: "poser", piege: "braises" }), null);
});
