/* Les phrases des étapes, des vagues et de l'arrêt, avec les vrais nombres. Tout réparer et réparer une chose restent dans ../economie/phrases.mjs ; laisserFaire, signerPacte et malus sont ici. */
import { NOMS as HUIT } from "../economie/phrases.mjs";
import { note } from "../economie/partie.mjs";
import { CLOTURE, prixPlusTard } from "../economie/regles.mjs";
import { MALUS } from "../economie/malus.mjs";
import { aGarder, empeche, etapesEnMain, ouvert, prochain } from "./partie.mjs";
import { DETTE, EQUIPE, GROUPE_MAX, NIVEAUX_AVANT, OUVRE, PIEGES, SANS_PIECES, niveaux } from "./regles.mjs";
import { conseil, debord, parade, poses, prevision, vendus } from "./vagues.mjs";
import { HABITANTS } from "./habitants.mjs";

export const NOMS = Object.freeze({ ...HUIT, four: "le four", moulin: "le moulin", scene: "la petite scène" });
const fr = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, " "), grand = (t) => t[0].toUpperCase() + t.slice(1), pieces = (n) => `${fr(n)} pièce${n > 1 ? "s" : ""}`;

/** « Tu as bougé : 2 étapes à poser. » Rien à dire quand il n'y en a pas. */
export const enMain = (s) => { const n = etapesEnMain(s); return n ? `Tu as bougé : ${n > 1 ? `${n} étapes` : "une étape"} à poser.` : ""; };
/** Le prix de la prochaine étape, avant l'appui. */
export function etape(s, id) {
  const p = prochain(s, id);
  return p && `${grand(NOMS[id])}, niveau ${p.niveau} : ${p.sur > 1 ? `${p.phase}, étape ${p.etape} sur ${p.sur}, ` : "les 2 étapes du jour, "}${pieces(p.prix)}.`;
}
/** Quand `chantierDabord` le dit, à la place de « tout réparer ». */
export const etapeDabord = () => "Une étape d’abord ? Les habitants réparent gratuitement pendant ce temps.";
/** Pourquoi l'étape attend, ou "" si elle peut se poser. Jamais un reproche. */
export function attend(s, id, jour) {
  const non = empeche(s, id, jour), o = OUVRE[id];
  if (non === "PIECES") return `Il manque ${pieces(prochain(s, id).prix - s.pieces)}. Ça attendra.`;
  if (non === "TROP_TOT" && !(s.batiments[id] || ouvert(s, id))) return o.habitant ? `${grand(NOMS[id])} attend l’arrivée de quelqu’un : ${HABITANTS[o.habitant].metier}.` : `${grand(NOMS[id])} viendra après ${NOMS[o.batiment]}.`;
  if (non === "TROP_TOT") { const n = NIVEAUX_AVANT[s.batiments[id]] - niveaux(s.batiments); return `Encore ${n} niveau${n > 1 ? "x" : ""} à finir ailleurs, et ce sera possible.`; }
  return { FINI: "C’est fini, et c’est beau.", PAUSE: "Le village est en pause.", ABIME: "On répare d’abord.", ATTAQUE: "Les monstres sont là. On va d’abord au refuge.", BOUGER: "La prochaine étape viendra un jour où tu bouges." }[non] || "";
}

/* ---------------------------------------------------------------- les vagues de monstres */
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"], LETTRES = ["", "Une chose", "Deux choses", "Trois choses", "Quatre choses", "Cinq choses", "Six choses", "Sept choses", "Huit choses", "Neuf choses", "Dix choses", "Onze choses", "Douze choses"];
const date = (j) => `${j.endsWith("-01") ? "1er" : Number(j.slice(8))} ${MOIS[Number(j.slice(5, 7)) - 1]}`, monstres = (n) => `${n} monstre${n > 1 ? "s" : ""}`, liste = (L) => (L.length > 1 ? `${L.slice(0, -1).join(", ")} et ${L.at(-1)}` : L[0]);
export const NOMS_PIEGES = Object.freeze({ lanternes: "des lanternes", clochettes: "des clochettes", braises: "des braises" });
/** La vague annoncée. */
export const approche = (s) => { const v = prevision(s); return `${grand(monstres(v.ombres))} sortiront du brouillard${v.ombres > GROUPE_MAX ? ", par petits groupes," : ""} le ${date(s.attaque.arrive)}.${v.grande ? " Un grand monstre viendra le dernier." : ""}`; };
/** La prévision, à montrer dès l'annonce. Elle dit toujours vrai, avec les pièges déjà posés. */
export function prevue(s) {
  const v = prevision(s), n = v.choses.length, avec = poses(s).length > 0;
  if (!v.passent) return avec ? "La lumière de la tour et tes pièges suffiront." : "La tour et le rempart suffiront, sans piège.";
  if (v.fuient && !v.premiere && n > 1) return `La vague est trop forte pour le village. Tout sera à réparer, pour ${pieces(v.cout)}.`;
  return `La vague est trop forte pour le village.${n ? ` ${LETTRES[n]} ser${n > 1 ? "ont" : "a"} à réparer, pour ${pieces(v.cout)}.` : ""}`;
}
/** Un piège et son prix, avant l'appui. */
export const piege = (id) => `${grand(NOMS_PIEGES[id])} : ${pieces(PIEGES[id].prix)}. Les monstres ralentissent, et la tour a plus de temps.`;
const enListe = (pieges) => liste(Object.entries(pieges.reduce((o, p) => ({ ...o, [p]: (o[p] || 0) + 1 }), {})).map(([p, n]) => `${["", "", "deux fois ", "trois fois "][n]}${NOMS_PIEGES[p]}`));
/** Ce qui coûte le moins, ou null quand il n'y a rien à acheter. Jamais un ordre. */
export function conseiller(s) {
  const c = conseil(s);
  return c.pieges.length ? `Le moins cher : ${enListe(c.pieges)}, pour ${pieces(c.prix)}. ${c.reste ? "Il restera un peu à réparer." : "Rien ne passerait."}` : null;
}
/** Ce qu'il faut pour que rien ne passe, quand le moins cher laisse passer quelque chose. null : rien à dire. À montrer dès l'annonce, pour savoir ce que l'on garde. */
export function parer(s) {
  const p = parade(s);
  return p?.prix && conseil(s).passent ? `Pour que rien ne passe : ${enListe(p.pieges)}. Cela coûte ${pieces(p.prix)}.` : null;
}
/** Avant la forge, ou quand un piège demande un niveau de plus. null : il est en vente. */
export const pasEnVente = (s, id) => (vendus(s).includes(id) ? null : (s.batiments.forge || 0) ? `Thaïs vendra ${NOMS_PIEGES[id]} avec la forge au niveau ${PIEGES[id].forge}.` : "Thaïs vendra des pièges quand sa forge sera debout.");
/** L'avertissement, sur la page du village et avant de bâtir autre chose. null : rien à dire. id : ce que la personne s'apprête à monter. */
export function fragile(s, id = null) {
  const n = debord(s, id);
  if (!n) return null;
  return `${id && !debord(s) ? `Après ${NOMS[id]}, une vague ordinaire passera.` : "Une vague ordinaire passe déjà."} La tour ou le rempart l’arrêteraient.`;
}
/** Après la vague. e : l'événement de « regarder ». */
export function apres(e) {
  if (!e.passent) return `Les monstres sont repartis dans le brouillard. Rien n’est cassé. ${grand(pieces(e.n))} pour le village.`;
  return `${e.fuient ? "Les monstres se sont enfuis dans la forêt. " : ""}Tout le monde est sorti du refuge.${e.crans ? ` ${LETTRES[e.crans]} ${e.crans > 1 ? "sont" : "est"} à réparer.` : " Rien de plus n’est cassé."}`;
}
/** Sous « Tout réparer », quand le jeu garde de quoi bâtir. null : rien à dire. */
export const onGarde = (s, jour) => { const n = aGarder(s, jour); return n ? `On garde ${pieces(n)} pour ton prochain chantier.` : null; };
/** Laisser faire : gratuit. Finir plus tard coûte le prix d'une réparation, une seule fois par bâtiment. */
export function laisserFaire(s) {
  const n = s.degats.sansSuite ? 0 : s.degats.choses.filter((id) => id !== CLOTURE && !s.rafistoles[id]).reduce((t, id) => t + prixPlusTard(id, s.batiments, DETTE, s.tarif), 0), k = s.degats.choses.length, equipe = Math.ceil(k / EQUIPE);
  return `Laisser faire les habitants : gratuit. ${k > 1 ? `Ils réparent ${equipe > 1 ? `${LETTRES[equipe].toLowerCase()} la prochaine semaine où tu bouges` : "une chose par semaine où tu bouges"}.` : "Ce sera fait la prochaine semaine où tu bouges."}${n ? ` Avant le niveau suivant, il restera ${pieces(n)} à payer.` : ""}`;
}
export const signerPacte = () => `Signer le pacte : un niveau de rempart en moins pendant ${MALUS.pacte.jours / 7} semaines. En échange, une page rare si une vague vient.`;
export function malus(s) {
  const m = s.malus, fin = m && date(m.fin);
  if (!m) return null;
  return `Le pacte tient jusqu’au ${fin}. Un niveau de rempart en moins, puis une page rare. Tu peux le rompre, sans la page.`;
}
export const RENSEIGNEMENT = "Un renseignement, et des lanternes offertes. Elles servent dès que la forge est debout.";

/* ---------------------------------------------------------------- l'arrêt : pause ou blessure */
/** Avant l'appui, toujours en entier : ce qui s'arrête, et pour combien de temps. */
export const avantArret = () => `Le village se repose avec toi. Aucun monstre ne vient, et rien ne se perd. Aucune pièce ne rentre non plus, pendant ${SANS_PIECES} jours au moins. Celles que tu as se dépensent toujours.`;
export const arrete = () => "Le village t’attend. Prends le temps qu’il faut.";
/** Au retour. e : l'événement de « reprendre ». jour : aujourd'hui. Une vague qui a déjà reculé une fois attend dans le brouillard. */
export const rouvert = (e, jour) => (!e.vague ? "Le village reprend. Rien n’a changé."
  : `Le village reprend. ${e.pieces > jour ? `Les pièces reviennent le ${date(e.pieces)}. ` : ""}${e.vague > jour ? `Aucun monstre avant le ${date(e.vague)}.` : "Les monstres attendaient dans le brouillard. Ils sont là."}`);
