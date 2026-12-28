/* TITAN · La même séance, chacun son sport (mission F18). Une forme d'effort envoyée à ses proches : une durée, et des moments difficiles à
   l'intérieur. Que des durées : ni distance, ni allure, ni charge. Chacun la fait dans son sport, entière ou plus courte : les deux comptent
   pareil. Appliquée à un sport, la forme devient une séance structurée ordinaire (js/core/structure.js, N2).
   Recopié tel quel dans l'application (mobile/scripts/sync-web-core.mjs). Aucune lecture, aucune horloge : l'heure est donnée.
     forme : { min, times, seconds, rest } ; times à 0 : une séance facile du début à la fin. */
(function (root) {
  "use strict";
  const JOUR = 86400000;
  /** Les mêmes bornes que le serveur (public.titan_meme_seance_create_v1). */
  const REGLES = Object.freeze({ inviter: 10, enCours: 5, jours: 3, apres: 7, autour: 600 });
  /** Ce qui se règle : la durée entière, le nombre de moments difficiles, la durée de chacun en secondes. */
  const MINUTES = Object.freeze([20, 30, 45, 60, 90]), FOIS = Object.freeze([0, 3, 4, 5, 6, 8]), CHACUN = Object.freeze([60, 120, 180, 240, 300, 480]);
  const DEPART = Object.freeze({ min: 45, times: 5, seconds: 240 });
  /** Le temps facile entre deux moments difficiles : la moitié environ, en minutes entières. */
  const repos = (s) => (s <= 120 ? 60 : s <= 240 ? 120 : 180);
  const forme = ({ min, times, seconds }) => (times ? { min, times, seconds, rest: repos(seconds) } : { min, times: 0, seconds: 0, rest: 0 });
  /** La durée du premier moment difficile au dernier. */
  const coeur = ({ times, seconds }) => (times ? times * seconds + (times - 1) * repos(seconds) : 0);
  /** Dix minutes faciles au moins restent autour. */
  const tient = (f) => coeur(f) === 0 || coeur(f) + REGLES.autour <= f.min * 60;
  /** Ce que la personne a choisi, ramené à ce qui tient : moins de fois d'abord, puis moins long. La durée entière ne bouge pas.
      touche « times » : le nombre vient d'être choisi, il ne bouge pas non plus ; c'est la durée de chacun qui s'adapte. */
  function regler({ min, times, seconds }, touche = "") {
    if (touche === "times" && times) for (const s of [seconds, ...CHACUN.filter((x) => x < seconds).reverse()]) if (tient({ min, times, seconds: s })) return forme({ min, times, seconds: s });
    for (const s of [seconds, ...CHACUN.filter((x) => x < seconds).reverse()])
      for (const n of [times, ...FOIS.filter((x) => x < times && x > 0).reverse()]) if (tient({ min, times: n, seconds: s })) return forme({ min, times: n, seconds: s });
    return forme({ min, times: 0 });
  }
  /** La même forme en moins long : les deux tiers de la durée, trois moments sur cinq. */
  function plusCourte(f) {
    const min = Math.max(10, Math.round((f.min * 2) / 3 / 5) * 5);
    if (!f.times) return forme({ min, times: 0 });
    const autour = min < 20 ? 240 : REGLES.autour;
    for (let n = Math.max(1, Math.round(f.times * 0.6)); n > 0; n--)
      for (const s of [f.seconds, ...CHACUN.filter((x) => x < f.seconds).reverse()]) if (coeur({ times: n, seconds: s }) + autour <= min * 60) return forme({ min, times: n, seconds: s });
    return forme({ min, times: 1, seconds: CHACUN[0] });
  }
  /** La séance structurée de cette forme, dans ce sport. */
  const pourSport = (f, sport) => ({ v: 1, parts: [{ sport, plan: { min: f.min },
    ...(f.times ? { blocks: [{ name: "Effort", kind: "effort", rest: f.rest, sets: Array.from({ length: f.times }, () => ({ plan: { s: f.seconds } })) }] } : {}) }] });

  /* ---------- Le dessin ---------- */
  /** Le paysage de la carte, au petit jour. Aucune couleur vive : le chemin se lit à son épaisseur. */
  const TEINTES = Object.freeze({ ciel: ["#232F3D", "#5B5A60", "#8C7768"], loin: ["#50647A", "#6A6B70", "#7A6E67"], milieu: ["#34495B", "#3F4D57", "#4A5156"], colline: ["#1B2E33", "#16232A"] });
  const LOIN = [[0, 0.44], [0.17, 0.29], [0.33, 0.385], [0.545, 0.18], [0.76, 0.345], [0.9, 0.285], [1, 0.33]], MILIEU = [[0, 0.5], [0.2, 0.62], [0.44, 0.45], [0.66, 0.58], [0.88, 0.47], [1, 0.52]];
  const VALLEE = [[0, 0.74], [0.2, 0.67], [0.42, 0.715], [0.64, 0.635], [0.84, 0.68], [1, 0.655]];
  const r1 = (v) => Math.round(v * 10) / 10;
  /** Une courbe entre deux points, sans angle : x avance régulièrement, les pentes données aux deux bouts. t0 et t1 en gardent un morceau. */
  function courbe([x0, y0], [x1, y1], p0, p1, t0 = 0, t1 = 1) {
    const l = x1 - x0, y = [y0, y0 + (p0 * l) / 3, y1 - (p1 * l) / 3, y1];
    const en = (t) => { const u = 1 - t; return u * u * u * y[0] + 3 * u * u * t * y[1] + 3 * u * t * t * y[2] + t * t * t * y[3]; };
    const pente = (t) => { const u = 1 - t; return (3 * (u * u * (y[1] - y[0]) + 2 * u * t * (y[2] - y[1]) + t * t * (y[3] - y[2]))) / (l || 1); };
    const X0 = x0 + l * t0, X1 = x0 + l * t1, d = (X1 - X0) / 3, Y0 = en(t0), Y1 = en(t1);
    return { de: `M${r1(X0)} ${r1(Y0)}`, c: `C${r1(X0 + d)} ${r1(Y0 + pente(t0) * d)} ${r1(X1 - d)} ${r1(Y1 - pente(t1) * d)} ${r1(X1)} ${r1(Y1)}` };
  }
  const colline = (l, L, H) => { const q = l.map(([x, y]) => [x * L, y * H]); return `${courbe(q[0], q[1], 0, 0).de}${q.slice(1).map((p, i) => courbe(q[i], p, 0, 0).c).join("")}V${r1(H * 0.96)}H0Z`; };
  /** La forme vue comme un sentier, dans un cadre de L sur H : le temps va de gauche à droite, un moment difficile monte, un moment facile est plat.
      chemin : tout le sentier ; durs : ses parties difficiles, un peu plus courtes que leur temps (leurs bouts sont ronds) ; hauts : [début, fin] de
      chacune, de 0 à 1 ; sommet : le plus haut, de 0 à 1 ; loin, milieu, pres : le relief, du fond vers le devant. */
  function sentier(f, L, H) {
    const total = f.min * 60, pts = [], hauts = [], pentes = [];
    if (!f.times) for (const [x, y] of VALLEE) { pts.push([x * L, y * H]); pentes.push(0); }
    else {
      const libre = Math.max(0, total - coeur(f)), avant = libre * 0.58, l = (s) => (s / total) * L, dur = l(f.seconds);
      // La montée tient dans la hauteur, et ne devient jamais un mur : une séance longue aux moments courts monte peu.
      const monte = Math.min(H * 0.39, dur * f.times * 0.5), marche = monte / f.times, approche = H * 0.05 + Math.min(H * 0.39 - monte, l(avant) * 0.14);
      let x = l(avant), y = H * 0.84 - approche;
      pts.push([0, H * 0.84], [x, y]);
      for (let i = 0; i < f.times; i++) {
        hauts.push([x / L, (x + dur) / L]);
        x += dur; y -= marche; pts.push([x, y]);
        if (i < f.times - 1) { x += l(f.rest); pts.push([x, y]); }
      }
      pts.push([L, y + Math.min(H * 0.15, (L - x) * 0.34 + 2)]);
      // Aux jonctions, la moitié de la pente voisine : ni marche d'escalier, ni angle.
      const p = (i) => (pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0] || 1);
      for (let i = 0; i < pts.length; i++) pentes.push(i === 0 ? p(0) * 0.4 : i === pts.length - 1 ? p(i - 1) * 0.7 : i === pts.length - 2 ? 0 : Math.max(p(i - 1), p(i)) === 0 ? Math.min(p(i - 1), p(i)) * 0.2 : p(i) * 0.6);
    }
    const seg = (i, m = 0) => { const t = Math.min(0.45, m / (pts[i + 1][0] - pts[i][0] || 1)); return courbe(pts[i], pts[i + 1], pentes[i], pentes[i + 1], t, 1 - t); };
    const morceaux = pts.slice(1).map((_, i) => seg(i)), chemin = morceaux[0].de + morceaux.map((m) => m.c).join("");
    const durs = hauts.map((_, i) => { const m = seg(1 + i * 2, 2.5); return m.de + m.c; });
    const haut = f.times ? pts[pts.length - 2] : pts[3];
    return { chemin, durs, hauts, sommet: { x: haut[0] / L, y: haut[1] / H }, loin: colline(LOIN, L, H), milieu: colline(MILIEU, L, H), pres: `${chemin}V${r1(H * 1.04)}H0Z` };
  }

  /* ---------- Une séance reçue du serveur ---------- */
  const entier = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  /** null : illisible, elle ne se montre pas. */
  function lire(d) {
    if (!d || typeof d !== "object" || !d.id || !entier(d.min, 10, 180) || !entier(d.times, 0, 20) || !entier(d.seconds, 0, 1200) || !entier(d.rest, 0, 600) || !Number.isFinite(Date.parse(d.endsAt)) || !Number.isFinite(Date.parse(d.startsAt))) return null;
    const total = Math.max(1, Math.round(Number(d.total)) || 1);
    return { ...d, total, done: Math.min(total, Math.max(0, Math.round(Number(d.done)) || 0)), people: Array.isArray(d.people) ? d.people : [], sent: Array.isArray(d.sent) ? d.sent : [], iDid: d.iDid || null };
  }
  /** invitee, aFaire, encore (la date est passée, elle se fait toujours), faite, passee. */
  function etape(d, now) {
    const fin = Date.parse(d.endsAt), dedans = now < fin;
    if (d.me === "invited") return dedans ? "invitee" : "passee";
    if (d.iDid) return dedans ? "faite" : "passee";
    return dedans ? "aFaire" : now < fin + REGLES.apres * JOUR ? "encore" : "passee";
  }
  /** Une seule grande carte ; le reste en lignes. Après la date, une séance pas encore faite n'est qu'une ligne : elle attend sans insister. */
  function ranger(liste, now) {
    const ordre = ["aFaire", "faite", "encore"], l = (Array.isArray(liste) ? liste : []).map((d) => ({ d, e: etape(d, now) }));
    const courantes = l.filter((x) => ordre.includes(x.e)).sort((a, b) => ordre.indexOf(a.e) - ordre.indexOf(b.e) || Date.parse(a.d.endsAt) - Date.parse(b.d.endsAt)).map((x) => x.d);
    const carte = courantes.length && etape(courantes[0], now) !== "encore" ? courantes[0] : null;
    return { carte, rangs: courantes.filter((d) => d !== carte), recues: l.filter((x) => x.e === "invitee").map((x) => x.d), passees: l.filter((x) => x.e === "passee" && x.d.me !== "invited").map((x) => x.d) };
  }
  const joursRestants = (d, now) => Math.max(1, Math.ceil((Date.parse(d.endsAt) - now) / JOUR));
  /** Mes séances confirmées, faites depuis le jour de l'envoi (une séance écrite « aujourd'hui » peut porter midi) : l'une d'elles peut être la bonne. */
  const siennes = (logs, d, now, max = 6) => (Array.isArray(logs) ? logs : [])
    .filter((l) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(String(l?.id)) && (!l.syncStatus || l.syncStatus === "confirmed"))
    .filter((l) => { const a = Date.parse(l.date); return a >= new Date(d.startsAt).setHours(0, 0, 0, 0) && a <= Math.min(now, Date.parse(d.endsAt) + REGLES.apres * JOUR); })
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, max);

  const api = Object.freeze({ REGLES, MINUTES, FOIS, CHACUN, DEPART, repos, forme, tient, regler, plusCourte, pourSport, TEINTES, sentier, lire, etape, ranger, joursRestants, siennes });
  root.TitanMemeSeance = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
