/* LE GRAND JEU, la progression : une partie. Les deux mêmes fonctions pures que ../economie/partie.mjs, avec les règles de regles.mjs.
     avancer(etat, seances, jour, pas)   agir(etat, action, o)
   L'état est celui de l'économie, plus « progres ». Le temps est toujours donné, jamais lu. */
import * as Eco from "../economie/partie.mjs";
import { Atlas, PREMIERE_ATTAQUE, lundi, plus, prixPlusTard, prixReparation } from "../economie/regles.mjs";
import { actif } from "../economie/malus.mjs";
import { ABSENCE, ARRIVEES, BATIMENTS, DETTE, ENTRAIDE, GAGNEE, LONG, NIVEAUX_AVANT, NIVEAUX_TOTAL, OUVRE, PIEGES, PIEGES_MAX, PREAVIS, PREMIERE, REPARER, REPIT, REPORT, REPORT_LONG, SANS_PIECES, SOUFFLE, etapesDe, niveaux, prixEtape } from "./regles.mjs";
import { jours, poses, prevision } from "./vagues.mjs";

const refus = (code) => Object.assign(new Error(code), { code });
const copie = (x) => JSON.parse(JSON.stringify(x));

/** La brume et la rancune venaient d'une mauvaise défense choisie : il n'y a plus de choix, donc plus de brume ni de rancune. */
export const PERMIS = Object.freeze(["arret", "pacte"]);

export function nouvelle(o) {
  return { ...Eco.nouvelle({ tarif: REPARER, entraide: ENTRAIDE, permis: PERMIS, ...o }), progres: {
    poses: {}, // { bâtiment: étapes déjà posées du niveau en cours }
    etapes: 0, // toutes les étapes posées depuis le début
    habitants: {}, // { habitant: jour d'arrivée }
    semaine: null, // la dernière semaine active qui a fait venir une vague
    dit: null, // le jour où la vague qui approche a été annoncée
    pieges: [], // les pièges posés pour elle
    abime: false, // une vague a-t-elle déjà abîmé quelque chose ?
    arrets: [], // les arrêts du village : [{ du, au }], sans pièces entre les deux. au : null tant qu'il dure. La raison ne s'écrit nulle part
    calme: null, // aucune vague avant ce jour
    pacte: null, // un pacte signé attend la fin de l'arrêt
    moments: {}, moment: null, // { habitant: moments vus }, et le jour du dernier vu : voir habitants.mjs
  } };
}

/** Les jours où l'on a bougé, cinq par semaine au plus. */
export const joursComptes = (s) => Object.values(s.comptes).reduce((a, b) => a + b, 0);
export const semainesActives = (s) => Object.values(s.comptes).filter((n) => n > 0).length;
/** Les étapes gagnées et pas encore posées. */
export const etapesEnMain = (s) => Math.max(0, joursComptes(s) - s.progres.etapes);

/** Ce jour-là ne donne aucune pièce, ni au village ni ailleurs dans TITAN (niveau, semaine tenue, pub) : le village est à l'arrêt. Le jour où l'on arrête compte encore, celui où les pièces reviennent aussi. */
export const sansPieces = (s, jour) => s.progres.arrets.some((a) => jour > a.du && (!a.au || jour < a.au));

/** Le prix doux de la première attaque ne vaut que pour elle. Modifie l'état donné. */
const tarif = (s) => { if (!s.degats?.sansSuite) s.tarif = [...REPARER]; return s; };

/** Prévoit la vague suivante : une par semaine active, jamais deux la même semaine du calendrier. Modifie l'état donné. */
function guetter(s, jour) {
  const a = s.attaque, p = s.progres, semaine = Object.keys(s.comptes).filter((k) => s.comptes[k] > 0).sort().at(-1);
  if (s.pause || a.arrive || !semaine || semaine <= (p.semaine || "") || (!a.faites && s.avance < PREMIERE_ATTAQUE)) return;
  let le = plus(jour, PREAVIS);
  if (a.finie && le < plus(a.finie, SOUFFLE)) le = plus(a.finie, SOUFFLE);
  if (a.finie && lundi(le) === lundi(a.finie)) le = plus(lundi(le), 7);
  a.arrive = p.calme && le < p.calme ? p.calme : le;
  p.semaine = semaine;
}

/** Relit le journal, comme l'économie, puis fait venir les habitants et prévoit la vague suivante. */
export function avancer(etat, toutes, jour, tousPas = []) {
  const seances = toutes.filter((x) => !sansPieces(etat, x.jour)), pas = tousPas.filter((x) => !sansPieces(etat, x.jour)), { etat: s, evenements } = Eco.avancer(etat, seances, jour, pas), p = tarif(s).progres;
  // La tour et le rempart ne sont jamais à l'arrêt : une vague passée n'affaiblit pas la défense contre la suivante.
  if (["tour", "remparts"].includes(actif(s, "arret")?.id)) s.malus = null;
  // Ce que les habitants ont réparé se finit une seule fois, même après dix vagues : la dette ne monte pas.
  for (const id of Object.keys(s.rafistoles)) s.rafistoles[id] = DETTE;
  for (const a of ARRIVEES) {
    if (p.habitants[a.id]) continue;
    if (joursComptes(s) < (a.jours ?? Infinity) && semainesActives(s) < (a.semaine ?? Infinity)) break; // toujours dans l'ordre
    if (p.habitants[a.avec] !== jour && Object.values(p.habitants).includes(jour)) break; // un seul par jour, sauf ceux qui viennent ensemble
    p.habitants[a.id] = jour;
    evenements.push({ type: "habitant", id: a.id });
  }
  // L'économie prévoit ses propres attaques : on garde son compte des jours, pas ses dates.
  const i = evenements.findIndex((e) => e.type === "annonce");
  if (i >= 0) { evenements.splice(i, 1); s.attaque.arrive = null; }
  guetter(s, jour);
  if (s.attaque.arrive && !s.pause) {
    // Une absence n'attire personne : la vague attend dans le brouillard, puis laisse deux jours au retour. Le jour même ne compte pas : on regarde la dernière fois d'avant.
    const avant = Object.values(Atlas.semaines(seances, { ouvert: s.ouvert, aujourdhui: jour })).flat().filter((j) => j < jour).sort().at(-1);
    if (avant && jours(avant, jour) > ABSENCE && s.attaque.arrive < plus(jour, REPIT)) {
      s.attaque.arrive = plus(jour, REPIT);
      p.dit = null;
      if (s.comptes[lundi(jour)] > 0) p.semaine = lundi(jour); // c'est la vague de cette semaine : pas une de plus
    }
    if (!p.dit && jour >= plus(s.attaque.arrive, -PREAVIS)) { p.dit = jour; evenements.push({ type: "annonce", arrive: s.attaque.arrive }); }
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
  if (action.v === "poser" || action.v === "retirer") return pieger(etat, action);
  if (action.v === "regarder") return regarder(etat, jour);
  const r = Eco.agir(etat, action, o);
  tarif(r.etat);
  if (action.v === "pause") arreter(r.etat, jour);
  if (action.v === "reprendre") Object.assign(r.evenements[0], rouvrir(r.etat, etat, jour));
  return r;
}

/** Le village s'arrête : ni pièce, ni étape, ni vague, ni réparation qui avance, ni pacte qui s'use. Modifie l'état donné, comme rouvrir. */
function arreter(s, jour) {
  s.progres.arrets.push({ du: jour, au: null });
  if (actif(s, "pacte")) { s.progres.pacte = s.malus; s.malus = null; }
}
/** Rend ce qu'il faut dire : le jour où les pièces reviennent, et le premier jour où une vague peut venir. */
function rouvrir(s, avant, jour) {
  const p = s.progres, arret = p.arrets.at(-1), duree = jours(arret.du, jour), a = s.attaque;
  if (p.pacte) { s.malus = { ...p.pacte, fin: plus(p.pacte.fin, duree) }; p.pacte = null; }
  if (!duree) { p.arrets.pop(); a.arrive = avant.attaque.arrive; return { pieces: jour }; } // le même jour : rien ne s'est passé
  const tot = plus(arret.du, SANS_PIECES);
  arret.au = jour > tot ? jour : tot;
  p.calme = plus(arret.au, duree > LONG ? REPORT_LONG : REPORT);
  if (a.arrive) {
    if (a.arrive < p.calme) a.arrive = p.calme;
    p.semaine = lundi(a.arrive); // la vague reportée est celle de la semaine où elle vient : jamais deux pour rattraper
  }
  p.dit = null;
  return { pieces: arret.au, vague: p.calme };
}

/** Un piège, pour la vague annoncée. Posé, il peut se reprendre jusqu'à ce qu'on la regarde, et il est rendu à son prix. */
function pieger(etat, { v, piege }) {
  const s = copie(etat), p = s.progres;
  if (!Object.hasOwn(PIEGES, piege)) throw refus("INCONNU");
  const { prix } = PIEGES[piege];
  if (v === "retirer") {
    if (!p.pieges.includes(piege)) throw refus("PAS_POSE");
    p.pieges.splice(p.pieges.indexOf(piege), 1);
    s.pieces += prix;
    return { etat: s, evenements: [{ type: v, piege, prix }] };
  }
  if (s.pause) throw refus("PAUSE");
  if (!s.attaque.arrive) throw refus("PAS_ENCORE");
  if (!prevision(s).passent) throw refus("INUTILE"); // jamais une pièce pour rien
  if (poses(s).length >= PIEGES_MAX) throw refus("COMPLET");
  if (s.pieces < prix) throw refus("PIECES");
  p.pieges.push(piege);
  s.pieces -= prix;
  s.dernier = null;
  return { etat: s, evenements: [{ type: v, piege, prix }] };
}

/** La vague sort du brouillard. Rien à choisir : ce que la prévision disait arrive. */
function regarder(etat, jour) {
  const s = copie(etat), a = s.attaque, p = s.progres;
  if (s.pause) throw refus("PAUSE");
  if (!a.arrive || a.arrive > jour) throw refus("PAS_ENCORE");
  const v = prevision(s), offert = poses(s).length > p.pieges.length && prevision(s, p.pieges).passent > 0, pieges = offert ? poses(s) : p.pieges, la = s.degats?.choses || [], id = v.grande ? "grande" : "ombre";
  // Les lanternes de la caravane ne brûlent que si elles servent.
  if (offert) s.caravane.renseigne = false;
  s.attaque = { faites: a.faites + 1, depuis: s.avance, arrive: null, finie: jour };
  Object.assign(p, { dit: null, pieges: [] });
  s.dernier = null;
  if (!s.connus.includes(id)) s.connus.push(id);
  if (actif(s, "pacte")) s.malus.vues = (s.malus.vues || 0) + 1;
  if (!v.passent) s.pieces += GAGNEE;
  if (v.choses.length) {
    p.abime = true;
    const doux = v.premiere || s.degats?.sansSuite; // tant que la première n'est pas réparée, son prix doux vaut pour tout
    // Le village reste ouvert : avec une vague par semaine, fermer bloquerait les travaux.
    s.degats = { choses: [...la, ...v.choses], semaine: lundi(jour), reste: 1, ferme: false, ...(doux && { sansSuite: true }) };
    if (doux) s.tarif = REPARER.map((x) => Math.min(x, PREMIERE));
  }
  guetter(s, jour);
  // geant : l'ancien nom de « grande », que lit encore la mémoire du village.
  return { etat: s, evenements: [{ type: "regarder", id, ombres: v.ombres, grande: v.grande, geant: v.grande, arretees: v.force - v.passent, force: v.force, passent: v.passent, pieges, choses: v.choses, crans: v.choses.length, note: Eco.note(s), n: v.passent ? 0 : GAGNEE, premiere: v.premiere }] };
}
