/* Quel nom a sa place. Un nom ne touche ni un autre nom, ni une autre bulle, ni le bord, ni les boutons du haut et du bas : sinon il attend que la
   place se libère. La bulle de devant passe d'abord, puis les grands moments. Pur : des rectangles et des ronds, en pixels. */
export const BORD = 12;
const croise = (a, b, e) => a.x < b.x + b.l + e && b.x < a.x + a.l + e && a.y < b.y + b.h + e && b.y < a.y + a.h + e;
const rond = (a, c, e) => { const dx = c.x - Math.max(a.x, Math.min(c.x, a.x + a.l)), dy = c.y - Math.max(a.y, Math.min(c.y, a.y + a.h)); return dx * dx + dy * dy < (c.r + e) * (c.r + e); };

/** Le rectangle d'un nom. cote : 1, la bulle est à droite et son nom à sa gauche ; -1, l'inverse ; 0, dessous. l, h : sa taille, déjà réduite.
    ou : à côté au milieu, un peu plus bas ou plus haut, ou dessous quand la place manque à côté. */
export const DECALE = { cote: 0, "un-peu-bas": 0.11, "un-peu-haut": -0.11, "plus-bas": 0.22, "plus-haut": -0.22, bas: 0.5, haut: -0.5 }, PLACES = [...Object.keys(DECALE), "sous"];
export function rectangle({ x, y, r, cote }, l, h, ou = "cote") {
  return cote && ou !== "sous" ? { x: cote > 0 ? x - r - 11 - l : x + r + 11, y: y + DECALE[ou] * r - h / 2, l, h } : { x: x - l / 2, y: y + r + (cote ? 7 : 18), l, h };
}
const rang = (b) => (Math.abs(b.d) < 0.6 ? -9 : b.d - b.taille);
/**
 * @param {{ id: string, x: number, y: number, r: number, cote: number, d: number, taille: number, tient: boolean, tailles: () => { large: number, l: number, h: number, ou: string }[] }[]} liste
 *   d : la profondeur, 0 devant. tient : ce nom est déjà écrit, il garde sa place plus facilement. tailles : ses mises en page, la préférée d'abord.
 * @param {{ id: string, x: number, y: number, r: number }[]} ronds  Toutes les bulles qu'on voit.
 * @param {{ W: number, H: number, haut: number, bas: number }} ecran  haut, bas : ce que prennent les boutons. @param {string|null} [dabord]  Celui que le clavier vient de choisir.
 * @returns {Map<string, { large: number, ou: string, x: number, y: number, l: number, h: number }>} Les noms à écrire, et où.
 */
export function placer(liste, ronds, { W, H, haut, bas }, dabord = null) {
  const pris = [], out = new Map();
  for (const b of [...liste].sort((a, c) => (c.id === dabord) - (a.id === dabord) || rang(a) - rang(c))) {
    const e = b.tient ? 6 : b.taille === 3 ? 8 : 11, bord = b.tient ? BORD : BORD + 5;
    for (const t of b.tailles()) {
      const q = rectangle(b, t.l, t.h, t.ou);
      if (q.x < bord || q.x + q.l > W - bord || q.y < haut || q.y + q.h > H - bas) continue;
      if (pris.some((p) => croise(q, p, e)) || ronds.some((c) => c.id !== b.id && rond(q, c, e))) continue;
      pris.push(q); out.set(b.id, { ...q, large: t.large, ou: t.ou }); break;
    }
  }
  return out;
}
