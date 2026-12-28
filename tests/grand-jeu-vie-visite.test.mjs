// Le grand jeu, préparation : ce qui arrive aux habitants : attaque, arrivée, nuit, visite (tools/grand-jeu/vie, docs/human-design-iii/grand-jeu/vie.md). Aucun écran ne la lit encore.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { HABITANTS, NOMS } from "../tools/grand-jeu/vie/habitants/index.mjs";
import { LIEUX, BATIS, existe, route, distance } from "../tools/grand-jeu/vie/lieux.mjs";
import { journee, sceneA, cle, numero, saisonDe, momentDe, EFFACES, PASSAGE, visiteA, quartA } from "../tools/grand-jeu/vie/moteur.mjs";
import { incoherences } from "../tools/grand-jeu/vie/verifier.mjs";
import { VILLAGES, ARRIVEES, nuits, annee, suite, variete } from "../tools/grand-jeu/vie/mesures.mjs";

const require = createRequire(import.meta.url), Hameau = require("../js/core/hameau.js"), TEXTES = require("../js/textes/hameau.js");
const gens = Object.values(HABITANTS), humains = gens.filter((h) => h.id !== "renard");
const V = VILLAGES.complet, ANNEE = annee(V), jourN = (i) => cle(numero("2027-01-01") + i);
const pieds = (J, t) => sceneA(J, t).gens.map((g) => [g.id, g.x.toFixed(3), g.y.toFixed(3)].join());

test("Isaure seule : la première image du jeu ne se répète pas, et rien n'y suppose quelqu'un d'autre", () => {
  const jours = annee(VILLAGES.debut), par = variete(jours).isaure, seules = HABITANTS.isaure.actions.filter((a) => a.seule), vues = new Set(jours.flatMap((J) => suite(J.gens.isaure)));
  assert.ok(par.ressemblance < 0.35, `${par.ressemblance} en commun avec la veille`);
  assert.equal(par.identiques, 0);
  assert.ok(seules.length >= 40);
  assert.deepEqual(seules.filter((a) => !vues.has(a.id)).map((a) => a.id), [], "écrite et jamais jouée");
  for (let i = 1; i < 365; i++) { const hier = new Set(jours[i - 1].paroles.map((p) => p.texte)); for (const p of jours[i].paroles) assert.ok(!hier.has(p.texte), p.texte); }
  assert.ok(ANNEE.every((J) => suite(J.gens.isaure).every((id) => !seules.some((a) => a.id === id))), "un geste de solitude dans un village plein");
  // On ne nomme jamais quelqu'un qui n'habite pas encore là.
  for (const v of [VILLAGES.debut, VILLAGES.petit, VILLAGES.moyen]) {
    const absents = humains.filter((h) => h.id !== "isaure" && !v.habitants.includes(h.id)).map((h) => new RegExp(`(?<!\\p{L})${NOMS[h.id]}(?!\\p{L})`, "u"));
    for (const J of annee(v).filter((_, i) => i % 5 === 0)) for (const g of Object.values(J.gens)) for (const s of g.segments) for (const t of [s.fait || "", ...(s.action?.dit || [])]) for (const re of absents) assert.doesNotMatch(t, re);
  }
});

test("la nuit : toujours quelque chose qui bouge, et presque tout le monde dort", () => {
  for (const [nom, v] of Object.entries(VILLAGES)) for (let i = 0; i < 365; i += 13) {
    const J = journee(v, jourN(i));
    for (let t = 0; t < 330; t += 15) assert.ok(Array.from({ length: 30 }, (_, k) => sceneA(J, t + k / 2)).some((s) => s.chouette.cycle === "voler" || s.gens.some((g) => g.type === "trajet")), `${nom}, ${jourN(i)}, ${t} : rien ne bouge`);
    if (nom === "complet") assert.ok(sceneA(J, 130).gens.filter((g) => g.type === "sommeil").length >= 7);
  }
  const plein = nuits(ANNEE.filter((_, i) => i % 7 === 0));
  assert.ok(plein.dehors > 0.5 && plein.fenetre > 0.08, JSON.stringify(plein));
  // Deux rondes par nuit, et jamais la même personne deux nuits de suite.
  const rondes = ANNEE.map((J) => Object.keys(J.gens).filter((q) => J.gens[q].segments.some((s) => s.action?.garde)));
  assert.ok(rondes.every((l) => l.length >= 1) && rondes.slice(1).every((l, i) => !l.some((q) => rondes[i].includes(q))));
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
