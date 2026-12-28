/* Une scène : ses couches, son relief, les endroits où l'on peut marcher. */
'use strict';
const PAS = .25;                                              // maille des chemins, en mètres

class Scene {
  constructor(nom, options) {
    this.nom = nom; Object.assign(this, options);
    this.couches = {}; this.fonds = {}; this.lat = [-4, 40]; this.lac = undefined; this.montre = {}; this.alpha = {}; this.bati = {}; this.songe = {}; this.clair = {};
  }
  async preparer() {
    const j = await Rendu.lire(`images/${this.nom}.json`, 'json'), t = atob(j.relief), o8 = new Uint8Array(t.length);
    for (let i = 0; i < t.length; i++) o8[i] = t.charCodeAt(i);
    const D = new Uint16Array(o8.buffer); delete j.relief;
    this.base = j.base; this.lumieres = j.lumieres; this.infos = j;
    if (j.lac !== undefined) this.lac = j.lac;
    for (const [n, c] of Object.entries(j.couches)) {
      const [nx, ny] = c.grille, d = new Float32Array(nx * ny);
      let p = 1e9, l = 0;
      for (let i = 0; i < d.length; i++) { d[i] = D[c.ou + i] / 100; p = Math.min(p, d[i]); l = Math.max(l, d[i]); }
      const o = (this.objets && this.objets[n]) || {};
      this.couches[n] = { nom: n, cadre: c.cadre, zone: c.lueur || c.cadre, aFeu: c.feu, etats: c.etats, maille: Rendu.maille(nx, ny, d), tex: {}, lueur: null, proche: p, loin: l, y: o.y ?? 0, vent: o.vent || 0, z0: o.z0 ?? 0, z1: o.z1 ?? 6 };
    }
    if (j.sol) { const s = j.sol; this.H = { ...s, d: Float32Array.from(D.subarray(s.ou, s.ou + s.nx * s.ny), (v) => v / 1000 - 10) }; }
    this.grille();
    return this;
  }
  hauteur(x, y) {
    const s = this.H; if (!s) return 0;
    const u = Math.max(0, Math.min(s.nx - 1.001, (x - s.x0) / s.pas)), v = Math.max(0, Math.min(s.ny - 1.001, (y - s.y0) / s.pas)), i = u | 0, j = v | 0, a = u - i, b = v - j, d = s.d, n = s.nx;
    return (d[j * n + i] * (1 - a) + d[j * n + i + 1] * a) * (1 - b) + (d[(j + 1) * n + i] * (1 - a) + d[(j + 1) * n + i + 1] * a) * b;
  }
  /* ----- images : on ne garde en mémoire que les moments utiles ----- */
  async charger(moment, noms) {
    const T = [];
    if (!this.fonds[moment]) T.push(Rendu.image(`images/fonds/${this.fond ? this.fond(moment) : moment}.webp`).then((t) => { this.fonds[moment] = t; }));
    for (const n of noms || Object.keys(this.couches)) {
      const c = this.couches[n];
      if (!c) continue;
      if (c.etats.includes(moment) && !c.tex[moment]) { const k = `${n}-${moment}`; this.attente = this.attente || {}; if (!this.attente[k]) this.attente[k] = Rendu.image(`images/${this.nom}/${k}.webp`).then((t) => { c.tex[moment] = t; delete this.attente[k]; }); T.push(this.attente[k]); }
      if (c.aFeu && !c.lueur && !c.lit) { c.lit = Rendu.image(`images/${this.nom}/${n}-feu.webp`).then((t) => { c.lueur = t; }); }
      if (c.lit) T.push(c.lit);
    }
    await Promise.all(T);
  }
  oublier(moment) {
    for (const c of Object.values(this.couches)) if (c.tex[moment]) { Rendu.jeter(c.tex[moment]); delete c.tex[moment]; }
    if (this.fonds[moment]) { Rendu.jeter(this.fonds[moment]); delete this.fonds[moment]; }
  }
  /* ----- marcher ----- */
  grille() {
    const [x0, y0, x1, y1] = this.bornes;
    const nx = Math.round((x1 - x0) / PAS) + 1, ny = Math.round((y1 - y0) / PAS) + 1;
    this.G = { x0, y0, nx, ny, ok: new Uint8Array(nx * ny) };
    const R = this.obstacles();
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + i * PAS, y = y0 + j * PAS;
      let ok = this.H ? this.hauteur(x, y) > (this.basMin ?? -.62) : true;
      for (const r of R) {
        if (!ok) break;
        if (r.r) { if (Math.hypot(x - r.x, y - r.y) < r.r) ok = false; } else { const a = (r.a || 0) * Math.PI / 180, dx = x - r.x, dy = y - r.y, u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a); if (u > r.u0 && u < r.u1 && v > r.v0 && v < r.v1) ok = false; }
      }
      this.G.ok[j * nx + i] = ok ? 1 : 0;
    }
  }
  caseDe(x, y) { const g = this.G; return [Math.max(0, Math.min(g.nx - 1, Math.round((x - g.x0) / PAS))), Math.max(0, Math.min(g.ny - 1, Math.round((y - g.y0) / PAS)))]; }
  libre(x, y) { const [i, j] = this.caseDe(x, y); return !!this.G.ok[j * this.G.nx + i]; }
  proche(x, y) {                                              // la case libre la plus proche
    const g = this.G, [i, j] = this.caseDe(x, y);
    if (g.ok[j * g.nx + i]) return [i, j];
    for (let r = 1; r < 60; r++) { let m = null, md = 1e9; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= g.nx || v >= g.ny || !g.ok[v * g.nx + u]) continue; const d = a * a + b * b; if (d < md) { md = d; m = [u, v]; } } if (m) return m; }
    return [i, j];
  }
  droit(a, b) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (PAS * .5)); for (let i = 0; i <= n; i++) if (!this.libre(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false; return true; }
  chemin(x0, y0, x1, y1) {
    const g = this.G, S = this.proche(x0, y0), F = this.proche(x1, y1), n = g.nx, N = n * g.ny, but = F[1] * n + F[0], dep = S[1] * n + S[0];
    const fin = this.libre(x1, y1) ? [x1, y1] : [g.x0 + F[0] * PAS, g.y0 + F[1] * PAS];
    if (this.droit([x0, y0], fin)) return [fin];
    const cout = new Float32Array(N).fill(1e9), d_ou = new Int32Array(N).fill(-1), tas = [[0, dep]];
    cout[dep] = 0;
    const V = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];
    const pousser = (e) => { tas.push(e); let i = tas.length - 1; while (i) { const p = (i - 1) >> 1; if (tas[p][0] <= tas[i][0]) break; [tas[p], tas[i]] = [tas[i], tas[p]]; i = p; } };
    const tirer = () => { const r = tas[0], q = tas.pop(); if (tas.length) { tas[0] = q; let i = 0; for (;;) { let k = i; const a = 2 * i + 1, b = a + 1; if (a < tas.length && tas[a][0] < tas[k][0]) k = a; if (b < tas.length && tas[b][0] < tas[k][0]) k = b; if (k === i) break; [tas[k], tas[i]] = [tas[i], tas[k]]; i = k; } } return r; };
    let trouve = false;
    while (tas.length) {
      const [, c] = tirer();
      if (c === but) { trouve = true; break; }
      const i = c % n, j = (c / n) | 0;
      for (const [a, b, p] of V) {
        const u = i + a, v = j + b;
        if (u < 0 || v < 0 || u >= n || v >= g.ny) continue;
        const k = v * n + u;
        if (!g.ok[k] || (a && b && (!g.ok[j * n + u] || !g.ok[v * n + i]))) continue;
        const q = cout[c] + p;
        if (q < cout[k] - 1e-4) { cout[k] = q; d_ou[k] = c; pousser([q + Math.hypot(u - F[0], v - F[1]), k]); }
      }
    }
    if (!trouve) return [];
    const L = [fin];
    for (let c = d_ou[but]; c >= 0 && c !== dep; c = d_ou[c]) L.unshift([g.x0 + (c % n) * PAS, g.y0 + ((c / n) | 0) * PAS]);
    L.unshift([x0, y0]);
    const R = [];
    for (let i = 0; i < L.length - 1;) { let k = L.length - 1; while (k > i + 1 && !this.droit(L[i], L[k])) k--; R.push(L[k]); i = k; }
    return R;
  }
}
