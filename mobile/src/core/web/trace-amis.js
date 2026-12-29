/* TITAN · Le tracé d'un ami (mission F41) : la forme que le serveur prépare, et les mots qui l'accompagnent. Même code sur le site et dans l'application
   (mobile/scripts/sync-web-core.mjs). Aucune lecture, aucune horloge.
     { v: 1, w, h, lines: [[x, y, x, y…]…] } : des nombres entiers, x vers l'est, y vers le bas, le plus grand côté à 1 000. Ni lieu, ni échelle, ni heure,
     ni altitude : tout est coupé et simplifié sur le serveur (20270105360100). Rien ici ne reçoit la vraie trace. */
(function (root) {
  "use strict";
  const BORNES = Object.freeze({ cote: 1000, points: 120, lignes: 20, page: 20 });
  const dans = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;

  /** Le dessin, réduit à ce qui se dessine ; null si sa forme n'est pas celle attendue. */
  function valide(d) {
    if (!d || typeof d !== "object" || d.v !== 1 || !(dans(d.w, BORNES.cote) && d.w) || !(dans(d.h, BORNES.cote) && d.h) || !Array.isArray(d.lines)) return null;
    if (!d.lines.length || d.lines.length > BORNES.lignes) return null;
    let points = 0;
    for (const l of d.lines) {
      if (!Array.isArray(l) || l.length < 4 || l.length % 2 || !l.every((n, i) => dans(n, i % 2 ? d.h : d.w))) return null;
      points += l.length / 2;
    }
    return points <= BORNES.points ? { v: 1, w: d.w, h: d.h, lines: d.lines } : null;
  }
  /** Le « d » d'un <path>. */
  const chemin = (d) => d.lines.map((l) => {
    const p = [];
    for (let i = 0; i < l.length; i += 2) p.push(`${l[i]} ${l[i + 1]}`);
    return `M${p[0]}L${p.slice(1).join(" ")}`;
  }).join("");
  /** Où poser le tracé dans une image de L sur H, avec le même air autour que dans le Fil (js/core/image-seance.js). boite : le viewBox ; k : un point du
      dessin vaut k points à l'écran, quand l'image a sa taille. */
  function cadre(d, L, H) {
    const k = Math.min((L - 72) / d.w, (H - 48) / d.h), l = L / k, h = H / k;
    return { boite: [(d.w - l) / 2, (d.h - h) / 2, l, h].map(Math.round).join(" "), k };
  }
  /** La réponse de titan_moment_traces_v1 : { partage: dessin }, sans ce qui ne se dessine pas. */
  function lire(reponse) {
    const lus = {};
    if (reponse && typeof reponse === "object" && !Array.isArray(reponse)) for (const [id, d] of Object.entries(reponse)) { const bon = valide(d); if (bon) lus[id] = bon; }
    return lus;
  }

  /** La réponse de titan_moment_trace_preview_v1, pour la feuille de l'auteur : { cache, entier } — le départ caché, ou non — chacun { dessin, km, s }, km et s étant
      ce que les mots diront (null : rien n'est caché, ils ne changent pas) ; et ses vrais chiffres, reelKm et reelMin. ailleurs : un groupe ou un
      défi montre ces vrais chiffres, quoi que dise le partage. */
  function apercu(r) {
    const nombre = (n) => n === null || (typeof n === "number" && Number.isFinite(n) && n > 0), liste = (l) => Array.isArray(l) && l.every((n) => n !== null && nombre(n));
    const forme = (x) => { const dessin = valide(x); return dessin && nombre(x.km) && nombre(x.s) ? { dessin, km: x.km, s: x.s } : null; };
    const cache = forme(r?.cut), entier = forme(r?.whole);
    return cache && entier && liste(r.km) && liste(r.min) ? { cache, entier, reelKm: r.km, reelMin: r.min, ailleurs: r.elsewhere === true } : null;
  }

  /* Les mots qui accompagnent un tracé dont une partie est cachée : la distance, le temps et l'allure de ce qui est dessiné, à la place de ceux de la séance.
     Les autres chiffres sont les mots de la personne, et restent. Le serveur écrit la même chose (private.titan_trace_text_v1). */
  const E = "[\\s\\u00a0\\u202f]*", FIN = "(?![0-9A-Za-z\\u00c0-\\u024f])", LIEN = `((?:${E}[,·]|[\\s\\u00a0\\u202f]+(?:en|in))?${E})`, KMH = `${E}km${E}/${E}h${FIN}`, PARKM = `${E}/${E}km${FIN}`;
  const ALLURE = new RegExp(`${LIEN}(\\d{1,2})[:'’′](\\d{2})["”″'’′]*(${PARKM})`, "gi"), VITESSE = new RegExp(`${LIEN}(\\d{1,3}(?:[.,]\\d{1,2})?)(${KMH})`, "gi");
  const DUREE = new RegExp(`${LIEN}(?:(\\d{1,2})${E}h(?:${E}(\\d{1,2})(?:${E}min)?)?|(\\d{1,3})${E}min)${FIN}`, "gi"), CHRONO = new RegExp(`${LIEN}(?:(\\d{1,2}):)?(\\d{1,3}):(\\d{2})(?![\\d:]|${PARKM})`, "gi");
  const KM = new RegExp(`${LIEN}(\\d{1,6}(?:([.,])\\d{1,2})?)(${E}km)${FIN}(?!${E}/)`, "gi");
  const deux = (n) => String(n).padStart(2, "0"), dixieme = (n) => Math.round(n * 10 + 1e-9) / 10;
  /** @param {unknown} texte @param {{ km: number | null, s: number | null }} dit @param {{ reelKm: number[], reelMin: number[] }} reel */
  function dire(texte, dit, reel) {
    const lu = String(texte ?? ""), point = /\d\.\d/.test(lu), { km, s } = dit;
    if (!km) return lu;
    const decimal = (n, p) => (p ? String(n) : String(n).replace(".", ","));
    // `n` : la valeur écrite ; `vrai` : est-ce un chiffre de cette séance ; `neuf` : ce qui le remplace, ou null.
    const passer = (t, re, lire) => t.replace(re, (...m) => {
      const place = m.findIndex((x) => typeof x === "number"), avant = t.slice(0, m[place]) + m[1];
      if (/[\d:]$|\d[.,]$/.test(avant)) return m[0];
      const neuf = lire(m); return neuf === undefined ? m[0] : neuf === null ? "" : m[1] + neuf;
    });
    const vraie = (dire3) => reel.reelKm.some((k) => reel.reelMin.some((n) => dire3(k, n)));
    let t = passer(lu, ALLURE, (m) => { const x = m[2] * 60 + +m[3]; if (!vraie((k, n) => Math.abs(x - (n * 60) / k) <= 0.03 * x)) return undefined; const v = Math.round(s / km); return s ? `${Math.floor(v / 60)}:${deux(v % 60)}${m[4]}` : null; });
    t = passer(t, VITESSE, (m) => { const x = Number(m[2].replace(",", ".")); return !vraie((k, n) => Math.abs(x - (k * 60) / n) <= 0.03 * x) ? undefined : s ? decimal(dixieme((km * 3600) / s), point) + m[3] : null; });
    const min = Math.round(s / 60), minutes = (x) => reel.reelMin.some((n) => Math.abs(n - x) <= 1);
    t = passer(t, DUREE, (m) => (!minutes((m[2] || 0) * 60 + +(m[3] || m[4] || 0)) ? undefined : !s ? null : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${deux(min % 60)}` : ""}`));
    t = passer(t, CHRONO, (m) => (!minutes((m[2] || 0) * 60 + +m[3] + m[4] / 60) ? undefined : !s ? null : `${s >= 3600 ? `${Math.floor(s / 3600)}:${deux(Math.floor(s / 60) % 60)}` : Math.floor(s / 60)}:${deux(s % 60)}`));
    t = passer(t, KM, (m) => { const x = Number(m[2].replace(",", ".")); return reel.reelKm.some((k) => Math.abs(k - x) <= (m[3] ? (k >= 100 ? 0.5 : 0.15) : 1) + 1e-9) ? decimal(km, m[3] ? m[3] === "." : point) + m[4] : undefined; });
    return t === lu ? lu : t.replace(new RegExp(`^${E}[,·]${E}`), "").replace(new RegExp(`${E}[,·]?${E}$`), "").replace(/^[^:]{1,20}:$/, "");
  }

  const api = Object.freeze({ BORNES, valide, chemin, cadre, lire, apercu, dire });
  root.TitanTraceAmis = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
