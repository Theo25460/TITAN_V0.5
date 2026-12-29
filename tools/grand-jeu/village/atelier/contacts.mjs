// Chaque geste de chaque habitant touche-t-il vraiment quelque chose ? On joue tous les ouvrages en entier et on mesure, au moment du contact, la distance entre l'outil (ou la main) et l'objet.
// usage : node atelier/contacts.mjs [--tout]      échoue au-delà de 3 cm, si la personne n'est pas tournée vers ce qu'elle fait, si rien ne change après le contact, ou si elle traverse quelque chose ;
// PARLE=1 : la même chose, en touchant la personne toutes les cinq secondes ; elle s'arrête, parle, reprend, et chaque geste doit encore tomber juste
// puis on construit les trois bâtiments, fête comprise : mêmes mesures, et personne ne passe à travers personne
import { ouvrir } from "./photo.mjs"; const LIMITE = 0.03, TOUT = process.argv.includes("--tout"), PARLE = !!process.env.PARLE, SEUL = process.env.SEUL ? process.env.SEUL.split(",") : null; let rate = 0;
const jouer = async (etat) => {
  const { p, fin } = await ouvrir((process.env.PAGE || "village/index.html") + "?pas" + (etat ? "&etat=" + etat : ""), { l: 200, h: 300, dpr: 1 }); await p.waitForFunction(() => window.PRET, null, { timeout: 60000 });
  if (etat) await p.waitForFunction(() => J.h.par.odile, null, { timeout: 60000 });
  await p.evaluate(() => {
    const { h, vie, m, v, metiers, ch } = J, V = m.camera.position.constructor; J.m.image(0.05); vie.attente = 1e9; for (const o of h.tous) { metiers.lacher(o); vie.quitter(o); o.touches = []; o.file = []; o.e = null; o.fixe = true; h.tenir(o, null); h.geste(o, "debout"); } metiers.bouge = []; for (const r of metiers.perdus) r.f(); metiers.perdus = [];
    // ce qui est solide, entre le genou et l'épaule, sur une grille de 10 cm : le décor, puis les objets posés
    const case_ = (x, z) => Math.round(x * 10) + "," + Math.round(z * 10), semer = (S, A, B, C) => { const n = Math.ceil(Math.max(A.distanceTo(B), A.distanceTo(C), B.distanceTo(C)) / 0.08) || 1, q = new V(); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { q.copy(A).multiplyScalar(1 - (i + j) / n).addScaledVector(B, i / n).addScaledVector(C, j / n); const y = q.y - ch.sol(q.x, q.z); if (y > 0.50 && y < 1.30) S.add(case_(q.x, q.z)); } };
    const dur = new Set(), tri = (S, P, I, M, a, b) => { const T = [new V(), new V(), new V()]; for (let k = a; k < b; k += 3) { T.forEach((t, q) => t.fromBufferAttribute ? t.fromBufferAttribute(P, I ? I.getX(k + q) : k + q) : 0); T.forEach((t) => t.applyMatrix4(M)); semer(S, ...T); } };
    for (const o of m.porteurs) if (o.visible && !o.userData.lot && o.geometry.index) tri(dur, o.geometry.attributes.position, o.geometry.index, o.matrixWorld, 0, o.geometry.index.count);
    window.objets = (qui) => { const S = new Set(), pris = new Set((qui.ports || []).flatMap((o) => [[o.c, o.i], ...(o.avec || []).map(([j]) => [o.c, j])]).map(([c, i]) => [metiers.c, metiers.d, metiers.e, metiers.g].indexOf(c) + ":" + i)); for (const [k, c] of [metiers.c, metiers.d, metiers.e, metiers.g].entries()) { const P = c.o.geometry.attributes.position, I = { getX: (k) => c.index[k] }; for (let i = 0; i < c.n; i++) if (c.vus[i] && !pris.has(k + ":" + i) && !(c === metiers.c && metiers.fins.has(i))) tri(S, P, I, c.ou[i], c.debut[i], c.debut[i + 1]); } return S; };
    // joue un ouvrage du début à la fin ; rend le journal des contacts
    window.ouvrage = (nom, n, parle) => {
      const q = h.par[nom]; for (const o of h.tous) o.fixe = o !== q; vie.appels.add(nom); const f = vie.ouvrage(n, q); if (!f) return null; vie.quitter(q); vie.prendre(q, n); q.file = f; q.e = null; const J_ = (h.prises.journal = []), choc = new Set(); let S = objets(q), t = 0, k = 0, tient = 0, prochain = 1.5, dits = 0; const suite = [];
      while ((q.e || q.file.length) && t < 400) { v.poser(q.x, q.z, 0.06); if (parle && t > prochain && q.e) { prochain = t + 5.3; vie.ecouter(q, m.camera.position, () => { dits++; return 1.1; }); } const n0 = J_.length; m.avance(0.04); t += 0.04; for (const r of J_.slice(n0)) suite.push([t + 0.9, r]); for (const s of [...suite]) if (t >= s[0]) { s[1].change = s[1].bouge?.(); delete s[1].bouge; suite.splice(suite.indexOf(s), 1); } if (++k % 5 === 0) { if (k % 50 === 0 || tient !== (q.ports || []).length) { S = objets(q); tient = (q.ports || []).length; } const e = q.e; if (!e?.assis && !e?.leve && n !== "conter" && !q.assis) for (const [D, d] of [[dur, "le décor"], [S, "un objet"]]) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (D.has(case_(q.x + a * 0.1, q.z + b * 0.1))) choc.add(d + " en " + q.x.toFixed(1) + ", " + q.z.toFixed(1)); } }
      for (const s of suite) { s[1].change = s[1].bouge?.(); delete s[1].bouge; } vie.quitter(q); q.e = null; h.geste(q, "debout"); return { L: J_, choc: [...choc], t, dits, fini: t < 400 };
    };
  });
  const R = etat ? { joren: ["puiser", "arroser"], odile: ["auberge", "pommes", "rive"] } : await p.evaluate(() => J.vie.roles);
  for (const [nom, L] of Object.entries(R)) { if (!etat && nom === "odile") continue; for (const n of L) { if (SEUL && !SEUL.includes(n)) continue; for (let tour = 0; tour < 3; tour++) {
    const r = await p.evaluate(([a, b, c]) => window.ouvrage(a, b, c), [nom, n, PARLE]); if (!r) { if (!tour) { console.log("  NON ", nom, n, ": rien à faire"); rate++; } break; }
    const faux = r.L.filter((x) => x.ecart > LIMITE || x.bras > LIMITE || x.face > 0.8 || x.change === false), pire = r.L.reduce((m, x) => Math.max(m, x.ecart, x.bras), 0), ok = !faux.length && !r.choc.length && r.fini; if (!ok) rate++; console.log(ok ? "  oui " : "  NON ", (nom + " · " + n).padEnd(20), String(r.L.length).padStart(3), "contacts, au pire", (pire * 100).toFixed(1).padStart(5), "cm,", r.t.toFixed(0) + " s", PARLE ? r.dits + " fois" : "", r.fini ? "" : "SANS FIN", r.choc.length ? "traverse " + r.choc.slice(0, 4).join(" ; ") : "");
    for (const x of TOUT ? r.L : faux.slice(0, 8)) console.log("         ", x.quoi, x.sorte, "écart", (x.ecart * 100).toFixed(1), "bras", (x.bras * 100).toFixed(1), "de côté", x.face, "| droite, haut, devant :", x.ou.join(" / "), x.change === false ? "RIEN NE CHANGE" : ""); if (["bancEst", "bancSud", "ronde", "lac", "porteSud", "conter", "auberge"].includes(n)) break; } } }
  await fin();
};
// un chantier entier, avec tout le village : chaque pierre, chaque poutre, chaque coup de marteau, et la distance entre les gens
const PRES = 0.35, chantier = async (nom) => {
  const { p, fin } = await ouvrir((process.env.PAGE || "village/index.html") + "?pas", { l: 200, h: 300, dpr: 1 }); await p.waitForFunction(() => window.PRET, null, { timeout: 60000 });
  const r = await p.evaluate(([nom, PRES, PARLE]) => {
    const { h, vie, m, v, metiers, p } = J, H = h.tous, J_ = (h.prises.journal = []), pres = {}, suite = []; m.image(0.05); p.pieces = 900; p.construire(nom); let t = 0, fete = 0, qui = 0; const pas = 0.05;
    while (t < 90 && (p.chantier || fete < 9)) {
      const n0 = J_.length; for (const o of H) o.vu = true; if (PARLE && t > 3 + qui * 5.3 && p.chantier) vie.ecouter(H[(qui++ * 5) % H.length], m.camera.position, () => 1.1); metiers.avance(pas); vie.avance(pas); p.avance(pas); v.avance(pas); h.avance(pas); m.t += pas; if (m.travail) m.dessiner(); t += pas; if (!p.chantier) fete += pas;
      for (const q of J_.slice(n0)) suite.push([t + 0.9, q]); for (const s of [...suite]) if (t >= s[0]) { s[1].change = s[1].bouge?.(); delete s[1].bouge; suite.splice(suite.indexOf(s), 1); }
      for (let a = 0; a < H.length; a++) for (let b = a + 1; b < H.length; b++) { if (H[a].absent || H[b].absent) continue; const d = Math.hypot(H[a].x - H[b].x, H[a].z - H[b].z), k = H[a].nom + " et " + H[b].nom; if (d < PRES && d < (pres[k]?.[0] ?? 9)) pres[k] = [+d.toFixed(2), +t.toFixed(1)]; }
    }
    for (const s of suite) delete s[1].bouge; return { L: J_, pres, t, fini: t < 90 && !!J.l.sites[nom].bati };
  }, [nom, PRES, PARLE]);
  const faux = r.L.filter((x) => x.ecart > LIMITE || x.bras > LIMITE || x.face > 0.8 || x.change === false), pire = r.L.reduce((m, x) => Math.max(m, x.ecart, x.bras), 0), serres = Object.entries(r.pres), ok = !faux.length && !serres.length && r.fini && r.L.length > 8; if (!ok) rate++;
  console.log(ok ? "  oui " : "  NON ", ("chantier · " + nom).padEnd(20), String(r.L.length).padStart(3), "contacts, au pire", (pire * 100).toFixed(1).padStart(5), "cm,", r.t.toFixed(0) + " s", r.fini ? "" : "PAS FINI", serres.map(([k, [d, t]]) => k + " à " + d + " m (" + t + " s)").join(" ; ")); for (const x of faux.slice(0, 8)) console.log("         ", x.qui, x.quoi, x.sorte, "écart", (x.ecart * 100).toFixed(1), "bras", (x.bras * 100).toFixed(1), "de côté", x.face, x.change === false ? "RIEN NE CHANGE" : ""); await fin();
};
await jouer(""); if (!SEUL || process.env.ETAT) await jouer("puits,auberge"); if (!SEUL || SEUL.includes("chantier")) for (const n of ["puits", "auberge", "tour"]) await chantier(n); console.log(rate ? rate + " ouvrage(s) à reprendre" : "chaque geste touche ce qu'il doit"); process.exit(rate ? 1 : 0);
