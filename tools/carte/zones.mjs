/* N3 : ce que couvre chaque fond de carte, et les dix lieux où l'on vérifie qu'il est bon.
   La France est dessinée à la main avec une marge de 30 à 60 km au-delà de la frontière : une sortie ne s'arrête pas à la borne. */
const boite = (o, s, e, n) => [[[o, s], [e, s], [e, n], [o, n], [o, s]]];

export const ZONES = {
  annecy: { type: 'MultiPolygon', coordinates: [boite(6.05, 45.78, 6.30, 45.95)] },
  france: {
    type: 'MultiPolygon', coordinates: [
      [[[-5.6, 48.9], [-1.9, 49.9], [1.2, 51.3], [2.7, 51.4], [4.6, 50.4], [6.4, 49.9], [8.5, 49.2], [8.0, 47.3], [7.3, 46.6], [7.9, 46.0], [7.4, 44.9], [7.9, 43.7], [7.0, 43.1],
        [6.2, 42.8], [3.3, 42.1], [1.4, 42.2], [-1.6, 42.7], [-2.1, 43.5], [-1.7, 45.3], [-2.6, 46.8], [-5.3, 47.8], [-5.6, 48.9]]],
      boite(8.40, 41.25, 9.75, 43.10),      // Corse
      boite(-61.95, 15.75, -60.95, 16.60),  // Guadeloupe
      boite(-61.35, 14.30, -60.70, 15.00),  // Martinique
      boite(-54.70, 2.00, -51.50, 6.00),    // Guyane
      boite(55.10, -21.50, 55.95, -20.75),  // La Réunion
      boite(44.90, -13.10, 45.40, -12.55),  // Mayotte
    ],
  },
};

/** Poids attendu en Mo : en dehors, quelque chose a changé et une personne regarde. Le 26/12/2026, la France pesait 6 400 Mo de fond (mesuré),
    environ 1 150 Mo de relief et 220 Mo de courbes (estimés sur huit pavés réels tirés au hasard). */
export const POIDS = {
  annecy: { fond: [6, 16], courbes: [.1, .6], relief: [.8, 4] },
  temoins: { fond: [100, 350], courbes: [1, 10], relief: [12, 50] },
  france: { fond: [5000, 8500], courbes: [120, 500], relief: [700, 2000] },
};
export const ZOOMS = { fond: [0, 15], courbes: [11, 12], relief: [8, 11] };

/** `noms` : ce qui doit se lire à l'écran, ou exister dans les tuiles affichées. `sommet` : l'altitude connue, à comparer au relief. */
export const TEMOINS = [
  { id: 'annecy', nom: 'Annecy et son lac', centre: [6.155, 45.875], zoom: 11.6, noms: ['Annecy', 'Lac d\'Annecy'], sommet: { nom: 'Mont Veyrier', ou: [6.1826, 45.9006], altitude: 1291 } },
  { id: 'mont-blanc', nom: 'Chamonix et le Mont Blanc', centre: [6.869, 45.878], zoom: 11.6, noms: ['Chamonix-Mont-Blanc'], sommet: { nom: 'Mont Blanc', ou: [6.8652, 45.8326], altitude: 4806 } },
  { id: 'gavarnie', nom: 'Cirque de Gavarnie', centre: [-0.009, 42.71], zoom: 12.1, noms: ['Gavarnie'], sommet: { nom: 'Pic du Marboré', ou: [0.0116, 42.6928], altitude: 3248 } },
  { id: 'corse', nom: 'Corte et le Monte Cinto', centre: [9.05, 42.35], zoom: 11.2, noms: ['Corte'], sommet: { nom: 'Monte Cinto', ou: [8.9458, 42.3797], altitude: 2706 } },
  { id: 'reunion', nom: 'La Réunion, Piton des Neiges', centre: [55.48, -21.10], zoom: 11.2, noms: ['Cilaos'], sommet: { nom: 'Piton des Neiges', ou: [55.4800, -21.0994], altitude: 3070 } },
  { id: 'paris', nom: 'Paris et la Seine', centre: [2.35, 48.857], zoom: 12, noms: ['Paris', 'La Seine'] },
  { id: 'strasbourg', nom: 'Strasbourg et Kehl, de l’autre côté du Rhin', centre: [7.79, 48.578], zoom: 12, noms: ['Strasbourg', 'Kehl'] },
  { id: 'brest', nom: 'Brest et sa rade', centre: [-4.49, 48.375], zoom: 11, noms: ['Brest'] },
  { id: 'fontainebleau', nom: 'Forêt de Fontainebleau', centre: [2.69, 48.40], zoom: 12.5, noms: ['Fontainebleau'] },
  { id: 'calanques', nom: 'Marseille et les calanques', centre: [5.45, 43.24], zoom: 11.2, noms: ['Marseille'] },
];

/** Les alentours des dix lieux, et rien d'autre : la chaîne entière s'essaie en quelques minutes, sur 200 Mo. */
ZONES.temoins = { type: 'MultiPolygon', coordinates: TEMOINS.map(({ centre: [x, y] }) => boite(x - .17, y - .12, x + .17, y + .12)) };

export function dansZone(zone, [x, y]) {
  return zone.coordinates.some(([anneau]) => {
    let dedans = false;
    for (let i = 0, j = anneau.length - 1; i < anneau.length; j = i++) {
      const [a, b] = anneau[i], [c, d] = anneau[j];
      if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) dedans = !dedans;
    }
    return dedans;
  });
}
