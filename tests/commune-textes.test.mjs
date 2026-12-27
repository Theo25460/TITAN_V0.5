// N8 : la Cordée commune parle avec un seul catalogue, sur le site comme dans l'application, et chaque mot demandé par les règles existe.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { catalogue, contenu, sortie } from "../tools/build-atlas-textes.mjs";

const K = createRequire(import.meta.url)("../js/core/cordee-commune.js");
const RACINE = new URL("..", import.meta.url), langues = catalogue("commune"), tous = (t) => (typeof t === "string" ? [t] : Object.values(t));
const code = ["commune", "sorties", "defis-communs", "commune-profil"].map((n) => readFileSync(new URL(`js/app/${n}.js`, RACINE), "utf8")).join("\n");

test("le site lit le français de l'application, sans copie faite à la main", () => {
  assert.equal(readFileSync(new URL(sortie("commune"), RACINE), "utf8"), contenu(langues.fr, "commune"), "lance « node tools/build-atlas-textes.mjs »");
});

test("les trois langues ont les mêmes clés et les mêmes valeurs à remplir", () => {
  const trous = (t) => [...new Set(tous(t).flatMap((x) => x.match(/\{\w+\}/g) || []))].sort();
  for (const langue of ["en", "de"]) {
    assert.deepEqual(Object.keys(langues[langue]).sort(), Object.keys(langues.fr).sort(), langue);
    for (const [cle, t] of Object.entries(langues.fr)) {
      assert.equal(typeof langues[langue][cle], typeof t, `${langue} ${cle}`);
      assert.deepEqual(trous(langues[langue][cle]), trous(t), `${langue} ${cle}`);
    }
  }
});

test("chaque ouvrage, décor, mot, allure, défi, motif et refus a son texte dans les trois langues", () => {
  const voulues = [
    ...K.OUVRAGES.map((o) => `ouvrage.${o.id}`), ...K.DECORS.map((k) => `decor.${k}`), ...K.MOTS.map((k) => `mot.${k}`),
    ...K.ALLURES.map((k) => `sorties.allure.${k}`), ...["heure", "lieu", "allure", "parcours"].map((k) => `sorties.changement.${k}`),
    ...K.FORMATS.flatMap((k) => [`defis.format.${k}`, `defis.formatDetail.${k}`, `defis.regle.${k}`]),
    ...K.MOTIFS.flatMap((k) => [`avis.motif.${k}`, `avis.motifDetail.${k}`]), ...["pierre", "baisse", "noms"].map((k) => `regles.${k}`),
    ...["debut", "regulier", "avance"].map((k) => `profil.niveau.${k}`), ...["compagnie", "progresser", "decouvrir", "reprendre"].map((k) => `profil.but.${k}`),
    ...["outing", "work"].map((k) => `signalement.${k}`), ...K.REFUS.map((k) => `refus.${k}`),
  ].map((k) => `commune.${k}`);
  for (const langue of ["fr", "en", "de"]) assert.deepEqual(voulues.filter((c) => !(c in langues[langue])), [], langue);
  // Une réponse n'est nommée ainsi que sur le site : ce texte est dans ses propres textes.
  assert.match(readFileSync(new URL("js/textes/fr.js", RACINE), "utf8"), /signalement: \{[\s\S]{0,400}?\breply: "[^"]+"/);
});

test("personne n'est pressé, comparé ni culpabilisé", () => {
  for (const [cle, t] of Object.entries(langues.fr)) for (const x of tous(t)) {
    assert.doesNotMatch(x, /\bXP\b|crédit|calorie|classement|vite avant|dernière chance|expire|en retard|absent|manqu(e|ant)|tu n’as pas|à cause/i, cle);
    assert.doesNotMatch(x, /[—–;]|!/, cle);
  }
  // Une pause se lit « Au refuge », jamais comme un arrêt.
  assert.match(langues.fr["commune.auRefuge"], /^Au refuge$/);
});

test("aucun écran de la Cordée ne montre une durée ou une distance d'un membre", () => {
  const membres = code.slice(code.indexOf("function membreHtml"), code.indexOf("const rythme ="));
  assert.ok(membres.length > 200);
  assert.doesNotMatch(membres, /minutes|distance|duration/);
});
