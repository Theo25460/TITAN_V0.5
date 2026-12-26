// R10, point 5 : l'aperçu d'un lien d'invitation dans une messagerie. Les balises sont écrites dans la page, les mêmes pour tout le monde :
// jamais un nom, jamais le code du lien.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const APERCUS = {
  "defi.html": ["On te propose un défi sportif", "Lis les règles, puis relève-le avec tes propres séances."],
  "social.html": ["Une invitation à rejoindre TITAN", "Ouvre le lien pour y répondre. TITAN est un journal d’entraînement gratuit, pour tous tes sports."],
};
for (const [page, [titre, description]] of Object.entries(APERCUS)) {
  test(`${page} : titre, description et image de l'aperçu, fixes et sans personne`, () => {
    const tete = lire(page).split("</head>")[0];
    const valeur = (cle) => {
      const trouves = [...tete.matchAll(new RegExp(`<meta (?:property|name)="${cle}" content="([^"]*)"`, "g"))];
      assert.equal(trouves.length, 1, `une seule balise ${cle}`);
      return trouves[0][1];
    };
    assert.deepEqual([valeur("og:title"), valeur("og:description"), valeur("og:site_name"), valeur("og:type"), valeur("og:locale")], [titre, description, "TITAN Ascent", "website", "fr_FR"]);
    assert.deepEqual([valeur("twitter:card"), valeur("twitter:title"), valeur("twitter:description")], ["summary_large_image", titre, description]);
    for (const cle of ["og:image", "twitter:image"]) assert.equal(valeur(cle), "https://titan-app.fr/image/og-titan.jpg");
    assert.deepEqual([valeur("og:image:width"), valeur("og:image:height")], ["1200", "630"]);
    assert.ok(valeur("og:image:alt"));
    assert.ok(existsSync(new URL("../image/og-titan.jpg", import.meta.url)));
    // L'adresse de l'aperçu serait lue sans le code du lien : elle n'est pas écrite.
    assert.doesNotMatch(tete, /og:url/);
    assert.match(tete, /<meta name="robots" content="noindex,nofollow"/, "la page reste hors des moteurs de recherche");
  });
}
