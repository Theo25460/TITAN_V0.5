/* TITAN — Coupe des tracés renforcée : ce qui peut quitter le compte, calculé sur l'appareil quand le serveur ne peut pas le faire (un parcours pas
   encore envoyé, un serveur sans la fonction, un compte de découverte). La règle et les nombres sont ceux de private.titan_trace_cut_v1
   (supabase/migrations/20270105150100_outing_map.sql) : les deux se changent ensemble, tests/coupe-trace.test.mjs les compare.
   Aucun réseau, aucun écran : des points en entrée, les mêmes points en sortie. La clé d'un compte ne s'affiche, ne s'écrit et ne s'envoie nulle part. */
(function (root) {
  "use strict";
  // Mètres dans 1e-5 degré de latitude ; secondes pour ATTENTE ; mètres pour les autres.
  const M = 1.1119508, ARRET = 100, ATTENTE = 300, IMMOBILE = 80, LOIN = 300, CERCLE = 500, ECART = 200, LIGNE = 200, EN_TOUT = 1000;
  const TOUR = 36000000, GRILLE = 0.004, COLONNES = 90000;
  const rad = (d) => (d * Math.PI) / 180;
  /** L'arrondi de Postgres : une moitié va au nombre pair. */
  const pair = (x) => { const bas = Math.floor(x), reste = x - bas; return reste > 0.5 || (reste === 0.5 && bas % 2 !== 0) ? bas + 1 : bas; };
  const court = (d) => d - TOUR * pair(d / TOUR);

  /* ---------- SHA-256, sur place : le navigateur n'en donne qu'une version qui fait attendre, et le téléphone aucune ---------- */
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  /** @param {string} texte des signes ASCII @returns {number[]} trente-deux octets */
  function empreinte(texte) {
    const o = []; for (let i = 0; i < texte.length; i++) o.push(texte.charCodeAt(i) & 255);
    const bits = o.length * 8; o.push(128); while (o.length % 64 !== 56) o.push(0);
    o.push(0, 0, 0, 0, (bits >>> 24) & 255, (bits >>> 16) & 255, (bits >>> 8) & 255, bits & 255);
    const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], w = new Array(64), tourne = (x, n) => (x >>> n) | (x << (32 - n));
    for (let p = 0; p < o.length; p += 64) {
      for (let i = 0; i < 16; i++) w[i] = (o[p + 4 * i] << 24) | (o[p + 4 * i + 1] << 16) | (o[p + 4 * i + 2] << 8) | o[p + 4 * i + 3];
      for (let i = 16; i < 64; i++) {
        const a = w[i - 15], b = w[i - 2];
        w[i] = (w[i - 16] + (tourne(a, 7) ^ tourne(a, 18) ^ (a >>> 3)) + w[i - 7] + (tourne(b, 17) ^ tourne(b, 19) ^ (b >>> 10))) | 0;
      }
      let [a, b, c, d, e, f, g, z] = h;
      for (let i = 0; i < 64; i++) {
        const t1 = (z + (tourne(e, 6) ^ tourne(e, 11) ^ tourne(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, t2 = ((tourne(a, 2) ^ tourne(a, 13) ^ tourne(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        z = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      [a, b, c, d, e, f, g, z].forEach((v, i) => { h[i] = (h[i] + v) | 0; });
    }
    return h.flatMap((v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]);
  }

  /** Où se trouve le centre du cercle caché, en mètres depuis le lieu : toujours le même pour un lieu et une clé.
      @param {string} cle @param {number} lat @param {number} lon @returns {{ est: number, nord: number }} */
  function decalage(cle, lat, lon) {
    const y = lat / GRILLE, x = lon / GRILLE, y0 = Math.floor(y), x0 = Math.floor(x), quart = Math.PI / 2;
    let e = 0, n = 0;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const poids = (i ? Math.sin(quart * (y - y0)) : Math.cos(quart * (y - y0))) * (j ? Math.sin(quart * (x - x0)) : Math.cos(quart * (x - x0)));
      const h = empreinte(`${cle}place:${y0 + i}:${(((x0 + j) % COLONNES) + COLONNES) % COLONNES}`);
      const long = Math.sqrt(-2 * Math.log((h[0] * 65536 + h[1] * 256 + h[2] + 0.5) / 16777216)), angle = (2 * Math.PI * (h[3] * 65536 + h[4] * 256 + h[5])) / 16777216;
      e += poids * long * Math.cos(angle); n += poids * long * Math.sin(angle);
    }
    const f = (ECART * Math.sqrt(1 - Math.exp(-(e * e + n * n) / 2))) / Math.max(Math.sqrt(e * e + n * n), 1e-9);
    return { est: e * f, nord: n * f };
  }

  /** De l'origine au segment, en mètres. */
  function auSegment(x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy, t = l === 0 ? 0 : Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / l));
    return Math.sqrt((x1 + t * dx) ** 2 + (y1 + t * dy) ** 2);
  }

  /** Les endroits où la personne est restée, même si l'enregistrement continuait : quatre minutes de suite sans s'éloigner. */
  function haltes(pts) {
    const minutes = new Map();
    pts.forEach((p, i) => {
      const b = Math.floor(p.t / 60), q = minutes.get(b) || { t0: Infinity, t1: -Infinity, s: Infinity, n: -Infinity, o: Infinity, e: -Infinity };
      for (const v of i ? [p, pts[i - 1]] : [p]) { q.t0 = Math.min(q.t0, v.t); q.s = Math.min(q.s, v.la); q.n = Math.max(q.n, v.la); q.o = Math.min(q.o, v.dx); q.e = Math.max(q.e, v.dx); }
      q.t1 = Math.max(q.t1, p.t); minutes.set(b, q);
    });
    const immobiles = new Set();
    for (const b of minutes.keys()) {
      const l = [0, 1, 2, 3].map((k) => minutes.get(b - k)).filter(Boolean), min = (c) => Math.min(...l.map((q) => q[c])), max = (c) => Math.max(...l.map((q) => q[c]));
      if (max("t1") - min("t0") >= 180 && Math.hypot((max("n") - min("s")) * M, (max("e") - min("o")) * M * Math.cos(rad(min("s") / 1e5))) <= IMMOBILE) for (let k = 0; k < 4; k++) immobiles.add(b - k);
    }
    const lieux = new Map();
    for (const p of pts) if (immobiles.has(Math.floor(p.t / 60))) {
      const c = `${pair(p.la / 200)}:${pair(p.dx / 200)}`, l = lieux.get(c) || { la: 0, dx: 0, n: 0 };
      l.la += p.la; l.dx += p.dx; l.n++; lieux.set(c, l);
    }
    return [...lieux.values()].map((l) => ({ la: l.la / l.n, lo: pts[0].lo + l.dx / l.n }));
  }

  /** La part d'un tracé qui peut être montrée, avec ses propres chiffres : `segs`, les mêmes points en une ou plusieurs lignes ; `m`, leur longueur en
      mètres ; `s`, leur temps en secondes sans les pauses, null sans heure. Null quand il ne reste pas assez, ou sans clé.
      @template {{ lat: number, lon: number, t?: number | null }} P
      @param {P[][] | null | undefined} segs @param {string | null | undefined} cle le secret du compte (cleDe, ou un tirage au hasard pour un compte de découverte)
      @param {number[][]} [pauses] débuts et fins, dans l'unité des heures des points @returns {{ segs: P[][], m: number, s: number | null } | null} */
  function partie(segs, cle, pauses = []) {
    if (!cle || !Array.isArray(segs)) return null;
    /** @type {any[]} */
    const pts = [];
    segs.forEach((s, seg) => s.forEach((p) => pts.push({ p, seg, la: p.lat * 1e5, lo: p.lon * 1e5, t: Number(p.t) || 0 })));
    if (pts.length < 2) return null;
    const depart = pts[0].t, dernier = pts.length - 1, arrets = pauses.map(([a, b]) => [(a - depart) / 1000, (b - depart) / 1000]);
    pts.forEach((q, i) => {
      const avant = pts[i - 1];
      q.t = (q.t - depart) / 1000; q.dx = court(q.lo - pts[0].lo);
      q.pas = avant ? Math.sqrt((court(q.lo - avant.lo) * M * Math.cos(rad(q.la / 1e5))) ** 2 + ((q.la - avant.la) * M) ** 2) : 0;
      q.arret = !!avant && ((q.seg !== avant.seg && q.pas >= ARRET) || q.t - avant.t >= ATTENTE);
    });
    const repos = haltes(pts);
    if (pts.filter((q) => q.arret).length > 10 || repos.length > 20) return null;
    const lieux = repos;
    pts.forEach((q, i) => {
      if (i === 0 || i === dernier || q.arret || (i === 1 && q.pas >= LOIN) || (i === dernier - 1 && pts[dernier].pas >= LOIN)) lieux.push(q);
      if (q.arret) lieux.push(pts[i - 1]);
    });
    const cercles = lieux.map(({ la, lo }) => { const d = decalage(cle, la / 1e5, lo / 1e5), mx = M * Math.cos(rad(la / 1e5)); return { la: la + d.nord / M, lo: lo + d.est / mx, mx }; });
    /** @type {{ long: number, temps: number, points: P[] }[]} */
    const lignes = [];
    let cacheAvant = true;
    pts.forEach((q, i) => {
      let cache = false, traverse = false;
      for (const c of cercles) {
        const x = court(q.lo - c.lo) * c.mx, y = (q.la - c.la) * M;
        if (x * x + y * y < CERCLE * CERCLE) { cache = true; break; }
        if (i && !cacheAvant && !traverse) traverse = auSegment(court(pts[i - 1].lo - c.lo) * c.mx, (pts[i - 1].la - c.la) * M, x, y) < CERCLE;
      }
      if (!cache) {
        if (!cacheAvant && !traverse && !q.arret) {
          const l = lignes[lignes.length - 1], avant = pts[i - 1];
          l.long += q.pas; l.points.push(q.p);
          if (q.seg === avant.seg && q.t > avant.t) l.temps += Math.max(0, q.t - avant.t - arrets.reduce((n, [a, b]) => n + Math.max(0, Math.min(b, q.t) - Math.max(a, avant.t)), 0));
        } else lignes.push({ long: 0, temps: 0, points: [q.p] });
      }
      cacheAvant = cache;
    });
    const gardees = lignes.filter((l) => l.long >= LIGNE), m = gardees.reduce((n, l) => n + l.long, 0);
    return m >= EN_TOUT ? { segs: gardees.map((l) => l.points), m: Math.round(m), s: Math.round(gardees.reduce((n, l) => n + l.temps, 0)) || null } : null;
  }
  /** Les points seuls. @template {{ lat: number, lon: number, t?: number | null }} P
      @param {P[][] | null | undefined} segs @param {string | null | undefined} cle @returns {P[][] | null} */
  const coupe = (segs, cle) => partie(segs, cle)?.segs ?? null;

  /** La clé d'un compte : sa première identité de connexion, celle que le serveur lit aussi. Le numéro du compte, que d'autres connaissent, ne la remplace
      jamais : sans identité, null. @param {any} user l'utilisateur de la session @returns {string | null} */
  function cleDe(user) {
    const quand = (d) => { const m = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d+))?(?:Z|\+00:00)$/.exec(String(d || "")); return m ? `${m[1]}.${`${m[2] || ""}000`.slice(0, 3)}` : "~"; };
    const l = (Array.isArray(user?.identities) ? user.identities : []).filter((i) => typeof i?.identity_id === "string" && i.identity_id).map((i) => [quand(i.created_at), i.identity_id.toLowerCase()]);
    return l.length ? l.sort((a, b) => (a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]) ? -1 : 1))[0][1] : null;
  }

  const api = { coupe, partie, decalage, empreinte, cleDe };
  root.TitanCoupeTrace = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
