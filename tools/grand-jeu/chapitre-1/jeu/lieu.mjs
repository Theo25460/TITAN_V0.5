// Le lieu : on charge le décor cuit, on plante l'herbe, on pose l'eau, le ciel et les montagnes. Et on répond à deux questions : où est le sol, où ne peut-on pas passer.
import * as T from "../lib/three.mjs";
import * as L from "./lumiere.mjs";
import { NIVEAUX } from "./moteur.mjs";
import { image, modele, texte } from "./charge.mjs";
import { Ouest, creux, loin, nuees } from "./pont.mjs";
import { creuserPuits } from "./puits.mjs";
import { planterRonces, milieu } from "./ronces.mjs";

const { U } = L;
const hasard = (s) => () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) | 0) >>> 0) / 4294967296;
const doux = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

const NOMS = ["mur", "boue", "herbe", "chemin", "bois", "roche", "ecorce"];

export class Lieu {
  async charger(moteur) {
    this.m = moteur; const s = moteur.scene;
    const noms = NOMS, t = {}, plat = new T.DataTexture(new Uint8Array([128, 128, 128, 128]), 1, 1); plat.needsUpdate = true;
    const [glb, d, plantes, cases, m1, m2, feu, cime, ...im] = await Promise.all([
      modele("donnees/lieu.glb"), texte("donnees/lieu.json"), image("plantes-c", { net: 2 }), texte("donnees/plantes.json"), image("montagnes-1"), new T.DataTexture(new Uint8Array([0, 0, 0, 128]), 1, 1), image("feu", { net: 1 }), texte("donnees/cime.json"),
      image("lum-sol-1", { net: 1 }), image("lum-sol-2", { net: 1 }), image("lum-decor-1", { net: 1 }), image("lum-decor-2", { net: 1 }), ...noms.map((n) => image(n + "-c", { boucle: true })),
    ]);
    const [s1, s2, d1, d2] = im.splice(0, 4); noms.forEach((n, i) => { t[n + "C"] = im[i]; t[n + "R"] = plat; });
    this.t = t; this.cime = cime; this.cases = cases; this.feuImage = feu; this.plantes = plantes; this.lireSol(d);
    U.uSol1.value = s1; U.uSol2.value = s2;
    // [tuiles par mètre, brillance]
    const P = { mur: [1 / 3, 0.16], bois: [1 / 1.6, 0.22], roche: [1 / 3, 0.5], ecorce: [1, 0.12] };
    const mats = { sol: L.sol(t), rameaux: L.feuilles(plantes) };
    for (const n in P) { mats["decor:" + n] = L.decor(t[n + "C"], t[n + "R"], ...P[n], d1, d2); mats["pierres:" + n] = L.parSommet(t[n + "C"], t[n + "R"], ...P[n]); }
    mats.solPuits = L.sol(t); mats.solPuits.defines.PUITS = 1; mats.solPuits.uniforms = mats.sol.uniforms; this.mats = mats; m2.needsUpdate = true;
    for (const o of [...glb.scene.children]) {
      const nom = o.name.match(/^(sol|decor|pierres|arbres|rameaux)/)?.[1] || o.name; s.add(o);   // le lieu est coupé en morceaux : on ne dessine que ceux que l'on voit
      o.traverse((q) => {
        if (!q.isMesh) return; const mt = q.material.name;
        q.material = nom === "sol" ? mats.sol : nom === "rameaux" ? mats.rameaux : nom === "arbres" ? mats["pierres:ecorce"] : mats[`${nom}:${mt}`] || mats["pierres:" + mt];
        q.matrixAutoUpdate = false; q.updateMatrix(); if (nom === "sol") this.creuser(o, q); if (nom === "arbres" || nom === "rameaux") this.elaguer(o, q);
      });
      o.matrixAutoUpdate = false; o.updateMatrix();
    }
    this.nuees = nuees(); this.planterHerbe(); this.poserEau(m1, m2); this.poserCiel(m1, m2); this.ouest = new Ouest(moteur, this);
    moteur.surNiveau.push((q) => this.touffes?.forEach((h) => (h.geometry.instanceCount = Math.round(h.userData.n * q.herbe)))); moteur.appliquer();
    return this;
  }

  // l'aube sur les montagnes : rien ne presse, il fait nuit
  async suite() { this.uCiel.uM2.value = await image("montagnes-2"); }

  // le relief des matières arrive après la première image, et seulement si la qualité monte
  async relief(m) {
    if (this.reliefPret) return; if (!NIVEAUX[m.niveau].relief && !this.attendu) { this.attendu = true; m.surNiveau.push((q) => { if (q.relief) this.relief(m); }); return; } this.reliefPret = true;
    const r = await Promise.all(NOMS.map((n) => image(n + "-r", { boucle: true, net: 2 }))); NOMS.forEach((n, i) => (this.t[n + "R"] = r[i])); for (const n of ["mur", "bois", "roche", "ecorce"]) for (const g of ["decor:", "pierres:"]) if (this.mats[g + n]) this.mats[g + n].uniforms.uR.value = this.t[n + "R"]; const s = this.mats.sol.uniforms; s.uHr.value = this.t.herbeR; s.uBr.value = this.t.boueR; s.uGr.value = this.t.cheminR;
  }

  // ---------------------------------------------------------------- sol
  lireSol(d) {
    this.d = d; const b = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
    this.h16 = new Uint16Array(b(d.sol).buffer); this.couches = b(d.couches); this.eau = d.eau; [2.7, 2.4, 1.25, 1.5, 0.9, 0.45, 0.5, 0.7, 1.5, 1.7, 0.8, 0.55, 0.9, 0.9, 0.9].forEach((h, i) => { if (d.segments[i]) d.segments[i][5] = h; });
  }
  sol(x, z) { if (x < -32) return loin(x, z, this.solCuit(-32, z) - creux(-32, z)); return this.solCuit(x, z) - creux(x, z); }
  // une branche basse barrait le chemin du pont, et la vue
  elaguer(o, q) {
    o.updateMatrixWorld(true); const g = q.geometry, p = g.attributes.position, I = g.index, v = new T.Vector3(), non = new Uint8Array(p.count); let n = 0;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(q.matrixWorld); if (v.x > -23 && v.x < -13.2 && v.z > 2 && v.z < 10.15 && v.y < 5.4) { non[i] = 1; n++; } }
    if (!n) return; const J = []; for (let i = 0; i < I.count; i += 3) if (!non[I.getX(i)] && !non[I.getX(i + 1)] && !non[I.getX(i + 2)]) J.push(I.getX(i), I.getX(i + 1), I.getX(i + 2)); g.setIndex(J);
  }
  // le terrain est cuit d'un bloc : on ouvre le col de l'ouest en déplaçant ses points
  creuser(o, q) {
    o.updateMatrixWorld(true); const g = q.geometry, p = g.attributes.position, n = g.attributes.normal, P = new Float32Array(p.count * 3), N = new Float32Array(p.count * 3), v = new T.Vector3(), w = new T.Vector3(), M = new T.Matrix3().getNormalMatrix(q.matrixWorld);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(q.matrixWorld); w.fromBufferAttribute(n, i).applyMatrix3(M).normalize(); if (v.x < -19.5) { w.x += creux(v.x + 0.3, v.z) / 0.6 - creux(v.x - 0.3, v.z) / 0.6; w.z += (creux(v.x, v.z + 0.3) - creux(v.x, v.z - 0.3)) / 0.6; w.normalize(); v.y -= creux(v.x, v.z); } v.toArray(P, i * 3); w.toArray(N, i * 3); }
    g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); for (const m of [q, o]) { m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1); m.updateMatrix(); }
    // huit carrés : on ne dessine que ceux que l'on regarde
    const I = g.index, C = {}; for (let i = 0; i < I.count; i += 3) { const a = I.getX(i), k = Math.max(0, Math.min(3, Math.floor((P[a * 3] + 32) / 16))) + (P[a * 3 + 2] > 5 ? 4 : 0); (C[k] ||= []).push(a, I.getX(i + 1), I.getX(i + 2)); }
    Object.entries(C).forEach(([nk, J], n) => { const h = new T.BufferGeometry(); for (const a in g.attributes) h.setAttribute(a, g.attributes[a]); h.setIndex(J); const b = new T.Box3(); for (const k of J) b.expandByPoint(v.fromArray(P, k * 3)); h.boundingBox = b; h.boundingSphere = b.getBoundingSphere(new T.Sphere()); if (!n) q.geometry = h; else { const m = new T.Mesh(h, nk === "2" ? this.mats.solPuits : q.material); m.matrixAutoUpdate = false; this.m.scene.add(m); } });
  }
  solCuit(x, z) {
    const d = this.d, n = d.n, u = Math.max(0, Math.min(n - 1.001, ((x - d.x0) / (d.x1 - d.x0)) * (n - 1))), v = Math.max(0, Math.min(n - 1.001, ((z - d.z0) / (d.z1 - d.z0)) * (n - 1)));
    const i = u | 0, j = v | 0, a = u - i, e = v - j, q = (k) => d.bas + (this.h16[k] / 65535) * (d.haut - d.bas), k = j * n + i;
    return (q(k) * (1 - a) + q(k + 1) * a) * (1 - e) + (q(k + n) * (1 - a) + q(k + n + 1) * a) * e;
  }
  couche(x, z, c) { const d = this.d, n = d.n, i = Math.round(((x - d.x0) / (d.x1 - d.x0)) * (n - 1)), j = Math.round(((z - d.z0) / (d.z1 - d.z0)) * (n - 1)); return i < 0 || j < 0 || i >= n || j >= n ? 1 : this.couches[(j * n + i) * 3 + c] / 255; }
  surPonton(x, z) { const p = this.d.ponton; return Math.abs(x - p.x) < 0.86 && z > p.z0 - 0.2 && z < p.z1 + 0.1; }
  // la hauteur où l'on pose le pied, ponton compris
  pied(x, z) { const y = this.sol(x, z); return this.surPonton(x, z) ? Math.max(y, this.d.ponton.y) : y; }
  // on glisse le long des murs au lieu de s'y coller
  marcher(p, dx, dz, r = 0.26) {
    const d = this.d, q = this.passe; let x = p.x + dx, z = p.z + dz;
    for (let tour = 0; tour < 3; tour++) {
      for (const [a, b, c, e, w] of d.segments) { const vx = c - a, vz = e - b, t = Math.max(0, Math.min(1, ((x - a) * vx + (z - b) * vz) / (vx * vx + vz * vz))), px = x - a - t * vx, pz = z - b - t * vz, l = Math.hypot(px, pz), m = w + r; if (l < m && l > 1e-5) { x += (px / l) * (m - l); z += (pz / l) * (m - l); } }
      for (const [a, b, w] of d.ronds) { const px = x - a, pz = z - b, l = Math.hypot(px, pz), m = w + r; if (l < m && l > 1e-5) { x += (px / l) * (m - l); z += (pz / l) * (m - l); } }
    }
    const P = d.ponton, sur = this.surPonton(p.x, p.z) && p.z > P.z0 + 1.2, eau = this.sol(x, z) < this.eau - 0.12;
    if (sur || (eau && Math.abs(x - P.x) < 0.9 && z > P.z0)) {                      // sur le ponton : on ne tombe pas, et le trou arrête
      x = Math.max(P.x - 0.62, Math.min(P.x + 0.62, x)); z = Math.min(z, P.z1 - 0.35);
      if (!this.troubouche && p.z < P.trou[0] + 0.3 && z > P.trou[0] - 0.25) z = P.trou[0] - 0.25;
    } else if (eau && this.sol(p.x, p.z) < this.eau - 0.12 && this.sol(x, z) > this.sol(p.x, p.z)) { /* déjà trop loin dans l'eau : on peut toujours remonter */ }
    else if (eau) { if (this.sol(x, p.z) >= this.eau - 0.12) z = p.z; else if (this.sol(p.x, z) >= this.eau - 0.12) x = p.x; else { x = p.x; z = p.z; for (const a of [0.8, -0.8, 1.5, -1.5, 2.2, -2.2]) { const c = Math.cos(a), s = Math.sin(a), X = p.x + dx * c + dz * s, Z = p.z - dx * s + dz * c; if (this.sol(X, Z) >= this.eau - 0.12 || this.sol(X, Z) > this.sol(p.x, p.z)) { x = X; z = Z; break; } } } }   // au bord de l'eau, on longe la rive au lieu de s'arrêter
    { const X = this.devant ?? -10.2; if (!this.cheminOuvert && x < X && z < 11.2 && z > 1.5) x = Math.max(x, Math.min(X, p.x)); }                    // les ronces
    if (x < -23 || x > 19 || z < -9.5) { x = Math.max(-23, Math.min(19, x)); z = Math.max(-9.5, z); }
    p.x = x; p.z = z; return p;
  }
  // la lumière cuite sous un objet mobile : lue une fois dans le sol réduit
  // ---------------------------------------------------------------- herbe
  planterHerbe() {
    const g = hasard(11), C = this.cases, noms = Object.keys(C), prend = (k) => noms.filter((n) => n.startsWith(k)).map((n) => C[n]);
    const haute = prend("herbe-").filter((c) => c !== C["herbe-seche"]), seche = prend("herbe-seche"), jonc = prend("jonc"), foug = prend("fougere"), fleur = prend("fleur"), ronce = prend("ronce");
    // une touffe : trois plans croisés, le pied au sol
    const pos = [], uv = [], ix = [];
    for (let k = 0; k < 2; k++) { const a = (k * Math.PI) / 2 + 0.3, c = Math.cos(a) / 2, s = Math.sin(a) / 2, b = pos.length / 3; pos.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); uv.push(0, 0, 1, 0, 1, 1, 0, 1); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const LOTS = []; const lot = (x, z) => { const i = Math.floor((x + 32) / 16), j = Math.floor((z + 26) / 11); return (LOTS[j * 4 + i] ||= []); };
    const pose = (x, z, l, h, c, ton, ro = 0) => lot(x, z).push([x, this.sol(x, z) - 0.04, z, g() * 6.283, l, h, ton, ro, c.x, c.y, c.w, c.h]);
    const pris = (x, z) => this.d.ronds.some(([a, b, r]) => Math.hypot(x - a, z - b) < r * 0.8) || this.d.segments.some(([a, b, c, e, w]) => { const vx = c - a, vz = e - b, t = Math.max(0, Math.min(1, ((x - a) * vx + (z - b) * vz) / (vx * vx + vz * vz))); return Math.hypot(x - a - t * vx, z - b - t * vz) < w * 0.7; });
    let essais = 0, n = 0;
    while (n < 2000 && essais++ < 30000) {
      const r = Math.sqrt(g()) * 24, a = g() * 6.283, x = -1 + Math.cos(a) * r * 1.05, z = 5 + Math.sin(a) * r * 0.82; if (x < -31 || x > 31 || z < -25 || z > 24) continue;
      const y = this.sol(x, z), use = this.couche(x, z, 2); if (y < this.eau + 0.12 || g() < use * 1.25 || pris(x, z) || (x < -19.6 && x > -23.4 && z < 5.4 && z > -2.2 && Math.abs(x + 20.72 + 0.022 * (5 - z) * (5 - z) + 0.07 * (5 - z)) < 0.80) || Math.hypot(x + 20.1, z - 5.85) < 1.45 || Math.hypot(x + 18.9, z - 7.1) < 1.0) continue;
      const paquet = Math.sin(x * 0.7 + 1.3) * Math.sin(z * 0.6) + Math.sin(x * 0.23 - z * 0.31); if (g() > 0.45 + paquet * 0.4) continue;
      const dedans = Math.abs(x) < 3.2 && Math.abs(z) < 2.8; if (dedans && g() < 0.7) continue;
      const q = g(), h = (0.26 + g() * 0.34) * (1 - use * 0.4) * (dedans ? 0.6 : 1);
      if (q < 0.05 && foug.length) pose(x, z, 0.8 + g() * 0.4, 0.5 + g() * 0.3, foug[(g() * foug.length) | 0], 0.9);
      else if (q < 0.075 && fleur.length) pose(x, z, 0.3, 0.32, fleur[(g() * fleur.length) | 0], 1.1);
      else if (q < 0.2 && seche.length) pose(x, z, h * 1.5, h * 1.25, seche[0], 0.9);
      else pose(x, z, h * 1.7, h, haute[(g() * haute.length) | 0], 0.8 + g() * 0.45);
      n++;
    }
    // autour du puits : de hautes herbes sèches que le vent couche, et la crête derrière n'est plus nue
    for (let i = 0; i < 430; i++) { const fond = i < 260, a = g() * 6.283, r = 1.9 + Math.pow(g(), 0.75) * 7.0, x = fond ? 11.2 + g() * 16 : 9.6 + Math.cos(a) * r, z = fond ? -7 + g() * 15 : 3.6 + Math.sin(a) * r; if (z > 12 || this.sol(x, z) < this.eau + 0.15 || pris(x, z) || (!fond && g() < this.couche(x, z, 2)) || (x < 9 && z > 2.6 && z < 6.4)) continue; const k = g(); pose(x, z, 0.6 + g() * 0.6, 0.5 + g() * 0.6, k < 0.45 && seche.length ? seche[0] : haute[(g() * haute.length) | 0], 0.8 + g() * 0.4); }
    for (let i = 0; i < 260 && jonc.length; i++) { const x = -22 + g() * 40; const z0 = this.d.rive[Math.round(((x + 32) / 64) * 64)]; const z = z0 + (g() - 0.35) * 1.8; if (Math.abs(x + 3) < 1.7 || Math.sin(x * 0.55) + Math.sin(x * 0.21 + 2) < 0.1 || Math.hypot(x + 9, z - 13) < 2 || Math.abs(x + 9.8) < 1.7 || Math.hypot(x + 6.9, z - 15.2) < 1.7) continue; pose(x, z, 0.75 + g() * 0.4, 1.2 + g() * 0.7, jonc[(g() * jonc.length) | 0], 0.8 + g() * 0.3); }
    for (let i = 0; i < 210 && ronce.length; i++) { const x = -10.0 - Math.pow(g(), 1.25) * 14.0, q = Math.max(0, Math.min(1, (x + 17) / 11)), z = 5.2 + 3 * q * q * (3 - 2 * q) + (g() + g() - 1) * 2.6; if (x < -19.4 && z < 5.4) continue; const bord = Math.abs(z - milieu(x)), devant = x > -14.5; if (devant && bord < 1.15) continue; pose(x, z, (1.25 + g() * 0.7) * (devant ? 0.75 : 1), (0.85 + g() * 0.75) * (devant ? 0.62 : 0.85), ronce[0], 0.80 + g() * 0.35, 1); }
    this.ronces = planterRonces(this); this.puits = creuserPuits(this);
    this.touffes = [];
    for (const l of LOTS) {
      if (!l?.length) continue; l.sort(() => g() - 0.5);
      const geo = new T.InstancedBufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); geo.setIndex(ix);
      const f = (o, k) => new T.InstancedBufferAttribute(new Float32Array(l.flatMap((q) => q.slice(o, o + k))), k); geo.setAttribute("aLieu", f(0, 4)); geo.setAttribute("aForme", f(4, 4)); geo.setAttribute("aCase", f(8, 4));
      geo.instanceCount = l.length; const b = new T.Box3(); for (const q of l) b.expandByPoint(new T.Vector3(q[0], q[1], q[2])); b.expandByScalar(1.2); geo.boundingSphere = b.getBoundingSphere(new T.Sphere());
      const m = new T.Mesh(geo, (this.matHerbe ||= L.herbe(this.plantes))); m.userData.n = l.length;
      this.m.scene.add(m); this.touffes.push(m);
    }
    this.nHerbe = n;
  }

  // ---------------------------------------------------------------- eau
  poserEau(m1, m2) {
    // des vagues toutes faites, calculées une fois : le téléphone ne calcule aucun bruit
    const n = 128, a = new Uint8Array(n * n * 4), g = hasard(5), O = Array.from({ length: 26 }, () => { const k = 1 + Math.floor(g() * 9); const t = g() * 6.283; return [Math.round(Math.cos(t) * k), Math.round(Math.sin(t) * k), g() * 6.283, 1 / (1 + k * 0.55)]; });
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let x = 0, y = 0; for (const [u, v, p, k] of O) { const c = Math.cos(((u * i + v * j) / n) * 6.28318 + p) * k; x += c * u; y += c * v; } a.set([128 + x * 7, 128 + y * 7, 0, 255].map((q) => Math.max(0, Math.min(255, q))), (j * n + i) * 4); }
    const N = new T.DataTexture(a, n, n, T.RGBAFormat); N.wrapS = N.wrapT = T.RepeatWrapping; N.minFilter = T.LinearMipmapLinearFilter; N.magFilter = T.LinearFilter; N.generateMipmaps = true; N.needsUpdate = true;
    const X = [-420, -120, -50, ...Array.from({ length: 49 }, (_, i) => -32 + (i * 64) / 48), 50, 120, 420], Z = [-120, -44, 8, ...Array.from({ length: 37 }, (_, i) => 11 + i * 0.75), 44, 60, 120, 420], P = [], F = [], I = [];
    for (const z of Z) for (const x of X) { P.push(x, this.eau, z); F.push(z < 8 ? (x < -32 ? 6 : -1) : Math.abs(x) > 32 || z > 38 ? 6 : this.eau - this.sol(x, z)); }
    for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < X.length - 1; i++) { const k = j * X.length + i; if (Math.max(F[k], F[k + 1], F[k + X.length], F[k + X.length + 1]) < -0.02) continue; I.push(k, k + X.length, k + 1, k + 1, k + X.length, k + X.length + 1); }
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(P, 3)); geo.setAttribute("aFond", new T.Float32BufferAttribute(F, 1)); geo.setIndex(I);
    this.ronds = Array.from({ length: 5 }, () => new T.Vector4(0, 0, -100, 0));
    const { matiere, u } = L.morceaux;
    this.uCiel = { uM1: u(m1), uM2: u(m2), uNu: u(this.nuees), uZen: u(new T.Vector3()), uHor: u(new T.Vector3()), uLuneV: u(1) };
    const m = matiere(/* glsl */ `attribute float aFond; varying float vF; void main(){ vF = aFond; sortie(position); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, CIEL + /* glsl */ `
      uniform sampler2D uN; uniform vec4 uRonds[5]; varying float vF;
      void main(){
        if (vF < 0.) discard; vec2 p = vP.xz; vec3 V = cameraPosition - vP; float L = length(V); V /= L;
        vec2 n = texture2D(uN, p * .19 + uTemps * vec2(.013, .021)).xy + texture2D(uN, p.yx * .071 - uTemps * vec2(.011, .006)).xy + texture2D(uN, p * .021 + uTemps * .003).xy - 1.5;
        n *= .34 * smoothstep(-.05, .8, vF);
        for (int i = 0; i < 5; i++) { vec4 r = uRonds[i]; float age = uTemps - r.z; if (age > 9. || r.w <= 0.) continue; vec2 d = p - r.xy; float q = length(d); float f = q - age * 1.55;
          n += d / max(q, .1) * sin(f * 5.2) * exp(-f * f * .55) * r.w * exp(-age * .42) / (1. + q * .12); }
        vec3 N = normalize(vec3(n.x, 1.5, n.y)), R = reflect(-V, N); R.y = abs(R.y) + .004;
        float fr = .025 + .975 * pow(1. - max(dot(N, V), 0.), 5.);
        vec3 c = ciel(R, 1.) * fr;
        // le feu, la lanterne et la lune s'étirent dans l'eau
        vec3 f = uFeu + vec3(0., .5, 0.) - vP; float d2 = dot(f, f); c += uFeuC * pow(max(dot(R, f * inversesqrt(d2)), 0.), 90.) * .10 / (1. + d2 * .012) * fr * 6.;
        vec3 l = uLant - vP; d2 = dot(l, l); c += uLantC * pow(max(dot(R, l * inversesqrt(d2)), 0.), 60.) * .9 / (1. + d2 * .3);
        vec3 Nl = normalize(vec3(n.x * 2.6, 1., n.y * 2.6)); c += uLuneC * min(pow(max(dot(reflect(-V, Nl), uLuneD), 0.), 220.), .5) * 7. * min(1., vF * 3.) * smoothstep(1.5, 16., L) + uAubeC * (min(pow(max(dot(reflect(-V, Nl), uAubeD), 0.), 240.) * 2., .42) + .05 * pow(max(dot(R, uAubeD), 0.), 12.));
        c += vec3(.010, .017, .018) * (uCielC * 1.4 + uAubeC * .7 + uLuneC * .3);
        float g = uGris.w * (1. - smoothstep(uGris.z * .6, uGris.z, distance(p, uGris.xy))); c = mix(c, vec3(dot(c, GRIS)) * 1.25 + .004, g);
        float a = max(1. - exp(-max(vF, 0.) * 2.6), fr); gl_FragColor = vec4(finir(c), clamp(a, 0., 1.));
      }`, { uN: u(N), uRonds: u(this.ronds), ...this.uCiel }, {}, { transparent: true, depthWrite: false });
    const o = new T.Mesh(geo, m); o.renderOrder = 5; o.frustumCulled = false; this.eauM = o; this.m.scene.add(o);
  }
  rond(x, z, f = 1) { const r = this.ronds[(this.ir = ((this.ir || 0) + 1) % 5)]; r.set(x, z, U.uTemps.value, f); }

  // ---------------------------------------------------------------- ciel
  poserCiel() {
    const { matiere } = L.morceaux, geo = new T.SphereGeometry(600, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const m = matiere(/* glsl */ `varying vec3 vD; void main(){ vD = position; vP = position + cameraPosition; vVie = 1.; vBrume = vec4(0., 0., 0., 1.); vec4 q = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); gl_Position = q.xyww; }`,
      CIEL + /* glsl */ `varying vec3 vD; void main(){ vec3 d = normalize(vD); vec3 c = ciel(d, 0.); gl_FragColor = vec4(finir(c), 1.); }`, { ...this.uCiel }, {}, { side: T.BackSide, depthWrite: false });
    const o = new T.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = 1; this.cielM = o; this.m.scene.add(o);
    // les étoiles : de vrais points, qui tremblent un peu près de l'horizon
    const g = hasard(3), P = [], S = []; for (let i = 0; i < 900; i++) { const a = g() * 6.283, y = 0.08 + Math.pow(g(), 0.8) * 0.92, r = Math.sqrt(1 - y * y); P.push(Math.cos(a) * r * 590, y * 590, Math.sin(a) * r * 590); S.push(Math.pow(g(), 7) * 2.2 + 0.5, g() * 6.28); }
    const e = new T.BufferGeometry(); e.setAttribute("position", new T.Float32BufferAttribute(P, 3)); e.setAttribute("aE", new T.Float32BufferAttribute(S, 2));
    this.etoiles = new T.Points(e, new T.ShaderMaterial({ uniforms: { uTemps: U.uTemps, uF: { value: 1 }, uPx: { value: 1.5 }, uM1: this.uCiel.uM1 }, vertexShader: `attribute vec2 aE; varying float vA; uniform float uTemps, uPx; uniform sampler2D uM1; void main(){ vec4 q = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); gl_Position = q.xyww; float y = position.y / 590.; vA = min(aE.x, 1.6) * (.75 + .25 * sin(uTemps * (1.5 + aE.y) + aE.y * 9.)) * smoothstep(.04, .26, y); vec3 d = normalize(position); float s = (atan(d.z, d.x) - 1.41146) * .3183099; s -= 2. * floor(s * .5 + .5); vec2 u = vec2(.5 + 1.2 * s / (1. + 1.4 * abs(s)), 1. - (d.y + .02) / .54); if (u.y > 0.) vA *= 1. - smoothstep(.02, .14, textureLod(uM1, u, 1.).a); gl_PointSize = (1.2 + aE.x * .8) * uPx; }`,
      fragmentShader: `precision mediump float; varying float vA; uniform float uF; void main(){ vec2 p = gl_PointCoord - .5; gl_FragColor = vec4(vec3(.80, .90, 1.) * vA * 1.3 * uF * smoothstep(.5, .1, length(p)), 1.); }`, blending: T.AdditiveBlending, transparent: true, depthWrite: false }));
    this.etoiles.frustumCulled = false; this.etoiles.renderOrder = 2; this.m.scene.add(this.etoiles);
  }
}

// le ciel et les montagnes, les mêmes dans l'air et dans l'eau
const CIEL = /* glsl */ `
uniform sampler2D uM1, uM2, uNu; uniform vec3 uZen, uHor; uniform float uLuneV;
vec2 plan(vec3 d){ float s = (atan(d.z, d.x) - 1.41146) * .3183099; s -= 2. * floor(s * .5 + .5); return vec2(.5 + 1.2 * s / (1. + 1.4 * abs(s)), 1. - (d.y + .02) / .54); }
vec3 ciel(vec3 d, float flou){
  float y = max(d.y, 0.); vec3 c = mix(uHor, uZen, 1. - exp(-y * 4.2));
  float ml = max(dot(d, uLuneD), 0.); c += uLuneC * (pow(ml, 9.) * .020 + pow(ml, 90.) * .06 + pow(ml, 900.) * .22 + smoothstep(.99987, .99991, ml) * 5. * uLuneV);
  float ma = max(dot(d, uAubeD), 0.); c += uAubeC * (pow(ma, 3.) * .10 + pow(ma, 24.) * .35);
  // des nuages étirés par le vent, haut dans le ciel
  { vec2 e = mat2(.83, .56, -.56, .83) * d.xz / (y + .16); float n = textureLod(uNu, e * vec2(.055, .19) + uTemps * .0006, flou).r * .62 + textureLod(uNu, e * vec2(.17, .43) - uTemps * .0004, flou).r * .38; n = smoothstep(.44, .70, n) * smoothstep(.015, .20, y); c = mix(c, uHor * .80 + uAubeC * (.105 + .20 * pow(ma, 4.)) + uLuneC * (.012 + .07 * pow(ml, 8.)), n * .72); }
  // le tour des montagnes, serré vers la Cime (même formule que atelier/montagnes.py). uM1 : lune | présence et distance ; uM2 : aube | ciel
  vec2 q = plan(d);
  if (q.y > 0.) { float lod = max(0., log2(length(fwidth(d)) * 1100.)) + flou; vec4 a = textureLod(uM1, q, lod), b = textureLod(uM2, q, lod); float la = smoothstep(.02, .26, a.a), loin = clamp((1. - a.a) * 1.39, 0., 1.); a.rgb *= a.rgb; b *= b;
    vec3 m = a.r * uLuneC * 1.9 + b.a * uCielC * .8 + b.r * uAubeC * 2.6; m = mix(m, uAirC * 1.25 + uAubeC * .07 * (.4 + ma), clamp(loin * .80 + .42 * exp(-max(d.y, 0.) * 26.) + .80 * smoothstep(.24, .42, abs(q.x - .5)), 0., .97)); c = mix(c, m, la); }
  return c;
}
`;
export { doux, hasard, CIEL };
