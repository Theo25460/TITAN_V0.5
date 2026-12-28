/* Le relief et le cardio d'une séance (F39), les mêmes règles que le site (js/app/fiche.js) : ses points viennent du tracé gardé, sinon du profil
   resté avec la séance. Un trou de la montre n'est jamais relié. */
import type { TrainingLog } from "../core/types";
import type { Suite } from "./carte";

export type PointRelief = { km: number; alt: number | null; fc: number | null; seg: number };
const COLONNES = 240;
const sain = (a: unknown) => (typeof a === "number" && Number.isFinite(a) && a >= -500 && a <= 10000 ? a : null);

export function pointsRelief(log: TrainingLog, suite: Suite | null): PointRelief[] {
  if (suite) {
    const lus = suite.points.map((p) => ({ km: p.m / 1000, alt: sain(p.ele), fc: p.hr !== null && p.hr >= 30 && p.hr <= 250 ? p.hr : null, seg: p.seg }));
    if (lus.some((p) => p.alt !== null || p.fc !== null)) return lus;
  }
  let coupe = 0;
  const profil = (log.details?.gpxStats as { profile?: { distanceKm?: number; altitude?: number }[] } | undefined)?.profile;
  return (Array.isArray(profil) ? profil.slice(0, 160) : []).flatMap((p) => {
    const alt = sain(p?.altitude);
    if (!Number.isFinite(p?.distanceKm) || alt === null) { coupe++; return []; }
    return [{ km: p.distanceKm!, alt, fc: null, seg: coupe }];
  });
}
/** Les courbes, dans une boîte de `large` sur `haut`. `alt`, `fc` : les bornes dites, ou null quand la mesure manque. */
export type Relief = { alt: [number, number] | null; fc: [number, number] | null; aires: string[]; crete: string[]; pouls: string[]; axe: number[]; court: boolean };
export function relief(p: PointRelief[], large: number, haut: number): Relief | null {
  const x0 = p[0]?.km ?? 0, x1 = p.at(-1)?.km ?? 0;
  if (p.length < 2 || !(x1 > x0)) return null;
  const bornes = (cle: "alt" | "fc"): [number, number] | null => { let bas = Infinity, dessus = -Infinity, n = 0; for (const q of p) { const v = q[cle]; if (v !== null) { n++; if (v < bas) bas = v; if (v > dessus) dessus = v; } } return n > 1 ? [bas, dessus] : null; };
  const a = bornes("alt"), f = bornes("fc"), alt = a && a[1] - a[0] >= 1 ? a : null, fc = f && f[1] - f[0] >= 5 ? f : null;
  if (!alt && !fc) return null;
  const pas = Math.max(1, Math.floor(p.length / COLONNES)), garde = p.filter((q, i) => i % pas === 0 || i === p.length - 1 || q.seg !== p[i + 1]?.seg || q.seg !== p[i - 1]?.seg);
  const x = (q: PointRelief) => Math.round(((q.km - x0) / (x1 - x0)) * large * 10) / 10;
  const traits = (cle: "alt" | "fc", [bas, dessus]: [number, number]) => {
    const y = (v: number) => Math.round((0.94 - ((v - bas) / Math.max(dessus - bas, 20)) * 0.84) * haut * 10) / 10, l: { d: string; de: number; a: number; n: number }[] = [];
    let avant: number | null = null;
    for (const q of garde) {
      const v = q[cle];
      if (v === null) { avant = null; continue; }
      if (avant !== q.seg) l.push({ d: `M${x(q)} ${y(v)}`, de: x(q), a: x(q), n: 1 }); else { const t = l.at(-1)!; t.d += `L${x(q)} ${y(v)}`; t.a = x(q); t.n++; }
      avant = q.seg;
    }
    return l.filter((t) => t.n > 1);
  };
  const hauts = alt ? traits("alt", alt) : [];
  return { alt, fc, crete: hauts.map((t) => t.d), aires: hauts.map((t) => `${t.d}L${t.a} ${haut}L${t.de} ${haut}Z`), pouls: fc ? traits("fc", fc).map((t) => t.d) : [], axe: [0, 1 / 3, 2 / 3, 1].map((k) => x0 + (x1 - x0) * k), court: x1 - x0 < 10 };
}
/** Ce que chaque kilomètre a fait monter. Trois mètres au moins entre deux altitudes : en dessous, c'est le bruit de la montre. */
export function montees(points: PointRelief[], n: number): number[] | null {
  const p = points.filter((q) => q.alt !== null), monte = new Array<number>(n).fill(0);
  if (!n || p.length < n * 4) return null;
  let repere: number | null = null;
  for (const q of p) {
    const alt = q.alt!;
    if (repere === null || alt < repere) { repere = alt; continue; }
    if (alt - repere >= 3) { monte[Math.min(n - 1, Math.floor(q.km))]! += alt - repere; repere = alt; }
  }
  return monte.map(Math.round);
}
