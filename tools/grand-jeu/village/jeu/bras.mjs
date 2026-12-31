// Les bras, le dos et la tête : le geste vient de l'animation, puis la main va exactement où il faut (une prise, une bûche, un clou) et le regard suit.
import { Vector3, Quaternion } from "../../chapitre-1/lib/three.mjs";
const S = new Vector3(), E = new Vector3(), W = new Vector3(), W_ = new Vector3(), H = new Vector3(), B = new Vector3(), D = new Vector3(), K = new Vector3(), A = new Vector3(), Q = new Quaternion(), P = new Quaternion(), R = new Quaternion(), UN = new Quaternion(), MAIN = new Quaternion();
// une rotation du monde appliquée à un os
export function tourner(o, q) { o.parent.getWorldQuaternion(P); R.copy(P).invert().multiply(q).multiply(P); o.quaternion.premultiply(R); o.updateWorldMatrix(false, true); }
export function membres(g) {
  g.updateWorldMatrix(true, true); const o = (n) => g.getObjectByName(n), m = { R: [o("upper_arm_R"), o("forearm_R"), o("hand_R"), o("prise_R")], L: [o("upper_arm_L"), o("forearm_L"), o("hand_L"), o("prise_L")], tete: o("head"), cou: o("neck"), dos: o("spine"), bassin: o("hips"), jambes: ["R", "L"].map((s) => [o("thigh_" + s), o("shin_" + s), o("foot_" + s)]) }; m.tete.getWorldQuaternion(Q); m.devant = new Vector3(0, 0, 1).applyQuaternion(Q.invert());
  m.os = [...m.R.slice(0, 3), ...m.L.slice(0, 3), m.tete, m.cou, m.dos, ...m.jambes.flat()]; m.doigts = ['R', 'L'].map((s) => ['fingers_1_', 'fingers_2_', 'thumb_1_'].map((n) => o(n + s))); if (m.doigts.flat().every(Boolean)) m.os.push(...m.doigts.flat()); else m.doigts = null; m.haut = m.bassin.position.clone(); m.hautQ = m.bassin.quaternion.clone(); m.pose = m.os.map((b) => b.quaternion.clone()); const l = ([a, b, c]) => a.getWorldPosition(S).distanceTo(b.getWorldPosition(E)) + E.distanceTo(c.getWorldPosition(W)); m.long = { R: l(m.R), L: l(m.L) }; return m;
}
// l'animation ne réécrit pas un os qui n'a pas bougé : on lui rend donc sa pose avant l'image suivante
export function rendre(m) { m.os.forEach((b, i) => b.quaternion.copy(m.pose[i])); m.bassin.position.copy(m.haut); m.bassin.quaternion.copy(m.hautQ); }
export function garder(m) { m.os.forEach((b, i) => m.pose[i].copy(b.quaternion)); m.haut.copy(m.bassin.position); m.hautQ.copy(m.bassin.quaternion); }
// on plie les genoux quand ce que l'on prend est bas : le bassin descend, les pieds ne bougent pas
export function flechir(m, W, cap, max = 0.32) {
  let h = 0; for (const q of W) { const [a, , c, p] = m[q.c]; a.getWorldPosition(S); c.getWorldPosition(E); p.getWorldPosition(H); B.copy(q.pos).sub(H).add(E); D.copy(B).sub(S); const l = D.length(), trop = l - m.long[q.c] * 0.93; if (trop > 0 && D.y < 0) h = Math.max(h, trop * Math.min(1, (-D.y / l) * 1.25) * q.w); } h = Math.min(max, h * 0.8); if (h < 0.004) return;
  const F = (m.pieds ||= m.jambes.map(() => [new Vector3(), new Quaternion()])); m.jambes.forEach(([, , f], i) => { f.getWorldPosition(F[i][0]); f.getWorldQuaternion(F[i][1]); }); m.bassin.getWorldPosition(A); A.y -= h; m.bassin.position.copy(m.bassin.parent.worldToLocal(A)); m.bassin.updateWorldMatrix(false, true);
  m.jambes.forEach(([a, b, c], i) => {
    a.getWorldPosition(S); b.getWorldPosition(E); c.getWorldPosition(W_); const la = E.distanceTo(S), lb = W_.distanceTo(E); D.copy(F[i][0]).sub(S); const l = D.length(), d = Math.min(l, (la + lb) * 0.999); D.divideScalar(l); B.copy(S).addScaledVector(D, d); const x = (la * la - lb * lb + d * d) / (2 * d), y = Math.sqrt(Math.max(0, la * la - x * x)); K.copy(E).sub(S); K.x += Math.sin(cap) * 0.06; K.z += Math.cos(cap) * 0.06; K.addScaledVector(D, -K.dot(D)).normalize(); A.copy(S).addScaledVector(D, x).addScaledVector(K, y);
    Q.setFromUnitVectors(E.sub(S).normalize(), H.copy(A).sub(S).normalize()); tourner(a, Q); b.getWorldPosition(E); c.getWorldPosition(W_); Q.setFromUnitVectors(W_.sub(E).normalize(), H.copy(B).sub(E).normalize()); tourner(b, Q); c.getWorldQuaternion(P); Q.copy(F[i][1]).multiply(P.invert()); tourner(c, Q);
  });
}
// le dos se penche juste ce qu'il faut pour que l'épaule soit à portée
export function pencher(m, cote, but, poids, rot = null, large = 0.75) {
  const [a, , c, p] = m[cote]; for (let i = 0; i < 3; i++) { a.getWorldPosition(S); c.getWorldPosition(W); p.getWorldPosition(H); if (rot) H.sub(W).applyQuaternion(UN.identity().slerp(rot, poids)).add(W); B.copy(but).sub(H).add(W); D.copy(B).sub(S); const trop = D.length() - m.long[cote] * 0.965; if (trop < 0.003) return; m.dos.getWorldPosition(E); A.copy(S).sub(E); K.crossVectors(A, D); const l = K.length(); if (l < 1e-5) return; const an = Math.min(large, (trop * 1.15 * D.length() * A.length()) / l / A.length()); m.penche = (m.penche || 0) + an * poids; if (m.penche > 1.0) return; Q.setFromAxisAngle(K.divideScalar(l), an * poids); tourner(m.dos, Q); }
}
// la main « cote » amène sa paume sur « but » ; le coude reste du côté où l'animation l'avait mis. rot : de combien la main tourne avec l'outil. Rend ce qui manque, en mètres, si le bras est trop court.
export function tendre(m, cote, but, poids = 1, rot = null) {
  const [a, b, c, p] = m[cote]; a.getWorldPosition(S); b.getWorldPosition(E); c.getWorldPosition(W); p.getWorldPosition(H); c.getWorldQuaternion(MAIN); if (rot) { UN.identity().slerp(rot, poids); B.copy(H).sub(W).applyQuaternion(UN).add(W); H.copy(B); MAIN.premultiply(UN); }
  K.copy(H).lerp(but, poids); if (rot) p.getWorldPosition(D); B.copy(K).sub(H).add(W); const la = E.distanceTo(S), lb = W.distanceTo(E); D.copy(B).sub(S); const l = D.length(), d = Math.min(l, (la + lb) * 0.995), manque = l - d; D.divideScalar(l || 1); B.copy(S).addScaledVector(D, d);
  const x = (la * la - lb * lb + d * d) / (2 * d), y = Math.sqrt(Math.max(0, la * la - x * x)); K.copy(E).sub(S); K.addScaledVector(D, -K.dot(D)); if (K.lengthSq() < 1e-8) K.set(0, -1, 0).addScaledVector(D, D.y); K.normalize(); A.copy(S).addScaledVector(D, x).addScaledVector(K, y);
  Q.setFromUnitVectors(E.sub(S).normalize(), H.copy(A).sub(S).normalize()); tourner(a, Q); b.getWorldPosition(E); c.getWorldPosition(W); Q.setFromUnitVectors(W.sub(E).normalize(), H.copy(B).sub(E).normalize()); tourner(b, Q);
  c.getWorldQuaternion(P); Q.copy(MAIN).multiply(P.invert()); tourner(c, Q); return manque;                                                                    // la main garde l'orientation du geste
}
// le buste se tourne un peu, les pieds restent où ils sont
export function tordre(m, a) { Q.setFromAxisAngle(K.set(0, 1, 0), a); tourner(m.dos, Q); }
// la tête se tourne vers un point, sans jamais dépasser ce qu'un cou permet
export function regarder(m, but, poids, cap, large = 1.0) {
  const t = m.tete; t.getWorldPosition(S); D.copy(but).sub(S).normalize(); const f = A.set(Math.sin(cap), 0, Math.cos(cap)), an = Math.acos(Math.min(1, Math.max(-1, D.dot(f)))); if (an > large) { K.copy(D).addScaledVector(f, -D.dot(f)).normalize(); D.copy(f).multiplyScalar(Math.cos(large)).addScaledVector(K, Math.sin(large)); }
  for (const [o, k] of [[m.cou, 0.45], [t, 1]]) { t.getWorldQuaternion(Q); H.copy(m.devant).applyQuaternion(Q); Q.setFromUnitVectors(H, D); MAIN.identity().slerp(Q, poids * k); tourner(o, MAIN); }
}
