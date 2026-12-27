// Les images en relief de la vitrine (F12). Elles sortent de tools/vitrine-3d (Blender, corps MakeHuman CC0), jamais d'une IA.
// Une seule liste pour les trois langues : l'accueil français (build-public-site.mjs) et les accueils traduits (build-public-i18n.mjs).
import { readFileSync } from "node:fs";

const TEXTES = {
  fr: { legende: "Une année d’exemple : une semaine, un sommet.", mois: "janv. févr. mars avr. mai juin juil. août sept. oct. nov. déc.", alt: "Une chaîne de montagnes : les 52 semaines d’une année d’exemple. Elle monte au printemps, s’arrête deux semaines en août et repart à l’automne." },
  en: { legende: "A sample year: one week, one peak.", mois: "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec", alt: "A mountain range: the 52 weeks of a sample year. It climbs in spring, stops for two weeks in August and picks up again in autumn." },
  de: { legende: "Ein Beispieljahr: eine Woche, ein Gipfel.", mois: "Jan. Feb. März Apr. Mai Juni Juli Aug. Sept. Okt. Nov. Dez.", alt: "Eine Bergkette: die 52 Wochen eines Beispieljahres. Sie steigt im Frühling, pausiert zwei Wochen im August und wächst im Herbst weiter." },
};

/** Le fond du héros : l'aube, une coureuse, un grimpeur. Sur un téléphone, un cadrage en hauteur. */
export const scene = () => `<picture><source media="(max-width: 599px)" srcset="/image/vitrine/aube-haut-780.webp" width="780" height="1521"><img class="pub-hero-bg" src="/image/vitrine/aube-1600.webp" srcset="/image/vitrine/aube-800.webp 800w, /image/vitrine/aube-1600.webp 1600w" sizes="100vw" width="1600" height="900" alt="" fetchpriority="high" decoding="async"></picture>`;

// 5 Ko : l'image part dans la page plutôt que dans une requête de plus (l'accueil en a dix, tests/e2e/public-gabarits.e2e.mjs).
const ANNEE = `data:image/webp;base64,${readFileSync(new URL("../vitrine-3d/annee-800.webp", import.meta.url)).toString("base64")}`;

/** L'année d'exemple : 52 semaines, 52 sommets. Les minutes sont dans tools/vitrine-3d/annee.py. */
export function annee(lang = "fr") {
  const t = TEXTES[lang];
  return `<figure class="pub-annee"><img src="${ANNEE}" width="800" height="250" alt="${t.alt}" decoding="async"><div aria-hidden="true">${t.mois.split(" ").map((m) => `<span>${m}</span>`).join("")}</div><figcaption>${t.legende}</figcaption></figure>`;
}

// F22 : le sportif de la page de son sport. Décor pur (alt vide) : le titre dit déjà tout.
const SPORTIFS = { "/suivi-velo": { nom: "velo", haut: 858 }, "/carnet-musculation": { nom: "force", haut: 858 }, "/sports": { nom: "nage", haut: 858, attend: true } };

/** Le sportif sous le texte de la page. Au téléphone, il vient avant l'écran du produit ; ailleurs, il passe sous les deux. attend : une image plus bas dans la page, chargée après le reste. */
export function sportif(route) {
  const s = SPORTIFS[route]; if (!s) return "";
  const i = `/image/vitrine/${s.nom}`;
  return `<picture class="pub-sportif"><source media="(max-width: 479px)" srcset="${i}-haut-780.webp" width="780" height="${s.haut}"><img src="${i}-1600.webp" srcset="${i}-800.webp 800w, ${i}-1600.webp 1600w" sizes="(min-width: 980px) 100vw, max(100vw, 860px)" width="1600" height="800" alt="" ${s.attend ? 'loading="lazy"' : 'fetchpriority="low"'} decoding="async"></picture>`;
}

/** Au téléphone, le sportif est la première grande image : elle part avec la page. Sur ordinateur il reste derrière la feuille de style et l'écran du produit. */
export const sportifPrecharge = (route) => `<link rel="preload" as="image" media="(max-width: 479px)" href="/image/vitrine/${SPORTIFS[route].nom}-haut-780.webp" fetchpriority="high">`;
