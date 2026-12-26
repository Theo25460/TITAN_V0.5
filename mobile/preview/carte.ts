/* Aperçu seulement : la carte des sorties (N4), derrière #Route?id=00000000-0000-4000-8000-00000000c000, #PrivateZones et &state=carte. Cinq passages inventés sur une même côte, posés au
   milieu de l'océan. &state=nue : une sortie sans altitude. Aucune donnée réelle. */
import { trace } from "../src/lib/trace";
import type { Seg } from "../src/lib/gpsTrack";
import { previewState } from "./state";

const hash = typeof window !== "undefined" ? decodeURIComponent(window.location.hash) : "", nue = hash.includes("state=nue");
export const CARTE = ["Route", "PrivateZones", "Privacy"].includes(previewState.route) || hash.includes("state=carte");
const JOUR = 86_400_000, T0 = Date.UTC(2026, 11, 20, 8, 12), LAT = 40, LON = -40, K = Math.cos((LAT * Math.PI) / 180);
const relief = (m: number) => 420 + (m < 1800 ? 6 * Math.sin(m / 160) : m < 5600 ? (m - 1800) * 0.105 + 8 * Math.sin(m / 240) : m < 7400 ? 399 + 14 * Math.sin((m - 5600) / 260) : Math.max(0, 399 - (m - 7400) * 0.082) + 6 * Math.sin(m / 210));

function sortie(facteur: number, t0: number) {
  const seg: Record<string, unknown>[] = [], total = 12600, pas = 15;
  let t = t0;
  const lieu = (m: number) => { const a = (m / total) * 2 * Math.PI, r = 1550 * (1 + 0.3 * Math.sin(2 * a + 0.5) + 0.14 * Math.sin(3 * a) + 0.06 * Math.sin(6 * a)); return { x: r * Math.cos(a) * 1.15, y: r * Math.sin(a) }; };
  const n = total / pas;
  for (let i = 0; i <= n; i++) {
    const m = i * pas, p = lieu(m), pente = relief(m + 60) - relief(m - 60), allure = 318 + Math.max(-40, pente * 9) + 14 * Math.sin(m / 700);
    if (i) t += (pas / 1000) * (allure / facteur) * 1000 + (Math.abs(m - 6300) < 1 ? 95_000 : 0);
    seg.push({ lat: LAT + p.y / 110574, lon: LON + p.x / (111320 * K), t: Math.round(t), acc: 5, alt: nue ? null : relief(m), altAcc: 4, hr: Math.round(138 + Math.max(0, pente) * 2.6 + 5 * Math.sin(m / 900)), power: null });
  }
  return { segs: [seg as unknown as Seg], pauses: [] as [number, number][], t1: t };
}
export const id = (n: number) => `00000000-0000-4000-8000-00000000c00${n}`;
const lignes = [[0, 1, 0], [1, 0.93, -7], [2, 1.05, -19], [3, 0.97, -40], [4, 0.9, -76]].map(([n, f, j]) => {
  const t0 = T0 + j! * JOUR, s = sortie(f!, t0);
  return { id: id(n!), sport: "trail", startedAt: new Date(t0).toISOString(), distanceM: 12600, durationS: Math.round((s.t1 - t0) / 1000), ascentM: nue ? null : 446, points: s.segs[0]!.length, eventId: null, name: n ? null : "Boucle des crêtes", origin: "recorded", summary: { v: 1, movingS: 4310, stoppedS: 95 }, track: trace().encoder(s, { t0 }) };
});
const prevu = { ...lignes[0]!, id: id(9), origin: "planned", name: "Tour du plateau", durationS: 0, summary: null };
export const traceApercu = () => lignes[0]!.track!;

let zones = [{ id: "z1", name: "Maison", lat: 40.0121, lon: -39.9874, radiusM: 400 }, { id: "z2", name: "Travail", lat: 40.0413, lon: -40.0212, radiusM: 200 }];
if (previewState.empty) zones = [];
export function reponseCarte(nom: string, args: Record<string, unknown>): unknown {
  const sans = ({ track: _t, ...r }: (typeof lignes)[number]) => r;
  switch (nom) {
    case "titan_routes_v2": case "titan_routes_v1": return [...lignes, prevu].map((r) => sans(r as (typeof lignes)[number]));
    case "titan_route_get_v2": case "titan_route_get_v1": return [...lignes, prevu].find((r) => r.id === args.p_id) ?? null;
    case "titan_routes_near_v1": return lignes.map(({ id: i, sport, startedAt, distanceM }) => ({ id: i, sport, startedAt, distanceM }));
    case "titan_stretches_v1": return [];
    case "titan_stretch_save_v1": return { id: id(8) };
    case "titan_private_zones_v1": return zones;
    case "titan_private_zone_save_v1": return { id: args.p_id ?? "z9", created: !args.p_id };
    default: return null;
  }
}
