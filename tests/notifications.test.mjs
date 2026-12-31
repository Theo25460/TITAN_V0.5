// L1 (NAV-24) : la liste de la cloche. Une ligne, une action ; rien n'est inventé, rien ne presse.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
globalThis.titanIcon = (n, c = "") => `<svg class="t-icon ${c}" data-i="${n}"></svg>`;
require("../js/textes/fr.js");
globalThis.TitanCime = require("../js/core/cime.js");
globalThis.TitanSocialDigest = require("../js/core/social-digest.js");
Object.assign(globalThis.TitanUI = globalThis.TitanUI || {}, require("../js/ui/base.js"), require("../js/ui/commandes.js"));
const { lignes, compte } = require("../js/app/notifications.js");
const now = Date.parse("2026-12-24T12:00:00Z");
const defi = { id: "c1", title: "Duel du week-end", metric: "distance_km", target: 30, status: "active", my_status: "invited", ends_at: "2026-12-29T12:00:00Z" };
const vue = { requests_in: [{ id: "u1", name: "Nadia", avatar: "artisan" }], challenges: [defi, { ...defi, id: "c2", my_status: "joined" }, { ...defi, id: "c3", status: "ended" }] };
const coach = { liens: [{ id: "l1", coach_name: "Hélène", taches: [{ id: "t1", title: "Fractionné", status: "proposed" }, { id: "t2", title: "Faite", status: "completed" }], messages: [{ id: "m1", mine: false, read: false }, { id: "m2", mine: false, read: true }, { id: "m3", mine: true, read: false }] }] };

test("une demande d'ami : le nom, et « Accepter » à droite", () => {
  const [l] = lignes({ vue, now });
  assert.deepEqual([l.id, l.portrait, l.titre, l.action.libelle, l.action.geste, l.action.cible], ["ami-u1", "/assets/renaissance/artisan-s.webp", "Nadia te demande en ami", "Accepter", "ami", "u1"]);
});

test("un défi reçu se relève depuis la liste ; un défi déjà rejoint ou terminé n'y est pas", () => {
  const l = lignes({ vue, now }).filter((x) => x.id.startsWith("defi"));
  assert.equal(l.length, 1);
  assert.equal(l[0].titre, "Défi reçu : Duel du week-end");
  assert.match(l[0].detail, /30 km.*29 déc/);
  assert.deepEqual([l[0].action.libelle, l[0].action.geste, l[0].action.cible], ["Relever", "defi", "c1"]);
});

test("le coach : une séance proposée et un message non lu, jamais une séance faite ni mon propre message", () => {
  const l = lignes({ vue: null, coach, now });
  assert.deepEqual(l.map((x) => x.titre), ["Hélène te propose Fractionné", "Hélène t’a écrit"]);
  assert.ok(l.every((x) => x.action.href === "/coaching"));
});

test("les nouvelles remplacent « Depuis ta dernière visite » : ni suggestion, ni doublon des demandes d'ami, un lien vers la Communauté", () => {
  const nouvelles = { requestsIn: 1, cheersReceived: 2, friendMoments: { count: 0, latest: [] }, friendsActive: [], cordees: [], duo: { status: "invited", partner: "Inès" }, challengesEnded: [], memories: [], suggestion: { kind: "cordee", pace: "douce", activeDays28: 2, friends: 1 } };
  const l = lignes({ vue, nouvelles, now });
  assert.deepEqual(l.map((x) => x.id), ["ami-u1", "defi-c1", "duo-invited", "cheers"]);
  assert.equal(l[3].action.href, "/social#moments");
  assert.equal(l[2].action.href, "/social#duo");
});

test("le point de la cloche compte ce qui attend une réponse, pas les nouvelles", () => {
  const nouvelles = { cheersReceived: 5, duo: { status: "invited", partner: "Inès" }, cordees: [{ id: "k", route: "aube", status: "active", myStatus: "invited" }] };
  // F3 : la séance proposée et le message se comptent à part, l'Accueil ne relit que les messages. Le total de la cloche ne change pas.
  assert.deepEqual(compte({ vue, nouvelles, coach }), { communaute: 4, coach: 1, messages: 1 });
  assert.deepEqual(compte({ vue: null, nouvelles: null, coach: null }), {}, "une lecture manquée ne vide pas la mémoire de la cloche");
  assert.deepEqual(compte({ vue, nouvelles, coach }, ["coach"]), { communaute: 4 }, "un message illisible n'est pas zéro message");
  assert.deepEqual(compte({ vue, nouvelles: null, coach }, ["nouvelles"]), { coach: 1, messages: 1 }, "une invitation de Cordée ou de Duo a pu manquer");
});

test("les noms reçus sont du texte ; l'écran n'écrit aucun mot lui-même", () => {
  const piege = "<img src=x onerror=alert(1)>";
  const script = read("js/app/notifications.js"), page = read("notifications.html");
  assert.equal(lignes({ vue: { requests_in: [{ id: "u", name: piege, avatar: "../../x" }], challenges: [] }, now })[0].portrait, TitanCime.image("u"));
  assert.match(script, /ecrire\(/);
  assert.match(page, /<h1[^>]*>Notifications<\/h1>/);
  assert.match(page, /<meta name="robots" content="noindex/);
  assert.doesNotMatch(read("social.html") + read("js/app/communaute.js"), /id="retour"|#retour|app\/retour\.js/);
  assert.match(read("netlify.toml"), /from = "\/notifications"\nto = "\/notifications\.html"\nstatus = 200/);
});

test("F3 : un sportif a écrit à son coach ; seul, son nom et sa conversation ; à plusieurs, une ligne et les messages", () => {
  const un = { liens: [], sportifs: [{ id: "l7", nom: "Inès" }] }, trois = { liens: [], sportifs: [{ id: "l7", nom: "Inès" }, { id: "l8", nom: "Omar" }, { id: "l9", nom: "Yanis" }] };
  assert.deepEqual(lignes({ coach: un, now }).map((l) => [l.titre, l.action.href]), [["Inès t’a écrit", "/coaching?vue=coach&onglet=messages&sportif=l7"]]);
  assert.deepEqual(lignes({ coach: trois, now }).map((l) => [l.titre, l.action.href]), [["3 sportifs t’ont écrit", "/coaching?vue=coach&onglet=messages"]]);
  assert.deepEqual(compte({ coach: trois }), { coach: 0, messages: 3 });
  assert.deepEqual(compte({ coach: { ...coach, sportifs: un.sportifs } }), { coach: 1, messages: 2 }, "la même personne peut être suivie et accompagner");
});

test("ce que la Cordée attend : une ligne par chose, après les demandes d'amis, et le même nombre dans la cloche", () => {
  const who = { id: "u9", name: "Lina" }, cordee = { invites: [{ crew: "c", name: "Cordée du lac", from: who }], outings: [{ id: "o1", who }], proposals: [{ id: "p1", who: null }], defis: [{ id: "d1", who }] };
  const l = lignes({ vue, cordee, now });
  assert.deepEqual(l.map((x) => x.id), ["ami-u1", "cordee-c", "sortie-o1", "proposition-p1", "defiDe-d1", "defi-c1"]);
  assert.deepEqual(l.slice(1, 5).map((x) => x.action.href), ["/social?vue=clubs", "/social?vue=sortie&id=o1", "/social", "/social?vue=defis"]);
  assert.match(l[3].titre, /^Quelqu’un/);
  assert.equal(compte({ vue, nouvelles: null, coach: null, cordee }).communaute, 6);
  assert.deepEqual(compte({ vue, nouvelles: null, coach: null, cordee: null }, ["cordee"]), {}, "une invitation a pu manquer");
  // F18 : la même séance, une ligne de plus, comptée elle aussi. Un serveur qui ne la connaît pas n'envoie pas la clé.
  const plus = { ...cordee, shapes: [{ id: "s1", who, min: 45, times: 5, seconds: 240 }] }, meme = lignes({ vue, cordee: plus, now }).find((x) => x.id === "meme-s1");
  assert.deepEqual([meme.titre, meme.action.href], ["Lina te propose de faire la même séance", "/social?vue=defis"]);
  assert.equal(compte({ vue, nouvelles: null, coach: null, cordee: plus }).communaute, 7);
});

test("une annonce de TITAN : une maintenance en tête, les autres à la fin ; elle se lit sur place et ne compte pas dans le point de la cloche", () => {
  const a = (o) => ({ id: `annonce/${o.titre}`, titre: o.titre, texte: "Le texte.", lien: null, maintenance: false, cloche: true, boite: false, ...o });
  const l = lignes({ vue, annonces: [a({ titre: "Nouveau" }), a({ titre: "Coupure", maintenance: true }), a({ titre: "Au village", cloche: false }), a({ titre: "Avec lien", lien: { href: "/records", libelle: "Voir" } })], now });
  assert.deepEqual([l[0].titre, ...l.slice(-2).map((x) => x.titre)], ["Coupure", "Nouveau", "Avec lien"]);
  assert.ok(!l.some((x) => x.titre === "Au village"), "elle est dans la boîte aux lettres");
  assert.deepEqual([l[0].detail, l[0].action, l.at(-1).action], ["Le texte.", null, { href: "/records", libelle: "Voir" }]);
  assert.deepEqual(compte({ vue, nouvelles: {}, coach: null, cordee: null }), compte({ vue, nouvelles: {}, coach: null, cordee: null, annonces: l }));
});
