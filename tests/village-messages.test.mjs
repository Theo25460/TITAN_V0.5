// Le contrat du cadre isolé : le jeu n'est jamais cru sur parole, et les règles de sécurité du site ne bougent pas.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { enTetes, regles } from "../tools/lib/en-tetes.mjs";

const M = createRequire(import.meta.url)("../js/core/village-messages.js"), lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), toml = lire("netlify.toml");
const dit = (type, corps) => M.lire(M.ecrire(type, corps));

test("les messages du jeu se lisent, reconstruits et sans rien de plus", () => {
  assert.deepEqual(dit("pret"), { type: "pret" });
  assert.deepEqual(dit("geste", { n: 1, action: { v: "batir", id: "tour" } }), { type: "geste", n: 1, action: { v: "batir", id: "tour" } });
  assert.deepEqual(dit("geste", { n: 2, action: { v: "poser", piege: "lanternes" } }).action, { v: "poser", piege: "lanternes" });
  assert.deepEqual(dit("debout", { dessine: ["auberge", "tour"] }), { type: "debout", dessine: ["auberge", "tour"] });
  assert.deepEqual(dit("parler", { id: "isaure" }), { type: "parler", id: "isaure" });
  assert.deepEqual(dit("ouvrir", { quoi: "seance" }), { type: "ouvrir", quoi: "seance" });
  assert.deepEqual(dit("ouvrir", { quoi: "taniere" }), { type: "ouvrir", quoi: "taniere" });
  assert.deepEqual(dit("vu", { change: "fete-crepes-2027", surprises: ["passe"], dite: "marthe/calme/11czwcj", nouvelles: true }), { type: "vu", change: "fete-crepes-2027", surprises: ["passe"], dite: "marthe/calme/11czwcj", nouvelles: true });
  assert.deepEqual(dit("arbre", { ouvert: true }), { type: "arbre", ouvert: true });
  assert.deepEqual(dit("arbre", { ouvert: false, echec: true }), { type: "arbre", ouvert: false, echec: true });
  assert.deepEqual(dit("seance", { id: "0b7c2d1e-0000-4000-8000-000000000001" }), { type: "seance", id: "0b7c2d1e-0000-4000-8000-000000000001" });
  assert.deepEqual(dit("page", { jour: "2026-12-05" }), { type: "page", jour: "2026-12-05" });
  assert.deepEqual(dit("masquer", { id: "village bati-auberge-1" }), { type: "masquer", id: "village bati-auberge-1" });
  assert.deepEqual(dit("remettre", { ids: ["seance a:1", "village ouverture"] }), { type: "remettre", ids: ["seance a:1", "village ouverture"] });
  const dessine = ["tour"], lu = dit("debout", { dessine });
  dessine.push("forge");
  assert.deepEqual(lu.dessine, ["tour"], "une copie, pas le même objet");
});

test("toute autre forme est ignorée, sans jamais lever d'erreur", () => {
  const bon = M.ecrire("geste", { n: 1, action: { v: "batir", id: "tour" } }), piege = { get titan() { throw new Error("piège"); } };
  const mauvais = [undefined, null, 0, "", "geste", [], [bon], new Map(), new Date(), () => bon, piege, {}, Object.create(bon), { ...bon, titan: "titan" }, { ...bon, version: "1" }, { ...bon, version: 2 },
    ...["__proto__", "constructor", "toString", "hasOwnProperty", "etat", "refus", 1, null].map((type) => ({ ...bon, type })), { ...bon, compte: "x" }, ...[-1, 1.5, NaN, Infinity, "1", null, 1e12].map((n) => ({ ...bon, n })),
    ...[null, "batir", [], {}, { id: "tour" }, { v: 3 }, { v: "" }, { v: "Batir" }, { v: "a".repeat(60) }, { v: "batir", id: 3 }, { v: "batir", id: null }, { v: "batir", id: { toString: () => "tour" } }, { v: "batir", id: "tour", prix: 0 }, { v: "batir", id: "../tour" }, { v: "batir", id: "<b>" },
      { v: "acheter", style: ["cape-1"] }, { v: "regarder", defenses: ["eau"] }, { v: "poser", piege: ["lanternes"] }, { v: "poser", piege: {} }, { v: "poser", piege: "../braises" }].map((action) => ({ ...bon, action })),
    ...[undefined, null, "", "Isaure", "../isaure", ["isaure"], "a".repeat(60)].map((id) => M.ecrire("parler", { id })), M.ecrire("parler", { id: "isaure", texte: "x" }),
    ...[undefined, "tour", [1], ["<b>"], Array(25).fill("tour")].map((dessine) => M.ecrire("debout", { dessine })), M.ecrire("parole", { id: "isaure", texte: "x" }), M.ecrire("donnees", { fin: true }),
    ...["", "https://example.com", "javascript:alert(1)", "constructor", 1, null, ["seance"]].map((quoi) => M.ecrire("ouvrir", { quoi })),
    ...[undefined, "attaque", [], [1], ["../jeu"], ["/etc"], ["attaque/../x"], ["gens-"], ["Gens-lison"], ["auberge-2-abime.bin"], ["auberge-0"], ["constructor"], ["attaque", "https://example.com"], Array(81).fill("attaque")].map((lots) => M.ecrire("besoin", { lots })),
    ...[{ change: { id: "x" } }, { change: "" }, { surprises: "passe" }, { surprises: Array(9).fill("passe") }, { dite: "x".repeat(81) }, { dite: "<b>" }, { nouvelles: false }, { memoire: {} }].map((x) => M.ecrire("vu", x)), M.ecrire("pret", { origine: "x" })];
  mauvais.push(...[{}, { ouvert: "true" }, { ouvert: true, echec: true }, { ouvert: false, echec: false }, { ouvert: true, id: "x" }].map((x) => M.ecrire("arbre", x)),
    ...[undefined, null, "", 3, "../profile", "a b", "a?x=1", "a".repeat(65), ["a"], { toString: () => "a" }].flatMap((id) => [M.ecrire("seance", { id }), M.ecrire("masquer", { id })]),
    ...["seance", "seance ", "Seance a", "village Tour", "village ../x", "compte a", "seance a\n", "seance <b>"].map((id) => M.ecrire("masquer", { id })),
    ...[undefined, "", "2026-13-01", "2026-12-32", "1926-12-01", "2026-12-05T00:00:00Z", 20261205, ["2026-12-05"]].map((jour) => M.ecrire("page", { jour })),
    ...[undefined, "seance a", [], ["x"], ["seance a", null], Array(M.REMIS_MAX + 1).fill("seance a")].map((ids) => M.ecrire("remettre", { ids })), M.ecrire("souvenirs", { entree: {} }), M.ecrire("retour"));
  for (const m of mauvais) assert.equal(M.lire(m), null);
  assert.equal(M.lire(JSON.parse('{"titan":"titan-village","version":1,"type":"pret","__proto__":{"a":1}}')), null);
});

test("un jeu qui s'emballe est ralenti, puis réentendu", () => {
  const passe = M.debit({ avance: 30, parSeconde: 3 });
  assert.equal(Array.from({ length: 300 }, () => passe(1000)).filter(Boolean).length, 30);
  assert.equal(Array.from({ length: 10 }, () => passe(2000)).filter(Boolean).length, 3);
  assert.equal(passe(500), false, "une horloge qui recule ne rend rien");
  assert.equal(Array.from({ length: 300 }, () => passe(1e6)).filter(Boolean).length, 30);
});

test("le cadre a sa propre règle de sécurité ; celle du site est la même qu'avant, partout ailleurs", () => {
  const cadre = enTetes(toml, "/village/"), page = enTetes(toml, "/adventure"), general = regles(toml).find((r) => r.pour === "/*").valeurs;
  // Isolé même si quelqu'un ouvre l'adresse seule, sans aucun réseau, et posé seulement par le site.
  for (const d of ["sandbox allow-scripts", "default-src 'none'", "connect-src 'none'", "frame-ancestors 'self'", "form-action 'none'"]) assert.ok(cadre["Content-Security-Policy"].split("; ").includes(d), d);
  assert.doesNotMatch(cadre["Content-Security-Policy"], /allow-same-origin|unsafe-inline|'unsafe-eval'|https?:|\*/);
  assert.equal(page["Content-Security-Policy"], general["Content-Security-Policy"]);
  assert.match(general["Content-Security-Policy"], /frame-ancestors 'none'/);
  assert.equal(page["X-Frame-Options"], "DENY");
  // Aucune autre adresse ne reçoit une règle plus souple.
  for (const r of regles(toml)) if (!["/*", "/village/*"].includes(r.pour)) for (const k of ["Content-Security-Policy", "X-Frame-Options", "Cross-Origin-Resource-Policy", "Access-Control-Allow-Origin"]) assert.equal(r.valeurs[k], undefined, `${r.pour} ${k}`);
  assert.match(lire("js/app/village.js"), /setAttribute\("sandbox", "allow-scripts"\)/);
});

test("la page n'envoie rien au jeu qui désigne la personne", () => {
  const code = lire("js/app/village.js"), envois = [...code.matchAll(/dire\("(\w+)", (\{.*?\})\)/g)].map((m) => m[0]).join("\n");
  assert.ok(envois.includes('"etat"') && envois.includes('"refus"'));
  assert.doesNotMatch(envois, /user|email|token|session|compte|history|logs/i);
});
test("un achat groupé passe avec ses noms, trois au plus ; tout le reste est refusé", () => {
  const lu = (action) => M.lire(M.ecrire("geste", { n: 1, action }))?.action ?? null;
  assert.deepEqual(lu({ v: "parer", pieges: ["lanternes", "clochettes"] }), { v: "parer", pieges: ["lanternes", "clochettes"] });
  for (const pieges of [[], "lanternes", null, ["a", "b", "c", "d"], [1], [["lanternes"]], ["<img src=x>"], { 0: "lanternes", length: 1 }]) assert.equal(lu({ v: "parer", pieges }), null, JSON.stringify(pieges));
});
