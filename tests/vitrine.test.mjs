// F12 : la vitrine montre du sport d'abord, dans les trois langues, sans alourdir la page ni promettre une fonction absente.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { test } from "node:test";

const racine = new URL("../", import.meta.url), lire = (p) => readFileSync(new URL(p, racine), "utf8");
const ACCUEILS = { fr: "index.html", en: "en/index.html", de: "de/index.html" };
const principal = (html) => html.split("<main")[1].split("</main>")[0];
/** Largeur et hauteur d'un fichier WebP (formats avec pertes simple et étendu). */
function taille(p) {
  const b = readFileSync(new URL(p.replace(/^\//, ""), racine)); assert.equal(b.toString("ascii", 8, 12), "WEBP", p);
  return b.toString("ascii", 12, 16) === "VP8X" ? [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1] : [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

test("les trois accueils ouvrent sur les sportifs, plus sur le paysage peint", () => {
  for (const [langue, page] of Object.entries(ACCUEILS)) {
    const html = principal(lire(page)), hero = html.split('</section>')[0];
    assert.match(hero, /<source media="\(max-width: 599px\)" srcset="\/image\/vitrine\/aube-haut-780\.webp"/, langue);
    assert.match(hero, /<img class="pub-hero-bg" src="\/image\/vitrine\/aube-1600\.webp"/, langue);
    assert.doesNotMatch(hero, /valley/, langue);
    assert.match(hero, /class="pub-ecrans" src="\/image\/produit\//, `${langue} : les vrais écrans restent dans le héros`);
  }
});

test("l'année d'exemple dit qu'elle est un exemple, dans la langue de la page, sans requête de plus", () => {
  for (const [langue, mot] of [["fr", "Une année d’exemple"], ["en", "A sample year"], ["de", "Ein Beispieljahr"]]) {
    const html = principal(lire(ACCUEILS[langue])), bloc = html.match(/<figure class="pub-annee">[\s\S]*?<\/figure>/)?.[0];
    assert.ok(bloc?.match(/<figcaption>([^<]+)</)[1].startsWith(mot), langue); assert.equal(bloc.match(/<span>/g).length, 12, `${langue} : douze mois`);
    // F39 : la rangée de pics orange devient une crête d'un seul trait, dessinée dans la page, aux couleurs des deux modes. La règle ne change pas :
    // décrite, légère, sans requête.
    assert.ok(bloc.match(/role="img" aria-label="([^"]+)"/)[1].length > 40, `${langue} : l'image est décrite`);
    assert.ok(bloc.match(/<svg[\s\S]*<\/svg>/)[0].length <= 8 * 1024, `${langue} : l'image reste légère dans la page`);
    assert.doesNotMatch(bloc, /<img|url\(/, `${langue} : aucune requête`);
    assert.doesNotMatch(html, /image\/editorial/, `${langue} : aucun paysage peint`);
  }
  const minutes = lire("tools/vitrine-3d/annee.py").match(/MINUTES = \[([^\]]+)\]/)[1].split(",").map(Number);
  assert.equal(minutes.length, 52); assert.ok(minutes.every((m) => Number.isInteger(m) && m >= 0 && m <= 600));
});

test("les images de la vitrine ont la taille écrite dans la page et ne pèsent pas plus que l'ancien paysage", () => {
  const html = lire(ACCUEILS.fr);
  for (const [, p, l] of html.matchAll(/(\/image\/vitrine\/[\w-]+\.webp) (\d+)w/g)) assert.equal(taille(p)[0], Number(l), p);
  assert.deepEqual(taille("/image/vitrine/aube-haut-780.webp"), [780, 1521]);
  const ko = (p) => statSync(new URL(p, racine)).size / 1024;
  for (const [p, max] of [["aube-haut-780", 56], ["aube-1600", 90], ["aube-800", 56]]) assert.ok(ko(`image/vitrine/${p}.webp`) <= max, `${p} : ${ko(`image/vitrine/${p}.webp`).toFixed(1)} Ko`);
});

test("TITAN+ s'ouvre sur deux crêtes comparées, et la page dit ce qu'elles montrent", () => {
  const tete = principal(lire("titan-plus.html")).split("</header>")[0], css = lire("css/titan/offre.css");
  assert.match(tete, /class="pub-fine tp-cretes">Exemple\s: 26 semaines devant, les 26 précédentes derrière\.</);
  assert.doesNotMatch(css, /renaissance/, "plus de paysage peint");
  // F39 : les deux crêtes sont dessinées dans la page, la période récente devant, la précédente d'un trait ; plus d'image à charger.
  const image = tete.match(/<svg class="tp-crete"[\s\S]*?<\/svg>/)?.[0]; assert.ok(image, "le dessin est dans la tête de la page");
  for (const trait of ["pub-crete-loin", "pub-crete-trait"]) assert.equal(image.match(new RegExp(`class="${trait}" d="([^"]+)"`))[1].match(/C/g).length, 25, `${trait} : 26 semaines`);
  assert.ok(image.length <= 8 * 1024, "le dessin reste léger"); assert.doesNotMatch(css, /url\(/, "aucune image chargée par la feuille des offres");
  const [avant, recent] = ["AVANT", "RECENT"].map((nom) => lire("tools/vitrine-3d/annee.py").match(new RegExp(`^${nom} = \\[([^\\]]+)\\]`, "m"))[1].split(",").map(Number)), somme = (l) => l.reduce((a, b) => a + b, 0);
  assert.deepEqual([avant.length, recent.length], [26, 26]);
  const hausse = somme(recent) / somme(avant); assert.ok(hausse > 1.05 && hausse < 1.25, `la période récente progresse un peu : ×${hausse.toFixed(2)}`);
});

test("l'image de partage montre les sportifs et ne promet plus « sans publicité » : l'application gratuite en affiche", () => {
  const outil = lire("tools/render-brand-v300.mjs"); assert.match(outil, /image\/vitrine\/aube-1600\.webp/); assert.doesNotMatch(outil, /renaissance|sans publicité/);
  assert.ok(statSync(new URL("image/og-titan.jpg", racine)).size <= 96943, "pas plus lourde que l'ancienne");
});

test("la page sur la motivation montre une vraie semaine, sans paysage peint", () => {
  assert.match(principal(lire("motivation-sport.html")), /src="\/image\/produit\/planning/);
});

test("aucune page publique n'annonce la sortie GPS pour bientôt", () => {
  const plan = [...lire("sitemap.xml").matchAll(/<loc>https:\/\/titan-app\.fr([^<]+)<\/loc>/g)].map(([, r]) => (r.endsWith("/") ? `${r}index.html` : `${r}.html`).slice(1));
  for (const page of plan) assert.doesNotMatch(principal(lire(page)).replace(/<[^>]+>/g, " "), /sortie GPS[^.]{0,60}bientôt|bientôt[^.]{0,60}sortie GPS/i, page);
});

// F22 : chaque sport a son sportif. L'image s'ajoute à la page de son sport ; elle ne remplace ni un texte, ni l'écran du produit.
const SPORTIFS = {
  "suivi-velo.html": { nom: "velo", haut: 858, h1: "Un journal vélo pour la route,<br>le gravel et le VTT", titre: "Suivi vélo, gravel et VTT : journal, GPX et dénivelé | TITAN" },
  "carnet-musculation.html": { nom: "force", haut: 858, h1: "Carnet de musculation<br>gratuit", titre: "Carnet de musculation gratuit : séries et charges | TITAN" } };

const formats = (nom, haut, large = 800) => {
  assert.deepEqual([taille(`/image/vitrine/${nom}-haut-780.webp`), taille(`/image/vitrine/${nom}-800.webp`), taille(`/image/vitrine/${nom}-1600.webp`)], [[780, haut], [800, large / 2], [1600, large]]);
  for (const [p, max] of [[`${nom}-haut-780`, 26], [`${nom}-800`, 24], [`${nom}-1600`, 48]]) { const ko = statSync(new URL(`image/vitrine/${p}.webp`, racine)).size / 1024; assert.ok(ko <= max, `${p} : ${ko.toFixed(1)} Ko`); }
};

test("la page de chaque sport montre son sportif, sans toucher au titre ni à l'écran du produit", () => {
  for (const [page, { nom, haut, h1, titre }] of Object.entries(SPORTIFS)) {
    const html = lire(page), tete = principal(html).split("</header>")[0], bloc = tete.match(/<picture class="pub-sportif">[\s\S]*?<\/picture>/)?.[0];
    assert.ok(bloc, `${page} : un sportif`); assert.ok(html.includes(`<title>${titre}</title>`), page); assert.ok(tete.includes(`<h1>${h1}</h1>`), page);
    assert.match(bloc, /alt=""/, `${page} : un décor, le titre dit déjà tout`); assert.match(bloc, /fetchpriority="low"/, `${page} : sur ordinateur, la feuille de style et l'écran passent d'abord`);
    assert.ok(html.split("</head>")[0].includes(`<link rel="preload" as="image" media="(max-width: 479px)" href="/image/vitrine/${nom}-haut-780.webp" fetchpriority="high">`), `${page} : au téléphone, c'est la première image`);
    // Au téléphone le sportif arrive avant l'écran, qui attend ; l'ordinateur voit les deux et demande l'écran tout de suite.
    assert.match(tete, /class="pub-ecran" src="\/image\/produit\//, `${page} : le vrai écran reste`); assert.match(tete.match(/<img class="pub-ecran"[^>]+>/)[0], /loading="lazy"/, page), assert.match(html.split("</head>")[0], /<link rel="preload" as="image" media="\(min-width: 980px\)" href="\/image\/produit\//, page);
    assert.ok(bloc.includes(`srcset="/image/vitrine/${nom}-haut-780.webp" width="780" height="${haut}"`), `${page} : un cadrage pour le téléphone`);
    formats(nom, haut);
  }
});

test("dans le catalogue, la nageuse vient après toutes les familles : ni le premier écran, ni la recherche ne changent", () => {
  const html = lire("sports.html"), corps = principal(html), bloc = corps.match(/<picture class="pub-sportif">[\s\S]*?<\/picture>/)?.[0], place = corps.indexOf("pub-sportif");
  assert.ok(bloc, "une nageuse"); assert.equal(corps.match(/pub-sportif/g).length, 1); const familles = [...corps.matchAll(/<section class="pub-section catalog-family"[\s\S]*?<\/section>/g)]; assert.equal(familles.length, 5);
  for (const f of familles) assert.ok(f.index + f[0].length <= place, "les listes et leurs liens d'abord"); assert.ok(place < corps.indexOf("TITAN adapte la saisie"), "avant la conclusion");
  assert.ok(html.includes("<title>Les 260 sports suivis par TITAN, famille par famille</title>") && corps.includes("<h1>260 sports</h1>")); assert.match(bloc, /alt=""/); assert.match(bloc, /loading="lazy"/); assert.doesNotMatch(bloc, /fetchpriority/); assert.doesNotMatch(html, /<link[^>]+vitrine\/nage/, "aucun chargement anticipé");
  assert.match(lire("css/titan/public.css"), /\.catalog-filtered \.pub-sportif \{ display: none; \}/, "elle s'efface pendant une recherche"); formats("nage", 858); assert.match(bloc, /width="1600" height="800"/);
});

test("un sportif n'apparaît que sur la page de son sport", () => {
  for (const page of ["journal-course-a-pied.html", "suivi-sportif.html", "defis-sportifs.html", "suivi-escalade.html"]) assert.doesNotMatch(lire(page), /pub-sportif/, page);
});

test("les sources et les droits des images sont écrits à côté de l'outil", () => {
  const notice = lire("tools/vitrine-3d/README.md"); for (const mot of ["CC0", "MakeHuman", "Poly Haven", "mocap.cs.cmu.edu", "Aucune n'est faite par une IA"]) assert.ok(notice.includes(mot), mot);
});
