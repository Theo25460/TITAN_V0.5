/* TITAN · Les schémas d'exercices (mission N2), dessinés par ce fichier : une silhouette en traits, le départ et l'arrivée du geste, le
   matériel. Aucune image. Une pose donne la hanche, l'inclinaison du dos, et l'endroit où sont les mains et les pieds ; les coudes et les
   genoux s'en déduisent, avec des longueurs qui ne changent jamais. Une seule couleur, celle de l'appelant (currentColor).
   Module pur, partagé avec l'application, qui trace les mêmes lignes et les mêmes cercles. */
(function (root) {
  "use strict";
  /* ---------- Le corps ---------- */
  const CASE = 112, MARGE = 9, SOL = 112, HAUT = SOL + MARGE + 4, CHEVILLE = 109;
  const L = { cuisse: 21, tibia: 21, dos: 28, cou: 3, tete: 6, bras: 15, main: 16, pied: 7, epaule: 7, bassin: 4 };
  const E = { corps: 5, membre: 4.4, objet: 2.6, fil: 1.4, sol: 1.6 }, LOIN = 0.42, FOND = 0.6;
  const rad = (d) => (d * Math.PI) / 180;
  /** Un pas dans une direction : 0 à droite, 90 vers le haut. */
  const aller = ([x, y], d, n) => [x + n * Math.cos(rad(d)), y - n * Math.sin(rad(d))];
  const r2 = (n) => Math.round(n * 100) / 100;

  /** L'articulation du milieu. vers : g, d, h, b, le côté où elle plie. Rend aussi le bout réellement atteint, et ce qui manque. */
  function plier(a, cible, l1, l2, vers) {
    const dx = cible[0] - a[0], dy = cible[1] - a[1], loin = Math.hypot(dx, dy) || 0.001, d = Math.min(l1 + l2 - 1e-4, Math.max(Math.abs(l1 - l2) + 1e-4, loin));
    const u = [dx / loin, dy / loin], bout = [a[0] + u[0] * d, a[1] + u[1] * d], k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
    const choix = [1, -1].map((s) => [a[0] + u[0] * k - s * u[1] * h, a[1] + u[1] * k + s * u[0] * h]);
    const note = { g: (p) => -p[0], d: (p) => p[0], h: (p) => -p[1], b: (p) => p[1] }[vers || "d"];
    return { milieu: note(choix[0]) >= note(choix[1]) ? choix[0] : choix[1], bout, manque: Math.abs(loin - d) };
  }

  class Trace {
    constructor() { this.lignes = []; this.cercles = []; this.manque = 0; }
    ligne(a, b, e = E.objet, o = 1) { this.lignes.push({ x1: r2(a[0]), y1: r2(a[1]), x2: r2(b[0]), y2: r2(b[1]), e, o }); return this; }
    cercle(c, r, { plein = false, e = E.objet, o = 1 } = {}) { this.cercles.push({ x: r2(c[0]), y: r2(c[1]), r, e, plein, o }); return this; }
    membre(a, [x, y, vers], l1, l2, o) {
      const { milieu, bout, manque } = plier(a, [x, y], l1, l2, vers);
      this.manque = Math.max(this.manque, manque);
      this.ligne(a, milieu, E.membre, o).ligne(milieu, bout, E.membre, o);
      return bout;
    }
  }

  /** Où vont la main et la cheville : un point du dessin [x, y, côté], ou un angle et une longueur depuis l'épaule ou la hanche { a, l, v }. */
  const cible = (depart, c) => (Array.isArray(c) ? c : [...aller(depart, c.a, c.l), c.v]);

  /** De profil, tourné vers la droite. h : la hanche ; t : le dos ; b, b2 : les mains ; j, j2 : les chevilles ; pied, pied2 : la pointe ;
      n : la tête, par rapport au dos ; c : le dos rond ou creux. Rend les points où s'accroche le matériel. */
  function profil(tr, p) {
    const e = aller(p.h, p.t, L.dos), pied = (bout, d, o) => tr.ligne(bout, aller(bout, d, L.pied), E.membre, o), pts = { h: p.h, e };
    if (p.j2) { pts.d = tr.membre(p.h, cible(p.h, p.j2), L.cuisse, L.tibia, LOIN); pied(pts.d, p.pied2 ?? p.pied ?? -8, LOIN); }
    if (p.b2) pts.n = tr.membre(e, cible(e, p.b2), L.bras, L.main, LOIN);
    pts.c = tr.membre(p.h, cible(p.h, p.j), L.cuisse, L.tibia, 1);
    pied(pts.c, p.pied ?? -8, 1);
    const milieu = aller(aller(p.h, p.t, L.dos / 2), p.t + 90, p.c || 0);
    tr.ligne(p.h, milieu, E.corps).ligne(milieu, e, E.corps);
    tr.cercle(aller(e, p.t + (p.n || 0), L.cou + L.tete), L.tete, { plein: true });
    pts.m = tr.membre(e, cible(e, p.b), L.bras, L.main, 1);
    return pts;
  }
  /** De face. f : le milieu du bassin ; b, j : la main et la cheville du côté droit, en distance au milieu ; bg, jg : l'autre côté s'il
      diffère ; s : les épaules haussées. */
  function face(tr, p) {
    const [cx, y] = p.f, t = p.t ?? 90, cou = aller(p.f, t, L.dos), trav = t - 90, haut = aller(cou, t, p.s || 0), pts = { h: p.f, e: cou };
    const cote = (s, main, cheville) => {
      const e = aller(haut, trav + (s > 0 ? 0 : 180), L.epaule), h = aller(p.f, trav + (s > 0 ? 0 : 180), L.bassin);
      const vers = (v) => ({ ext: s > 0 ? "d" : "g", int: s > 0 ? "g" : "d" })[v] || v;
      const bas = tr.membre(h, [cx + s * cheville[0], cheville[1], vers(cheville[2] || "ext")], L.cuisse, L.tibia, 1);
      tr.ligne(bas, aller(bas, s > 0 ? -25 : 205, L.pied * 0.8), E.membre);
      pts[s > 0 ? "m" : "n"] = tr.membre(e, [cx + s * main[0], main[1], vers(main[2] || "ext")], L.bras, L.main, 1);
      return [e, h];
    };
    const [ed, hd] = cote(1, p.b, p.j), [eg, hg] = cote(-1, p.bg || p.b, p.jg || p.j);
    tr.ligne(eg, cou, E.membre).ligne(cou, ed, E.membre).ligne(hg, hd, E.membre).ligne([cx, y], cou, E.corps);
    tr.cercle(aller(cou, t + (p.n || 0), L.cou + L.tete), L.tete, { plein: true });
    return pts;
  }

  /* ---------- Le matériel ---------- */
  const OBJETS = {
    /** Une barre chargée, vue de côté : son disque. */
    barre: (tr, x, y) => tr.cercle([x, y], 10).cercle([x, y], 2, { plein: true }),
    /** Une barre chargée, vue de face. */
    barreFace: (tr, x1, x2, y) => { tr.ligne([x1, y], [x2, y], 2); for (const [x, s] of [[x1, 1], [x2, -1]]) tr.ligne([x + 2 * s, y - 9], [x + 2 * s, y + 9], 3).ligne([x + 6 * s, y - 6], [x + 6 * s, y + 6], 2.6); },
    haltere: (tr, x, y) => tr.cercle([x, y], 6.6, { e: 2.2 }).cercle([x, y], 2.6, { plein: true }),
    /** L'anse est à la main ; la boule est au bout, dans la direction d. */
    kettlebell: (tr, x, y, d = -90) => { const c = aller([x, y], d, 9); tr.ligne([x, y], aller(c, d + 140, 5), 2.2).ligne([x, y], aller(c, d - 140, 5), 2.2).cercle(c, 5.6, { plein: true }); },
    ballon: (tr, x, y, r = 7) => tr.cercle([x, y], r, { e: 2.2 }),
    roue: (tr, x, y) => tr.cercle([x, y], 6.4).cercle([x, y], 1.6, { plein: true }),
    boudin: (tr, x, y) => tr.cercle([x, y], 3, { plein: true, o: FOND }),
    /** Un câble ou un élastique, jusqu'à la main ; et sa poignée. */
    fil: (tr, x1, y1, x2, y2) => tr.ligne([x1, y1], [x2, y2], E.fil),
    poignee: (tr, x, y) => tr.cercle([x, y], 2.8, { plein: true }),
    /** Une corde tendue entre les deux mains, qui passe par la hauteur y. */
    corde: (tr, x1, y1, x2, y2, y) => { const pt = (k) => { const a = (Math.PI * k) / 14; return [(x1 + x2) / 2 - (x2 - x1) / 2 * Math.cos(a) * (1 + 0.25 * Math.sin(a)), y1 + (y2 - y1) * k / 14 + (y - y1) * Math.sin(a)]; }; for (let k = 0; k < 14; k++) tr.ligne(pt(k), pt(k + 1), E.fil); },
    vague: (tr, x1, y1, x2, y2, h) => { let a = [x1, y1]; for (let k = 1; k <= 12; k++) { const b = [x1 + (x2 - x1) * k / 12, y1 + (y2 - y1) * k / 12 - h * Math.sin((Math.PI * k) / 4) * (1 - k / 12)]; tr.ligne(a, b, 2); a = b; } },
    trait: (tr, x1, y1, x2, y2, e = 3) => tr.ligne([x1, y1], [x2, y2], e, FOND),
    banc: (tr, x1, x2, y) => tr.ligne([x1, y], [x2, y], 3.6, FOND).ligne([x1 + 5, y], [x1 + 5, SOL], 2, FOND).ligne([x2 - 5, y], [x2 - 5, SOL], 2, FOND),
    caisse: (tr, x1, x2, y) => tr.ligne([x1, y], [x2, y], 2.4, FOND).ligne([x1, y], [x1, SOL], 2.4, FOND).ligne([x2, y], [x2, SOL], 2.4, FOND),
    /** Un poteau et sa poulie. */
    poulie: (tr, x, y) => tr.ligne([x, -4], [x, SOL], 2.4, FOND).cercle([x, y], 3, { o: FOND }),
    /** Une potence : le poteau à droite ou à gauche, la barre ou la poulie au bout. */
    potence: (tr, x, y, poteau) => tr.ligne([x, y], [poteau, y], 2.4, FOND).ligne([poteau, y], [poteau, SOL], 2.4, FOND),
    portique: (tr, x1, x2, y) => tr.ligne([x1, y], [x2, y], 3.2).ligne([x1, y], [x1, SOL], 2.4, FOND).ligne([x2, y], [x2, SOL], 2.4, FOND),
    mur: (tr, x) => tr.ligne([x, 0], [x, SOL], 3, FOND),
    tapis: (tr, x1, x2, y1, y2) => tr.ligne([x1, y1], [x2, y1], 2, FOND).ligne([x2, y1], [x2, y2], 2, FOND).ligne([x2, y2], [x1, y2], 2, FOND).ligne([x1, y2], [x1, y1], 2, FOND),
  };

  /* ---------- Les gestes ----------
     fond : ce qui ne bouge pas, dans les deux cases. Une pose peut porter son matériel (o). Une seule pose : une position qui se tient. */
  const PIED = [50, CHEVILLE, "d"], DEBOUT = { h: [50, 67], t: 90, j: PIED }, BAS = { a: -88, l: 31, v: "g" };
  const FACE = { f: [56, 67], j: [7, CHEVILLE] };
  const COUCHE = { h: [60, 84], t: 180, n: -18, j: [80, CHEVILLE, "h"] }, BANC = ["banc", 14, 68, 90];
  const AU_SOL = { h: [62, 108], t: 180, n: -20 }, A_PLAT = { a: -2, l: 31, v: "h" };
  const PLANCHE = { h: [55.6, 89.3], t: 20.5, j: [16, 104, "b"], pied: -80 };
  const PATTES = { h: [52, 88], t: 7, j: [31, 109, "d"], pied: 180, n: -5 };
  const GESTES = {
    /* Jambes et hanches */
    squat: { poses: [{ ...DEBOUT, t: 88, b: [47, 42, "b"], o: [["barre", 47, 41]] }, { h: [33, 87], t: 55, j: PIED, b: [44, 66, "b"], o: [["barre", 45, 63]] }] },
    "hack-squat": { fond: [["trait", 6, 18, 44, 98, 3.6], ["trait", 44, 98, 44, 112, 2], ["trait", 50, 110, 76, 97, 3.6]], poses: [{ h: [38, 63], t: 115, j: [58, 98, "d"], pied: 25, b: [37, 47, "b"] }, { h: [47, 82], t: 115, j: [58, 98, "d"], pied: 25, b: [46, 66, "b"] }] },
    "squat-devant": { poses: [{ ...DEBOUT, b: [58, 45, "b"], o: [["haltere", "m"]] }, { h: [35, 89], t: 68, j: PIED, b: [55, 68, "b"], o: [["haltere", "m"]] }] },
    "squat-libre": { poses: [{ ...DEBOUT, b: BAS }, { h: [33, 87], t: 58, j: PIED, b: { a: 5, l: 31, v: "b" } }] },
    "squat-profond": { poses: [{ h: [37, 98], t: 66, j: [48, CHEVILLE, "d"], b: [66, 80, "b"] }] },
    pistol: { poses: [{ ...DEBOUT, b: { a: 0, l: 31, v: "b" }, j2: { a: -48, l: 42, v: "h" }, pied2: 40 }, { h: [36, 95], t: 62, j: [48, CHEVILLE, "d"], b: { a: 5, l: 31, v: "b" }, j2: { a: -5, l: 42, v: "h" }, pied2: 70 }] },
    chaise: { fond: [["mur", 20]], poses: [{ h: [28, 88], t: 90, j: [49, CHEVILLE, "d"], b: [47, 83, "b"] }] },
    fente: { poses: [{ ...DEBOUT, b: BAS, o: [["haltere", "m"]] }, { h: [50, 86], t: 90, j: [71, CHEVILLE, "d"], j2: [17, 104, "b"], pied2: -75, b: BAS, o: [["haltere", "m"]] }] },
    "fente-barre": { poses: [{ ...DEBOUT, t: 88, b: [47, 42, "b"], o: [["barre", 47, 41]] }, { h: [50, 86], t: 90, j: [71, CHEVILLE, "d"], j2: [17, 104, "b"], pied2: -75, b: [46, 62, "b"], o: [["barre", 46, 60]] }] },
    "fente-bulgare-barre": { fond: [["banc", 4, 26, 88]], poses: [{ h: [52, 68], t: 86, j: [60, CHEVILLE, "d"], j2: [23, 83, "b"], pied2: 190, b: [50, 43, "b"], o: [["barre", 50, 42]] }, { h: [47, 88], t: 78, j: [62, CHEVILLE, "d"], j2: [21, 83, "b"], pied2: 190, b: [49, 64, "b"], o: [["barre", 49, 62]] }] },
    "fente-bulgare": { fond: [["banc", 4, 26, 88]], poses: [{ h: [52, 68], t: 86, j: [60, CHEVILLE, "d"], j2: [23, 83, "b"], pied2: 190, b: BAS, o: [["haltere", "m"]] }, { h: [47, 88], t: 78, j: [62, CHEVILLE, "d"], j2: [21, 83, "b"], pied2: 190, b: BAS, o: [["haltere", "m"]] }] },
    montee: { fond: [["caisse", 62, 104, 86]], poses: [{ h: [44, 67], t: 86, j: [72, 83, "d"], j2: [42, CHEVILLE, "d"], b: BAS, o: [["haltere", "m"]] }, { h: [78, 41], t: 90, j: [78, 83, "d"], j2: [70, 76, "d"], pied2: -30, b: BAS, o: [["haltere", "m"]] }] },
    presse: { fond: [["trait", 12, 82, 44, 100], ["trait", 44, 100, 56, 94], ["trait", 30, 92, 30, 112, 2], ["trait", 58, 104, 104, 58, 2]], poses: [{ h: [44, 92], t: 152, j: [64, 77, "h"], pied: 132, b: [42, 98, "b"], o: [["trait", 55, 62, 80, 87, 4]] }, { h: [44, 92], t: 152, j: [74, 63, "h"], pied: 132, b: [42, 98, "b"], o: [["trait", 65, 48, 90, 73, 4]] }] },
    "leg-extension": { fond: [["banc", 24, 58, 86], ["trait", 29, 85, 24, 50]], poses: [{ h: [38, 80], t: 98, j: [57, 101, "d"], b: [44, 82, "g"], o: [["boudin", 62, 97]] }, { h: [38, 80], t: 98, j: [79, 74, "h"], pied: 70, b: [44, 82, "g"], o: [["boudin", 77, 68]] }] },
    "leg-curl": { fond: [["banc", 26, 92, 88]], poses: [{ h: [52, 82], t: 0, n: 12, j: [10, 82, "b"], pied: -110, b: [90, 100, "g"], o: [["boudin", 13, 76]] }, { h: [52, 82], t: 0, n: 12, j: [37, 62, "g"], pied: 140, b: [90, 100, "g"], o: [["boudin", 42, 60]] }] },
    "leg-curl-ballon": { poses: [{ h: [60, 97], t: 201, n: -36, j: [101, 91, "h"], pied: 70, b: A_PLAT, o: [["ballon", 101, 102.6, 8]] }, { h: [56, 90], t: 217.6, n: -52, j: [80, 91, "h"], pied: 40, b: A_PLAT, o: [["ballon", 82, 102.6, 8]] }] },
    nordique: { poses: [{ h: [40, 88], t: 90, j: [19, 109, "d"], pied: 180, b: [50, 58, "b"], o: [["boudin", 20, 103]] }, { h: [56, 95], t: 40, j: [19, 109, "b"], pied: 180, b: [88, 84, "b"], o: [["boudin", 20, 103]] }] },
    mollets: { fond: [["caisse", 53, 78, 107]], poses: [{ h: [49, 65], t: 90, j: [49, 107, "d"], pied: 15, b: BAS, o: [["haltere", "m"]] }, { h: [51, 55], t: 90, j: [51, 97, "d"], pied: -62, b: BAS, o: [["haltere", "m"]] }] },
    "souleve-de-terre": { poses: [{ h: [34, 86], t: 30, j: PIED, b: [57, 102, "g"], o: [["barre", "m"]] }, { ...DEBOUT, b: [54, 69, "g"], o: [["barre", "m"]] }] },
    "souleve-kettlebell": { poses: [{ h: [35, 78], t: 20, j: PIED, b: [56, 94, "g"], o: [["kettlebell", "m"]] }, { ...DEBOUT, b: [54, 69, "g"], o: [["kettlebell", "m"]] }] },
    charniere: { poses: [{ ...DEBOUT, b: [54, 69, "g"], o: [["barre", "m"]] }, { h: [35, 71], t: 14, j: [49, CHEVILLE, "d"], b: [58, 94, "g"], o: [["barre", "m"]] }] },
    bonjour: { poses: [{ ...DEBOUT, t: 88, b: [47, 42, "b"], o: [["barre", 47, 41]] }, { h: [34, 71], t: 14, j: [48, CHEVILLE, "d"], b: [58, 72, "b"], o: [["barre", 60, 59]] }] },
    swing: { poses: [{ h: [34, 76], t: 22, j: PIED, b: [40, 88, "g"], o: [["kettlebell", "m", 200]] }, { ...DEBOUT, b: { a: 6, l: 31, v: "b" }, o: [["kettlebell", "m", 6]] }] },
    "hip-thrust": { fond: [["banc", 10, 34, 91]], poses: [{ h: [54, 100], t: 144, j: [82, CHEVILLE, "h"], b: [52, 92, "h"], n: 10, o: [["barre", 55, 91]] }, { h: [58, 84], t: 180, j: [80, CHEVILLE, "h"], b: [56, 77, "h"], n: -25, o: [["barre", 58, 76]] }] },
    pont: { poses: [{ ...AU_SOL, j: [88, CHEVILLE, "h"], b: A_PLAT }, { h: [57, 91], t: 215, n: -50, j: [84, CHEVILLE, "h"], b: A_PLAT }] },
    "pont-barre": { poses: [{ ...AU_SOL, j: [88, CHEVILLE, "h"], b: [58, 97, "h"], o: [["barre", 62, 96]] }, { h: [57, 91], t: 215, n: -50, j: [84, CHEVILLE, "h"], b: [53, 82, "h"], o: [["barre", 57, 79]] }] },
    ruade: { poses: [{ ...PATTES, b: [80, 109, "g"] }, { ...PATTES, b: [80, 109, "g"], j2: [31, 109, "d"], pied2: 180, j: [32, 61, "g"], pied: 120 }] },
    abduction: { poses: [{ ...FACE, j: [5, CHEVILLE], b: [9, 63] }, { ...FACE, t: 94, jg: [5, CHEVILLE], j: [35, 95], b: [9, 63] }] },
    "abduction-couchee": { poses: [{ h: [56, 103], t: 172, n: 10, j: [98, 107, "h"], pied: 60, b: [24, 108, "b"] }, { h: [56, 103], t: 172, n: 10, j2: [98, 107, "h"], pied2: 60, j: [91, 80, "h"], pied: 90, b: [24, 108, "b"] }] },
    balancier: { poses: [{ ...DEBOUT, j2: PIED, pied2: -8, j: { a: -40, l: 42, v: "h" }, pied: 40, b: { a: -140, l: 30, v: "g" } }, { ...DEBOUT, t: 82, j2: PIED, pied2: -8, j: { a: -135, l: 42, v: "b" }, pied: -60, b: { a: -40, l: 30, v: "b" } }] },

    "squat-halteres": { poses: [{ ...DEBOUT, b: BAS, o: [["haltere", "m"]] }, { h: [33, 87], t: 62, j: PIED, b: BAS, o: [["haltere", "m"]] }] },
    "fente-laterale": { poses: [{ ...FACE, f: [56, 70.5], j: [20, CHEVILLE], b: [6, 54] }, { f: [42, 90], t: 80, j: [41, CHEVILLE], jg: [14, CHEVILLE], b: [12, 76], bg: [2, 76] }] },
    "nordique-inverse": { poses: [{ h: [58, 88], t: 90, j: [37, 109, "d"], pied: 180, b: [66, 52, "b"] }, { h: [44, 93.4], t: 132, j: [37, 109, "d"], pied: 180, b: [38, 78, "b"] }] },
    "leg-curl-assis": { fond: [["banc", 24, 58, 86], ["trait", 29, 85, 24, 50]], poses: [{ h: [38, 80], t: 98, j: [79, 80, "h"], pied: 70, b: [44, 82, "g"], o: [["boudin", 77, 86]] }, { h: [38, 80], t: 98, j: [52, 100, "d"], b: [44, 82, "g"], o: [["boudin", 47, 97]] }] },
    "mollets-assis": { fond: [["banc", 18, 48, 90], ["caisse", 62, 84, 107]], poses: [{ h: [36, 84], t: 86, j: [57, 107, "d"], pied: 15, b: [50, 78, "b"], o: [["haltere", 55, 77]] }, { h: [36, 84], t: 86, j: [58, 98, "d"], pied: -50, b: [50, 72, "b"], o: [["haltere", 55, 70]] }] },
    pointes: { fond: [["mur", 22]], poses: [{ h: [35, 68], t: 106, j: [48, 107.9, "d"], b: { a: -78, l: 30, v: "g" } }, { h: [35, 68], t: 106, j: [48, 107.9, "d"], pied: 38, b: { a: -78, l: 30, v: "g" } }] },
    "charniere-une-jambe": { poses: [{ ...DEBOUT, b: BAS, o: [["haltere", "m"]] }, { h: [50, 67], t: 6, j: PIED, j2: { a: 177, l: 42, v: "b" }, pied2: -110, b: { a: -90, l: 31, v: "g" }, o: [["haltere", "m"]] }] },
    "tirage-entre-jambes": { fond: [["poulie", 8, 98]], poses: [{ h: [38, 74], t: 20, j: [52, CHEVILLE, "d"], b: [44, 86, "g"], o: [["fil", 8, 98, "m"], ["poignee", "m"]] }, { h: [54, 67], t: 90, j: [54, CHEVILLE, "d"], b: [57, 69, "g"], o: [["fil", 8, 98, "m"], ["poignee", "m"]] }] },
    "cuisses-ouvrir": { fond: [["trait", 40, 90, 72, 90, 4], ["trait", 56, 90, 56, 112, 2.4], ["trait", 44, 40, 44, 88, 2], ["trait", 68, 40, 68, 88, 2]], poses: [{ f: [56, 84], j: [5, CHEVILLE], b: [16, 85] }, { f: [56, 84], j: [27, 107], b: [16, 85] }] },

    /* Pousser */
    "developpe-sol": { poses: [{ ...AU_SOL, j: [88, CHEVILLE, "h"], b: { a: 90, l: 31, v: "d" }, o: [["haltere", "m"]] }, { ...AU_SOL, j: [88, CHEVILLE, "h"], b: [48, 93, "b"], o: [["haltere", "m"]] }] },
    "presse-poitrine": { fond: [["banc", 26, 60, 90], ["trait", 33, 89, 31, 46]], poses: [{ h: [44, 84], t: 94, j: [64, CHEVILLE, "h"], b: [53, 62, "b"], o: [["trait", 92, 112, "m", 2.4], ["poignee", "m"]] }, { h: [44, 84], t: 94, j: [64, CHEVILLE, "h"], b: { a: -3, l: 31, v: "b" }, o: [["trait", 92, 112, "m", 2.4], ["poignee", "m"]] }] },
    "pousser-debout": { fond: [["poulie", 8, 42]], poses: [{ h: [50, 68], t: 82, j: [58, CHEVILLE, "d"], j2: [37, 107, "d"], pied2: -30, b: [60, 48, "b"], o: [["fil", 8, 42, "m"], ["poignee", "m"]] }, { h: [50, 68], t: 82, j: [58, CHEVILLE, "d"], j2: [37, 107, "d"], pied2: -30, b: { a: -2, l: 31, v: "b" }, o: [["fil", 8, 42, "m"], ["poignee", "m"]] }] },
    "pec-deck": { fond: [["trait", 42, 90, 70, 90, 4], ["trait", 56, 90, 56, 112, 2.4]], poses: [{ f: [56, 84], j: [9, CHEVILLE], b: [23, 40, "b"], o: [["trait", 82, 32, 82, 58, 2.4], ["trait", 30, 32, 30, 58, 2.4]] }, { f: [56, 84], j: [9, CHEVILLE], b: [4, 44, "b"], o: [["trait", 63, 32, 63, 50, 2.4], ["trait", 49, 32, 49, 50, 2.4]] }] },
    "pompes-genoux": { poses: [{ h: [50.9, 96.6], t: 36.3, j: [19.7, 93.6, "b"], pied: 150, b: [76, 110, "g"] }, { h: [54.6, 104.9], t: 11, j: [19.7, 93.6, "b"], pied: 150, b: [78, 110, "g"] }] },
    "pompes-inclinees": { fond: [["banc", 66, 104, 83]], poses: [{ h: [52.7, 71.6], t: 50.5, j: [26, 104, "b"], pied: -80, b: [76, 80, "g"] }, { h: [60.4, 80], t: 35, j: [26, 104, "b"], pied: -80, b: [77, 80, "g"] }] },
    "pompes-declinees": { fond: [["banc", 4, 30, 86]], poses: [{ h: [58, 78], t: -3, n: 8, j: [16, 76, "b"], pied: -80, b: [87, 110, "g"] }, { h: [55.7, 89], t: -19, n: 20, j: [16, 76, "b"], pied: -80, b: [80, 110, "g"] }] },
    "pompes-mur": { fond: [["mur", 98]], poses: [{ h: [55.7, 69], t: 68, j: [40, 108, "b"], pied: -8, b: [95, 45, "b"] }, { h: [62.8, 72.7], t: 57, j: [40, 108, "b"], pied: -20, b: [95, 45, "b"] }] },
    "developpe-assis": { fond: [["banc", 26, 60, 90], ["trait", 32, 89, 29, 50]], poses: [{ h: [44, 84], t: 93, j: [64, CHEVILLE, "h"], b: [53, 54, "b"], o: [["haltere", "m"]] }, { h: [44, 84], t: 93, j: [64, CHEVILLE, "h"], b: { a: 88, l: 31, v: "d" }, o: [["haltere", "m"]] }] },
    "elevations-cable": { poses: [{ ...FACE, b: [15, 69], o: [["fil", 56, 111, "m"], ["fil", 56, 111, "n"], ["poignee", "m"], ["poignee", "n"]] }, { ...FACE, b: [38, 37, "b"], o: [["fil", 56, 111, "m"], ["fil", 56, 111, "n"], ["poignee", "m"], ["poignee", "n"]] }] },
    "ecartement-elastique": { poses: [{ ...FACE, b: [9, 47], o: [["fil", "n", "m"]] }, { ...FACE, b: [38, 40, "b"], o: [["fil", "n", "m"]] }] },
    "rotation-externe": { fond: [["poulie", 6, 56]], poses: [{ ...FACE, b: [-5, 57, "b"], bg: [9, 63], o: [["fil", 6, 56, "m"], ["poignee", "m"]] }, { ...FACE, b: [24, 54, "b"], bg: [9, 63], o: [["fil", 6, 56, "m"], ["poignee", "m"]] }] },
    "rotation-interne": { fond: [["poulie", 106, 56]], poses: [{ ...FACE, b: [24, 54, "b"], bg: [9, 63], o: [["fil", 106, 56, "m"], ["poignee", "m"]] }, { ...FACE, b: [-5, 57, "b"], bg: [9, 63], o: [["fil", 106, 56, "m"], ["poignee", "m"]] }] },
    "developpe-couche": { fond: [BANC], poses: [{ ...COUCHE, b: { a: 90, l: 31, v: "d" }, o: [["barre", "m"]] }, { ...COUCHE, b: [42, 71, "b"], o: [["barre", "m"]] }] },
    "developpe-decline": { fond: [["trait", 68, 81, 20, 98.5, 3.6], ["trait", 64, 83, 64, 112, 2], ["trait", 26, 97, 26, 112, 2]], poses: [{ h: [62, 78], t: 200, n: -14, j: [90, 97, "h"], pied: 10, b: { a: 90, l: 31, v: "d" }, o: [["barre", "m"]] }, { h: [62, 78], t: 200, n: -14, j: [90, 97, "h"], pied: 10, b: [48, 74, "b"], o: [["barre", "m"]] }] },
    "developpe-incline": { fond: [["trait", 60, 97, 34, 66, 3.6], ["trait", 58, 97, 74, 97, 3.6], ["trait", 64, 97, 64, 112, 2], ["trait", 45, 80, 36, 112, 2]], poses: [{ h: [63, 91], t: 130, j: [86, CHEVILLE, "h"], b: { a: 88, l: 31, v: "d" }, o: [["haltere", "m"]] }, { h: [63, 91], t: 130, j: [86, CHEVILLE, "h"], b: [58, 58, "b"], o: [["haltere", "m"]] }] },
    "ecarte-couche": { dessus: true, fond: [["tapis", 47, 65, 24, 82]], poses: [{ ...FACE, j: [12, 108], b: [7, 50], o: [["haltere", "m"], ["haltere", "n"]] }, { ...FACE, j: [12, 108], b: [37, 38, "b"], o: [["haltere", "m"], ["haltere", "n"]] }] },
    ecarte: { fond: [["poulie", 5, 26], ["poulie", 107, 26]], poses: [{ ...FACE, b: [36, 34, "b"], o: [["fil", 107, 26, "m"], ["fil", 5, 26, "n"]] }, { ...FACE, b: [3, 56], o: [["fil", 107, 26, "m"], ["fil", 5, 26, "n"]] }] },
    pompes: { poses: [{ ...PLANCHE, b: [84, 110, "g"] }, { h: [57.8, 101], t: 5, j: [16, 104, "b"], pied: -80, b: [82, 110, "g"] }] },
    dips: { fond: [["trait", 42, 64, 92, 64], ["trait", 86, 64, 86, 112, 2.4]], poses: [{ h: [58, 59], t: 90, j: [44, 94, "d"], pied: -120, b: [58, 62, "g"] }, { h: [50, 76], t: 72, j: [34, 105, "d"], pied: -150, b: [58, 62, "g"] }] },
    "dips-banc": { fond: [["banc", 10, 42, 84]], poses: [{ h: [50, 78], t: 95, j: [80, 107, "h"], pied: 60, b: [41, 81, "g"] }, { h: [50, 96], t: 98, j: [80, 107, "h"], pied: 60, b: [41, 81, "g"] }] },
    "developpe-militaire": { poses: [{ ...DEBOUT, b: [59, 38, "b"], o: [["barre", "m"]] }, { ...DEBOUT, b: { a: 88, l: 31, v: "d" }, o: [["barre", "m"]] }] },
    "elevations-laterales": { poses: [{ ...FACE, b: [15, 69], o: [["haltere", "m"], ["haltere", "n"]] }, { ...FACE, b: [38, 37, "b"], o: [["haltere", "m"], ["haltere", "n"]] }] },
    "elevations-frontales": { poses: [{ ...DEBOUT, b: { a: -84, l: 31, v: "g" }, o: [["haltere", "m"]] }, { ...DEBOUT, b: { a: 2, l: 31, v: "b" }, o: [["haltere", "m"]] }] },
    oiseau: { poses: [{ h: [36, 70], t: 18, j: [48, CHEVILLE, "d"], b: { a: -90, l: 31, v: "g" }, o: [["haltere", "m"]] }, { h: [36, 70], t: 18, j: [48, CHEVILLE, "d"], b: { a: 116, l: 29, v: "g" }, b2: { a: 70, l: 29, v: "d" }, o: [["haltere", "m"], ["haltere", "n"]] }] },
    haussement: { poses: [{ ...FACE, b: [15, 69], o: [["barreFace", 12, 100, 69]] }, { ...FACE, s: 7, b: [15, 62], o: [["barreFace", 12, 100, 62]] }] },
    "tirage-menton": { poses: [{ ...FACE, b: [8, 69], o: [["barreFace", 12, 100, 69]] }, { ...FACE, b: [7, 43, "h"], o: [["barreFace", 12, 100, 43]] }] },
    "pompes-piquees": { poses: [{ h: [50, 69], t: -50, j: [26, 104, "b"], pied: -75, b: [91, 110, "g"] }, { h: [55, 74], t: -55, n: 10, j: [26, 104, "b"], pied: -75, b: [88, 110, "h"] }] },
    handstand: { poses: [{ h: [56, 51], t: -90, n: 0, j: [56, 9, "d"], pied: 80, b: [56, 110, "d"] }] },
    "pompes-verticales": { fond: [["mur", 26]], poses: [{ h: [40, 52], t: -84, n: 6, j: [33, 10.6, "d"], pied: 80, b: [46, 110, "d"] }, { h: [40, 65], t: -84, n: 25, j: [33, 23.6, "d"], pied: 80, b: [50, 110, "g"] }] },

    /* Tirer */
    tractions: { fond: [["portique", 14, 98, 4]], poses: [{ f: [56, 60], b: [20, 4], j: [5, 101.9] }, { f: [56, 37], b: [21, 4, "b"], j: [5, 78] }] },
    "tractions-serrees": { fond: [["potence", 50, 6, 100]], poses: [{ h: [50, 65], t: 90, j: [44, 103, "d"], pied: -60, b: [50, 6, "d"], o: [["poignee", 50, 6]] }, { h: [44, 44], t: 86, j: [36, 82, "d"], pied: -60, b: [50, 6, "b"], o: [["poignee", 50, 6]] }] },
    suspension: { fond: [["portique", 14, 98, 4]], poses: [{ f: [56, 62], b: [12, 4], j: [5, 103.9] }] },
    "muscle-up": { fond: [["potence", 60, 39, 100]], poses: [{ h: [46, 74], t: 88, j: [36, 105, "d"], pied: -110, b: [60, 39, "b"], o: [["poignee", 60, 39]] }, { h: [55, 39], t: 86, j: [51, 80, "d"], pied: -70, b: [60, 39, "g"], o: [["poignee", 60, 39]] }] },
    "tirage-vertical": { fond: [["banc", 30, 62, 90], ["potence", 58, -4, 102]], poses: [{ h: [46, 84], t: 96, j: [68, CHEVILLE, "h"], b: [53, 27, "d"], o: [["fil", 58, -4, "m"], ["poignee", "m"]] }, { h: [46, 84], t: 104, j: [68, CHEVILLE, "h"], b: [54, 54, "b"], o: [["fil", 58, -4, "m"], ["poignee", "m"]] }] },
    "tirage-horizontal": { fond: [["banc", 16, 50, 94], ["poulie", 104, 72], ["trait", 82, 80, 82, 102]], poses: [{ h: [34, 88], t: 74, j: [74, 93, "h"], pied: 75, b: [71, 68, "b"], o: [["fil", 104, 72, "m"], ["poignee", "m"]] }, { h: [34, 88], t: 98, j: [74, 93, "h"], pied: 75, b: [43, 73, "g"], o: [["fil", 104, 72, "m"], ["poignee", "m"]] }] },
    rowing: { poses: [{ h: [35, 71], t: 28, j: [47, CHEVILLE, "d"], b: { a: -90, l: 31, v: "g" }, o: [["barre", "m"]] }, { h: [35, 71], t: 28, j: [47, CHEVILLE, "d"], b: [52, 72, "g"], o: [["barre", "m"]] }] },
    "rowing-un-bras": { fond: [["banc", 50, 104, 86]], poses: [{ h: [40, 68], t: 12, j: [34, CHEVILLE, "d"], b2: [78, 84, "d"], b: { a: -92, l: 31, v: "g" }, o: [["haltere", "m"]] }, { h: [40, 68], t: 12, j: [34, CHEVILLE, "d"], b2: [78, 84, "d"], b: [54, 74, "g"], o: [["haltere", "m"]] }] },
    "rowing-inverse": { fond: [["potence", 36, 60, 12]], poses: [{ h: [61.4, 97.3], t: 165, j: [102, 108, "h"], pied: 75, b: [36, 60, "d"], o: [["poignee", 36, 60]] }, { h: [66, 86.2], t: 149, j: [102, 108, "h"], pied: 65, b: [36, 60, "b"], o: [["poignee", 36, 60]] }] },
    "face-pull": { fond: [["poulie", 104, 26]], poses: [{ h: [42, 67.8], t: 92, j: [50, CHEVILLE, "d"], j2: [32, 108, "d"], b: { a: 4, l: 31, v: "b" }, o: [["fil", 104, 26, "m"], ["poignee", "m"]] }, { h: [42, 67.8], t: 96, j: [50, CHEVILLE, "d"], j2: [32, 108, "d"], b: [51, 31, "h"], o: [["fil", 104, 26, "m"], ["poignee", "m"]] }] },
    "tirage-debout": { fond: [["poulie", 104, 58]], poses: [{ h: [42, 67.8], t: 86, j: [50, CHEVILLE, "d"], j2: [32, 108, "d"], b: { a: -22, l: 31, v: "b" }, o: [["fil", 104, 58, "m"], ["poignee", "m"]] }, { h: [42, 67.8], t: 92, j: [50, CHEVILLE, "d"], j2: [32, 108, "d"], b: [50, 57, "g"], o: [["fil", 104, 58, "m"], ["poignee", "m"]] }] },
    "tirage-bras-tendus": { fond: [["poulie", 100, 8]], poses: [{ h: [42, 67.8], t: 74, j: [50, CHEVILLE, "d"], b: { a: 24, l: 31, v: "b" }, o: [["fil", 100, 8, "m"], ["poignee", "m"]] }, { h: [42, 67.8], t: 80, j: [50, CHEVILLE, "d"], b: { a: -78, l: 31, v: "g" }, o: [["fil", 100, 8, "m"], ["poignee", "m"]] }] },
    "pull-over": { fond: [["banc", 32, 86, 90]], poses: [{ h: [76, 84], t: 180, n: -18, j: [94, CHEVILLE, "h"], b: { a: 88, l: 31, v: "d" }, o: [["haltere", "m"]] }, { h: [76, 84], t: 180, n: -18, j: [94, CHEVILLE, "h"], b: { a: 152, l: 30, v: "h" }, o: [["haltere", "m"]] }] },
    "front-lever": { fond: [["potence", 38, 42, 12]], poses: [{ h: [60, 70], t: 180, n: -12, j: [102, 70, "h"], pied: 8, b: [38, 42, "d"], o: [["poignee", 38, 42]] }] },
    "planche-tendue": { poses: [{ h: [52.9, 80], t: 2, n: 8, j: [11, 80, "b"], pied: 180, b: [72, 109, "g"] }] },
    "front-lever-groupe": { fond: [["potence", 38, 42, 12]], poses: [{ h: [66, 71], t: 180, n: -12, j: [74, 58, "g"], pied: 20, b: [38, 42, "d"], o: [["poignee", 38, 42]] }] },
    "planche-groupee": { poses: [{ h: [44, 82], t: 4, n: 10, j: [38, 95, "d"], pied: 180, b: [69, 110, "g"] }] },

    /* Bras */
    "curl-poulie": { fond: [["poulie", 98, 106]], poses: [{ ...DEBOUT, b: { a: -78, l: 31, v: "g" }, o: [["fil", 98, 106, "m"], ["poignee", "m"]] }, { ...DEBOUT, b: [59, 41, "b"], o: [["fil", 98, 106, "m"], ["poignee", "m"]] }] },
    "curl-incline": { fond: [["trait", 60, 97, 34, 66, 3.6], ["trait", 58, 97, 74, 97, 3.6], ["trait", 64, 97, 64, 112, 2]], poses: [{ h: [63, 91], t: 130, j: [86, CHEVILLE, "h"], b: { a: -90, l: 31, v: "g" }, o: [["haltere", "m"]] }, { h: [63, 91], t: 130, j: [86, CHEVILLE, "h"], b: [54, 67, "b"], o: [["haltere", "m"]] }] },
    "curl-concentre": { fond: [["banc", 20, 50, 90]], poses: [{ h: [36, 84], t: 50, j: [57, CHEVILLE, "h"], b: { a: -86, l: 31, v: "g" }, o: [["haltere", "m"]] }, { h: [36, 84], t: 50, j: [57, CHEVILLE, "h"], b: [65, 66, "b"], o: [["haltere", "m"]] }] },
    curl: { poses: [{ ...DEBOUT, b: { a: -84, l: 31, v: "g" }, o: [["haltere", "m"]] }, { ...DEBOUT, b: [58, 40, "b"], o: [["haltere", "m"]] }] },
    "curl-pupitre": { fond: [["banc", 22, 46, 90], ["trait", 48, 60, 72, 80], ["trait", 62, 72, 62, 112, 2.4]], poses: [{ h: [36, 84], t: 78, j: [52, CHEVILLE, "d"], b: { a: -36, l: 31, v: "b" }, o: [["haltere", "m"]] }, { h: [36, 84], t: 78, j: [52, CHEVILLE, "d"], b: [57, 50, "b"], o: [["haltere", "m"]] }] },
    "extension-poulie": { fond: [["potence", 66, -4, 100]], poses: [{ ...DEBOUT, t: 86, b: [65, 47, "b"], o: [["fil", 66, -4, "m"], ["poignee", "m"]] }, { ...DEBOUT, t: 86, b: { a: -80, l: 31, v: "g" }, o: [["fil", 66, -4, "m"], ["poignee", "m"]] }] },
    "extension-tete": { poses: [{ ...DEBOUT, b: [38, 30, "h"], o: [["haltere", "m"]] }, { ...DEBOUT, b: { a: 86, l: 31, v: "h" }, o: [["haltere", "m"]] }] },
    "extension-couchee": { fond: [["banc", 26, 80, 90]], poses: [{ h: [70, 84], t: 180, n: -18, j: [90, CHEVILLE, "h"], b: [26, 66, "h"], o: [["barre", "m"]] }, { h: [70, 84], t: 180, n: -18, j: [90, CHEVILLE, "h"], b: { a: 94, l: 31, v: "d" }, o: [["barre", "m"]] }] },
    "extension-arriere": { poses: [{ h: [36, 71], t: 20, j: [48, CHEVILLE, "d"], b: [54, 74, "g"], o: [["haltere", "m"]] }, { h: [36, 71], t: 20, j: [48, CHEVILLE, "d"], b: { a: 190, l: 31, v: "b" }, o: [["haltere", "m"]] }] },
    poignets: { fond: [["banc", 18, 50, 90]], poses: [{ h: [34, 84], t: 66, j: [54, CHEVILLE, "d"], b: [63, 83, "g"], o: [["haltere", "m"]] }, { h: [34, 84], t: 66, j: [54, CHEVILLE, "d"], b: [65, 74, "b"], o: [["haltere", "m"]] }] },

    /* Tronc */
    planche: { poses: [{ h: [55.6, 97.8], t: 8.5, j: [14, 104, "b"], pied: -80, b: [99, 109, "g"] }] },
    "planche-haute": { poses: [{ ...PLANCHE, b: [83, 110, "g"] }] },
    "planche-laterale": { poses: [{ h: [54.6, 96.5], t: 16, j: [14, 108, "b"], pied: 20, b2: [84, 110, "d"], b: { a: 92, l: 31, v: "d" } }] },
    crunch: { poses: [{ ...AU_SOL, j: [88, CHEVILLE, "h"], b: [60, 100, "h"] }, { ...AU_SOL, t: 148, n: 12, j: [88, CHEVILLE, "h"], b: [68, 88, "b"] }] },
    "releve-de-buste": { poses: [{ ...AU_SOL, j: [88, CHEVILLE, "h"], b: { a: 172, l: 24, v: "h" } }, { ...AU_SOL, t: 98, n: -8, j: [88, CHEVILLE, "h"], b: { a: -8, l: 30, v: "b" } }] },
    "releve-suspendu": { fond: [["potence", 42, 4, 8], ["poignee", 42, 4]], poses: [{ h: [42, 63], t: 90, j: [42, 105, "d"], pied: -60, b: [42, 4, "d"] }, { h: [44, 62], t: 96, j: [85, 58, "h"], pied: 60, b: [42, 4, "d"] }] },
    "releve-couche": { poses: [{ ...AU_SOL, j: [103, 102, "h"], pied: 60, b: A_PLAT }, { ...AU_SOL, j: [66, 66.2, "d"], pied: 45, b: A_PLAT }] },
    rotation: { poses: [{ h: [44, 106], t: 118, j: [80, 100, "h"], pied: 30, b: [56, 76, "b"], o: [["ballon", 59, 74]] }, { h: [44, 106], t: 118, j: [80, 100, "h"], pied: 30, b: [36, 104, "g"], o: [["ballon", 34, 105]] }] },
    "l-sit": { fond: [["trait", 36, 94, 62, 94], ["trait", 40, 94, 40, 112, 2], ["trait", 58, 94, 58, 112, 2]], poses: [{ h: [46, 89], t: 86, j: [88, 86, "h"], pied: 20, b: [49, 92, "g"] }] },
    superman: { poses: [{ h: [52, 108], t: 0, n: 15, j: [10, 108, "b"], pied: 180, b: [111, 108, "h"] }, { h: [52, 108], t: 20, j: [12, 96, "b"], pied: 165, b: { a: 24, l: 31, v: "h" } }] },
    "banc-lombaire": { fond: [["trait", 54, 74, 66, 64, 4], ["trait", 62, 70, 62, 112, 2.4], ["trait", 20, 110, 62, 110, 2.4], ["trait", 24, 92, 24, 110, 2.4]], poses: [{ h: [56, 64], t: -55, j: [26, 93, "b"], pied: -60, b: [66, 82, "g"] }, { h: [56, 64], t: 44, j: [26, 93, "b"], pied: -60, b: [82, 54, "b"] }] },
    roue: { poses: [{ h: [31, 88], t: 10, j: [7, 108, "b"], pied: 125, b: [68, 105, "g"], o: [["roue", 68, 105]] }, { h: [46, 99], t: 2, j: [7, 108, "b"], pied: 125, b: [103, 105, "b"], o: [["roue", 103, 105]] }] },
    grimpeur: { poses: [{ ...PLANCHE, j2: [16, 104, "b"], pied2: -80, j: [52, 105, "d"], pied: -60, b: [83, 110, "g"] }, { ...PLANCHE, j2: [52, 105, "d"], pied2: -60, b: [83, 110, "g"] }] },
    "rotation-poulie": { fond: [["poulie", 104, 10]], poses: [{ f: [50, 67], j: [12, CHEVILLE], b: [18, 24, "h"], bg: [-18, 24, "h"], o: [["fil", 104, 10, "m"], ["poignee", "m"]] }, { f: [50, 67], j: [12, CHEVILLE], b: [-13, 61, "b"], bg: [13, 61, "b"], o: [["fil", 104, 10, "m"], ["poignee", "m"]] }] },
    "anti-rotation": { fond: [["poulie", 104, 44]], poses: [{ f: [46, 67], j: [10, CHEVILLE], b: [2, 46, "b"], bg: [-2, 46, "b"], o: [["fil", 104, 44, "m"], ["poignee", "m"]] }] },
    "oiseau-chien": { poses: [{ ...PATTES, b: [80, 109, "g"] }, { ...PATTES, b: [80, 109, "g"], b2: { a: 10, l: 29, v: "b" }, j2: [31, 109, "d"], pied2: 180, j: [11, 80, "b"], pied: 185 }] },
    "insecte-mort": { poses: [{ ...AU_SOL, j: [84, 87, "h"], pied: 60, b: { a: 90, l: 31, v: "d" } }, { ...AU_SOL, j2: [84, 87, "h"], pied2: 60, j: [103, 102, "h"], pied: 60, b2: { a: 90, l: 31, v: "d" }, b: { a: 162, l: 30, v: "h" } }] },
    creux: { poses: [{ h: [54, 107], t: 162, n: -5, j: [94, 95, "h"], pied: 25, b: [55, 90, "b"] }] },
    "flexion-laterale": { poses: [{ ...FACE, b: [15, 69], bg: [9, 63], o: [["haltere", "m"]] }, { ...FACE, f: [56, 69], t: 68, b: [26, 73], bg: [10, 63], o: [["haltere", "m"]] }] },
    "crunch-poulie": { fond: [["poulie", 98, 4]], poses: [{ h: [36, 88], t: 72, j: [15, 109, "d"], pied: 180, b: [54, 54, "b"], o: [["fil", 98, 4, "m"], ["poignee", "m"]] }, { h: [33, 88.3], t: 12, n: -30, j: [15, 109, "d"], pied: 180, b: [72, 88, "b"], o: [["fil", 98, 4, "m"], ["poignee", "m"]] }] },
    "crunch-machine": { fond: [["banc", 24, 58, 90], ["trait", 30, 89, 27, 48]], poses: [{ h: [42, 84], t: 95, j: [62, CHEVILLE, "h"], b: [50, 48, "b"], o: [["poignee", "m"]] }, { h: [42, 84], t: 52, n: -20, j: [62, CHEVILLE, "h"], b: [69, 58, "b"], o: [["poignee", "m"]] }] },
    "chaise-romaine": { fond: [["trait", 30, 20, 30, 112, 3.6], ["trait", 30, 57, 58, 57, 3.6]], poses: [{ h: [39, 67], t: 90, j: [41, 105, "d"], pied: -60, b: [54, 53, "b"] }, { h: [39, 67], t: 90, j: [58, 82, "h"], pied: -20, b: [54, 53, "b"] }] },
    "crunch-inverse": { poses: [{ ...AU_SOL, j: [84, 87, "h"], pied: 60, b: A_PLAT }, { h: [60, 103], t: 170, n: -10, j: [58, 80, "g"], pied: 60, b: A_PLAT }] },
    "crunch-velo": { poses: [{ ...AU_SOL, t: 152, n: 5, j: [103, 100, "h"], pied: 40, j2: [68, 86, "g"], pied2: 30, b: [33, 86, "g"] }, { ...AU_SOL, t: 152, n: 5, j2: [103, 100, "h"], pied2: 40, j: [68, 86, "g"], pied: 30, b: [33, 86, "g"] }] },
    "touches-pieds": { poses: [{ ...AU_SOL, j: [103, 102, "h"], pied: 60, b: { a: 172, l: 28, v: "h" } }, { ...AU_SOL, t: 140, n: 5, j: [76, 68.4, "d"], pied: 45, b: [64, 74, "h"] }] },
    "genoux-suspendu": { fond: [["potence", 42, 4, 8], ["poignee", 42, 4]], poses: [{ h: [42, 63], t: 90, j: [42, 105, "d"], pied: -60, b: [42, 4, "d"] }, { h: [43, 62.5], t: 93, j: [61, 73, "h"], pied: -20, b: [42, 4, "d"] }] },
    bateau: { poses: [{ h: [46, 107], t: 126, j: [82, 86, "h"], pied: 40, b: { a: -14, l: 31, v: "b" } }] },
    "rotation-poulie-basse": { fond: [["poulie", 104, 104]], poses: [{ f: [50, 67], j: [12, CHEVILLE], b: [12, 61, "b"], bg: [-12, 61, "b"], o: [["fil", 104, 104, "m"], ["poignee", "m"]] }, { f: [50, 67], j: [12, CHEVILLE], b: [-18, 24, "h"], bg: [18, 24, "h"], o: [["fil", 104, 104, "m"], ["poignee", "m"]] }] },

    /* Corps entier */
    "tenue-debout": { poses: [{ ...DEBOUT, b: BAS, o: [["kettlebell", "m"]] }] },
    "portage-devant": { poses: [{ h: [50, 70], t: 90, j: [65, CHEVILLE, "d"], j2: [34, 105, "d"], pied2: -60, b: [61, 52, "b"], o: [["ballon", 61, 50, 8]] }, { h: [54, 70], t: 90, j: [38, 105, "d"], pied: -60, j2: [69, CHEVILLE, "d"], pied2: -8, b: [65, 52, "b"], o: [["ballon", 65, 50, 8]] }] },
    "traineau-tirer": { fond: [["trait", 82, 110, 108, 110, 4], ["trait", 95, 92, 95, 108, 8]], poses: [{ h: [38, 74], t: 108, j: [54, CHEVILLE, "d"], j2: [24, 107, "d"], pied2: -30, b: { a: -22, l: 31, v: "b" }, o: [["fil", 84, 108, "m"], ["poignee", "m"]] }, { h: [38, 74], t: 108, j: [24, 107, "d"], pied: -30, j2: [54, CHEVILLE, "d"], pied2: -8, b: { a: -22, l: 31, v: "b" }, o: [["fil", 84, 108, "m"], ["poignee", "m"]] }] },
    burpee: { poses: [{ ...PLANCHE, b: [84, 110, "g"] }, { h: [54, 53], t: 90, j: [46, 93, "d"], pied: -70, b: { a: 84, l: 31, v: "d" } }] },
    saut: { poses: [{ h: [36, 82], t: 58, j: [48, CHEVILLE, "d"], b: { a: -150, l: 29, v: "g" } }, { h: [54, 53], t: 88, j: [46, 93, "d"], pied: -70, b: { a: 60, l: 31, v: "d" } }] },
    "saut-caisse": { fond: [["caisse", 64, 106, 86]], poses: [{ h: [22, 82], t: 56, j: [34, CHEVILLE, "d"], b: { a: -150, l: 28, v: "g" } }, { h: [72, 62], t: 64, j: [82, 83, "d"], b: { a: -8, l: 20, v: "b" } }] },
    "sauts-ecartes": { poses: [{ ...FACE, j: [5, CHEVILLE], b: [13, 69] }, { ...FACE, f: [56, 69], j: [25, 105], b: [17, 13] }] },
    "corde-a-sauter": { poses: [{ ...FACE, f: [56, 68], j: [5, CHEVILLE], b: [24, 62, "b"], o: [["corde", "n", "m", -7]] }, { ...FACE, f: [56, 60], j: [5, 100], b: [24, 56, "b"], o: [["corde", "n", "m", 109]] }] },
    epaule: { poses: [{ h: [34, 86], t: 30, j: PIED, b: [57, 102, "g"], o: [["barre", "m"]] }, { ...DEBOUT, b: [57, 38, "d"], o: [["barre", 57, 37]] }] },
    arrache: { poses: [{ h: [34, 86], t: 30, j: PIED, b: [57, 102, "g"], o: [["barre", "m"]] }, { h: [38, 92], t: 76, j: [48, CHEVILLE, "d"], b: { a: 88, l: 31, v: "d" }, o: [["barre", "m"]] }] },
    jete: { poses: [{ h: [48, 72], t: 90, j: PIED, b: [57, 43, "d"], o: [["barre", 57, 42]] }, { h: [50, 75], t: 90, j: [71, CHEVILLE, "d"], j2: [22, 105, "b"], pied2: -65, b: { a: 88, l: 31, v: "d" }, o: [["barre", "m"]] }] },
    propulseur: { poses: [{ h: [35, 89], t: 70, j: PIED, b: [54, 63, "d"], o: [["barre", 54, 62]] }, { ...DEBOUT, b: { a: 88, l: 31, v: "d" }, o: [["barre", "m"]] }] },
    "lancer-mur": { fond: [["mur", 104]], poses: [{ h: [35, 89], t: 70, j: PIED, b: [57, 68, "b"], o: [["ballon", 61, 66]] }, { ...DEBOUT, b: { a: 66, l: 31, v: "d" }, o: [["ballon", 67, 5]] }] },
    "lancer-sol": { poses: [{ ...DEBOUT, b: { a: 84, l: 31, v: "d" }, o: [["ballon", 54, 1]] }, { h: [34, 80], t: 30, j: [46, CHEVILLE, "d"], b: [66, 94, "g"], o: [["ballon", 69, 104]] }] },
    portage: { poses: [{ h: [50, 70], t: 88, j: [65, CHEVILLE, "d"], j2: [34, 105, "d"], pied2: -60, b: BAS, o: [["kettlebell", "m"]] }, { h: [54, 70], t: 88, j: [38, 105, "d"], pied: -60, j2: [69, CHEVILLE, "d"], pied2: -8, b: BAS, o: [["kettlebell", "m"]] }] },
    "portage-haut": { poses: [{ h: [50, 70], t: 89, j: [65, CHEVILLE, "d"], j2: [34, 105, "d"], pied2: -60, b: { a: 89, l: 31, v: "d" }, o: [["haltere", "m"]] }] },
    traineau: { fond: [["trait", 84, 48, 84, 108], ["trait", 78, 110, 108, 110, 4], ["trait", 96, 92, 96, 108, 8]], poses: [{ h: [36, 74], t: 32, j: [12, 106, "d"], pied: -50, j2: [44, 108, "d"], pied2: -8, b: [83, 64, "b"] }, { h: [36, 74], t: 32, j: [44, 108, "d"], pied: -8, j2: [12, 106, "d"], pied2: -50, b: [83, 64, "b"] }] },
    cordes: { poses: [{ h: [30, 80], t: 72, j: [40, CHEVILLE, "d"], b: [66, 42, "b"], b2: [62, 74, "b"], o: [["vague", "m", 108, 109, 14], ["vague", "n", 108, 109, -10]] }, { h: [30, 80], t: 72, j: [40, CHEVILLE, "d"], b: [62, 74, "b"], b2: [66, 42, "b"], o: [["vague", "m", 108, 109, -10], ["vague", "n", 108, 109, 14]] }] },
    "releve-turc": { poses: [{ ...AU_SOL, j: [88, CHEVILLE, "h"], j2: [103, 107, "h"], pied2: 60, b: { a: 90, l: 31, v: "d" }, o: [["kettlebell", "m", -20]] }, { h: [50, 88], t: 90, j: [71, CHEVILLE, "d"], j2: [20, 109, "b"], pied2: 180, b: { a: 90, l: 31, v: "d" }, o: [["kettlebell", "m", -20]] }] },
    ours: { poses: [{ h: [44, 82], t: 3, j: [40, 105, "d"], pied: -60, j2: [26, 106, "d"], pied2: -60, b: [70, 110, "g"], b2: [81, 109, "g"] }, { h: [46, 82], t: 3, j: [28, 106, "d"], pied: -60, j2: [42, 105, "d"], pied2: -60, b: [83, 109, "g"], b2: [72, 110, "g"] }] },
    foulee: { poses: [{ h: [48, 66], t: 82, j: [58, 88, "d"], pied: 10, j2: [36, 106, "d"], pied2: -60, b: { a: -130, l: 24, v: "g" }, b2: { a: -20, l: 22, v: "b" } }, { h: [54, 66], t: 82, j: [42, 106, "d"], pied: -60, j2: [64, 88, "d"], pied2: 10, b: { a: -20, l: 22, v: "b" }, b2: { a: -130, l: 24, v: "g" } }] },

    /* Mobilité et étirements */
    "flexion-avant": { poses: [{ h: [44, 67], t: -42, n: -20, j: [48, CHEVILLE, "d"], b: [64, 110, "g"] }] },
    "assis-jambes-tendues": { poses: [{ h: [32, 106], t: 38, n: -5, j: [74, 107, "h"], pied: 75, b: [80, 101, "h"] }] },
    "fente-basse": { poses: [{ h: [46, 88], t: 92, j: [67, CHEVILLE, "d"], j2: [15, 109, "b"], pied2: 180, b: [64, 85, "b"] }] },
    pigeon: { poses: [{ h: [52, 100], t: 76, j: [62, 109, "d"], pied: 0, j2: [11.5, 107, "b"], pied2: 180, b: [74, 98, "g"] }] },
    papillon: { poses: [{ f: [56, 104], j: [4, 108, "ext"], b: [5, 104] }] },
    "chat-vache": { poses: [{ ...PATTES, c: 6, n: -50, b: [80, 109, "g"] }, { ...PATTES, c: -5, n: 45, b: [80, 109, "g"] }] },
    enfant: { poses: [{ h: [22, 91], t: -22, n: -1, j: [11, 109, "d"], pied: 180, b: [78, 108, "h"] }] },
    cobra: { poses: [{ h: [54, 107], t: 52, c: -3, n: 12, j: [12, 108, "b"], pied: 180, b: [78, 110, "g"] }] },
    "chien-tete-en-bas": { poses: [{ h: [48, 72], t: -40, n: -5, j: [24, 106, "b"], pied: -35, b: [93, 110, "h"] }] },
    "rotation-dos": { poses: [{ ...PATTES, b2: [80, 109, "g"], b: [66, 105, "g"] }, { ...PATTES, n: 20, b2: [80, 109, "g"], b: { a: 90, l: 31, v: "d" } }] },
    "etirement-cuisse": { poses: [{ ...DEBOUT, j2: PIED, pied2: -8, j: [37, 70, "b"], pied: 150, b: [38, 67, "g"] }] },
    "etirement-mollet": { fond: [["mur", 98]], poses: [{ h: [54, 69], t: 72, j: [66, CHEVILLE, "d"], j2: [38, 107.5, "d"], pied2: -8, b: [94, 46, "b"] }] },
    "etirement-epaule": { poses: [{ ...FACE, b: [-24, 42, "h"], bg: [3, 45, "b"] }] },
    "etirement-poitrine": { fond: [["trait", 28, 0, 28, 112], ["trait", 84, 0, 84, 112]], poses: [{ ...FACE, b: [25, 24, "b"] }] },
    "etirement-lateral": { poses: [{ ...FACE, f: [56, 69], t: 66, b: [8, 68], bg: [-21, 14.5, "h"] }] },
    "etirement-triceps": { poses: [{ ...FACE, b: [2, 32, "h"], bg: [-16, 22, "h"] }] },
    "genou-poitrine": { poses: [{ ...AU_SOL, j2: [103, 107, "h"], pied2: 60, j: [56, 84, "h"], pied: 20, b: [48, 88, "h"] }] },
    "passage-epaules": { poses: [{ ...DEBOUT, b: { a: 10, l: 31, v: "b" }, o: [["poignee", "m"]] }, { ...DEBOUT, b: { a: 130, l: 31, v: "h" }, o: [["poignee", "m"]] }] },
    "cercles-bras": { poses: [{ ...FACE, b: [38, 39, "b"] }, { ...FACE, b: [28, 17] }] },
    "pont-complet": { poses: [{ h: [58, 78], t: 200, n: 55, j: [82, CHEVILLE, "h"], b: [20, 110, "g"] }] },
    "etirement-cou": { poses: [{ ...FACE, n: -34, b: [13, 69] }] },
    "etirement-avant-bras": { poses: [{ ...DEBOUT, b: { a: 2, l: 31, v: "b" }, b2: [77, 43, "b"] }] },
    "etirement-dos": { fond: [["banc", 80, 106, 72]], poses: [{ h: [34, 71], t: 9, n: -14, j: [42, CHEVILLE, "d"], b: [90, 69, "b"] }] },
    "jambe-levee": { poses: [{ ...AU_SOL, j2: [103, 107, "h"], pied2: 60, j: [69, 66.7, "d"], pied: 40, b: [56, 90, "h"], o: [["fil", "m", "c"]] }] },
    "fente-rotation": { poses: [{ h: [46, 90], t: 26, j: [70, CHEVILLE, "d"], j2: [8, 105, "b"], pied2: -75, b2: [72, 108.5, "d"], b: { a: 92, l: 31, v: "d" } }] },
    "torsion-couchee": { dessus: true, poses: [{ f: [50, 62], b: [38, 34], j: [30, 84, "h"], jg: [-28, 80, "h"] }] },
  };
  /* Le même geste avec un autre matériel, sans matériel, à l'envers, ou une seule de ses positions. */
  const avec = (nom, avant, apres) => ({ ...GESTES[nom], poses: GESTES[nom].poses.map((p) => ({ ...p, o: (p.o || []).map(([q, ...a]) => [q === avant ? apres : q, ...a]) })) });
  /** Le même geste avec un élastique, tenu sous les pieds. */
  const tendu = (nom, x = 50) => ({ poses: GESTES[nom].poses.map((p) => ({ ...p, o: [["fil", x, 111, "m"], ["poignee", "m"]] })) });
  const sans = (nom) => ({ ...GESTES[nom], poses: GESTES[nom].poses.map((p) => ({ ...p, o: [] })) });
  const envers = (nom) => ({ ...GESTES[nom], poses: [...GESTES[nom].poses].reverse() });
  const pose = (nom, k = 0) => ({ ...GESTES[nom], poses: [GESTES[nom].poses[k]] });
  GESTES["montee-libre"] = sans("montee");
  Object.assign(GESTES, {
    "fente-libre": sans("fente"), "fente-bulgare-libre": sans("fente-bulgare"), "mollets-libre": sans("mollets"), "hip-thrust-libre": sans("hip-thrust"),
    "charniere-halteres": avec("charniere", "barre", "haltere"), "rowing-halteres": avec("rowing", "barre", "haltere"),
    "developpe-couche-halteres": avec("developpe-couche", "barre", "haltere"), "developpe-incline-barre": avec("developpe-incline", "haltere", "barre"), "developpe-epaules": avec("developpe-militaire", "barre", "haltere"),
    "extension-couchee-halteres": avec("extension-couchee", "barre", "haltere"), "curl-barre": avec("curl", "haltere", "barre"), "propulseur-halteres": avec("propulseur", "barre", "haltere"),
    "epaule-halteres": avec("epaule", "barre", "haltere"), "arrache-halteres": avec("arrache", "barre", "haltere"), "jete-halteres": avec("jete", "barre", "haltere"),
    "developpe-decline-halteres": avec("developpe-decline", "barre", "haltere"), "developpe-sol-barre": avec("developpe-sol", "haltere", "barre"), "squat-avant": avec("squat-devant", "haltere", "barre"),
    "pull-over-barre": avec("pull-over", "haltere", "barre"), "curl-pupitre-barre": avec("curl-pupitre", "haltere", "barre"), "epaule-sac": avec("epaule", "barre", "ballon"),
    "elevations-machine": avec("elevations-laterales", "haltere", "poignee"), "developpe-assis-machine": avec("developpe-assis", "haltere", "poignee"), "rotation-libre": sans("rotation"),
    "developpe-elastique": tendu("developpe-militaire"), "rowing-elastique": tendu("rowing"), "curl-elastique": tendu("curl"),
    "squat-caisse": { ...GESTES.squat, fond: [["caisse", 10, 38, 93]] }, "saut-contrebas": envers("saut-caisse"), "descente-caisse": envers("montee-libre"),
    "tractions-descente": envers("tractions"), "tenue-haute": pose("tractions", 1), "handstand-mur": pose("pompes-verticales"), "ours-tenu": pose("ours"), "superman-tenu": pose("superman", 1), "etirement-adducteurs": pose("fente-laterale", 1),
    "pec-deck-inverse": envers("pec-deck"), "cuisses-fermer": envers("cuisses-ouvrir"),
    "pompes-hindoues": { poses: [...pose("chien-tete-en-bas").poses, ...pose("cobra").poses] }, "marche-mains": { poses: [...pose("flexion-avant").poses, ...pose("planche-haute").poses] },
    "push-press": { poses: [GESTES.jete.poses[0], GESTES["developpe-militaire"].poses[1]] }, "squat-arrache": { poses: [GESTES["developpe-militaire"].poses[1], GESTES.arrache.poses[1]] },
  });
  const existe = (nom) => Object.prototype.hasOwnProperty.call(GESTES, nom);

  /** Le dessin d'un geste : des lignes { x1, y1, x2, y2, e, o } et des cercles { x, y, r, e, plein, o }. e : l'épaisseur ; o : l'opacité.
      manque : la plus grande distance entre une main ou un pied demandés et l'endroit atteint, pour les essais. */
  function dessin(nom) {
    const g = existe(nom) ? GESTES[nom] : null;
    if (!g) return null;
    const poses = [], objets = { lignes: [], cercles: [] }, sol = [];
    let manque = 0;
    g.poses.forEach((p, k) => {
      const corps = new Trace(), choses = new Trace(), dx = k * CASE, pts = (p.f ? face : profil)(corps, p);
      // « m » : la main ; « n » : l'autre main ; « c », « d » : les chevilles ; « h » : la hanche ; « e » : l'épaule.
      for (const [quoi, ...a] of [...(g.fond || []), ...(p.o || [])]) OBJETS[quoi](choses, ...a.flatMap((v) => (typeof v === "string" ? pts[v] : [v])));
      const decaler = (t) => ({ lignes: t.lignes.map((l) => ({ ...l, x1: r2(l.x1 + dx), y1: r2(l.y1 + MARGE), x2: r2(l.x2 + dx), y2: r2(l.y2 + MARGE) })), cercles: t.cercles.map((c) => ({ ...c, x: r2(c.x + dx), y: r2(c.y + MARGE) })) });
      const o = decaler(choses);
      poses.push(decaler(corps)); objets.lignes.push(...o.lignes); objets.cercles.push(...o.cercles);
      if (!g.dessus) sol.push({ x1: dx + 5, y1: SOL + MARGE + 1, x2: dx + CASE - 5, y2: SOL + MARGE + 1, e: E.sol, o: 0.35 });
      manque = Math.max(manque, corps.manque);
    });
    return { largeur: CASE * g.poses.length, hauteur: HAUT, poses, sol, objets, manque: r2(manque) };
  }
  /** Tout le dessin à plat, dans l'ordre où il se peint : le sol, le matériel, la silhouette. */
  function traits(nom) {
    const d = dessin(nom);
    return d && { largeur: d.largeur, hauteur: d.hauteur, lignes: [...d.sol, ...d.objets.lignes, ...d.poses.flatMap((p) => p.lignes)], cercles: [...d.objets.cercles, ...d.poses.flatMap((p) => p.cercles)] };
  }
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  /** Le même dessin pour le site. Sans titre, il est décoratif. */
  function svg(nom, { titre = "", classe = "schema" } = {}) {
    const t = traits(nom);
    if (!t) return "";
    const flou = (o) => (o < 1 ? ` opacity="${o}"` : "");
    return `<svg class="${esc(classe)}" viewBox="0 0 ${t.largeur} ${t.hauteur}" fill="none" stroke="currentColor" stroke-linecap="round" focusable="false"${titre ? ` role="img" aria-label="${esc(titre)}"` : ' aria-hidden="true"'}>${t.lignes.map((l) => `<path d="M${l.x1} ${l.y1}L${l.x2} ${l.y2}" stroke-width="${l.e}"${flou(l.o)}/>`).join("")}${t.cercles.map((c) => `<circle cx="${c.x}" cy="${c.y}" r="${c.r}"${c.plein ? ' fill="currentColor" stroke="none"' : ` stroke-width="${c.e}"`}${flou(c.o)}/>`).join("")}</svg>`;
  }

  const api = { noms: () => Object.keys(GESTES), existe, dessin, traits, svg };
  root.TitanSchemas = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
