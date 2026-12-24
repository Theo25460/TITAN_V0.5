/* Aperçu seulement : un tracé inventé, posé au milieu de l'océan, pour la fiche de la dernière course. Aucune donnée réelle. */
import type { TrainingLog } from "../src/core/types";
import type { Track } from "../src/lib/gpsTrack";

const ALLURES = [342, 336, 331, 334, 328, 325, 330, 322, 318, 326, 315];
export function traceInventee(log: TrainingLog): Track {
  const metres = Number(log.val) * 1000, pas = 20, n = Math.round(metres / pas), t0 = Date.parse(log.date);
  // Une boucle irrégulière, d'une longueur choisie : on dessine la forme, puis on la met à l'échelle.
  const forme = Array.from({ length: n + 1 }, (_, k) => {
    const a = (2 * Math.PI * k) / n, r = 1 + 0.28 * Math.sin(2 * a + 0.6) + 0.16 * Math.sin(3 * a) + 0.05 * Math.sin(7 * a);
    return { x: r * Math.cos(a) * 1.25, y: r * Math.sin(a) * 0.8 };
  });
  const tour = forme.slice(1).reduce((s, p, k) => s + Math.hypot(p.x - forme[k].x, p.y - forme[k].y), 0), echelle = metres / tour;
  let t = t0, fait = 0;
  const lat0 = 40, lon0 = -40, k = Math.cos((lat0 * Math.PI) / 180);
  const seg = forme.map((p, i) => {
    if (i) {
      const d = Math.hypot(p.x - forme[i - 1].x, p.y - forme[i - 1].y) * echelle;
      t += (d / 1000) * ALLURES[Math.min(ALLURES.length - 1, Math.floor(fait / 1000))] * 1000;
      fait += d;
    }
    return { lat: lat0 + (p.y * echelle) / 110574, lon: lon0 + (p.x * echelle) / (111320 * k), t: Math.round(t), acc: 5, alt: 40 + 25 * Math.sin((4 * Math.PI * i) / n) };
  });
  return { segs: [seg], rejected: 0 } as Track;
}
