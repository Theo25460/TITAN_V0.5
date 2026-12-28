// Le grand jeu, préparation : la bible et la première ouverture (docs/human-design-iii/grand-jeu/histoire). Aucun écran ne les lit encore.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { BANNIES, MOTS_PAR_PHRASE } from "../tools/ecriture.mjs";

const DOSSIER = new URL("../docs/human-design-iii/grand-jeu/histoire/", import.meta.url), lire = (f) => readFileSync(new URL(f, DOSSIER), "utf8");
const O = JSON.parse(lire("ouverture.json"));
const scenes = [O.animation, O.courte], repliques = [...scenes.flatMap((s) => s.plans.flatMap((p) => p.dit)), ...[...O.gestes, O.ensuite].flatMap((g) => [...g.avant, ...g.apres, ...(g.sansElan || [])]), ...O.courte.apres];

/** Combien de lignes prend un texte coupé aux espaces, comme sur un téléphone. */
const lignes = (t, large) => t.split(" ").reduce((l, mot) => { const fin = l.at(-1); if (fin && fin.length + 1 + mot.length <= large) l[l.length - 1] = `${fin} ${mot}`; else l.push(mot); return l; }, []).length;

test("l'ouverture dure 40 secondes, la version courte moins de 30, et chaque réplique a le temps d'être lue", () => {
  assert.equal(O.animation.secondes, 40);
  assert.ok(O.courte.secondes < 30);
  for (const s of scenes) {
    assert.equal(s.plans.reduce((t, p) => t + p.secondes, 0), s.secondes);
    // Seize signes par seconde : une lecture tranquille.
    for (const p of s.plans) assert.ok(p.dit.join("").length / 16 <= p.secondes, p.id);
  }
});

test("chaque réplique tient en deux lignes de téléphone et ses phrases en douze mots", () => {
  assert.ok(repliques.length >= 25);
  for (const r of repliques) {
    assert.ok(lignes(r, O.ligneDeTelephone) <= 2, r);
    for (const phrase of r.split(/(?<=[.!?…])\s+/)) assert.ok(phrase.split(/\s+/).length <= MOTS_PAR_PHRASE, phrase);
  }
});

test("les trois premiers gestes se font sans aucune séance : le cadeau d'Isaure les paie, au point près", () => {
  assert.deepEqual(O.gestes.map((g) => [g.id, g.cout]), [["feu", 0], ["puits", 3], ["chemin", 1]]);
  assert.equal(O.gestes.reduce((t, g) => t + g.cout, 0), O.don.elan);
  assert.ok(O.gestes.every((g) => !g.sansElan), "rien n'arrête l'ouverture");
  assert.ok(O.ensuite.cout > 0 && O.ensuite.sansElan.length, "la suite prévoit une personne sans séance");
});

test("la mise en scène cite chaque réplique, chaque image et chaque bouton, au mot près", () => {
  const page = lire("02-ouverture.md");
  for (const t of [...repliques, ...scenes.flatMap((s) => s.plans.map((p) => p.image)), ...[...O.gestes, O.ensuite].map((g) => g.bouton), O.courte.bouton, ...Object.values(O.boutons)]) assert.ok(page.includes(t), t);
});

test("aucun tiret long, aucun mot banni ; dans les répliques, aucun genre supposé et aucune pression", () => {
  for (const f of readdirSync(DOSSIER)) assert.doesNotMatch(lire(f), /[—–]/, f);
  for (const r of repliques) {
    for (const [mot, re] of BANNIES) if (mot !== "Élan") { re.lastIndex = 0; assert.ok(!re.test(r), `${mot} : ${r}`); }
    assert.doesNotMatch(r, /\btu (?:es|étais|seras) (?:\p{L}+ )?\p{L}+(?:é|ée|i|ie|u|ue|if|ive|eux|euse|êt|ête|eul|eule)(?!\p{L})/iu, r);
    assert.doesNotMatch(r, /\bXP\b|dépêche|dernière chance|tu aurais|tu devrais|bravo|félicitations|expire/i, r);
  }
});
