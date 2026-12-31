/* LE GRAND JEU, la progression : une partie. Les deux mêmes fonctions pures que ../economie/partie.mjs, avec les règles de regles.mjs.
     avancer(etat, seances, jour, pas)   agir(etat, action, o)
   L'état est celui de l'économie, plus « progres ». Le temps est toujours donné, jamais lu. */
import * as Eco from "../economie/partie.mjs";
import { Atlas, PREMIERE_ATTAQUE, lundi, plus, prixPlusTard, prixReparation } from "../economie/regles.mjs";
import { actif } from "../economie/malus.mjs";
import { ABSENCE, ARRIVEES, BATIMENTS, CHANTIER_DABORD, DABORD, DETTE, ENTRAIDE, EQUIPE, GAGNEE, LONG, NIVEAUX_AVANT, NIVEAUX_TOTAL, OUVRE, PIEGES, PIEGES_MAX, PREAVIS, PREMIERE, REPARER, REPIT, REPORT, REPORT_LONG, PAR_JOUR, SANS_PIECES, SOUFFLE, SUITE, compte, etapesDe, niveaux, phase, prixEtape } from "./regles.mjs";
import { jours, poses, prevision, utile, vendus } from "./vagues.mjs";

const refus = (code) => Object.assign(new Error(code), { code });
const copie = (x) => JSON.parse(JSON.stringify(x));

/** La brume et la rancune venaient d'une mauvaise défense choisie : il n'y a plus de choix. Le bâtiment à l'arrêt ne retirait plus rien depuis les vagues, et sa phrase aurait fait payer pour rien. Reste le pacte, que l'on choisit. */
export const PERMIS = Object.freeze(["pacte"]);
/** Pendant un repos, on ne gagne rien, mais ce qui est déjà gagné se dépense : bâtir, réparer, s'habiller. */
const DEPENSER = ["reparer", "finir", "acheter", "rendre"];

export function nouvelle(o) {
  return { ...Eco.nouvelle({ tarif: REPARER, entraide: ENTRAIDE, dabord: DABORD, equipe: EQUIPE, permis: PERMIS, ...o }), progres: {
    poses: {}, // { bâtiment: étapes déjà posées du niveau en cours }
    etapes: 0, // toutes les étapes prises depuis le début : un premier niveau en prend deux
    pose: null, // le jour de la dernière étape posée
    habitants: {}, // { habitant: jour d'arrivée }
    semaine: null, // la dernière semaine active qui a fait venir une vague
    dit: null, // le jour où la vague qui approche a été annoncée
    pieges: [], // les pièges posés pour elle
    abime: false, // une vague a-t-elle déjà abîmé quelque chose ?
    bouge: null, // le dernier jour payé où l'on a bougé
    repos: [], // les repos du village : [{ le, du, au }]. le : l'appui. Sans pièces de du à la veille de au ; au : null tant qu'il dure. La raison ne s'écrit nulle part
    calme: null, // aucune vague avant ce jour
    long: false, // le dernier repos a-t-il été long ? Alors une seule vague ensuite, sans rien rattraper
    normale: null, // la date qu'aurait eue la vague attendue, si un repos l'a fait reculer : elle ne recule qu'une fois
    suite: null, // la date normale de la vague d'avant, si elle avait reculé : la suivante se compte à partir d'elle
    pacte: null, // un pacte signé attend la fin de l'arrêt
    moments: {}, moment: null, // { habitant: moments vus }, et le jour du dernier vu : voir habitants.mjs
  } };
}

/** Les jours où l'on a bougé, cinq par semaine au plus. */
export const joursComptes = (s) => Object.values(s.comptes).reduce((a, b) => a + b, 0);
export const semainesActives = (s) => Object.values(s.comptes).filter((n) => n > 0).length;
/** Les étapes gagnées et pas encore posées. */
export const etapesEnMain = (s) => Math.max(0, joursComptes(s) * PAR_JOUR - s.progres.etapes);

/** Ce jour-là ne donne aucune pièce, ni au village ni ailleurs dans TITAN (niveau, semaine tenue, pub) : le village se repose. Le jour de l'appui compte encore si l'on avait déjà bougé ; celui du retour compte toujours. */
export const sansPieces = (s, jour) => s.progres.repos.some((a) => jour >= a.du && (!a.au || jour < a.au));

/** Le prix doux de la première attaque ne vaut que pour elle. Modifie l'état donné. */
const tarif = (s) => { if (!s.degats?.sansSuite) s.tarif = [...REPARER]; return s; };

/** Prévoit la vague suivante : une par semaine active, jamais deux la même semaine du calendrier. Modifie l'état donné.
    Après une vague qui avait reculé, la suivante garde sa date normale : sinon, se reposer à chaque vague en ferait sauter une sur deux. */
function guetter(s, jour) {
  const a = s.attaque, p = s.progres, actives = Object.keys(s.comptes).filter((k) => s.comptes[k] > 0 && k > (p.semaine || "")).sort(), semaine = p.suite ? actives[0] : actives.at(-1);
  if (s.pause || a.arrive || !semaine || (!a.faites && s.avance < PREMIERE_ATTAQUE)) return;
  const d = p.suite || a.finie, apres = (le) => (d && le < plus(d, SOUFFLE) ? plus(d, SOUFFLE) : le), autre = (le) => (d && lundi(le) === lundi(d) ? plus(lundi(le), 7) : le);
  let le = autre(apres(plus(jour, PREAVIS)));
  const normale = p.suite && le > plus(d, 7) ? plus(d, 7) : le;
  if (p.suite && le < plus(a.finie, SUITE)) le = plus(a.finie, SUITE);
  const recule = p.calme && le < p.calme;
  if (recule) le = p.calme;
  a.arrive = le;
  p.normale = recule && p.long ? le : le > normale ? normale : null;
  p.suite = null;
  p.semaine = recule && p.long && lundi(le) > semaine ? lundi(le) : semaine;
}

/** Relit le journal, comme l'économie, puis fait venir les habitants et prévoit la vague suivante. */
export function avancer(etat, toutes, jour, tousPas = []) {
  const seances = toutes.filter((x) => !sansPieces(etat, x.jour)), pas = tousPas.filter((x) => !sansPieces(etat, x.jour)), { etat: s, evenements } = Eco.avancer(etat, seances, jour, pas), p = tarif(s).progres;
  const bouges = Object.values(Atlas.semaines(seances, { ouvert: s.ouvert, aujourdhui: jour })).flat().sort();
  p.bouge = bouges.at(-1) || null;
  // Une partie commencée avant peut encore porter un bâtiment à l'arrêt : il s'efface.
  if (actif(s, "arret")) s.malus = null;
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
    const avant = [bouges.filter((j) => j < jour).at(-1), p.repos.at(-1)?.au].filter(Boolean).sort().at(-1); // un repos a déjà sa règle : il ne compte pas deux fois
    // Sans aucune séance d'avant, l'absence dépasse les 120 jours que le serveur relit.
    if ((!avant || jours(avant, jour) > ABSENCE) && s.attaque.arrive < plus(jour, REPIT)) {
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
  return { niveau, etape, sur, phase: phase(id, niveau, etape), prix: prixEtape(id, niveau, etape) + reste, total: BATIMENTS[id].prix[n] };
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
  if (s.degats?.ferme) return "ABIME";
  if (!s.pause && s.attaque.arrive && s.attaque.arrive <= jour) return "ATTAQUE"; // pendant un repos, la vague attend, et l'on peut bâtir
  if (!ouvert(s, id)) return "TROP_TOT";
  if (etapesEnMain(s) < compte(id, p.niveau)) return "BOUGER";
  return s.pieces < p.prix ? "PIECES" : null;
}
/** Faut-il proposer ce chantier avant de payer les réparations ? Oui si la dernière étape date d'une semaine et que tout payer empêcherait la suivante. Une proposition : la personne choisit. */
export const chantierDabord = (s, id, jour) => Boolean(s.degats && s.progres.pose && prochain(s, id) && jours(s.progres.pose, jour) >= CHANTIER_DABORD && s.pieces >= prochain(s, id).prix && s.pieces - Eco.note(s) < prochain(s, id).prix);
/** Ce que « Tout réparer » garde pour le chantier : le prix de la prochaine étape, celle du chantier en cours sinon la moins chère, si la dernière date d'une semaine et que tout payer l'empêcherait. 0 : rien. */
export function aGarder(s, jour) {
  if (!s.degats || !s.progres.pose || jours(s.progres.pose, jour) < CHANTIER_DABORD) return 0;
  const [etape] = choix(s).map((id) => ({ prix: prochain(s, id).prix, neuf: s.progres.poses[id] ? 0 : 1 })).sort((a, b) => a.neuf - b.neuf || a.prix - b.prix);
  return etape && s.pieces - Eco.note(s) < etape.prix ? Math.min(etape.prix, s.pieces) : 0;
}
export const complet = (s) => niveaux(s.batiments) >= NIVEAUX_TOTAL && !Object.keys(s.rafistoles).length;

export function agir(etat, action, o) {
  const { jour } = o;
  if (action.v === "batir") {
    const non = empeche(etat, action.id, jour);
    if (non) throw refus(non);
    const s = copie(etat), { id } = action, p = prochain(s, id), avant = copie({ pose: s.progres.pose, poses: s.progres.poses, batiments: s.batiments, rafistoles: s.rafistoles, degats: s.degats, malus: s.malus });
    s.dernier = null;
    s.pieces -= p.prix;
    if (p.etape === 1) delete s.rafistoles[id];
    if (s.degats?.choses.includes(id)) { const choses = s.degats.choses.filter((x) => x !== id); s.degats = choses.length ? { ...s.degats, choses } : null; }
    s.progres.etapes += compte(id, p.niveau);
    s.progres.pose = jour;
    const fini = p.etape === p.sur;
    if (fini) { s.batiments[id] = p.niveau; delete s.progres.poses[id]; } else s.progres.poses[id] = p.etape;
    s.dernier = { jour, prix: p.prix, etapes: compte(id, p.niveau), avant };
    return { etat: s, evenements: [{ type: "batir", id, niveau: p.niveau, etape: p.etape, sur: p.sur, phase: p.phase, prix: p.prix, fini }] };
  }
  if (action.v === "annuler") {
    if (!etat.dernier || etat.dernier.jour !== jour) throw refus("TROP_TARD");
    const s = copie(etat), { avant, prix, etapes } = s.dernier;
    Object.assign(s, { batiments: avant.batiments, rafistoles: avant.rafistoles, degats: avant.degats, malus: avant.malus, dernier: null });
    s.progres.poses = avant.poses;
    s.progres.pose = avant.pose;
    s.progres.etapes -= etapes;
    s.pieces += prix;
    if (!s.batiments.auberge) s.quete = null;
    return { etat: s, evenements: [{ type: "annuler" }] };
  }
  if (action.v === "poser" || action.v === "retirer") return pieger(etat, action, jour);
  if (action.v === "regarder") return regarder(etat, jour);
  if (action.v === "pause" && !etat.pause && etat.attaque.arrive && etat.attaque.arrive <= jour) { // les monstres sont déjà là : cette vague se termine d'abord
    const la = regarder(etat, jour), r = agir(la.etat, action, o);
    return { etat: r.etat, evenements: [...la.evenements, ...r.evenements] };
  }
  const depense = etat.pause && DEPENSER.includes(action.v), garde = action.v === "reparer" && !action.id ? aGarder(etat, jour) : 0;
  let r;
  try { r = Eco.agir(depense || garde ? { ...etat, pause: depense ? null : etat.pause, pieces: etat.pieces - garde } : etat, action, o); } catch (e) {
    throw garde && e.code === "PIECES" ? refus("RESERVE") : e; // il faut choisir une chose précise, ou laisser faire
  }
  if (garde) { r.etat.pieces += garde; r.evenements[0].garde = garde; }
  if (depense) r.etat.pause = etat.pause;
  tarif(r.etat);
  if (action.v === "pause") reposer(r.etat, jour);
  if (action.v === "reprendre") Object.assign(r.evenements[0], rouvrir(r.etat, etat, jour));
  return r;
}

/** Le village se repose : ni pièce, ni vague, ni réparation qui avance, ni pacte qui s'use. Modifie l'état donné, comme rouvrir. */
function reposer(s, jour) {
  const p = s.progres;
  p.repos.push({ le: jour, du: p.bouge === jour ? plus(jour, 1) : jour, au: null });
  if (actif(s, "pacte")) { p.pacte = s.malus; s.malus = null; }
}
/** Rend ce qu'il faut dire : le jour où les pièces reviennent, et le jour de la vague ou, si elle n'est pas encore prévue, le premier où elle peut venir. */
function rouvrir(s, avant, jour) {
  const p = s.progres, r = p.repos.at(-1), duree = jours(r.le, jour), a = s.attaque;
  if (p.pacte) { s.malus = { ...p.pacte, fin: plus(p.pacte.fin, duree) }; p.pacte = null; }
  a.arrive = avant.attaque.arrive; // l'économie laissait toujours deux jours
  if (!duree) { p.repos.pop(); return { pieces: jour }; } // le même jour : rien ne s'est passé
  const tot = plus(r.le, SANS_PIECES);
  r.au = jour > tot ? jour : tot;
  p.dit = null;
  const long = duree > LONG, calme = plus(r.au, long ? REPORT_LONG : REPORT);
  if (!a.arrive) { p.calme = calme; p.long = long; return { pieces: r.au, vague: calme }; }
  if (p.normale) { if (a.arrive < r.au) a.arrive = r.au; } // elle a déjà reculé une fois : elle est là dès que les pièces reviennent
  else if (a.arrive < calme) {
    p.normale = long ? calme : a.arrive; a.arrive = calme;
    if (long) p.semaine = lundi(calme); // après un long repos, une seule vague : celle de la semaine où elle vient
  }
  return { pieces: r.au, vague: a.arrive };
}

/** Un piège : de l'annonce, deux jours avant, jusqu'à ce qu'on lance l'attaque, quand `regarder` calcule le résultat. Jamais après. */
function pieger(etat, { v, piege }, jour) {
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
  if (!s.attaque.arrive || s.attaque.arrive > plus(jour, PREAVIS)) throw refus("PAS_ENCORE");
  if (!vendus(s).includes(piege)) throw refus("FORGE"); // Thaïs ne le vend pas encore
  if (!prevision(s).passent) throw refus("INUTILE"); // jamais une pièce pour rien
  if (poses(s).length >= PIEGES_MAX) throw refus("COMPLET");
  if (s.pieces < prix) throw refus("PIECES");
  if (!utile(s, piege)) throw refus("INUTILE"); // ni seul, ni avec un autre que l'on peut encore payer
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
  Object.assign(p, { dit: null, pieges: [], suite: p.normale, normale: null });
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
  return { etat: s, evenements: [{ type: "regarder", id, ombres: v.ombres, grande: v.grande, geant: v.grande, arretees: v.force - v.passent, force: v.force, passent: v.passent, entrent: v.entrent, coups: v.coups, fuient: v.fuient, pieges, choses: v.choses, crans: v.choses.length, note: Eco.note(s), n: v.passent ? 0 : GAGNEE, premiere: v.premiere }] };
}
