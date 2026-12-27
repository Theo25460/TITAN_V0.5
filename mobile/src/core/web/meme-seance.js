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
  const BAS = 0.16, HAUT = 0.94;
  /** La forme vue comme une crête : le temps va de gauche à droite, un sommet par moment difficile, tous de la même hauteur.
      ligne : ses angles, de 0 à 1 ; hauts : [début, fin, hauteur] de chaque moment difficile. */
  function profil(f) {
    const total = f.min * 60, libre = Math.max(0, total - coeur(f)), avant = libre * 0.58, hauts = [], ligne = [{ x: 0, y: BAS * 0.55 }];
    if (!f.times) {
      // Une ligne de collines : on avance, rien ne pique.
      for (const [x, y] of [[0.14, 0.2], [0.31, 0.27], [0.5, 0.22], [0.68, 0.29], [0.86, 0.2], [1, BAS * 0.55]]) ligne.push({ x, y });
      return { ligne, hauts };
    }
    ligne.push({ x: (avant * 0.55) / total, y: BAS * 0.95 });
    for (let i = 0; i < f.times; i++) {
      const de = (avant + i * (f.seconds + f.rest)) / total, a = de + f.seconds / total, l = a - de;
      hauts.push([de, a, HAUT]);
      ligne.push({ x: de, y: BAS }, { x: de + l * 0.3, y: 0.7 }, { x: de + l * 0.52, y: HAUT }, { x: de + l * 0.72, y: 0.62 }, { x: a, y: BAS });
    }
    ligne.push({ x: 1 - (libre * 0.42 * 0.4) / total, y: BAS * 0.8 }, { x: 1, y: BAS * 0.45 });
    return { ligne, hauts };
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

  const api = Object.freeze({ REGLES, MINUTES, FOIS, CHACUN, DEPART, repos, forme, tient, regler, plusCourte, pourSport, profil, lire, etape, ranger, joursRestants, siennes });
  root.TitanMemeSeance = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
