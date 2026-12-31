/* TITAN · La cime : le portrait de quelqu'un qui n'en a pas choisi (mission F5). Une montagne calculée à partir de son identifiant,
   toujours la même pour la même personne, sur le site et dans l'application. Aucune image, aucune lecture : rien d'autre que
   l'identifiant n'entre ici, et on ne peut pas le retrouver depuis le dessin.
   Ce n'est pas un triangle décoré : le fichier élève un vrai relief (une cime, ses arêtes, des couloirs, la roche), l'éclaire de côté avec
   son ombre portée, y pose la neige, puis le ramène à six encres, comme une sérigraphie.
   Seulement + - * / et la racine carrée : tous les moteurs JavaScript donnent le même dessin, au point près. */
(function (root) {
  "use strict";
  /* Colonnes, plans de profondeur, hauteur de l'image, côté du dessin, début et longueur du terrain vers le fond. */
  const N = 68, P = 54, M = 84, COTE = 512, AVANT = 0.44, FOND = 1.1;
  /** @param {number} v @param {number} a @param {number} b */
  const borne = (v, a, b) => (v < a ? a : v > b ? b : v);
  /** @param {number} a @param {number} b @param {number} v */
  const doux = (a, b, v) => { const t = borne((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* ---------- Les encres ----------
     ciel : en haut, à l'horizon ; loin : la chaîne du fond ; sol : le premier plan ; encres : de l'ombre à la neige. */
  const LUMIERES = [
    { nom: "nuit", ciel: ["#14243a", "#3d6486"], loin: "#34566f", sol: "#0b1520", encres: ["#142434", "#26405a", "#41627f", "#7493ab", "#b4c8d4", "#eef3f2"] },
    { nom: "aube", ciel: ["#4a5b7c", "#e6a88c"], loin: "#a5828b", sol: "#1c2233", encres: ["#262d44", "#434866", "#6f6a86", "#a88f9b", "#e2b9a4", "#fbeadb"] },
    { nom: "midi", ciel: ["#3f86b0", "#b9dbe4"], loin: "#8db4c6", sol: "#1c3138", encres: ["#203a48", "#375868", "#5b7d8c", "#92adb7", "#cddde0", "#fbfcfa"] },
    { nom: "glacier", ciel: ["#0f4a57", "#7cc8c8"], loin: "#4f9aa0", sol: "#082228", encres: ["#0c2e37", "#1a4c57", "#39727b", "#74a5a8", "#b9d6d3", "#f1f8f4"] },
    { nom: "soir", ciel: ["#33284d", "#c9727a"], loin: "#83506c", sol: "#170f22", encres: ["#21162f", "#3b2947", "#64455f", "#9c6a75", "#dba08f", "#fbdcc0"] },
    { nom: "ardoise", ciel: ["#59646d", "#c4ccce"], loin: "#98a3a8", sol: "#1b2126", encres: ["#20272d", "#323b43", "#525e66", "#949fa5", "#c5ccce", "#f6f7f5"] },
    { nom: "ocre", ciel: ["#7b6a4e", "#ecd7a4"], loin: "#bda27a", sol: "#2a1c14", encres: ["#33231a", "#573b29", "#85603f", "#b58e60", "#dfc396", "#fbf1d8"] },
    { nom: "alpage", ciel: ["#5b7f78", "#d3dfc9"], loin: "#8fab9d", sol: "#10231d", encres: ["#142a25", "#264840", "#486c5f", "#7f9d8c", "#bed0bd", "#f5f7ec"] },
    { nom: "lilas", ciel: ["#4c4a80", "#c7b5dc"], loin: "#8f82b4", sol: "#1a1733", encres: ["#201e3f", "#38355f", "#5d5887", "#918bb3", "#c9c2dc", "#f6f2fa"] },
    { nom: "cuivre", ciel: ["#1f505c", "#e2ae7c"], loin: "#8d8c7d", sol: "#132128", encres: ["#1a2f38", "#34474e", "#6a625a", "#ab8763", "#e3b685", "#fdebcb"] },
    { nom: "rose", ciel: ["#7f93b2", "#f2cfcf"], loin: "#b7a9bd", sol: "#262a40", encres: ["#272c48", "#4a4e70", "#7f7a98", "#b7a2b4", "#eac5c4", "#fff3ec"] },
    { nom: "braise", ciel: ["#3a1f24", "#d9683f"], loin: "#8d4436", sol: "#170c0e", encres: ["#221315", "#432225", "#743b35", "#b0654c", "#e8a676", "#fde5bf"] },
  ];

  /* ---------- Le hasard, toujours le même pour un même identifiant ---------- */
  /** @param {string} s @returns {() => number} de 0 à 1 */
  function hasard(s) {
    let a = 0x811c9dc5, b = 0x9e3779b9;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x85ebca6b) ^ (b >>> 13); }
    a ^= b >>> 15; b ^= a << 7;
    return () => {
      a = (a + 0x6d2b79f5) | 0; b = (Math.imul(b ^ (b >>> 15), 0x2c1b3c6d) + a) | 0;
      let t = Math.imul(a ^ (a >>> 15) ^ b, 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const PX = [1, -1, 1, -1, 1.4, -1.4, 0, 0], PY = [1, 1, -1, -1, 0, 0, 1.4, -1.4];
  /** Un bruit de Perlin à deux dimensions, de -1 à 1. @param {() => number} h @returns {(x: number, y: number) => number} */
  function bruit(h) {
    const p = new Uint8Array(512);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = Math.floor(h() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; }
    for (let i = 0; i < 256; i++) p[256 + i] = p[i];
    return (x, y) => {
      const fx = Math.floor(x), fy = Math.floor(y), X = p[fx & 255] + (fy & 255), Y = p[(fx & 255) + 1] + (fy & 255);
      x -= fx; y -= fy;
      const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), a = p[X] & 7, b = p[Y] & 7, c = p[X + 1] & 7, d = p[Y + 1] & 7;
      const m = PX[a] * x + PY[a] * y, n = PX[b] * (x - 1) + PY[b] * y, o = PX[c] * x + PY[c] * (y - 1), q = PX[d] * (x - 1) + PY[d] * (y - 1);
      return m + u * (n - m) + v * (o - m + u * (m - n - o + q));
    };
  }

  /* ---------- Le relief ---------- */
  /** L'angle d'un vecteur, de 0 à 4, sans fonction trigonométrique. @param {number} x @param {number} y */
  const angle = (x, y) => { const d = x / (Math.abs(x) + Math.abs(y) || 1e-9); return y >= 0 ? 1 - d : 3 + d; };
  /** Le contraire : une direction de longueur 1. @param {number} t */
  const direction = (t) => { t -= Math.floor(t / 4) * 4; const x = t < 2 ? 1 - t : t - 3, y = t < 1 ? t : t < 3 ? 2 - t : t - 4, l = Math.sqrt(x * x + y * y); return [x / l, y / l]; };
  /** Un bruit le long d'un tour complet, sans couture. @param {(x: number, y: number) => number} n @param {number} t @param {number} f @param {number} r */
  const autour = (n, t, f, r) => { const a = n(t * f, r); return t > 3.4 ? a + ((n((t - 4) * f, r) - a) * (t - 3.4)) / 0.6 : a; };

  /** La hauteur du terrain. Une cime et ses arêtes, parfois une deuxième ou une troisième, des couloirs qui descendent, le grain de la roche.
      @param {() => number} h @param {(x: number, y: number) => number} n @returns {(x: number, z: number, sol: number) => number} */
  function relief(h, n) {
    const forme = Math.floor(h() * 6), cx = 0.5 + (h() - 0.5) * 0.4, cz = 0.34 + h() * 0.1, elan = h(), haut = 0.86 + elan * 0.3, raide = 0.8 + elan * 0.75;
    const cote = h() < 0.5 ? -1 : 1, na = 4 + Math.floor(h() * 2), depart = 2.6 + h() * 0.8, aretes = []; // la première arête vient vers nous
    for (let i = 0; i < na; i++) aretes.push([...direction(depart + ((i + (i ? (h() - 0.5) * 0.5 : 0)) * 4) / na), 0.72 + h() * 0.4]);
    const cimes = [[cx, cz, haut, raide]];
    if (forme === 1) cimes.push([cx + (cx > 0.5 ? -1 : 1) * (0.24 + h() * 0.1), cz + 0.03, haut * (0.8 + h() * 0.14), raide * 1.15]); // deux cimes
    if (forme === 2) cimes.push([cx - 0.3 - h() * 0.08, cz + 0.14, haut * (0.66 + h() * 0.2), raide * 1.2], [cx + 0.29 + h() * 0.1, cz + 0.1, haut * (0.66 + h() * 0.2), raide * 1.2]); // un massif
    if (forme === 3) cimes.push([cx + cote * 0.33, cz + 0.04, haut * (0.55 + h() * 0.12), raide * 0.9]); // une épaule
    if (forme === 4) cimes.push([cx + cote * 0.15, cz + 0.02, haut * 0.87, raide * 0.95], [cx + cote * 0.3, cz + 0.05, haut * 0.74, raide * 0.95]); // une longue arête
    const ox = h() * 40, oz = h() * 40, rude = 0.85 + h() * 0.4, nb = cimes.length;
    const nue = new Float64Array(nb), loin = new Float64Array(nb), sens = new Float64Array(nb);
    return (x, z, sol) => {
      const X = x + n(x * 2.3 + ox, z * 2.3 + oz) * 0.1 + n(x * 6.1 + oz, z * 6.1) * 0.028, Z = z + n(x * 2.3 + oz + 9, z * 2.3 + ox + 5) * 0.1;
      let max = -9;
      for (let q = 0; q < nb; q++) {
        const c = cimes[q], dx = X - c[0], dz = Z - c[1], r = Math.sqrt(dx * dx + dz * dz) + 1e-6;
        let a = 0;
        for (let k = 0; k < na; k++) {
          const s = aretes[k], v = (dx * s[0] + dz * s[1]) / r;
          if (v > 0.6) { const v2 = v * v, w = v2 * v2 * v2 * s[2]; if (w > a) a = w; }
        }
        nue[q] = c[2] - (c[3] * (1.62 - 0.6 * (a < 1 ? a : 1)) * r) / (0.62 + 0.62 * r); // raide en haut, évasée en bas, plus douce sur une arête
        loin[q] = r; sens[q] = angle(dx, dz);
        if (nue[q] > max) max = nue[q];
      }
      if (max < sol) return max; // sous le cadre : rien à rider
      let y = -9;
      for (let q = 0; q < nb; q++) {
        if (nue[q] < max - 0.22) continue;
        // Les couloirs : serrés en largeur, longs dans la pente ; ils se dédoublent en descendant.
        const r = loin[q], larges = 1 - Math.abs(autour(n, sens[q], 2, r * 1.5 + q * 11 + ox)) * 1.7, fins = 1 - Math.abs(autour(n, sens[q], 5, r * 2.6 + q * 7 + oz)) * 1.7;
        const v = nue[q] + (larges * 0.1 * borne(r * 4.5, 0, 1) + fins * 0.045 * borne(r * 5 - 0.35, 0, 1)) * rude;
        if (v > y) y = v;
      }
      return y + ((0.5 - Math.abs(n(X * 6.3 + ox, Z * 6.3 + oz)) * 1.6) * 0.0375 + (0.5 - Math.abs(n(X * 13.2 + ox + 7, Z * 13.2 + oz)) * 1.6) * 0.0188) * rude;
    };
  }

  /** Une moyenne glissante sur sept cases, dans un sens. @param {Float64Array} a @param {number} pas @param {number} n @param {number} saut @param {number} lignes */
  function adoucir(a, pas, n, saut, lignes) {
    const b = new Float64Array(a.length);
    for (let l = 0; l < lignes; l++) {
      const o = l * saut;
      let s = 0, m = 0;
      for (let i = 0; i < 3; i++) { s += a[o + i * pas]; m++; }
      for (let i = 0; i < n; i++) {
        if (i + 3 < n) { s += a[o + (i + 3) * pas]; m++; }
        if (i > 3) { s -= a[o + (i - 4) * pas]; m--; }
        b[o + i * pas] = s / m;
      }
    }
    return b;
  }

  /* ---------- Du terrain à l'image ---------- */
  /** La clarté de chaque point du terrain : la lumière rasante, l'ombre portée, la neige. */
  function eclairer(H, n, { pas, gauche, neige }) {
    const S = new Float64Array(N * P), D = adoucir(adoucir(H, 1, N, N, P), N, P, 1, N), LX = gauche ? -0.66 : 0.66, LY = 0.6, LZ = -0.44, DZ = (2 * FOND) / P;
    for (let j = 0; j < P; j++) {
      const bas = j > 0 ? -N : 0, haut = j < P - 1 ? N : 0;
      let ombre = -9;
      for (let q = 0; q < N; q++) {
        const i = gauche ? q : N - 1 - q, c = j * N + i, y = H[c], g = i > 0 ? -1 : 0, d = i < N - 1 ? 1 : 0;
        ombre -= pas * 0.95;
        const noir = doux(0, 0.05, ombre - y);
        if (y > ombre) ombre = y;
        const nx = -(H[c + d] - H[c + g]) / (2 * pas), nz = -(H[c + haut] - H[c + bas]) / DZ, l = 1 / Math.sqrt(nx * nx + 1 + nz * nz);
        // Les grandes faces comptent autant que le grain : à 24 px, ce sont elles qu'on voit.
        const gx = -(D[c + d] - D[c + g]) / (2 * pas), gz = -(D[c + haut] - D[c + bas]) / DZ, gl = 1 / Math.sqrt(gx * gx + 1 + gz * gz);
        const clair = Math.max(0, 0.5 * (nx * LX + LY + nz * LZ) * l + 0.5 * (gx * LX + LY + gz * LZ) * gl) * (1 - 0.72 * noir);
        const alt = y + n(i * 0.2, j * 0.21 + 50) * 0.16, blanc = doux(neige - 0.05, neige + 0.07, alt) * doux(0.24, 0.36, l + (alt - neige) * 0.25);
        S[c] = (0.04 + 0.62 * clair) * (1 - blanc) + (0.36 + 0.78 * clair) * blanc;
      }
    }
    return S;
  }

  /** Vu de face : de l'avant vers le fond, chaque plan ne montre que ce qui dépasse du précédent. */
  function projeter(H, S, cadre) {
    const F = new Float64Array(N * M).fill(-1), crete = new Float64Array(N), G = new Float64Array(N * M), taille = 0.68 * (0.55 + 0.45 * cadre);
    for (let i = 0; i < N; i++) {
      let haut = 0, avant = -1;
      for (let j = 0; j < P; j++) {
        const z = (j / P) * FOND - AVANT, y = (0.13 + (H[j * N + i] * taille) / (0.86 + 0.38 * z) + (z < 0 ? z * 0.8 : z * 0.2)) * M, t = S[j * N + i];
        if (y > haut) {
          for (let r = Math.ceil(haut), fin = Math.min(M - 1, Math.floor(y)); r <= fin; r++) F[r * N + i] = avant < 0 ? t : avant + ((t - avant) * (r - haut)) / (y - haut);
          haut = y;
        }
        avant = t;
      }
      crete[i] = Math.min(haut, M - 1);
      for (let r = 0, d = 0; r < M; r++) { if (F[r * N + i] >= 0) d = F[r * N + i]; else F[r * N + i] = d; } // au-dessus de la crête, la même clarté : le bord reste net
    }
    // Un léger lissage : une encre n'a pas de poussière.
    for (let r = 0; r < M; r++) {
      const b = r > 0 ? -N : 0, h = r < M - 1 ? N : 0;
      for (let i = 0; i < N; i++) {
        const c = r * N + i, g = i > 0 ? -1 : 0, d = i < N - 1 ? 1 : 0;
        G[c] = (F[c] * 5 + (F[c + g] + F[c + d] + F[c + b] + F[c + h]) * 2 + F[c + b + g] + F[c + b + d] + F[c + h + g] + F[c + h + d]) / 17;
      }
    }
    return { champ: G, crete };
  }

  /* ---------- Pas de grande face vide ---------- */
  /** Les seuils de clarté entre deux encres. */
  const SEUILS = [0.13, 0.25, 0.4, 0.57, 0.76];
  /** Le côté du plus grand carré d'une seule encre dans la montagne vue en rond, en part du portrait. @param {Float64Array} champ @param {Float64Array} crete @param {number} juste */
  function uni(champ, crete, juste) {
    const encre = new Int8Array(N * M), carre = new Uint8Array(N * M);
    let plus = 0;
    for (let r = 12; r < M; r++) for (let i = 1; i < N; i++) { // sous douze lignes, le premier plan
      const c = r * N + i, x = i / (N - 1) - 0.5, y = r / (M - 1) - 0.5;
      if (r > crete[i] || x * x + y * y > 0.25) continue;
      let e = 1;
      for (const s of SEUILS) if (champ[c] > s * juste) e++;
      encre[c] = e;
      carre[c] = encre[c - 1] === e && encre[c - N] === e && encre[c - N - 1] === e ? 1 + Math.min(carre[c - 1], carre[c - N], carre[c - N - 1]) : 1;
      if (carre[c] > plus) plus = carre[c];
    }
    return plus / N;
  }
  /** @param {Float64Array} a */
  const etaler = (a) => { for (let k = 0; k < 2; k++) a = adoucir(adoucir(a, 1, N, N, M), N, M, 1, N); return a; };
  /** Là où une face est trop calme, accentue le relief qu'elle a déjà ; ailleurs, rien ne bouge. @param {Float64Array} champ @param {number} force */
  function creuser(champ, force) {
    const moyen = etaler(champ), ecart = etaler(champ.map((v, c) => (v - moyen[c]) * (v - moyen[c])));
    return champ.map((v, c) => moyen[c] + (v - moyen[c]) * borne(force / Math.sqrt(ecart[c] + 1e-9), 1, 6));
  }

  /* ---------- De l'image aux tracés ---------- */
  /** Une forme fermée : un départ, puis des pas entiers. Un tracé court pèse moins et se lit pareil partout. @param {number[][]} points */
  function trace(points) {
    let x = Math.round(points[0][0]), y = Math.round(points[0][1]), d = `M${x} ${y}l`, premier = true;
    for (let k = 1; k < points.length; k++) {
      const a = Math.round(points[k][0]) - x, b = Math.round(points[k][1]) - y;
      if (!a && !b) continue;
      d += `${premier || a < 0 ? "" : " "}${a}${b < 0 ? "" : " "}${b}`;
      x += a; y += b; premier = false;
    }
    return premier ? "" : `${d}z`;
  }
  /** Retire les points qui ne changent rien au bord. @param {number[][]} p @param {number} tolerance */
  function simplifier(p, tolerance) {
    const garde = new Uint8Array(p.length), pile = [0, p.length - 1];
    garde[0] = garde[p.length - 1] = 1;
    while (pile.length) {
      const b = /** @type {number} */ (pile.pop()), a = /** @type {number} */ (pile.pop()), x = p[a][0], y = p[a][1], dx = p[b][0] - x, dy = p[b][1] - y, l = Math.sqrt(dx * dx + dy * dy);
      let max = tolerance, k = -1;
      for (let i = a + 1; i < b; i++) {
        const u = p[i][0] - x, v = p[i][1] - y, e = l < 1e-6 ? Math.sqrt(u * u + v * v) : Math.abs(dy * u - dx * v) / l;
        if (e > max) { max = e; k = i; }
      }
      if (k > 0) { garde[k] = 1; pile.push(a, k, k, b); }
    }
    return p.filter((_, i) => garde[i]);
  }
  /** Le profil d'une chaîne, fermé sous le bord du dessin. @param {number} n @param {(k: number) => number} hauteur de 0 à 1 */
  function profil(n, hauteur) {
    const p = [[0, COTE + 16]];
    for (let k = 0; k <= n; k++) p.push([(k / n) * COTE, COTE - hauteur(k) * COTE]);
    p.push([COTE, COTE + 16]);
    return trace(simplifier(p, 1.2));
  }

  const LC = N + 2, bords = new Int32Array(LC * (M + 2) * 2).fill(-1), bordure = new Float64Array(LC * (M + 2)).fill(-1);
  /* Pour chaque cas (quels coins de la case sont dans l'encre), les côtés reliés : 0 en bas, 1 à droite, 2 en haut, 3 à gauche. */
  const CAS = [[], [0, 3], [1, 0], [1, 3], [2, 1], [0, 3, 2, 1], [2, 0], [2, 3], [3, 2], [0, 2], [1, 0, 3, 2], [1, 2], [3, 1], [0, 1], [3, 0], []];
  /** Les bords d'une encre : là où la clarté passe le seuil, sans jamais dépasser la crête. @param {Float64Array} crete @param {number} seuil @param {number} haut */
  function contour(crete, seuil, haut) {
    const departs = [], V = bordure;
    for (let r = 0; r <= haut; r++) {
      let o = r * LC, g = (V[o] > seuil ? 1 : 0) | (V[o + LC] > seuil ? 8 : 0);
      for (let i = 0; i <= N; i++, o++) {
        const m = g | (V[o + 1] > seuil ? 2 : 0) | (V[o + LC + 1] > seuil ? 4 : 0);
        g = (m & 2 ? 1 : 0) | (m & 4 ? 8 : 0);
        if (m === 0 || m === 15) continue;
        const c = CAS[m];
        for (let k = 0; k < c.length; k += 2) {
          const a = c[k] === 0 ? o * 2 : c[k] === 1 ? o * 2 + 3 : c[k] === 2 ? (o + LC) * 2 : o * 2 + 1, b = c[k + 1] === 0 ? o * 2 : c[k + 1] === 1 ? o * 2 + 3 : c[k + 1] === 2 ? (o + LC) * 2 : o * 2 + 1;
          bords[a] = b; departs.push(a);
        }
      }
    }
    let d = "";
    for (const depart of departs) {
      if (bords[depart] < 0) continue;
      const points = [];
      let aire = 0;
      for (let k = depart; bords[k] >= 0;) {
        const o = k >> 1, haute = k & 1, a = V[o], b = V[haute ? o + LC : o + 1], t = borne((seuil - a) / (b - a), 0.02, 0.98);
        const x = borne((o % LC) - 1 + (haute ? 0 : t), 0, N - 1), i = Math.min(N - 2, Math.floor(x)), toit = crete[i] + (crete[i + 1] - crete[i]) * (x - i);
        points.push([(x / (N - 1)) * COTE, COTE - (borne(Math.floor(o / LC) - 1 + (haute ? t : 0), 0, toit) / (M - 1)) * COTE]);
        const suite = bords[k]; bords[k] = -1; k = suite;
      }
      for (let i = 0; i < points.length; i++) { const p = points[i], q = points[(i + 1) % points.length]; aire += p[0] * q[1] - q[0] * p[1]; }
      if (Math.abs(aire) < 620) continue; // une tache trop petite n'est qu'un bruit
      const bord = simplifier(points, 1.7);
      if (bord.length > 2) d += trace(bord);
    }
    return d;
  }

  /** @typedef {{ lumiere: string, ciel: string[], formes: { couleur: string, d: string }[] }} Dessin */
  /** @param {string} identifiant @returns {Dessin} */
  function dessiner(identifiant) {
    const h = hasard(identifiant), n = bruit(h), terrain = relief(h, n), lum = LUMIERES[Math.floor(h() * LUMIERES.length)];
    const gauche = h() < 0.62, neige = 0.3 + h() * 0.36, recul = h(), cadre = 0.8 + h() * 0.34, avant = Math.floor(h() * 5), H = new Float64Array(N * P);
    for (let j = 0; j < P; j++) {
      const z = (j / P) * FOND - AVANT, large = (0.98 + 0.3 * z) / cadre, sol = z < 0 ? -z * 0.7 - 0.45 : -9;
      for (let i = 0; i < N; i++) H[j * N + i] = terrain(0.5 + (i / (N - 1) - 0.5) * large, z, sol);
    }
    let { champ, crete } = projeter(H, eclairer(H, n, { pas: 1 / N / cadre, gauche, neige }), cadre);
    let somme = 0, vus = 0, plus = 0;
    for (let i = 0; i < N; i++) { if (crete[i] > plus) plus = crete[i]; for (let r = 8; r < crete[i]; r++) { somme += champ[r * N + i]; vus++; } }
    const juste = borne(somme / Math.max(1, vus) / 0.46, 0.78, 1.32); // ni toute blanche, ni toute noire
    for (let force = 0.07; force < 0.2 && uni(champ, crete, juste) > 0.17; force += 0.03) champ = creuser(champ, force);
    const haut = Math.min(M, Math.ceil(plus) + 2);
    for (let r = 0; r < M; r++) for (let i = 0; i < N; i++) bordure[(r + 1) * LC + i + 1] = r < haut ? champ[r * N + i] : -1; // rien au-dessus de la crête : les formes se ferment

    const fond = h() * 90, bas = h() * 90, penche = (h() - 0.5) * 0.16;
    const formes = [
      { couleur: lum.loin, d: profil(N - 1, (i) => 0.43 + recul * 0.12 - Math.abs(n(i * 0.066 + fond, 3.3)) * 0.23 + n(i * 0.25 + fond, 7.7) * 0.045) },
      { couleur: lum.encres[0], d: profil(N - 1, (i) => crete[i] / (M - 1)) },
      ...SEUILS.map((s, k) => ({ couleur: lum.encres[k + 1], d: contour(crete, s * juste, haut) })),
    ];
    if (avant === 0) for (const [k, y] of [[2, 0.26], [1, 0.15]]) formes.push({ couleur: lum.encres[k], d: profil(40, (i) => y + n(i * 0.065 + bas + k * 9, 2.5) * 0.09 + (0.5 - Math.abs(n(i * 0.1625 + bas + k * 9, 8.5))) * 0.06) }); // une mer de brume, dans l'ombre de la vallée
    else formes.push({ couleur: lum.sol, d: profil(32, (i) => (avant === 1 ? 0.2 : 0.12) + penche * (i / 32 - 0.5) + n(i * 0.066 + bas, 1.5) * 0.09 + n(i * 0.28 + bas, 4.5) * 0.014) }); // une colline
    return { lumiere: lum.nom, ciel: lum.ciel, formes: formes.filter((f) => f.d) };
  }

  /* ---------- Ce qu'on demande ---------- */
  const GARDEES = 120, dessins = /** @type {Map<string, Dessin>} */ (new Map()), adresses = /** @type {Map<string, string>} */ (new Map());
  /** Sans identifiant (la découverte sans compte), la montagne de TITAN. @param {unknown} id */
  const cle = (id) => String(id ?? "").trim().toLowerCase() || "titan";
  /** @template T @param {Map<string, T>} garde @param {string} k @param {() => T} faire @returns {T} */
  function garder(garde, k, faire) {
    const deja = garde.get(k);
    if (deja !== undefined) return deja;
    const v = faire();
    if (garde.size >= GARDEES) garde.delete(/** @type {string} */ (garde.keys().next().value));
    garde.set(k, v);
    return v;
  }
  /** Le dessin, dans un carré de 512 : un ciel en dégradé, puis des formes pleines, de l'arrière vers l'avant. @param {unknown} id */
  const dessin = (id) => garder(dessins, cle(id), () => dessiner(cle(id)));
  /** @param {unknown} id */
  function svg(id) {
    const c = dessin(id);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${COTE} ${COTE}"><linearGradient id="c" x2="0" y2="1"><stop stop-color="${c.ciel[0]}"/><stop offset=".72" stop-color="${c.ciel[1]}"/></linearGradient><path fill="url(#c)" d="M0 0h${COTE}v${COTE}H0z"/>${c.formes.map((f) => `<path fill="${f.couleur}" d="${f.d}"/>`).join("")}</svg>`;
  }
  /** La même montagne, en adresse d'image. @param {unknown} id */
  const image = (id) => garder(adresses, cle(id), () => `data:image/svg+xml,${svg(id).replace(/"/g, "'").replace(/#/g, "%23").replace(/</g, "%3C").replace(/>/g, "%3E")}`);

  /* Le serveur dit « scout » pour toute personne qui n'a rien choisi : ce mot veut donc dire « sa montagne ». */
  /** Les cinq portraits peints : plus proposés depuis le 31/12/2026. Qui en porte un le garde, montré partout comme avant. */
  const PEINTS = ["ranger", "keeper", "artisan", "navigator", "sentinel"];
  /** Les cinq images du village qui les remplacent (js/renaissance-catalog.js, « portraits »). Leurs images sont dans assets/portraits/ et
      mobile/assets/portraits/, prises dans le jeu (tools/grand-jeu/village/atelier/images-profil.mjs) ; la tour y est descendue de 28 pixels, pour
      que son toit tienne dans un rond. Un nom absent d'ici n'est pas proposé, et se montre comme une montagne. */
  const VILLAGE = ["fox", "campfire", "mill", "memory_tree", "watchtower"];
  /** Le portrait que cette personne a choisi, ou null : elle a alors sa montagne. @param {unknown} avatar */
  const choisi = (avatar) => { const a = /** @type {string} */ (avatar); return PEINTS.includes(a) || VILLAGE.includes(a) ? a : null; };
  /** L'adresse du portrait d'une personne, sur le site. grand : l'image de 640 pixels. @param {unknown} avatar @param {unknown} id */
  const adresse = (avatar, id, grand = false) => {
    const a = choisi(avatar);
    return a ? `/assets/${PEINTS.includes(a) ? "renaissance" : "portraits"}/${a}${grand ? "" : "-s"}.webp` : image(id);
  };
  /** Ce que le choix du portrait propose : sa montagne, l'ancien portrait tant qu'on le porte, puis les images du village que le serveur accepte.
      Un ancien serveur n'en accepte aucune : le choix ne les montre pas. Sans compte, l'appareil décide seul (local).
      @param {{ avatars: { id: string }[], portraits: { id: string }[] }} catalogue
      @param {{ avatar?: unknown, local?: boolean, portraits?: Record<string, number> } | null | undefined} vue */
  const offerts = (catalogue, vue) => [
    ...catalogue.avatars.filter((a) => a.id === "scout" || (a.id === vue?.avatar && PEINTS.includes(a.id))),
    ...catalogue.portraits.filter((p) => VILLAGE.includes(p.id) && (vue?.local === true || p.id === vue?.avatar || Boolean(vue?.portraits?.[p.id]))),
  ];

  const api = { COTE, PEINTS, VILLAGE, dessin, svg, image, choisi, adresse, offerts };
  root.TitanCime = api;
  if (typeof module !== "undefined") module.exports = api;
})(/** @type {any} */ (typeof window === "undefined" ? globalThis : window));
