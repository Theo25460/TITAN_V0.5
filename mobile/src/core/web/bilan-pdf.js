/* TITAN · Le bilan sur papier (mission N7) : des réponses du laboratoire, leurs dessins et le mot de l'athlète, dans un PDF.
   Même code sur le site et dans l'application. Il ne calcule rien et n'écrit aucune phrase : chaque côté lui donne ses mots, ses nombres
   et un modèle par dessin (formes : nuage, annee, charge, courbes, groupes, croise, parts, barres, ligne).
   Sur papier, une seule encre bleue ; la période d'avant est en pointillé, jamais seulement d'une autre couleur. */
(function (root) {
  "use strict";
  const BLEU = "#3451B2", PALE = "#DCE3F7", MOYEN = "#A9B8E8", ENCRE = "#11151C", GRIS = "#5B6472", FILET = "#D5DAE1", BLANC = "#FFFFFF";
  const AXE = 52, HAUT = 132, DATES = 16;
  const calculs = () => /** @type {any} */ (root).TitanLaboratoire.calculs;
  const largeur = (t, taille, gras) => /** @type {any} */ (root).TitanPdf.largeur(t, taille, gras);

  /** Le cadre commun : les graduations à droite, trois repères au plus dessous. Rend la largeur utile. */
  function cadre(g, e, valeurs, dire) {
    const l = g.largeur - AXE, y = (v) => (e.y(v) / 100) * HAUT;
    for (const v of valeurs) { g.trait([[0, y(v)], [l, y(v)]], { couleur: FILET, epais: 0.6 }); g.texte(dire(v), g.largeur, y(v) + 3, { aligne: "fin" }); }
    return { l, y };
  }
  /** Les repères sous le dessin. Celui qui toucherait son voisin ne s'écrit pas : le premier et le dernier passent d'abord. */
  function reperes(g, liste, l, haut = HAUT) {
    const pris = [], ordre = liste.length > 2 ? [liste[0], liste[liste.length - 1], ...liste.slice(1, -1)] : liste;
    for (const { x, texte } of ordre) {
      const w = largeur(texte, 8.5), de = Math.max(0, Math.min(l - w, x - w / 2));
      if (pris.some(([a, b]) => de < b + 6 && de + w > a - 6)) continue;
      pris.push([de, de + w]);
      g.texte(texte, de, haut + 12);
    }
  }
  /** Une valeur au bout d'un trait, sur un fond blanc pour rester lisible. */
  function etiquette(g, t, x, y, l, dessous) {
    const w = largeur(t, 9, true), de = Math.max(0, Math.min(l - w, x - w / 2)), bas = dessous || y - 6 < 10 ? y + 15 : y - 6;
    g.rectangle(de - 2, bas - 8.5, w + 4, 11, BLANC);
    g.texte(t, de, bas, { taille: 9, gras: true, couleur: ENCRE });
  }

  const FORMES = {
    nuage: { haut: () => HAUT + DATES, faire(g, m) {
      const e = calculs().echelle([...m.points.map((p) => p.v), ...(m.bande ? m.mediane.flatMap((p) => [p.v - m.bande, p.v + m.bande]) : [])], { inverse: m.mieux === "bas" });
      const { l, y } = cadre(g, e, calculs().gradins(e.min, e.max, m.unite), m.court), x = (t) => (m.a > m.de ? Math.min(1, Math.max(0, (t - m.de) / (m.a - m.de))) : 0.5) * l, md = m.mediane;
      if (m.bande && md.length > 1) g.surface([...md.map((p) => [x(p.t), y(p.v + m.bande)]), ...[...md].reverse().map((p) => [x(p.t), y(p.v - m.bande)])], PALE);
      for (const j of (m.jalons || []).filter((k) => k.t > m.de && k.t < m.a)) g.trait([[x(j.t), 0], [x(j.t), HAUT]], { couleur: GRIS, epais: 0.8, pointille: true });
      for (const p of m.points) g.point(x(p.t), y(p.v), 2, BLEU);
      if (md.length > 1) { g.trait(md.map((p) => [x(p.t), y(p.v)]), { couleur: ENCRE, epais: 1.6 }); const ligne = md.map((p) => ({ x: (x(p.t) / l) * 100, y: e.y(p.v) })); for (const fin of [false, true]) { const p = md[fin ? md.length - 1 : 0], o = calculs().etiquette(ligne, fin, 8); etiquette(g, m.court(p.v), x(p.t), (o.y / 100) * HAUT, l, o.dessous); } }
      reperes(g, m.reperes.map((r) => ({ x: x(r.t), texte: r.texte })), l);
    } },
    annee: { haut: (l, m) => (l / m.semaines.length) * 7 + DATES, faire(g, m) {
      const n = m.semaines.length, c = g.largeur / n, teinte = (j) => (!j.ids.length ? "#EEF0F4" : j.minutes < 30 ? PALE : j.minutes < 60 ? MOYEN : j.minutes < 90 ? "#6F86D2" : BLEU);
      m.semaines.forEach((s, k) => s.jours.forEach((j, i) => { if (j) g.rectangle(k * c + 0.6, i * c + 0.6, c - 1.2, c - 1.2, teinte(j)); }));
      reperes(g, m.reperes.map((r) => ({ x: (r.index + 0.5) * c, texte: r.texte })), g.largeur, c * 7);
    } },
    charge: { haut: () => HAUT + DATES, faire(g, m) {
      const n = m.barres.length, haut = calculs().sommet(Math.max(0, ...m.barres.map((b) => b.valeur), ...m.bande.map((b) => b?.haut || 0))), e = { y: (v) => 100 - (v / haut) * 100 };
      const { l, y } = cadre(g, e, [haut, haut / 2, 0], m.format), c = l / n;
      m.bande.forEach((b, k) => { if (b) g.rectangle(k * c, y(b.haut), c, y(b.bas) - y(b.haut), PALE); });
      m.barres.forEach((b, k) => { if (b.valeur > 0) g.rectangle(k * c + c * 0.2, y(b.valeur), c * 0.6, HAUT - y(b.valeur), b.encours ? BLEU : "#6F86D2"); });
      reperes(g, m.reperes.map((r) => ({ x: (r.index + 0.5) * c, texte: r.texte })), l);
    } },
    courbes: { haut: (_, m) => HAUT + DATES + (m.series.length > 1 ? 16 : 0), faire(g, m) {
      const la = (v) => typeof v === "number" && Number.isFinite(v), n = m.xs.length, e = calculs().echelle(m.series.flatMap((s) => s.valeurs), { inverse: m.mieux === "bas" });
      const { l, y } = cadre(g, e, calculs().gradins(e.min, e.max, m.unite), m.court), x = (k) => (n > 1 ? (k / (n - 1)) * (l - 8) + 4 : l / 2);
      [...m.series].reverse().forEach((s) => {
        const avant = s !== m.series[0], points = s.valeurs.flatMap((v, k) => (la(v) ? [[x(k), y(v)]] : []));
        if (points.length > 1) g.trait(points, { couleur: avant ? GRIS : BLEU, epais: avant ? 1 : 1.8, pointille: avant });
        for (const [px, py] of points) { g.point(px, py, 2.8, avant ? GRIS : BLEU); if (avant) g.point(px, py, 1.7, BLANC); }
      });
      reperes(g, m.reperes.map((r) => ({ x: x(r.index), texte: r.texte })), l);
      if (m.series.length > 1) { let de = 0; m.series.forEach((s, k) => { g.trait([[de, HAUT + 25], [de + 16, HAUT + 25]], { couleur: k ? GRIS : BLEU, epais: k ? 1 : 1.8, pointille: k > 0 }); g.texte(s.nom, de + 21, HAUT + 28); de += 37 + largeur(s.nom, 8.5); }); }
    } },
    groupes: { haut: (_, m) => m.groupes.length * 40, faire(g, m) {
      const e = calculs().echelle(m.groupes.flatMap((x) => x.valeurs), { inverse: m.mieux !== "bas", air: 0.06 }), x = (v) => (e.y(v) / 100) * g.largeur;
      m.groupes.forEach((s, k) => {
        const h = k * 40, [a, b] = [x(s.q1), x(s.q3)].sort((p, q) => p - q);
        g.texte(s.nom, 0, h + 10, { taille: 10, couleur: ENCRE });
        g.texte(m.format(s.mediane), g.largeur, h + 10, { taille: 10, gras: true, couleur: ENCRE, aligne: "fin" });
        g.trait([[0, h + 24], [g.largeur, h + 24]], { couleur: FILET, epais: 0.6 });
        if (b > a) g.rectangle(a, h + 17, b - a, 14, PALE);
        for (const v of s.valeurs) g.point(x(v), h + 24, 2, BLEU);
        g.trait([[x(s.mediane), h + 16], [x(s.mediane), h + 32]], { couleur: ENCRE, epais: 2 });
      });
    } },
    croise: { haut: () => HAUT + DATES + 14, faire(g, m) {
      const ex = calculs().echelle(m.points.map((p) => p.x), { inverse: true, air: 0.06 }), ey = calculs().echelle(m.points.map((p) => p.y));
      const { l, y } = cadre(g, ey, calculs().gradins(ey.min, ey.max, m.unite), m.courtY), x = (v) => (ex.y(v) / 100) * l;
      for (const p of m.points) g.point(x(p.x), y(p.y), 2.4, BLEU);
      reperes(g, calculs().gradins(ex.min, ex.max, m.uniteX).map((v) => ({ x: x(v), texte: m.courtX(v) })), l);
      g.texte(m.axes, 0, HAUT + 27);
    } },
    parts: { haut: (_, m) => m.lignes.length * 20, faire(g, m) {
      const nom = Math.min(170, Math.max(...m.lignes.map((x) => largeur(x.nom, 10))) + 12), fin = Math.max(...m.lignes.map((x) => largeur(x.texte, 10, true))) + 10, place = g.largeur - nom - fin, max = Math.max(1, ...m.lignes.map((x) => x.valeur));
      m.lignes.forEach((x, k) => {
        g.texte(couperNom(x.nom, nom - 8), 0, k * 20 + 12, { taille: 10, couleur: ENCRE });
        if (x.valeur > 0) g.rectangle(nom, k * 20 + 3, Math.max(1.5, (x.valeur / max) * place), 12, BLEU);
        g.texte(x.texte, g.largeur, k * 20 + 12, { taille: 10, gras: true, couleur: ENCRE, aligne: "fin" });
      });
    } },
    barres: { haut: () => HAUT + DATES, faire(g, m) {
      const n = m.valeurs.length, haut = calculs().sommet(Math.max(0, ...m.valeurs)), { l, y } = cadre(g, { y: (v) => 100 - (v / haut) * 100 }, [haut, haut / 2, 0], m.format), c = l / n;
      m.valeurs.forEach((v, k) => { if (v > 0) g.rectangle(k * c + c * 0.25, y(v), c * 0.5, HAUT - y(v), k === m.ici ? BLEU : "#6F86D2"); });
      reperes(g, m.reperes.map((r) => ({ x: (r.index + 0.5) * c, texte: r.texte })), l);
    } },
    ligne: { haut: () => HAUT + DATES, faire(g, m) {
      const e = calculs().echelle(m.valeurs, { inverse: m.inverse }), { l, y } = cadre(g, e, calculs().gradins(e.min, e.max, m.unite), m.court), n = m.valeurs.length, x = (k) => (n > 1 ? (k / (n - 1)) * (l - 8) + 4 : l / 2);
      g.trait(m.valeurs.map((v, k) => [x(k), y(v)]), { couleur: BLEU, epais: 1.8 });
      m.valeurs.forEach((v, k) => g.point(x(k), y(v), 2.4, BLEU));
      reperes(g, m.reperes.map((r) => ({ x: x(r.index), texte: r.texte })), l);
    } },
  };
  /** Un nom trop long pour sa colonne se termine par des points de suspension. */
  function couperNom(t, l) { let s = String(t); if (largeur(s, 10) <= l) return s; while (s && largeur(`${s}…`, 10) > l) s = s.slice(0, -1); return `${s.trimEnd()}…`; }

  /** Tout le document. sections : [{ question, detail, modele, chiffre, textes, discrets, lignes, phraseLignes }], dans l'ordre choisi. */
  function creer({ langue = "fr", titre, periode = "", bref = [], note = "", motTitre = "", mot = "", sections = [], pied = "" }) {
    const d = /** @type {any} */ (root).TitanPdf.creer({ titre, langue });
    d.titre(titre);
    if (periode) d.paragraphe(periode, { discret: true });
    if (bref.length) d.lignes(bref);
    if (note) d.paragraphe(note, { discret: true });
    if (String(mot).trim()) { d.titre(motTitre, 3); d.paragraphe(String(mot).trim()); }
    for (const s of sections) {
      const f = s.modele && FORMES[s.modele.forme], haut = f ? f.haut(d.largeur, s.modele) : 0, bas = (s.discrets || []).filter(Boolean).join(" "), textes = [...(s.textes || []), s.phraseLignes].filter(Boolean);
      // Une question, son dessin et sa réponse restent sur la même page.
      d.ensemble(haut + 70 + (s.chiffre ? 40 : 0) + textes.length * 22 + (s.lignes?.length || 0) * 20 + (bas ? 44 : 0));
      d.titre(s.question, 2);
      if (s.detail) d.paragraphe(s.detail, { discret: true });
      if (f) d.dessin(haut, (g) => f.faire(g, s.modele));
      if (s.chiffre) d.titre(s.chiffre, 1);
      for (const t of s.textes || []) if (t) d.paragraphe(t);
      if (s.lignes?.length) d.lignes(s.lignes);
      if (s.phraseLignes) d.paragraphe(s.phraseLignes);
      if (bas) d.paragraphe(bas, { discret: true });
    }
    if (pied) d.paragraphe(pied, { discret: true });
    return d.octets();
  }
  const api = { creer, FORMES: Object.keys(FORMES) };
  /** @type {any} */ (root).TitanBilanPdf = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
