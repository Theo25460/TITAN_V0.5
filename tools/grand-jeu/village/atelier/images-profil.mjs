// Les images de profil du village, prises dans le jeu : RACINE=…/tools/grand-jeu node atelier/images-profil.mjs dossier essai|fini [noms…]
// Un vrai flou d'objectif : la même image est dessinée depuis plusieurs points d'une ouverture ronde, tous tournés vers le sujet, puis additionnée. Cela adoucit aussi les bords.
import fs from "node:fs"; import { ouvrir } from "./photo.mjs"; const { VUES } = await import(process.env.VUES || "./images-profil-vues.mjs");     // VUES : un autre fichier de vues, pour chercher un angle
const [, , dos, mode = "essai", ...noms] = process.argv, FINI = mode === "fini", COTE = 640, POINTS = FINI ? 2 : 1, POSES = FINI ? 72 : 10; fs.mkdirSync(dos, { recursive: true });
const DANS = async () => {
  const L = await import("/village/jeu/lumiere.mjs"), T = await import("/chapitre-1/lib/three.mjs"), { m, l, v, soir } = J, V = (a) => new T.Vector3(...a); window.T = T; window.L = L; document.querySelectorAll("body > *:not(canvas)").forEach((e) => (e.style.visibility = "hidden")); m.toutEntier = true; m.regler(2, m.finesse);
  window.CLIC = async (q, poses) => {
    if (!q.gens) J.h.tous.forEach((p) => (p.absent = true)); for (const k of ["vie", "p"]) J[k].avance = () => {}; v.poser(0, 0, 0.5); m.avance(0.05); m.scene.traverse((o) => { if (o.geometry?.attributes.aN) o.visible = false; });     // sans les gens ni les oiseaux
    if (q.avant) await (0, eval)(`(${q.avant})`)(J, T, L, q);
    const c = m.camera, gl = m.rendu.getContext(), C = V(q.de), R = V(q.vers), net = V(q.net || q.vers), D = R.clone().sub(C).normalize(), X = D.clone().cross(V([0, 1, 0])).normalize(), Y = X.clone().cross(D), dn = net.clone().sub(C).dot(D), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, S = new Float32Array(w * h * 3), P = new Uint8Array(w * h * 4);
    m.avantTri = () => l.trier(c, q.loin ?? 9); m.viseG.set(...(q.ombre || q.vers)); m.viseG.y = 0; m.rayonG = q.rayon || 8; m.aRefaire = true; c.up.set(0, 1, 0); c.fov = q.f; c.near = q.pres || 0.2; const tan = Math.tan((q.f * Math.PI) / 360), g = 2.2;
    for (const f of [...l.fins]) f.layers.enable(0); for (const f of [...l.legers]) f.layers.disable(0);
    for (let i = 0; i < poses; i++) {
      const r = q.ouv * Math.sqrt((i + 0.5) / poses), a = i * 2.39996, x = r * Math.cos(a), y = r * Math.sin(a), jx = ((i * 0.7549) % 1) - 0.5, jy = ((i * 0.5698) % 1) - 0.5;
      c.position.copy(C).addScaledVector(X, x).addScaledVector(Y, y); c.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, D.clone().negate())); c.updateProjectionMatrix();
      const e = c.projectionMatrix.elements; e[8] += -x / (dn * tan) + (2 * jx) / w; e[9] += -y / (dn * tan) + (2 * jy) / h; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.updateMatrixWorld();
      m.dessiner(); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, P); for (let k = 0, j = 0; k < P.length; k += 4, j += 3) { S[j] += (P[k] / 255) ** g; S[j + 1] += (P[k + 1] / 255) ** g; S[j + 2] += (P[k + 2] / 255) ** g; }
    }
    const t = document.createElement("canvas"); t.width = w; t.height = h; const o = t.getContext("2d"), I = o.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const j = ((h - 1 - y) * w + x) * 3, k = (y * w + x) * 4; for (let b = 0; b < 3; b++) I.data[k + b] = Math.round(255 * (S[j + b] / poses) ** (1 / g)); I.data[k + 3] = 255; } o.putImageData(I, 0, 0); return t.toDataURL("image/png");
  };
};
for (const [n, q] of Object.entries(VUES)) {
  if (noms.length && !noms.includes(n)) continue; const t0 = Date.now(), { p, fin } = await ouvrir(`village/index.html?pas&points=${POINTS}&image=fort&${q.page}`, { l: COTE, h: COTE, dpr: 1, tactile: false });
  try { await p.waitForFunction(() => window.PRET, null, { timeout: 90000 }); await p.evaluate(DANS); const u = await p.evaluate(([q, k]) => window.CLIC(q, k), [{ ...q, avant: q.avant && String(q.avant) }, POSES]); fs.writeFileSync(`${dos}/${n}.png`, Buffer.from(u.split(",")[1], "base64")); console.log(n, ((Date.now() - t0) / 1000).toFixed(0), "s"); } finally { await fin(); }
}
