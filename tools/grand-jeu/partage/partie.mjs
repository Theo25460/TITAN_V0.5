/* LE VILLAGE, branché : les règles de ../progression telles que TITAN les joue, avec un compte, deux appareils et du hors ligne.
   Aucun nombre ici. Quatre choses seulement :
     - les gestes permis et leur forme exacte : tout le reste est refusé, ici comme sur le serveur ;
     - deux gestes de plus : « laisser » (laisser faire les habitants, gratuit) et « vivre » (un moment de vie, à son tour) ;
     - « paye » : le jour, n'importe lequel, où les jours actifs commencent à donner des pièces. Tant qu'il est null, une séance donne une étape et des crédits, comme avant ;
       ce qui est enregistré avant ce jour a déjà donné ses crédits. La semaine coupée paie les autres jours, cinq en tout avec les anciens, et toujours le premier depuis l'ouverture ;
     - les primes (une vague arrêtée, une quête, une page) suivent la même date : avant elle, le geste réussit et rien n'est versé.
   Source de js/core/village-moteur.js (node tools/build-village.mjs). Le serveur en est le jumeau : supabase/migrations/20270105370100_village.sql. */
import { PERMIS, sansPieces, nouvelle as neuve, avancer as relire, agir as faire } from "../progression/partie.mjs";
import { ARRIVEES, BATIMENTS, PIEGES, PIEGES_MAX, PREAVIS } from "../progression/regles.mjs";
import { poses, prevision, vendus } from "../progression/vagues.mjs";
import { MOMENTS, momentPret, vivre } from "../progression/habitants.mjs";
import { ATELIER, Atlas, CLOTURE, JOURS_MAX, STYLES, lundi, piecesDe, plus } from "../economie/regles.mjs";

export const REGLES = 1; // le numéro de ces règles, gardé dans chaque partie : une règle nouvelle saura relire une partie ancienne
/** Les gestes, et ce que chacun porte. */
export const GESTES = Object.freeze({
  visite: [], batir: ["id"], annuler: [], regarder: [], poser: ["piege"], parer: ["pieges"], retirer: ["piege"], reparer: ["id"], laisser: [], finir: ["id"], vivre: ["id"],
  accepter: [], refuser: [], partir: [], acheter: ["style"], rendre: ["style"], lever: [], pactiser: [], pause: [], reprendre: [],
});
/** Écrits dans les règles, pas encore ouverts : la caravane, et le cadeau d'Isaure, qui se compte en Élan. */
export const FERMES = Object.freeze(["choisir", "accueillir"]);

const copie = (x) => JSON.parse(JSON.stringify(x));
const refus = (code) => Object.assign(new Error(code), { code });

/** ouvert : le jour de la première ouverture. graine : un nombre fixe par personne. pieces : le solde du compte. paye : un jour, ou null. */
export const nouvelle = ({ ouvert, graine, pieces, paye = null }) => ({ ...neuve({ ouvert, graine, pieces, permis: PERMIS }), regles: REGLES, paye, jour: ouvert });

/** Une partie lue du serveur a perdu l'ordre de ses clés. Celui des arrivées compte : c'est lui qui départage deux moments de vie. */
export function ranger(etat) {
  const la = etat.progres.habitants;
  return { ...etat, progres: { ...etat.progres, habitants: Object.fromEntries(ARRIVEES.filter((a) => la[a.id]).map((a) => [a.id, la[a.id]])) } };
}

/** Les primes sont-elles versées, le jour du dernier passage ? */
export const verse = (s) => Boolean(s.paye) && s.jour >= s.paye;
const cree = (x) => String(x.cree || x.jour).slice(0, 10), parSemaine = (elans, s) => Object.fromEntries(Object.entries(elans).map(([k, n]) => [k, piecesDe(n, s.premier)]));
/** Une séance déjà payée en crédits. Le serveur le sait (« avant ») ; sinon, c'est le jour où elle a été enregistrée qui le dit. */
const ancienne = (s, x) => x.avant ?? cree(x) < s.paye;
/** Les pièces des jours actifs. « debut » : l'ouverture du village, ou le jour des pièces s'il vient après. Un jour d'avant, enregistré depuis, entre dans l'accueil.
    Une semaine d'avant « debut » est réglée : ni payée, ni reprise. */
function regler(s, seances, le) {
  if (!s.paye) return { livre: s.livre, acquis: s.acquis, pieces: s.pieces, gains: [] };
  const debut = s.ouvert > s.paye ? s.ouvert : s.paye, actifs = (l) => Atlas.semaines(l, { ouvert: debut, aujourdhui: le }), elans = {}, coupee = {}, accueil = Atlas.semaineAccueil(debut);
  const vieux = actifs(seances.filter((x) => ancienne(s, x))), neufs = actifs(seances.filter((x) => !ancienne(s, x) && cree(x) >= s.ouvert));
  let bienvenue = 0;
  for (const [k, jours] of Object.entries(neufs)) {
    const deja = vieux[k] || [], la = jours.filter((j) => !deja.includes(j)), place = Math.max(0, JOURS_MAX - deja.length), elan = (n) => Atlas.elanDe(Math.min(place, n)), avant = la.filter((j) => j < debut).length, tot = elan(avant);
    // La semaine coupée : le premier jour où l'on bouge depuis l'ouverture vaut toujours un premier jour, même après cinq jours payés en crédits. Les suivants reprennent leur rang.
    if (k === lundi(s.paye) && la.length > avant && (avant || !place)) coupee[k] = s.premier + piecesDe(elan(la.length) - elan(avant + 1));
    bienvenue += tot;
    if (elan(la.length) > tot) elans[k] = elan(la.length) - tot;
  }
  if (bienvenue) elans[accueil] = Math.min(Atlas.ACCUEIL, bienvenue);
  const ouverte = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => k >= lundi(debut) || k === accueil)), valeurs = { ...parSemaine(elans, s), ...coupee }, acquis = ouverte(s.acquis);
  // Une séance retirée reprend ce qui n'est pas dépensé, une seule fois : « acquis » empêche de le redemander.
  const compte = Atlas.solder(ouverte(s.livre), { ...acquis, ...Object.fromEntries(Object.entries(valeurs).map(([k, n]) => [k, Math.max(n, acquis[k] || 0)])) }, s.pieces, le);
  for (const [k, n] of Object.entries(compte.livre)) if (n > (valeurs[k] || 0)) acquis[k] = n;
  return { livre: { ...s.livre, ...compte.livre }, acquis: { ...s.acquis, ...acquis }, pieces: compte.elan, gains: compte.mouvements.map((m) => ({ type: "gain", semaine: m.semaine, n: m.n })) };
}
/** Relit le journal jusqu'à « jour ». Un jour plus ancien que le dernier vu est lu comme ce dernier : le temps du village ne recule pas. */
export function avancer(etat, toutes, jour) {
  const s = copie(etat), le = jour > s.jour ? jour : s.jour, seances = toutes.filter((x) => !sansPieces(etat, x.jour)); // un jour de repos ne se paie pas, donc ne se reprend pas non plus
  // Les pièces se règlent ici. Les règles du jeu reçoivent ensuite un livre déjà d'accord avec le journal : elles n'y ajoutent rien.
  const { gains, pieces, ...livres } = regler(s, seances, le), neuves = seances.filter((x) => cree(x) >= s.ouvert);
  const r = relire({ ...s, pieces, acquis: {}, livre: parSemaine(Atlas.cibles(Atlas.semaines(neuves, { ouvert: s.ouvert, aujourdhui: le }), s.ouvert), s) }, seances, le);
  Object.assign(r.etat, livres, { jour: le });
  r.evenements.unshift(...gains);
  if (!verse(r.etat)) for (const e of r.evenements) if (e.type === "quete" || e.type === "page") { r.etat.pieces -= e.n; e.n = 0; }
  return r;
}

/** La forme exacte d'un geste, ou une erreur : ni clé de trop, ni nom inconnu. */
export function forme(action) {
  const cles = action && typeof action === "object" && !Array.isArray(action) && typeof action.v === "string" ? Object.keys(action).filter((k) => k !== "v") : null;
  if (cles && FERMES.includes(action.v)) throw refus("FERME");
  if (!cles || !Object.hasOwn(GESTES, action.v) || cles.some((k) => !GESTES[action.v].includes(k))) throw refus("INCONNU");
  const { v, id, piege, pieges, style } = action;
  if (["batir", "finir"].includes(v) && !(typeof id === "string" && Object.hasOwn(BATIMENTS, id))) throw refus("INCONNU");
  if (v === "reparer" && "id" in action && !(typeof id === "string" && (id === CLOTURE || Object.hasOwn(BATIMENTS, id)))) throw refus("INCONNU");
  if (v === "vivre" && !MOMENTS.some((m) => m.id === id)) throw refus("INCONNU");
  if (["poser", "retirer"].includes(v) && !(typeof piege === "string" && Object.hasOwn(PIEGES, piege))) throw refus("INCONNU");
  if (v === "parer" && !(Array.isArray(pieges) && pieges.length > 0 && pieges.length <= PIEGES_MAX && pieges.every((p) => typeof p === "string" && Object.hasOwn(PIEGES, p)))) throw refus("INCONNU");
  // Les objets de l'Atelier s'y achètent toujours, avec la même bourse.
  if (["acheter", "rendre"].includes(v) && !(typeof style === "string" && Object.hasOwn(STYLES, style) && !Object.hasOwn(ATELIER, style))) throw refus("INCONNU");
  return action;
}

/** « Pour que rien ne passe » : plusieurs pièges d'un seul appui, tous ou aucun. La liste est celle que la personne a vue : si le village a changé depuis, on refuse au lieu de payer autre chose.
    Avec eux, rien ne passe ; sans l'un d'eux, quelque chose passerait : jamais une pièce pour rien. */
function parer(etat, pieges, jour) {
  const s = copie(etat), la = poses(s), passent = (l) => prevision(s, l).passent > 0, prix = pieges.reduce((t, p) => t + PIEGES[p].prix, 0);
  if (s.pause) throw refus("PAUSE");
  if (!s.attaque.arrive || s.attaque.arrive > plus(jour, PREAVIS)) throw refus("PAS_ENCORE");
  if (pieges.some((p) => !vendus(s).includes(p))) throw refus("FORGE");
  if (!passent(la)) throw refus("INUTILE");
  if (la.length + pieges.length > PIEGES_MAX) throw refus("COMPLET");
  if (s.pieces < prix) throw refus("PIECES");
  if (passent([...la, ...pieges]) || pieges.some((_, i) => !passent([...la, ...pieges.filter((_p, j) => j !== i)]))) throw refus("INUTILE");
  s.progres.pieges.push(...pieges);
  s.pieces -= prix;
  s.dernier = null;
  return { etat: s, evenements: [{ type: "parer", pieges: [...pieges], prix }] };
}

/** Un geste, le jour du dernier passage. À appeler après avancer(). */
export function agir(etat, action) {
  forme(action);
  const { jour } = etat;
  switch (action.v) {
    case "visite": return { etat: copie(etat), evenements: [] };
    case "laisser": {
      const s = copie(etat);
      if (!s.degats) throw refus("RIEN_A_REPARER");
      s.degats.laisse = true; // rien à payer : l'écran ne repose plus la question
      return { etat: s, evenements: [{ type: "laisser" }] };
    }
    case "vivre": {
      const m = momentPret(etat, jour);
      if (m?.id !== action.id) throw refus("PAS_ENCORE");
      return { etat: vivre(etat, m, jour), evenements: [{ type: "vivre", id: m.id }] };
    }
    case "parer": return parer(etat, action.pieges, jour);
    case "lever":
      if (etat.malus?.quoi !== "pacte") throw refus("RIEN_A_LEVER");
      break;
    default:
  }
  const r = faire(etat, action, { jour });
  for (const e of r.evenements) if (e.type === "batir") delete e.phase; // un mot français : l'écran le tire de prochain(), dans sa langue
  // Une vague se regarde aussi en se mettant au repos, quand les ombres sont déjà là.
  if (!verse(etat)) for (const e of r.evenements) if (e.type === "regarder") { r.etat.pieces -= e.n; e.n = 0; }
  return r;
}

/** Ce qui a changé entre deux états, à raconter : { arrivees, gain, annonce, quete, reparees }. */
export function nouvelles(avant, apres) {
  const somme = (l) => Object.values(l).reduce((a, b) => a + b, 0);
  return {
    arrivees: Object.keys(apres.progres.habitants).filter((id) => !avant.progres.habitants[id]),
    gain: Math.max(0, somme(apres.livre) - somme(avant.livre)),
    annonce: apres.progres.dit && apres.progres.dit !== avant.progres.dit ? apres.attaque.arrive : null,
    quete: Boolean(apres.quete?.etat === "offerte" && avant.quete?.etat !== "offerte"),
    reparees: (avant.degats?.choses || []).filter((id) => !(apres.degats?.choses || []).includes(id)),
  };
}

/** Le lundi de la semaine d'un jour. */
export { lundi };
