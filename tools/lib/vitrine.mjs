// Les images en relief de la vitrine (F12). Elles sortent de tools/vitrine-3d (Blender, corps MakeHuman CC0), jamais d'une IA.
// Une seule liste pour les trois langues : l'accueil français (build-public-site.mjs) et les accueils traduits (build-public-i18n.mjs).
import { readFileSync } from "node:fs";

const TEXTES = {
  fr: { legende: "Une année d’exemple. Chaque sommet est une semaine.", mois: "janv. févr. mars avr. mai juin juil. août sept. oct. nov. déc.", alt: "Une chaîne de montagnes : les 52 semaines d’une année d’exemple. Elle monte au printemps, s’arrête deux semaines en août et repart à l’automne." },
  en: { legende: "A sample year. Each peak is one week.", mois: "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec", alt: "A mountain range: the 52 weeks of a sample year. It climbs in spring, stops for two weeks in August and picks up again in autumn." },
  de: { legende: "Ein Beispieljahr. Jeder Gipfel ist eine Woche.", mois: "Jan. Feb. März Apr. Mai Juni Juli Aug. Sept. Okt. Nov. Dez.", alt: "Eine Bergkette: die 52 Wochen eines Beispieljahres. Sie steigt im Frühling, pausiert zwei Wochen im August und wächst im Herbst weiter." },
};

/** Le fond du héros : l'aube, une coureuse, un grimpeur. Sur un téléphone, un cadrage en hauteur. */
export const scene = () => `<picture><source media="(max-width: 599px)" srcset="/image/vitrine/aube-haut-780.webp" width="780" height="1521"><img class="pub-hero-bg" src="/image/vitrine/aube-1600.webp" srcset="/image/vitrine/aube-800.webp 800w, /image/vitrine/aube-1600.webp 1600w" sizes="100vw" width="1600" height="900" alt="" fetchpriority="high" decoding="async"></picture>`;

// Les minutes de l'exemple vivent dans tools/vitrine-3d/annee.py ; l'image est un dessin de la page, sans requête, au cyan de la charte.
const minutes = (nom) => readFileSync(new URL("../vitrine-3d/annee.py", import.meta.url), "utf8").match(new RegExp(`^${nom} = \\[([^\\]]+)\\]`, "m"))[1].split(",").map(Number);
/** Une crête d'un seul trait : une semaine, un point ; la courbe passe par chacun, sans jamais descendre sous le sol. */
function crete(valeurs, { l, bas, haut, max }) {
  const n = (v) => Number(v.toFixed(1)), pas = l / (valeurs.length - 1), p = valeurs.map((v, i) => [n(i * pas), n(bas - (v / max) * haut)]);
  const trait = p.reduce((d, [x, y], i) => (i ? `${d}C${n(x - pas / 2)} ${p[i - 1][1]} ${n(x - pas / 2)} ${y} ${x} ${y}` : `M${x} ${y}`), "");
  return { trait, fin: p.at(-1) };
}
const dessin = (l, h, classe, alt, dedans) => `<svg class="${classe}" viewBox="0 0 ${l} ${h}" role="img" aria-label="${alt}">${dedans}</svg>`;

/** L'année d'exemple : 52 semaines, une crête. */
export function annee(lang = "fr") {
  const t = TEXTES[lang], m = minutes("MINUTES"), c = crete(m, { l: 790, bas: 238, haut: 220, max: Math.max(...m) });
  return `<figure class="pub-annee">${dessin(800, 250, "", t.alt, `<path class="pub-crete" d="${c.trait}L790 250L0 250Z"/><path class="pub-crete-trait" d="${c.trait}"/><circle class="pub-crete-fin" cx="${c.fin[0]}" cy="${c.fin[1]}" r="8"/>`)}<div aria-hidden="true">${t.mois.split(" ").map((x) => `<span>${x}</span>`).join("")}</div><figcaption>${t.legende}</figcaption></figure>`;
}

/** TITAN+ : 26 semaines devant, les 26 précédentes derrière. Décor : la phrase dessous dit ce qu'on voit. */
export function deuxPeriodes() {
  const [avant, recent] = [minutes("AVANT"), minutes("RECENT")], max = Math.max(...avant, ...recent), g = { l: 1188, bas: 350, haut: 330, max };
  const loin = crete(avant, g), pres = crete(recent, g);
  return `<svg class="tp-crete" viewBox="0 0 1200 360" aria-hidden="true" focusable="false"><path class="pub-crete" d="${pres.trait}L1188 360L0 360Z"/><path class="pub-crete-loin" d="${loin.trait}"/><path class="pub-crete-trait" d="${pres.trait}"/><circle class="pub-crete-fin" cx="${pres.fin[0]}" cy="${pres.fin[1]}" r="10"/></svg>`;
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
