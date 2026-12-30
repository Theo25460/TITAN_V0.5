// Ce qui fait qu'une personne immobile est vivante : elle respire, passe son poids d'une jambe à l'autre, regarde quelque chose puis autre chose, cligne des yeux.
// Posé par-dessus l'animation, juste avant que les mains aillent à leur place : ce qui est tenu reste tenu. Rien n'est une boucle : les rythmes ne tombent jamais ensemble et chaque regard a sa durée.
import { Vector3, Quaternion } from "../../chapitre-1/lib/three.mjs"; import { tourner } from "./bras.mjs";
const S = new Vector3(), E = new Vector3(), W = new Vector3(), A = new Vector3(), B = new Vector3(), D = new Vector3(), K = new Vector3(), H = new Vector3(), Q = new Quaternion(), P = new Quaternion(), HAUT = new Vector3(0, 1, 0);
const borne = (a) => Math.atan2(Math.sin(a), Math.cos(a)), doux = (q) => q * q * (3 - 2 * q), CALME = new Set(["debout", "parler", "outil", "guette", "ouvrage"]), LIBRE = new Set([...CALME, "assis", "marche", "outil_marche", "raconte"]);
// un hasard qui reste le même d'une partie à l'autre : les essais peuvent rejouer la scène
const hasard = (n) => { let a = n * 7919 + 13; return () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646; };
export function naitre(h, i) { const g = hasard(i + 1); h.vif = { g, t: g() * 40, phi: [g() * 6.3, g() * 6.3, g() * 6.3], souffle: 3.6 + g() * 0.9, lacet: 0, site: 0, vl: 0, vs: 0, bl: 0, bs: 0, fin: g() * 2, oeil: 1 + g() * 3, k: 0, m: 0, cligne: 0, voir: null }; return h.vif; }
// bassin déplacé, pieds où ils sont : les deux jambes se plient juste ce qu'il faut
export function appuyer(m, dx, dy, dz, cap) {
  const F = (m.appuis ||= m.jambes.map(() => [new Vector3(), new Quaternion()])); m.jambes.forEach(([, , f], i) => { f.getWorldPosition(F[i][0]); f.getWorldQuaternion(F[i][1]); }); m.bassin.getWorldPosition(A); A.x += dx; A.y += dy; A.z += dz; m.bassin.position.copy(m.bassin.parent.worldToLocal(A)); m.bassin.updateWorldMatrix(false, true);
  replanter(m, cap);
}
// où regarder maintenant : quelqu'un qui passe, ce qui arrive, sinon un coin du village
function choisir(h, v, tous, evenement) {
  const g = v.g; v.voir = null; v.fin = 1.4 + g() * g() * 5.5;
  if (evenement && Math.hypot(evenement.x - h.x, evenement.z - h.z) < evenement.portee && g() < 0.8) { v.voir = evenement; v.fin = 2 + g() * 3; return; }
  let q = null, m = 6.5; for (const o of tous) { if (o === h || o.absent) continue; const d = Math.hypot(o.x - h.x, o.z - h.z), a = Math.abs(borne(Math.atan2(o.x - h.x, o.z - h.z) - h.cap)); if (a < 1.35 && d + (o.e?.aller ? 0 : 2) + g() * 2.5 < m) { m = d; q = o; } } if (q && g() < 0.62) { v.voir = q; v.fin = 1.1 + g() * 2.4; return; }
  const r = g(); v.bl = r < 0.34 ? 0 : (g() - 0.5) * 1.35; v.bs = r < 0.34 ? 0.04 : -0.10 + g() * 0.30;
}
// dt : le temps passé ; evenement : ce que tout le monde regarde en ce moment ({ x, y, z, portee })
export function animer(h, dt, tous, evenement) {
  const m = h.membres, v = h.vif; if (!m || !v) return; v.t += dt; const t = v.t, geste = h.geste, calme = CALME.has(geste) && !h.e?.aller, libre = LIBRE.has(geste); v.k += ((libre ? 1 : 0.0) - v.k) * Math.min(1, dt * 3.5); v.m += ((calme && !h.assis ? 1 : 0) - v.m) * Math.min(1, dt * 2.5); if (dt > 0.3) { v.k = libre ? 1 : 0; v.m = calme && !h.assis ? 1 : 0; }
  const r = Math.sin((t / v.souffle) * 6.283 + v.phi[0] + 0.5 * Math.sin(t * 0.31)), cap = h.cap, cx = Math.cos(cap), cz = -Math.sin(cap);
  if (v.m > 0.01) { let q = Math.sin(t * 0.37 + v.phi[1]) + 0.55 * Math.sin(t * 0.231 + v.phi[2]); q = Math.max(-1, Math.min(1, q * 1.5)); q = Math.sign(q) * doux(Math.abs(q)); const l = 0.024 * q * v.m; appuyer(m, cx * l, -0.007 * Math.abs(q) * v.m + 0.0016 * r * v.m, cz * l, cap); K.set(Math.sin(cap), 0, Math.cos(cap)); tourner(m.bassin, Q.setFromAxisAngle(K, -0.030 * q * v.m)); tourner(m.dos, Q.setFromAxisAngle(K, 0.042 * q * v.m)); replanter(m, cap); }
  K.set(cx, 0, cz); tourner(m.dos, Q.setFromAxisAngle(K, -0.011 * r * (0.5 + 0.5 * v.k))); const lv = 0.016 * r; for (const c of ["R", "L"]) { K.set(Math.sin(cap), 0, Math.cos(cap)); tourner(m[c][0], Q.setFromAxisAngle(K, (c === "R" ? -1 : 1) * lv * v.m)); }
  // le regard : la tête part vite, ralentit en arrivant, puis se tient
  if ((v.fin -= dt) <= 0) choisir(h, v, tous, evenement); let bl = v.bl, bs = v.bs; if (v.voir) { const o = v.voir; m.tete.getWorldPosition(S); const x = o.x - S.x, z = o.z - S.z, y = (o.y ?? 0) + (o.haut_ ?? (o.membres ? 1.5 : 0.6)) - S.y; bl = borne(Math.atan2(x, z) - cap); bs = -Math.atan2(y, Math.hypot(x, z)); if (Math.abs(bl) > 1.5) v.fin = 0; }
  bl = Math.max(-0.95, Math.min(0.95, bl)); bs = Math.max(-0.35, Math.min(0.45, bs)); const p = Math.min(dt, 0.05); v.vl += ((bl - v.lacet) * 46 - v.vl * 13.5) * p; v.vs += ((bs - v.site) * 46 - v.vs * 13.5) * p; v.lacet += v.vl * p; v.site += v.vs * p;
  const kt = v.k * (h.gel ? 1 - (h.gel.k || 0) : 1) * (geste === "guette" || geste === "raconte" ? 0.25 : geste.includes("marche") ? 0.6 : 1); if (kt > 0.01) for (const [o, part] of [[m.dos, 0.12], [m.cou, 0.36], [m.tete, 0.52]]) { tourner(o, Q.setFromAxisAngle(HAUT, (v.lacet + 0.02 * Math.sin(t * 0.9 + v.phi[2])) * part * kt)); K.set(Math.cos(cap + v.lacet * kt), 0, -Math.sin(cap + v.lacet * kt)); if (o !== m.dos) tourner(o, Q.setFromAxisAngle(K, v.site * part * kt)); }
  // les doigts d'une main vide : jamais deux fois la même courbe, jamais les deux mains ensemble. Une main qui tient ou qui touche garde la pose du geste
  if (m.doigts && v.k > 0.02) m.doigts.forEach(([a, b, o], i) => { const c = i ? "_L" : "_R"; if (h.tenus?.length || h.touches?.length || (h.ports || []).some((q) => q.noeud?.endsWith(c))) return; const p = t * 0.43 + i * 2.3 + v.phi[i], q = v.k * (0.42 + 0.34 * Math.sin(p) + 0.16 * Math.sin(p * 2.7 + 1)); plier(a, PLI[i], 0.34 * q); plier(b, PLI[i], 0.46 * q); plier(o, POUCE[i], 0.30 * v.k * (0.6 + 0.4 * Math.sin(p * 0.8 + 2))); });
  // les paupières
  if ((v.oeil -= dt) <= 0) { v.oeil = v.g() < 0.16 ? 0.28 : 1.6 + v.g() * 4.2; v.bat = 0.17; } v.bat = Math.max(0, (v.bat || 0) - dt); v.cligne = v.bat > 0 ? Math.sin((v.bat / 0.17) * Math.PI) : 0; if (h.uCligne) h.uCligne.value = v.cligne > 0.35 ? 1 : 0;
  // l'air doux au repos ; il sourit quand on le touche, et quand il nous salue
  if (h.uMine) h.uMine.value += ((h.gel && h.gel.s !== "retour" || h.leve !== undefined ? 1 : 0.5) - h.uMine.value) * Math.min(1, dt * 5);
}
// l'axe sur lequel les doigts se ferment, dans l'os (le même que dans les gestes : gens.js)
const axe = (x, y, z) => new Vector3(x, y, z).normalize(), PLI = [axe(0.11, 0.12, 0.19), axe(0.11, -0.12, -0.19)], POUCE = [axe(0.17, 0.38, -0.37), axe(0.17, -0.38, 0.37)];
function plier(o, axe, an) { o.quaternion.multiply(Q.setFromAxisAngle(axe, an)); o.updateMatrix(); }
// les pieds reviennent exactement où ils étaient
function replanter(m, cap) { const F = m.appuis; m.jambes.forEach(([a, b, c], i) => { a.getWorldPosition(S); b.getWorldPosition(E); c.getWorldPosition(W); const la = E.distanceTo(S), lb = W.distanceTo(E); D.copy(F[i][0]).sub(S); const l = D.length(), d = Math.min(l, (la + lb) * 0.9995); D.divideScalar(l); B.copy(S).addScaledVector(D, d); const x = (la * la - lb * lb + d * d) / (2 * d), y = Math.sqrt(Math.max(0, la * la - x * x)); K.copy(E).sub(S); K.x += Math.sin(cap) * 0.02; K.z += Math.cos(cap) * 0.02; K.addScaledVector(D, -K.dot(D)).normalize(); A.copy(S).addScaledVector(D, x).addScaledVector(K, y); Q.setFromUnitVectors(E.sub(S).normalize(), H.copy(A).sub(S).normalize()); tourner(a, Q); b.getWorldPosition(E); c.getWorldPosition(W); Q.setFromUnitVectors(W.sub(E).normalize(), H.copy(B).sub(E).normalize()); tourner(b, Q); c.getWorldQuaternion(P); Q.copy(F[i][1]).multiply(P.invert()); tourner(c, Q); }); }
