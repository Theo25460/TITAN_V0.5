// js/avance.js envoie les lectures du compte avant les scripts, sur un appareil qui n'en a pas encore la copie. Ici : quand rien ne part, à qui
// une réponse peut servir, et des demandes écrites comme celles du client (une lettre de différence, et la lecture partirait deux fois).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url), lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const { creer, CLE, BASE } = require("../js/avance.js"), { LECTURES } = require("../js/core/serveur-calme.js");
const ID = "7c1f2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f", AUTRE = "11111111-2222-4333-8444-555555555555", T0 = 1_900_000_000_000;
const session = (plus = {}) => ({ access_token: "jeton-a", expires_at: T0 / 1000 + 3600, user: { id: ID }, ...plus });
const memoire = (o) => ({ getItem: (k) => (k in o ? (typeof o[k] === "string" ? o[k] : JSON.stringify(o[k])) : null) });
const tour = () => new Promise((r) => setImmediate(r));
function banc(garde = { titan_supabase_auth_v1: session() }, plus = {}) {
  const parties = [], horloge = { t: T0 };
  const a = creer({ page: "accueil", memoire: memoire(garde), maintenant: () => horloge.t, demander: async (url, init) => { parties.push({ url, init }); return { url, rang: parties.length }; }, ...plus });
  return { a, parties, horloge };
}
const avec = (jeton = "jeton-a") => ({ headers: new Headers({ Authorization: `Bearer ${jeton}` }) });
const profil = `${BASE}profiles?select=*&id=eq.${ID}`;

test("rien ne part sans compte, hors ligne, avec une session qui finit, une copie déjà là ou un serveur en panne", () => {
  for (const [nom, garde, plus] of [
    ["visiteur", {}],
    ["mémoire abîmée", { titan_supabase_auth_v1: "{" }],
    ["identifiant illisible", { titan_supabase_auth_v1: session({ user: { id: "x&select=*" } }) }],
    ["fin proche", { titan_supabase_auth_v1: session({ expires_at: T0 / 1000 + 100 }) }],
    ["copie du compte", { titan_supabase_auth_v1: session(), titan_os_v12_save: { user: { id: ID } } }],
    ["panne", { titan_supabase_auth_v1: session(), titan_serveur_calme_v1: { jusqua: T0 + 9000, pas: 1 } }],
    ["hors ligne", { titan_supabase_auth_v1: session() }, { enLigne: false }],
  ]) {
    const { a, parties } = banc(garde, plus);
    assert.equal(parties.length, 0, nom);
    assert.equal(a.attendu("guest_1"), false, nom);
    assert.equal(a.prendre(profil, avec()), null, nom);
  }
});

test("la copie d'un autre compte n'empêche pas la lecture, et chaque demande porte le jeton de celui qui est connecté", () => {
  const { parties } = banc({ titan_supabase_auth_v1: session(), titan_os_v12_save: { user: { id: AUTRE } } });
  assert.ok(parties.length >= 5);
  for (const { url, init } of parties) {
    assert.equal(init.headers.authorization, "Bearer jeton-a");
    assert.doesNotMatch(url, new RegExp(AUTRE));
  }
});

test("une réponse sert une fois, à la même demande et au même jeton", async () => {
  const { a, horloge } = banc();
  assert.equal(a.prendre(profil, avec("jeton-b")), null, "un autre jeton");
  assert.equal(a.prendre(profil.replace(ID, AUTRE), avec()), null, "un autre compte");
  assert.equal(a.prendre(profil, { ...avec(), method: "PATCH" }), null, "une écriture");
  assert.equal(a.prendre(`${BASE}rpc/titan_atelier`, { ...avec(), method: "POST", body: '{"p":1}' }), null, "un autre corps");
  assert.equal((await a.prendre(profil, avec())).url, profil);
  assert.equal(a.prendre(profil, avec()), null, "déjà prise");
  horloge.t += 15_001;
  assert.equal(a.prendre(`${BASE}rpc/titan_atelier`, { ...avec(), method: "POST", body: "{}" }), null, "trop vieille");
});

test("une coupure pendant la lecture d'avance : la page redemande", async () => {
  let n = 0;
  const { a } = banc(undefined, { demander: async (url) => { if (url === profil && !n++) throw new TypeError("coupure"); return { url, encore: n }; } });
  assert.deepEqual(await a.prendre(profil, avec()), { url: profil, encore: 2 });
});

test("la version du catalogue se lit avant le catalogue, et aucun des deux si l'appareil en a déjà une copie", async () => {
  const { a, parties } = banc(), sports = `GET ${BASE}sports?select=* `;
  assert.ok(!a.restent().includes(sports));
  await tour();
  assert.ok(a.restent().includes(sports));
  assert.ok(parties.findIndex((p) => /catalog_version/.test(p.url)) < parties.findIndex((p) => /\/sports\?/.test(p.url)));
  const deja = banc({ titan_supabase_auth_v1: session(), titan_data_cache_v2: { data: {} } });
  await tour();
  assert.ok(!deja.parties.some((p) => /sports\?|catalog_version|_config/.test(p.url)));
});

test("que des lectures : des tables lues, et des fonctions que la panne calme connaît", () => {
  for (const page of ["accueil", "aventure"]) for (const { url, init } of banc(undefined, { page }).parties) {
    const f = /\/rpc\/(\w+)$/.exec(url)?.[1];
    if (f) assert.ok(LECTURES.includes(f), f); else assert.equal(init.method, undefined, url);
  }
});

test("l'écran attend le compte qui arrive, jamais plus longtemps que sa lecture ni que huit secondes", () => {
  let fins = 0;
  const { a, horloge } = banc(undefined, { surFin: () => fins++ });
  assert.equal(a.attendu("guest_1"), true);
  assert.equal(a.attendu(ID), false, "il est là");
  horloge.t += 8000;
  assert.equal(a.attendu("guest_1"), false);
  horloge.t = T0;
  a.finir(); a.finir();
  assert.equal(a.attendu("guest_1"), false);
  assert.equal(fins, 1);
});

test("les deux pages le lisent en premier, avec la clé, l'adresse et les noms de mémoire du reste du site", () => {
  const config = lire("js/config.js");
  assert.ok(config.includes(`'${CLE}'`) && config.includes(`'${BASE.replace("/rest/v1/", "")}'`));
  for (const nom of ["titan_os_v12_save", "titan_data_cache_v2", "titan_serveur_calme_v1", "titan_supabase_auth_v1"]) assert.ok(config.includes(`'${nom}'`) && lire("js/avance.js").includes(`"${nom}"`), nom);
  for (const page of ["aujourdhui.html", "adventure.html"]) assert.match(/<(?:script|link)\b[^>]*(?:src|stylesheet|preload)[^>]*>/.exec(lire(page))[0], /js\/avance\.js/, page);
});
