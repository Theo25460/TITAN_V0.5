import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { arbreSouvenirs, bulles, trier, TRIS } from "../tools/grand-jeu/memoire/bulles.mjs";
import { seanceDeSouvenir, tempsSur } from "../tools/grand-jeu/memoire/mesures.mjs";
import { cadre, endroits, place } from "../tools/grand-jeu/memoire/arbre/place.mjs";
import { BORD, placer } from "../tools/grand-jeu/memoire/arbre/noms.mjs";
import { emballer } from "../tools/grand-jeu/memoire/arbre/emballer.mjs";
import { instant, viser } from "../tools/grand-jeu/memoire/arbre/passage.mjs";
import { fr } from "../tools/grand-jeu/memoire/langues/arbre/fr.mjs";
import { en } from "../tools/grand-jeu/memoire/langues/arbre/en.mjs";
import { de } from "../tools/grand-jeu/memoire/langues/arbre/de.mjs";
import { JOUR, journal, nomDuSport, village } from "../tools/grand-jeu/memoire/arbre/journal-essai.mjs";
import { essai, texte } from "../tools/grand-jeu/memoire/arbre/fabriquer.mjs";

const net = (t) => t.replace(/[\u00a0\u202f]/g, " ");
let n = 0;
const course = (jour, km, min, plus = {}, sport = "running") => ({ id: `t${++n}`, sport, unit: "km", val: km, date: `${jour}T10:00:00Z`, details: { ...(min ? { duration: min } : {}), timezone: "Europe/Paris", ...plus } });
const montre = (secondes, bouge, ecoule) => ({ gpxStats: { movingMinutes: bouge, elapsedMinutes: ecoule, splits: secondes.map((s, i) => ({ index: i + 1, distanceKm: 1, durationSeconds: s })) } });
const faire = (logs, o = {}) => bulles({ seances: logs.map(seanceDeSouvenir), complet: true, jour: "2026-12-29", nomDuSport: nomDuSport(), ...o });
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
  assert.ok(noms(l).includes("Premier 5 km") && noms(l).includes("Première course à pied"));
  assert.equal(l.find((b) => net(b.nom) === "5 km sous 30 minutes").jour, "2026-02-10");
});
test("une séance, une bulle ; supprimer la séance la corrige", () => {
  const a = course("2026-01-03", 5, 33), b = course("2026-02-03", 5.1, 32), l = faire([a, b]);
  assert.equal(new Set(l.map((x) => x.seance)).size, l.length);
  assert.ok(net(l.at(-1).phrase).includes("premier 5 km"), "le reste du jour se lit dedans");
  assert.equal(faire([b]).at(-1).jour, "2026-02-03"); assert.equal(net(faire([b]).at(-1).nom), "Première course à pied");
});
test("sans le journal complet, ni première fois ni record ; masquer retire, et rien d'autre", () => {
  const logs = [course("2026-01-03", 5, 33), course("2026-02-03", 10, 65)], l = faire(logs);
  assert.deepEqual(faire(logs, { complet: false }), []);
  assert.deepEqual(faire(logs, { masques: [l[0].id] }), l.slice(1));
});

const seances = journal().map(seanceDeSouvenir), toutes = bulles({ seances, complet: true, jour: JOUR, village: village(), nomDuSport: nomDuSport() });
test("beaucoup de souvenirs, des noms courts, des identifiants uniques", () => {
  assert.ok(toutes.length > 60); assert.equal(new Set(toutes.map((b) => b.id)).size, toutes.length);
  for (const b of toutes) { assert.ok(b.nom.length <= 34, b.nom); assert.ok(b.phrase.length <= 150, b.phrase); assert.ok(b.jour <= JOUR); assert.ok([1, 2, 3].includes(b.taille)); }
});
test("aucune bulle triste, aucune donnée de santé, aucun lieu, pas de genre pour la personne", () => {
  for (const b of toutes) assert.doesNotMatch(net(`${b.nom} ${b.phrase} ${b.chiffres.join(" ")}`), /malgré|baisse|moins bien|arrêté|pause|reprise|blessure|douleur|ressenti|cardiaque|bpm|kcal|\d kg de poids|abandon|échec|raté|détrui|cassé|content\b|contente|fier\b|fière/i);
  assert.ok(!toutes.some((b) => /^village vague/.test(b.quoi)));
  for (const b of toutes) assert.deepEqual(Object.keys(b).sort(), ["chiffres", "debut", "genre", "groupe", "id", "jour", "nom", "phrase", "quoi", "seance", "taille", "tris"]);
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
test("un total ne se lit jamais comme une seule séance ; « ton record » seulement s'il l'est encore", () => {
  const seances = journal().map(seanceDeSouvenir), metres = (s) => s.metres || 0, o = { complet: true, jour: JOUR };
  for (const [langue, tout, record] of [[fr, /en tout$/, /, ton record$/], [en, /in total$/, /, your record$/], [de, /^Insgesamt /, /, dein Rekord$/]]) {
    const L = bulles({ ...o, seances, langue }), cumuls = L.filter((b) => b.quoi.startsWith("cumul"));
    assert.ok(cumuls.length > 8, langue.code);
    for (const b of L) assert.equal(tout.test(b.nom), b.quoi.startsWith("cumul"), b.nom);
    const nage = L.filter((b) => b.quoi.startsWith("plus-loin") && b.groupe === "natation"), max = Math.max(...seances.map(metres));
    assert.ok(nage.length > 2);
    for (const b of nage) assert.equal(record.test(b.nom), metres(seances.find((s) => s.id === b.seance)) === max, b.nom);
  }
  // Une séance plus longue arrive, même de peu : l'ancienne n'est plus « ton record ».
  const [b] = bulles({ ...o, seances }).filter((x) => / ton record$/.test(x.nom)), s = seances.find((x) => x.id === b.seance);
  const plus = { ...s, id: "plus", metres: s.metres + 10, km: s.km && s.km + 0.01, debut: Math.max(...seances.map((x) => x.debut)) + 1000, jour: JOUR };
  assert.equal(bulles({ ...o, seances: [...seances, plus] }).find((x) => x.id === b.id).nom, b.nom.replace(", ton record", ""));
});
test("un seul souvenir : une grande bulle au milieu", () => {
  const { debut } = essai().fr; assert.equal(debut.souvenirs.length, 1); assert.equal(debut.souvenirs[0].nom, "Première course à pied");
  const c = cadre(390, 844), p = place(c, 0, -1, 3, 0.4, 1); assert.equal(p.x, 195); assert.ok(p.r > 80);
});
test("la page d'essai montre ce que les règles calculent, sans réseau", () => {
  const d = new URL("../tools/grand-jeu/memoire/arbre/", import.meta.url);
  assert.equal(readFileSync(new URL("souvenirs-essai.mjs", d), "utf8"), texte(), "relancer node tools/grand-jeu/memoire/arbre/fabriquer.mjs");
  for (const f of readdirSync(d)) if (/\.(html|css|mjs)$/.test(f) && f !== "film.mjs") assert.doesNotMatch(readFileSync(new URL(f, d), "utf8"), /https?:\/\/|fetch\(|localStorage|supabase/, f);
});

test("un souvenir masqué le reste quand sa bulle change de nom", () => {
  const a = course("2026-01-03", 5, 33), b = course("2026-02-03", 10.1, 70), avant = faire([a, b]), id = avant.find((x) => x.seance === b.id).id;
  assert.ok(faire([b]).some((x) => x.id === id), "même identifiant, autre nom"); assert.deepEqual(faire([b], { masques: [id] }), []);
  const e = arbreSouvenirs({ seances: [a, b].map(seanceDeSouvenir), complet: true, jour: JOUR, masques: [id, "seance partie"], nomDuSport: nomDuSport() });
  assert.deepEqual(e.masques, [id]); assert.equal(e.souvenirs.length, 2, "l'écran sait le remettre"); assert.deepEqual(JSON.parse(JSON.stringify(e)), e, "l'objet passe dans un message");
});
test("trois langues : les mêmes bulles, les mêmes clés, aucun trou, des noms qui tiennent", () => {
  const formes = (x) => (typeof x === "function" ? "f" : Array.isArray(x) ? x.map(formes) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, formes(v)])) : "t");
  for (const l of [en, de]) assert.deepEqual(formes({ ...l.bulles }), formes({ ...fr.bulles }), l.code);
  const [f, ...autres] = [fr, en, de].map((langue) => arbreSouvenirs({ seances, complet: true, jour: JOUR, village: village(), langue, nomDuSport: nomDuSport(langue.code) }));
  for (const x of autres) {
    assert.deepEqual(x.souvenirs.map((b) => [b.id, b.quoi, b.taille, b.tris]), f.souvenirs.map((b) => [b.id, b.quoi, b.taille, b.tris]));
    x.souvenirs.forEach((b, i) => { assert.ok(b.nom.length <= 40, b.nom); assert.ok(b.phrase.length <= 170, b.phrase); assert.doesNotMatch(`${b.nom}${b.phrase}`, /[{}'"]|undefined|–|—|\.\.\./, b.nom); assert.notEqual(b.phrase, f.souvenirs[i].phrase, b.phrase); });
  }
});
test("« d’aviron », « de tennis », « de BMX »", () => {
  assert.deepEqual(["Aviron", "Tennis", "BMX", "Haltérophilie", "Handball"].map((x) => fr.bulles.sport(x).desport), ["d’aviron", "de tennis", "de BMX", "d’haltérophilie", "de handball"]);
});
test("un nom n'apparaît que s'il a sa place : ni nom, ni bulle, ni bord touchés", () => {
  for (const [W, H] of [[360, 640], [390, 844], [430, 932], [1280, 800]]) for (const t of TRIS) {
    const c = cadre(W, H), l = trier(toutes, t), v = endroits(l);
    for (let i0 = 0; i0 < l.length; i0++) {
      const vus = l.map((b, i) => ({ id: b.id, taille: b.taille, cote: i % 2 ? 1 : -1, d: v[i] - v[i0], nom: b.nom, ...place(c, v[i] - v[i0], i % 2 ? 1 : -1, b.taille, (i * 0.37) % 1, l.length) })).filter((p) => p.vue > 0.3 && p.d < 20).map((p) => ({ ...p, force: p.nom }));
      const large = (n) => n.length * 8.2, noms = vus.filter((p) => p.d > -0.2 && p.d < 7).map((p) => ({ ...p, tient: false, tailles: () => ["cote", "bas", "haut", "sous"].flatMap((ou) => [190, 148, 112].map((m) => { const n = l.find((b) => b.id === p.id).nom, lignes = Math.ceil(large(n) / m); return { ou, large: m, l: Math.min(m, large(n)), h: lignes * 21 + 19 }; })) }));
      const la = [...placer(noms, vus, { W, H, haut: 60, bas: 62 })];
      for (const [id, a] of la) {
        assert.ok(a.x >= BORD && a.x + a.l <= W - BORD && a.y >= 60 && a.y + a.h <= H - 62);
        for (const [autre, b] of la) if (id !== autre) assert.ok(a.x + a.l <= b.x || b.x + b.l <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
        for (const p of vus) if (p.id !== id) assert.ok(Math.hypot(p.x - Math.max(a.x, Math.min(p.x, a.x + a.l)), p.y - Math.max(a.y, Math.min(p.y, a.y + a.h))) >= p.r);
      }
    }
  }
});
test("le passage part de l'image telle qu'elle est, finit dans la lumière, et se rejoue à l'envers", () => {
  const v = viser(780, 1688, 390, 844, { x: 0.25, y: 0.5, r: 0.02 }); assert.deepEqual([v.x, v.y, Math.round(v.r * 10) / 10], [97.5, 422, 7.8]);
  const large = viser(780, 1688, 844, 390, { x: 0.5, y: 0.5, r: 0.02 }); assert.deepEqual([large.x, large.y], [422, 195], "l'image couvre l'écran");
  const f = [195, 143], d = Math.hypot(390, 844), t0 = instant(0, v, f, d), t1 = instant(1, v, f, d);
  assert.deepEqual(t0, { zoom: 1, x: v.x, y: v.y, bouchon: 1, image: 1 }); assert.deepEqual([t1.x, t1.y, t1.image, t1.bouchon], [...f, 0, 0]);
  let z = 0; for (let t = 0; t <= 1; t += 0.02) { const i = instant(t, v, f, d); assert.ok(i.zoom >= z); z = i.zoom; }
});
test("l'écran s'emballe en un programme sans réseau, sans mémoire, sans texte exécuté, et une feuille qui ne sort pas de l'arbre", () => {
  const { js, css } = emballer(), root = {}; new Function("window", js)(root);
  assert.deepEqual(Object.keys(root), ["TitanArbreSouvenirs"]);
  for (const k of ["ouvrirArbre", "preparer"]) assert.equal(typeof root.TitanArbreSouvenirs[k], "function", k);
  assert.equal(root.TitanArbreSouvenirs.LUMIERE, "rgb(255, 242, 199)", "la couleur où finit la plongée de l'arbre du village");
  assert.doesNotMatch(js, /https?:|\bfetch\(|XMLHttp|localStorage|indexedDB|\beval\(|new Function|import\.meta|Math\.random/); assert.ok(js.length < 80_000, String(js.length));
  for (const [, regle] of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/(?:^|\})\s*([^{}@]+)\{/g)) for (const x of regle.split(/,(?![^()]*\))/)) assert.match(x.trim(), /^\.arbre-souvenirs/, x);
});
