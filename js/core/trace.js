/* TITAN · La trace d'une séance, version 2 (mission N3). Même code sur le site et dans l'application (mobile/scripts/sync-web-core.mjs).
   Pur : aucun envoi, aucun écran.
   Le format d'avant est gardé : { v, t0, segs: [[latitude × 1e5, longitude × 1e5, secondes depuis t0, altitude en dm ou null]…] }, un tronçon par
   enregistrement continu. La version 2 y ajoute ce que le capteur ou la montre a donné, et seulement cela :
     hr, pw, cad : une valeur par point, dans l'ordre des tronçons mis bout à bout, ou null (battements, watts, cadence telle que la montre l'écrit) ;
     laps        : [{ i, j, src }], du point i au point j, « manuel » ou « auto » ;
     pauses      : [[début, fin]] en secondes depuis t0.
   Les lecteurs d'avant trouvent les positions au même endroit. Une trace sans rien de plus reste en version 1.
   Limites du serveur (supabase/migrations/20270103010100_trace_v2.sql) : 3 000 points et 256 Ko. Au-delà, la trace est allégée ici, d'un seul
   geste pour toutes ses colonnes : une mesure ne quitte jamais son point. */
(function (root) {
  "use strict";
  const MAX_POINTS = 3000, MAX_OCTETS = 262144, MAX_TRONCONS = 200, MAX_TOURS = 1000, MAX_PAUSES = 1000;
  /** Les colonnes : leur nom dans le document, celui de la mesure sur un point, ses bornes. */
  const COLONNES = Object.freeze({ hr: ["hr", 25, 250], pw: ["power", 0, 3000], cad: ["cad", 0, 254] });
  const SOURCES = Object.freeze(["manuel", "auto"]);
  const CLES = new Set(["v", "t0", "segs", "laps", "pauses", ...Object.keys(COLONNES)]);
  const fini = (v) => typeof v === "number" && Number.isFinite(v);
  const entier = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  const objet = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);

  /* ---------- Juger ---------- */
  const colonneJuste = (c, nom, n) => Array.isArray(c) && c.length === n && c.every((v) => v === null || entier(v, COLONNES[nom][1], COLONNES[nom][2]));
  const tourJuste = (t, n) => objet(t) && Object.keys(t).length === 3 && entier(t.i, 0, n - 1) && entier(t.j, t.i, n - 1) && SOURCES.includes(t.src);
  const pauseJuste = (p) => Array.isArray(p) && p.length === 2 && entier(p[0], 0, 1e9) && entier(p[1], p[0] + 1, 1e9);
  /** Pourquoi le serveur refuserait ce document, avec son mot ; vide quand il l'accepte. */
  function defaut(doc) {
    if (!objet(doc) || (doc.v !== 1 && doc.v !== 2) || !Array.isArray(doc.segs) || !entier(doc.segs.length, 1, MAX_TRONCONS)) return "BAD_TRACK";
    if (Object.keys(doc).some((k) => !CLES.has(k) || (doc.v === 1 && !["v", "t0", "segs"].includes(k))) || (doc.v === 2 && !fini(doc.t0))) return "BAD_TRACK";
    let n = 0;
    for (const s of doc.segs) {
      if (!Array.isArray(s)) return "BAD_TRACK";
      for (const p of s) if (!Array.isArray(p) || p.length !== 4 || !fini(p[0]) || !fini(p[1]) || !fini(p[2]) || Math.abs(p[0]) > 9000000 || Math.abs(p[1]) > 18000000 || (doc.v === 2 && p[3] !== null && !fini(p[3]))) return "BAD_TRACK";
      n += s.length;
      if (n > MAX_POINTS) return "TRACK_TOO_LARGE";
    }
    if (n < 2) return "BAD_TRACK";
    for (const nom of Object.keys(COLONNES)) if (doc[nom] !== undefined && !colonneJuste(doc[nom], nom, n)) return "BAD_TRACK";
    if (doc.laps !== undefined && !(Array.isArray(doc.laps) && doc.laps.length <= MAX_TOURS && doc.laps.every((t) => tourJuste(t, n)))) return "BAD_TRACK";
    if (doc.pauses !== undefined && !(Array.isArray(doc.pauses) && doc.pauses.length <= MAX_PAUSES && doc.pauses.every(pauseJuste))) return "BAD_TRACK";
    return JSON.stringify(doc).length > MAX_OCTETS ? "TRACK_TOO_LARGE" : "";
  }

  /* ---------- Alléger ---------- */
  const R = 6371008.8, RAD = Math.PI / 180;
  /** Ce que chaque point apporte à la forme, en mètres (Douglas et Peucker, en un seul passage) : l'infini aux deux bouts du tronçon. */
  function reliefs(points) {
    const n = points.length, apport = new Float64Array(n), x = new Float64Array(n), y = new Float64Array(n);
    const k = R * RAD, c = Math.cos((points[0].lat + points[n - 1].lat) / 2 * RAD);
    for (let i = 0; i < n; i++) { x[i] = (points[i].lon - points[0].lon) * k * c; y[i] = (points[i].lat - points[0].lat) * k; }
    apport[0] = apport[n - 1] = Infinity;
    const pile = [[0, n - 1, Infinity]];
    while (pile.length) {
      const [a, b, plafond] = pile.pop(), dx = x[b] - x[a], dy = y[b] - y[a], l2 = dx * dx + dy * dy;
      let loin = 0, ou = -1;
      for (let i = a + 1; i < b; i++) {
        const t = l2 > 0 ? Math.max(0, Math.min(1, ((x[i] - x[a]) * dx + (y[i] - y[a]) * dy) / l2)) : 0, d = Math.hypot(x[i] - x[a] - t * dx, y[i] - y[a] - t * dy);
        if (d > loin) { loin = d; ou = i; }
      }
      if (ou < 0) continue;
      apport[ou] = Math.min(plafond, loin);
      pile.push([a, ou, apport[ou]], [ou, b, apport[ou]]);
    }
    return apport;
  }
  /** Les points gardés : les bouts et ceux que l'on désigne, puis la forme pour moitié, et le reste réparti pour que les mesures ne laissent
      pas de trou là où la route est droite. Rend une marque par point. */
  function choisir(segs, designes, max) {
    const n = segs.reduce((t, s) => t + s.length, 0), garde = new Uint8Array(n);
    if (n <= max) return garde.fill(1);
    const apport = new Float64Array(n);
    let base = 0;
    for (const s of segs) { apport.set(reliefs(s), base); base += s.length; }
    for (const i of designes) apport[i] = Infinity;
    const rang = Array.from({ length: n }, (_, i) => i).sort((a, b) => apport[b] - apport[a] || a - b);
    let pris = 0;
    for (const i of rang) { if (apport[i] !== Infinity && (pris >= max / 2 || !(apport[i] > 0))) break; if (pris >= max) break; garde[i] = 1; pris++; }
    const autres = [];
    for (let i = 0; i < n; i++) if (!garde[i]) autres.push(i);
    const place = max - pris;
    for (let k = 0; k < place; k++) garde[autres[Math.floor((k + 0.5) * autres.length / place)]] = 1;
    return garde;
  }

  /* ---------- Écrire ---------- */
  const mesure = (v, [, min, max]) => { const r = fini(v) ? Math.round(v) : NaN; return r >= min && r <= max ? r : null; };
  const place = (p) => fini(p?.lat) && fini(p?.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;
  const instant = (p) => (fini(p.t) && p.t > 0 ? p.t : null);
  /** segs : les tronçons, points { lat, lon, ele (ou alt), t en ms, hr, power, cad }. laps : [{ start, end, src }] et pauses : [[début, fin]], en ms.
      t0 : l'instant zéro, par défaut celui du premier point. Rend le document à envoyer, ou null s'il n'y a pas deux positions. */
  function encoder({ segs, laps = [], pauses = [] }, { t0, max = MAX_POINTS } = {}) {
    const propres = (segs || []).map((s) => s.filter(place)).filter((s) => s.length), plats = propres.flat();
    if (plats.length < 2 || propres.length > MAX_TRONCONS) return null;
    // Une heure qui manque quelque part : la trace se garde sans heure, plutôt qu'avec des heures inventées.
    const lues = plats.map(instant), date = lues.every((t) => t !== null), temps = date ? lues : lues.map(() => null), zero = date ? (fini(t0) ? t0 : temps[0]) : 0;
    /** Le dernier point déjà passé à cet instant : la fin d'un tour et le début du suivant sont le même point. */
    const rangA = (quand) => { let bas = 0, haut = temps.length - 1; while (bas < haut) { const m = (bas + haut + 1) >> 1; if (temps[m] <= quand) bas = m; else haut = m - 1; } return bas; };
    /** Un tour qui commence après une pause commence au premier point qui la suit. */
    const departA = (quand) => { const k = rangA(quand); return k + 1 < temps.length && quand - temps[k] > 10000 && temps[k + 1] - quand <= 10000 ? k + 1 : k; };
    const debut = temps[0], fin = temps[temps.length - 1];
    const tours = date && temps.every((t, i) => !i || t >= temps[i - 1]) ? laps.filter((l) => fini(l?.start) && fini(l?.end) && l.end > l.start && l.start < fin && l.end > debut).slice(0, MAX_TOURS)
      .map((l) => ({ i: departA(Math.max(l.start, debut)), j: rangA(Math.min(l.end, fin)), src: l.src === "manuel" ? "manuel" : "auto" })).filter((l) => l.j > l.i) : [];
    const garde = choisir(propres, tours.flatMap((l) => [l.i, l.j]), max), nouveau = new Int32Array(plats.length);
    let rang = 0, n = 0;
    const gardes = [], sortie = [];
    for (const s of propres) {
      const points = [];
      for (const p of s) {
        nouveau[n] = rang;
        if (garde[n]) {
          const t = temps[n], ele = p.ele === undefined ? p.alt : p.ele;
          points.push([Math.round(p.lat * 1e5), Math.round(p.lon * 1e5), t === null ? 0 : Math.max(0, Math.round((t - zero) / 1000)), fini(ele) ? Math.round(ele * 10) : null]);
          gardes.push(p);
          rang++;
        }
        n++;
      }
      sortie.push(points);
    }
    const doc = { v: 1, t0: zero, segs: sortie };
    for (const [nom, regle] of Object.entries(COLONNES)) {
      const c = gardes.map((p) => mesure(p[regle[0]], regle));
      if (c.some((v) => v !== null)) doc[nom] = c;
    }
    const l = tours.map((x) => ({ i: nouveau[x.i], j: nouveau[x.j], src: x.src }));
    if (l.length > 1 || (l.length === 1 && (l[0].i > 0 || l[0].j < gardes.length - 1))) doc.laps = l;
    const p = date ? pauses.map(([a, b]) => [Math.max(0, Math.round((a - zero) / 1000)), Math.round((b - zero) / 1000)]).filter(([a, b]) => b > a).slice(0, MAX_PAUSES) : [];
    if (p.length) doc.pauses = p;
    if (Object.keys(doc).length > 3) doc.v = 2;
    return doc;
  }

  /* ---------- Lire ---------- */
  /** Le document en points : { v, t0, timed, segs: [[{ lat, lon, ele, t, hr, power, cad }]], laps, pauses }, ou null. Une version 1 se lit telle
      quelle ; une colonne abîmée est laissée de côté, la trace reste. */
  function lire(doc) {
    const nu = objet(doc) ? { v: 1, t0: doc.t0, segs: doc.segs } : null;
    if (!nu || (doc.v !== 1 && doc.v !== 2) || defaut(nu)) return null;
    const n = doc.segs.reduce((t, s) => t + s.length, 0), t0 = fini(doc.t0) ? doc.t0 : 0, timed = t0 > 0 && doc.segs.some((s) => s.some((p) => p[2] > 0));
    const colonne = (nom) => (doc.v === 2 && colonneJuste(doc[nom], nom, n) ? doc[nom] : null), hr = colonne("hr"), pw = colonne("pw"), cad = colonne("cad");
    let i = 0;
    const segs = doc.segs.map((s) => s.map((p) => {
      const point = { lat: p[0] / 1e5, lon: p[1] / 1e5, ele: fini(p[3]) ? p[3] / 10 : null, t: timed ? t0 + p[2] * 1000 : null, hr: hr ? hr[i] : null, power: pw ? pw[i] : null, cad: cad ? cad[i] : null };
      i++;
      return point;
    }));
    const liste = (l, juste) => (doc.v === 2 && Array.isArray(l) ? l.filter(juste) : []);
    return { v: doc.v, t0, timed, segs, laps: liste(doc.laps, (t) => tourJuste(t, n)), pauses: liste(doc.pauses, pauseJuste) };
  }

  /* ---------- Ce qui part ---------- */
  /** Le même tracé pour un serveur qui ne connaît que la version 1. */
  const enV1 = (doc) => ({ v: 1, t0: doc.t0, segs: doc.segs });
  /** Le cardio est une donnée de santé (js/core/accords.js) : il ne part qu'avec l'accord. */
  const porteSante = (doc) => Boolean(doc) && Array.isArray(doc.hr) && doc.hr.some((v) => v !== null);
  const sansSante = (doc) => { const { hr, ...reste } = doc; return reste; };

  /** Les moments où un enregistrement GPS ne tournait pas, entre ses périodes ({ s, e } en millisecondes), quelle qu'en soit la cause. */
  const pausesDe = (periodes) => (periodes || []).slice(1).map((x, k) => [periodes[k].e, x.s]).filter(([a, b]) => fini(a) && fini(b) && b > a);
  const api = { MAX_POINTS, MAX_OCTETS, MAX_TRONCONS, MAX_TOURS, MAX_PAUSES, COLONNES, SOURCES, defaut, encoder, lire, enV1, porteSante, sansSante, pausesDe };
  /** @type {any} */ (root).TitanTrace = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
