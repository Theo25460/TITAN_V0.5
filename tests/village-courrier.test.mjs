// Le courrier du village : les annonces, le mot d'arrivée, les lettres, le bilan et l'album. Ce qu'un compte a reçu ne se perd jamais, et rien ne se devine.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.TitanAtlas = require("../js/core/atlas-moteur.js");
const V = require("../js/core/village-moteur.js"); globalThis.TitanVillageVie = require("../js/core/village-vie.js");
globalThis.TitanVillagePhrases = require("../js/core/village-phrases.js");
require("../js/core/village-souvenirs.js"); require("../js/core/village-souvenirs-langues.js"); require("../js/core/village-lettres.js"); require("../mobile/src/core/village-langues.generated.js");
const C = require("../js/core/village-courrier.js"), AN = require("../js/core/annonces.js");

const OUVERT = "2026-01-05", SPORTS = ["course", "velo", "natation", "musculation"];
/** Un an de village : trois jours par semaine, un bâtiment dès qu'on peut. */
const JEU = (() => {
  const jours = Array.from({ length: 330 }, (_, n) => n).filter((n) => [0, 2, 4].includes(n % 7)), logs = jours.map((n, i) => ({
    id: `s${i}`, sport: ["course", "velo", "natation"][i % 3], date: V.plus(OUVERT, n), duration: 45 + (i % 5) * 6, distance: i % 3 === 2 ? 1500 : 6 + (i % 7), created_at: `${V.plus(OUVERT, n)}T18:00:00Z`, start_time: `${V.plus(OUVERT, n)}T17:00:00Z`,
  }));
  const seances = logs.map((l) => ({ jour: l.date, minutes: l.duration, cree: l.date }));
  let etat = V.nouvelle({ ouvert: OUVERT, graine: 7, pieces: 300 });
  const lignes = [];
  for (let n = 0; n <= 330; n++) {
    const r = V.avancer(etat, seances, V.plus(OUVERT, n)), dits = [...r.evenements];
    etat = r.etat;
    for (const id of Object.keys(V.BATIMENTS)) try { const g = V.agir(etat, { v: "batir", id }); etat = g.etat; dits.push(...g.evenements); } catch { /* pas encore */ }
    if (dits.length) lignes.push({ day: V.plus(OUVERT, n), told: dits });
  }
  return { etat, lignes, seances: logs.map(globalThis.TitanVillagePhrases.seanceDeTitan).filter(Boolean) };
})();
const v = C.village({ etat: JEU.etat, lignes: JEU.lignes, changes: {} }), jour = JEU.etat.jour;
const abonne = (m = C.VIDE()) => C.recu(m, { lettres: [], longs: [], pages: [], bilans: [], masques: [], plus: true });
const jourLe = (n) => V.plus(OUVERT, n);

test("chaque habitant laisse un mot le jour où il arrive, pour tout le monde", () => {
  const c = C.courrier({ v, seances: [], complet: false, jour, memoire: undefined }), mots = c.filter((x) => x.genre === "mot");
  assert.deepEqual(mots.map((x) => x.qui).sort(), globalThis.TitanVillageLettres.registre(v, jour).map((h) => h.id).sort(), "un mot par habitant du registre");
  assert.ok(mots.length >= 4 && mots.every((x) => x.texte.length > 20));
  assert.ok(mots.every((x) => x.neuf === (Date.parse(jour) - Date.parse(x.jour) < 14 * 86400000)) && C.recent(jour, jour) && !C.recent("2027-01-01", "2027-01-15"), "deux semaines après, il reste dans la boîte sans lever le drapeau");
  assert.deepEqual(c.map((x) => x.jour), [...c.map((x) => x.jour)].sort().reverse(), "du plus récent au plus ancien");
  assert.equal(C.courrier({ v, seances: [], complet: false, jour: mots[0].jour, memoire: C.voir(undefined, [mots[0].id]) }).find((x) => x.id === mots[0].id).neuf, false);
});
test("les annonces du village sont dans la boîte, celles de la cloche n'y sont pas", () => {
  const ligne = (id, placement) => ({ id, title: "Le village ouvre", message: "Il t'attend.", type: "info", placement, starts_at: "2026-12-20T08:00:00Z", is_active: true });
  const annonces = AN.lire([ligne("a1", "mailbox"), ligne("a2", "all")], { maintenant: Date.parse("2026-12-29T10:00:00Z") });
  assert.deepEqual(C.courrier({ v, seances: [], complet: false, jour, memoire: undefined, annonces }).filter((x) => x.genre === "annonce").map((x) => x.id), ["annonce/a1"]);
});

test("une année avec TITAN+ : une ou deux lettres par mois, jamais deux le même jour, un bilan par mois fini", () => {
  let m = abonne();
  for (let n = 1; n <= 330; n++) {
    const la = JEU.lignes.filter((l) => l.day <= jourLe(n)), ici = C.village({ etat: { ...JEU.etat, jour: jourLe(n) }, lignes: la, changes: {} }), s = JEU.seances.filter((x) => x.jour <= jourLe(n));
    const neufs = C.duJour({ v: ici, seances: s, complet: true, jour: jourLe(n), memoire: m });
    m = C.ajouter(m, neufs, { compte: true });
    assert.deepEqual(C.duJour({ v: ici, seances: s, complet: true, jour: jourLe(n), memoire: m }), {}, "demandé deux fois le même jour : rien de plus");
  }
  assert.ok(m.lettres.length >= 10 && m.lettres.length <= 22, String(m.lettres.length));
  assert.equal(new Set(m.lettres.map((x) => x.jour)).size, m.lettres.length);
  assert.deepEqual(m.bilans, ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11"].map((x) => `2026-${x}`));
  for (const langue of ["fr", "en", "de"]) {
    const c = C.courrier({ v, seances: JEU.seances, complet: true, memoire: m, langue }), l = c.filter((x) => x.genre === "lettre"), b = c.filter((x) => x.genre === "bilan");
    assert.equal(l.length, m.lettres.length, langue); assert.equal(b.length, 11, langue);
    assert.ok([...l, ...b].every((x) => x.texte.length > 40 && !/[{}]|undefined|null/.test(x.texte)), langue);
  }
  const sans = C.courrier({ v, seances: JEU.seances, complet: true, memoire: { ...m, plus: false } });
  assert.equal(sans.filter((x) => x.genre === "lettre").length, m.lettres.length, "TITAN+ fini : tout ce qui a été reçu reste");
  assert.equal(C.courrier({ v, seances: [], complet: false, memoire: m }).some((x) => x.genre === "lettre" || x.genre === "bilan"), false, "carnet incomplet : on attend");
});
test("sans TITAN+, sans carnet entier ou sans avoir lu le compte, aucune lettre ne part", () => {
  const o = { v, seances: JEU.seances, complet: true, jour, memoire: abonne() };
  assert.notDeepEqual(C.duJour(o), {}, "le témoin : avec tout, le bilan arrive");
  assert.deepEqual(C.duJour({ ...o, memoire: { ...abonne(), plus: false } }), {});
  assert.deepEqual(C.duJour({ ...o, memoire: { ...abonne(), lu: false } }), {});
  assert.deepEqual(C.duJour({ ...o, complet: false }), {});
});

test("ce qui part au compte : par lots, une réponse suit sa lettre, et le serveur a le dernier mot", () => {
  let m = C.ajouter(abonne(), { lettres: [{ id: "marthe/pluie", jour: "2026-03-01" }], bilans: ["2026-02"] }, { compte: true });
  const parti = C.envoi(m);
  assert.deepEqual(parti, { lettres: [{ id: "marthe/pluie", jour: "2026-03-01" }], bilans: ["2026-02"] });
  m = C.ajouter(m, { lettres: [{ id: "marthe/pluie", jour: "2026-03-01", choix: "oui" }] }, { compte: true }); // répondu pendant l'envoi
  m = C.recu(m, { lettres: parti.lettres, longs: [], pages: [], bilans: parti.bilans, plus: true }, parti);
  assert.equal(m.lettres[0].choix, "oui");
  assert.deepEqual(C.envoi(m), { lettres: [{ id: "marthe/pluie", jour: "2026-03-01", choix: "oui" }] });
  assert.equal(C.ajouter(m, { lettres: [{ id: "marthe/pluie", jour: "2026-03-01", choix: "non" }] }, { compte: true }).lettres[0].choix, "oui", "une réponse ne change pas");
  m = C.recu(m, { lettres: [], longs: [], pages: [], bilans: [], plus: false }, C.envoi(m));
  assert.deepEqual([m.lettres, m.plus, C.envoi(m)], [[], false, null], "refusée faute de TITAN+ : elle s'en va");
  let gros = C.ajouter(undefined, { pages: Array.from({ length: 250 }, (_, i) => V.plus(OUVERT, i)) }, { compte: true }), tours = 0;
  for (let e; (e = C.envoi(gros)); tours++) gros = C.recu(gros, null, e);
  assert.deepEqual([tours, gros.pages.length], [3, 250]);
});
test("un autre appareil a reçu une autre lettre le même jour : celle du compte reste", () => {
  const m = C.ajouter(abonne(), { lettres: [{ id: "marthe/pluie", jour: "2026-03-01" }] }, { compte: true });
  assert.deepEqual(C.recu(m, { lettres: [{ id: "gil/pont", jour: "2026-03-01" }], plus: true }).lettres, [{ id: "gil/pont", jour: "2026-03-01" }]);
});
test("sans compte rien n'attend ; le compte créé ensuite garde ce qui a été dit", () => {
  const m = C.voir(C.ajouter(undefined, { longs: [{ id: "long/marthe/mois", jour: "2026-03-01" }] }, { compte: false }), ["mot/marthe"]);
  assert.equal(C.envoi(m), null);
  assert.deepEqual([C.envoi(C.suivre(m)), C.suivre(m).vus, C.suivre(undefined)], [{ longs: m.longs }, ["mot/marthe"], undefined]);
});

test("l'album : la première page est à tout le monde, une page ouverte le reste, les autres viennent avec TITAN+", () => {
  const o = { v, seances: JEU.seances, complet: true, jour }, libre = C.album({ ...o, memoire: C.VIDE() });
  assert.ok(libre.length >= 12, String(libre.length));
  assert.deepEqual([libre[0].ouverte, libre.slice(1).some((p) => p.ouverte)], [true, false]);
  assert.ok(C.album({ ...o, memoire: abonne() }).every((p) => p.ouverte && p.titre && p.phrase));
  const garde = C.album({ ...o, memoire: { ...C.VIDE(), pages: [libre[3].jour] } });
  assert.deepEqual(garde.filter((p) => p.ouverte).map((p) => p.jour), [libre[0].jour, libre[3].jour]);
  assert.deepEqual(C.album({ ...o, complet: false, memoire: abonne() }), []);
});

test("une lettre dit qui l'écrit, et les deux réponses quand elle pose une question, dans la langue de la personne", () => {
  let m = abonne();
  for (let n = 0; n <= 330; n++) {
    const j = jourLe(n), la = { v: { ...v, evenements: v.evenements.filter((e) => e.jour <= j) }, seances: JEU.seances.filter((s) => s.jour <= j), complet: true, jour: j };
    m = C.ajouter(m, C.duJour({ ...la, memoire: m }), { compte: true });
  }
  const lettres = (langue) => C.courrier({ v, seances: JEU.seances, complet: true, memoire: m, langue }).filter((x) => x.genre === "lettre"), fr = lettres("fr"), questions = fr.filter((x) => x.choix.length);
  assert.ok(fr.length >= 6 && questions.length >= 1, `${fr.length} lettres, ${questions.length} questions`);
  assert.ok(fr.every((x) => JEU.etat.progres.habitants[x.qui] && x.choisi === null && Array.isArray(x.choix)));
  assert.ok(questions.every((x) => x.choix.length === 2 && x.choix.every((r) => r.id && r.texte)));
  for (const langue of ["en", "de"]) { const l = lettres(langue).find((x) => x.lettre === questions[0].lettre); assert.deepEqual(l.choix.map((r) => r.id), questions[0].choix.map((r) => r.id)); assert.notEqual(l.texte, questions[0].texte); }
  const [q] = questions, apres = C.ajouter(m, { lettres: [{ id: q.lettre, jour: q.jour, choix: q.choix[1].id }] }, { compte: true });
  assert.equal(C.courrier({ v, seances: JEU.seances, complet: true, memoire: apres }).find((x) => x.lettre === q.lettre).choisi, q.choix[1].id);
});
