// Le même toit s'abîme plusieurs fois : après une réparation, après « laisser faire », juste après avoir été réparé. Sans dessiner, donc en une minute.
// usage : node atelier/encore.mjs
import { ouvrir } from "./photo.mjs"; let rate = 0; const vrai = (dit, ok, plus = "") => { if (!ok) rate++; console.log(ok ? "  oui " : "  NON ", dit, plus); }; const { p, fin } = await ouvrir("village/index.html?pas", { dpr: 1 }); await p.waitForFunction(() => window.PRET || window.RATE, null, { timeout: 60000 });
await p.evaluate(() => {
  window.passe = (s) => { for (let k = 0; k < s * 30; k++) J.m.avance(1 / 30); }; J.p.etat = "libre"; J.i.r.classList.remove("ouvre"); const T = () => J.p.vague.toits;
  // une vague d'essai passée dès le début, puis cinq secondes pour que tout retombe
  window.vague = async (k) => { let ok = 0; J.p.essayer(k).then(() => (ok = 1)); while (!ok || !J.p.vague.enCours) { J.m.avance(1 / 30); await new Promise((f) => setTimeout(f, 3)); } passe(2); J.p.passerVague(); passe(7); J.i.fermer(); };
  window.neuve = async () => { const v = J.p.vague; v.preter && (await v.preter(38)); v.commencer(); passe(2); J.p.passerVague(); passe(7); J.i.fermer(); };                 // la même, sans remettre le village à neuf
  // les morceaux du toit : combien par terre, à leur place ; combien en tas
  window.etat = (n) => { const s = J.l.sites[n], r = T().reps[n], ici = (M, L) => L.some((q) => Math.hypot(M[12] - q.elements[12], M[13] - q.elements[13], M[14] - q.elements[14]) < 0.12), O = r.r.A.charge.map((i) => r.r.c.ou[i].elements), D = r.r.A.charge.map((i) => r.r.c.vus[i]); return { abime: !!s.abime, bord: !!s.bord, prix: J.p.vague.prix(n), neuf: s.neuf, terre: O.filter((M, k) => D[k] && ici(M, r.sol)).length, tas: O.filter((M, k) => D[k] && ici(M, r.tas)).length, morceaux: O.length, pris: r.pris.filter(Boolean).length }; };
  window.repare = (n) => { J.p.pieces = 5000; J.p.reparer(n); let k = 0; while (J.p.vague.toits.enCours && k++ < 200) passe(1); return k; };
});
const etat = (n) => p.evaluate((n) => window.etat(n), n), dit = (e) => JSON.stringify(e);
await p.evaluate(() => vague(38)); for (const n of ["auberge", "tour"]) { const e = await etat(n); vrai(`${n} : abîmé une première fois, ${e.morceaux} morceaux par terre`, e.abime && e.terre === e.morceaux && e.pris === e.morceaux, dit(e)); const k = await p.evaluate((n) => repare(n), n), f = await etat(n); vrai(`${n} : réparé`, !f.abime && !f.bord && f.pris === 0, `${k} s`); }
await p.evaluate(() => neuve()); for (const n of ["auberge", "tour"]) { const e = await etat(n); vrai(`${n} : abîmé une deuxième fois, juste après, les morceaux restent par terre`, e.abime && e.terre === e.morceaux && e.pris === e.morceaux, dit(e)); }
await p.evaluate(() => passe(20)); const g = await etat("auberge"); vrai("vingt secondes plus tard, ils y sont encore", g.terre === g.morceaux, dit(g));
// les habitants bouchent le trou, puis la même chose recommence avant qu'on ait payé
await p.evaluate(() => { for (const n of ["auberge", "tour"]) J.l.sites[n].laisse = true; J.p.lundi(["auberge", "tour"].map((n) => [n, J.l.sites[n]])); passe(3); J.i.fermer(); }); const b = await etat("auberge"); vrai("bouché par les habitants : les morceaux attendent en tas", b.bord && !b.abime && b.tas === b.morceaux && b.pris === 0, dit(b));
await p.evaluate(() => neuve()); const c = await etat("auberge"); vrai("abîmé de nouveau avant d'avoir payé : par terre, et les deux prix s'ajoutent", c.abime && !c.bord && c.terre === c.morceaux && c.prix === b.neuf * 2, dit(c)); await p.evaluate(() => repare("auberge")); const d = await etat("auberge"); vrai("puis réparé, comme neuf", !d.abime && !d.bord, dit(d));
await fin(); console.log(rate ? rate + " défaut(s)" : "tout marche"); process.exit(rate ? 1 : 0);
