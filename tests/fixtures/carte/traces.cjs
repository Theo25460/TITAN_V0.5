/* N4 : les dix traces de référence de la carte des sorties. Des lieux publics et des formes inventées : aucune sortie réelle, aucune personne.
   Le site et l'application les lisent toutes les deux (tests/carte-sortie.test.mjs, mobile/__tests__/carteSortie.test.tsx). */
const R = 6371008.8, RAD = Math.PI / 180, T0 = Date.UTC(2026, 8, 14, 7, 0, 0);

/** Un tracé à partir d'un plan en mètres (est, nord) autour d'un lieu : un point tous les `pas` mètres. */
function chemin({ lat, lon, sommets, pas = 20, vitesse = () => 3, altitude = null, cardio = null, puissance = null, t0 = T0, sansHeure = false }) {
  const points = []; let m = 0, t = t0;
  const poser = (x, y) => points.push({
    lat: Math.round((lat + y / (R * RAD)) * 1e5) / 1e5, lon: Math.round((lon + x / (R * RAD * Math.cos(lat * RAD))) * 1e5) / 1e5,
    ele: altitude ? Math.round(altitude(m) * 10) / 10 : null, t: sansHeure ? null : Math.round(t / 1000) * 1000, hr: cardio ? Math.round(cardio(m)) : null, power: puissance ? Math.round(puissance(m)) : null, cad: null,
  });
  poser(...sommets[0]);
  for (let k = 1; k < sommets.length; k++) {
    const [x0, y0] = sommets[k - 1], [x1, y1] = sommets[k], d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(d / pas));
    for (let i = 1; i <= n; i++) { m += d / n; t += (d / n / vitesse(m)) * 1000; poser(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); }
  }
  return points;
}
const trace = (segs, plus = {}) => ({ v: 2, t0: T0, timed: segs.some((s) => s.some((p) => p.t)), segs, laps: [], pauses: [], ...plus });
const cercle = (rayon, tours, n = 40) => Array.from({ length: n * tours + 1 }, (_, i) => [rayon * Math.sin(i / n * 2 * Math.PI), rayon * (1 - Math.cos(i / n * 2 * Math.PI))]);
const ANNECY = { lat: 45.89, lon: 6.13 }, SEMNOZ = { lat: 45.85, lon: 6.11 };
const cote = (m) => 450 + (m < 2000 ? 0 : m < 6000 ? (m - 2000) * .1 : m < 8000 ? 400 : Math.max(0, 400 - (m - 8000) * .1));

/** Le même parcours, plus vite ou moins vite : ce que l'on compare. */
const montee = ({ facteur = 1, decale = 0, t0 = T0, envers = false } = {}) => {
  const sommets = [[decale, 0], [decale, 6000], [1500 + decale, 9000], [1500 + decale, 13000]];
  return trace([chemin({ ...SEMNOZ, sommets: envers ? sommets.reverse() : sommets, altitude: cote, vitesse: (m) => (m > 2000 && m < 6000 ? 2 : 3.2) * facteur, cardio: (m) => (m > 2000 && m < 6000 ? 165 : 140), t0 })]);
};

const segsPause = () => {
  const a = chemin({ ...ANNECY, sommets: [[0, 0], [2000, 0]] }), fin = a.at(-1).t;
  return trace([a, chemin({ ...ANNECY, sommets: [[2000, 0], [2000, 1500]], t0: fin + 300000 })], { pauses: [[(fin - T0) / 1000, (fin - T0) / 1000 + 300]] });
};
const piste = () => {
  const points = chemin({ ...ANNECY, sommets: cercle(63.7, 10), pas: 12, vitesse: (m) => (Math.floor(m / 400) % 2 ? 2.2 : 4.6) }), parTour = (points.length - 1) / 10;
  return trace([points], { laps: Array.from({ length: 10 }, (_, k) => ({ i: Math.round(k * parTour), j: Math.round((k + 1) * parTour), src: "manuel" })) });
};

const TRACES = {
  "tour du lac, plat": () => trace([chemin({ ...ANNECY, sommets: cercle(1200, 1, 60), altitude: () => 447, cardio: () => 150 })]),
  "montée, crête et descente": () => montee(),
  "aller et retour": () => trace([chemin({ ...ANNECY, sommets: [[0, 0], [0, 3000], [0, 0]], altitude: (m) => 450 + Math.min(m, 6000 - m) * .05 })]),
  "piste, dix tours": piste,
  "vélo, cent kilomètres": () => trace([chemin({ ...ANNECY, sommets: [[0, 0], [25000, 0], [25000, 25000], [0, 25000], [0, 0]], pas: 40, vitesse: (m) => 6 + 3 * Math.sin(m / 3000), altitude: (m) => 600 + 250 * Math.sin(m / 8000), puissance: (m) => 200 + 60 * Math.sin(m / 3000) })]),
  "avec une pause": segsPause,
  "sans altitude": () => trace([chemin({ ...ANNECY, sommets: [[0, 0], [1800, 900], [3000, 0]] })]),
  "sans heure": () => trace([chemin({ ...ANNECY, sommets: [[0, 0], [1800, 900], [3000, 0]], altitude: (m) => 450 + m * .03, sansHeure: true })]),
  "cardio à trous": () => { const t = montee(); t.segs[0].forEach((p, i) => { if (i % 9 < 5) p.hr = null; }); return t; },
  "très courte": () => trace([chemin({ ...ANNECY, sommets: [[0, 0], [120, 0]] })]),
};
module.exports = { chemin, montee, TRACES, T0 };
