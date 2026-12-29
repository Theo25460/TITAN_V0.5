/* Les souvenirs longs : ce que dit un habitant quand on le touche, en plus des phrases de ../phrases. Une par semaine au plus, pour tout le village.
   Quatre faits, et rien d'autre : le même mois l'an dernier, un jour d'il y a six mois, une distance devenue habituelle, un mois après un retour.
   Et, une seule fois, la réponse qu'on a donnée à sa lettre. Une baisse n'est jamais commentée : la situation est alors fausse. Même format que ../phrases/choisir.mjs : { id, situation, texte }, 90 signes au plus. Pur. */
import { nombre } from "../economie/regles.mjs";
import { CADENCE, CHOIX_ATTENDRE, LONGS_ECART } from "./regles.mjs";
import { remplir } from "./mots.mjs";
import { langue as parler } from "./langues/index.mjs";
import { contexte, vraie } from "./situations.mjs";
import { LETTRE } from "./lettres/index.mjs";
import { encoreVraie } from "./choisir.mjs";

const premier = (liste) => { for (const f of liste) { const r = f(); if (r) return r; } return null; };
/** Chaque fait rend { v, temoin } ou null, comme dans situations.mjs. */
const FAITS = {
  mois: (c) => premier(["course", "marche", "velo", "nage"].map((s) => () => { const r = vraie(`mois-${s}`, c); const u = s === "nage" ? "m" : "km"; return r && { v: { mois: r.v.mois, a: `${r.v.a} ${u} ${c.parler.longs.en[s]}`, b: `${r.v.b} ${u}` }, temoin: r.temoin }; })),
  "six-mois": (c) => { const j = c.jalons.find((x) => x.type === "seuil" && c.n - x.n >= 178 && c.n - x.n <= 192); return j && { v: { quoi: c.parler.longs.premiere[j.famille](c.parler.mots.enChiffres(j.seuil, 0)) }, temoin: j.jour }; },
  habitude: (c) => premier(["course", "marche", "velo"].map((s) => () => { const r = vraie(`habitude-${s}`, c); return r && { v: { km: `${r.v.km} km ${c.parler.longs.en[s]}` }, temoin: r.temoin }; })),
  repris: (c) => { const j = c.jalons.findLast((x) => x.type === "retour" && x.pause >= 21); return j && c.n - j.n >= 28 && c.n - j.n <= 42 && c.ici.filter((s) => s.n >= j.n).length >= 4 && { v: {}, temoin: j.jour }; },
};
export const ORDRE = ["six-mois", "repris", "mois", "habitude"];

export { VOIX } from "./textes-longs.mjs";

/**
 * @param {object} o  habitant ; village, seances, complet, jour : comme lettreDuJour() de choisir.mjs.
 * @param {{ id: string, jour: string }[]} [o.dits]  Les souvenirs longs déjà dits, une seule liste pour tout le village.
 * @param {{ id: string, jour: string, choix?: string }[]} [o.recues]  Les lettres reçues, avec l'identifiant de la réponse touchée.
 * @param {"fr"|"en"|"de"} [o.langue]
 * @returns {{ id: string, situation: string, texte: string } | null}  null : l'habitant dit une phrase de ../phrases, comme d'habitude.
 */
export function souvenirLong({ habitant, village, seances, complet, jour, dits = [], recues = [], langue }) {
  const L = parler(langue), voix = L.longs.VOIX[habitant], n = nombre(jour);
  if (!voix || (dits.length && n - nombre(dits.at(-1).jour) < LONGS_ECART)) return null;
  for (const r of recues) {
    const dit = r.choix && LETTRE[r.id]?.qui === habitant && n - nombre(r.jour) >= CHOIX_ATTENDRE && !dits.some((d) => d.id === `choix/${r.id}`) && L.lettres[r.id].choix.find((c) => c.id === r.choix);
    if (dit && encoreVraie(r, { village, seances, complet })) return { id: `choix/${r.id}`, situation: "choix", texte: remplir(dit.souvenir, {}) };
  }
  const c = contexte({ village, seances, complet, jour, langue }), arrive = c.v.arrivees[habitant];
  if (!c.c.sur || !arrive) return null;
  for (const s of ORDRE) {
    // Le même fait attend cinq mois, même chez un voisin ; la même phrase, quatre ans.
    if (dits.some((d) => (d.id.endsWith(`/${s}`) && n - nombre(d.jour) < CADENCE.situation) || (d.id === `long/${habitant}/${s}` && n - nombre(d.jour) < CADENCE.relire))) continue;
    const f = FAITS[s](c);
    if (f && arrive <= f.temoin) { const texte = remplir(voix[s], f.v); return { id: `long/${habitant}/${s}`, situation: s, texte: texte[0].toUpperCase() + texte.slice(1) }; }
  }
  return null;
}
