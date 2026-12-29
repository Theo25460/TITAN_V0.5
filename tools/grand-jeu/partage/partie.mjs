/* LE VILLAGE, branché : les règles de ../progression telles que TITAN les joue, avec un compte, deux appareils et du hors ligne.
   Aucun nombre ici. Quatre choses seulement :
     - les gestes permis et leur forme exacte : tout le reste est refusé, ici comme sur le serveur ;
     - deux gestes de plus : « laisser » (laisser faire les habitants, gratuit) et « vivre » (un moment de vie, à son tour) ;
     - « paye » : le lundi où les jours actifs commencent à donner des pièces. Tant qu'il est null, une séance donne une étape et des crédits, comme avant ;
     - les primes (une vague arrêtée, une quête, une page) suivent la même date : avant elle, le geste réussit et rien n'est versé.
   Source de js/core/village-moteur.js (node tools/build-village.mjs). Le serveur en est le jumeau : supabase/migrations/20270105370100_village.sql. */
import { PERMIS, sansPieces, nouvelle as neuve, avancer as relire, agir as faire } from "../progression/partie.mjs";
import { ARRIVEES, BATIMENTS, PIEGES } from "../progression/regles.mjs";
import { MOMENTS, momentPret, vivre } from "../progression/habitants.mjs";
import { ATELIER, Atlas, CLOTURE, STYLES, lundi, piecesDe } from "../economie/regles.mjs";

export const REGLES = 1; // le numéro de ces règles, gardé dans chaque partie : une règle nouvelle saura relire une partie ancienne
/** Les gestes, et ce que chacun porte. */
export const GESTES = Object.freeze({
  visite: [], batir: ["id"], annuler: [], regarder: [], poser: ["piege"], retirer: ["piege"], reparer: ["id"], laisser: [], finir: ["id"], vivre: ["id"],
  accepter: [], refuser: [], partir: [], acheter: ["style"], rendre: ["style"], lever: [], pactiser: [], pause: [], reprendre: [],
});
/** Écrits dans les règles, pas encore ouverts : la caravane, et le cadeau d'Isaure, qui se compte en Élan. */
export const FERMES = Object.freeze(["choisir", "accueillir"]);

const copie = (x) => JSON.parse(JSON.stringify(x));
const refus = (code) => Object.assign(new Error(code), { code });

/** ouvert : le jour de la première ouverture. graine : un nombre fixe par personne. pieces : le solde du compte. paye : un lundi, ou null. */
export const nouvelle = ({ ouvert, graine, pieces, paye = null }) => ({ ...neuve({ ouvert, graine, pieces, permis: PERMIS }), regles: REGLES, paye, jour: ouvert });

/** Une partie lue du serveur a perdu l'ordre de ses clés. Celui des arrivées compte : c'est lui qui départage deux moments de vie. */
export function ranger(etat) {
  const la = etat.progres.habitants;
  return { ...etat, progres: { ...etat.progres, habitants: Object.fromEntries(ARRIVEES.filter((a) => la[a.id]).map((a) => [a.id, la[a.id]])) } };
}

/** Les primes sont-elles versées, le jour du dernier passage ? */
export const verse = (s) => Boolean(s.paye) && s.jour >= s.paye;
const payee = (s, semaine) => Boolean(s.paye) && (s.ouvert >= s.paye || semaine >= s.paye);
/** Relit le journal jusqu'à « jour ». Un jour plus ancien que le dernier vu est lu comme ce dernier : le temps du village ne recule pas. */
export function avancer(etat, toutes, jour) {
  const s = copie(etat), le = jour > s.jour ? jour : s.jour, hors = [], seances = toutes.filter((x) => !sansPieces(etat, x.jour)); // un jour de repos ne se paie pas, donc ne se reprend pas non plus
  // Une semaine d'avant le passage aux pièces est tenue pour déjà réglée : elle n'est jamais payée, ni reprise. Une semaine payée le reste, même si la date change.
  const neuves = seances.filter((x) => String(x.cree || x.jour).slice(0, 10) >= s.ouvert);
  for (const [k, n] of Object.entries(Atlas.cibles(Atlas.semaines(neuves, { ouvert: s.ouvert, aujourdhui: le }), s.ouvert))) if (!payee(s, k) && !Object.hasOwn(s.livre, k)) { s.livre[k] = piecesDe(n, s.premier); hors.push(k); }
  const r = relire(s, seances, le);
  for (const k of hors) { delete r.etat.livre[k]; delete r.etat.acquis[k]; }
  r.etat.jour = le;
  if (!verse(r.etat)) for (const e of r.evenements) if (e.type === "quete" || e.type === "page") { r.etat.pieces -= e.n; e.n = 0; }
  return r;
}

/** La forme exacte d'un geste, ou une erreur : ni clé de trop, ni nom inconnu. */
export function forme(action) {
  const cles = action && typeof action === "object" && !Array.isArray(action) && typeof action.v === "string" ? Object.keys(action).filter((k) => k !== "v") : null;
  if (cles && FERMES.includes(action.v)) throw refus("FERME");
  if (!cles || !Object.hasOwn(GESTES, action.v) || cles.some((k) => !GESTES[action.v].includes(k))) throw refus("INCONNU");
  const { v, id, piege, style } = action;
  if (["batir", "finir"].includes(v) && !(typeof id === "string" && Object.hasOwn(BATIMENTS, id))) throw refus("INCONNU");
  if (v === "reparer" && "id" in action && !(typeof id === "string" && (id === CLOTURE || Object.hasOwn(BATIMENTS, id)))) throw refus("INCONNU");
  if (v === "vivre" && !MOMENTS.some((m) => m.id === id)) throw refus("INCONNU");
  if (["poser", "retirer"].includes(v) && !(typeof piege === "string" && Object.hasOwn(PIEGES, piege))) throw refus("INCONNU");
  // Les objets de l'Atelier s'y achètent toujours, avec la même bourse.
  if (["acheter", "rendre"].includes(v) && !(typeof style === "string" && Object.hasOwn(STYLES, style) && !Object.hasOwn(ATELIER, style))) throw refus("INCONNU");
  return action;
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
