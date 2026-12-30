/* Les cinq rangements des bulles. Sans dépendance : l'écran s'en sert à chaque toucher. La liste arrive du plus récent au plus ancien, et le reste. Pur. */
export const TRIS = Object.freeze(["tout", "premieres", "records", "sports", "village"]);
/** L'ordre d'un tri. « sports » range par sport, le plus présent d'abord ; les autres gardent le temps. */
export function trier(liste, tri = "tout") {
  const l = liste.filter((b) => b.tris.includes(tri));
  if (tri !== "sports") return l;
  const n = {};
  for (const b of l) n[b.groupe] = (n[b.groupe] || 0) + 1;
  return [...l].sort((a, b) => n[b.groupe] - n[a.groupe] || (a.groupe < b.groupe ? -1 : a.groupe > b.groupe ? 1 : 0));
}
