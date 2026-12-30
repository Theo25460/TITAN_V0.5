// Combien de triangles et d'appels de dessin au pire : le village complet à seize, vu de 60 endroits et de 5 hauteurs, au téléphone et à l'ordinateur ; puis une vague de 38, une image sur dix.
// usage : node atelier/mesure.mjs [telephone|ordi|vague]
import { ouvrir } from "./photo.mjs"; import { FICHES } from "../jeu/batiments.mjs";
const tous = Object.entries(FICHES).map(([n, q]) => n + ":" + Math.min(3, q.max)).join(), L = process.argv[2] ? [process.argv[2]] : ["telephone", "ordi", "vague"], TAILLES = { telephone: { l: 390, h: 844, dpr: 1 }, ordi: { l: 1280, h: 800, dpr: 1 }, vague: { l: 390, h: 844, dpr: 1 } };
await Promise.all(L.map(async (quoi) => {
  const { p, fin } = await ouvrir("village/index.html?pas&points=2&semaine=44&etat=" + tous, TAILLES[quoi]); await p.waitForFunction(() => window.PRET, null, { timeout: 90000 });
  const r = await p.evaluate(async (quoi) => {
    const { m, v, h, p, vie, metiers, soir } = J, R = { triangles: 0, appels: 0 }, note = (ou) => { const q = m.mesures; if (q.triangles > R.triangles) Object.assign(R, { triangles: q.triangles, ou, pleins: h.tous.filter((o) => o.plein && o.vu).map((o) => o.nom).join() }); R.appels = Math.max(R.appels, q.appels); };
    m.image(0.05); if (quoi !== "vague") { for (const z of [0.05, 0.3, 0.55, 0.8, 1]) for (let i = 0; i < 60; i++) { const x = -12 + (i % 5) * 6, zz = -22 + Math.floor(i / 5) * 5.5; v.poser(x, zz, z); m.image(0.02); note([x, zz, z].join()); } return R; }
p.pieces = 900; const A = p.vague; await A.charger(); await A.preter(38); m.image(0.05); A.commencer(); let t = 0; const pas = 0.08; for (let k = 0; t < 110 && A.etape !== "reste"; k++) { m.avance(pas); t += pas; if (k % 6 === 0) { m.image(0.001); note(A.etape + " " + t.toFixed(0) + " s"); } } return { ...R, t };
  }, quoi); console.log(quoi, JSON.stringify(r)); await fin();
}));
