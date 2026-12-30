/* LE GRAND JEU, l'économie : une partie. Deux fonctions pures, branchées nulle part.
     avancer(etat, seances, jour, pas)  relit le journal : paie les jours actifs, fait revenir l'expédition, annonce un Effacé.
     agir(etat, action, o)         un geste du joueur ; lève une erreur avec un code si la règle le refuse.
   Toutes deux rendent { etat, evenements } sans toucher à l'état reçu. Le temps est toujours donné, jamais lu. */
import {
  Atlas, BATIMENTS, BIENVENUE, CADEAU_ISAURE, CLOTURE, ECART_ATTAQUES, ENTRAIDE, EXPEDITION_JOURS, JOURS_ENTRE, JOURS_MAX, PAGES_MAX, PARTIS, PLUS_TARD_MAX, PREAVIS, PREMIER, PREMIERE_ATTAQUE, PRIME_DEFENSE,
  PRIME_PAGE, PRIME_QUETE, QUETE_ECART, RENDRE_JOURS, STYLES, TRAVAUX_TOTAL, TROUVAILLES_MAX, TROUVAILLES_PAR_PAGE, demande, enVente, lundi, piecesDe, plus, prixPlusTard, prixReparation, prochain, quiVient, resoudre, touches, travaux,
} from "./regles.mjs";
import { PLANCHES, choisir, marcher, neuve, venus } from "./caravane.mjs";
import { MALUS, TOUS, actif, effectifs, peut, poser } from "./malus.mjs";

export const VERSION = 1;
const copie = (x) => JSON.parse(JSON.stringify(x));
const refus = (code, plusDe = {}) => Object.assign(new Error(code), { code, ...plusDe });

/** Une partie neuve. pieces : le solde de crédits du compte, repris tel quel. ouvert : le jour de la bascule, ou de l'inscription. */
export function nouvelle({ ouvert, graine = 1, pieces = BIENVENUE, premier = PREMIER, permis = TOUS, mondes = [], tarif, entraide, dabord, equipe }) {
  return {
    v: VERSION, graine, ouvert, pieces, premier, ...(tarif && { tarif: [...tarif] }), ...(entraide && { entraide: [...entraide] }), ...(dabord && { dabord: [...dabord] }), ...(equipe && { equipe }), // d'autres tables que REPARER et ENTRAIDE de regles.mjs ; dabord : ce qui se répare en premier
    isaure: null, // le jour où Isaure a donné ses quatre Élan : au compte, pas à la région ni à l'appareil
    livre: {}, // { lundi: pièces payées }, tenu par la même fonction que le livre d'Élan
    acquis: {}, // { lundi: pièces déjà dépensées d'une séance retirée } : on ne les redemande jamais
    comptes: {}, // { lundi: jours comptés }, cinq au plus, jamais en baisse
    avance: 0, // jours comptés hors pause et village ouvert : ce qui fait marcher quêtes et expéditions
    batiments: {}, chantier: null, dernier: null,
    degats: null, // { choses, semaine, reste, ferme } : ce qui est à réparer, la dernière semaine comptée, les semaines d'entraide qui restent, le village fermé ou non
    attaque: { faites: 0, depuis: 0, arrive: null, finie: null }, connus: [],
    quete: null, visite: null, // quete : { etat: "offerte" | "prise", but, depuis }
    expeditions: [], trouvailles: 0,
    styles: {}, rendus: [], pause: null,
    rafistoles: {}, // { bâtiment: combien de fois } : réparé par les habitants, à finir pour de bon avant le niveau suivant
    caravane: neuve(mondes),
    permis: [...permis], malus: null, // { quoi, fin, id } : un seul à la fois, voir malus.mjs
    pacte: null, pages: 0, // le jour du dernier pacte, et les pages rares gagnées
  };
}

/** Relit le journal jusqu'à « jour » compris. Une séance : { jour, minutes, cree }, comme pour l'Élan. « pas » : [{ jour, pas, minutes }], voir caravane.mjs. */
export function avancer(etat, seances, jour, pas = []) {
  const s = copie(etat), evenements = [], dire = (type, o = {}) => evenements.push({ type, ...o });
  // Une séance enregistrée avant l'ouverture a déjà été payée en crédits : elle ne l'est pas deux fois.
  const neuves = seances.filter((x) => String(x.cree || x.jour).slice(0, 10) >= s.ouvert);
  const actifs = Atlas.semaines(neuves, { ouvert: s.ouvert, aujourdhui: jour });
  const valeurs = Object.fromEntries(Object.entries(Atlas.cibles(actifs, s.ouvert)).map(([k, n]) => [k, piecesDe(n, s.premier)]));
  // Une séance retirée reprend ce qui n'est pas dépensé, une seule fois. Atlas.solder seul le redemanderait à la relecture suivante : « acquis » l'en empêche.
  const compte = Atlas.solder(s.livre, { ...s.acquis, ...Object.fromEntries(Object.entries(valeurs).map(([k, n]) => [k, Math.max(n, s.acquis[k] || 0)])) }, s.pieces, jour);
  s.livre = compte.livre;
  for (const [k, n] of Object.entries(s.livre)) if (n > (valeurs[k] || 0)) s.acquis[k] = n;
  s.pieces = compte.elan;
  for (const m of compte.mouvements) dire("gain", { semaine: m.semaine, n: m.n });

  if (s.malus && jour >= s.malus.fin) {
    // Une absence ne tient pas un pacte : il finit, sans page.
    if (s.malus.quoi === "pacte" && s.malus.vues) { s.pages++; dire("page rare"); }
    dire("fin", { quoi: s.malus.quoi });
    s.malus = null;
  }
  s.caravane = marcher(s.caravane, pas, { ouvert: s.ouvert, aujourdhui: jour });

  // Sans paiement, les habitants réparent une chose à la fois, la plus abîmée d'abord. Le village rouvre dès la première finie : trois semaines actives au plus.
  const semaine = lundi(jour), enPlus = Object.keys(actifs).filter((k) => s.degats && k > s.degats.semaine && actifs[k].some((j) => j >= s.ouvert)).sort();
  for (const k of enPlus) {
    if (!s.degats) break;
    s.degats.semaine = k;
    if (s.pause || --s.degats.reste > 0) continue;
    // equipe : quand beaucoup est abîmé, ils réparent plusieurs choses la même semaine, une pour « equipe » choses abîmées.
    for (let k = Math.ceil(s.degats.choses.length / (s.equipe || Infinity)) || 1; k > 0 && s.degats; k--) {
      const id = dabord(s)[0] || parPrix(s).at(-1);
      // Ce qu'ils réparent tient debout. Il faudra le réparer pour de bon avant de monter ce bâtiment d'un niveau.
      // sansSuite : la première attaque de ../progression, que les habitants remettent à neuf sans rien laisser à payer.
      if (id !== CLOTURE && !s.degats.sansSuite) { s.rafistoles[id] = Math.min(PLUS_TARD_MAX, (s.rafistoles[id] || 0) + 1); poser(s, "arret", jour, { id }); }
      retirer(s, [id]);
      dire("entraide", { id, reste: s.degats?.choses.length || 0 });
    }
  }
  for (const [semaine, jours] of Object.entries(actifs)) {
    const n = Math.min(JOURS_MAX, jours.filter((j) => j >= s.ouvert).length), avant = s.comptes[semaine] || 0;
    if (n <= avant) continue;
    s.comptes[semaine] = n;
    if (s.pause) continue;
    // Un village fermé a tout le monde au travail : quêtes et expéditions attendent. L'Effacé suivant, lui, approche encore : ne pas payer n'est pas une trêve.
    if (s.degats?.ferme) s.attaque.depuis -= n - avant;
    else s.avance += n - avant;
  }
  if (s.pause) return { etat: s, evenements };
  if (s.degats?.ferme) return { etat: s, evenements };

  if (s.quete?.etat === "prise" && s.avance - s.quete.depuis >= s.quete.but) {
    s.pieces += PRIME_QUETE;
    s.quete = null;
    dire("quete", { n: PRIME_QUETE });
  }
  if (!s.quete && s.batiments.auberge && (!s.visite || jour >= s.visite)) {
    s.quete = { etat: "offerte", but: demande(s.comptes, semaine), depuis: s.avance };
    s.visite = plus(jour, QUETE_ECART);
    dire("aventurier", { but: s.quete.but });
  }
  for (const depart of s.expeditions.filter((d) => s.avance - d >= EXPEDITION_JOURS)) {
    s.expeditions.splice(s.expeditions.indexOf(depart), 1);
    const trouve = s.trouvailles < TROUVAILLES_MAX;
    if (trouve) s.trouvailles++;
    dire("retour", { trouve });
    if (trouve && s.trouvailles % TROUVAILLES_PAR_PAGE === 0 && s.trouvailles / TROUVAILLES_PAR_PAGE <= PAGES_MAX) { s.pieces += PRIME_PAGE; dire("page", { n: PRIME_PAGE }); }
  }
  // Un Effacé approche : jamais dans un village fermé, jamais plus d'un à la fois, jamais sans que la personne ait bougé depuis le dernier.
  const a = s.attaque;
  if (!a.arrive && s.avance - a.depuis >= (a.faites ? JOURS_ENTRE : PREMIERE_ATTAQUE)) {
    const tot = plus(jour, PREAVIS[effectifs(s).tour || 0]), ecart = a.finie ? plus(a.finie, ECART_ATTAQUES) : tot;
    a.arrive = tot > ecart ? tot : ecart;
    dire("annonce", { arrive: a.arrive });
  }
  return { etat: s, evenements };
}

/** Les choses à réparer, de la moins chère à la plus chère. */
const parPrix = (s) => [...s.degats.choses].sort((a, b) => prixReparation(a, s.batiments, s.tarif) - prixReparation(b, s.batiments, s.tarif));
const dabord = (s) => (s.dabord || []).filter((id) => s.degats.choses.includes(id));
const attente = (s, choses) => Math.max(...choses.map((id) => (s.entraide || ENTRAIDE)[s.batiments[id] || 0]));
/** Enlève des choses réparées, payées ou non : le village rouvre, et les habitants passent à la suivante. Modifie l'état donné. */
function retirer(s, ids) {
  const enCours = parPrix(s).at(-1), choses = s.degats.choses.filter((id, i, tous) => !ids.includes(id) || (id === CLOTURE && tous.indexOf(id) !== i));
  s.degats = choses.length ? { ...s.degats, choses, ferme: false, reste: ids.includes(enCours) ? attente(s, choses) : s.degats.reste } : null;
}
/** Le village complet : tous les niveaux, et rien qui ne tienne que par les habitants. Une attaque ensuite n'y change rien : l'écran garde la date. */
export const complet = (s) => travaux(s.batiments) >= TRAVAUX_TOTAL && !Object.keys(s.rafistoles).length;
/** Tout ce que coûterait la réparation d'aujourd'hui. */
export const note = (s) => (s.degats ? s.degats.choses.reduce((t, id) => t + prixReparation(id, s.batiments, s.tarif), 0) : 0);

/** L'Effacé annoncé, ou null. */
export const approche = (etat) => (etat.attaque.arrive ? quiVient(etat.graine, etat.attaque.faites + 1) : null);

/** Le prix du prochain niveau, avec la réparation que les habitants ont laissée à finir. */
export const prixTravail = (s, id) => prochain(s.batiments, id).prix + prixPlusTard(id, s.batiments, s.rafistoles[id] || 0, s.tarif) + (s.degats?.choses.includes(id) ? prixReparation(id, s.batiments, s.tarif) : 0);

/** Pourquoi un bâtiment ne peut pas monter aujourd'hui : un code, ou null. L'écran le dit avant l'appui. */
export function empeche(s, id, jour) {
  const p = Object.hasOwn(BATIMENTS, id) ? prochain(s.batiments, id) : null;
  if (!p) return Object.hasOwn(BATIMENTS, id) ? "FINI" : "INCONNU";
  if (s.pause) return "PAUSE";
  if (s.degats?.ferme) return "ABIME";
  if (s.attaque.arrive && s.attaque.arrive <= jour) return "ATTAQUE";
  if (travaux(s.batiments) < p.avant) return "TROP_TOT";
  if (s.chantier === lundi(jour)) return "UN_PAR_SEMAINE";
  if (!s.comptes[lundi(jour)]) return "BOUGER";
  return s.pieces < prixTravail(s, id) ? "PIECES" : null;
}

/** Un geste. o : { jour, habitants, rallumes }. rallumes : les Effacés dont le lieu a repris ses couleurs dans l'Atlas. */
export function agir(etat, action, { jour, habitants = 0, rallumes = [] }) {
  const s = copie(etat), semaine = lundi(jour), dernier = s.dernier;
  let evenement = { type: action.v };
  s.dernier = null; // seul le tout dernier geste s'annule
  switch (action.v) {
    case "accueillir":
      // Revoir la scène, changer de région ou relire une région ne donne rien de plus.
      if (s.isaure) throw refus("DEJA_RECU");
      s.isaure = jour;
      evenement = { ...evenement, elan: CADEAU_ISAURE };
      break;
    case "batir": {
      const non = empeche(s, action.id, jour);
      if (non) throw refus(non);
      const prix = prixTravail(s, action.id), { niveau } = prochain(s.batiments, action.id), rafistole = s.rafistoles[action.id] || 0, degats = copie(s.degats);
      if (degats?.choses.includes(action.id)) retirer(s, [action.id]);
      delete s.rafistoles[action.id];
      if (actif(s, "arret")?.id === action.id) s.malus = null;
      s.pieces -= prix;
      s.batiments[action.id] = niveau;
      s.dernier = { id: action.id, prix, jour, chantier: s.chantier, rafistole, degats };
      s.chantier = semaine;
      evenement = { ...evenement, id: action.id, niveau, prix };
      break;
    }
    case "annuler": {
      if (!dernier || dernier.jour !== jour) throw refus("TROP_TARD");
      s.pieces += dernier.prix;
      s.batiments[dernier.id] -= 1;
      s.chantier = dernier.chantier;
      s.degats = dernier.degats;
      if (dernier.rafistole) s.rafistoles[dernier.id] = dernier.rafistole;
      if (!s.batiments.auberge) s.quete = null;
      break;
    }
    case "regarder": {
      if (s.pause) throw refus("PAUSE");
      if (!s.attaque.arrive || s.attaque.arrive > jour) throw refus("PAS_ENCORE");
      const qui = approche(s), defenses = action.defenses || [], colere = actif(s, "rancune")?.id === qui.id;
      const r = resoudre({ batiments: effectifs(s), faible: qui.faible, defenses, geant: qui.geant, habitants: habitants + venus(s.caravane), colere: colere ? MALUS.rancune.force : 1 });
      s.attaque = { faites: s.attaque.faites + 1, depuis: s.avance, arrive: null, finie: jour };
      if (!s.connus.includes(qui.id)) s.connus.push(qui.id);
      s.caravane.renseigne = false;
      if (r.crans) {
        // Ce qui attendait encore attend toujours : les dégâts s'ajoutent, une fois par bâtiment.
        const la = s.degats?.choses || [], choses = [...la, ...touches(s.graine, s.attaque.faites, r.crans, s.batiments).filter((id) => !la.includes(id))];
        s.degats = { choses, semaine, reste: attente(s, choses), ferme: true };
      }
      if (r.bonne || !r.crans) s.pieces += PRIME_DEFENSE;
      if (colere) s.malus = null; // une fois, pas davantage
      if (actif(s, "pacte")) s.malus.vues = (s.malus.vues || 0) + 1;
      // Une mauvaise défense laisse une suite : la brume d'un géant, ou la rancune d'un Effacé dont le lieu est encore dans la nuit.
      if (!r.bonne && qui.geant) poser(s, "brume", jour);
      if (!r.bonne && !qui.geant && !colere && !rallumes.includes(qui.id)) poser(s, "rancune", jour, { id: qui.id });
      evenement = { ...evenement, colere };
      evenement = { ...evenement, ...r, id: qui.id, geant: qui.geant, note: note(s) };
      break;
    }
    case "reparer": {
      if (!s.degats) throw refus("RIEN_A_REPARER");
      // Une chose choisie, ou toutes, de la moins chère à la plus chère, aussi loin que va la bourse. Les planches de la caravane paient leur part d'abord.
      if (action.planches && !s.caravane.planches) throw refus("PAS_DE_PLANCHES");
      if (action.id && !s.degats.choses.includes(action.id)) throw refus("RIEN_A_REPARER");
      const choses = action.id ? [action.id] : [...new Set([...dabord(s), ...parPrix(s)])], aide = action.planches ? PLANCHES : 0;
      let total = 0, faits = 0;
      for (const id of choses) { const prix = prixReparation(id, s.batiments, s.tarif); if (total + prix <= s.pieces + aide) { total += prix; retirer(s, [id]); faits++; } }
      if (!faits) throw refus("PIECES");
      if (action.planches) s.caravane.planches = 0;
      const prix = Math.max(0, total - aide);
      s.pieces -= prix;
      evenement = { ...evenement, crans: faits, prix };
      break;
    }
    case "finir": {
      // Réparer pour de bon ce que les habitants ont fait tenir.
      if (!s.rafistoles[action.id]) throw refus("RIEN_A_REPARER");
      const prix = prixPlusTard(action.id, s.batiments, s.rafistoles[action.id], s.tarif);
      if (s.pieces < prix) throw refus("PIECES");
      s.pieces -= prix;
      delete s.rafistoles[action.id];
      if (actif(s, "arret")?.id === action.id) s.malus = null;
      evenement = { ...evenement, id: action.id, prix };
      break;
    }
    case "lever": {
      // Le geste qui lève un malus. L'Élan de la balise, et le lieu rallumé d'un Effacé, se jouent dans l'Atlas : c'est lui qui appelle.
      const m = s.malus;
      if (!m || !["brume", "rancune", "pacte"].includes(m.quoi)) throw refus("RIEN_A_LEVER");
      evenement = { ...evenement, quoi: m.quoi, elan: m.quoi === "brume" ? -MALUS.brume.balise : 0 };
      s.malus = null;
      break;
    }
    case "pactiser":
      if (s.pause) throw refus("PAUSE");
      if (!s.batiments.auberge || !s.batiments.remparts || !peut(s, "pacte") || (s.pacte && jour < plus(s.pacte, MALUS.pacte.ecart))) throw refus("PAS_DE_PACTE");
      poser(s, "pacte", jour);
      s.pacte = jour;
      break;
    case "choisir": {
      const r = choisir(s.caravane, action.quoi, { devine: s.batiments.tour >= 3 });
      if (!r) throw refus("PAS_PROPOSE");
      s.caravane = r.caravane;
      evenement = r.evenement;
      break;
    }
    case "pause":
      if (s.pause) throw refus("PAUSE");
      s.pause = jour;
      break;
    case "reprendre":
      if (!s.pause) throw refus("PAS_EN_PAUSE");
      s.pause = null;
      // Le même Effacé attend, et laisse deux jours pour se préparer.
      if (s.attaque.arrive && s.attaque.arrive < plus(jour, PREAVIS[0])) s.attaque.arrive = plus(jour, PREAVIS[0]);
      break;
    case "accepter":
      if (s.pause) throw refus("PAUSE");
      if (s.quete?.etat !== "offerte") throw refus("PAS_DE_QUETE");
      s.quete = { ...s.quete, etat: "prise", depuis: s.avance };
      break;
    case "refuser":
      if (!s.quete) throw refus("PAS_DE_QUETE");
      s.quete = null;
      break;
    case "partir":
      if (s.pause) throw refus("PAUSE");
      if (s.expeditions.length >= PARTIS[s.batiments.ecurie || 0]) throw refus("PERSONNE_DE_LIBRE");
      s.expeditions.push(s.avance);
      break;
    case "acheter": {
      const prix = Object.hasOwn(STYLES, action.style) ? STYLES[action.style] : null;
      if (!prix || !enVente(action.style, semaine, s.batiments.marche || 0)) throw refus("PAS_EN_VENTE");
      if (s.styles[action.style]) throw refus("DEJA_A_TOI");
      if (s.pieces < prix) throw refus("PIECES");
      s.pieces -= prix;
      s.styles[action.style] = { jour, prix };
      evenement = { ...evenement, style: action.style, prix };
      break;
    }
    case "rendre": {
      const x = s.styles[action.style];
      if (!x) throw refus("PAS_A_TOI");
      if (jour > plus(x.jour, RENDRE_JOURS) || s.rendus.includes(action.style)) throw refus("TROP_TARD");
      s.pieces += x.prix;
      delete s.styles[action.style];
      s.rendus.push(action.style);
      break;
    }
    default:
      throw refus("INCONNU");
  }
  return { etat: s, evenements: [evenement] };
}
