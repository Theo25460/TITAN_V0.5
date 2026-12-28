/* TITAN · La chaîne (F20) : le dessin de la crête du plan, le même sur le site et dans l'application. Une montagne par semaine. Le fait est un
   vrai relief, éclairé de côté et ramené à cinq encres, comme js/core/cime.js ; le prévu est un trait, comme sur une table d'orientation.
   La hauteur est un nombre de séances (js/core/crete-plan.js). La neige dit une semaine complète, petite ou grande.
   Rien d'autre que ces nombres n'entre ici. Une semaine sans séance est un sol bas, sans signe ni couleur.
   Seulement + - * / et la racine carrée : tous les moteurs JavaScript donnent le même dessin, au point près. */
(function (root) {
  "use strict";
  /* De l'ombre à la lumière, puis la neige. */
  const ENCRES = ["#18212B", "#2A3744", "#445463", "#6C7D8A", "#A3B0B8", "#E9EDEB"];
  /* Le pas du relief, la hauteur d'une semaine pleine, la part d'une séance de rien, le sol d'une semaine vide. MINI : une préparation d'une
     séance par semaine ne monte pas aussi haut qu'une de cinq. */
  const PAS = 1.15, PIED = 0.19, SOL = 7, MINI = 3, GRAINE = 77, PLAFOND = 122, PLAFOND_LARGE = 156, CIEL = 28, PENTE = 0.47;
  /** @param {number} v @param {number} a @param {number} b */
  const borne = (v, a, b) => (v < a ? a : v > b ? b : v);
  /** @param {number} a @param {number} b @param {number} v */
  const doux = (a, b, v) => { const t = borne((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  /** @param {number} n */
  const r1 = (n) => Math.round(n * 10) / 10;

  /** Toujours la même suite de nombres, de 0 à 1. @param {number} g */
  const hasard = (g) => () => {
    g = (g + 0x6d2b79f5) | 0;
    let t = Math.imul(g ^ (g >>> 15), 1 | g);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const PX = [1, -1, 1, -1, 1.4, -1.4, 0, 0], PY = [1, 1, -1, -1, 0, 0, 1.4, -1.4];
  /** Un bruit de Perlin à deux dimensions, de -1 à 1. @param {() => number} h @returns {(x: number, y: number) => number} */
  function bruit(h) {
    const p = new Uint8Array(512);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = Math.floor(h() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; }
    for (let i = 0; i < 256; i++) p[256 + i] = p[i];
    return (x, y) => {
      const fx = Math.floor(x), fy = Math.floor(y), X = p[fx & 255] + (fy & 255), Y = p[(fx + 1) & 255] + (fy & 255);
      x -= fx; y -= fy;
      const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10);
      const a = p[X & 511] & 7, b = p[Y & 511] & 7, c = p[(X + 1) & 511] & 7, d = p[(Y + 1) & 511] & 7;
      const m = PX[a] * x + PY[a] * y, n = PX[b] * (x - 1) + PY[b] * y, o = PX[c] * x + PY[c] * (y - 1), q = PX[d] * (x - 1) + PY[d] * (y - 1);
      return m + u * (n - m) + v * (o - m + u * (m - n - o + q));
    };
  }
  let grain = /** @type {((x: number, y: number) => number) | null} */ (null);
  /** Le grain de la roche : un seul pour toute la chaîne, tiré une fois. */
  const roche = () => (grain ||= bruit(hasard(GRAINE)));

  /** La forme d'une montagne vue de dessus, sommet au centre : x et z vont de -1 à 1, la hauteur de 0 à 1. */
  function forme(p, x, z) {
    const n = roche(), X = x - p.penche * (1 - Math.abs(x)) * 0.35, r = Math.sqrt(X * X + z * z), l = r || 1;
    const arete = 1 - Math.abs(n((X / l) * 1.9 + p.phase, (z / l) * 1.9 + r * 0.9) * 1.55), eperon = 1 - Math.abs(n(x * 3.4 + p.phase, z * 3.4 + 9) * 1.6);
    const t = Math.max(0, 1 - r * (1.12 - 0.34 * arete * doux(0, 0.35, r)));
    return t * Math.sqrt(Math.sqrt(t)) * (1 + (eperon - 0.6) * 0.34 * doux(0.04, 0.4, r)) + n(x * 9 + p.phase, z * 9) * 0.022 * doux(0.02, 0.2, r);
  }

  /** Une ligne : un départ, puis des pas. Un tracé court pèse moins. Les restes d'arrondi ne s'ajoutent pas. @param {number[][]} points */
  function tracer(points) {
    let x = Math.round(points[0][0] * 10), y = Math.round(points[0][1] * 10), d = `M${x / 10} ${y / 10}`;
    for (let k = 1; k < points.length; k++) {
      const a = Math.round(points[k][0] * 10) - x, b = Math.round(points[k][1] * 10) - y;
      if (!a && !b) continue;
      d += `l${a / 10} ${b / 10}`; x += a; y += b;
    }
    return d;
  }
  /** Retire les points qui ne changent rien au bord. @param {number[][]} p @param {number} tolerance */
  function simplifier(p, tolerance) {
    const garde = new Uint8Array(p.length), pile = [0, p.length - 1];
    garde[0] = garde[p.length - 1] = 1;
    while (pile.length) {
      const b = pile.pop(), a = pile.pop(), x = p[a][0], y = p[a][1], dx = p[b][0] - x, dy = p[b][1] - y, l = Math.sqrt(dx * dx + dy * dy);
      let max = tolerance, k = -1;
      for (let i = a + 1; i < b; i++) {
        const u = p[i][0] - x, v = p[i][1] - y, e = l < 1e-6 ? Math.sqrt(u * u + v * v) : Math.abs(dy * u - dx * v) / l;
        if (e > max) { max = e; k = i; }
      }
      if (k > 0) { garde[k] = 1; pile.push(a, k, k, b); }
    }
    return p.filter((_, i) => garde[i]);
  }

  /* Pour chaque cas (quels coins de la case sont dans l'encre), les côtés reliés : 0 en bas, 1 à droite, 2 en haut, 3 à gauche. */
  const CAS = [[], [0, 3], [1, 0], [1, 3], [2, 1], [0, 3, 2, 1], [2, 0], [2, 3], [3, 2], [0, 2], [1, 0, 3, 2], [1, 2], [3, 1], [0, 1], [3, 0], []];
  /** Les bords d'une encre, là où la clarté V passe le seuil. ox, oy : le coin du dessin. */
  function contours(V, N, M, seuil, ox, oy) {
    const L = N + 2, B = new Float64Array(L * (M + 2)).fill(-1), bords = new Map();
    for (let r = 0; r < M; r++) for (let i = 0; i < N; i++) B[(r + 1) * L + i + 1] = V[r * N + i];
    for (let r = 0; r <= M; r++) for (let i = 0; i <= N; i++) {
      const o = r * L + i, m = (B[o] > seuil ? 1 : 0) | (B[o + 1] > seuil ? 2 : 0) | (B[o + L + 1] > seuil ? 4 : 0) | (B[o + L] > seuil ? 8 : 0);
      if (!m || m === 15) continue;
      const c = CAS[m], cote = (k) => (k === 0 ? o * 2 : k === 1 ? o * 2 + 3 : k === 2 ? (o + L) * 2 : o * 2 + 1);
      for (let k = 0; k < c.length; k += 2) bords.set(cote(c[k]), cote(c[k + 1]));
    }
    let d = "";
    for (const depart of [...bords.keys()]) {
      const pts = [];
      let aire = 0;
      for (let k = depart; bords.has(k);) {
        const o = k >> 1, haute = k & 1, a = B[o], t = borne((seuil - a) / (B[haute ? o + L : o + 1] - a), 0.02, 0.98);
        pts.push([((o % L) - 1 + (haute ? 0 : t)) * PAS, (M - (Math.floor(o / L) - 1 + (haute ? t : 0))) * PAS]);
        const suite = bords.get(k); bords.delete(k); k = suite;
      }
      for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; aire += p[0] * q[1] - q[0] * p[1]; }
      if (Math.abs(aire) < 7) continue; // une tache trop petite n'est qu'un bruit
      const bord = simplifier(pts, 0.32);
      if (bord.length > 2) d += `${tracer(bord.map((p) => [p[0] + ox, p[1] + oy]))}z`;
    }
    return d;
  }

  /** Ce qu'il faut ôter d'une pente pour qu'elle finisse au sol des deux côtés, sans toucher au sommet : rien au milieu, tout au bord.
      @param {number} gauche @param {number} droite @returns {(x: number) => number} */
  const descendre = (gauche, droite) => (x) => (x < 0 ? gauche : droite) * x * x;

  /** Le fait : un relief, sa lumière, sa neige quand la semaine est complète. */
  function massif(p, sol, neige) {
    const n = roche(), N = Math.ceil((2 * p.l) / PAS), M = Math.ceil(p.h / PAS) + 3, P = 46, V = new Float64Array(N * M).fill(-1), e = 0.03, F = (x, z) => forme(p, x, z);
    const crete = new Float64Array(N + 1);
    let maxi = 0;
    for (let j = 0; j < P; j++) for (let i = 0; i <= N; i++) { const v = F((i / N) * 2 - 1, (j / P) * 2 - 1); if (v > crete[i]) crete[i] = v; if (v > maxi) maxi = v; }
    const pied = descendre(crete[0] / maxi, crete[N] / maxi);
    for (let i = 0; i < N; i++) {
      const x = (i / N) * 2 - 1;
      // De l'avant vers le fond, chaque plan ne montre que ce qui dépasse du précédent.
      for (let j = 0, haut = -1; j < P * 2; j++) {
        const z = -1 + j / P, v = F(x, z) / maxi, y = Math.round(((v - pied(x)) * p.h + (z + 1) * p.h * 0.03 * (1 - x * x) - 2) / PAS);
        if (y <= haut) continue;
        const dx = (F(x + e, z) - F(x - e, z)) / (2 * e), dz = (F(x, z + e) - F(x, z - e)) / (2 * e), clair = (dx * 0.8 + 0.5 - dz * 0.28) / Math.sqrt(dx * dx + 1 + dz * dz);
        const s = (0.5 + 0.5 * clair) * 0.92 + (v - 0.45) * 0.2 + n(x * 6 + p.phase, z * 6) * 0.05;
        for (let r = Math.max(0, haut + 1); r <= y && r < M; r++) V[r * N + i] = s;
        haut = y;
      }
    }
    const ox = p.x - p.l, oy = sol - M * PAS, plein = (d, k) => ({ plein: ENCRES[k], d });
    const formes = [plein(contours(V.map((v) => (v >= 0 ? 1 : -1)), N, M, 0, ox, oy), 0), ...[0.34, 0.5, 0.655, 0.775].map((s, k) => plein(contours(V, N, M, s, ox, oy), k + 1))];
    if (neige) formes.push(plein(contours(V.map((s, k) => { const i = k % N, y = Math.floor(k / N) * PAS; return s < 0 ? -1 : s * 0.62 + doux(p.h * 0.52, p.h * 0.9, y + n(i * 0.16 + p.phase, y * 0.12) * 13) * 0.62; }), N, M, 0.93, ox, oy), 5));
    return formes.filter((f) => f.d);
  }

  /** Le prévu : un trait et deux arêtes. Il cache ce qui est derrière lui. */
  function trait(p, sol, couleur, epais) {
    const n = roche(), N = Math.ceil((2 * p.l) / 3.2), P = 30, l = [];
    let maxi = 0;
    for (let i = 0; i <= N; i++) { let m = 0; for (let j = 0; j < P; j++) { const v = forme(p, (i / N) * 2 - 1, (j / P) * 2 - 1); if (v > m) m = v; } l.push(m); if (m > maxi) maxi = m; }
    const pied = descendre(l[0] / maxi, l[N] / maxi);
    const pts = l.map((v, i) => [p.x - p.l + (i / N) * 2 * p.l, sol - Math.max(0, v / maxi - pied((i / N) * 2 - 1)) * p.h]).filter((a, i) => i === 0 || i === N || a[1] < sol - 0.8), s = pts.reduce((a, b) => (b[1] < a[1] ? b : a));
    const arete = (dir, longue, ph) => [[s[0], s[1] + 1], ...[1, 2, 3, 4, 5, 6].map((i) => { const t = (i / 6) * longue; return [s[0] + dir * p.l * t * 0.42 + n(i * 1.7 + ph, p.phase) * p.l * 0.1, s[1] + p.h * t * 0.86]; })];
    const fin = pts[pts.length - 1];
    return [
      { plein: "fond", d: `${tracer(pts)}L${r1(fin[0])} ${sol}L${r1(pts[0][0])} ${sol}Z` },
      { trait: couleur, epais, d: tracer(pts) },
      ...(p.h > SOL ? [{ trait: couleur, epais: r1(epais * 0.7), pale: true, d: `${tracer(arete(0.55, 0.72, 3))}${tracer(arete(-0.3, 0.42, 8))}` }] : []),
    ];
  }

  /** @typedef {{ d: string, plein?: string, trait?: string, epais?: number, pale?: boolean }} Forme
      plein : une encre, ou « fond » (la couleur de l'écran). trait : « ici » (la semaine en cours) ou « prevu ». pale : une arête, à demi. */
  /** Les semaines de js/core/crete-plan.js, dans l'ordre. largeur : celle de l'écran, en points.
      @returns {{ largeur: number, hauteur: number, sol: number, formes: Forme[], cimes: { n: number, x: number, h: number, plein: number }[] }}
      cimes : où est chaque semaine, sa hauteur entière et celle de ce qui est fait. */
  function dessin(semaines, largeur) {
    const N = semaines.length, w = Math.max(200, Math.round(largeur) || 0), pas = w / (N + 1.3), h = hasard(GRAINE + 1);
    // Beaucoup de semaines, ou un petit écran : la chaîne s'abaisse avec ses pentes, sans devenir une scie.
    const plafond = Math.min(w >= 620 ? PLAFOND_LARGE : PLAFOND, 46 + pas * 3);
    const haut = (n, maxi) => (n > 0 ? (PIED + ((1 - PIED) * n) / maxi) * plafond : SOL), maxi = Math.max(MINI, ...semaines.map((s) => s.fait + s.reste));
    const pics = semaines.map((s, k) => {
      const cote = h(), phase = h() * 40, penche = (h() - 0.5) * 0.42, passee = s.etat === "passee", hp = haut(s.fait + s.reste, maxi);
      return { s, x: pas * (k + 0.8) + (cote - 0.5) * pas * 0.22, h: hp, l: hp * PENTE + pas * 0.6, phase, penche, plein: passee || s.fait ? haut(s.fait, maxi) : 0 };
    });
    // Sur un téléphone, la chaîne va jusqu'au bord de l'écran. Sur un grand écran elle s'aligne sur le texte.
    if (w >= 620) {
      const gauche = Math.max(0, ...pics.map((p) => p.l - p.x)), droite = Math.max(0, ...pics.map((p) => p.x + p.l - w)), serre = (w - gauche - droite) / w;
      for (const p of pics) p.x = gauche + p.x * serre;
    }
    const formes = [], devant = [], hauteur = Math.round(Math.max(...pics.map((p) => p.h))) + CIEL, sol = hauteur - 1;
    // Les plus hautes au fond. La semaine en cours passe devant ses égales, et ce qui y est fait devant tout.
    const rang = (p) => p.h - (p.s.etat === "encours" ? 3 : 0);
    for (const p of [...pics].sort((a, b) => rang(b) - rang(a) || a.s.n - b.s.n)) {
      if (p.s.etat === "passee") { formes.push(...massif(p, sol, p.s.complete)); continue; }
      formes.push(...trait(p, sol, p.s.etat === "encours" ? "ici" : "prevu", p.s.etat === "encours" ? 2 : 1.25));
      if (p.s.fait) devant.push(...massif({ ...p, h: p.plein, l: p.plein * PENTE + pas * 0.5 }, sol, p.s.complete));
    }
    return { largeur: w, hauteur, sol, formes: [...formes, ...devant], cimes: pics.map((p) => ({ n: p.s.n, x: r1(p.x), h: r1(p.h), plein: r1(p.plein) })) };
  }

  const api = { ENCRES, dessin };
  root.TitanChaine = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
