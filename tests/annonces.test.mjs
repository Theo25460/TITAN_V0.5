// Les annonces de l'administration : lesquelles se montrent, où, et dans quelle langue. La boîte aux lettres, la cloche et le bandeau lisent la même liste.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const A = createRequire(import.meta.url)("../js/core/annonces.js");

const MAINTENANT = Date.parse("2026-12-29T10:00:00Z");
const annonce = (o = {}) => ({ id: "a1", title: "Le village ouvre", message: "Il t'attend dans l'Aventure.", type: "info", placement: "mailbox", cta_label: null, cta_url: null, starts_at: "2026-12-20T08:00:00Z", ends_at: null, is_active: true, translations: {}, ...o });
const lire = (o, reste = {}) => A.lire([annonce(o)], { maintenant: MAINTENANT, ...reste });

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
  for (const mauvais of [null, undefined, {}, [null], [3]]) assert.deepEqual(A.lire(mauvais, { maintenant: MAINTENANT }), []);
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
