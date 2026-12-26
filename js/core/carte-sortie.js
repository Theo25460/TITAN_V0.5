/* TITAN · La carte d'une sortie (mission N4) : ce qu'elle colorie, ce qu'elle mesure et ce qu'elle compare. Même code sur le site et dans
   l'application (mobile/scripts/sync-web-core.mjs). Pur : aucun envoi, aucun écran, aucun fond de carte.
   Une « suite » est une trace lue par js/core/trace.js, mise bout à bout : chaque point y connaît sa distance (m), son temps d'effort (s, pauses
   retirées), son allure (secondes au kilomètre), sa pente (%), et ce que la montre a donné. Une mesure absente reste nulle : rien n'est inventé.
   Deux tronçons ne sont jamais reliés. Se charge après gps-nav.js. */
(function (root) {
  "use strict";
  const N = root.TitanGpsNav || (typeof require === "function" ? require("./gps-nav.js") : null);
  const R = 6371008.8, RAD = Math.PI / 180;
  const MESURES = Object.freeze(["allure", "pente", "altitude", "cardio", "puissance"]);
  const CHAMP = Object.freeze({ allure: "allure", pente: "pente", altitude: "ele", cardio: "hr", puissance: "power" });
  /** Le plus petit écart entre le sombre et le clair : une sortie régulière garde une couleur régulière. Pour l'allure, une part d'elle-même. */
  const ETENDUE = Object.freeze({ allure: .15, pente: 4, altitude: 10, cardio: 10, puissance: 20 });
  const NIVEAUX = 12, COULOIR_M = 40, PART = .9, MAX_LIGNE = 300, DEMI_ALLURE_M = 50, DEMI_PENTE_M = 60;
  const fini = (v) => typeof v === "number" && Number.isFinite(v);
  const borne = (v, min, max) => Math.max(min, Math.min(max, v));

  /* ---------- Lire ---------- */
  /** @param {any} trace @returns {any} la suite, ou null sans deux positions */
  function suite(trace) {
    const segs = (trace?.segs || []).filter((s) => s.length), brut = segs.flat();
    if (brut.length < 2) return null;
    const timed = brut.every((p) => fini(p.t) && p.t > 0) && brut.some((p) => p.t > brut[0].t), t0 = fini(trace.t0) && trace.t0 > 0 ? trace.t0 : brut[0].t;
    const arrets = (timed && trace.pauses) || [], enPause = (a, b) => arrets.reduce((n, [x, y]) => n + Math.max(0, Math.min(b, t0 + y * 1000) - Math.max(a, t0 + x * 1000)), 0);
    const points = [], tronc = []; let m = 0, s = 0;
    segs.forEach((seg, k) => {
      const debut = points.length;
      seg.forEach((p, i) => {
        if (i) { const d = seg[i - 1]; m += N.haversine(d, p); if (timed) s += Math.max(0, p.t - d.t - (arrets.length ? enPause(d.t, p.t) : 0)) / 1000; }
        points.push({ lat: p.lat, lon: p.lon, ele: fini(p.ele) ? p.ele : null, t: timed ? p.t : null, hr: fini(p.hr) ? p.hr : null, power: fini(p.power) ? p.power : null, seg: k, m, s: timed ? s : null, allure: null, pente: null });
      });
      tronc.push([debut, points.length - 1]);
    });
    for (const [a, b] of tronc) { if (timed) allures(points, a, b); pentes(points, a, b); }
    return { points, tronc, total: m, duree: timed ? s : null, timed, t0: timed ? t0 : null, laps: trace.laps || [], arrets };
  }
  /** L'allure sur cent mètres autour du point : une seule seconde de GPS ne fait pas une accélération. */
  function allures(p, a, b) {
    let i = a, j = a;
    for (let k = a; k <= b; k++) {
      while (i < k && p[k].m - p[i].m > DEMI_ALLURE_M) i++;
      while (j < b && p[j].m - p[k].m < DEMI_ALLURE_M) j++;
      const dm = p[j].m - p[i].m, ds = p[j].s - p[i].s;
      p[k].allure = dm >= 5 && ds > 0 ? Math.min(3600, ds / dm * 1000) : null;
    }
  }
  /** La pente entre l'altitude moyenne d'avant et celle d'après, sur soixante mètres de chaque côté. */
  function pentes(p, a, b) {
    const se = [0], sm = [0], n = [0];
    for (let k = a; k <= b; k++) { const x = p[k].ele === null ? 0 : 1; n.push(n.at(-1) + x); se.push(se.at(-1) + (x ? p[k].ele : 0)); sm.push(sm.at(-1) + (x ? p[k].m : 0)); }
    let i = a, j = a;
    for (let k = a; k <= b; k++) {
      while (i < k && p[k].m - p[i].m > DEMI_PENTE_M) i++;
      while (j < b && p[j].m - p[k].m < DEMI_PENTE_M) j++;
      if (p[k].ele === null) continue;
      const q = k - a, avant = n[q + 1] - n[i - a], apres = n[j - a + 1] - n[q];
      if (!avant || !apres) continue;
      const dm = (sm[j - a + 1] - sm[q]) / apres - (sm[q + 1] - sm[i - a]) / avant, de = (se[j - a + 1] - se[q]) / apres - (se[q + 1] - se[i - a]) / avant;
      p[k].pente = dm >= 10 ? borne(de / dm * 100, -60, 60) : null;
    }
  }

  /** Le point à m mètres du départ, interpolé dans son tronçon. */
  function au(s, m) {
    const p = s.points, but = borne(m, 0, s.total);
    let bas = 0, haut = p.length - 1;
    while (bas < haut) { const k = (bas + haut) >> 1; if (p[k].m < but) bas = k + 1; else haut = k; }
    const b = p[bas], a = p[Math.max(0, bas - 1)];
    if (b.m === but || a.seg !== b.seg || b.m === a.m) return { ...b, m: but, i: bas };
    const k = (but - a.m) / (b.m - a.m), entre = (nom) => (a[nom] === null || b[nom] === null ? (k < .5 ? a[nom] : b[nom]) : a[nom] + (b[nom] - a[nom]) * k);
    return { lat: a.lat + (b.lat - a.lat) * k, lon: a.lon + (b.lon - a.lon) * k, ele: entre("ele"), t: entre("t"), s: entre("s"), hr: entre("hr"), power: entre("power"), allure: entre("allure"), pente: entre("pente"), seg: b.seg, m: but, i: k < .5 ? bas - 1 : bas };
  }
  /** Le point du tracé le plus proche d'un endroit touché. `pres` : la distance où l'on était, pour choisir entre l'aller et le retour. */
  function plusPres(s, lat, lon, pres = null) {
    const p = s.points; let mieux = { m: 0, ecartM: Infinity }, score = Infinity;
    for (let i = 1; i < p.length; i++) {
      if (p[i].seg !== p[i - 1].seg) continue;
      const e = N.toEdge({ lat, lon }, p[i - 1], p[i]), m = p[i - 1].m + (p[i].m - p[i - 1].m) * e.t, note = e.d + (pres === null ? 0 : Math.min(15, Math.abs(m - pres) / 100));
      if (note < score) { score = note; mieux = { m, ecartM: e.d }; }
    }
    return mieux;
  }

  /* ---------- Colorier ---------- */
  const valeur = (p, mesure) => { const v = p[CHAMP[mesure]]; return mesure === "pente" && v !== null ? Math.abs(v) : v; };
  /** De quoi à quoi vont les couleurs. Les cinq pour cent extrêmes de chaque côté prennent la couleur du bout : un arrêt n'éteint pas le reste. */
  function echelle(s, mesure) {
    const v = s.points.map((p) => valeur(p, mesure)).filter((x) => x !== null).sort((a, b) => a - b);
    if (v.length < 2 || v.length < s.points.length * .1) return null;
    const q = (k) => v[Math.min(v.length - 1, Math.floor(v.length * k))];
    let min = mesure === "pente" ? 0 : q(.05), max = q(.95);
    const etendue = ETENDUE[mesure] * (mesure === "allure" ? q(.5) : 1), manque = etendue - (max - min);
    if (manque > 0) { if (mesure !== "pente") min -= manque / 2; max = min + etendue; }
    return { mesure, min, max, inverse: mesure === "allure" };
  }
  const disponibles = (s) => MESURES.filter((x) => echelle(s, x));
  /** 0 (le plus sombre) à NIVEAUX - 1 (le plus clair : rapide, raide, haut, fort), ou -1 sans mesure. */
  function niveau(e, v) {
    if (v === null || v === undefined) return -1;
    const k = borne(((e.mesure === "pente" ? Math.abs(v) : v) - e.min) / (e.max - e.min || 1), 0, 1);
    return Math.round((e.inverse ? 1 - k : k) * (NIVEAUX - 1));
  }
  /** Le tracé en morceaux d'une seule couleur : du point `de` au point `a`. */
  function morceaux(s, e) {
    const p = s.points, out = [];
    for (let i = 1; i < p.length; i++) {
      if (p[i].seg !== p[i - 1].seg) continue;
      const a = valeur(p[i - 1], e.mesure), b = valeur(p[i], e.mesure), n = a === null || b === null ? -1 : niveau(e, (a + b) / 2), avant = out[out.length - 1];
      if (avant && avant.a === i - 1 && avant.niveau === n) avant.a = i; else out.push({ de: i - 1, a: i, niveau: n });
    }
    return out;
  }
  const mele = (a, b, k) => { const x = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), [p, q] = [x(a), x(b)]; return `#${p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, "0")).join("")}`; };
  /** Une seule teinte, du sombre au clair : l'ordre se lit aussi sans distinguer les couleurs. Les trois couleurs viennent de la charte. */
  const rampe = ({ fond, accent, encre }) => Array.from({ length: NIVEAUX }, (_, i) => { const k = i / (NIVEAUX - 1); return k < .6 ? mele(mele(fond, accent, .58), accent, k / .6) : mele(accent, encre, (k - .6) / .4); });
  /** La forme GeoJSON que lisent MapLibre sur le site et dans l'application. */
  const trait = (points, proprietes = {}) => ({ type: "Feature", properties: proprietes, geometry: { type: "LineString", coordinates: points.map((p) => [p.lon, p.lat]) } });
  const collection = (features) => ({ type: "FeatureCollection", features });
  const traits = (s, liste, couleurs, neutre) => collection(liste.map((x) => trait(s.points.slice(x.de, x.a + 1), { couleur: x.niveau < 0 ? neutre : couleurs[x.niveau] })));
  function emprise(points) {
    const lats = points.map((p) => p.lat), lons = points.map((p) => p.lon);
    return [[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]];
  }

  /* ---------- Mesurer ---------- */
  /** Les points entre deux distances, bouts interpolés. */
  const entre = (s, de, a) => [au(s, de), ...s.points.filter((p) => p.m > de && p.m < a), au(s, a)];
  /** Une moyenne pondérée par le temps, ou par la distance quand l'heure manque. */
  function moyenne(points, nom) {
    let total = 0, poids = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      if (a.seg !== b.seg || a[nom] === null || b[nom] === null) continue;
      const k = a.s === null ? b.m - a.m : b.s - a.s;
      total += (a[nom] + b[nom]) / 2 * k; poids += k;
    }
    return poids > 0 ? total / poids : null;
  }
  /** Ce que vaut une portion, d'une poignée à l'autre. @returns {any} null quand elle est vide */
  function stats(s, x, y) {
    const de = borne(Math.min(x, y), 0, s.total), a = borne(Math.max(x, y), 0, s.total), d = a - de;
    if (!(d >= 1)) return null;
    const p = entre(s, de, a), parTronc = [];
    for (const q of p) { if (!parTronc.length || parTronc.at(-1)[0].seg !== q.seg) parTronc.push([]); parTronc.at(-1).push(q); }
    const pente = N.climb(parTronc), dureeS = s.timed ? p.at(-1).s - p[0].s : null;
    return { de, a, distanceM: d, dureeS, arretS: s.timed ? Math.max(0, (p.at(-1).t - p[0].t) / 1000 - dureeS) : null, allure: dureeS > 0 ? dureeS / d * 1000 : null,
      monteeM: pente.ascentM, descenteM: pente.descentM, cardio: moyenne(p, "hr"), puissance: moyenne(p, "power") };
  }
  /** Montées, descentes et plats, dans l'ordre et sans trou. Vide quand la sortie n'a pas de vrai relief. */
  function portions(s) {
    if (s.points.some((p) => p.ele === null)) return [];
    const pas = Math.max(50, s.total / 400), n = Math.floor(s.total / pas), h = Array.from({ length: n + 1 }, (_, i) => au(s, i * pas).ele);
    if (n < 6) return [];
    const seuil = Math.max(25, (Math.max(...h) - Math.min(...h)) * .12), sommets = [0];
    // Un point ne devient un haut ou un bas qu'une fois quitté de plus que le seuil.
    let sens = 0, extreme = 0;
    for (let i = 1; i <= n; i++) {
      if (sens >= 0 && h[i] > h[extreme]) extreme = i; else if (sens <= 0 && h[i] < h[extreme]) extreme = i;
      if (sens === 0) { const bas = h.slice(0, i + 1).reduce((k, v, j, t) => (v < t[k] ? j : k), 0), haut = h.slice(0, i + 1).reduce((k, v, j, t) => (v > t[k] ? j : k), 0); if (h[i] - h[bas] >= seuil) { sens = 1; if (bas) sommets.push(bas); extreme = i; } else if (h[haut] - h[i] >= seuil) { sens = -1; if (haut) sommets.push(haut); extreme = i; } }
      else if (sens > 0 ? h[extreme] - h[i] >= seuil : h[i] - h[extreme] >= seuil) { sommets.push(extreme); sens = -sens; extreme = i; }
    }
    if (!sens) return [];
    sommets.push(n);
    /** @type {any[]} */ const out = [];
    const poser = (genre, i, j) => { if (j <= i) return; const avant = out.at(-1), de = i * pas, a = j === n ? s.total : j * pas; if (avant && (avant.genre === genre || (genre === "plat" && a - de < 300))) avant.a = a; else if (avant && avant.genre === "plat" && avant.a - avant.de < 300) Object.assign(avant, { genre, a }); else out.push({ genre, de, a }); };
    for (let k = 1; k < sommets.length; k++) {
      const [i, j] = [sommets[k - 1], sommets[k]], amplitude = h[j] - h[i], monte = amplitude > 0;
      if (Math.abs(amplitude) < seuil) { poser("plat", i, j); continue; }
      let u = i, v = j;
      while (u < j && Math.abs(h[u + 1] - h[i]) < Math.abs(amplitude) * .04) u++;
      while (v > u + 1 && Math.abs(h[j] - h[v - 1]) < Math.abs(amplitude) * .04) v--;
      const genre = Math.abs(amplitude) / ((v - u) * pas) >= .015 ? (monte ? "montee" : "descente") : "plat";
      poser("plat", i, u); poser(genre, u, v); poser("plat", v, j);
    }
    return out.some((x) => x.genre !== "plat") ? out : [];
  }
  /** Kilomètre par kilomètre ; de cinq en cinq au-delà de quarante, de dix en dix au-delà de cent. */
  function kilometres(s) {
    const out = [], pas = s.total > 100000 ? 10000 : s.total > 40000 ? 5000 : 1000;
    for (let de = 0; s.total - de >= 50 || !out.length; de += pas) out.push({ de, a: Math.min(de + pas, s.total) });
    if (out.length > 1 || s.total >= 1000) out.at(-1).a = s.total;
    return out;
  }
  const tours = (s) => s.laps.filter((l) => s.points[l.i] && s.points[l.j]).map((l) => ({ de: s.points[l.i].m, a: s.points[l.j].m, src: l.src }));
  /** Les pauses gardées avec la trace : un point et sa durée. */
  function pauses(s) {
    return s.arrets.map(([a, b]) => {
      const quand = s.t0 + a * 1000; let i = 0;
      while (i + 1 < s.points.length && s.points[i + 1].t <= quand) i++;
      const p = s.points[i];
      return { lat: p.lat, lon: p.lon, m: p.m, dureeS: b - a };
    });
  }
  /** Quelques bornes, jamais une forêt de chiffres. */
  function bornes(s) {
    const total = s.total / 1000, pas = [1, 2, 5, 10, 20, 50, 100, 200].find((x) => total / x <= 7) || 500, out = [];
    for (let km = pas; km < total - pas * .15; km += pas) { const p = au(s, km * 1000); out.push({ km, lat: p.lat, lon: p.lon }); }
    return out;
  }

  /* ---------- Comparer ---------- */
  /** La forme d'une portion à garder : ses deux bouts et ce qu'il faut entre eux. */
  function ligne(s, de, a) {
    let p = entre(s, Math.min(de, a), Math.max(de, a)).map((q) => ({ lat: q.lat, lon: q.lon })), tol = 3;
    const tout = p;
    while (p.length > MAX_LIGNE || tol === 3) { p = N.simplify(tout, tol); tol *= 1.6; }
    return p;
  }
  function jalonner(l) {
    const cumul = [0]; for (let i = 1; i < l.length; i++) cumul.push(cumul[i - 1] + N.haversine(l[i - 1], l[i]));
    const total = cumul.at(-1), n = Math.max(4, Math.min(200, Math.round(total / 25))), out = [];
    for (let k = 0, i = 1; k <= n; k++) {
      const m = total * k / n; while (i < l.length - 1 && cumul[i] < m) i++;
      const t = cumul[i] > cumul[i - 1] ? (m - cumul[i - 1]) / (cumul[i] - cumul[i - 1]) : 0;
      out.push({ lat: l[i - 1].lat + (l[i].lat - l[i - 1].lat) * t, lon: l[i - 1].lon + (l[i].lon - l[i - 1].lon) * t, m });
    }
    return { jalons: out, total };
  }
  /** Les fois où une sortie emprunte cette portion, dans le même sens : 90 % des jalons à moins de 40 m, dans l'ordre, sur une longueur
      semblable. Sans heure, il n'y a rien à comparer. @returns {any[]} [{ de, a, dureeS, arretS, courbe: [{ m, s }] }] */
  function passages(l, s) {
    if (!s?.timed || !l || l.length < 2) return [];
    const { jalons, total } = jalonner(l), p = s.points, pas = total / (jalons.length - 1), out = [];
    if (total < 100) return [];
    const k = R * RAD, c = Math.cos(l[0].lat * RAD), X = p.map((q) => (q.lon - l[0].lon) * k * c), Y = p.map((q) => (q.lat - l[0].lat) * k);
    /** Le plus proche passage du tracé près d'un jalon, entre deux distances. */
    const chercher = (j, i0, max) => {
      const x = (j.lon - l[0].lon) * k * c, y = (j.lat - l[0].lat) * k; let mieux = null;
      for (let i = Math.max(1, i0); i < p.length && p[i - 1].m <= max; i++) {
        if (p[i].seg !== p[i - 1].seg) continue;
        const dx = X[i] - X[i - 1], dy = Y[i] - Y[i - 1], l2 = dx * dx + dy * dy, t = l2 > 0 ? borne(((x - X[i - 1]) * dx + (y - Y[i - 1]) * dy) / l2, 0, 1) : 0, d = Math.hypot(X[i - 1] + t * dx - x, Y[i - 1] + t * dy - y);
        if (d <= COULOIR_M && (!mieux || d < mieux.d - .5)) mieux = { d, i, m: p[i - 1].m + (p[i].m - p[i - 1].m) * t };
      }
      return mieux;
    };
    for (let i = 1; i < p.length;) {
      // Une visite du départ : on la suit tant que le tracé reste près de lui, et on garde le moment le plus proche.
      const x0 = 0, y0 = 0; let depart = null, j = i;
      for (; j < p.length; j++) {
        const dx = X[j] - X[j - 1], dy = Y[j] - Y[j - 1], l2 = dx * dx + dy * dy, t = l2 > 0 ? borne(((x0 - X[j - 1]) * dx + (y0 - Y[j - 1]) * dy) / l2, 0, 1) : 0, d = p[j].seg === p[j - 1].seg ? Math.hypot(X[j - 1] + t * dx, Y[j - 1] + t * dy) : Infinity;
        if (d <= COULOIR_M) { if (!depart || d < depart.d) depart = { d, i: j, m: p[j - 1].m + (p[j].m - p[j - 1].m) * t }; } else if (depart) break;
      }
      if (!depart) break;
      const courbe = [{ m: 0, ou: depart.m }]; let ou = depart, manques = 0;
      for (let q = 1; q < jalons.length; q++) {
        const h = chercher(jalons[q], ou.i, ou.m + (manques + 1) * pas * 2 + COULOIR_M * 2);
        if (h && h.m >= ou.m - 1) { ou = { i: h.i, m: Math.max(h.m, ou.m) }; courbe.push({ m: jalons[q].m, ou: ou.m }); manques = 0; }
        else if (++manques > jalons.length * (1 - PART) + 1) break;
      }
      const fini1 = courbe.at(-1).m >= total - pas * 1.5, long = ou.m - depart.m;
      if (fini1 && courbe.length / jalons.length >= PART && Math.abs(long - total) <= Math.max(60, total * .15)) {
        const s0 = au(s, depart.m), s1 = au(s, ou.m);
        out.push({ de: depart.m, a: ou.m, dureeS: s1.s - s0.s, arretS: Math.max(0, (s1.t - s0.t) / 1000 - (s1.s - s0.s)), total, courbe: courbe.map((x) => ({ m: x.m, s: au(s, x.ou).s - s0.s })) });
        while (j < p.length && p[j].m < ou.m - COULOIR_M) j++;
      }
      i = Math.max(j, i + 1);
    }
    return out;
  }
  /** L'écart d'un passage à un autre, au fil du chemin : en secondes, positif quand `autre` est plus lent. */
  function ecarts(reference, autre) {
    const a = (c, m) => { let i = 1; while (i < c.length - 1 && c[i].m < m) i++; const [x, y] = [c[i - 1], c[i]]; return y.m > x.m ? x.s + (y.s - x.s) * borne((m - x.m) / (y.m - x.m), 0, 1) : y.s; };
    return reference.courbe.map((x) => ({ m: x.m, s: a(autre.courbe, x.m) - x.s }));
  }
  /** Là où la sortie s'est éloignée de plus de 40 m de l'itinéraire prévu : [{ de, a }], en mètres le long de la sortie. */
  function horsPrevu(prevu, s) {
    const pas = Math.max(20, s.total / 1000), out = [], l = (prevu || []).filter((x) => x.length > 1);
    if (!l.length) return [];
    for (let m = 0; m <= s.total; m += pas) {
      const p = au(s, m), loin = !l.some((seg) => seg.some((q, i) => i > 0 && N.toEdge(p, seg[i - 1], q).d <= COULOIR_M)), avant = out.at(-1);
      if (loin) { if (avant && avant.a >= m - pas - .01) avant.a = m; else out.push({ de: m, a: m }); }
    }
    return out.filter((x) => x.a - x.de >= 40);
  }

  const api = { MESURES, NIVEAUX, COULOIR_M, MAX_LIGNE, suite, au, plusPres, echelle, disponibles, niveau, morceaux, rampe, trait, collection, traits, emprise, entre, stats, portions, kilometres, tours, pauses, bornes, ligne, passages, ecarts, horsPrevu };
  /** @type {any} */ (root).TitanCarteSortie = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
