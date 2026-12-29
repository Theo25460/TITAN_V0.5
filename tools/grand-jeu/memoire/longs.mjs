/* Les souvenirs longs : ce que dit un habitant quand on le touche, en plus des phrases de ../phrases. Une par semaine au plus, pour tout le village.
   Quatre faits, et rien d'autre : le même mois l'an dernier, un jour d'il y a six mois, une distance devenue habituelle, un mois après un retour.
   Et, une seule fois, la réponse qu'on a donnée à sa lettre. Une baisse n'est jamais commentée : la situation est alors fausse. Même format que ../phrases/choisir.mjs : { id, situation, texte }, 90 signes au plus. Pur. */
import { nombre } from "../economie/regles.mjs";
import { CADENCE, CHOIX_ATTENDRE, LONGS_ECART } from "./regles.mjs";
import { enChiffres, remplir } from "./mots.mjs";
import { contexte, vraie } from "./situations.mjs";
import { LETTRE, reponse } from "./lettres/index.mjs";
import { encoreVraie } from "./choisir.mjs";

const PREMIERE = { course: (x) => `ton premier ${x} km`, marche: (x) => `ta première marche de ${x} km`, velo: (x) => `ta première sortie de ${x} km à vélo`, natation: (x) => `tes premiers ${x} m à la nage` };
const EN = { course: "en courant", marche: "en marchant", velo: "à vélo", nage: "à la nage" };
const premier = (liste) => { for (const f of liste) { const r = f(); if (r) return r; } return null; };
/** Chaque fait rend { v, temoin } ou null, comme dans situations.mjs. */
const FAITS = {
  mois: (c) => premier(["course", "marche", "velo", "nage"].map((s) => () => { const r = vraie(`mois-${s}`, c); const u = s === "nage" ? "m" : "km"; return r && { v: { mois: r.v.mois, a: `${r.v.a} ${u} ${EN[s]}`, b: `${r.v.b} ${u}` }, temoin: r.temoin }; })),
  "six-mois": (c) => { const j = c.jalons.find((x) => x.type === "seuil" && c.n - x.n >= 178 && c.n - x.n <= 192); return j && { v: { quoi: PREMIERE[j.famille](enChiffres(j.seuil, 0)) }, temoin: j.jour }; },
  habitude: (c) => premier(["course", "marche", "velo"].map((s) => () => { const r = vraie(`habitude-${s}`, c); return r && { v: { km: `${r.v.km} km ${EN[s]}` }, temoin: r.temoin }; })),
  repris: (c) => { const j = c.jalons.findLast((x) => x.type === "retour" && x.pause >= 21); return j && c.n - j.n >= 28 && c.n - j.n <= 42 && c.ici.filter((s) => s.n >= j.n).length >= 4 && { v: {}, temoin: j.jour }; },
};
export const ORDRE = ["six-mois", "repris", "mois", "habitude"];

export const VOIX = Object.freeze({
  isaure: { mois: "En {mois} l’an dernier, {a}. Maintenant, {b}. J’ai gardé la même chaise.", "six-mois": "Il y a six mois, {quoi}. La bûche de ce soir-là a tenu longtemps.", habitude: "{km}, maintenant, tu le fais sans m’en parler. Je le sais quand même.", repris: "Un mois que tu as repris. Ta tasse ne quitte plus la table." },
  joren: { mois: "L’an dernier, en {mois}, j’annonçais {a}. Là, {b} ! Il me faut plus de souffle.", "six-mois": "Il y a six mois, j’annonçais {quoi}. Je l’annonce encore, parfois.", habitude: "{km}, je ne l’annonce même plus. Les gens disent : « On sait, Joren. »", repris: "Ça fait un mois que tu as repris ! Je l’ai redit à tout le monde." },
  marthe: { mois: "En {mois} l’an dernier, {a}. Ce mois-ci, {b}. Ça pousse tout seul.", "six-mois": "Il y a six mois, {quoi}. J’avais des semis. Ce sont des arbustes.", habitude: "{km}, ça a pris racine. Je connais ça.", repris: "Un mois que tu as repris. La terre s’était seulement reposée." },
  lison: { mois: "{a} en {mois} l’an dernier, {b} maintenant ! Il va falloir de plus gros pains.", "six-mois": "Six mois depuis {quoi} ! De joie, j’avais brûlé la fournée.", habitude: "{km}, pour toi, c’est comme moi avec la pâte : les mains savent.", repris: "Un mois que tu as repris ! Ça me met de bonne humeur dès le matin." },
  tomaz: { mois: "En {mois} l’an dernier : {a}. Là : {b}. J’ai mesuré deux fois.", "six-mois": "Il y a six mois, {quoi}. Le bois a séché, depuis. Il tient.", habitude: "{km}. C’est monté, c’est chevillé.", repris: "Un mois que tu as repris. Rien n’avait bougé, j’ai vérifié." },
  thais: { mois: "{a} en {mois} l’an dernier. {b} cette année. J’ai BIEN entendu ?", "six-mois": "Six mois, déjà, {quoi} ! Mon marteau s’en souvient.", habitude: "{km}, avant, ça faisait des étincelles. Maintenant, ça ronronne.", repris: "Un mois que tu as repris. Le métal se réchauffe toujours." },
  odile: { mois: "En {mois} l’an dernier, {a}. Là, {b}. Tu croises d’autres gens, alors ?", "six-mois": "Il y a six mois, je portais une nouvelle : {quoi}. Elle était légère.", habitude: "{km}, tu connais le chemin. Moi, c’est là que je commence à voir les fleurs.", repris: "Un mois que je te recroise. C’est mieux, les routes, avec du monde." },
  solene: { mois: "L’an dernier, en {mois}, {a}. Aujourd’hui, {b}. L’air sentait pareil, pourtant.", "six-mois": "Six mois depuis {quoi}. J’avais mis une feuille à sécher, ce jour-là.", habitude: "{km}, c’est devenu un sentier que tu connais. On y pense à autre chose.", repris: "Un mois que tu as repris. J’ai refait de la tisane." },
  cyprien: { mois: "{a} en {mois} l’an passé, {b} cette année. Je n’ai jamais vu un cours pareil.", "six-mois": "Il y a six mois, {quoi}. Je m’en souviens mieux que de mes prix.", habitude: "{km}, pour toi, c’est devenu courant. Chez un marchand, c’est un compliment.", repris: "Un mois que tu as repris. J’avais gardé ta place. Gratuitement, note-le." },
  sacha: { mois: "En {mois} l’an dernier : {a}. Ce mois-ci : {b}. On change les règles ?", "six-mois": "Il y a six mois, {quoi}. J’avais fait la roue. J’ai encore de l’herbe.", habitude: "{km}, tu connais le niveau par cœur. Essaie à cloche-pied. Non, je blague.", repris: "Un mois que tu as repris ! Viens jouer un soir, on a changé trois règles." },
  basile: { mois: "{a} en {mois} l’an dernier, {b} maintenant. Je n’ai même pas besoin d’exagérer.", "six-mois": "{quoi}, il y a six mois ! J’en parle encore, en plus grand.", habitude: "{km}, c’est ton plat habituel. Je ne te demande même plus.", repris: "Un mois que tu es de retour. Ta chaise n’a plus le temps de refroidir." },
  gil: { mois: "En {mois} l’an dernier, {a}. Cette année, {b}. J’ai entendu la différence.", "six-mois": "Il y a six mois, {quoi}. Le lac était tout plat. Je m’en souviens.", habitude: "{km}. Je reconnais ton pas de loin, maintenant.", repris: "Un mois que je te réentends passer. Ça me manquait un peu." },
  ruben: { mois: "J’annonce : {a} en {mois} l’an dernier, {b} cette année. Je répète : {b}.", "six-mois": "Il y a six mois : {quoi}. C’est dans mon carnet.", habitude: "{km}. Je ne sonne plus, sinon je sonnerais tout le temps.", repris: "J’annonce : un mois que tu as repris. Rien d’autre à signaler. C’est bien assez." },
  nine: { mois: "L’an dernier c’était {a}, et maintenant {b}. Moi aussi j’ai grandi, regarde.", "six-mois": "Il y a six mois, {quoi} ! Moi, j’avais encore ma dent.", habitude: "Tu fais {km} tout le temps. Moi, je fais le tour du puits tout le temps.", repris: "Ça fait un mois que tu as repris. J’ai compté avec des cailloux." },
  maia: { mois: "{a} en {mois} l’an dernier, {b} cette année. Le morceau s’allonge.", "six-mois": "Six mois depuis {quoi}. J’avais trouvé deux notes. Je les ai toujours.", habitude: "{km}, tu le joues sans partition, maintenant.", repris: "Un mois que tu as repris. Le silence avant faisait partie de l’air." },
  anselme: { mois: "En {mois} l’an dernier, j’ai écrit {a}. Cette année, {b}. J’ai relu.", "six-mois": "J’ai relu une page d’il y a six mois : {quoi}. L’encre est belle.", habitude: "{km} : je n’écris plus « encore ». J’écris « comme d’habitude ».", repris: "Un mois que tu as repris. J’avais laissé la page ouverte." },
});

/**
 * @param {object} o  habitant ; village, seances, complet, jour : comme lettreDuJour() de choisir.mjs.
 * @param {{ id: string, jour: string }[]} [o.dits]  Les souvenirs longs déjà dits, une seule liste pour tout le village.
 * @param {{ id: string, jour: string, choix?: string }[]} [o.recues]  Les lettres reçues, avec l'identifiant de la réponse touchée.
 * @returns {{ id: string, situation: string, texte: string } | null}  null : l'habitant dit une phrase de ../phrases, comme d'habitude.
 */
export function souvenirLong({ habitant, village, seances, complet, jour, dits = [], recues = [] }) {
  const voix = VOIX[habitant], n = nombre(jour);
  if (!voix || (dits.length && n - nombre(dits.at(-1).jour) < LONGS_ECART)) return null;
  for (const r of recues) {
    const dit = r.choix && LETTRE[r.id]?.qui === habitant && n - nombre(r.jour) >= CHOIX_ATTENDRE && !dits.some((d) => d.id === `choix/${r.id}`) && reponse(r.id, r.choix);
    if (dit && encoreVraie(r, { village, seances, complet })) return { id: `choix/${r.id}`, situation: "choix", texte: remplir(dit.souvenir, {}) };
  }
  const c = contexte({ village, seances, complet, jour }), arrive = c.v.arrivees[habitant];
  if (!c.c.sur || !arrive) return null;
  for (const s of ORDRE) {
    // Le même fait attend cinq mois, même chez un voisin ; la même phrase, quatre ans.
    if (dits.some((d) => (d.id.endsWith(`/${s}`) && n - nombre(d.jour) < CADENCE.situation) || (d.id === `long/${habitant}/${s}` && n - nombre(d.jour) < CADENCE.relire))) continue;
    const f = FAITS[s](c);
    if (f && arrive <= f.temoin) { const texte = remplir(voix[s], f.v); return { id: `long/${habitant}/${s}`, situation: s, texte: texte[0].toUpperCase() + texte.slice(1) }; }
  }
  return null;
}
