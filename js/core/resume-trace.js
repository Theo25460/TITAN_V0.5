/* TITAN · Ce qu'une trace dit de l'effort, en quelques nombres (mission N7). Même code sur le site et dans l'application
   (mobile/scripts/sync-web-core.mjs). Pur : aucun envoi, aucun écran. Se recalcule à tout moment depuis la trace.
     efforts   : la plus grande distance en 1, 5, 10, 20, 30, 60 et 90 minutes d'horloge. Un arrêt prend du temps, jamais de la distance ;
     puissance : la plus haute puissance moyenne sur les mêmes durées, si le capteur a été entendu 80 % du temps ;
     pente     : [pente en %, mètres, secondes] par tranche de 2 %, mesurée sur des bouts de 200 m ;
     coeur     : vitesse et battements moyens après dix minutes, minute par minute, et de quoi relier l'un à l'autre (sxx, sxy).
   Aucune position, aucune heure. Le cœur est une donnée de santé (js/core/accords.js). Les seuils qui décident si une sortie se compare
   sont dans js/core/laboratoire.js : ici, seulement des faits. */
(function (root) {
  "use strict";
  const VERSION = 1, DUREES = [1, 5, 10, 20, 30, 60, 90];
  const BOUT = 200, PENTE_MAX = 40, LENT = 0.4; // mètres d'un bout ; au-delà, une altitude fausse ; en dessous, un arrêt
  const CHAUFFE = 600, FENETRE = 60, ENTENDU = 0.8, SILENCE = 30;
  const CLES = "coeur,efforts,metres,pente,puissance,secondes,v";
  const fini = (v) => typeof v === "number" && Number.isFinite(v);
  const arrondi = (v, d = 0) => Math.round(v * 10 ** d) / 10 ** d;
  const RAD = Math.PI / 180;
  const metres = (a, b) => {
    const h = Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lon - a.lon) * RAD) / 2) ** 2;
    return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
  };

  /** Les points à la suite : { t (secondes), d (mètres), ele, hr, w, seg }, ou null si les heures ne se suivent pas. */
  function suivre(trace, { metres: vrais = null, vmax = 28 } = {}) {
    if (!trace?.timed || !Array.isArray(trace.segs)) return null;
    const pts = [];
    let d = 0, t0 = null;
    for (const [seg, points] of trace.segs.entries()) {
      let avant = null; // le dernier point juste : un point trop loin pour être vrai est laissé de côté
      for (const p of points) {
        if (!fini(p.t) || !fini(p.lat) || !fini(p.lon)) return null;
        if (t0 === null) t0 = p.t;
        const t = (p.t - t0) / 1000;
        if (pts.length && t < pts[pts.length - 1].t) return null;
        if (avant) {
          const pas = metres(avant.p, p), dt = t - avant.t;
          if (pas > vmax * Math.max(dt, 1) + 15) continue;
          d += pas;
        }
        avant = { p, t };
        pts.push({ t, d, ele: fini(p.ele) ? p.ele : null, hr: fini(p.hr) ? p.hr : null, w: fini(p.power) ? p.power : null, seg });
      }
    }
    if (pts.length < 2 || !(d > 0) || !(pts[pts.length - 1].t > 0)) return null;
    // Les positions sont arrondies au mètre : la distance déjà enregistrée avec la séance est plus juste, tant qu'elle raconte la même sortie.
    const k = fini(vrais) && vrais > 0 && Math.abs(vrais / d - 1) <= 0.1 ? vrais / d : 1;
    if (k !== 1) for (const p of pts) p.d *= k;
    return pts;
  }

  /** Une lecture de la courbe (t, y) à des instants croissants ; droite entre deux points. */
  function lecteur(t, y) {
    let i = 0;
    return (x) => {
      while (i < t.length - 2 && t[i + 1] < x) i++;
      const e = t[i + 1] - t[i];
      return e > 0 ? y[i] + ((y[i + 1] - y[i]) * (x - t[i])) / e : y[i + 1];
    };
  }
  /** La plus grande hausse d'une courbe sur une fenêtre de w secondes : le maximum commence ou finit sur un point.
      entendu, au moins : une seconde courbe et la hausse qu'elle doit avoir dans la même fenêtre. */
  function meilleure(t, y, w, entendu = null, auMoins = 0) {
    const debut = t[0], fin = t[t.length - 1];
    if (fin - debut < w) return null;
    let max = null;
    for (const recul of [0, w]) {
      const y0 = lecteur(t, y), y1 = lecteur(t, y), e0 = entendu && lecteur(t, entendu), e1 = entendu && lecteur(t, entendu);
      for (const x of t) {
        const a = x - recul, b = a + w;
        if (a < debut || b > fin) continue;
        const hausse = y1(b) - y0(a);
        if (e0 && e1(b) - e0(a) < auMoins) continue;
        if (max === null || hausse > max) max = hausse;
      }
    }
    return max;
  }

  function efforts(pts) {
    const t = pts.map((p) => p.t), d = pts.map((p) => p.d), out = {};
    for (const n of DUREES) { const m = meilleure(t, d, n * 60); if (m !== null) out[n] = arrondi(m); }
    return out;
  }
  /** Le travail et le temps entendu, cumulés : une moyenne sur une fenêtre est la différence de deux sommes. */
  function puissance(pts) {
    if (!pts.some((p) => p.w !== null)) return null;
    const t = pts.map((p) => p.t), travail = [0], entendu = [0];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], dt = b.t - a.t, bon = a.seg === b.seg && a.w !== null && b.w !== null && dt <= SILENCE;
      travail.push(travail[i - 1] + (bon ? ((a.w + b.w) / 2) * dt : 0));
      entendu.push(entendu[i - 1] + (bon ? dt : 0));
    }
    const out = {};
    for (const n of DUREES) { const m = meilleure(t, travail, n * 60, entendu, n * 60 * ENTENDU); if (m !== null && m > 0) out[n] = arrondi(m / (n * 60)); }
    return Object.keys(out).length ? out : null;
  }
  function pente(pts) {
    const tranches = new Map();
    let a = null;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], avant = pts[i - 1];
      if (p.ele === null) { a = null; continue; }
      if (!a || !avant || avant.seg !== p.seg || p.t - avant.t > SILENCE) { a = p; continue; }
      const m = p.d - a.d, s = p.t - a.t;
      if (m < BOUT) { if (s > BOUT / LENT) a = p; continue; }
      const g = ((p.ele - a.ele) / m) * 100;
      if (Math.abs(g) <= PENTE_MAX && s > 0 && m / s >= LENT) {
        const k = Math.round(g / 2) * 2 || 0, x = tranches.get(k) || [k, 0, 0];
        x[1] += m; x[2] += s; tranches.set(k, x);
      }
      a = p;
    }
    return tranches.size ? [...tranches.values()].sort((x, y) => x[0] - y[0]).map(([k, m, s]) => [k, arrondi(m), arrondi(s)]) : null;
  }
  function coeur(pts) {
    const avec = pts.filter((p) => p.hr !== null).length;
    if (!avec) return null;
    const minutes = [];
    let f = null;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], dt = b.t - a.t;
      if (a.seg !== b.seg || dt > SILENCE || a.t < CHAUFFE) { f = null; continue; }
      if (!f) f = { t: a.t, d: a.d, somme: 0, s: 0 };
      if (a.hr !== null && b.hr !== null) { f.somme += ((a.hr + b.hr) / 2) * dt; f.s += dt; }
      const duree = b.t - f.t;
      if (duree < FENETRE) continue;
      const v = (b.d - f.d) / duree;
      if (f.s >= duree * ENTENDU && v >= LENT) minutes.push({ fc: f.somme / f.s, v });
      f = null;
    }
    const n = minutes.length, part = arrondi(avec / pts.length, 2);
    if (!n) return { fc: null, vit: null, sxx: 0, sxy: 0, n: 0, part };
    const fc = minutes.reduce((s, m) => s + m.fc, 0) / n, vit = minutes.reduce((s, m) => s + m.v, 0) / n;
    return { fc: arrondi(fc, 1), vit: arrondi(vit, 4), sxx: arrondi(minutes.reduce((s, m) => s + (m.fc - fc) ** 2, 0), 2), sxy: arrondi(minutes.reduce((s, m) => s + (m.fc - fc) * (m.v - vit), 0), 4), n, part };
  }

  /** @param {any} trace ce que rend TitanTrace.lire()
      @param {{ metres?: number | null, vmax?: number }} [options] metres : la distance de la séance ; vmax : la vitesse qu'un sport ne dépasse pas, en m/s */
  function resumer(trace, options) {
    const pts = suivre(trace, options);
    if (!pts) return null;
    const dernier = pts[pts.length - 1];
    return { v: VERSION, secondes: arrondi(dernier.t), metres: arrondi(dernier.d), efforts: efforts(pts), puissance: puissance(pts), pente: pente(pts), coeur: coeur(pts) };
  }

  /* ---------- Vérifier un résumé reçu ---------- */
  const objet = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  const entre = (v, a, b) => fini(v) && v >= a && v <= b;
  const parDuree = (o, max) => objet(o) && Object.keys(o).every((k) => DUREES.includes(Number(k)) && String(Number(k)) === k && entre(o[k], 0, max));
  // « coeur » absent : cette partie n’a pas été gardée, faute d’accord. « coeur » à null : la trace n’a pas de fréquence cardiaque.
  const cles = (r) => Object.keys("coeur" in r ? r : { ...r, coeur: null }).sort().join(",");
  function juste(r) {
    if (!objet(r) || cles(r) !== CLES || r.v !== VERSION || !entre(r.secondes, 1, 1e7) || !entre(r.metres, 0, 1e7)) return false;
    if (!parDuree(r.efforts, 1e6) || (r.puissance !== null && !parDuree(r.puissance, 3000))) return false;
    if (r.pente !== null && !(Array.isArray(r.pente) && r.pente.length <= PENTE_MAX + 1 && r.pente.every((x) => Array.isArray(x) && x.length === 3 && entre(x[0], -PENTE_MAX, PENTE_MAX) && entre(x[1], 0, 1e7) && entre(x[2], 0, 1e7)))) return false;
    const c = r.coeur;
    if (c === null || c === undefined) return true;
    return objet(c) && Object.keys(c).sort().join(",") === "fc,n,part,sxx,sxy,vit" && entre(c.part, 0, 1) && entre(c.n, 0, 1e5) && entre(c.sxx, 0, 1e9) && entre(c.sxy, -1e9, 1e9) && (c.n === 0 ? c.fc === null && c.vit === null : entre(c.fc, 25, 250) && entre(c.vit, 0, 60));
  }
  const porteSante = (r) => Boolean(r?.coeur);
  /** Sans la fréquence cardiaque, et sans dire qu’elle n’existe pas : la trace sera relue si l’accord arrive. */
  const sansSante = (r) => { if (!r) return r; const { coeur: _, ...reste } = r; return reste; };

  const api = { VERSION, DUREES, resumer, juste, porteSante, sansSante };
  /** @type {any} */ (root).TitanResumeTrace = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
