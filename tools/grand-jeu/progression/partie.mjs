/* LE GRAND JEU, la progression : une partie. Les deux mêmes fonctions pures que ../economie/partie.mjs, avec les règles de regles.mjs.
     avancer(etat, seances, jour, pas)   agir(etat, action, o)
   L'état est celui de l'économie, plus « progres ». Le temps est toujours donné, jamais lu. */
import * as Eco from "../economie/partie.mjs";
import { Atlas, ENTRAIDE, JOURS_ENTRE, plus, nombre, prixPlusTard, prixReparation } from "../economie/regles.mjs";
import { actif } from "../economie/malus.mjs";
import { ABSENCE, ARRIVEES, BATIMENTS, BOUGER, ECART, FENETRE, NIVEAUX_AVANT, NIVEAUX_TOTAL, OUVRE, PAR_FENETRE, PREMIERE, REPARER, REPIT, etapesDe, niveaux, prixEtape } from "./regles.mjs";

const refus = (code) => Object.assign(new Error(code), { code });
const copie = (x) => JSON.parse(JSON.stringify(x));

export function nouvelle(o) {
  return { ...Eco.nouvelle({ tarif: REPARER, ...o }), progres: {
    poses: {}, // { bâtiment: étapes déjà posées du niveau en cours }
    etapes: 0, // toutes les étapes posées depuis le début
    habitants: {}, // { habitant: jour d'arrivée }
    attaques: [], // les jours des deux derniers passages
    dit: null, // le jour où l'Effacé qui approche a été annoncé
    abime: false, // un Effacé a-t-il déjà abîmé quelque chose ?
    moments: {}, moment: null, // { habitant: moments vus }, et le jour du dernier vu : voir habitants.mjs
  } };
}

/** Les jours où l'on a bougé, cinq par semaine au plus. */
export const joursComptes = (s) => Object.values(s.comptes).reduce((a, b) => a + b, 0);
export const semainesActives = (s) => Object.values(s.comptes).filter((n) => n > 0).length;
/** Les étapes gagnées et pas encore posées. */
export const etapesEnMain = (s) => Math.max(0, joursComptes(s) - s.progres.etapes);

/** Le prix doux de la première attaque ne vaut que pour elle. Modifie l'état donné. */
const tarif = (s) => { if (!s.degats?.sansSuite) s.tarif = [...REPARER]; return s; };

/** Relit le journal, comme l'économie, puis fait venir les habitants et place l'Effacé suivant. */
export function avancer(etat, seances, jour, pas = []) {
  const { etat: s, evenements } = Eco.avancer(etat, seances, jour, pas), p = tarif(s).progres;
  for (const a of ARRIVEES) {
    if (p.habitants[a.id]) continue;
    if (joursComptes(s) < (a.jours ?? Infinity) && semainesActives(s) < (a.semaine ?? Infinity)) break; // toujours dans l'ordre
    if (p.habitants[a.avec] !== jour && Object.values(p.habitants).includes(jour)) break; // un seul par jour, sauf ceux qui viennent ensemble
    p.habitants[a.id] = jour;
    evenements.push({ type: "habitant", id: a.id });
  }
  const i = evenements.findIndex((e) => e.type === "annonce");
  if (i >= 0) {
    // Dix jours au moins depuis le dernier, et jamais plus de deux en trente jours.
    evenements.splice(i, 1);
    const [avant, dernier] = p.attaques.length > 1 ? p.attaques : [null, p.attaques[0]];
    for (const d of [dernier && plus(dernier, ECART), avant && plus(avant, FENETRE)]) if (d && d > s.attaque.arrive) s.attaque.arrive = d;
  }
  if (s.attaque.arrive && !s.pause) {
    // Une absence n'attire personne : l'Effacé attend, puis laisse deux jours au retour. Le jour même ne compte pas : on regarde la dernière fois d'avant.
    const avant = Object.values(Atlas.semaines(seances, { ouvert: s.ouvert, aujourdhui: jour })).flat().filter((j) => j < jour).sort().at(-1);
    if (avant && nombre(jour) - nombre(avant) > ABSENCE && s.attaque.arrive < plus(jour, REPIT)) { s.attaque.arrive = plus(jour, REPIT); p.dit = null; }
    const preavis = (s.batiments.tour || 0) >= 3 ? 4 : 2;
    if (!p.dit && jour >= plus(s.attaque.arrive, -preavis)) { p.dit = jour; evenements.push({ type: "annonce", arrive: s.attaque.arrive }); }
  }
  return { etat: s, evenements };
}

/** Le prochain niveau d'un bâtiment, et l'étape où l'on en est ; null s'il est fini. */
export function prochain(s, id) {
  const n = s.batiments[id] || 0;
  if (n >= BATIMENTS[id].prix.length) return null;
  const niveau = n + 1, sur = etapesDe(id, niveau), etape = (s.progres.poses[id] || 0) + 1;
  // Une réparation laissée à finir se paie avec la première étape.
  const reste = (etape === 1 ? prixPlusTard(id, s.batiments, s.rafistoles[id] || 0, s.tarif) : 0) + (s.degats?.choses.includes(id) ? prixReparation(id, s.batiments, s.tarif) : 0);
  return { niveau, etape, sur, prix: prixEtape(id, niveau, etape) + reste, total: BATIMENTS[id].prix[n] };
}
/** Ouvert : la personne peut le choisir, même sans avoir encore les pièces. */
export function ouvert(s, id) {
  const n = s.batiments[id] || 0, o = OUVRE[id];
  if (n >= BATIMENTS[id].prix.length) return false;
  if (n === 0) return !o || (o.habitant ? Boolean(s.progres.habitants[o.habitant]) : Boolean(s.batiments[o.batiment]));
  return niveaux(s.batiments) >= NIVEAUX_AVANT[n];
}
export const choix = (s) => Object.keys(BATIMENTS).filter((id) => ouvert(s, id));

/** Pourquoi une étape ne peut pas être posée aujourd'hui : un code, ou null. */
export function empeche(s, id, jour) {
  if (!Object.hasOwn(BATIMENTS, id)) return "INCONNU";
  const p = prochain(s, id);
  if (!p) return "FINI";
  if (s.pause) return "PAUSE";
  if (s.degats?.ferme) return "ABIME";
  if (s.attaque.arrive && s.attaque.arrive <= jour) return "ATTAQUE";
  if (!ouvert(s, id)) return "TROP_TOT";
  if (!etapesEnMain(s)) return "BOUGER";
  return s.pieces < p.prix ? "PIECES" : null;
}
export const complet = (s) => niveaux(s.batiments) >= NIVEAUX_TOTAL && !Object.keys(s.rafistoles).length;

export function agir(etat, action, o) {
  const { jour } = o;
  if (action.v === "batir") {
    const non = empeche(etat, action.id, jour);
    if (non) throw refus(non);
    const s = copie(etat), { id } = action, p = prochain(s, id), avant = copie({ poses: s.progres.poses, batiments: s.batiments, rafistoles: s.rafistoles, degats: s.degats, malus: s.malus });
    s.dernier = null;
    s.pieces -= p.prix;
    if (p.etape === 1) { delete s.rafistoles[id]; if (actif(s, "arret")?.id === id) s.malus = null; }
    if (s.degats?.choses.includes(id)) { const choses = s.degats.choses.filter((x) => x !== id); s.degats = choses.length ? { ...s.degats, choses } : null; }
    s.progres.etapes++;
    const fini = p.etape === p.sur;
    if (fini) { s.batiments[id] = p.niveau; delete s.progres.poses[id]; } else s.progres.poses[id] = p.etape;
    s.dernier = { jour, prix: p.prix, avant };
    return { etat: s, evenements: [{ type: "batir", id, niveau: p.niveau, etape: p.etape, sur: p.sur, prix: p.prix, fini }] };
  }
  if (action.v === "annuler") {
    if (!etat.dernier || etat.dernier.jour !== jour) throw refus("TROP_TARD");
    const s = copie(etat), { avant, prix } = s.dernier;
    Object.assign(s, { batiments: avant.batiments, rafistoles: avant.rafistoles, degats: avant.degats, malus: avant.malus, dernier: null });
    s.progres.poses = avant.poses;
    s.progres.etapes--;
    s.pieces += prix;
    if (!s.batiments.auberge) s.quete = null;
    return { etat: s, evenements: [{ type: "annuler" }] };
  }
  const habitants = Object.keys(etat.progres.habitants).length, r = Eco.agir(etat, action, { habitants, ...o });
  if (action.v === "regarder") { r.etat.progres.attaques = [...r.etat.progres.attaques, jour].slice(-2); r.etat.progres.dit = null; r.etat.attaque.depuis += BOUGER - JOURS_ENTRE; }
  if (action.v === "regarder" && r.evenements[0].crans && !r.etat.progres.abime) {
    const s = r.etat;
    s.progres.abime = true;
    s.tarif = REPARER.map(() => PREMIERE);
    s.degats = { ...s.degats, choses: s.degats.choses.slice(0, 1), sansSuite: true };
    s.degats.reste = ENTRAIDE[s.batiments[s.degats.choses[0]] || 0];
    Object.assign(r.evenements[0], { crans: 1, note: Eco.note(s), premiere: true });
  }
  tarif(r.etat);
  if (action.v === "reprendre") r.etat.progres.dit = null;
  return r;
}
