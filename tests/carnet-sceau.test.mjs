// Mission F21 : la fonction qui scelle un carnet (functions/carnet-sceau.mjs). Elle lit elle-même le compte, avec le jeton de la personne, et ne signe
// jamais un contenu qu'on lui donne. Sans clé, elle ne lit rien. La clé des essais est fabriquée à chaque passage.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { traiter } from "../functions/carnet-sceau.mjs";
import { fabriquer } from "../tools/carnet-cle.mjs";
import { Carnet as C, nacl, MARQUE, UID, compte } from "./carnet-fixture.mjs";

const JETON = "eyJ.jeton-fictif.essai", BASE = "https://base.example.test";
const texte = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const json = (body, status = 200) => Response.json(body, { status });
const demande = (body = { sante: true }, { methode = "POST", ...headers } = {}) => new Request("https://titan.example.test/.netlify/functions/carnet-sceau", {
  method: methode, headers: { "content-type": "application/json", Authorization: `Bearer ${JETON}`, ...headers }, ...(methode === "POST" ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}),
});
async function serveur(faire, { cle = fabriquer(), cles = [cle.ligne], env = {}, donnees = compte(), marque = () => json(MARQUE), exporte } = {}) {
  const avant = [globalThis.Netlify, globalThis.fetch], appels = [];
  const vars = { SUPABASE_URL: BASE, SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fictive", TITAN_CARNET_KEY: cle.secrete, ...env };
  globalThis.Netlify = { env: { get: (n) => vars[n] || "" } };
  globalThis.fetch = async (url, init) => {
    const u = new URL(url); appels.push({ hote: u.host, chemin: u.pathname, jeton: new Headers(init.headers).get("authorization"), corps: init.body });
    if (u.pathname === "/rest/v1/rpc/export_own_data") return exporte ? exporte() : json(donnees);
    if (u.pathname === "/rest/v1/rpc/titan_carnet_mark_v1") return marque();
    throw Error("appel imprévu");
  };
  try { return await faire({ appels, cle, cles, sceller: (d) => traiter(d, { cles }) }); }
  finally { globalThis.fetch = avant[1]; if (avant[0] === undefined) delete globalThis.Netlify; else globalThis.Netlify = avant[0]; }
}
const code = async (r) => [r.status, (await r.json()).code];

test("un carnet complet : scellé avec la clé du serveur, lisible et vérifiable avec la seule clé publique", () => serveur(async ({ sceller, appels, cles }) => {
  const r = await sceller(demande());
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-type"), /^application\/json/); assert.equal(r.headers.get("cache-control"), "no-store");
  const t = await r.text(), f = C.lire(t), v = await C.verifier(f, { cles, nacl });
  assert.deepEqual([v.etat, v.compte, f.contenu.source, C.seancesDe(f).length], ["scelle", MARQUE, "compte", 3]);
  assert.equal(f.contenu.sports.running.nom, "Course à pied");
  assert.ok(f.contenu.aventure.grade && f.contenu.aventure.atlas.chronique.length, "l'aventure, en mots");
  for (const mot of ["AUTRUI", "PRIVE", UID, "48.8584", JETON]) assert.ok(!t.includes(mot), mot);
  assert.deepEqual(appels.map((a) => [a.chemin, a.jeton]).sort(), [["/rest/v1/rpc/export_own_data", `Bearer ${JETON}`], ["/rest/v1/rpc/titan_carnet_mark_v1", `Bearer ${JETON}`]], "le jeton de la personne, jamais une clé de service");
}));

test("un caractère changé après coup se voit", () => serveur(async ({ sceller, cles }) => {
  const t = await (await sceller(demande())).text(), faux = t.replace('"valeur":10.2', '"valeur":99.2');
  assert.notEqual(faux, t);
  assert.equal((await C.verifier(C.lire(faux), { cles, nacl })).etat, "modifie");
}));

test("sans clé, ou avec une clé que TITAN ne connaît pas ou plus : rien n'est lu, rien n'est signé", async () => {
  const cle = fabriquer(), autre = fabriquer();
  for (const [quoi, o] of [
    ["pas de clé", { env: { TITAN_CARNET_KEY: "" } }], ["une clé mal recopiée", { env: { TITAN_CARNET_KEY: "pas-une-cle" } }], ["des espaces au milieu", { env: { TITAN_CARNET_KEY: `${cle.secrete.slice(0, 9)} ${cle.secrete.slice(9)}` } }],
    ["la clé publique n'est pas publiée", { cles: [] }], ["une autre clé publique", { cle, cles: [autre.ligne] }], ["le bon numéro, la mauvaise clé", { cle, cles: [{ ...autre.ligne, id: cle.ligne.id }] }],
    ["une clé remplacée", { cle, cles: [{ ...cle.ligne, jusque: "2026-01-01T00:00:00.000Z" }] }], ["une clé perdue", { cle, cles: [{ ...cle.ligne, perdue: true }] }],
    ["pas d'adresse de base", { env: { SUPABASE_URL: "" } }], ["une adresse sans https", { env: { SUPABASE_URL: "http://base.example.test" } }], ["pas de clé publique Supabase", { env: { SUPABASE_PUBLISHABLE_KEY: "" } }],
  ]) await serveur(async ({ sceller, appels }) => {
    for (const d of [demande(), demande({ sante: true }, { Authorization: "" })]) assert.deepEqual(await code(await sceller(d)), [503, "CLE_ABSENTE"], quoi);
    assert.equal(appels.length, 0, quoi);
  }, o);
});

test("elle ne signe jamais ce qu'on lui envoie", () => serveur(async ({ sceller, appels }) => {
  for (const corps of [{ sante: true, contenu: { seances: [] } }, { sante: "oui" }, { compte: MARQUE, sante: true }, [], "null", "{", "x".repeat(5000)]) assert.deepEqual(await code(await sceller(demande(corps))), [400, "DEMANDE_INVALIDE"], JSON.stringify(corps).slice(0, 60));
  assert.deepEqual(await code(await sceller(demande(null, { methode: "GET" }))), [405, "METHODE"]);
  assert.deepEqual(await code(await sceller(demande({ sante: true }, { "content-type": "text/plain" }))), [415, "DEMANDE_INVALIDE"]);
  for (const a of ["", "Basic abc", "Bearer ", `Bearer ${"x".repeat(9000)}`, "Bearer a b"]) assert.deepEqual(await code(await sceller(demande({ sante: true }, { Authorization: a }))), [401, "COMPTE"], a.slice(0, 20));
  assert.equal(appels.length, 0);
}));

test("les données de santé ne partent dans le carnet que si la personne les y met", () => serveur(async ({ sceller }) => {
  const avec = C.lire(await (await sceller(demande({ sante: true }))).text()), sans = C.lire(await (await sceller(demande({ sante: false }))).text());
  assert.equal(avec.contenu.seances.find((s) => s.details?.extras?.avg_hr)?.details.extras.avg_hr, 148);
  assert.ok(!JSON.stringify(sans).includes("avg_hr")); assert.equal(sans.contenu.sante, "sans");
}));

test("la base sans la migration : un vrai sceau, sans marque ; le drapeau fermé : aucun sceau", async () => {
  await serveur(async ({ sceller, cles }) => {
    const v = await C.verifier(C.lire(await (await sceller(demande())).text()), { cles, nacl });
    assert.deepEqual([v.etat, v.compte], ["scelle", C.SANS_MARQUE]);
  }, { marque: () => json({ code: "PGRST202", message: "Could not find the function" }, 404) });
  await serveur(async ({ sceller }) => assert.deepEqual(await code(await sceller(demande())), [403, "FERME"]), { marque: () => json({ code: "42501", message: "FEATURE_DISABLED" }, 403) });
});

test("une panne se dit : jamais un carnet à moitié vide, jamais un mot de la base", async () => {
  const secret = "detail interne de la base";
  for (const [quoi, o, attendu] of [
    ["la session n'est plus bonne", { exporte: () => json({ message: "JWT expired", detail: secret }, 401) }, [401, "COMPTE"]],
    ["la base est en panne", { exporte: () => json({ message: secret }, 500) }, [502, "INDISPONIBLE"]],
    ["une réponse illisible", { exporte: () => new Response("<html>") }, [502, "INDISPONIBLE"]],
    ["une réponse vide", { exporte: () => json({}) }, [502, "INDISPONIBLE"]],
    ["des séances absentes", { exporte: () => json({ userId: UID, profile: {} }) }, [502, "INDISPONIBLE"]],
    ["le réseau tombe", { exporte: () => { throw Error(secret); } }, [502, "INDISPONIBLE"]],
    ["la marque ne vient pas", { marque: () => json({ message: secret }, 500) }, [502, "INDISPONIBLE"]],
    ["une marque qui n'en est pas une", { marque: () => json("0".repeat(32)) }, [502, "INDISPONIBLE"]],
  ]) await serveur(async ({ sceller }) => {
    const r = await sceller(demande()), t = await r.text();
    assert.deepEqual([r.status, JSON.parse(t).code], attendu, quoi); assert.ok(!t.includes(secret), quoi);
  }, o);
});

test("5 000 séances passent ; au-delà de ce que Netlify laisse sortir, la fonction le dit", async () => {
  await serveur(async ({ sceller, cles }) => {
    const debut = Date.now(), r = await sceller(demande());
    assert.equal(typeof r.body?.getReader, "function", "en flux : une réponse simple s'arrête à 6 Mo");
    const f = C.lire(await r.text());
    assert.equal(C.seancesDe(f).length, 5000); assert.equal((await C.verifier(f, { cles, nacl })).etat, "scelle");
    assert.ok(Date.now() - debut < 10000);
  }, { donnees: compte({ seances: 5000 }) });
  const enorme = compte({ seances: 12000 }); for (const l of enorme.trainingLogs) l.details.note = "é".repeat(1900);
  await serveur(async ({ sceller }) => assert.deepEqual(await code(await sceller(demande())), [413, "TROP_GROS"]), { donnees: enorme });
  await serveur(async ({ sceller }) => assert.deepEqual(await code(await sceller(demande())), [413, "TROP_GROS"]), { donnees: compte({ seances: C.LIMITES.seances + 1 }) });
});

test("la fabrique de clés : une paire neuve à chaque fois, et la ligne à publier ne contient rien de secret", () => {
  const a = fabriquer(), b = fabriquer();
  assert.notEqual(a.secrete, b.secrete);
  assert.match(a.secrete, /^[A-Za-z0-9_-]{43}$/); assert.match(a.ligne.id, /^[0-9a-f]{16}$/); assert.match(a.ligne.publique, /^[A-Za-z0-9_-]{43}$/);
  assert.deepEqual(Object.keys(a.ligne), ["id", "publique"]);
  assert.ok(!JSON.stringify(a.ligne).includes(a.secrete));
});

test("chez Netlify, la fonction trouve seule tous les noms qu'elle écrit", () => {
  // Un processus neuf : ici, rien d'autre n'a chargé les sports, les mondes ni l'Atlas.
  const essai = `import C from "./js/core/carnet-scelle.js"; import "./functions/carnet-sceau.mjs"; process.stdout.write(JSON.stringify({ sport: C.nomsDe().sport("running"), mesure: C.nomsDe().mesure("running", "avg_hr"), aube: Boolean(globalThis.TitanAtlas?.paquets?.aube), dire: typeof globalThis.TitanAtlasPartie?.dire, mondes: globalThis.TitanCodex?.worlds?.length > 0, rangs: globalThis.TitanCodex?.ranks?.length > 0 }));`;
  const vu = JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", essai], { cwd: new URL("..", import.meta.url), encoding: "utf8" }));
  assert.deepEqual(vu, { sport: "Course à pied", mesure: { nom: "Fréquence cardiaque moyenne", unite: "bpm" }, aube: true, dire: "function", mondes: true, rangs: true });
});

test("aucune clé secrète dans le dépôt, et l'outil ne parle qu'à une personne devant son écran", () => {
  const cles = texte("js/core/carnet-cles.js"), outil = texte("tools/carnet-cle.mjs"), porte = texte("netlify/functions/carnet-sceau.mts");
  assert.match(cles, /const CLES = \[\];/, "vide tant que Théo n'a pas fabriqué la clé");
  assert.match(outil, /isTTY/); assert.ok(!/writeFile/.test(outil), "elle ne s'écrit dans aucun fichier");
  assert.match(porte, /^export \{ default \} from '\.\.\/\.\.\/functions\/carnet-sceau\.mjs';$/m);
  assert.ok(!/console\./.test(texte("functions/carnet-sceau.mjs")), "ni la clé, ni le carnet, ni le jeton ne vont au journal");
});
