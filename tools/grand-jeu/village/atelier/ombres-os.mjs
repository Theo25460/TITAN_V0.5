// Les ombres qui ont un squelette : node atelier/ombres-os.mjs écrit donnees/ombres-os.bin
// Le dossier JEU_TRAVAIL/village/ombres contient les modèles de la session finition visuelle (tools/grand-jeu/village-habitants, claude/finition-visuelle, 4fd4c0802) : cerf-ombre.glb, chien-ombre.glb, voutee-ombre.glb, et les mêmes en couleurs : cerf, chien et voutee, .glb et .png.
// Les petits modèles n'ont pas d'image. Chaque point prend donc la couleur du point le plus proche sur le grand modèle, une fois pour toutes ici.
// Un squelette par ombre coûterait un dessin par ombre. On range donc les gestes dans une petite image : une ligne par instant, trois points par os. La carte graphique y lit la pose de chacune, et toutes celles d'une même sorte se dessinent d'un coup (jeu/ombres.mjs).
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import { pathToFileURL } from "node:url"; import { createRequire } from "node:module"; const sharp = createRequire(path.join(process.env.JEU_OUTILS || "/opt/jeu", "package.json"))("sharp");
const ICI = path.dirname(new URL(import.meta.url).pathname), D = path.join(ICI, "../donnees"), DE = path.join(process.env.JEU_TRAVAIL || "", "village/ombres"), T = await import(pathToFileURL(path.join(ICI, "../../chapitre-1/lib/three.mjs")).href);
// nombre d'instants gardés dans chaque geste ; les deux premiers tournent en boucle. yeux : sur quel os, et où (null : l'os de chaque œil)
const GESTES = { debout: 12, marche: 24, leve: 16 }, FORMES = { cerf: { yeux: null, avance: 0.03 }, chien: { yeux: null, avance: 0.03 }, voutee: { yeux: [[0.036, 0.07, 0.11], [-0.036, 0.07, 0.11]] } };
// un nombre sur deux octets
const demi = (x) => { const s = x < 0 ? 32768 : 0, a = Math.abs(x); if (a < 6.1e-5) return s | Math.round(a * 16777216); const e = Math.floor(Math.log2(a)), m = Math.round((a / 2 ** e - 1) * 1024); return s | (((e + 15) << 10) + m); };
const lire = (f) => { const b = fs.readFileSync(f); return new Promise((ok, non) => new T.GLTFLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), "", ok, non)); };
// le point d'un triangle le plus proche de p : sa distance, et la part de chacun des trois sommets
const moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], fois = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function proche(p, A, B, C) {
  const e = moins(B, A), f = moins(C, A), d = moins(p, A), ee = fois(e, e), ef = fois(e, f), ff = fois(f, f), de = fois(d, e), df = fois(d, f), k = ee * ff - ef * ef || 1e-12, L = [[(ff * de - ef * df) / k, (ee * df - ef * de) / k]], borne = (x) => Math.min(1, Math.max(0, x));
  if (L[0][0] < 0 || L[0][1] < 0 || L[0][0] + L[0][1] > 1) { L.length = 0; const g = moins(C, B), h = borne(fois(moins(p, B), g) / (fois(g, g) || 1e-12)); L.push([borne(de / (ee || 1e-12)), 0], [0, borne(df / (ff || 1e-12))], [1 - h, h]); }
  return L.map(([u, v]) => { const q = [0, 1, 2].map((i) => d[i] - e[i] * u - f[i] * v); return [Math.sqrt(fois(q, q)), 1 - u - v, u, v]; }).sort((a, b) => a[0] - b[0])[0];
}
// la couleur de chaque point : celle de l'endroit le plus proche du grand modèle, un peu floutée ; un côté qui regarde ailleurs passe après
async function couleurs(nom, G, n) {
  const g = await lire(path.join(DE, nom + ".glb")), { data, info } = await sharp(path.join(DE, nom + ".png")).blur(2.5).removeAlpha().raw().toBuffer({ resolveWithObject: true }), R = new Uint8Array(n * 4).fill(255), F = []; const v3 = (a, i) => [a.getX(i), a.getY(i), a.getZ(i)];
  g.scene.traverse((q) => { if (!q.isSkinnedMesh) return; const { attributes: a, index: x } = q.geometry; for (let k = 0; k < x.count; k += 3) { const S = [0, 1, 2].map((e) => x.getX(k + e)), V = S.map((s) => v3(a.position, s)); F.push({ V, n: croix(moins(V[1], V[0]), moins(V[2], V[0])), uv: S.map((s) => [a.uv.getX(s), a.uv.getY(s)]) }); } });
  for (let i = 0; i < n; i++) { const p = v3(G.position, i), N = v3(G.normal, i); let m = null, md = 1e9; for (const f of F) { const r = proche(p, ...f.V), d = r[0] + (fois(f.n, N) < 0 ? 0.05 : 0); if (d < md) { md = d; m = [f, r]; } }
    const [X, Y] = [info.width, info.height].map((l, e) => Math.min(l - 1, Math.max(0, Math.floor(l * m[0].uv.reduce((a, q, s) => a + q[e] * m[1][s + 1], 0))))); for (let k = 0; k < 3; k++) R[i * 4 + k] = data[(Y * info.width + X) * 3 + k]; }
  return R;
}
const tete = { gestes: GESTES, formes: [] }, morceaux = []; let ou = 0; const range = (t) => { const b = Buffer.from(t.buffer, t.byteOffset, t.byteLength), v = Buffer.alloc(-b.length & 3); morceaux.push(b, v); const d = ou; ou += b.length + v.length; return d; };
for (const [nom, F] of Object.entries(FORMES)) {
  const g = await lire(path.join(DE, nom + "-ombre.glb")); let o; g.scene.traverse((q) => { if (q.isSkinnedMesh) o = q; }); const G = o.geometry.attributes, n = G.position.count, S = o.skeleton, B = S.bones, mx = new T.AnimationMixer(g.scene), M = new T.Matrix4(); g.scene.updateMatrixWorld(true);
  const P = new Float32Array(n * 3), N = new Int8Array(n * 4), J = new Uint8Array(n * 4), W = new Uint8Array(n * 4); let h = 0;
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = G.position.getComponent(i, k); N[i * 4 + k] = Math.round(G.normal.getComponent(i, k) * 127); } h = Math.max(h, P[i * 3 + 1]); let s = 0; for (let k = 0; k < 4; k++) { J[i * 4 + k] = G.skinIndex.getComponent(i, k); s += W[i * 4 + k] = Math.round(G.skinWeight.getComponent(i, k) * 255); } W[i * 4] += 255 - s; }
  const total = Object.values(GESTES).reduce((a, k) => a + k + 1, 0), Q = new Uint16Array(total * B.length * 12); let l = 0; const durees = {};
  for (const [geste, k] of Object.entries(GESTES)) {
    const c = g.animations.find((a) => a.name === geste), a = mx.clipAction(c); durees[geste] = +c.duration.toFixed(3); mx.stopAllAction(); a.reset().play();
    for (let i = 0; i <= k; i++, l++) { mx.setTime(Math.min(c.duration * (1 - 1e-6), geste !== "leve" && i === k ? 0 : (c.duration * i) / k)); g.scene.updateMatrixWorld(true); B.forEach((b, j) => { const e = M.multiplyMatrices(b.matrixWorld, S.boneInverses[j]).multiply(o.bindMatrix).elements; for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) Q[(l * B.length * 3 + j * 3 + r) * 4 + q] = demi(e[q * 4 + r]); }); }
  }
  // les yeux : là où est l'os au repos, un peu en avant
  mx.stopAllAction(); S.pose(); g.scene.updateMatrixWorld(true); const os = (q) => B.findIndex((b) => b.name === q), p = new T.Vector3(), yeux = (F.yeux || [0, 0]).map((e, i) => { const j = os(e ? "head" : i ? "eye_R" : "eye_L"); p.setFromMatrixPosition(M.copy(S.boneInverses[j]).invert()); return [...(e ? [p.x + e[0], p.y + e[1], p.z + e[2]] : [p.x, p.y, p.z + F.avance]).map((x) => +x.toFixed(3)), j]; });
  const I = Uint16Array.from(o.geometry.index.array); tete.formes.push({ nom, points: n, triangles: I.length / 3, os: B.length, lignes: total, haut: +h.toFixed(2), durees, yeux, P: range(P), N: range(N), C: range(await couleurs(nom, G, n)), J: range(J), W: range(W), Q: range(Q), I: range(I) }); console.log(nom, n, "points", I.length / 3, "triangles", B.length, "os,", h.toFixed(2), "m de haut", JSON.stringify(yeux));
}
let j = Buffer.from(JSON.stringify(tete)); j = Buffer.concat([j, Buffer.alloc(-j.length & 3, 32)]); const l4 = Buffer.alloc(4); l4.writeUInt32LE(j.length); const z = zlib.gzipSync(Buffer.concat([l4, j, ...morceaux]), { level: 9 }); fs.writeFileSync(path.join(D, "ombres-os.bin"), z); console.log("ombres-os.bin", Math.round(z.length / 1024) + " Ko");
