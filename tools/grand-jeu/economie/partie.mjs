/* LE GRAND JEU, l'économie : une partie. Deux fonctions pures, branchées nulle part.
     avancer(etat, seances, jour, pas)  relit le journal : paie les jours actifs, fait revenir l'expédition, annonce un Effacé.
     agir(etat, action, o)         un geste du joueur ; lève une erreur avec un code si la règle le refuse.
   Toutes deux rendent { etat, evenements } sans toucher à l'état reçu. Le temps est toujours donné, jamais lu. */
import {
  Atlas, BAREME, BATIMENTS, BIENVENUE, CADEAU_ISAURE, CLOTURE, ECART_ATTAQUES, EXPEDITION_JOURS, JOURS_ENTRE, JOURS_MAX, PAGES_MAX, PARTIS, PREAVIS, PREMIERE_ATTAQUE, PRIME_DEFENSE,
  PRIME_PAGE, PRIME_QUETE, QUETE_ECART, RENDRE_JOURS, STYLES, TRAVAUX_TOTAL, TROUVAILLES_MAX, TROUVAILLES_PAR_PAGE, demande, enVente, lundi, piecesDe, plus, prixReparation, prochain, quiVient, resoudre, touches, travaux,
} from "./regles.mjs";
import { PLANCHES, choisir, enAttente, marcher, neuve, venus } from "./caravane.mjs";
import { ESSAYES, RETENUS, actif, effectifs, peut, poser, tempete } from "./malus.mjs";

export const VERSION = 1;
const copie = (x) => JSON.parse(JSON.stringify(x));
const refus = (code, plusDe = {}) => Object.assign(new Error(code), { code, ...plusDe });

/** Une partie neuve. pieces : le solde de crédits du compte, repris tel quel. ouvert : le jour de la bascule, ou de l'inscription. */
export function nouvelle({ ouvert, graine = 1, pieces = BIENVENUE, premier = BAREME[0], permis = RETENUS }) {
  return {
    v: VERSION, graine, ouvert, pieces, premier,
    isaure: null, // le jour où Isaure a donné ses quatre Élan : au compte, pas à la région ni à l'appareil
    livre: {}, // { lundi: pièces payées }, tenu par la même fonction que le livre d'Élan
    acquis: {}, // { lundi: pièces déjà dépensées d'une séance retirée } : on ne les redemande jamais
    comptes: {}, // { lundi: jours comptés }, cinq au plus, jamais en baisse
    avance: 0, // jours comptés hors pause et hors dégâts : ce qui fait marcher attaques, quêtes et expéditions
    batiments: {}, chantier: null, dernier: null,
    degats: null, // { choses: [bâtiment touché], semaine }
    attaque: { faites: 0, depuis: 0, arrive: null, finie: null }, connus: [],
    quete: null, visite: null, // quete : { etat: "offerte" | "prise", but, depuis }
    expeditions: [], trouvailles: 0,
    styles: {}, rendus: [], pause: null,
    rafistoles: {}, // { bâtiment: true } : réparé par les habitants, à finir avant le niveau suivant
    caravane: neuve(),
    permis: [...permis], malus: null, // { quoi, fin, id } : un seul à la fois, voir malus.mjs
    serie: {}, abri: null, tempete: null, eboule: 0, pacte: null, pages: 0,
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

  // Les habitants réparent une chose, la plus chère, la première semaine où l'on bouge après l'attaque, puis tout le reste la suivante : jamais plus de deux semaines actives.
  const semaine = lundi(jour), bouge = (actifs[semaine] || []).some((j) => j >= s.ouvert);
  if (s.degats && !s.pause && bouge && semaine > s.degats.semaine) {
    const la = parPrix(s), choses = s.degats.aide ? [] : la.slice(0, -1);
    // Ce qu'ils réparent tient debout et marche. Il faudra seulement le réparer pour de bon avant de monter ce bâtiment d'un niveau.
    for (const id of la.slice(choses.length).reverse()) if (id !== CLOTURE) { s.rafistoles[id] = true; poser(s, "arret", jour, { id }); }
    s.degats = choses.length ? { choses, semaine, aide: true } : null;
    dire("entraide", { reste: choses.length });
  }
  for (const [semaine, jours] of Object.entries(actifs)) {
    const n = Math.min(JOURS_MAX, jours.filter((j) => j >= s.ouvert).length), avant = s.comptes[semaine] || 0;
    if (n <= avant) continue;
    s.comptes[semaine] = n;
    // Un village abîmé a tout le monde au travail : quêtes, expéditions et Effacés attendent. Les jours, eux, restent payés.
    if (!s.pause && !s.degats) s.avance += n - avant;
  }
  if (s.pause) return { etat: s, evenements };
  if (tempete(s.graine, semaine) && s.tempete !== semaine) {
    s.tempete = semaine;
    if (s.abri !== semaine && poser(s, "gel", semaine)) dire("gel");
  }
  const n = s.caravane.choisies + 1;
  if (enAttente(s.caravane) > 0 && n % ESSAYES.eboulement.tous === 0 && s.eboule !== n && poser(s, "eboulement", jour)) s.eboule = n;

  if (s.degats) return { etat: s, evenements };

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
  // Un Effacé approche : jamais dans un village abîmé, jamais plus d'un à la fois, jamais sans que la personne ait bougé depuis le dernier.
  const a = s.attaque;
  if (!a.arrive && s.avance - a.depuis >= (a.faites ? JOURS_ENTRE : PREMIERE_ATTAQUE)) {
    const tot = plus(jour, PREAVIS[effectifs(s).tour || 0]), ecart = a.finie ? plus(a.finie, ECART_ATTAQUES) : tot;
    a.arrive = tot > ecart ? tot : ecart;
    dire("annonce", { arrive: a.arrive });
  }
  return { etat: s, evenements };
}

/** Les choses à réparer, de la moins chère à la plus chère. */
const parPrix = (s) => [...s.degats.choses].sort((a, b) => prixReparation(a, s.batiments) - prixReparation(b, s.batiments));
/** Le village complet : tous les niveaux, et rien qui ne tienne que par les habitants. */
export const complet = (s) => travaux(s.batiments) >= TRAVAUX_TOTAL && !s.degats && !Object.keys(s.rafistoles).length;
/** Tout ce que coûterait la réparation d'aujourd'hui. */
export const note = (s) => (s.degats ? s.degats.choses.reduce((t, id) => t + prixReparation(id, s.batiments), 0) : 0);

/** L'Effacé annoncé, ou null. */
export const approche = (etat) => (etat.attaque.arrive ? quiVient(etat.graine, etat.attaque.faites + 1) : null);

/** Le prix du prochain niveau, avec la réparation que les habitants ont laissée à finir. */
export const prixTravail = (s, id) => prochain(s.batiments, id).prix + (s.rafistoles[id] ? prixReparation(id, s.batiments) : 0);

/** Pourquoi un bâtiment ne peut pas monter aujourd'hui : un code, ou null. L'écran le dit avant l'appui. */
export function empeche(s, id, jour) {
  const p = Object.hasOwn(BATIMENTS, id) ? prochain(s.batiments, id) : null;
  if (!p) return Object.hasOwn(BATIMENTS, id) ? "FINI" : "INCONNU";
  if (s.pause) return "PAUSE";
  if (s.degats) return "ABIME";
  if (actif(s, "gel")) return "GEL";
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
      const prix = prixTravail(s, action.id), { niveau } = prochain(s.batiments, action.id), rafistole = Boolean(s.rafistoles[action.id]);
      delete s.rafistoles[action.id];
      if (actif(s, "arret")?.id === action.id) s.malus = null;
      s.pieces -= prix;
      s.batiments[action.id] = niveau;
      s.dernier = { id: action.id, prix, jour, chantier: s.chantier, rafistole };
      s.chantier = semaine;
      evenement = { ...evenement, id: action.id, niveau, prix };
      break;
    }
    case "annuler": {
      if (!dernier || dernier.jour !== jour) throw refus("TROP_TARD");
      s.pieces += dernier.prix;
      s.batiments[dernier.id] -= 1;
      s.chantier = dernier.chantier;
      if (dernier.rafistole) s.rafistoles[dernier.id] = true;
      if (!s.batiments.auberge) s.quete = null;
      break;
    }
    case "regarder": {
      if (s.pause) throw refus("PAUSE");
      if (!s.attaque.arrive || s.attaque.arrive > jour) throw refus("PAS_ENCORE");
      const qui = approche(s), defenses = action.defenses || [], colere = actif(s, "rancune")?.id === qui.id;
      const usee = s.permis.includes("usure") && (s.serie[qui.faible] || 0) >= ESSAYES.usure.fois - 1;
      const r = resoudre({ batiments: effectifs(s), faible: qui.faible, defenses, geant: qui.geant, habitants: habitants + venus(s.caravane), colere: colere ? ESSAYES.rancune.force : 1, usee });
      s.serie = Object.fromEntries(defenses.map((d) => [d, (s.serie[d] || 0) + 1]));
      s.attaque = { faites: s.attaque.faites + 1, depuis: s.avance, arrive: null, finie: jour };
      if (!s.connus.includes(qui.id)) s.connus.push(qui.id);
      s.caravane.renseigne = false;
      if (r.crans) s.degats = { choses: touches(s.graine, s.attaque.faites, r.crans, s.batiments), semaine };
      if (r.bonne || !r.crans) s.pieces += PRIME_DEFENSE;
      if (colere) s.malus = null; // une fois, pas davantage
      if (actif(s, "pacte")) s.malus.vues = (s.malus.vues || 0) + 1;
      // Une mauvaise défense laisse une suite : la brume d'un géant, ou la rancune d'un Effacé dont le lieu est encore dans la nuit.
      if (!r.bonne && qui.geant) poser(s, "brume", jour);
      if (!r.bonne && !qui.geant && !colere && !rallumes.includes(qui.id)) poser(s, "rancune", jour, { id: qui.id });
      evenement = { ...evenement, colere, usee: usee && r.bonne };
      evenement = { ...evenement, ...r, id: qui.id, geant: qui.geant, note: note(s) };
      break;
    }
    case "reparer": {
      if (!s.degats) throw refus("RIEN_A_REPARER");
      // Du moins cher au plus cher, aussi loin que va la bourse. Les planches de la caravane paient leur part d'abord.
      if (action.planches && !s.caravane.planches) throw refus("PAS_DE_PLANCHES");
      const choses = parPrix(s), aide = action.planches ? PLANCHES : 0;
      let total = 0, faits = 0;
      while (choses.length && total + prixReparation(choses[0], s.batiments) <= s.pieces + aide) { total += prixReparation(choses.shift(), s.batiments); faits++; }
      if (!faits) throw refus("PIECES");
      if (action.planches) s.caravane.planches = 0;
      const prix = Math.max(0, total - aide);
      s.pieces -= prix;
      s.degats = choses.length ? { ...s.degats, choses } : null;
      evenement = { ...evenement, crans: faits, prix };
      break;
    }
    case "finir": {
      // Réparer pour de bon ce que les habitants ont fait tenir.
      if (!s.rafistoles[action.id]) throw refus("RIEN_A_REPARER");
      const prix = prixReparation(action.id, s.batiments);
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
      if (!m || !["brume", "rancune", "eboulement", "pacte"].includes(m.quoi)) throw refus("RIEN_A_LEVER");
      if (m.quoi === "eboulement") { if (!s.caravane.planches) throw refus("PAS_DE_PLANCHES"); s.caravane.planches = 0; }
      evenement = { ...evenement, quoi: m.quoi, elan: m.quoi === "brume" ? -ESSAYES.brume.balise : 0 };
      s.malus = null;
      break;
    }
    case "abriter": {
      const suivante = plus(semaine, 7);
      if (!s.permis.includes("gel") || !tempete(s.graine, suivante) || s.abri === suivante) throw refus("PAS_DE_TEMPETE");
      if (s.pieces < ESSAYES.gel.abri) throw refus("PIECES");
      s.pieces -= ESSAYES.gel.abri;
      s.abri = suivante;
      evenement = { ...evenement, prix: ESSAYES.gel.abri };
      break;
    }
    case "pactiser":
      if (s.pause) throw refus("PAUSE");
      if (!s.batiments.auberge || !s.batiments.remparts || !peut(s, "pacte") || (s.pacte && jour < plus(s.pacte, ESSAYES.pacte.ecart))) throw refus("PAS_DE_PACTE");
      poser(s, "pacte", jour);
      s.pacte = jour;
      break;
    case "choisir": {
      if (actif(s, "eboulement")) throw refus("EBOULEMENT");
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
