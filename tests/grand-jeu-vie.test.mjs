// Le grand jeu, préparation : la vie des habitants (tools/grand-jeu/vie, docs/human-design-iii/grand-jeu/vie.md). Aucun écran ne la lit encore.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { BANNIES, MOTS_PAR_PHRASE } from "../tools/ecriture.mjs";
import { HABITANTS, NOMS, GENRES } from "../tools/grand-jeu/vie/habitants/index.mjs";
import { CYCLES, CYCLES_RENARD, OBJETS } from "../tools/grand-jeu/vie/animations.mjs";
import { LIEUX, RANGS, SENTIERS, existe, route, place, distance, BATIS } from "../tools/grand-jeu/vie/lieux.mjs";
import { journee, sceneA, cle, numero, saisonDe, momentDe, sonJour, chezDe, manieDuJour, EFFACES, PASSAGE, visiteA, quartA, attaquer, changer } from "../tools/grand-jeu/vie/moteur.mjs";
import { incoherences } from "../tools/grand-jeu/vie/verifier.mjs";
import { VILLAGES, TOUS, nuits, annee, suite, variete, attente, tempsParCycle, jouables, reconnaitre, liste, ARRIVEES } from "../tools/grand-jeu/vie/mesures.mjs";
import { page } from "../tools/grand-jeu/vie/page.mjs";

const require = createRequire(import.meta.url), Hameau = require("../js/core/hameau.js"), TEXTES = require("../js/textes/hameau.js");
const DOSSIER = new URL("../tools/grand-jeu/vie/", import.meta.url), lire = (f) => readFileSync(new URL(f, DOSSIER), "utf8");
const gens = Object.values(HABITANTS), humains = gens.filter((h) => h.id !== "renard"), actions = gens.flatMap((h) => h.actions);
const V = VILLAGES.complet, ANNEE = annee(V), jourN = (i) => cle(numero("2027-01-01") + i);
const vecu = (J) => [Object.entries(J.gens).map(([q, g]) => [q, g.segments]), J.paroles, J.attaques];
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
    for (const g of GENRES) if (h.id !== "isaure" || g !== "arrivee") assert.ok(h.actions.some((a) => a.genre === g), `${h.id} : ${g}`);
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
  for (const [id, t] of dits) if (!id.endsWith(".arrivee")) assert.ok(t.length <= 68, `${id} : ${t.length}`);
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
  for (const v of [VILLAGES.debut, VILLAGES.petit, VILLAGES.moyen]) assert.deepEqual(annee(v).flatMap(incoherences), []);
  // Au sud, seules les saisons changent de date : un jour sur cinq suffit.
  for (let i = 0; i < 365; i += 5) assert.deepEqual(incoherences(journee({ ...VILLAGES.moyen, sud: true, graine: 5 }, jourN(i))), []);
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
    const evenements = h.actions.filter((a) => ["neuf", "abime", "trouvaille", "retour", "salut", "arrivee", "accueil"].includes(a.genre) || a.seule).length;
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

test("Isaure seule : la première image du jeu ne se répète pas, et rien n'y suppose quelqu'un d'autre", () => {
  const jours = annee(VILLAGES.debut), par = variete(jours).isaure, seules = HABITANTS.isaure.actions.filter((a) => a.seule), vues = new Set(jours.flatMap((J) => suite(J.gens.isaure)));
  assert.ok(par.ressemblance < 0.35, `${par.ressemblance} en commun avec la veille`);
  assert.equal(par.identiques, 0);
  assert.ok(seules.length >= 40);
  assert.deepEqual(seules.filter((a) => !vues.has(a.id)).map((a) => a.id), [], "écrite et jamais jouée");
  for (let i = 1; i < 365; i++) { const hier = new Set(jours[i - 1].paroles.map((p) => p.texte)); for (const p of jours[i].paroles) assert.ok(!hier.has(p.texte), p.texte); }
  // On ne nomme jamais quelqu'un qui n'habite pas encore là.
  for (const v of [VILLAGES.debut, VILLAGES.petit, VILLAGES.moyen]) {
    const absents = humains.filter((h) => h.id !== "isaure" && !v.habitants.includes(h.id)).map((h) => new RegExp(`(?<!\\p{L})${NOMS[h.id]}(?!\\p{L})`, "u"));
    for (const J of annee(v).filter((_, i) => i % 5 === 0)) for (const g of Object.values(J.gens)) for (const s of g.segments) for (const t of [s.fait || "", ...(s.action?.dit || [])]) for (const re of absents) assert.doesNotMatch(t, re);
  }
});

test("la nuit et la solitude, vues sur l'année du village complet", () => {
  const seules = HABITANTS.isaure.actions.filter((a) => a.seule);
  assert.ok(ANNEE.every((J) => suite(J.gens.isaure).every((id) => !seules.some((a) => a.id === id))), "un geste de solitude dans un village plein");
  const plein = nuits(ANNEE.filter((_, i) => i % 7 === 0));
  assert.ok(plein.dehors > 0.5 && plein.fenetre > 0.08, JSON.stringify(plein));
  // Deux rondes par nuit, et jamais la même personne deux nuits de suite.
  const rondes = ANNEE.map((J) => Object.keys(J.gens).filter((q) => J.gens[q].segments.some((s) => s.action?.garde)));
  assert.ok(rondes.every((l) => l.length >= 1) && rondes.slice(1).every((l, i) => !l.some((q) => rondes[i].includes(q))));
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

test("la nuit : toujours quelque chose qui bouge, et presque tout le monde dort", () => {
  for (const [nom, v] of Object.entries(VILLAGES)) for (let i = 0; i < 365; i += 13) {
    const J = annee(v)[i];
    for (let t = 0; t < 330; t += 15) assert.ok(Array.from({ length: 30 }, (_, k) => sceneA(J, t + k / 2)).some((s) => s.chouette.cycle === "voler" || s.gens.some((g) => g.type === "trajet")), `${nom}, ${jourN(i)}, ${t} : rien ne bouge`);
    if (nom === "complet") assert.ok(sceneA(J, 130).gens.filter((g) => g.type === "sommeil").length >= 7);
  }
  assert.ok(sceneA(ANNEE[180], 720).chouette.dort, "la chouette dort à midi");
});

test("quelqu'un s'installe : il arrive par la route, on vient voir, et la suite de la journée tient debout", () => {
  assert.deepEqual(Object.fromEntries(ARRIVEES), Object.fromEntries(Hameau.HABITANTS.map((h) => [h.id, h.stade])));
  for (const [qui] of ARRIVEES) assert.deepEqual(HABITANTS[qui].actions.find((a) => a.genre === "arrivee").dit, [TEXTES.habitant[qui].arrivee]);
  for (let i = 0; i < 365; i += 5) {
    const x = i % 10, [qui, stade] = ARRIVEES[x], avant = ARRIVEES.slice(0, x), v = { graine: 7, stade: Math.max(1, ...avant.map((a) => a[1])), habitants: avant.map((a) => a[0]), renard: i % 2 === 0 }, t = 1 + (i * 173) % 1289;
    const J = journee({ ...v, evenements: [{ a: t, type: "arrivee", qui, stade }] }, jourN(i)), base = journee(v, jourN(i)), la = Math.max(t, 390);
    assert.deepEqual(incoherences(J), []);
    assert.deepEqual(pieds(J, t - 0.5), pieds(base, t - 0.5), "ce qui s'est passé avant a changé");
    const g = sceneA(J, la + 0.01).gens.find((y) => y.id === qui);
    assert.ok(g.y > 72 && g.cycle === "porter", `${qui} n'arrive pas par la route`);
    if (t > 420 && t < 1200) assert.ok(J.gens.isaure.segments.some((s) => s.action?.genre === "accueil"), `Isaure n'accueille pas ${qui}, ${jourN(i)}`);
    assert.deepEqual(pieds(J, 1439.999), pieds(journee({ ...v, stade: Math.max(v.stade, stade), habitants: [...v.habitants, qui] }, jourN(i + 1)), 0), "le lendemain commence ailleurs");
  }
});

test("la visite à la vraie heure : la lumière ne bouge pas, les gestes s'enchaînent, rien ne saute", () => {
  for (const v of [VILLAGES.debut, VILLAGES.complet]) for (const i of [40, 200]) {
    const deja = new Map();
    let avant = null;
    for (let m = 0; m < 1440; m += 0.5) {
      const s = visiteA(v, jourN(i), m, deja);
      assert.equal(s.moment, momentDe(saisonDe(jourN(i)), m));
      if (avant) for (const g of s.gens) { const a = avant.gens.find((x) => x.id === g.id); assert.ok(distance([a.x, a.y], [g.x, g.y]) <= HABITANTS[g.id].vitesse * 10.5 + 0.3, `${g.id} saute, ${jourN(i)} ${m}`); }
      avant = s;
    }
    // Un autre appareil, qui n'ouvre qu'à cette minute, voit la même image.
    for (const m of [127, 755.5, 929.9]) assert.deepEqual(visiteA(v, jourN(i), m), visiteA(v, jourN(i), m, deja));
    // On fait à cette heure ce que dit la journée : dormir la nuit, manger à midi.
    if (v === VILLAGES.complet) {
      assert.ok(visiteA(v, jourN(i), 160, deja).gens.filter((g) => g.type === "sommeil").length >= 7);
      for (const k of [905, 920, 935]) for (const g of Object.values(quartA(v, jourN(i), k, deja).gens)) for (const s of g.segments) assert.ok(!s.action?.repas || s.action.repas === "midi", `on dîne à quinze heures : ${s.action?.id}`);
    }
  }
});

test("l'attaque, à toute heure : chacun s'abrite avant le passage, à sa manière, puis revient et répare", () => {
  const possibles = BATIS.filter((l) => existe(l, V));
  for (let i = 0; i < 365; i += 3) {
    const t = (i * 97) % 1440, casse = [0, 1, 2, 3].slice(0, i % 4).map((k) => possibles[(i * 7 + k * 5) % possibles.length]), efface = Object.keys(EFFACES)[i % 3];
    const e = { a: t, type: "attaque", efface, casse }, base = ANNEE[i], J = attaquer(base, e), a = J.attaques[0];
    if (i % 30 === 0) assert.deepEqual(vecu(J), vecu(journee({ ...V, evenements: [e] }, jourN(i))));
    assert.deepEqual(incoherences(J), []);
    assert.deepEqual(pieds(J, Math.max(0, a.cloche - 0.5)), pieds(base, Math.max(0, a.cloche - 0.5)), "ce qui s'est passé avant la cloche a changé");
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
      const J = changer({ ...base, village: { ...base.village, evenements: [e] } }, { a: t, ...e });
      if (i % 45 === 0) assert.deepEqual(vecu(J), vecu(journee({ ...sans, evenements: [{ a: t, ...e }] }, jourN(i))));
      assert.deepEqual(incoherences(J), []);
      for (const x of [t / 2, t]) assert.deepEqual(pieds(J, x), pieds(base, x), `${e.type}, ${jourN(i)}`);
      const genre = e.type;
      if (t > 540 && t < 1000) assert.ok(humains.filter((h) => J.gens[h.id].segments.some((s) => s.action?.genre === genre && s.de >= t)).length >= 3, `${genre} : personne ne vient, ${jourN(i)}`);
      if (e.type === "retour" && t > 420 && t < 1200) assert.ok(J.gens.isaure.segments.some((s) => s.action?.genre === "retour"), "Isaure n'a pas levé la tête");
    }
  }
  // Ajouter un événement ne touche pas à la journée d'origine.
  const calme = journee(V, "2027-01-10"), copie = JSON.stringify(vecu(calme)), agendas = JSON.stringify(Object.values(calme.gens).map((g) => g.agenda));
  for (const a of [1, 300, 700, 1100, 1300]) { changer(calme, { a, type: "retour" }); attaquer(calme, { a, type: "attaque", casse: ["four"] }); }
  assert.equal(JSON.stringify(vecu(calme)), copie);
  assert.equal(JSON.stringify(Object.values(calme.gens).map((g) => g.agenda)), agendas);
  const deux = journee({ ...V, evenements: [{ a: 600, type: "trouvaille" }, { a: 700, type: "attaque", casse: ["four"] }, { a: 900, type: "retour" }] }, "2027-09-09");
  assert.deepEqual(incoherences(deux), []);
});

test("à la vraie heure, une scène commence là où chacun se trouve, et la vie reprend sans un saut", () => {
  const types = ["attaque", "arrivee", "retour", "trouvaille", "neuf"], sans = { ...V, batiments: { ...V.batiments, forge: 0 } };
  for (let i = 0; i < 60; i++) {
    const type = types[i % 5], x = i % 9, [qui, stade] = ARRIVEES[x], la = ARRIVEES.slice(0, x), jour = jourN(i * 6);
    const v = type === "arrivee" ? { graine: 7, stade: Math.max(1, ...la.map((a) => a[1])), habitants: la.map((a) => a[0]), renard: i % 2 === 0 } : sans;
    const a = 30 + (i * 173) % 1330 + 0.4, scene = { jour, a, type, ...{ attaque: { efface: "heron", casse: ["four", "toit"] }, arrivee: { qui, stade }, neuf: { lieu: "forge", batiments: { forge: 1 } } }[type] };
    const w = { ...v, scenes: [scene] }, deja = new Map(), J = quartA(w, jour, a, deja);
    const place = (s) => s.gens.map((g) => [g.id, g.x.toFixed(3), g.y.toFixed(3)].join());
    assert.deepEqual(place(visiteA(w, jour, a - 0.1, deja)), place(visiteA(v, jour, a - 0.1, deja)), `${type}, ${jour} : l'instant d'avant a changé`);
    let avant = null;
    for (let m = a - 2; m < a + 34; m += 0.2) {
      const s = visiteA(w, jour, m, deja);
      assert.equal(s.moment, momentDe(saisonDe(jour), m), "la lumière quitte l'heure de la personne");
      for (const g of avant ? s.gens : []) { const p = avant.gens.find((y) => y.id === g.id); if (p) assert.ok(distance([p.x, p.y], [g.x, g.y]) <= HABITANTS[g.id].vitesse * 9.4 + 0.3, `${g.id} saute, ${type}, ${jour} ${m}`); else assert.ok(g.id === qui && g.y > 60, `${g.id} surgit`); }
      if (s.efface) assert.ok(s.gens.every((g) => g.type === "abri"), "quelqu'un est resté dehors");
      avant = s;
    }
    const jourPlein = a > 440 && a < 1180, viennent = (genre) => Object.values(J.gens).filter((g) => g.segments.some((s) => s.action?.genre === genre)).length;
    if (type === "attaque") { const [x1] = J.attaques; assert.ok(x1.fin - x1.cloche <= 45, "plus de deux minutes et quart à l'abri"); if (jourPlein) assert.ok(viennent("abime") >= 6); }
    else if (jourPlein) assert.ok(viennent(type === "arrivee" ? "accueil" : type) >= 1, `${type}, ${jour} : personne ne vient`);
    if (type === "arrivee") assert.ok(visiteA(w, jourN(i * 6 + 1), 600).gens.some((g) => g.id === qui), "parti le lendemain");
    if (jourPlein) for (const [q, g] of Object.entries(J.gens)) for (const s of g.segments) if (q !== "renard" && s.type === "attente" && s.de >= 0) assert.ok(s.a - s.de <= 90, `${q} attend ${s.a - s.de} minutes de gestes, ${type}, ${jour}`);
  }
  // Deux scènes coup sur coup : la seconde se joint à la première, ou attend qu'elle soit finie.
  const deux = { ...V, scenes: [{ jour: jourN(9), a: 700, type: "attaque", casse: ["four"] }, { jour: jourN(9), a: 703, type: "retour" }, { jour: jourN(9), a: 714, type: "trouvaille" }] };
  const vues = (m, genre) => Object.values(quartA(deux, jourN(9), m).gens).some((g) => g.segments.some((s) => s.action?.genre === genre));
  assert.ok(vues(704, "retour") && !vues(704, "trouvaille") && vues(721, "trouvaille"));
});

test("la page de démonstration et la liste des actions sont à jour, et la page n'appelle rien", () => {
  assert.equal(lire("demo.html"), page(), "relancer : node tools/grand-jeu/vie/page.mjs");
  assert.equal(lire("actions.md"), liste(), "relancer : node tools/grand-jeu/vie/mesures.mjs --ecrire");
  assert.doesNotMatch(page(), /https?:\/\/(?!www\.w3\.org)|fetch\(|XMLHttpRequest|WebSocket|@import|<link|src="(?!data:)/);
});
