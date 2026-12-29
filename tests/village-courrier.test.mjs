// Le courrier du village : les annonces, le mot d'arrivée, les lettres, le bilan et l'album. Ce qu'un compte a reçu ne se perd jamais, et rien ne se devine.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.TitanAtlas = require("../js/core/atlas-moteur.js");
const V = require("../js/core/village-moteur.js"); globalThis.TitanVillageVie = require("../js/core/village-vie.js");
globalThis.TitanVillagePhrases = require("../js/core/village-phrases.js");
require("../js/core/village-souvenirs.js"); require("../js/core/village-souvenirs-langues.js"); require("../js/core/village-lettres.js"); require("../mobile/src/core/village-langues.generated.js");
const C = require("../js/core/village-courrier.js");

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

const MAINTENANT = Date.parse("2026-12-29T10:00:00Z");
const annonce = (o = {}) => ({ id: "a1", title: "Le village ouvre", message: "Il t'attend dans l'Aventure.", type: "info", placement: "mailbox", cta_label: null, cta_url: null, starts_at: "2026-12-20T08:00:00Z", ends_at: null, is_active: true, translations: {}, ...o });
const lire = (o, reste = {}) => C.annonces([annonce(o)], { maintenant: MAINTENANT, ...reste });

test("une annonce : au village ou dans la cloche ; une maintenance est toujours dans la cloche, et en bandeau le jour même", () => {
  assert.deepEqual(lire().map((a) => [a.id, a.jour, a.boite, a.cloche, a.bandeau, a.lien]), [["annonce/a1", "2026-12-20", true, false, false, null]]);
  assert.deepEqual(lire({ placement: "all" }).map((a) => [a.boite, a.cloche]), [[false, true]]);
  assert.deepEqual(lire({ placement: "shop" }).map((a) => [a.boite, a.cloche]), [[false, false]]);
  assert.deepEqual(lire({ type: "maintenance" }).map((a) => [a.boite, a.cloche, a.bandeau]), [[true, true, false]], "annoncée avant");
  assert.equal(lire({ type: "maintenance", ends_at: "2026-12-29T20:00:00Z" })[0].bandeau, true, "le jour où elle a lieu");
  assert.equal(lire({ type: "maintenance", starts_at: "2026-12-29T06:00:00Z" })[0].bandeau, true);
  assert.equal(lire({ type: "maintenance", ends_at: "2026-12-29T23:30:00Z" }, { decale: -60 })[0].bandeau, false, "le jour de la personne, pas celui du serveur");
});
test("pas encore, déjà finie, éteinte ou vide : rien", () => {
  for (const o of [{ starts_at: "2027-01-02T08:00:00Z" }, { ends_at: "2026-12-28T08:00:00Z" }, { is_active: false }, { title: "" }, { message: "   " }, { starts_at: "n'importe quoi" }]) assert.deepEqual(lire(o), [], JSON.stringify(o));
  for (const mauvais of [null, undefined, {}, [null], [3]]) assert.deepEqual(C.annonces(mauvais, { maintenant: MAINTENANT }), []);
});
test("les trois langues : une traduction à moitié faite laisse le français entier", () => {
  const translations = { en: { title: "The village opens", message: "It is waiting.", cta_label: "Go" }, de: { title: "Das Dorf öffnet" } }, lien = { cta_label: "J'y vais", cta_url: "/aventure" };
  assert.deepEqual(lire({ translations, ...lien }, { langue: "en" }).map((a) => [a.titre, a.texte, a.lien]), [["The village opens", "It is waiting.", { href: "/aventure", libelle: "Go" }]]);
  assert.equal(lire({ translations, ...lien }, { langue: "de" })[0].titre, "Le village ouvre");
  assert.equal(lire({ translations: undefined }, { langue: "en" })[0].titre, "Le village ouvre", "avant la migration");
});
test("un lien d'annonce ne mène qu'à une page de TITAN, et le texte est du texte", () => {
  for (const cta_url of ["https://ailleurs.example", "//ailleurs.example", "/\\ailleurs.example", "javascript:alert(1)", "/a b", " /a"]) assert.equal(lire({ cta_label: "Voir", cta_url })[0].lien, null, cta_url);
  assert.equal(lire({ title: "A\u202eB\u0007", message: "un\ndeux" })[0].titre, "AB");
  assert.equal(lire({ message: "un\ndeux" })[0].texte, "un\ndeux");
});

test("chaque habitant laisse un mot le jour où il arrive, pour tout le monde", () => {
  const c = C.courrier({ v, seances: [], complet: false, memoire: undefined }), mots = c.filter((x) => x.genre === "mot");
  assert.deepEqual(mots.map((x) => x.qui).sort(), globalThis.TitanVillageLettres.registre(v, jour).map((h) => h.id).sort(), "un mot par habitant du registre");
  assert.ok(mots.length >= 4 && mots.every((x) => x.texte.length > 20 && x.neuf));
  assert.deepEqual(c.map((x) => x.jour), [...c.map((x) => x.jour)].sort().reverse(), "du plus récent au plus ancien");
  assert.equal(C.courrier({ v, seances: [], complet: false, memoire: C.voir(undefined, [mots[0].id]) }).find((x) => x.id === mots[0].id).neuf, false);
});
test("les annonces du village sont dans la boîte, celles de la cloche n'y sont pas", () => {
  const annonces = [...lire(), ...C.annonces([annonce({ id: "a2", placement: "all" })], { maintenant: MAINTENANT })];
  assert.deepEqual(C.courrier({ v, seances: [], complet: false, memoire: undefined, annonces }).filter((x) => x.genre === "annonce").map((x) => x.id), ["annonce/a1"]);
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
