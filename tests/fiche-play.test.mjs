// R10, point 7 : une seule fiche Google Play par langue, dans mobile/docs/store. Le français fait foi ; l'anglais et l'allemand suivent la même
// structure et restent « à relire ». Les anciens textes, dans trois autres documents, sont remplacés par un renvoi.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const champs = (langue) => Object.fromEntries([...lire(`mobile/docs/store/play-store.${langue}.md`).matchAll(/^## [^\n]*?`([a-z_]+)`[^\n]*\n+```text\n([\s\S]*?)\n```/gm)].map((m) => [m[1], m[2]]));

test("la fiche française porte les textes retenus, dans les limites de Google Play", () => {
  const fr = champs("fr");
  assert.deepEqual(Object.keys(fr), ["title", "short_description", "full_description"]);
  assert.equal(fr.title, "TITAN Ascent : journal sportif");
  assert.equal(fr.short_description, "Carnet de tous tes sports : séances, GPS, records et aventure RPG.");
  assert.deepEqual(Object.values(fr).map((v) => [...v].length), [30, 66, 2000]);
  assert.match(fr.full_description, /^TITAN Ascent est un journal d'entraînement pour tous tes sports\./);
  const run = spawnSync(process.execPath, [new URL("../mobile/docs/store/check-store-limits.mjs", import.meta.url).pathname], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  for (const champ of Object.keys(fr)) assert.match(run.stdout, new RegExp(`ok +play-store\\.fr\\.md +${champ} `), `${champ} est contrôlé`);
});

test("l'anglais et l'allemand suivent le français, rubrique par rubrique et ligne par ligne, et se disent à relire", () => {
  const plan = (texte) => texte.split("\n\n").map((bloc) => bloc.split("\n").map((l) => (l.startsWith("• ") ? "•" : l === l.toUpperCase() ? "TITRE" : "texte")).join(" "));
  const chiffres = (texte) => (texte.match(/\d+/g) || []).sort();
  const fr = champs("fr").full_description;
  for (const langue of ["en", "de"]) {
    const texte = champs(langue).full_description;
    assert.deepEqual(plan(texte), plan(fr), langue);
    assert.deepEqual(chiffres(texte), chiffres(fr), langue);
    assert.match(champs(langue).title, /^TITAN Ascent/, langue);
    assert.match(lire(`mobile/docs/store/play-store.${langue}.md`), /\*\*À relire\.\*\*/, langue);
  }
});

test("les anciens textes de la fiche ont disparu des autres documents, qui renvoient à la fiche unique", () => {
  for (const [document, lien] of [["mobile/docs/PUBLIER_PLAY_CONSOLE.md", "store/play-store.fr.md"], ["docs/play-store/README.md", "../../mobile/docs/store/play-store.fr.md"], ["docs/PLAY_CONSOLE.md", "../mobile/docs/store/play-store.fr.md"]]) {
    const texte = lire(document);
    assert.ok(texte.includes(`](${lien})`), `${document} renvoie à la fiche`);
    assert.doesNotMatch(texte, /^\s*> (?:TITAN |• |TON JOURNAL|TES PROGRÈS)/m, `${document} : plus de description recopiée`);
    assert.doesNotMatch(texte, /\*\*Nom\*\*[^\n]*`TITAN — Ton sport réel`|devient une progression qui dure\. Journal|Journal multisport : séances/, document);
  }
});
