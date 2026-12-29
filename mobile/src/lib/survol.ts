/* Revoir une sortie en 3D (F39). La carte du téléphone (MapLibre Native) ne sait pas encore donner du relief au sol, comme le site : c'est le parcours
   lui-même qui se lève, à la hauteur de chaque point, au-dessus d'une carte inclinée. Rien ici ne demande le réseau. */
import { carte, type Suite } from "./carte";

const RAD = Math.PI / 180, MORCEAUX = 260;
export const PENCHE = 58;
/** Une sortie plate reste lisible, une montagne ne sort pas de l'écran : le plus haut point monte au sixième de la sortie, entre deux et six fois sa taille. */
export function exagere(denivele: number, total: number) { return Math.max(2, Math.min(6, (total / 14) / Math.max(20, denivele))); }
/** Vers où l'on va à cette distance : la direction du tracé un peu plus loin, pas celle du dernier point. */
export function cap(s: Suite, m: number): number {
  const C = carte(), avance = Math.max(150, Math.min(700, s.total * 0.05)), a = C.au(s, Math.max(0, Math.min(m, s.total - avance) - avance * 0.3)), b = C.au(s, Math.min(s.total, m + avance));
  return Math.atan2((b.lon - a.lon) * Math.cos(a.lat * RAD), b.lat - a.lat) / RAD;
}
/** Le plus court chemin d'un cap à l'autre : la caméra ne fait jamais le grand tour. */
export const versCap = (de: number, a: number, part: number) => de + ((((((a - de) % 360) + 540) % 360) - 180) * part);
export const zoomDe = (total: number) => Math.max(12, Math.min(15.2, 15 - Math.log2(Math.max(1, total / 3000)) * 0.75));
/** Vingt secondes pour un tour de quartier, une minute pour une grande sortie. */
export const temps = (total: number) => Math.max(20, Math.min(60, 14 + Math.sqrt(total) * 0.22)) * 1000;
/** Sans altitude, rien ne se lève : la carte du parcours dit déjà tout. */
export function survolPossible(s: Suite): boolean {
  let n = 0;
  for (const p of s.points) if (p.ele !== null) n++;
  return s.total >= 500 && n >= 10 && n >= s.points.length / 2;
}

type Mur = { type: "Feature"; properties: { m: number; haut: number }; geometry: { type: "Polygon"; coordinates: [number, number][][] } };
type Ligne = { type: "Feature"; properties: { m: number }; geometry: { type: "LineString"; coordinates: [number, number][] } };
/** Le parcours levé, en morceaux : chacun porte la distance où il finit, pour que la partie déjà faite se colore sans refaire le dessin.
    Un trou de la montre reste un trou. */
export function lever(s: Suite) {
  const C = carte(), eles = s.points.map((p) => p.ele).filter((e): e is number => e !== null);
  let bas = Infinity, dessus = -Infinity;
  for (const e of eles) { if (e < bas) bas = e; if (e > dessus) dessus = e; }
  const k = exagere(dessus - bas, s.total), large = Math.max(4, Math.min(22, s.total / 1400)), murs: Mur[] = [], lignes: Ligne[] = [], socle = large * 1.5;
  for (const [de, a] of s.tronc) {
    const m0 = s.points[de]!.m, m1 = s.points[a]!.m, n = Math.max(1, Math.round(((m1 - m0) / s.total) * MORCEAUX));
    if (!(m1 > m0)) continue;
    // Entre les bornes du tronçon : au bord, `au` pourrait répondre par le voisin.
    const pts = Array.from({ length: n + 1 }, (_, i) => (i === 0 ? s.points[de]! : i === n ? s.points[a]! : C.au(s, m0 + ((m1 - m0) * i) / n)));
    for (let i = 0; i < n; i++) {
      const p = pts[i]!, q = pts[i + 1]!, lat = 111195, lon = lat * Math.cos(p.lat * RAD), dx = (q.lon - p.lon) * lon, dy = (q.lat - p.lat) * lat, l = Math.hypot(dx, dy);
      const m = m0 + ((m1 - m0) * (i + 1)) / n;
      lignes.push({ type: "Feature", properties: { m }, geometry: { type: "LineString", coordinates: [[p.lon, p.lat], [q.lon, q.lat]] } });
      if (l < 0.5 || p.ele === null || q.ele === null) continue;
      const nx = (-dy / l) * (large / 2) / lon, ny = (dx / l) * (large / 2) / lat;
      murs.push({ type: "Feature", properties: { m, haut: Math.round(socle + ((p.ele + q.ele) / 2 - bas) * k) }, geometry: { type: "Polygon", coordinates: [[[p.lon + nx, p.lat + ny], [q.lon + nx, q.lat + ny], [q.lon - nx, q.lat - ny], [p.lon - nx, p.lat - ny], [p.lon + nx, p.lat + ny]]] } });
    }
  }
  return { murs: { type: "FeatureCollection" as const, features: murs }, lignes: { type: "FeatureCollection" as const, features: lignes } };
}
