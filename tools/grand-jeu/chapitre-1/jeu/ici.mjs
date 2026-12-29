// Quelle lumière tombe ici ? Lu dans la petite carte du sol, pour tout ce qui bouge.
export function lireIci(d) {
  const g = Uint8Array.from(atob(d.ici), (c) => c.charCodeAt(0)), n = d.ici_n, m = [1.2, 1.2, 9, 1.2];
  return (x, z, v, k = 1) => { const u = Math.max(0, Math.min(n - 1.001, ((x + 32) / 64) * n - 0.5)), w = Math.max(0, Math.min(n - 1.001, ((z + 26) / 64) * n - 0.5)), i = u | 0, j = w | 0, a = u - i, b = w - j; const q = (c) => { const p = (y, x) => (g[(Math.min(n - 1, y) * n + Math.min(n - 1, x)) * 4 + c] / 255) ** 2; return ((p(j, i) * (1 - a) + p(j, i + 1) * a) * (1 - b) + (p(j + 1, i) * (1 - a) + p(j + 1, i + 1) * a) * b) * m[c]; }; const cible = [q(0) * 1.5, q(1), 1, q(3) * 1.8]; v.x += (cible[0] - v.x) * k; v.y += (cible[1] - v.y) * k; v.z = 1; v.w += (cible[3] - v.w) * k; return v; };
}
