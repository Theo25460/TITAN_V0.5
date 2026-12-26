// Mission N2 : la bibliothèque d'exercices et ses schémas. La source est écrite à la main (tools/content/exercices.mjs) ; le site et
// l'application lisent des fichiers produits. Un exercice faux, en double, sans schéma ou trop long s'arrête ici.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { exercices, produire } from "../tools/build-exercices.mjs";
import { BANNIES, phrasesLongues } from "../tools/ecriture.mjs";

const require = createRequire(import.meta.url), lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const Structure = require("../js/core/structure.js"), Modeles = require("../js/core/modeles.js");
const Exercices = require("../js/core/exercices.js"), Schemas = require("../js/core/schemas.js"), site = require("../js/core/exercices-fr.js");
const tout = exercices(), LANGUES = ["fr", "en", "de"], noms = (liste) => liste.map((e) => e.nom);
const doubles = (liste) => liste.filter((v, i) => liste.indexOf(v) !== i);

test("au moins 300 exercices, chacun une seule fois", () => {
  assert.ok(tout.length >= 300, `${tout.length} exercices`);
  assert.deepEqual(doubles(tout.map((e) => e.id)), [], "identifiants en double");
  for (const l of LANGUES) assert.deepEqual(doubles(tout.map((e) => Structure.cle(e.noms[l]))), [], `noms en double (${l})`);
});

test("chaque exercice est complet et se range dans les listes connues", () => {
  for (const e of tout) {
    assert.match(e.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, e.id);
    assert.ok(e.id.length <= 60, e.id);
    assert.ok(Modeles.MUSCLES.includes(e.muscle), `${e.id} : muscle ${e.muscle}`);
    assert.ok(Modeles.MATERIEL.includes(e.materiel), `${e.id} : matériel ${e.materiel}`);
    assert.ok(["weighted", "bodyweight", "hold"].includes(e.genre), `${e.id} : genre ${e.genre}`);
    for (const l of LANGUES) {
      const nom = e.noms[l], consigne = e.consigne[l];
      assert.ok(nom && nom === nom.trim() && nom.length <= 50, `${e.id} : nom ${l} « ${nom} »`);
      assert.ok(consigne && consigne.length <= 90, `${e.id} : consigne ${l}, ${consigne?.length} caractères`);
      assert.match(consigne, /^[\p{Lu}][^.!?]*\.$/u, `${e.id} : une seule phrase, en ${l} : « ${consigne} »`);
    }
    // Un exercice accepté par la bibliothèque doit l'être par le format de la séance.
    assert.ok(Structure.valide({ v: 1, parts: [{ sport: "strength", blocks: [{ ex: e.id, name: e.noms.fr, kind: e.genre, sets: [{ plan: { reps: 5 } }] }] }] }), e.id);
  }
});

test("chaque muscle et chaque matériel a de quoi choisir", () => {
  for (const m of Modeles.MUSCLES) assert.ok(tout.filter((e) => e.muscle === m).length >= 12, m);
  for (const m of Modeles.MATERIEL) assert.ok(tout.filter((e) => e.materiel === m).length >= 12, m);
});

test("les textes suivent l'écriture de TITAN et ne promettent rien", () => {
  for (const e of tout) for (const t of [e.noms.fr, e.consigne.fr]) {
    assert.deepEqual(BANNIES.filter(([, re]) => { re.lastIndex = 0; return re.test(t); }).map(([m]) => m), [], t);
    assert.deepEqual(phrasesLongues(t), [], t);
    assert.doesNotMatch(t, /'/, `apostrophe droite : ${t}`);
  }
  const promesses = /soigne|guéri|douleur|blessure|maigri|brûle|perdre|muscler|renforce|prévien|santé|heal|pain|injur|burn|weight loss|prevent|health|heilt|schmerz|verletz|abnehm|gesund/i;
  for (const e of tout) for (const l of LANGUES) assert.doesNotMatch(`${e.noms[l]} ${e.consigne[l]}`, promesses, e.id);
});

test("les noms déjà proposés à la saisie s'y trouvent à l'identique, avec les traductions déjà affichées", () => {
  const liste = (source, nom) => JSON.parse(source.match(new RegExp(`const ${nom} = (\\[[^\\]]*\\])`))[1]);
  const seance = lire("js/app/seance.js"), natif = lire("mobile/src/core/session.ts"), textes = lire("mobile/src/i18n/messages/session.ts");
  const connus = new Map(tout.map((e) => [e.noms.fr, e]));
  for (const source of [seance, natif]) for (const nom of [...liste(source, "COMMON_EXERCISES"), ...liste(source, "COMMON_MOVES")]) {
    const e = connus.get(nom);
    assert.ok(e, `« ${nom} » manque : le journal et les records s'accrochent à ce nom`);
    const cle = nom.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
    const affiches = [...textes.matchAll(new RegExp(`"session\\.exercise\\.${cle}": "([^"]*)"`, "g"))].map((m) => m[1]);
    assert.deepEqual(affiches, [e.noms.fr, e.noms.en, e.noms.de], nom);
  }
});

test("les fichiers produits correspondent à leur source", () => {
  for (const [f, contenu] of Object.entries(produire())) assert.ok(lire(f) === contenu, `${f} : lancer « node tools/build-exercices.mjs »`);
  assert.equal(site.length, tout.length);
  const e = site.find((x) => x.id === "presse-a-cuisses");
  assert.deepEqual([e.nom, e.fr, e.muscle, e.materiel, e.genre, e.schema], ["Presse à cuisses", "Presse à cuisses", "jambes", "machine", "weighted", "presse"]);
  assert.match(e.consigne, /^Descends les genoux/);
});

/* ---------- Retrouver un exercice ---------- */
test("la bibliothèque s'installe et se lit par identifiant, par nom et de A à Z", () => {
  assert.equal(Exercices.installer(site), site.length);
  assert.equal(Exercices.parId("squat").nom, "Squat");
  assert.equal(Exercices.parId("constructor"), null);
  assert.equal(Exercices.parNom("  presse A cuisses ").id, "presse-a-cuisses");
  assert.equal(Exercices.parNom("Développé couche").id, "developpe-couche");
  assert.equal(Exercices.parNom("Fentes bulgares").id, "fente-bulgare", "un pluriel du journal retrouve sa fiche");
  assert.notEqual(Exercices.parNom("Squats").id, Exercices.parNom("Squat").id, "le nom exact passe avant");
  assert.equal(Exercices.parNom("mon exercice à moi"), null);
  const az = noms(Exercices.tous());
  assert.deepEqual(az, noms(Exercices.chercher("")));
  assert.ok(az.indexOf("Abduction debout") < az.indexOf("Écarté couché") && az.indexOf("Écarté couché") < az.indexOf("Squat"), "É se range avec E");
});

test("sur le site, les deux fichiers s'installent dans n'importe quel ordre", () => {
  const module = lire("js/core/exercices.js"), donnees = lire("js/core/exercices-fr.js");
  for (const ordre of [[module, donnees], [donnees, module]]) {
    const page = vm.createContext({}); page.window = page;
    for (const source of ordre) vm.runInContext(source, page);
    assert.equal(page.TitanExercices.tous().length, tout.length);
    assert.equal(page.TitanExercicesFr.length, tout.length);
  }
});

test("dans une autre langue, le nom français retrouve toujours l'exercice", () => {
  const anglais = tout.map((e) => ({ id: e.id, nom: e.noms.en, fr: e.noms.fr, muscle: e.muscle, materiel: e.materiel, genre: e.genre, schema: e.schema, consigne: e.consigne.en, mots: e.mots }));
  Exercices.installer(anglais);
  for (const e of tout) assert.equal(Exercices.parNom(e.noms.fr).id, e.id, e.noms.fr);
  assert.equal(Exercices.parNom("bench press").id, "developpe-couche");
  assert.equal(Exercices.chercher("bench press")[0].id, "developpe-couche");
  assert.equal(Exercices.chercher("souleve de terre")[0].id, "souleve-de-terre");
  Exercices.installer(site);
});

test("la recherche répond aux façons de dire de la salle", () => {
  const premier = (d) => Exercices.chercher(d)[0]?.id, ids = (d, f) => Exercices.chercher(d, f).map((e) => e.id);
  assert.equal(premier("squat"), "squat");
  assert.equal(premier("SQUAT"), "squat");
  assert.equal(premier("developpe couche"), "developpe-couche");
  assert.equal(premier("soulevé"), "souleve-de-terre");
  assert.equal(premier("tractions"), "tractions");
  assert.equal(premier("epaule jete"), "epaule-jete");
  assert.equal(premier("muscle up"), "muscle-up");
  assert.ok(ids("dc").includes("developpe-couche"));
  assert.ok(ids("pull up").includes("tractions") && ids("pull-up").includes("tractions"));
  assert.ok(ids("deadlift").includes("souleve-de-terre"));
  assert.ok(ids("terre roumain").includes("souleve-de-terre-roumain"), "les mots dans le désordre ou séparés");
  assert.ok(ids("fentes").includes("fente-bulgare") && ids("fente").includes("fentes"), "singulier et pluriel");
  assert.ok(ids("kettlebell").length >= 15 && ids("épaules").length >= 20);
  assert.deepEqual(ids("zzzzz"), []);
  // Le nom d'abord, les autres mots ensuite.
  const biceps = ids("biceps");
  assert.ok(biceps.indexOf("curl-biceps") < biceps.indexOf("curl-marteau"));
});

test("une petite faute de frappe est pardonnée, une recherche juste n'en rajoute pas", () => {
  const ids = (d) => Exercices.chercher(d).map((e) => e.id);
  assert.ok(ids("sqaut").includes("squat"));
  assert.ok(ids("dévelopé couché").includes("developpe-couche"));
  assert.ok(ids("tarction").includes("tractions"));
  assert.ok(ids("burpes").includes("burpees"));
  assert.ok(ids("curl").every((id) => Exercices.parId(id).nom.toLowerCase().includes("curl") || /curl/i.test(Exercices.parId(id).mots)));
});

test("les filtres se combinent", () => {
  const r = Exercices.chercher("", { muscle: "poitrine", materiel: "halteres" });
  assert.ok(r.length >= 5 && r.every((e) => e.muscle === "poitrine" && e.materiel === "halteres"));
  assert.ok(Exercices.chercher("squat", { genre: "bodyweight" }).every((e) => e.genre === "bodyweight"));
  assert.ok(Exercices.chercher("", { genre: "hold" }).length >= 15);
  assert.deepEqual(Exercices.chercher("squat", { muscle: "bras" }), []);
});

test("une liste abîmée ne casse rien", () => {
  assert.equal(Exercices.installer(null), 0);
  assert.deepEqual(Exercices.chercher("squat"), []);
  assert.equal(Exercices.installer([null, {}, { id: "a", nom: "Test" }]), 1);
  assert.equal(Exercices.chercher("test")[0].id, "a");
  Exercices.installer(site);
});

/* ---------- Les schémas ---------- */
test("chaque exercice a son schéma, chaque schéma sert", () => {
  for (const e of tout) assert.ok(Schemas.existe(e.schema), `${e.id} : schéma ${e.schema}`);
  const utiles = new Set(tout.map((e) => e.schema));
  assert.deepEqual(Schemas.noms().filter((n) => !utiles.has(n)), [], "schémas que personne n'utilise");
  assert.ok(utiles.size >= 40);
  assert.equal(Schemas.dessin("constructor"), null);
  assert.equal(Schemas.svg("inconnu"), "");
});

test("chaque schéma tient dans son cadre, avec des membres de longueur constante", () => {
  const long = (l) => Math.hypot(l.x2 - l.x1, l.y2 - l.y1), pres = (a, b) => Math.abs(a - b) < 0.05;
  for (const nom of Schemas.noms()) {
    const d = Schemas.dessin(nom), t = Schemas.traits(nom);
    assert.ok(d.poses.length === 1 || d.poses.length === 2, nom);
    assert.equal(d.largeur, 112 * d.poses.length, nom);
    for (const l of t.lignes) for (const [x, y] of [[l.x1, l.y1], [l.x2, l.y2]]) assert.ok(x - l.e / 2 >= 0 && x + l.e / 2 <= d.largeur && y - l.e / 2 >= 0 && y + l.e / 2 <= d.hauteur, `${nom} : un trait sort du cadre (${x}, ${y})`);
    for (const c of t.cercles) { const r = c.r + (c.plein ? 0 : c.e / 2); assert.ok(c.x - r >= 0 && c.x + r <= d.largeur && c.y - r >= 0 && c.y + r <= d.hauteur, `${nom} : un cercle sort du cadre (${c.x}, ${c.y})`); }
    for (const v of [...t.lignes.flatMap((l) => [l.x1, l.y1, l.x2, l.y2, l.e, l.o]), ...t.cercles.flatMap((c) => [c.x, c.y, c.r, c.e, c.o])]) assert.ok(Number.isFinite(v), nom);
    assert.ok(d.manque <= 0.8, `${nom} : une main ou un pied n'atteint pas son appui (${d.manque})`);
    for (const p of d.poses) {
      assert.equal(p.cercles.length, 1, `${nom} : une tête`);
      assert.equal(p.cercles[0].r, 6, nom);
      // Une cuisse et un tibia de 21, un bras de 15, un avant-bras de 16 : le même corps partout.
      assert.ok(p.lignes.filter((l) => pres(long(l), 21)).length >= 2, `${nom} : une jambe entière`);
      assert.ok(p.lignes.some((l) => pres(long(l), 15)) && p.lignes.some((l) => pres(long(l), 16)), `${nom} : un bras entier`);
    }
  }
});

test("le dessin du site n'a qu'une couleur, celle du texte, et se tait sans titre", () => {
  const muet = Schemas.svg("squat"), dit = Schemas.svg("squat", { titre: 'Squat <"départ">' });
  assert.match(muet, /^<svg [^>]*viewBox="0 0 224 125"[^>]*stroke="currentColor"[^>]*aria-hidden="true">/);
  assert.match(dit, /role="img" aria-label="Squat &lt;&quot;départ&quot;&gt;"/);
  for (const nom of Schemas.noms()) assert.doesNotMatch(Schemas.svg(nom), /#[0-9a-f]{3}|rgb|<image|href|NaN|undefined/i, nom);
});
