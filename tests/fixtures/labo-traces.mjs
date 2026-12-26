// Des sorties inventées avec leur tracé, pour le laboratoire : une boucle avec des côtes, un cardio qui baisse un peu au fil des mois à la
// même vitesse. Le tirage est toujours le même. Aucun lieu réel : le départ est au milieu de l'océan.
import { createRequire } from "node:module";
const TRACE = createRequire(import.meta.url)("../../js/core/trace.js");
const tirage = (graine) => { let a = graine >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
export const ACCORD = { granted: true, at: "2026-06-01T08:00:00.000Z", version: 1 };

/** Une trace d'une séance : un point toutes les dix secondes. mois : il y a combien de mois ; plus c'est vieux, plus le cœur bat haut. */
export function trace(l, { coeur = true, rand = tirage(7) } = {}) {
  const duree = (l.details.duration || 50) * 60, metres = l.val * 1000, t0 = Date.parse(l.date), mois = (Date.parse("2026-12-24T12:00:00Z") - t0) / (30 * 86400000), base = metres / duree, segs = [];
  let lat = 40, lon = -40, ele = 60, bat = 118;
  for (let s = 0; s <= duree; s += 10) {
    const pente = l.sport === "running" && Date.parse(l.date) % 5 ? Math.sin(s / 200) * 0.012 : Math.max(0, Math.sin(s / 260)) ** 3 * 0.08 - Math.max(0, Math.sin(s / 260 + Math.PI)) ** 3 * 0.08, v = base * (1 - pente * 2.6) * (1 + 0.1 * Math.sin(s / 330 + 1)) * (0.98 + rand() * 0.04), cap = s / 700;
    lat += (v * 10 * Math.cos(cap)) / 111195; lon += (v * 10 * Math.sin(cap)) / (111195 * Math.cos((lat * Math.PI) / 180)); ele += v * 10 * pente;
    const cible = 55 + v * 30 + pente * 200 + mois * 1.6 + (s / duree) * 3;
    bat += (cible - bat) * 0.12;
    segs.push({ lat, lon, ele, t: t0 + s * 1000, hr: coeur ? Math.round(bat + (rand() - 0.5) * 3) : null });
  }
  return TRACE.encoder({ segs: [segs] });
}

/** Ajoute aux données de démonstration les tracés de ces sports. accord : la personne a dit oui pour son cardio. */
export function avecTraces(d, { sports = ["running", "trail", "cycling"], accord = true, garder = 60, coeur = true } = {}) {
  const rand = tirage(20), courses = d.history.filter((l) => sports.includes(l.sport) && l.val > 0).slice(0, garder), cases = {};
  // Des sorties régulières : la même allure ou presque, pour qu'une comparaison ait un sens.
  for (const l of courses) { const v = (l.sport === "cycling" ? 26 : l.sport === "trail" ? 8.5 : 11) * (0.97 + rand() * 0.06), min = Math.round(40 + rand() * 25); l.val = Math.round((v * min) / 6) / 10; l.details = { ...l.details, duration: min, val1: l.val, val2: min, elevation: 60, bio: { rpe: 3 + Math.round(rand() * 2) } }; }
  d.rpc.titan_routes_v1 = courses.map((l, i) => {
    const id = `00000000-0000-4000-8000-${String(700000 + i).padStart(12, "0")}`;
    cases[id] = { id, eventId: l.client_event_id, sport: l.sport, startedAt: l.date, track: trace(l, { coeur, rand }) };
    return { id, eventId: l.client_event_id, sport: l.sport, startedAt: l.date, km: l.val };
  });
  d.rpc.titan_route_get_v1 = { __by: "p_id", cases };
  if (accord) d.authUser.user_metadata = { ...d.authUser.user_metadata, health_consent: ACCORD };
  return d;
}
