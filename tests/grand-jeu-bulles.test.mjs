import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { bulles, trier, TRIS } from "../tools/grand-jeu/memoire/bulles.mjs";
import { seanceDeSouvenir, tempsSur } from "../tools/grand-jeu/memoire/mesures.mjs";
import { cadre, endroits, place } from "../tools/grand-jeu/memoire/arbre/place.mjs";
import { JOUR, journal, nomDuSport, village } from "../tools/grand-jeu/memoire/arbre/journal-essai.mjs";
import { essai, texte } from "../tools/grand-jeu/memoire/arbre/fabriquer.mjs";

const net = (t) => t.replace(/[\u00a0\u202f]/g, " ");
let n = 0;
const course = (jour, km, min, plus = {}, sport = "running") => ({ id: `t${++n}`, sport, unit: "km", val: km, date: `${jour}T10:00:00Z`, details: { ...(min ? { duration: min } : {}), timezone: "Europe/Paris", ...plus } });
const montre = (secondes, bouge, ecoule) => ({ gpxStats: { movingMinutes: bouge, elapsedMinutes: ecoule, splits: secondes.map((s, i) => ({ index: i + 1, distanceKm: 1, durationSeconds: s })) } });
const faire = (logs, o = {}) => bulles({ seances: logs.map(seanceDeSouvenir), complet: true, jour: "2026-12-29", nomDuSport, ...o });
const noms = (l) => l.map((b) => net(b.nom));

test("un temps sur 5 km : la séance entière le prouve, une estimation jamais", () => {
  assert.equal(tempsSur(course("2026-01-01", 5.01, 28.7))(5), 28.7);
  assert.equal(tempsSur(course("2026-01-01", 5.4, 29))(5), 29, "5,4 km en 29 min contiennent 5 km en moins de 29 min");
  assert.equal(tempsSur(course("2026-01-01", 4.9, 28))(5), null, "4,9 km ne sont pas 5 km");
  assert.equal(tempsSur(course("2026-01-01", 10, 56))(5), 56, "pas la moitié de 56 : on ne sait pas comment les kilomètres se répartissent");
  assert.equal(tempsSur(course("2026-01-01", 5.1, null))(5), null, "sans durée, rien");
  assert.equal(tempsSur(course("2026-01-01", 5.1, 29, { extras: { distance_unknown: true } }))(5), null);
});
test("les arrêts comptent : une montre en pause ne fait pas un meilleur temps", () => {
  assert.equal(tempsSur(course("2026-01-01", 5.02, 29.5, { gpxStats: { movingMinutes: 29.5, elapsedMinutes: 34 } }))(5), 34);
  assert.ok(!noms(faire([course("2026-01-01", 5.02, 29.5, { gpxStats: { movingMinutes: 29.5, elapsedMinutes: 34 } })])).some((x) => x.includes("30 minutes")));
});
test("cinq kilomètres de montre qui se suivent, la pause ajoutée ; un kilomètre manquant ne prouve rien", () => {
  const s = [360, 290, 290, 290, 290, 290, 360];
  assert.equal(Math.round(tempsSur(course("2026-01-01", 7, 36.2, montre(s, 36.2, 36.2)))(5) * 100), Math.round(1450 / 60 * 100));
  assert.ok(Math.abs(tempsSur(course("2026-01-01", 7, 36.2, montre(s, 36.2, 39.2)))(5) - (1450 / 60 + 3)) < 1e-9);
  const troue = montre(s, 36.2, 36.2); troue.gpxStats.splits.splice(3, 1);
  assert.equal(tempsSur(course("2026-01-01", 7, 36.2, troue))(5), 36.2);
  const sansTotal = montre(s, 36.2, null); assert.equal(tempsSur(course("2026-01-01", 7, 36.2, sansTotal))(5), 36.2);
});
test("le tapis et les temps impossibles ne donnent pas de palier", () => {
  assert.deepEqual(seanceDeSouvenir(course("2026-01-01", 5, 24, {}, "treadmill")).temps, {});
  assert.deepEqual(seanceDeSouvenir(course("2026-01-01", 5, 9)).temps, {});
});
test("« 5 km sous 30 minutes » n'arrive qu'une fois, et le meilleur palier suffit", () => {
  const l = faire([course("2026-01-03", 3, 20), course("2026-01-10", 5, 33), course("2026-02-10", 5, 29), course("2026-03-10", 5, 28), course("2026-04-10", 5, 24.5)]);
  assert.deepEqual(noms(l).filter((x) => x.startsWith("5 km")), ["5 km sous 25 minutes", "5 km sous 30 minutes"]);
  assert.ok(noms(l).includes("Premier 5 km") && noms(l).includes("Premier running"));
  assert.equal(l.find((b) => net(b.nom) === "5 km sous 30 minutes").jour, "2026-02-10");
});
test("une séance, une bulle ; supprimer la séance la corrige", () => {
  const a = course("2026-01-03", 5, 33), b = course("2026-02-03", 5.1, 32), l = faire([a, b]);
  assert.equal(new Set(l.map((x) => x.seance)).size, l.length);
  assert.ok(net(l.at(-1).phrase).includes("premier 5 km"), "le reste du jour se lit dedans");
  assert.equal(faire([b]).at(-1).jour, "2026-02-03"); assert.equal(net(faire([b]).at(-1).nom), "Premier running");
});
test("sans le journal complet, ni première fois ni record ; masquer retire, et rien d'autre", () => {
  const logs = [course("2026-01-03", 5, 33), course("2026-02-03", 10, 65)], l = faire(logs);
  assert.deepEqual(faire(logs, { complet: false }), []);
  assert.deepEqual(faire(logs, { masques: [l[0].id] }), l.slice(1));
});

const seances = journal().map(seanceDeSouvenir), toutes = bulles({ seances, complet: true, jour: JOUR, village: village(), nomDuSport });
test("beaucoup de souvenirs, des noms courts, des identifiants uniques", () => {
  assert.ok(toutes.length > 60); assert.equal(new Set(toutes.map((b) => b.id)).size, toutes.length);
  for (const b of toutes) { assert.ok(b.nom.length <= 34, b.nom); assert.ok(b.phrase.length <= 150, b.phrase); assert.ok(b.jour <= JOUR); assert.ok([1, 2, 3].includes(b.taille)); }
});
test("aucune bulle triste, aucune donnée de santé, aucun lieu, pas de genre pour la personne", () => {
  for (const b of toutes) assert.doesNotMatch(net(`${b.nom} ${b.phrase} ${b.chiffres.join(" ")}`), /malgré|baisse|moins bien|arrêté|pause|reprise|blessure|douleur|ressenti|cardiaque|bpm|kcal|\d kg de poids|abandon|échec|raté|détrui|cassé|content\b|contente|fier\b|fière/i);
  assert.ok(!toutes.some((b) => /^village vague/.test(b.id)));
  for (const b of toutes) assert.deepEqual(Object.keys(b).sort(), ["chiffres", "debut", "genre", "groupe", "id", "jour", "nom", "phrase", "seance", "taille", "tris"]);
});
test("les tris rangent sans rien inventer ; les sports se suivent", () => {
  for (const t of TRIS) { const l = trier(toutes, t); assert.ok(l.length); assert.ok(l.every((b) => toutes.includes(b))); }
  assert.ok(trier(toutes, "records").every((b) => b.seance)); assert.ok(trier(toutes, "village").every((b) => !b.seance));
  const g = trier(toutes, "sports").map((b) => b.groupe); assert.equal(g.filter((x, i) => x !== g[i - 1]).length, new Set(g).size);
});
test("douze noms lisibles au plus, dans l'écran, où que l'on soit", () => {
  for (const [W, H] of [[360, 640], [390, 844], [430, 932], [1280, 800]]) for (const t of TRIS) {
    const c = cadre(W, H), l = trier(toutes, t), v = endroits(l);
    for (let cam = 0; cam <= v.at(-1); cam += 0.5) {
      const vus = l.map((b, i) => place(c, v[i] - cam, i % 2 ? 1 : -1, b.taille, (i * 0.37) % 1, l.length)).filter((p) => p.nom > 0.5);
      assert.ok(vus.length <= 12 && vus.length >= 1); for (const p of vus) assert.ok(p.x > 0 && p.x < W && p.y > 0 && p.y < H);
    }
  }
});
test("un seul souvenir : une grande bulle au milieu", () => {
  const { debut } = essai(); assert.equal(debut.length, 1); assert.equal(debut[0].nom, "Premier running");
  const c = cadre(390, 844), p = place(c, 0, -1, 3, 0.4, 1); assert.equal(p.x, 195); assert.ok(p.r > 80);
});
test("la page d'essai montre ce que les règles calculent, sans réseau", () => {
  const d = new URL("../tools/grand-jeu/memoire/arbre/", import.meta.url);
  assert.equal(readFileSync(new URL("souvenirs-essai.mjs", d), "utf8"), texte(), "relancer node tools/grand-jeu/memoire/arbre/fabriquer.mjs");
  for (const f of readdirSync(d)) if (/\.(html|css|mjs)$/.test(f) && f !== "film.mjs") assert.doesNotMatch(readFileSync(new URL(f, d), "utf8"), /https?:\/\/|fetch\(|localStorage|supabase/, f);
});
