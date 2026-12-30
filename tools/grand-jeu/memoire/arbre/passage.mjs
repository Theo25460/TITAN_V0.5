/* Le passage : l'image du village se rapproche, le creux du tronc grandit, et c'est par lui qu'on voit la lumière. En sortant, le même, à l'envers.
   Rien n'est dessiné ici : l'arbre, le tronc et le creux sont ceux de l'image reçue. On y perce seulement un trou, là où l'appelant dit qu'est le creux. */
import { lisse } from "./place.mjs";

/** Où est le creux, en pixels de l'écran. creux : { x, y, r } en parts de l'image (x et r : de sa largeur ; y : de sa hauteur). L'image couvre l'écran. */
export function viser(L, H, W, HH, creux) {
  const k = Math.max(W / L, HH / H), x0 = (W - L * k) / 2, y0 = (HH - H * k) / 2;
  return { k, x0, y0, x: x0 + creux.x * L * k, y: y0 + creux.y * H * k, r: Math.max(5, creux.r * L * k) };
}
/** Un instant du passage. t : 0 au village, 1 dans l'arbre. fuite : le point de lumière, une fois dedans. */
export function instant(t, v, fuite, diagonale) {
  const zoom = Math.exp(Math.log(Math.min(90, (1.5 * diagonale) / v.r)) * Math.pow(Math.min(1, t / 0.72), 1.55)), g = lisse(0.04, 0.6, t);
  return { zoom, x: v.x + (fuite[0] - v.x) * g, y: v.y + (fuite[1] - v.y) * g, bouchon: 1 - lisse(0, 0.2, t), image: 1 - lisse(0.52, 0.74, t) };
}

/** @param {HTMLElement} boite  La couche au-dessus de la lumière. @param {{ image: CanvasImageSource, creux: {x: number, y: number, r: number} }} village */
export function passage(boite, { image, creux }, W, H, finesse) {
  const L = image.naturalWidth || image.videoWidth || image.width, HH = image.naturalHeight || image.videoHeight || image.height;
  if (!(L > 0 && HH > 0) || ![creux?.x, creux?.y, creux?.r].every(Number.isFinite)) return null;
  const v = viser(L, HH, W, H, creux), toile = () => { const c = document.createElement("canvas"); c.width = Math.round(W * finesse); c.height = Math.round(H * finesse); const x = c.getContext("2d"); x.scale(finesse, finesse); return [c, x]; };
  // Un trou plus haut que large, aux bords doux : comme un creux dans une écorce.
  const ovale = (c, dedans, dehors) => { c.save(); c.translate(v.x, v.y); c.scale(1, 1.45); const g = c.createRadialGradient(0, 0, v.r * dedans, 0, 0, v.r * dehors); g.addColorStop(0, "#000"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(-W * 2, -H * 2, W * 4, H * 4); c.restore(); };
  const peindre = (c) => c.drawImage(image, v.x0, v.y0, L * v.k, HH * v.k), [a, ca] = toile(), [b, cb] = toile();
  try { peindre(ca); ca.globalCompositeOperation = "destination-out"; ovale(ca, 0.7, 1.05); peindre(cb); cb.globalCompositeOperation = "destination-in"; ovale(cb, 1.1, 1.6); } catch { return null; }
  boite.replaceChildren(a, b); boite.style.transformOrigin = `${v.x}px ${v.y}px`;
  const diagonale = Math.hypot(W, H);
  return {
    /** @returns {[number, number]} l'écart entre le creux et le point de lumière : tout l'intérieur le suit. */
    montrer(t, fuite) { const i = instant(t, v, fuite, diagonale); boite.style.transform = `translate(${(i.x - v.x).toFixed(2)}px,${(i.y - v.y).toFixed(2)}px) scale(${i.zoom.toFixed(4)})`; boite.style.opacity = i.image.toFixed(3); b.style.opacity = i.bouchon.toFixed(3); return [i.x - fuite[0], i.y - fuite[1]]; },
    fermer() { boite.replaceChildren(); boite.removeAttribute("style"); for (const c of [a, b]) c.width = c.height = 0; },
  };
}
