// Le grand jeu, préparation : la mémoire du village (tools/grand-jeu/memoire). Le temps de construction, contre le vrai moteur. À part, pour tourner en même temps que le reste.
import test from "node:test";
import assert from "node:assert/strict";
import * as R from "../tools/grand-jeu/economie/regles.mjs";
import * as Jeu from "../tools/grand-jeu/partage/partie.mjs";
import { choix, empeche } from "../tools/grand-jeu/progression/partie.mjs";
import { semainesPour, tempsDeConstruction } from "../tools/grand-jeu/memoire/temps.mjs";
import { DEBUT, PROFILS, vivreTroisAns } from "../tools/grand-jeu/memoire/simulation.mjs";

const n = R.nombre, plus = R.plus, VIE = Object.fromEntries(PROFILS.map((p) => [p.id, vivreTroisAns(p)]));
let graine = 7;
const parmi = (l) => l[Math.floor(R.tirage(20270104, graine++) * l.length)];

test("le temps de construction : une fourchette que le vrai moteur confirme, ou rien", () => {
  let essais = 0, justes = 0;
  for (const p of PROFILS.filter((x) => ["une", "trois", "cinq", "debutant"].includes(x.id))) {
    const v = VIE[p.id], jalons = [];
    vivreTroisAns(p, { jours: 420, pas: (jour, { seances, etat }) => { if (n(jour) % 23 === 0) for (const id of choix(etat)) { const s = semainesPour(etat, id, seances); if (s) jalons.push({ jour, etat, id, s }); } } });
    for (const { jour, etat, id, s } of jalons) {
      // On ne bâtit plus que cela, au rythme réel de la personne, avec les vraies règles.
      let e = etat, jours = 0;
      const cible = (etat.batiments[id] || 0) + 1;
      while ((e.batiments[id] || 0) < cible && jours < 300) {
        const d = plus(jour, ++jours);
        e = Jeu.avancer(e, v.seances.filter((x) => x.jour <= d && n(x.jour) > n(d) - 130).map((x) => ({ jour: x.jour, minutes: x.minutes, cree: x.jour })), d).etat;
        if (e.attaque.arrive && e.attaque.arrive <= d) e = Jeu.agir(e, { v: "regarder", defenses: [parmi(R.FAIBLESSES)] }).etat;
        if (e.degats) try { e = Jeu.agir(e, { v: "reparer" }).etat; } catch (x) { assert.equal(x.code, "PIECES"); }
        while ((e.batiments[id] || 0) < cible && !empeche(e, id, d)) e = Jeu.agir(e, { v: "batir", id }).etat;
      }
      essais++;
      if (jours / 7 >= s.min - 1 && jours / 7 <= s.max + 1) justes++;
    }
  }
  assert.ok(essais > 60 && justes / essais >= 0.9, `${justes} sur ${essais}`);
});
test("le temps de construction : jamais une date, jamais une séance de plus, et le silence quand on ne sait pas", () => {
  const textes = new Set();
  let irregulier = [0, 0];
  for (const p of PROFILS) vivreTroisAns(p, { pas: (jour, { seances, etat }) => {
    for (const id of choix(etat)) {
      const t = tempsDeConstruction(etat, id, seances);
      if (t) textes.add(t);
      if (p.id === "irregulier") irregulier[t ? 1 : 0]++;
      if (n(jour) - n(DEBUT) < 28) assert.equal(t, null, "moins de quatre semaines");
    }
  } });
  for (const t of textes) assert.match(t, /^(?:Environ [\p{L}-]+|[\p{L}-]+ à [\p{L}-]+) (?:semaines?|mois) à ton rythme$/u);
  assert.ok(irregulier[0] > irregulier[1] * 3, `irrégulier : ${irregulier}`);
  const v = VIE.trois, e = { ...v.etat, batiments: { tour: 1 }, progres: { ...v.etat.progres, poses: {}, etapes: 470 }, pieces: 0 };
  assert.equal(tempsDeConstruction({ ...e, pause: { depuis: v.fin } }, "tour", v.seances), null, "en pause");
  assert.equal(tempsDeConstruction({ ...e, paye: null }, "remparts", v.seances), null, "sans pièces versées, on ne sait pas");
});
