// L'achat groupé des pièges : une seule réponse, dans les règles. L'aperçu du jeu, fait seul pendant son essai, donne la même sur onze mille attaques.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { combinaisons, parade, prevision, prixPieges, vendus } from "../tools/grand-jeu/village/jeu/vagues.mjs";

const require = createRequire(import.meta.url);
globalThis.TitanAtlas = require("../js/core/atlas-moteur.js");
const V = globalThis.TitanVillageMoteur = require("../js/core/village-moteur.js"), L = require("../js/core/village-liste.js"), JOUR = "2027-06-01";

/** Onze mille attaques qui passent, dans des villages de toutes tailles dont la forge est debout : { village, faites, pieges }. */
export function attaques(combien = 11095) {
  let g = 20261230;
  const de = (n) => { g = (Math.imul(g, 1103515245) + 12345) & 0x7fffffff; return Math.floor((g / 0x80000000) * n); }, liste = [];
  while (liste.length < combien) {
    const batiments = { forge: 1 + de(3) };
    for (const [id, b] of Object.entries(V.BATIMENTS)) if (id !== "forge") { const n = de(b.prix.length + 1); if (n) batiments[id] = n; }
    const base = V.nouvelle({ ouvert: "2027-01-04", graine: 1 + de(100000), pieces: 500 }), pieges = Array.from({ length: Math.max(0, de(6) - 3) }, () => ["lanternes", "clochettes"][de(2)]);
    const s = { ...base, jour: JOUR, batiments, attaque: { ...base.attaque, faites: de(40), arrive: JOUR }, progres: { ...base.progres, dit: "2027-05-30", abime: true, pieges } };
    if (V.prevision(s).passent) liste.push(s);
  }
  return liste;
}
/** Ce que la fiche du jeu calculait seule (tools/grand-jeu/village/jeu/vague.mjs, conseil), avec ses propres nombres. */
function duJeu(s) {
  const e = { graine: s.graine, n: s.attaque.faites + 1, premiere: false, batiments: s.batiments }, la = s.progres.pieges, abimes = (P) => prevision(e, P).choses.filter((id) => id !== "cloture").length, n = abimes(la);
  if (!n || !vendus(e.batiments).length) return null;
  const p = parade(e, la);
  if (p) return { pieges: p.pieges, prix: p.prix, casses: 0 };
  const m = combinaisons(e.batiments, la).filter((x) => x.length).map((pieges) => ({ pieges, prix: prixPieges(pieges), casses: abimes([...la, ...pieges]) })).sort((a, b) => a.casses - b.casses || a.prix - b.prix)[0];
  return m && m.casses < n ? m : null;
}
const court = (x) => x && { pieges: x.pieges, prix: x.prix, casses: x.casses };

test("règles, jeu et liste proposent les mêmes pièges, au même prix, sur onze mille attaques", () => {
  const vus = { tout: 0, reste: 0, rien: 0 };
  for (const s of attaques()) {
    const x = court(V.secours(s)), ecran = L.ecran(s, JOUR).attaque.parade;
    assert.deepEqual(x, duJeu(s), JSON.stringify(s.batiments));
    assert.deepEqual(court(ecran), x);
    vus[x ? (x.casses ? "reste" : "tout") : "rien"] += 1;
  }
  assert.ok(vus.tout > 1000 && vus.reste > 1000 && vus.rien > 10, JSON.stringify(vus));
});
test("ce qui est acheté est ce qui se passe : la liste est recalculée, et rien n'est pris pour une autre", () => {
  for (const s of attaques(1500)) {
    const x = V.secours(s), abimes = (e) => e.choses.filter((id) => id !== V.CLOTURE).length;
    if (!x) continue;
    const { etat, evenements } = V.agir(s, { v: "parer", pieges: [...x.pieges].reverse() });
    assert.deepEqual(evenements, [{ type: "parer", pieges: x.pieges, prix: x.prix, casses: x.casses }]);
    assert.equal(etat.pieces, s.pieces - x.prix);
    const combat = V.agir(etat, { v: "regarder" }).evenements.find((e) => e.type === "regarder");
    assert.equal(abimes(combat), x.casses);
    if (x.casses) assert.ok(x.casses < abimes(V.prevision(s))); else assert.equal(combat.passent, 0);
    // Un piège de moins : moins bien. Un de plus : une pièce pour rien.
    for (const autre of [x.pieges.slice(1), [...x.pieges, "lanternes"]]) if (autre.length && s.progres.pieges.length + autre.length <= V.PIEGES_MAX) assert.equal(L.refus({ ...s, pieces: 9999 }, { v: "parer", pieges: autre }), "INUTILE");
  }
});
