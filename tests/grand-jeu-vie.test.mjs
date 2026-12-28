// Le grand jeu, préparation : la vie des habitants (tools/grand-jeu/vie, docs/human-design-iii/grand-jeu/vie.md). Aucun écran ne la lit encore.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { BANNIES, MOTS_PAR_PHRASE } from "../tools/ecriture.mjs";
import { HABITANTS, NOMS, GENRES } from "../tools/grand-jeu/vie/habitants/index.mjs";
import { CYCLES, CYCLES_RENARD, OBJETS } from "../tools/grand-jeu/vie/animations.mjs";
import { LIEUX, BATIS, RANGS, SENTIERS, existe, route, place, distance } from "../tools/grand-jeu/vie/lieux.mjs";
import { journee, sceneA, cle, numero, saisonDe, momentDe, sonJour, EFFACES, PASSAGE, chezDe, manieDuJour } from "../tools/grand-jeu/vie/moteur.mjs";
import { incoherences } from "../tools/grand-jeu/vie/verifier.mjs";
import { VILLAGES, TOUS, annee, suite, variete, attente, tempsParCycle, jouables, reconnaitre, liste } from "../tools/grand-jeu/vie/mesures.mjs";
import { page } from "../tools/grand-jeu/vie/page.mjs";

const require = createRequire(import.meta.url), Hameau = require("../js/core/hameau.js"), TEXTES = require("../js/textes/hameau.js");
const DOSSIER = new URL("../tools/grand-jeu/vie/", import.meta.url), lire = (f) => readFileSync(new URL(f, DOSSIER), "utf8");
const gens = Object.values(HABITANTS), humains = gens.filter((h) => h.id !== "renard"), actions = gens.flatMap((h) => h.actions);
const V = VILLAGES.complet, ANNEE = annee(V), jourN = (i) => cle(numero("2027-01-01") + i);
const pieds = (J, t) => sceneA(J, t).gens.map((g) => [g.id, g.x.toFixed(3), g.y.toFixed(3)].join());

test("les habitants, leurs noms et les états du village sont ceux du hameau", () => {
  assert.deepEqual(humains.map((h) => h.id).filter((id) => id !== "isaure").sort(), Hameau.HABITANTS.map((h) => h.id).sort());
  for (const { id, stade } of Hameau.HABITANTS) {
    assert.equal(NOMS[id], TEXTES.habitant[id].nom);
    assert.ok(HABITANTS[id].chez.some((l) => existe(l, { stade })), `${id} n'a pas de toit en arrivant`);
  }
  assert.deepEqual(Object.keys(HABITANTS), RANGS);
  for (const l of Object.values(LIEUX)) assert.ok(l.batiment || (l.stade >= 1 && l.stade <= Hameau.STADES.length), l.nom);
});

test("chacun a au moins 24 actions, de tous les genres demandés, avec un lieu, une durée et des gestes connus", () => {
  for (const h of humains) {
    assert.ok(h.actions.length >= 24, h.id);
    for (const g of GENRES) assert.ok(h.actions.some((a) => a.genre === g), `${h.id} : ${g}`);
    for (const s of ["printemps", "ete", "automne", "hiver"]) assert.ok(h.actions.some((a) => a.genre === "saison" && a.saison === s), `${h.id} : ${s}`);
    for (const r of ["matin", "midi", "soir"]) assert.ok(h.actions.some((a) => a.repas === r), `${h.id} : ${r}`);
    assert.ok(h.actions.filter((a) => a.genre === "manie" && !a.saison).length >= 3 && h.fuite.fait && h.fuite.abri && h.attend.length === 2, h.id);
  }
  assert.equal(new Set(actions.map((a) => a.id)).size, actions.length);
  assert.equal(new Set(actions.map((a) => a.fait)).size, actions.length, "deux actions disent la même chose");
  for (const a of actions) {
    assert.ok(a.duree >= 15 && a.duree <= 80 && a.de < a.a, a.id);
    for (const l of a.lieux) assert.ok(LIEUX[l] || ["@chez", "@neuf", "@abime", "@trouvaille"].includes(l), `${a.id} : ${l}`);
    for (const c of a.cycles) assert.ok((a.qui === "renard" ? CYCLES_RENARD : CYCLES)[c], `${a.id} : ${c}`);
    if (a.avec) { assert.ok(HABITANTS[a.avec] && a.avec !== a.qui, a.id); for (const c of a.autre) assert.ok((a.avec === "renard" ? CYCLES_RENARD : CYCLES)[c], `${a.id} : ${c}`); }
    assert.ok(!a.objet || OBJETS.includes(a.objet), `${a.id} : ${a.objet}`);
  }
  const paires = actions.filter((a) => a.genre === "rencontre").map((a) => [a.qui, a.avec].sort().join());
  assert.equal(new Set(paires).size, paires.length, "la même rencontre écrite deux fois");
});

const REPROCHE = /longtemps|enfin (?:là|te|toi)|t’attend(?:ait|ais|ions)|on t’a attend|où étais|tu (?:nous )?(?:as|avais) manqué|manqu(?:é|ais|ait) (?:à|une)|absen(?:t|ce) (?:de toi|depuis)|oublié(?:e|s)? de venir|pas venu|depuis (?:des|que tu)|jours? sans/i;
const PRESSION = /\bXP\b|séance|entraîn|calorie|performance|effort|muscl|encore un peu|plus vite|plus loin|plus fort|n’abandonne|dépêche|dernière chance|expire|bravo|félicitations|tu (?:aurais|devrais|dois|peux mieux)|il faut que tu|repose-toi|record/i;
const BLESSURE = /bless|sang|mort(?!ier|e?s?-saison)|mour|tuer|tué|saign|douleur|cass(?:é|er) (?:la|une) jambe/i;
const GENRE = /\b(?:tu|t’|te|toi) ?(?:es|étais|seras|voilà) (?!au )(?:\p{L}+ )?\p{L}+(?:é|ée|i|ie|u|ue|if|ive|eux|euse|êt|ête|eul|eule)(?!\p{L})/iu;

test("les textes : courts, propres, sans reproche, sans pression et sans genre supposé", () => {
  const dits = [...actions.flatMap((a) => a.dit.map((t) => [a.id, t])), ...gens.flatMap((h) => [h.fuite.dit, h.fuite.abriDit].filter(Boolean).map((t) => [`${h.id}.fuite`, t]))];
  const faits = [...actions.map((a) => [a.id, a.fait]), ...gens.flatMap((h) => [h.fuite.fait, h.fuite.abri, h.attend[1]].map((t) => [`${h.id}.fuite`, t]))];
  assert.ok(dits.length >= 250);
  for (const [id, t] of [...dits, ...faits]) {
    for (const phrase of t.split(/(?<=[.!?…:])\s+/)) assert.ok(phrase.replace(/[«»]/g, "").trim().split(/\s+/).length <= MOTS_PAR_PHRASE, `${id} : ${phrase}`);
    for (const [mot, re] of BANNIES) { re.lastIndex = 0; assert.ok(!re.test(t), `${id}, ${mot} : ${t}`); }
    assert.doesNotMatch(t, /[—–']/, id);
    assert.doesNotMatch(t, REPROCHE, id);
    assert.doesNotMatch(t, PRESSION, id);
    assert.doesNotMatch(t, BLESSURE, id);
    assert.doesNotMatch(t, GENRE, id);
  }
  // Une réplique tient en deux lignes de téléphone.
  for (const [id, t] of dits) assert.ok(t.length <= 68, `${id} : ${t.length}`);
  assert.equal(new Set(dits.map(([, t]) => t)).size, dits.length, "deux personnes disent la même chose");
  for (const a of HABITANTS.isaure.actions) assert.doesNotMatch(a.dit.join(" "), /\bfaut\b|bravo/i, a.id);
  assert.ok(HABITANTS.renard.actions.every((a) => !a.dit.length), "le renard ne parle pas");
});

test("les filtres de ton refusent bien ce qu'ils doivent refuser", () => {
  for (const t of ["Tu n’es pas venu hier.", "Trois jours sans te voir !", "Tu nous as manqué.", "Où étais-tu ?"]) assert.match(t, REPROCHE);
  for (const t of ["Encore un peu, tu y es presque.", "Une séance de plus ?", "Tu devrais courir.", "Bravo !"]) assert.match(t, PRESSION);
  for (const t of ["Te voilà revenue.", "Tu es arrivé."]) assert.match(t, GENRE);
});

test("le moteur est pur : ni horloge, ni hasard, ni réseau ; même village, même jour, même heure, même scène", () => {
  for (const f of ["lieux.mjs", "moteur.mjs", "verifier.mjs", "animations.mjs", ...readdirSync(new URL("habitants/", DOSSIER)).map((x) => `habitants/${x}`)]) assert.doesNotMatch(lire(f), /Date\.now|new Date\(\)|Math\.random|performance\.|fetch\(|localStorage|setTimeout/, f);
  const jour = "2027-06-18", avant = JSON.stringify([0, 431, 700.5, 1111, 1439].map((t) => sceneA(journee(V, jour), t)));
  journee(VILLAGES.petit, "2030-02-02"); journee(V, "2027-06-19");
  assert.equal(JSON.stringify([0, 431, 700.5, 1111, 1439].map((t) => sceneA(journee(structuredClone(V), jour), t))), avant);
  assert.notEqual(JSON.stringify(sceneA(journee({ ...V, graine: 99 }, jour), 700.5)), JSON.stringify(sceneA(journee(V, jour), 700.5)), "deux villages ne vivent pas la même journée");
});

test("les saisons et la lumière sont celles du hameau", () => {
  for (let i = 0; i < 365; i += 9) for (const sud of [false, true]) for (const h of [0, 7, 9, 12, 17, 19, 21, 23]) {
    const [a, m, j] = jourN(i).split("-").map(Number), vrai = Hameau.lumiere(new Date(a, m - 1, j, h), { sud });
    assert.deepEqual({ saison: saisonDe(jourN(i), sud), moment: momentDe(saisonDe(jourN(i), sud), h * 60) }, vrai);
  }
});

test("une année entière, quatre villages : personne n'est à deux endroits, ne saute, ne court sans raison, ni ne passe la nuit dehors", () => {
  assert.deepEqual(ANNEE.flatMap(incoherences), []);
  for (const v of [VILLAGES.debut, VILLAGES.petit, VILLAGES.moyen, { ...VILLAGES.moyen, sud: true, graine: 5 }]) assert.deepEqual(annee(v).flatMap(incoherences), []);
  // De minuit à minuit, on se réveille où l'on s'est couché.
  for (let i = 1; i < 60; i++) assert.deepEqual(pieds(ANNEE[i - 1], 1439.999), pieds(ANNEE[i], 0));
});

test("tous les états du village, avec les habitants qui peuvent y être", () => {
  for (let stade = 1; stade <= 10; stade++) for (const batiments of [{}, V.batiments]) {
    const v = { graine: stade, stade, batiments, renard: stade % 2 === 0, habitants: Hameau.HABITANTS.filter((h) => h.stade <= stade).map((h) => h.id) };
    for (let i = 0; i < 365; i += 23) assert.deepEqual(incoherences(journee(v, jourN(i))), [], `état ${stade}`);
  }
});

test("jamais deux jours de suite pareils, et aucune réplique ordinaire deux jours de suite", () => {
  for (let i = 1; i < 365; i++) {
    for (const q of Object.keys(HABITANTS)) {
      assert.notEqual(suite(ANNEE[i].gens[q]).join(), suite(ANNEE[i - 1].gens[q]).join(), `${q}, ${jourN(i)}`);
      const n = numero(jourN(i)), manie = manieDuJour(q, n).id;
      assert.ok(suite(ANNEE[i].gens[q]).includes(manie), `${q} n'a pas eu sa manie du jour`);
      assert.ok(!suite(ANNEE[i - 1].gens[q]).includes(manie), `${q} avait déjà cette manie la veille`);
    }
    const hier = new Set(ANNEE[i - 1].paroles.map((p) => p.texte));
    for (const p of ANNEE[i].paroles) assert.ok(!hier.has(p.texte), p.texte);
  }
  for (let n = 0; n < 500; n++) assert.ok(!(sonJour(3, n, "x") && sonJour(3, n + 1, "x")));
});

test("assez de variété, mesurée", () => {
  const par = variete(ANNEE);
  for (const h of gens) {
    const evenements = h.actions.filter((a) => ["neuf", "abime", "trouvaille", "retour", "salut"].includes(a.genre)).length;
    assert.equal(par[h.id].parAn, h.actions.length - evenements, `${h.id} : une action écrite n'est jamais jouée`);
    if (h.id === "renard") continue;
    assert.ok(par[h.id].parJour >= 15, `${h.id} : ${par[h.id].parJour} actions par jour`);
    assert.ok(par[h.id].ressemblance <= 0.55, `${h.id} : ${par[h.id].ressemblance} en commun avec la veille`);
    assert.equal(par[h.id].seul, 0, `${h.id} passe un jour sans rencontrer personne`);
  }
  assert.ok(attente(ANNEE) < 0.08);
});

test("le caractère se reconnaît sans le nom, sans le lieu et sans l'objet : aux gestes seuls", () => {
  const juste = reconnaitre(ANNEE, (c) => [`c:${c}`]);
  for (const [q, x] of Object.entries(juste)) assert.ok(x >= 0.6, `${q} : ${x}`); // au hasard : 0,09
});

test("personne ne tourne en rond : pas d'attente de plus d'une heure et demie, même les soirs de pluie, et les longues restent rares", () => {
  const longues = ANNEE.flatMap((J) => Object.entries(J.gens).flatMap(([q, g]) => g.segments.filter((s) => s.type === "attente" && s.a - s.de > 60).map((s) => [q, J.jour, s.de, s.a])));
  // Le renard, lui, a le droit d'attendre : c'est son métier.
  assert.deepEqual(longues.filter(([q, , de, a]) => a - de > (q === "renard" ? 150 : 90)), []);
  assert.ok(longues.length <= 40, `${longues.length} attentes de plus d'une heure en un an`);
});

test("les habitants se croisent vraiment : même lieu, même heure, à deux pas l'un de l'autre", () => {
  let vues = 0, signes = 0;
  for (const J of ANNEE.filter((_, i) => i % 7 === 0)) {
    for (const [q, g] of Object.entries(J.gens)) for (const s of g.segments) if (s.action?.genre === "rencontre" && !s.second) {
      const scene = sceneA(J, (s.de + s.a) / 2), a = scene.gens.find((x) => x.id === q), b = scene.gens.find((x) => x.id === s.avec);
      assert.equal(a.lieu, b.lieu); assert.equal(a.action, b.action); assert.ok(distance([a.x, a.y], [b.x, b.y]) < 9);
      vues++;
    }
    for (let t = 480; t < 1200; t += 5) signes += sceneA(J, t).gens.some((g) => g.croise);
  }
  assert.ok(vues > 400 && signes > 100, `${vues} rencontres, ${signes} saluts`);
  assert.equal(new Set(RANGS.map((q) => place("foyer", q).join())).size, RANGS.length, "deux personnes au même point");
});

test("l'attaque, à toute heure : chacun s'abrite avant le passage, à sa manière, puis revient et répare", () => {
  const possibles = BATIS.filter((l) => existe(l, V));
  for (let i = 0; i < 365; i += 3) {
    const t = (i * 97) % 1440, casse = [0, 1, 2, 3].slice(0, i % 4).map((k) => possibles[(i * 7 + k * 5) % possibles.length]), efface = Object.keys(EFFACES)[i % 3];
    const J = journee({ ...V, evenements: [{ a: t, type: "attaque", efface, casse }] }, jourN(i)), a = J.attaques[0];
    assert.deepEqual(incoherences(J), []);
    assert.deepEqual(pieds(J, Math.max(0, a.cloche - 0.5)), pieds(ANNEE[i], Math.max(0, a.cloche - 0.5)), "ce qui s'est passé avant la cloche a changé");
    assert.ok(a.debut - a.cloche <= 25 && a.fin - a.debut === PASSAGE);
    assert.ok(sceneA(J, a.debut + 5).efface?.id === efface && sceneA(J, a.debut + 5).gens.every((g) => g.type === "abri"));
    for (const l of Object.values(a.abris)) assert.ok(LIEUX[l].abri && !a.casse.includes(l), l);
    if (a.casse.length && a.cloche > 420 && a.cloche < 960) for (const h of humains) assert.ok(J.gens[h.id].segments.some((s) => s.action?.genre === "abime" && a.casse.includes(s.lieu) && s.de >= a.fin), `${h.id} ne répare rien, ${jourN(i)}`);
  }
  assert.equal(new Set(gens.map((h) => h.fuite.fait)).size, gens.length);
  assert.equal(new Set(gens.map((h) => h.fuite.abri)).size, gens.length);
  // Un tout petit village n'a que le vieux mur ou la première maison. C'est assez.
  for (const v of [VILLAGES.debut, { graine: 4, stade: 2, habitants: ["odile"] }]) assert.deepEqual(incoherences(journee({ ...v, evenements: [{ a: 600, type: "attaque", casse: ["toit"] }] }, "2027-03-03")), []);
});

test("quand quelque chose arrive en pleine journée, personne ne saute et chacun finit ce qu'il faisait", () => {
  const sans = { ...V, batiments: { ...V.batiments, forge: 0 } };
  for (let i = 0; i < 365; i += 9) {
    const t = 1 + (i * 131) % 1400, base = journee(sans, jourN(i));
    for (const e of [{ type: "neuf", lieu: "forge", batiments: { forge: 1 } }, { type: "retour" }, { type: "salut" }, { type: "trouvaille" }]) {
      const J = journee({ ...sans, evenements: [{ a: t, ...e }] }, jourN(i));
      assert.deepEqual(incoherences(J), []);
      for (const x of [t / 2, t]) assert.deepEqual(pieds(J, x), pieds(base, x), `${e.type}, ${jourN(i)}`);
      const genre = e.type;
      if (t > 540 && t < 1000) assert.ok(humains.filter((h) => J.gens[h.id].segments.some((s) => s.action?.genre === genre && s.de >= t)).length >= 3, `${genre} : personne ne vient, ${jourN(i)}`);
      if (e.type === "retour" && t > 420 && t < 1200) assert.ok(J.gens.isaure.segments.some((s) => s.action?.genre === "retour"), "Isaure n'a pas levé la tête");
    }
  }
  const deux = journee({ ...V, evenements: [{ a: 600, type: "trouvaille" }, { a: 700, type: "attaque", casse: ["four"] }, { a: 900, type: "retour" }] }, "2027-09-09");
  assert.deepEqual(incoherences(deux), []);
});

test("les cycles à dessiner : peu, classés par utilité, et neuf suffisent pour le premier morceau", () => {
  const noms = Object.keys(CYCLES), temps = tempsParCycle(ANNEE), morceau = noms.filter((c) => CYCLES[c].morceau);
  assert.ok(noms.length <= 14 && Object.keys(CYCLES_RENARD).length === 3);
  assert.deepEqual(noms.filter((c) => !actions.some((a) => a.cycles.includes(c)) && !["marcher", "porter"].includes(c)), [], "un cycle ne sert à rien");
  const ordre = noms.filter((c) => c !== "marcher" && c !== "courir");
  for (let i = 1; i < ordre.length; i++) assert.ok(temps[ordre[i]] <= temps[ordre[i - 1]] * 1.1, `${ordre[i]} est plus vu que ${ordre[i - 1]}`);
  assert.deepEqual(morceau, noms.slice(0, 9));
  for (const c of noms) assert.ok(CYCLES[c].morceau || CYCLES[CYCLES[c].repli]?.morceau, `${c} n'a pas de remplaçant dans le premier morceau`);
  assert.ok(jouables(morceau) >= 0.75 && morceau.reduce((t, c) => t + (temps[c] || 0), 0) >= 0.85);
});

test("on peut aller partout à pied, et chacun a un chez-soi à chaque état", () => {
  for (const a of Object.keys(LIEUX)) for (const b of Object.keys(LIEUX)) assert.ok(route(a, b).every(Boolean), `${a} → ${b}`);
  for (const [a, b] of SENTIERS) assert.ok(LIEUX[a] && LIEUX[b]);
  for (let stade = 1; stade <= 10; stade++) for (const q of TOUS) assert.ok(existe(chezDe(q, { stade }), { stade }));
});

test("la page de démonstration et la liste des actions sont à jour, et la page n'appelle rien", () => {
  assert.equal(lire("demo.html"), page(), "relancer : node tools/grand-jeu/vie/page.mjs");
  assert.equal(lire("actions.md"), liste(), "relancer : node tools/grand-jeu/vie/mesures.mjs --ecrire");
  assert.doesNotMatch(page(), /https?:\/\/(?!www\.w3\.org)|fetch\(|XMLHttpRequest|WebSocket|@import|<link|src="(?!data:)/);
});
