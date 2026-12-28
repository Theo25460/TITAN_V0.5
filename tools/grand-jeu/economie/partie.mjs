/* LE GRAND JEU, l'économie : une partie. Deux fonctions pures, branchées nulle part.
     avancer(etat, seances, jour)  relit le journal : paie les jours actifs, fait revenir l'expédition, annonce un Effacé.
     agir(etat, action, o)         un geste du joueur ; lève une erreur avec un code si la règle le refuse.
   Toutes deux rendent { etat, evenements } sans toucher à l'état reçu. Le temps est toujours donné, jamais lu. */
import {
  Atlas, BATIMENTS, BIENVENUE, CADEAU_ISAURE, ECART_ATTAQUES, EXPEDITION_JOURS, JOURS_ENTRE, JOURS_MAX, PAGES_MAX, PARTIS, PIECES_PAR_ELAN, PREAVIS, PREMIERE_ATTAQUE, PRIME_DEFENSE,
  PRIME_PAGE, PRIME_QUETE, QUETE_ECART, RENDRE_JOURS, STYLES, TROUVAILLES_MAX, TROUVAILLES_PAR_PAGE, demande, enVente, lundi, plus, prixReparation, prochain, quiVient, resoudre, travaux,
} from "./regles.mjs";

export const VERSION = 1;
const copie = (x) => JSON.parse(JSON.stringify(x));
const refus = (code, plusDe = {}) => Object.assign(new Error(code), { code, ...plusDe });

/** Une partie neuve. pieces : le solde de crédits du compte, repris tel quel. ouvert : le jour de la bascule, ou de l'inscription. */
export function nouvelle({ ouvert, graine = 1, pieces = BIENVENUE }) {
  return {
    v: VERSION, graine, ouvert, pieces,
    isaure: null, // le jour où Isaure a donné ses quatre Élan : au compte, pas à la région ni à l'appareil
    livre: {}, // { lundi: pièces payées }, tenu par la même fonction que le livre d'Élan
    acquis: {}, // { lundi: pièces déjà dépensées d'une séance retirée } : on ne les redemande jamais
    comptes: {}, // { lundi: jours comptés }, cinq au plus, jamais en baisse
    avance: 0, // jours comptés hors pause : ce qui fait marcher attaques, quêtes et expéditions
    batiments: {}, chantier: null, dernier: null,
    degats: null, // { crans, semaine }
    attaque: { faites: 0, depuis: 0, arrive: null, finie: null }, connus: [],
    quete: null, visite: null, // quete : { etat: "offerte" | "prise", but, depuis }
    expeditions: [], trouvailles: 0,
    styles: {}, rendus: [], pause: null,
  };
}

/** Relit le journal jusqu'à « jour » compris. Une séance : { jour, minutes, cree }, comme pour l'Élan. */
export function avancer(etat, seances, jour) {
  const s = copie(etat), evenements = [], dire = (type, o = {}) => evenements.push({ type, ...o });
  // Une séance enregistrée avant l'ouverture a déjà été payée en crédits : elle ne l'est pas deux fois.
  const neuves = seances.filter((x) => String(x.cree || x.jour).slice(0, 10) >= s.ouvert);
  const actifs = Atlas.semaines(neuves, { ouvert: s.ouvert, aujourdhui: jour });
  const valeurs = Object.fromEntries(Object.entries(Atlas.cibles(actifs, s.ouvert)).map(([k, n]) => [k, n * PIECES_PAR_ELAN]));
  // Une séance retirée reprend ce qui n'est pas dépensé, une seule fois. Atlas.solder seul le redemanderait à la relecture suivante : « acquis » l'en empêche.
  const compte = Atlas.solder(s.livre, { ...s.acquis, ...Object.fromEntries(Object.entries(valeurs).map(([k, n]) => [k, Math.max(n, s.acquis[k] || 0)])) }, s.pieces, jour);
  s.livre = compte.livre;
  for (const [k, n] of Object.entries(s.livre)) if (n > (valeurs[k] || 0)) s.acquis[k] = n;
  s.pieces = compte.elan;
  for (const m of compte.mouvements) dire("gain", { semaine: m.semaine, n: m.n });

  for (const [semaine, jours] of Object.entries(actifs)) {
    const n = Math.min(JOURS_MAX, jours.filter((j) => j >= s.ouvert).length), avant = s.comptes[semaine] || 0;
    if (n <= avant) continue;
    s.comptes[semaine] = n;
    if (!s.pause) s.avance += n - avant;
  }
  if (s.pause) return { etat: s, evenements };

  const semaine = lundi(jour), bouge = (s.comptes[semaine] || 0) > 0;
  if (s.degats && bouge && semaine > s.degats.semaine) {
    s.degats = s.degats.crans > 1 ? { crans: s.degats.crans - 1, semaine } : null;
    dire("entraide", { reste: s.degats?.crans || 0 });
  }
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
  if (!a.arrive && !s.degats && s.avance - a.depuis >= (a.faites ? JOURS_ENTRE : PREMIERE_ATTAQUE)) {
    const tot = plus(jour, PREAVIS[s.batiments.tour || 0]), ecart = a.finie ? plus(a.finie, ECART_ATTAQUES) : tot;
    a.arrive = tot > ecart ? tot : ecart;
    dire("annonce", { arrive: a.arrive });
  }
  return { etat: s, evenements };
}

/** L'Effacé annoncé, ou null. */
export const approche = (etat) => (etat.attaque.arrive ? quiVient(etat.graine, etat.attaque.faites + 1) : null);

/** Pourquoi un bâtiment ne peut pas monter aujourd'hui : un code, ou null. L'écran le dit avant l'appui. */
export function empeche(s, id, jour) {
  const p = Object.hasOwn(BATIMENTS, id) ? prochain(s.batiments, id) : null;
  if (!p) return Object.hasOwn(BATIMENTS, id) ? "FINI" : "INCONNU";
  if (s.pause) return "PAUSE";
  if (s.degats) return "ABIME";
  if (s.attaque.arrive && s.attaque.arrive <= jour) return "ATTAQUE";
  if (travaux(s.batiments) < p.avant) return "TROP_TOT";
  if (s.chantier === lundi(jour)) return "UN_PAR_SEMAINE";
  if (!s.comptes[lundi(jour)]) return "BOUGER";
  return s.pieces < p.prix ? "PIECES" : null;
}

/** Un geste. o : { jour, habitants }. */
export function agir(etat, action, { jour, habitants = 0 }) {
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
      const { prix, niveau } = prochain(s.batiments, action.id);
      s.pieces -= prix;
      s.batiments[action.id] = niveau;
      s.dernier = { id: action.id, prix, jour, chantier: s.chantier };
      s.chantier = semaine;
      evenement = { ...evenement, id: action.id, niveau, prix };
      break;
    }
    case "annuler": {
      if (!dernier || dernier.jour !== jour) throw refus("TROP_TARD");
      s.pieces += dernier.prix;
      s.batiments[dernier.id] -= 1;
      s.chantier = dernier.chantier;
      if (!s.batiments.auberge) s.quete = null;
      break;
    }
    case "regarder": {
      if (s.pause) throw refus("PAUSE");
      if (!s.attaque.arrive || s.attaque.arrive > jour) throw refus("PAS_ENCORE");
      const qui = approche(s), r = resoudre({ batiments: s.batiments, faible: qui.faible, defenses: action.defenses || [], geant: qui.geant, habitants });
      s.attaque = { faites: s.attaque.faites + 1, depuis: s.avance, arrive: null, finie: jour };
      if (!s.connus.includes(qui.id)) s.connus.push(qui.id);
      if (r.crans) s.degats = { crans: r.crans, semaine };
      else s.pieces += PRIME_DEFENSE;
      evenement = { ...evenement, ...r, id: qui.id, geant: qui.geant };
      break;
    }
    case "reparer": {
      if (!s.degats) throw refus("RIEN_A_REPARER");
      // Tout si possible, sinon ce que la bourse permet.
      let n = s.degats.crans;
      while (n && prixReparation(n, s.batiments.infirmerie || 0) > s.pieces) n--;
      if (!n) throw refus("PIECES");
      const prix = prixReparation(n, s.batiments.infirmerie || 0);
      s.pieces -= prix;
      s.degats = s.degats.crans > n ? { ...s.degats, crans: s.degats.crans - n } : null;
      evenement = { ...evenement, crans: n, prix };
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
