/* N3 : le dessin de la carte, le même pour le site et l'application. Les couleurs viennent de design/jetons.json : aucune n'est écrite ici. */
import { readFileSync } from 'node:fs';

const CHARTE = JSON.parse(readFileSync(new URL('../../design/jetons.json', import.meta.url), 'utf8'));

/** Toujours visible dans le coin de la carte et sur une image partagée. */
export const CREDIT = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>';
/** À écrire dans les mentions. */
export const CREDITS = {
  carte: '© OpenStreetMap, données sous licence ODbL (openstreetmap.org/copyright). Fond de carte : Protomaps. Littoral et petites échelles : Natural Earth, domaine public.',
  relief: 'Relief : produit à partir de Copernicus WorldDEM-30 © DLR e.V. 2010-2014 et © Airbus Defence and Space GmbH 2014-2018, fourni dans le cadre de COPERNICUS par l’Union européenne et l’ESA ; tous droits réservés',
  responsabilite: 'Les organismes chargés du programme Copernicus n’assument aucune responsabilité pour l’usage du relief Copernicus WorldDEM-30.',
};

const rvb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mele = (a, b, part) => `#${rvb(a).map((v, i) => Math.round(v + (rvb(b)[i] - v) * part).toString(16).padStart(2, '0')).join('')}`;
const clarte = (h) => { const [r, v, b] = rvb(h).map((c) => { const x = c / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * v + .0722 * b; };
export function contraste(a, b) { const [x, y] = [clarte(a), clarte(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); }

export const LANGUES = ['fr', 'en', 'de'];
const parZoom = (...paires) => ['interpolate', ['exponential', 1.5], ['zoom'], ...paires];

/** `fichiers` : les noms sous `base`. `polices` : un dossier de glyphes, obligatoire dans l'application, inutile sur le site. */
export function style({ base, fichiers, langue = 'fr', polices = null, police = ['Archivo'], jetons = CHARTE }) {
  if (!LANGUES.includes(langue)) throw new Error(`langue inconnue : ${langue}`);
  const c = Object.fromEntries(Object.entries(jetons.couleurs).map(([k, v]) => [k, v.valeur])), azur = jetons.espaces.progres.accent, mousse = jetons.espaces.aventure.accent;
  const sol = mele(c.fond, c.massif, .16), eau = mele(c.fond, azur, .20), bois = mele(sol, mousse, .10), route = mele(sol, c['encre-2'], .30), voie = mele(sol, c['encre-2'], .48);
  const halo = c.fond, texte = c.encre, second = c['encre-2'], bleu = mele(azur, c.encre, .2), nom = ['coalesce', ['get', `name:${langue}`], ['get', 'name']], rang = ['-', 0, ['coalesce', ['get', 'population_rank'], 0]];
  const est = (...k) => ['in', ['get', 'kind'], ['literal', k]], detail = (...k) => ['in', ['get', 'kind_detail'], ['literal', k]], forme = (f) => ['==', ['geometry-type'], f];
  const trait = (id, filtre, couleur, largeur, plus = {}) => ({ id, type: 'line', source: 'fond', 'source-layer': 'roads', filter: filtre, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': couleur, 'line-width': largeur, ...plus.paint }, ...(plus.minzoom ? { minzoom: plus.minzoom } : {}) });
  const mots = (id, couche, filtre, taille, couleur, layout = {}, plus = {}) => ({
    id, type: 'symbol', source: plus.source ?? 'fond', 'source-layer': couche, ...(filtre ? { filter: filtre } : {}), ...(plus.minzoom ? { minzoom: plus.minzoom } : {}), ...(plus.maxzoom ? { maxzoom: plus.maxzoom } : {}),
    layout: { 'text-field': nom, 'text-font': police, 'text-size': taille, 'text-max-width': 8, ...layout }, paint: { 'text-color': couleur, 'text-halo-color': halo, 'text-halo-width': 1.4 },
  });
  return {
    version: 8, name: `TITAN ${langue}`, metadata: { credits: CREDITS },
    ...(polices ? { glyphs: `${base}/${polices}/{fontstack}/{range}.pbf` } : {}),
    sources: {
      fond: { type: 'vector', url: `pmtiles://${base}/${fichiers.fond}`, attribution: CREDIT },
      courbes: { type: 'vector', url: `pmtiles://${base}/${fichiers.courbes}`, attribution: '' },
      relief: { type: 'raster-dem', url: `pmtiles://${base}/${fichiers.relief}`, encoding: 'terrarium', tileSize: 512, attribution: '' },
    },
    layers: [
      { id: 'sol', type: 'background', paint: { 'background-color': sol } },
      { id: 'bois', type: 'fill', source: 'fond', 'source-layer': 'landuse', filter: est('forest', 'wood', 'park', 'nature_reserve', 'national_park', 'garden', 'golf_course'), paint: { 'fill-color': bois } },
      { id: 'glace', type: 'fill', source: 'fond', 'source-layer': 'landuse', filter: est('glacier'), paint: { 'fill-color': mele(sol, c.encre, .22) } },
      { id: 'relief', type: 'hillshade', source: 'relief', minzoom: 8, paint: { 'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 8, .3, 12, .55, 15, .35], 'hillshade-shadow-color': c.fond, 'hillshade-highlight-color': mele(c.massif, c.encre, .25), 'hillshade-accent-color': c.fond } },
      { id: 'eau', type: 'fill', source: 'fond', 'source-layer': 'water', filter: forme('Polygon'), paint: { 'fill-color': eau } },
      { id: 'cours-eau', type: 'line', source: 'fond', 'source-layer': 'water', filter: ['all', forme('LineString'), est('river', 'canal', 'stream')], paint: { 'line-color': mele(eau, azur, .22), 'line-width': parZoom(9, ['match', ['get', 'kind'], 'river', .8, .3], 15, ['match', ['get', 'kind'], 'river', 4, 1.4]) } },
      { id: 'courbes', type: 'line', source: 'courbes', 'source-layer': 'courbes', minzoom: 11, paint: { 'line-color': c.massif, 'line-opacity': ['case', ['has', 'm'], .6, .32], 'line-width': ['case', ['has', 'm'], 1, .6] } },
      { id: 'batiments', type: 'fill', source: 'fond', 'source-layer': 'buildings', minzoom: 14, paint: { 'fill-color': mele(sol, c['encre-2'], .16) } },
      trait('rail', est('rail'), voie, .8, { minzoom: 11, paint: { 'line-dasharray': [4, 2] } }),
      trait('sentiers', ['all', est('path'), ['!', detail('track', 'cycleway', 'sidewalk', 'crossing', 'corridor', 'pier')]], mele(c['encre-2'], c.fond, .15), parZoom(12, .7, 17, 2), { minzoom: 12, paint: { 'line-dasharray': [2, 1.4] } }),
      trait('pistes', ['all', est('path'), detail('track', 'cycleway')], mele(c['encre-2'], c.fond, .3), parZoom(12, .7, 17, 3), { minzoom: 12 }),
      trait('rues', est('minor_road', 'other'), route, parZoom(12, .5, 17, 7), { minzoom: 12 }),
      trait('routes', est('major_road'), voie, parZoom(8, .4, 12, 1.4, 17, 10)),
      trait('autoroutes', est('highway'), mele(voie, c.encre, .2), parZoom(6, .5, 12, 2.4, 17, 13)),
      { id: 'frontieres', type: 'line', source: 'fond', 'source-layer': 'boundaries', filter: est('country'), paint: { 'line-color': c['encre-2'], 'line-width': 1, 'line-dasharray': [3, 2] } },
      mots('altitudes', 'courbes', ['has', 'm'], 12, second, { 'text-field': ['to-string', ['get', 'alt']], 'symbol-placement': 'line' }, { source: 'courbes', minzoom: 13 }),
      mots('noms-routes', 'roads', est('major_road', 'minor_road'), 12, second, { 'symbol-placement': 'line' }, { minzoom: 14 }),
      { id: 'utiles', type: 'circle', source: 'fond', 'source-layer': 'pois', minzoom: 14, filter: est('drinking_water', 'shelter', 'alpine_hut', 'wilderness_hut', 'parking', 'station', 'train_station'), paint: { 'circle-radius': 3, 'circle-color': ['match', ['get', 'kind'], 'drinking_water', azur, second], 'circle-stroke-color': halo, 'circle-stroke-width': 1.5 } },
      mots('noms-utiles', 'pois', est('alpine_hut', 'wilderness_hut', 'station', 'train_station'), 12, second, { 'text-anchor': 'top', 'text-offset': [0, .5] }, { minzoom: 14 }),
      mots('lieux-dits', 'places', ['all', est('locality', 'neighbourhood', 'macrohood'), ['!', detail('city', 'town', 'village')]], 12, second, {}, { minzoom: 13 }),
      mots('noms-rivieres', 'water', ['all', forme('LineString'), est('river', 'canal')], 12, bleu, { 'symbol-placement': 'line', 'symbol-spacing': 400 }, { minzoom: 11 }),
      mots('villages', 'places', ['all', est('locality'), detail('village')], 13, texte, { 'symbol-sort-key': rang }, { minzoom: 11 }),
      mots('sommets', 'pois', ['all', est('peak', 'volcano', 'saddle'), ['has', 'name']], 12, texte,
        { 'text-field': ['concat', '▲ ', nom, ['case', ['has', 'elevation'], ['concat', '\n', ['to-string', ['get', 'elevation']], ' m'], '']], 'symbol-sort-key': ['-', 0, ['to-number', ['get', 'elevation'], 0]] }, { minzoom: 10 }),
      mots('villes', 'places', ['all', est('locality'), detail('city', 'town')], ['interpolate', ['linear'], ['zoom'], 6, 12, 14, ['match', ['get', 'kind_detail'], 'city', 20, 16]], texte, { 'symbol-sort-key': rang }),
      mots('noms-lacs', 'water', ['all', forme('Point'), est('water', 'lake', 'ocean', 'sea', 'bay')], 14, bleu, {}, { minzoom: 9 }),
      mots('pays', 'places', est('country'), 14, second, {}, { maxzoom: 7 }),
    ],
  };
}
