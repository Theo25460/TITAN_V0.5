// La vigne et les fleurs des fenêtres. Dans les modèles, une feuille ou une corolle est un losange de deux triangles : de près, des bouts de carton. À la lecture, on dit à chaque coin où il est dans la feuille ; la matière (lumiere.mjs, 7 à 9) la découpe. Pas un triangle de plus.
const FEUILLE = 7, FLEUR = 8, TOUFFE = 9, TERRE = 10;
// La coupole du four : ses pierres plates sont posées un peu de travers, et chacune prenait le soleil à sa façon, comme des éclats. Elles gardent leur place mais suivent la rondeur du four ; la terre entre elles n'est plus de la toile
const GALBE = [[0, 0.97], [0.26, 0.975], [0.5, 0.9], [0.7, 0.74], [0.84, 0.52], [0.93, 0.27], [0.955, 0.01]], galbe = (h) => { for (let k = 1; k < 7; k++) if (h <= GALBE[k][0]) { const [a, b] = [GALBE[k - 1], GALBE[k]]; return a[1] + ((b[1] - a[1]) * (h - a[0])) / (b[0] - a[0]); } return 0; };
function coupole(a, I) {
  const P = (i) => [a.position.getX(i), a.position.getY(i), a.position.getZ(i)], T = []; for (let i = 0; i < a.position.count; i++) if (Math.round(a._m.getX(i) * 16) === 5) T.push(P(i)); if (T.length < 60) return 0;
  for (let i = 0; i < a.position.count; i++) if (Math.round(a._m.getX(i) * 16) === 5) a._m.setX(i, TERRE / 16);
  // le vrai milieu et la vraie largeur : le cercle qui passe au plus près du bas de la terre (la façade en cache un morceau)
  const y0 = Math.min(...T.map((q) => q[1])), X = T.map((q) => q[0]); let R = (Math.max(...X) - Math.min(...X)) / 2, x0 = (Math.max(...X) + Math.min(...X)) / 2, z0 = Math.max(...T.map((q) => q[2])) - R; const B = T.filter((q) => q[1] < y0 + R * 0.43); for (let n = 0; n < 150; n++) { let gx = 0, gz = 0, gr = 0; for (const q of B) { const dx = q[0] - x0, dz = q[2] - z0, d = Math.hypot(dx, dz) || 1, e = (d - R) / B.length; gx += (e * dx) / d; gz += (e * dz) / d; gr += e; } x0 += gx; z0 += gz; R += gr; }
  const u = R / 0.975, L = [], s = [0, 0, 0]; for (let i = 0; i < a.position.count; i++) {
    if (Math.round(a._m.getX(i) * 16) !== 2) continue; const p = P(i), x = (p[0] - x0) / u, y = (p[1] - y0) / u, z = (p[2] - z0) / u, r = Math.hypot(x, z), d = Math.hypot(r, y); if (y < -0.05 || d < 0.8 || d > 1.2 || (y < 0.1 && (z < -0.98 || r > 1.06))) continue;
    // une pierre ne dépasse plus que de cinq centimètres : on la ramène vers le milieu, jusqu'au galbe de la terre
    let k0 = 0.7, k1 = 1.1; for (let n = 0; n < 14; n++) { const k = (k0 + k1) / 2; k * r > galbe(Math.max(0, k * y) / 0.98) ? (k1 = k) : (k0 = k); } const k = k0 + Math.max(0.022, Math.min(0.05, (1 - k0) * d)) / d; if (k < 1) a.position.setXYZ(i, x0 + x * k * u, y0 + y * k * u, z0 + z * k * u);
    const v = [x, y + 0.12, z], l = Math.hypot(...v), q = [a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)].map((e, j) => e * 0.22 + (v[j] / l) * 0.78), m = Math.hypot(...q); a.normal.setXYZ(i, q[0] / m, q[1] / m, q[2] / m); L.push(i); [a._t.getX(i), a._t.getY(i), a._t.getZ(i)].forEach((e, j) => (s[j] += e)); }
  // les joues de la façade étaient à l'envers : éclairées par dedans, elles avaient l'air de deux plaques noires debout. Leur bord avant va jusqu'à l'arc : une épaule de pierre, et plus de vide derrière
  const J = I.array, vus = new Set(); for (let t = 0; t < J.length; t += 3) { const q = [J[t], J[t + 1], J[t + 2]], Z = q.map((i) => (a.position.getZ(i) - z0) / u), x = q.reduce((v, i) => v + a.position.getX(i) - x0, 0) / 3 / u; if (!q.every((i) => Math.round(a._m.getX(i) * 16) === 0) || Math.max(...Z) - Math.min(...Z) < 0.42 || Math.min(...Z) > -0.9 || a.normal.getX(q[0]) * x > -0.1 || Math.abs(x) > 0.75) continue; [J[t + 1], J[t + 2]] = [q[2], q[1]]; for (const i of q) if (!vus.has(i)) { vus.add(i); const p = P(i), c = Math.sign(p[0] - x0), h = (p[1] - y0) / u, n = [c * 0.62, 0.12 + 0.6 * Math.max(0, h - 0.1), -0.62], m = Math.hypot(...n); a.normal.setXYZ(i, n[0] / m, n[1] / m, n[2] / m); if ((p[2] - z0) / u < -0.8) a.position.setXYZ(i, x0 + c * u * (h > 0.45 ? 0.26 : h > 0.15 ? 0.40 : 0.42), y0 + u * (h > 0.45 ? 0.60 : h), z0 - 0.98 * u); } } if (vus.size) I.needsUpdate = true;
  for (const i of L) a._t.setXYZ(i, ...[a._t.getX(i), a._t.getY(i), a._t.getZ(i)].map((e, k) => e * 0.45 + (s[k] / L.length) * 0.55 * [1.06, 1, 0.90][k])); a.position.needsUpdate = a.normal.needsUpdate = a._m.needsUpdate = a._t.needsUpdate = true; return L.length;
}
// Un toit de chaume est posé par rangs. Chaque rang avait sa clarté et sa pente : on voyait des bandes au bord net, comme du papier plié. La clarté et la pente passent maintenant d'un rang à l'autre ; il reste le petit creux entre deux rangs
function peigner(a, ech) {
  const C = []; for (let i = 0; i < a.position.count; i++) if (Math.round(a._m.getX(i) * 16) === 4) C.push([i, a.position.getX(i) * ech, a.position.getY(i) * ech, a.position.getZ(i) * ech, a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i), a._t.getX(i), a._t.getY(i), a._t.getZ(i), a._t.getW(i)]);
  const N = C.map((p) => { const s = [0, 0, 0, 0, 0, 0, 0]; let w = 0; for (const q of C) { const d = (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2 + (p[3] - q[3]) ** 2; if (d > 4 || p[4] * q[4] + p[5] * q[5] + p[6] * q[6] < 0.75) continue; const k = (1 - d / 4) ** 2; w += k; for (let j = 0; j < 7; j++) s[j] += k * q[4 + j]; } return s.map((v) => v / w); });
  C.forEach((p, i) => { if (p[5] < 0.25) return; const v = N[i].map((m, j) => m * 0.85 + p[4 + j] * 0.15), l = Math.hypot(v[0], v[1], v[2]); a.normal.setXYZ(p[0], v[0] / l, v[1] / l, v[2] / l); a._t.setXYZW(p[0], v[3], v[4], v[5], v[6]); }); if (C.length) a.normal.needsUpdate = a._t.needsUpdate = true;
}
export function ciseler(g, nom = "") {
  const compte = [0, 0, 0]; g.scene.updateMatrixWorld?.(true);
  g.scene.traverse((o) => {
    const a = o.isMesh && o.geometry.index && o.geometry.attributes; if (!a || !a._m || !a._t || !a.uv) return;
    if (nom.startsWith("four")) coupole(a, o.geometry.index); else peigner(a, Math.hypot(...o.matrixWorld.elements.slice(0, 3)));
    const I = o.geometry.index.array, uni = (i) => Math.round(a._m.getX(i) * 16) === 6, pris = new Map(), P = (i) => [a.position.getX(i), a.position.getY(i), a.position.getZ(i)], clair = (i) => a._t.getX(i) + a._t.getY(i) + a._t.getZ(i), ech = Math.hypot(...o.matrixWorld.elements.slice(0, 3)), loin = (i, j) => { const p = P(i), q = P(j); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * ech; };
    for (let t = 0; t < I.length; t += 3) if (uni(I[t])) for (let k = 0; k < 3; k++) { const v = I[t + k]; pris.has(v) ? pris.get(v).push(t) : pris.set(v, [t]); }
    const vu = new Set(), marque = (L, m) => { for (const i of L) a._m.setX(i, m / 16); a._m.needsUpdate = true; };
    // agrandir autour du milieu, et écrire la place du coin dans la feuille (de -2 à 2, rangé de 0 à 4)
    const placer = (L, lieux, fois) => { const Q = L.map(P), c = [0, 1, 2].map((k) => (Q[0][k] + Q[1][k] + Q[2][k] + Q[3][k]) / 4), l = [0, 1].map((k) => lieux.reduce((s, q) => s + q[k], 0) / 4); L.forEach((i, j) => { a.position.setXYZ(i, ...Q[j].map((v, k) => Math.max(-1, Math.min(1, c[k] + (v - c[k]) * fois)))); a.uv.setXY(i, (2 + l[0] + (lieux[j][0] - l[0]) * fois) / 24, (2 + l[1] + (lieux[j][1] - l[1]) * fois) / 24); }); a.position.needsUpdate = a.uv.needsUpdate = true; };
    for (const [v0, T0] of pris) {
      if (vu.has(v0)) continue; const S = new Set([v0]), T = new Set(), file = [v0]; while (file.length && S.size < 7) for (const t of pris.get(file.pop())) if (!T.has(t)) { T.add(t); for (let k = 0; k < 3; k++) if (!S.has(I[t + k])) { S.add(I[t + k]); file.push(I[t + k]); } }
      for (const i of S) vu.add(i); const L = [...S];
      if (L.length === 4 && T.size === 2) {
        const [t1, t2] = [...T].map((t) => [I[t], I[t + 1], I[t + 2]]), pli = t1.filter((i) => t2.includes(i)), bouts = L.filter((i) => !pli.includes(i)); if (pli.length !== 2) continue;
        const [q, p] = clair(pli[0]) < clair(pli[1]) ? pli : [pli[1], pli[0]], m = clair(bouts[0]);
        if (clair(q) < m * 0.85 && clair(p) > m * 1.03 && Math.abs(clair(bouts[1]) - m) < 0.05) { placer([q, p, ...bouts], [[-0.75, 0], [1.2, 0], [0, 1], [0, -1]], 1.3); marque(L, FEUILLE); compte[0]++; }
        else if (loin(...pli) < 0.13 && loin(...bouts) < 0.13 && Math.abs(loin(...pli) - loin(...bouts)) < 0.03 && m > 0.6) { placer([...pli, ...bouts], [[-1, 0], [1, 0], [0, 1], [0, -1]], 1.55); marque(L, FLEUR); compte[1]++; }
      } else if (L.length === 5 && T.size === 4) { const v = L.map((i) => a._t.getY(i) - Math.max(a._t.getX(i), a._t.getZ(i))); if (Math.min(...v) > 0.02) { marque(L, TOUFFE); compte[2]++; } }
    }
  });
  g.cisele = compte; return g;
}
