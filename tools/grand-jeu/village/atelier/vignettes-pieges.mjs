// L'image de chaque piège, pour la fiche de l'attaque et la vente chez Thaïs : des photos des modèles du jeu, prises par le jeu lui-même, au moment où ils agissent (la mâchoire, elle, attend grande ouverte).
// usage : JEU_OUTILS=… node atelier/vignettes-pieges.mjs [dossier]   → vignette-piege-<nom>.webp, 264 × 264
import { ouvrir } from "./photo.mjs"; import { createRequire } from "node:module"; import path from "node:path"; import fs from "node:fs"; import { fileURLToPath } from "node:url";
const D = process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "donnees"), sharp = createRequire(path.join(process.env.JEU_OUTILS || "/opt/jeu", "package.json"))("sharp"); fs.mkdirSync(D, { recursive: true });
// hauteur visée, distance, plongée, ouverture, côté, décalage ; combien de temps après le geste
const VUES = { lanternes: [1.30, 6.3, 33, 32, 0.24, 0.32, 0.42], clochettes: [0.52, 7.4, 36, 32, 0.30, 0, -1], braises: [0.92, 6.7, 27, 34, 0.25, 0, 0.5] };
const { p, fin } = await ouvrir("village/index.html?pas&etat=puits,tour:1,forge:1", { l: 420, h: 420, dpr: 2 }); await p.waitForFunction(() => window.PRET, null, { timeout: 60000 }); await p.addStyleTag({ content: "body > *:not(#toile){visibility:hidden!important}" });
await p.evaluate(async () => { const { h, metiers } = J; for (const q of h.tous) q.absent = true; metiers.c.cacher(...metiers.A.lampadaire); J.v.avance = () => {}; await J.p.vague.pieges.f.poser([]); });
for (const [n, V] of Object.entries(VUES)) {
  await p.evaluate(async ([n, [y, d, inc, f, a, dx, t]]) => {
    const { m, v, l } = J, g = J.p.vague.pieges.f, w = g.lieux[n], c = m.camera, r = (inc * Math.PI) / 180, sol = J.ch.sol(w.x, w.z); g.ranger(); await g.poser([n]); g.armer(n); for (let i = 0; i < 40; i++) g.avance(1 / 60); if (t > 0) { g.agir(n); for (let i = 0; i < t * 60; i++) g.avance(1 / 60); }
    v.poser(w.x, w.z, 0.3); l.tous(); c.position.set(w.x + dx + Math.sin(a) * d * Math.cos(r), sol + y + Math.sin(r) * d, w.z - Math.cos(a) * d * Math.cos(r)); c.fov = f; c.lookAt(w.x + dx, sol + y, w.z); c.updateProjectionMatrix(); m.image(0.001); m.image(0.001);
  }, [n, V]);
  const ou = path.join(D, `vignette-piege-${n}.webp`); await sharp(await p.screenshot()).resize(264, 264).webp({ quality: 76, effort: 6 }).toFile(ou); console.log(path.basename(ou), Math.round(fs.statSync(ou).size / 1024) + " Ko");
}
await fin();
