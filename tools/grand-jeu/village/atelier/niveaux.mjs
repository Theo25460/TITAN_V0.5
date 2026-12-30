// Les trois niveaux d'image, choisis par la durée mesurée des images : node atelier/niveaux.mjs
import { ouvrir } from "./photo.mjs"; let faux = 0; const vrai = (n, ok, x = "") => { if (!ok) faux++; console.log(ok ? "  oui " : "  NON ", n, x); };
const jouer = async (dpr, suite, plus = "", o = {}) => { const { p, fin } = await ouvrir("village/index.html?pas" + plus, { l: 200, h: 300, dpr, ...o }); try { await p.waitForFunction(() => window.PRET, null, { timeout: 90000 }); return await p.evaluate((suite) => { const m = J.m, r = []; for (const [ms, n, brume] of suite) { if (brume !== undefined) J.soir.regler(brume); for (let i = 0; i < n; i++) m.soulager(ms); m.dessiner(); r.push([["leger", "moyen", "fort"][m.niveau], +m.rendu.getPixelRatio().toFixed(2), m.mesures.triangles]); } return r; }, suite); } finally { await fin(); } };
const dit = (r) => r.map((q) => q.join(" ")).join(" | "), est = (r, ...v) => r.every((q, i) => `${q[0]} ${q[1]}` === v[i]);
const L = [
  ["un téléphone fluide monte au niveau fort, après quatre secondes", 3, [[16.7, 200], [16.7, 60]], ["moyen 1.5", "fort 2"]],
  ["s'il peine alors, il redescend et ne remonte plus", 3, [[16.7, 260], [24, 120], [16.7, 600]], ["fort 2", "moyen 1.5", "moyen 1.5"]],
  ["un téléphone qui peine passe au léger, puis réduit l'image", 3, [[40, 75], [40, 80], [40, 80], [40, 200]], ["leger 1.2", "leger 1", "leger 0.85", "leger 0.85"]],
  ["un appareil presque arrêté est soulagé en quinze images", 3, [[700, 15]], ["leger 1.2"]],
  ["une seule image en retard ne change rien", 3, [[16.7, 60], [900, 1], [16.7, 60]], ["moyen 1.5", "moyen 1.5", "moyen 1.5"]],
  ["on ne monte pas pendant la brume du soir", 3, [[16.7, 400, 1]], ["moyen 1.5"]],
  ["un écran ordinaire reste à sa taille", 1, [[16.7, 400]], ["moyen 1"]],
  ["un niveau demandé ne bouge pas", 3, [[60, 300]], ["fort 2"], "&image=fort"],
];
for (const [n, dpr, suite, v, plus] of L) { const r = await jouer(dpr, suite, plus); vrai(n, est(r, ...v), dit(r)); }
const calme = await (async () => { const { p, fin } = await ouvrir("village/index.html?pas", { l: 200, h: 300, dpr: 1 }); try { await p.waitForFunction(() => window.PRET, null, { timeout: 90000 }); await p.emulateMedia({ reducedMotion: "reduce" }); return await p.evaluate(async () => { const { U } = await import("./jeu/lumiere.mjs"), a = U.uTemps.value, t = J.m.t; J.m.avance(1); return [U.uVent.value, J.m.t - t, U.uTemps.value <= J.m.t * 0.25 + 1e-6]; }); } finally { await fin(); } })();
{ const fs = await import("node:fs"), J = new URL("../jeu/", import.meta.url), n = fs.readdirSync(J).filter((q) => q.endsWith(".mjs") && fs.readFileSync(new URL(q, J), "utf8").includes("textureSize")); vrai("aucun dessin ne demande la taille d'une image à la carte graphique (l'émulateur Android tombe)", !n.length, n.join(" ")); }
vrai("moins de mouvement demandé : plus de vent, l'eau et le feu très lents", calme[0] === 0 && calme[2], calme.join(" ")); console.log(faux ? `${faux} défaut(s)` : "tout marche"); process.exit(faux ? 1 : 0);
