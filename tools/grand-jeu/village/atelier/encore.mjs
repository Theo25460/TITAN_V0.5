// Le même toit s'abîme plusieurs fois : après une réparation, après « laisser faire », juste après avoir été réparé. Sans dessiner. Tous les bâtiments qui ont un toit, à chacun de leurs niveaux.
// usage : node atelier/encore.mjs [forge,ecurie] [niveau]
import { ouvrir } from "./photo.mjs"; import { FICHES } from "../jeu/batiments.mjs"; let rate = 0; const vrai = (dit, ok, plus = "") => { if (!ok) rate++; console.log(ok ? "  oui " : "  NON ", dit, plus); }, dit = (e) => JSON.stringify(e);
const [, , noms, niveau] = process.argv, TOUS = Object.keys(FICHES).filter((n) => FICHES[n].trou && (!noms || noms.split(",").includes(n)));
for (const k of niveau ? [+niveau] : [1, 2, 3]) {
  const L = TOUS.filter((n) => FICHES[n].max >= k), etat = Object.keys(FICHES).map((n) => `${n}:${Math.min(k, FICHES[n].max)}`).join(); if (!L.length) continue;
  const { p, fin } = await ouvrir(`village/index.html?pas&semaine=44&etat=${etat}`, { dpr: 1 }); await p.waitForFunction(() => window.PRET || window.RATE, null, { timeout: 60000 });
  await p.evaluate(() => {
    window.passe = (s) => { for (let k = 0; k < s * 30; k++) J.m.avance(1 / 30); }; J.p.etat = "libre"; J.i.r.classList.remove("ouvre"); const T = () => J.p.vague.toits;
    // une vague passée dès le début, qui touche ces bâtiments-là, puis sept secondes pour que tout retombe
    window.vague = async (L) => { const v = J.p.vague; await v.preter(38); v.commencer(); await T().charger(L); v.prevu = { ...v.prevu, coups: L.map((chose, i) => ({ tour: 1, ombre: i + 1, chose })), choses: L }; passe(1); v.lancer(); passe(1); J.p.passerVague(); passe(7); J.i.fermer(); };
    // les morceaux du toit : combien par terre, à leur place ; combien en tas
    window.etat = (n) => { const s = J.l.sites[n], r = T().reps[n], ici = (M, L) => L.some((q) => Math.hypot(M[12] - q.elements[12], M[13] - q.elements[13], M[14] - q.elements[14]) < 0.12), O = r.r.A.charge.map((i) => r.r.c.ou[i].elements), D = r.r.A.charge.map((i) => r.r.c.vus[i]); return { abime: !!s.abime, bord: !!s.bord, prix: J.p.vague.prix(n), neuf: s.neuf, terre: O.filter((M, k) => D[k] && ici(M, r.sol)).length, tas: O.filter((M, k) => D[k] && ici(M, r.tas)).length, morceaux: O.length, pris: r.pris.filter(Boolean).length }; };
    window.repare = (n) => { J.p.pieces = 5000; J.p.reparer(n); let k = 0; while (J.p.vague.toits.enCours && k++ < 200) passe(1); return k; };
  });
  const lire = (n) => p.evaluate((n) => window.etat(n), n), par = (e) => e.abime && e.terre === e.morceaux && e.pris === e.morceaux, nom = (n) => `${n} ${k}`;
  await p.evaluate((L) => vague(L), L); for (const n of L) { const e = await lire(n); vrai(`${nom(n)} : abîmé une première fois, ${e.morceaux} morceaux par terre`, par(e), dit(e)); const d = await p.evaluate((n) => repare(n), n), f = await lire(n); vrai(`${nom(n)} : réparé`, !f.abime && !f.bord && f.pris === 0 && d < 90, `${d} s`); }
  await p.evaluate((L) => vague(L), L); for (const n of L) { const e = await lire(n); vrai(`${nom(n)} : abîmé une deuxième fois, juste après, les morceaux restent par terre`, par(e), dit(e)); }
  await p.evaluate(() => passe(20)); for (const n of L) { const g = await lire(n); vrai(`${nom(n)} : vingt secondes plus tard, ils y sont encore`, g.terre === g.morceaux, dit(g)); }
  // les habitants bouchent le trou, puis la même chose recommence avant qu'on ait payé
  await p.evaluate((L) => { for (const n of L) J.l.sites[n].laisse = true; J.p.lundi(L.map((n) => [n, J.l.sites[n]])); passe(3); J.i.fermer(); }, L); const B = {}; for (const n of L) { const b = (B[n] = await lire(n)); vrai(`${nom(n)} : bouché par les habitants, les morceaux attendent en tas`, b.bord && !b.abime && b.tas === b.morceaux && b.pris === 0, dit(b)); }
  await p.evaluate((L) => vague(L), L); for (const n of L) { const c = await lire(n); vrai(`${nom(n)} : abîmé de nouveau avant d'avoir payé, par terre, et les deux prix s'ajoutent`, par(c) && !c.bord && c.prix === B[n].neuf * 2, dit(c)); await p.evaluate((n) => repare(n), n); const d = await lire(n); vrai(`${nom(n)} : puis réparé, comme neuf`, !d.abime && !d.bord, dit(d)); }
  await fin();
}
console.log(rate ? rate + " défaut(s)" : "tout marche"); process.exit(rate ? 1 : 0);
