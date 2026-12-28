// Le plan de travail d'une région : des tracés doux entre des places posées à la main, et le fichier au format de tools/atlas-3d/donnees/aube.region.json.
/** Une courbe douce entre deux lieux. Le sens de la courbe dépend du nom du chemin : le même dessin à chaque lancement. */
function courbe(id, [x1, y1], [x2, y2], n) {
  const d = Math.hypot(x2 - x1, y2 - y1), signe = [...id].reduce((t, c) => t + c.charCodeAt(0), 0) % 2 ? 1 : -1, ecart = signe * Math.min(34, d * 0.12);
  const [cx, cy] = [(x1 + x2) / 2 - ((y2 - y1) / d) * ecart * 2, (y1 + y2) / 2 + ((x2 - x1) / d) * ecart * 2];
  return Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [x1, y1].map((_, k) => Math.round((1 - t) ** 2 * [x1, y1][k] + 2 * t * (1 - t) * [cx, cy][k] + t * t * [x2, y2][k])); });
}
const points = (pack, id, n) => { const c = pack.chemins[id]; return courbe(id, pack.carte.lieux[c.a], pack.carte.lieux[c.b], n); };
export const traces = (pack) => Object.fromEntries(Object.keys(pack.chemins).map((id) => [id, points(pack, id, 9)]));

/** « lieu » et « chemin » ajoutent ce que la région a de particulier à chaque place et à chaque chemin ; « plus », à la région entière. */
export function region(pack, textes, { lieu = () => ({}), chemin = () => ({}), plus = {} } = {}) {
  const [L, H] = pack.carte.taille, zones = {};
  const places = Object.entries(pack.lieux).map(([id, l]) => {
    const [x, y] = pack.carte.lieux[id], works = Object.entries(pack.ouvrages).filter(([, o]) => o.lieu === id).map(([o, v]) => ({ id: o, name: textes.ouvrage[o], cost: v.cout, ...(v.choix ? { choices: Object.keys(v.choix) } : {}) }));
    const [x0, y0] = [Math.max(0, x - 200), Math.max(0, y - 190)];
    zones[id] = [x0, y0, Math.min(L, x + 200) - x0, Math.min(H, y + 150) - y0];
    return { id, name: textes.lieu[id], x, y, kind: l.type, ...(l.balise ? { beacon: textes.lieu[id] } : {}), ...(works.length ? { works } : {}), ...(l.epreuve ? { trial: l.epreuve } : {}), ...lieu(l) };
  });
  const paths = Object.entries(pack.chemins).map(([id, c]) => ({ id, a: c.a, b: c.b, cost: c.cout, ...chemin(c), pts: points(pack, id, 25) }));
  return { id: pack.id, version: pack.version, name: textes.carte.titre, size: pack.carte.taille, start: pack.depart, gate: pack.porte, beaconsToOpen: pack.balisesPorte, ...plus, places, paths, zones };
}
/** Le paquet, avec ses deux lignes dessinées remises à jour. */
export const redessiner = (source, tracesNeufs, eau) => source.replace(/^( {6})traces: .*$/m, (_, b) => `${b}traces: ${JSON.stringify(tracesNeufs)},`).replace(/^( {6})eau: .*$/m, (_, b) => `${b}eau: ${JSON.stringify(eau)},`);
