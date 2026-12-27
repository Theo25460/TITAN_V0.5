// F18 : la même séance, chacun son sport (js/core/meme-seance.js). Une forme d'effort en durées, appliquée à n'importe quel sport ; aucune allure,
// aucun classement, et la version courte compte pareil.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
const require = createRequire(import.meta.url);
const M = require("../js/core/meme-seance.js"), St = require("../js/core/structure.js");
const JOUR = 86400000, ID = "66666666-6666-4666-8666-666666666666";
const seance = (plus = {}) => ({ id: ID, min: 45, times: 5, seconds: 240, rest: 120, startsAt: new Date(0).toISOString(), endsAt: new Date(3 * JOUR).toISOString(), me: "joined", mine: false, done: 0, total: 3, iDid: null, people: [], ...plus });

test("la forme de la fiche : 45 minutes, dont cinq fois 4 minutes difficiles, 2 minutes faciles entre deux", () => {
  const f = M.forme({ min: 45, times: 5, seconds: 240 });
  assert.deepEqual(f, { min: 45, times: 5, seconds: 240, rest: 120 });
  assert.equal(M.repos(60), 60); assert.equal(M.repos(300), 180);
  assert.deepEqual(M.forme({ min: 40, times: 0 }), { min: 40, times: 0, seconds: 0, rest: 0 }, "une séance tranquille est une forme aussi");
});

test("course, vélo et natation suivent la même forme : des durées, jamais une distance ni une allure", () => {
  const f = M.forme({ min: 45, times: 5, seconds: 240 });
  const trois = ["running", "cycling", "swimming"].map((s) => M.pourSport(f, s));
  for (const [i, s] of trois.entries()) {
    assert.ok(St.valide(s), "le format de la séance structurée (N2)");
    assert.equal(s.parts[0].sport, ["running", "cycling", "swimming"][i]);
    assert.doesNotMatch(JSON.stringify(s), /"(?:km|m|kg|reps|from)":/);
  }
  const sansSport = trois.map(({ parts: [{ sport: _, ...reste }] }) => JSON.stringify(reste));
  assert.equal(new Set(sansSport).size, 1, "la même forme pour les trois");
  assert.deepEqual(trois[0].parts[0].plan, { min: 45 });
  assert.equal(trois[0].parts[0].blocks[0].sets.length, 5);
  assert.deepEqual(trois[0].parts[0].blocks[0].sets[0], { plan: { s: 240 } });
});

test("une forme tranquille n'a aucun moment difficile, et reste une séance structurée juste", () => {
  const s = M.pourSport(M.forme({ min: 30, times: 0 }), "yoga");
  assert.deepEqual(s, { v: 1, parts: [{ sport: "yoga", plan: { min: 30 } }] });
  assert.ok(St.valide(s));
});

test("ce que l'on règle tient toujours dans la durée, avec dix minutes faciles au moins autour", () => {
  for (const min of M.MINUTES) for (const times of M.FOIS) for (const seconds of M.CHACUN) {
    const f = M.regler({ min, times, seconds });
    assert.ok(M.tient(f), JSON.stringify({ min, times, seconds, f }));
    assert.equal(f.min, min, "la durée choisie ne change pas toute seule");
    if (M.tient({ min, times, seconds })) assert.deepEqual([f.times, f.seconds], [times, times ? seconds : 0]);
  }
  assert.equal(M.tient({ min: 20, times: 8, seconds: 480 }), false);
  assert.equal(M.tient({ min: 45, times: 5, seconds: 240 }), true);
});

test("plus courte : la même forme en moins long, une seule fois, et elle garde des moments difficiles s'il y en avait", () => {
  assert.deepEqual(M.plusCourte(M.forme({ min: 45, times: 5, seconds: 240 })), { min: 30, times: 3, seconds: 240, rest: 120 });
  for (const min of M.MINUTES) for (const times of M.FOIS) for (const seconds of M.CHACUN) {
    const f = M.regler({ min, times, seconds }), c = M.plusCourte(f);
    assert.ok(c.min < f.min && c.min >= 10, JSON.stringify({ f, c }));
    assert.ok(c.times <= f.times); assert.equal(c.times > 0, f.times > 0);
    assert.ok(M.tient(c) || c.min < 20, JSON.stringify(c));
    assert.ok(c.times * c.seconds + Math.max(0, c.times - 1) * c.rest <= c.min * 60);
  }
});

test("le dessin : une crête par moment difficile, toutes de la même hauteur, chacune à sa place dans le temps", () => {
  const f = M.forme({ min: 45, times: 5, seconds: 240 }), p = M.profil(f);
  assert.equal(p.hauts.length, 5);
  assert.equal(p.ligne[0].x, 0); assert.equal(p.ligne.at(-1).x, 1);
  for (let i = 1; i < p.ligne.length; i++) assert.ok(p.ligne[i].x >= p.ligne[i - 1].x, "le temps avance");
  assert.ok(p.ligne.every(({ x, y }) => x >= 0 && x <= 1 && y >= 0 && y <= 1));
  assert.equal(new Set(p.hauts.map(([, , y]) => y)).size, 1);
  for (const [de, a] of p.hauts) assert.ok(Math.abs((a - de) * 45 * 60 - 240) < 1e-6);
  assert.ok(Math.abs((p.hauts[1][0] - p.hauts[0][1]) * 45 * 60 - 120) < 1e-6);
  assert.equal(M.profil(M.forme({ min: 40, times: 0 })).hauts.length, 0);
});

test("où j'en suis : invitation, à faire, encore possible après la date, faite, passée", () => {
  const la = (d, jours) => M.etape(d, jours * JOUR);
  assert.equal(la(seance({ me: "invited" }), 1), "invitee");
  assert.equal(la(seance(), 1), "aFaire");
  assert.equal(la(seance(), 4), "encore", "en retard, elle se fait toujours");
  assert.equal(la(seance(), 11), "passee");
  assert.equal(la(seance({ iDid: "running" }), 1), "faite");
  assert.equal(la(seance({ iDid: "running" }), 4), "passee", "faite, elle se range quand le temps est passé");
  assert.equal(la(seance({ me: "invited" }), 4), "passee", "une invitation ancienne ne reste pas");
});

test("une seule carte : celle qui finit d'abord parmi ce que je n'ai pas faite, puis ce qui est fait ; après la date, une ligne suffit", () => {
  const a = seance({ id: "a", endsAt: new Date(3 * JOUR).toISOString() }), b = seance({ id: "b", endsAt: new Date(2 * JOUR).toISOString() }), c = seance({ id: "c", iDid: "cycling", endsAt: new Date(1.5 * JOUR).toISOString() }), tard = seance({ id: "t", endsAt: new Date(0.5 * JOUR).toISOString() });
  const { carte, rangs, recues, passees } = M.ranger([a, b, c, tard, seance({ id: "i", me: "invited" }), seance({ id: "p", iDid: "running", endsAt: new Date(0.2 * JOUR).toISOString() })], JOUR);
  assert.equal(carte.id, "b");
  assert.deepEqual(rangs.map((x) => x.id), ["a", "c", "t"]);
  assert.deepEqual(recues.map((x) => x.id), ["i"]);
  assert.deepEqual(passees.map((x) => x.id), ["p"]);
  assert.equal(M.ranger([tard], JOUR).carte, null, "après la date, elle ne prend plus la grande place");
  assert.deepEqual(M.ranger(null, JOUR), { carte: null, rangs: [], recues: [], passees: [] });
});

test("une réponse abîmée du serveur ne casse rien", () => {
  assert.equal(M.lire(null), null);
  assert.equal(M.lire({ id: ID, min: "x" }), null);
  assert.equal(M.lire({ ...seance(), times: 200 }), null);
  const d = M.lire({ ...seance(), people: null, done: 9, total: 3 });
  assert.deepEqual(d.people, []); assert.equal(d.done, 3, "jamais plus de personnes que le groupe");
});

test("mes séances qui peuvent compter : faites depuis l'envoi, confirmées, la plus récente d'abord", () => {
  const log = (id, jour, plus = {}) => ({ id: `00000000-0000-4000-8000-00000000000${id}`, sport: "running", date: new Date(jour * JOUR).toISOString(), ...plus });
  const l = [log(1, 0.5), log(2, 2), log(3, -1), log(4, 1, { syncStatus: "pending" }), log(5, 9), { ...log(6, 1), id: "local-6" }, log(7, 11)];
  assert.deepEqual(M.siennes(l, seance(), 10.5 * JOUR).map((x) => x.id.at(-1)), ["5", "2", "1"]);
  // Le jour de l'envoi compte en entier : « aujourd'hui » sans heure s'écrit midi. La veille, non.
  const envoi = new Date(2026, 11, 27, 15, 30), le = (j, h) => ({ id: `0000000${j}-0000-4000-8000-000000000000`, date: new Date(2026, 11, j === 6 ? 26 : 27, h).toISOString(), sport: "running" });
  const aMidi = { ...seance(), startsAt: envoi.toISOString(), endsAt: new Date(envoi.getTime() + 3 * JOUR).toISOString() };
  assert.deepEqual(M.siennes([le(6, 23), le(7, 0), le(8, 12)], aMidi, envoi.getTime() + JOUR).map((x) => x.id[7]), ["8", "7"]);
  assert.deepEqual(M.siennes(undefined, seance(), JOUR), []);
});

test("le nombre de fois que la personne vient de toucher gagne : c'est la durée de chacun qui s'adapte", () => {
  for (const min of M.MINUTES) for (const times of M.FOIS.filter((n) => n && M.CHACUN.some((s) => M.tient({ min, times: n, seconds: s })))) for (const seconds of M.CHACUN) {
    const f = M.regler({ min, times, seconds }, "times");
    assert.equal(f.times, times, `${min} ${times} ${seconds}`);
    assert.equal(f.min, min);
    assert.ok(f.seconds <= seconds && M.tient(f));
  }
  // Sans dire ce qui vient d'être touché, la durée de chacun reste et le nombre baisse.
  assert.deepEqual([M.regler({ min: 45, times: 8, seconds: 240 }).times, M.regler({ min: 45, times: 8, seconds: 240 }).seconds], [6, 240]);
});
