/* TITAN · L'image d'une séance (mission F39). Une sortie a sa carte ; les autres séances ont un dessin fait de leurs propres mesures, jamais
   d'une photo ni d'un décor. Rien n'est inventé : une longueur nagée est un aller, un trait est un kilomètre, un pétale est une minute.
   Le module calcule des formes ; le site et l'application les peignent avec les couleurs de la charte. Sans mesure utile, il rend null. */
(function (root) {
  "use strict";
  const SP = () => root.TitanSports;
  const nombre = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
  const r1 = (x) => Math.round(x * 10) / 10;
  const NAGE = new Set(["swimming", "open_water", "natation"]);
  const HAUT = new Set(["trail", "hiking", "alpinism", "ski_touring", "snowshoeing", "via_ferrata", "mountaineering"]);
  const PISTE = new Set(["athletics", "para_athletics", "cycling_track", "short_track_speed_skating"]);
  /** Une forme : un chemin SVG, tracé (`trait`, `large`) ou rempli (`plein`), dans une couleur nommée. */
  const trace = (d, trait, large, plus = {}) => ({ d, trait, large, ...plus });
  const demi = (r, vers) => `a${r1(r)} ${r1(r)} 0 1 0 ${r1(vers)} 0`, rond = (x, y, r) => `M${r1(x - r)} ${r1(y)}${demi(r, r * 2)}${demi(r, -r * 2)}Z`;
  /** Combien vaut un tour, une ligne ou une courbe pour qu'il y en ait dix au plus. */
  const pas = (total, choix, max) => choix.find((p) => total / p <= max) || choix[choix.length - 1];
  const bouts = (a, b) => [{ d: rond(a[0], a[1], 6), plein: "fond", trait: "trace", large: 4 }, { d: rond(b[0], b[1], 7), plein: "trace", trait: "fond", large: 2.5 }];

  /** Le bassin : une ligne d'eau par groupe de longueurs, le ruban va et vient. */
  function bassin(metres, longueur, L, toute) {
    const H = toute - 34; // la légende tient sous la dernière ligne
    const unite = longueur || 50, total = metres / unite, parLigne = pas(total, [1, 2, 4, 8, 10, 20, 40, 80, 160], 9), n = Math.max(1, Math.ceil(total / parLigne - 1e-6));
    const couloirs = Math.max(n, 5), dy = H / couloirs, y0 = (H - (n - 1) * dy) / 2, a = 30, b = L - 30, formes = [];
    for (let k = 1; k <= couloirs; k++) formes.push(trace(`M0 ${r1(k * dy)}H${L}`, "fond", 2, { tirets: [7, 6], opacite: .8 }));
    const r = dy / 2; let d = `M${a} ${r1(y0)}`, fin = [a, y0];
    for (let k = 0; k < n; k++) {
      const part = Math.min(1, total / parLigne - k), y = y0 + k * dy, versDroite = k % 2 === 0, droit = [versDroite ? a + r * .6 : b - r * .6, versDroite ? b - r * .6 : a + r * .6];
      const x = part >= .999 && k < n - 1 ? droit[1] : droit[0] + (droit[1] - droit[0]) * part;
      d += `H${r1(x)}`; fin = [x, y];
      if (k < n - 1) { const s = versDroite ? 1 : -1; d += `C${r1(x + s * r * 1.3)} ${r1(y)} ${r1(x + s * r * 1.3)} ${r1(y + dy)} ${r1(x)} ${r1(y + dy)}`; }
    }
    formes.push(trace(d, "fond", 9), trace(d, "trace", 5), ...bouts([a, y0], fin));
    return { genre: "bassin", fond: "eau", formes, compte: Math.round(total), unite };
  }

  /** La distance : un ruban droit, un point par kilomètre fini, et leur nombre écrit dessous ; l'arrivée est à sa place exacte. Rien à expliquer.
      Un ruban droit ne se prend pas pour un parcours : sans tracé, on n'en montre aucun. `reperes` : où écrire quoi, en parts de la boîte. */
  function distance(km, L, boite) {
    const H = Math.min(boite, Math.round(L > 500 ? 116 : 100)), a = 26, b = L - 26, y = Math.round(H * .4), large = (b - a) / km;
    const unite = pas(km, km < 3 ? [.1, .5] : [1, 2, 5, 10, 20, 50, 100], 45);
    const marques = (p, fin) => Array.from({ length: Math.floor(km / p + 1e-6) }, (_, i) => (i + 1) * p).filter((k) => (km - k) * large > fin);
    // Trois nombres au plus : les points disent déjà chaque kilomètre.
    const larges = (km < 3 ? [.5, 1] : [1, 2, 5, 10, 20, 50, 100, 200, 500]).filter((p) => p * large >= 58), ecrit = larges.find((p) => { const n = marques(p, 14).length; return n > 0 && n < 4; }) || larges[0] || 500;
    const points = marques(unite, 14).map((k) => ({ d: rond(a + k * large, y, Math.min(2.4, unite * large * .22)), plein: "fond" }));
    return { genre: "distance", fond: "terrain", H, compte: r1(km), unite, reperes: marques(ecrit, 14).map((k) => ({ x: (a + k * large) / L, y: (y + 16) / H, km: r1(k) })),
      formes: [trace(`M${a} ${y}H${b}`, "fond", 13), trace(`M${a} ${y}H${b}`, "trace", 8), ...points, ...bouts([a, y], [b, y])] };
  }

  /** La piste, pour ce qui se court et se roule sur une piste : un ruban qui s'enroule. Un tour vaut 1, 2, 5, 10 kilomètres ou plus ; un point marque chaque kilomètre, ou chaque tour. */
  function piste(km, L, H) {
    const tour = pas(km, [.4, 1, 2, 5, 10, 20, 50, 100, 200], 8.6), n = km / tour, R = H / 2 - 20, ecart = Math.min(17, (R - 22) / Math.max(1, n)), droit = Math.min(L - 2 * R - 44, H * .95), cx = L / 2, cy = H / 2;
    /** Un point de la piste : `t` tours depuis le départ, en bas, dans le sens de la course. */
    const ou = (t) => {
      // Le virage de gauche rapproche du centre : les lignes droites restent droites.
      const fait = Math.floor(t), r = R - ecart * fait, h = droit / 2, vire = Math.PI * r, long = 2 * droit + 2 * vire; let s = (t - fait) * long;
      if (s < droit) return [cx - h + s, cy + r]; s -= droit;
      if (s < vire) { const a = Math.PI / 2 - s / r; return [cx + h + r * Math.cos(a), cy + r * Math.sin(a)]; } s -= vire;
      if (s < droit) return [cx + h - s, cy - r]; s -= droit;
      const p = Math.min(1, s / vire), a = -Math.PI / 2 - p * Math.PI, q = r - ecart * p * p * (3 - 2 * p); return [cx - h + q * Math.cos(a), cy + q * Math.sin(a)];
    };
    const N = Math.max(12, Math.ceil(n * L * .22)), pts = Array.from({ length: N + 1 }, (_, i) => ou(n * i / N)), d = pts.map(([x, y], i) => `${i ? "L" : "M"}${r1(x)} ${r1(y)}`).join("");
    const marque = tour >= 5 ? tour : 1, formes = [trace(d, "trace", Math.min(6, ecart * .5))];
    for (let k = marque; k < km - marque * .15; k += marque) { const [x, y] = ou(k / tour); formes.push({ d: rond(x, y, 2.4), plein: "fond" }); }
    formes.push(...bouts(pts[0], pts[N]));
    return { genre: "piste", fond: "terrain", formes, compte: r1(n), unite: tour };
  }

  /** Le sommet : une courbe de niveau par palier monté, du pied jusqu'en haut. Une forme régulière : ce n'est pas un lieu. */
  function sommet(metres, L, H) {
    const palier = pas(metres, [20, 50, 100, 200, 500, 1000], 11), n = Math.max(2, Math.round(metres / palier)), cx = L * .53, cy = H * .56, formes = [];
    const courbe = (t) => {
      const N = 40, k = 1 - t, X = L * .62 * k + 5, Y = H * .66 * k + 4, dx = -L * .075 * t, dy = -H * .1 * t, pts = [];
      for (let i = 0; i < N; i++) { const a = i / N * 2 * Math.PI, r = 1 + .13 * Math.sin(2 * a + .7) + .075 * Math.sin(3 * a + 1.9 + t) + .03 * Math.sin(5 * a + 3 * t); pts.push([cx + dx + X * r * Math.cos(a), cy + dy + Y * r * Math.sin(a)]); }
      const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], [sx, sy] = m(pts[N - 1], pts[0]);
      return `M${r1(sx)} ${r1(sy)}${pts.map((p, i) => { const [x, y] = m(p, pts[(i + 1) % N]); return `Q${r1(p[0])} ${r1(p[1])} ${r1(x)} ${r1(y)}`; }).join("")}Z`;
    };
    for (let k = 0; k < n; k++) formes.push({ d: courbe(k / n), plein: "foret", opacite: .1, trait: "foret", large: k % 5 === 4 ? 2 : 1.1 });
    const x = cx - L * .075, y = cy - H * .1; formes.push({ d: rond(x, y, 7), plein: "trace", trait: "fond", large: 2.5 });
    return { genre: "sommet", fond: "bois", formes, compte: n, unite: palier };
  }

  /** Les kilomètres : une colonne chacun, haute comme la vitesse. Un point marque le plus rapide. @param {{ v: number }[]} km */
  function colonnes(km, L, H) {
    const vit = km.map((x) => x.v), haut = Math.max(...vit), bas = Math.min(...vit), n = km.length, a = 24, large = (L - 2 * a) / n, e = Math.min(6, large * .2), base = H - 22, plein = H - 56;
    const part = (v) => .42 + .58 * (haut > bas ? (v - bas) / (haut - bas) : 1), rapide = vit.indexOf(haut);
    const cime = (i) => [a + (i + .5) * large, base - plein * part(vit[i])], [px, py] = cime(rapide);
    return { genre: "colonnes", fond: "terrain", compte: n, unite: 1, formes: [...km.map((_, i) => { const [x, y] = cime(i), w = (large - e) / 2, r = Math.min(4, w);
      return { d: `M${r1(x - w)} ${base}V${r1(y + r)}Q${r1(x - w)} ${r1(y)} ${r1(x - w + r)} ${r1(y)}H${r1(x + w - r)}Q${r1(x + w)} ${r1(y)} ${r1(x + w)} ${r1(y + r)}V${base}Z`, plein: i === rapide ? "trace" : "encre", opacite: i === rapide ? 1 : .42 }; }), { d: rond(px, py - 14, 6), plein: "trace" }] };
  }

  /** Le profil : l'altitude au fil de la distance. @param {{ x: number, y: number }[]} points */
  function profil(points, L, H) {
    const xs = points.map((p) => p.x), ys = points.map((p) => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), bas = Math.min(...ys), haut = Math.max(...ys);
    if (!(x1 > x0) || !(haut - bas >= 5)) return null;
    const vers = (p) => [(p.x - x0) / (x1 - x0) * L, H * .8 - (p.y - bas) / (haut - bas) * H * .58], l = points.map(vers), d = l.map(([x, y], i) => `${i ? "L" : "M"}${r1(x)} ${r1(y)}`).join(""), i = ys.indexOf(haut);
    return { genre: "profil", fond: "bois", compte: Math.round(haut), unite: 1, formes: [{ d: `${d}V${H}H0Z`, plein: "foret", opacite: .3 }, trace(d, "trace", 4), { d: rond(l[i][0], l[i][1], 7), plein: "trace", trait: "fond", large: 2.5 }] };
  }

  /** Les voies : une prise pleine par réussite, un anneau par essai. */
  function voies(faites, essais, L, H) {
    const n = Math.min(60, Math.max(faites, essais)), pleines = Math.round(faites * n / Math.max(faites, essais)), rangs = n <= 6 ? 1 : n <= 14 ? 2 : n <= 27 ? 3 : 4, cols = Math.ceil(n / rangs), dx = (L - 40) / cols, dy = (H - 36) / rangs, r = Math.min(17, dx * .32, dy * .3);
    return { genre: "voies", fond: "roche", compte: faites, unite: 1, formes: Array.from({ length: n }, (_, i) => {
      const c = i % cols, k = Math.floor(i / cols), x = 20 + dx * (c + .5) + (k % 2 ? dx * .22 : -dx * .22) * (cols > 1 ? 1 : 0), y = H - 18 - dy * (k + .5) - Math.sin(c * 1.7 + k) * dy * .13, q = r * (.78 + .3 * Math.abs(Math.sin(i * 2.4 + 1)));
      return i < pleines ? { d: rond(x, y, q), plein: "technique" } : { d: rond(x, y, q - 1), trait: "technique", large: 2, opacite: .75 };
    }) };
  }

  /** Le cadran : un pétale par minute, soixante par tour. Au-delà d'une heure, un autre tour l'entoure. */
  function cadran(minutes, ton, fond, L, H) {
    const m = Math.min(300, Math.round(minutes)), tours = Math.ceil(m / 60), dehors = H / 2 - 16, dedans = tours > 1 ? 30 : 36, ecart = 5, haut = (dehors - dedans - ecart * (tours - 1)) / tours, cx = L / 2, cy = H / 2, formes = [];
    for (let t = 0; t < tours; t++) {
      const a = dedans + t * (haut + ecart), faits = [], reste = [];
      for (let i = 0; i < 60; i++) { const g = i / 60 * 2 * Math.PI - Math.PI / 2, s = [Math.cos(g), Math.sin(g)], b = a + haut; (t * 60 + i < m ? faits : reste).push(`M${r1(cx + a * s[0])} ${r1(cy + a * s[1])}L${r1(cx + b * s[0])} ${r1(cy + b * s[1])}`); }
      if (reste.length) formes.push(trace(reste.join(""), ton, 1.5, { opacite: .3 }));
      formes.push(trace(faits.join(""), ton, Math.max(2.2, Math.min(4.6, a * .075))));
    }
    return { genre: "cadran", fond, formes, compte: m, unite: 1, coeur: true };
  }

  /** La barre : un exercice par ligne, un bloc par série, large comme ce qu'elle a déplacé. Quatre exercices au plus. */
  function series(exercices, max) {
    const lus = (Array.isArray(exercices) ? exercices : []).map((e) => {
      const rangs = Array.isArray(e?.setRows) && e.setRows.length ? e.setRows : Array.from({ length: Math.min(12, nombre(e?.sets)) }, () => ({ weight: e.weight, reps: e.reps, seconds: e.seconds }));
      const s = rangs.map((x) => ({ kg: nombre(x.weight), reps: nombre(x.reps), s: nombre(x.seconds) })).filter((x) => x.reps || x.s).slice(0, 12), poids = s.map((x) => (x.kg || 1) * (x.reps || x.s));
      return { nom: String(e?.name || ""), kg: Math.max(0, ...s.map((x) => x.kg)), reps: Math.max(0, ...s.map((x) => x.reps)), secondes: Math.max(0, ...s.map((x) => x.s)), poids, total: poids.reduce((a, b) => a + b, 0), charge: s.some((x) => x.kg) };
    }).filter((e) => e.nom && e.poids.length);
    if (!lus.length) return null;
    // Une charge se compare à une charge ; des répétitions au poids du corps, entre elles.
    const large = (e) => Math.max(...lus.filter((x) => x.charge === e.charge).map((x) => x.total)), montres = lus.slice(0, max);
    return { genre: "series", fond: "roche", formes: [], compte: lus.length, reste: lus.length - montres.length, lignes: montres.map((e) => ({ nom: e.nom, kg: e.kg, reps: e.reps, secondes: e.secondes, part: Math.max(.3, e.total / large(e)), blocs: e.poids.map((p) => p / e.total) })) };
  }

  /** Le premier jour : un relief en courbes de niveau et un point de départ. Rien n'est encore tracé. */
  function depart({ L = 390, H = 230, amis = false } = {}) {
    const pas_ = 10, nx = Math.ceil(L / pas_) + 1, ny = Math.ceil(H / pas_) + 1, k = L / 390;
    const monts = [[.68, .3, .30, .34, 1], [.93, .62, .22, .3, .62], [.36, .1, .26, .22, .5], [.12, .82, .2, .24, -.34], [.52, .86, .3, .16, .24]];
    const z = (i, j) => { const x = i * pas_ / L, y = j * pas_ / H; return monts.reduce((n, [a, b, c, d, h]) => n + h * Math.exp(-(((x - a) / c) ** 2) - ((y - b) / d) ** 2), .1 * Math.sin(x * 6 + y * 3)); };
    const g = Array.from({ length: ny }, (_, j) => Array.from({ length: nx }, (_, i) => z(i, j))), formes = [];
    for (let n = 0; n < 12; n++) {
      const v = -.16 + n * .105, suite = new Map(), noter = (p, q) => { for (const [a, b] of [[p, q], [q, p]]) suite.set(a, [...(suite.get(a) || []), b]); };
      const t = (a, b) => (v - a) / (b - a), hx = (i, j) => `${r1((i + t(g[j][i], g[j][i + 1])) * pas_)} ${r1(j * pas_)}`, vy = (i, j) => `${r1(i * pas_)} ${r1((j + t(g[j][i], g[j + 1][i])) * pas_)}`;
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const c = [g[j][i] > v, g[j][i + 1] > v, g[j + 1][i + 1] > v, g[j + 1][i] > v], p = [];
        if (c[0] !== c[1]) p.push(hx(i, j)); if (c[1] !== c[2]) p.push(vy(i + 1, j)); if (c[2] !== c[3]) p.push(hx(i, j + 1)); if (c[3] !== c[0]) p.push(vy(i, j));
        for (let q = 0; q + 1 < p.length; q += 2) if (p[q] !== p[q + 1]) noter(p[q], p[q + 1]);
      }
      // Les morceaux se suivent : une ligne ouverte part de son bout, puis viennent les boucles.
      const lignes = [], prendre = (de) => { const l = [de]; let ici = de; for (;;) { const s = suite.get(ici)?.[0]; if (!s) break; suite.set(ici, suite.get(ici).filter((x, m, a) => m !== a.indexOf(s))); suite.set(s, suite.get(s).filter((x, m, a) => m !== a.indexOf(ici))); l.push(s); ici = s; } if (l.length > 3) lignes.push(l); };
      for (const [p, s] of [...suite]) if (s.length === 1) prendre(p);
      for (const p of [...suite.keys()]) while (suite.get(p)?.length) prendre(p);
      const milieu = (p, q) => `${r1((p[0] + q[0]) / 2)} ${r1((p[1] + q[1]) / 2)}`;
      const d = lignes.map((l) => { const f = l.filter((_, m) => m % 2 === 0 || m === l.length - 1).map((p) => p.split(" ").map(Number));
        // Une boucle part du milieu d'un côté : aucun coin ne trahit son début.
        if (l[0] === l[l.length - 1]) { const b = f.slice(0, -1); return `M${milieu(b[b.length - 1], b[0])}${b.map((p, m) => `Q${p.join(" ")} ${milieu(p, b[(m + 1) % b.length])}`).join("")}Z`; }
        return `M${f[0].join(" ")}${f.slice(1, -1).map((p, m) => { const q = f[m + 2]; return `Q${p.join(" ")} ${milieu(p, q)}`; }).join("")}L${f[f.length - 1].join(" ")}`; }).join("");
      if (d) formes.push(trace(d, "foret", n % 4 === 3 ? 1.8 : 1, { opacite: n % 4 === 3 ? .75 : .5 }));
    }
    const x = L * (amis ? .56 : .2), y = H * (amis ? .52 : .66);
    // Personne encore : trois chemins, un seul point de rendez-vous.
    if (amis) for (const [ton, a, b, c, d] of [["foret", 1.03, .3, .8, .02], ["encre", .4, 1.06, .62, .78], ["trace", -.03, .7, .24, .1]]) formes.push(trace(`M${r1(L * a)} ${r1(H * b)}Q${r1(L * c)} ${r1(H * d)} ${r1(x)} ${r1(y)}`, ton, 4));
    formes.push({ d: rond(x, y, 15 * Math.min(1.3, k)), plein: "trace", opacite: .16 }, { d: rond(x, y, 7.5), plein: "trace", trait: "fond", large: 3 });
    return { genre: "depart", fond: "bois", L, H, formes, compte: 0, unite: 0 };
  }

  /** L'image d'une séance sans carte. `km` : ses kilomètres déjà lus ({ v }), `minutes` : sa durée. L et H : la boîte du dessin.
      @param {any} log @param {{ L?: number, H?: number, km?: { v: number }[], minutes?: number, max?: number }} [o] */
  /** Un tracé simplifié, quand le partage en porte un (mission F41) : { v: 1, w, h, lines: [[x, y, x, y…]…] }, y vers le bas, départ et arrivée déjà
      retirés par le serveur. Sa forme seule compte : ni échelle, ni lieu, ni fond de carte. */
  function chemin(t, L, H) {
    const lignes = t?.v === 1 && t.w > 0 && t.h > 0 && Array.isArray(t.lines) ? t.lines : [];
    const bon = (l) => Array.isArray(l) && l.length >= 4 && l.length % 2 === 0 && l.every(Number.isFinite);
    if (!lignes.length || !lignes.every(bon) || lignes.reduce((n, l) => n + l.length, 0) > 800) return null;
    const k = Math.min((L - 72) / t.w, (H - 48) / t.h), x0 = (L - t.w * k) / 2, y0 = (H - t.h * k) / 2;
    const q = lignes.map((l) => Array.from({ length: l.length / 2 }, (_, i) => [x0 + l[2 * i] * k, y0 + l[2 * i + 1] * k]));
    const d = q.map((l) => l.map(([x, y], i) => `${i ? "L" : "M"}${r1(x)} ${r1(y)}`).join("")).join(""), fin = q[q.length - 1];
    return { genre: "trace", fond: "terrain", compte: 0, unite: 0, formes: [trace(d, "fond", 9), trace(d, "trace", 4.5), ...bouts(q[0][0], fin[fin.length - 1])] };
  }

  function dessin(log, { L = 390, H = 230, km = [], minutes = 0, max = 4 } = {}) {
    const d = log?.details || {}, x = d.extras || {}, sport = String(log?.sport || ""), fini = (r) => (r ? { L, H, ...r } : null);
    const t = chemin(log?.trace, L, H);
    if (t) return fini(t);
    const s = series(d.exercises, max);
    if (s) return fini(s);
    const u = String(log?.unit || ""), val = nombre(log?.val), metres = u === "km" ? val * 1000 : u === "m" ? val : 0, famille = SP()?.familyOf?.(sport) || "";
    if (metres && (NAGE.has(sport) || /swim|natation/.test(sport))) return fini(bassin(metres, x.pool === "open" ? 0 : nombre(x.pool), L, H));
    const p = (Array.isArray(d.gpxStats?.profile) ? d.gpxStats.profile : []).filter((q) => Number.isFinite(q?.distanceKm) && Number.isFinite(q?.altitude)).map((q) => ({ x: q.distanceKm, y: q.altitude }));
    if (p.length > 7) { const v = profil(p, L, H); if (v) return fini(v); }
    if (km.length >= 2 && km.length <= 60) return fini(colonnes(km, L, H));
    if (HAUT.has(sport) && nombre(d.elevation) >= 60) return fini(sommet(nombre(d.elevation), L, H));
    if (metres >= 300 && metres <= 1.7e6) return fini((PISTE.has(sport) || x.surface === "Piste" ? piste : distance)(metres / 1000, L, H));
    const faites = nombre(x.successful_routes), essais = nombre(x.attempts);
    if (faites || essais) return fini(voies(faites, Math.max(faites, essais), L, H));
    const m = nombre(minutes) || (u === "min" ? val : nombre(d.duration));
    if (m < 1) return null;
    return fini(famille === "mobilite" ? cadran(m, "foret", "bois", L, H) : famille === "jeu" ? cadran(m, "jeu", "terrain", L, H) : cadran(m, famille || "encre", "roche", L, H));
  }

  const api = { dessin, depart };
  root.TitanImage = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
