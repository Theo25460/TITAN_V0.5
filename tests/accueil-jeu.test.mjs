// L'Accueil n'a qu'une ligne de jeu : le personnage (F23), les trouvailles (F25) ou le hameau (F24). La règle : js/core/accueil.js, « jeu ».
// Le chemin déjà fait vers la prochaine étape décide ; à moins de dix points, la moins vue récemment passe ; trois jours actifs de suite, et elle laisse la place.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
for (const m of ["core/format", "training-store", "sport-insights", "core/sports-catalog", "core/sports", "core/sport-contracts", "core/effort", "core/progress"]) require(`../js/${m}.js`);
globalThis.TitanSports.ensure();
const A = require("../js/core/accueil.js"), P = require("../js/core/personnage.js"), H = require("../js/core/hameau.js"), T = require("../js/core/trouvailles.js"), G = require("../js/core/grande-scene.js");

const c = (id, part, neuf = false) => ({ id, part, neuf }), J = "2026-12-28", ids = ["personnage", "trouvailles", "hameau"];
const choix = (candidats, memoire, jour = J, actifs = 10) => A.jeu(candidats, memoire, { jour, actifs });
const vues = (v) => ({ vues: v });

test("une seule ligne de jeu : celle dont le chemin est le plus avancé, un gain pas encore regardé avant tout", () => {
  assert.equal(choix([], {}).id, null);
  assert.equal(choix([c("personnage", 0.4), c("trouvailles", 0.7), c("hameau", 0.2)], {}).id, "trouvailles");
  assert.equal(choix([c("personnage", 0, true), c("trouvailles", 0.7), c("hameau", 0.2)], {}).id, "personnage");
  // Tout est fini, ou le nombre n'est pas connu : après les autres, jamais une ligne vide.
  assert.equal(choix([c("personnage", null), c("hameau", 0)], {}).id, "hameau");
  assert.equal(choix([c("personnage", null), c("trouvailles", undefined)], null).id, "personnage");
});

test("à moins de dix points d'écart, la moins vue récemment passe ; à dix points, non", () => {
  const deux = (a, b) => [c("personnage", a), c("trouvailles", b)];
  assert.equal(choix(deux(0.65, 0.7), vues({ trouvailles: "2026-12-27" })).id, "personnage");
  assert.equal(choix(deux(0.6, 0.7), vues({ trouvailles: "2026-12-27" })).id, "trouvailles");
  assert.equal(choix([c("personnage", 0.5), c("trouvailles", 0.5), c("hameau", 0.5)], vues({ personnage: "2026-12-26", trouvailles: "2026-12-27", hameau: "2026-12-20" })).id, "hameau");
});

test("trois jours actifs de suite, et la ligne laisse la place ; un jour sans séance ne compte pas", () => {
  const trois = [c("personnage", 0.3), c("trouvailles", 0.9), c("hameau", 0.1)], vu = [];
  let memoire = null;
  for (const [jour, actifs] of [["2027-01-01", 1], ["2027-01-02", 1], ["2027-01-03", 2], ["2027-01-04", 3], ["2027-01-05", 4], ["2027-01-06", 5]]) { const r = choix(trois, memoire, jour, actifs); memoire = r.memoire; vu.push(r.id); }
  assert.deepEqual(vu, ["trouvailles", "trouvailles", "trouvailles", "trouvailles", "personnage", "trouvailles"]);
  // Seule, elle reste.
  memoire = null;
  for (let i = 1; i <= 6; i++) { const r = choix([c("trouvailles", 0.9)], memoire, `2027-01-0${i}`, i); memoire = r.memoire; assert.equal(r.id, "trouvailles"); }
});

test("dans la journée, la ligne ne change pas sous les yeux ; une séance la fait choisir de nouveau", () => {
  const avant = choix([c("personnage", 0.5), c("trouvailles", 0.5)], vues({ personnage: "2026-12-27" }));
  assert.equal(avant.id, "trouvailles");
  assert.equal(choix([c("personnage", 0.9), c("trouvailles", 0.5)], avant.memoire).id, "trouvailles");
  assert.equal(choix([c("personnage", 0.9), c("trouvailles", 0.5)], avant.memoire, J, 11).id, "personnage");
  assert.deepEqual(choix([c("personnage", 0.9), c("trouvailles", 0.5)], avant.memoire).memoire, avant.memoire);
  // Une ligne qui n'existe plus (drapeau fermé) ne bloque rien.
  assert.equal(choix([c("personnage", 0.1)], avant.memoire).id, "personnage");
});

test("la mémoire de l'appareil est relue sans confiance", () => {
  for (const m of [undefined, null, 4, "x", [], { vues: 3 }, { vues: { trouvailles: 7 } }, { id: "autre", n: "beaucoup", vues: null }, { trouvailles: J }]) {
    const r = choix([c("personnage", 0.2), c("trouvailles", 0.8)], m);
    assert.equal(r.id, "trouvailles");
    assert.deepEqual(r.memoire, { id: "trouvailles", n: 1, actifs: 10, vues: { trouvailles: J } });
  }
});

test("la part du chemin : entre l'étape d'avant et la suivante, jamais moins que rien ; null quand tout est fini", () => {
  const seances = (n) => Array.from({ length: n }, (_, i) => seance(new Date(2026, 0, 1 + i), "running")), o = { visiteur: true, now: new Date(2027, 0, 1) };
  assert.equal(P.part(P.etat(seances(8), o)), 0.5); // 6 → 10
  assert.equal(P.part(P.etat(seances(4), { ...o, memoire: { acquis: 10, vu: 10 } })), 0);
  assert.equal(P.part(P.etat(seances(4), { ...o, entier: false })), null);
  assert.equal(H.part(H.etat(seances(9), o)), 0.5); // 6 → 12
  assert.equal(H.part(H.etat(seances(145), o)), null);
  assert.equal(T.part(T.etat(seances(3), o)), 0.3); // trois trouvailles sur les dix de la page
  assert.equal(T.part(T.etat(seances(3), { ...o, entier: false })), null);
});

function seance(d, sport) { const t = new Date(d); t.setHours(9, 0, 0, 0); const id = `s${t.getTime()}`; return { id, client_event_id: id, sport, date: t.toISOString(), created_at: t.toISOString(), val: 5, duration: 40, details: { duration_minutes: 40, source: "manual" } }; }

/** Une année : trois séances par semaine, l'Accueil ouvert chaque jour ou les seuls jours de sport. curieux : la personne ouvre la ligne qui annonce un gain. */
function annee({ sports, chaqueJour, curieux }) {
  const logs = [], vu = Object.fromEntries(ids.map((id) => [id, 0])), o = (now, memoire) => ({ visiteur: true, now, memoire }), mem = { personnage: null, trouvailles: null, hameau: null };
  let memoire = null, ouvertures = 0, actifs = 0, n = 0;
  for (let i = 0; i < 364; i++) {
    const jour = new Date(2026, 0, 5 + i), now = new Date(2026, 0, 5 + i, 20), bouge = [0, 2, 5].includes(i % 7);
    if (bouge) logs.push(seance(jour, sports[n++ % sports.length]));
    actifs = n;
    const e = { personnage: P.etat(logs, o(now, mem.personnage)), trouvailles: T.etat(logs, o(now, mem.trouvailles)), hameau: H.etat(logs, o(now, mem.hameau)) };
    const retenir = { personnage: (vue) => P.retenir(mem.personnage, e.personnage, { vue }), trouvailles: (vue) => T.retenir(mem.trouvailles, e.trouvailles, { vue }), hameau: (vu) => H.retenir(mem.hameau, e.hameau, { vu }) };
    const neuf = {
      personnage: () => (e.personnage.suivante ? P.PIECES[e.personnage.rang - 1]?.jours || 0 : 730) > (mem.personnage?.vu || 0),
      trouvailles: () => T.retenir(null, e.trouvailles).eues.some((id) => !mem.trouvailles?.vues.includes(id)),
      hameau: () => e.hameau.stade > (mem.hameau?.vu || 1) || e.hameau.habitants.some((h) => !mem.hameau?.vus.includes(h)),
    };
    if (bouge) { // la grande scène de fin de séance en montre une, dans l'ordre du chef d'orchestre
      const { grande } = G.choisir({ personnage: neuf.personnage(), trouvaille: neuf.trouvailles(), hameau: neuf.hameau() });
      const nom = grande && (grande.quoi === "trouvaille" ? "trouvailles" : grande.quoi);
      for (const id of ids) mem[id] = retenir[id](id === nom);
    }
    if (!bouge && !chaqueJour) continue;
    const modules = { personnage: P, trouvailles: T, hameau: H }, r = A.jeu(ids.map((id) => ({ id, neuf: neuf[id](), part: modules[id].part(e[id]) })), memoire, { jour: globalThis.TitanFormat.dateKey(jour), actifs });
    memoire = r.memoire; ouvertures++; vu[r.id]++;
    if (curieux && neuf[r.id]()) mem[r.id] = retenir[r.id](true);
  }
  return Object.fromEntries(ids.map((id) => [id, vu[id] / ouvertures]));
}

test("une année à trois séances par semaine : chacune des trois paraît au moins un jour sur cinq", () => {
  for (const sports of [["running"], ["running", "strength_training", "yoga"], ["swimming", "swimming", "football", "climbing"]]) for (const chaqueJour of [true, false]) for (const curieux of [true, false]) {
    const parts = annee({ sports, chaqueJour, curieux });
    for (const id of ids) assert.ok(parts[id] >= 0.2, `${id} : ${Math.round(parts[id] * 100)} % (${sports}, ${chaqueJour}, ${curieux})`);
  }
});
