// LE GRAND JEU, l'économie : des joueurs simulés, semaine après semaine, avec une graine fixe.
//   node tools/grand-jeu/economie/simulation.mjs            → le bilan de tous les profils
//   node tools/grand-jeu/economie/simulation.mjs --graines [profil…]  → vingt graines par profil : le pire et le meilleur
//   node tools/grand-jeu/economie/simulation.mjs --isaure  → avec / sans les quatre Élan de la première ouverture
//   node tools/grand-jeu/economie/simulation.mjs --caravane → la caravane, les malus, et la semaine à un seul jour
//   node tools/grand-jeu/economie/simulation.mjs --ecrire   → resultats.md, le détail semaine par semaine
// L'Atlas est joué par son vrai robot (tools/atlas/robot.mjs) ; les états du village et les habitants sont ceux de js/core/hameau.js.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { AUBE, Atlas, STYLES as ROBOT, hasard, jouer } from "../../atlas/robot.mjs";
import * as R from "./regles.mjs";
import { agir, approche, avancer, complet as fini, empeche, nouvelle } from "./partie.mjs";
import * as C from "./caravane.mjs";
import * as M from "./malus.mjs";
const require = createRequire(import.meta.url);
const { STADES, HABITANTS, POIDS_OUVRAGE } = require("../../../js/core/hameau.js");
const Effort = require("../../../js/core/effort.js");

export const GRAINE = 20261228;
export const DEBUT = "2027-01-04"; // un lundi
export const SEMAINES = 104;

/* ---------------------------------------------------------------- ce que les crédits rapportent aujourd'hui */
/** Les crédits d'aujourd'hui pour un rythme tenu, règles de la base recopiées : 10 % de l'XP, plafonds de l'XP, prime de niveau, semaine tenue. */
export function creditsAujourdhui({ jours, minutes, ressenti, semaines, niveau = 1, tenue = true }) {
  const xp = Effort.effort({ unit: "min", val: minutes, details: { rpe: ressenti } }).xp;
  let reste = 0, n = niveau, seances = 0, niveaux = 0;
  for (let s = 0; s < semaines; s++) {
    let gagne = 0;
    for (let j = 0; j < jours; j++) {
      const x = Math.min(xp, Effort.DAILY_XP_CAP, Effort.WEEKLY_XP_CAP - gagne);
      gagne += x; reste += x; seances += Math.floor(x * 0.1);
      while (reste >= Effort.levelRequirement(n)) { reste -= Effort.levelRequirement(n); n++; niveaux += Math.max(150, 180 + n * 35); }
    }
  }
  const primes = tenue ? 50 * semaines : 0;
  return { seances, niveaux, primes, total: seances + niveaux + primes, parSemaine: Math.round((seances + niveaux + primes) / semaines), niveau: n };
}

/* ---------------------------------------------------------------- les profils */
const POSITIONS = [[], [2], [1, 5], [0, 2, 5], [0, 2, 4, 5], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5, 6]];
const fixe = (n) => () => POSITIONS[n];
/** « jours(semaine) » : les jours où la personne bouge, 0 pour lundi. style : la part de la bourse gardée pour l'avatar. attentif : la chance de poser la défense que les indices désignent.
    marche : les pas d'un jour moyen, 0 sans capteur. */
export const PROFILS = [
  { id: "une", nom: "Une séance par semaine", jours: fixe(1) },
  { id: "deux", nom: "Deux séances", jours: fixe(2) },
  { id: "trois", nom: "Trois séances", jours: fixe(3) },
  { id: "cinq", nom: "Cinq séances", jours: fixe(5) },
  { id: "sept", nom: "Sept séances (témoin)", jours: fixe(7) },
  { id: "irregulier", nom: "Irrégulier, 0 à 4 séances", irregulier: true },
  { id: "arret", nom: "Trois séances, arrêt de 8 semaines, sans bouton pause", jours: (s) => (s >= 12 && s < 20 ? [] : POSITIONS[3]) },
  { id: "pause", nom: "Le même arrêt, avec le bouton pause", jours: (s) => (s >= 12 && s < 20 ? [] : POSITIONS[3]), pause: [12, 20] },
  { id: "avatar", nom: "Trois séances, tout en avatar", jours: fixe(3), style: 1 },
  { id: "avance", nom: "Déjà avancé : six mois de TITAN, trois séances", jours: fixe(3), avant: { semaines: 26, minutes: 45, ressenti: 6 } },
  { id: "malchance", nom: "Trois séances, mauvaise défense à chaque fois (témoin)", jours: fixe(3), attentif: -1 },
  { id: "malchance-une", nom: "Une séance, mauvaise défense à chaque fois (témoin)", jours: fixe(1), attentif: -1 },
  { id: "patient", nom: "Trois séances, ne paie jamais une réparation (témoin)", jours: fixe(3), paie: "rien" },
].map((p) => ({ style: 0.1, attentif: 0.75, marche: 4500, paie: "tout", ...p }));
/** Des façons de marcher, pour la caravane. declare : les minutes du quotidien que la personne note elle-même, en plus de ses séances. */
export const MARCHES = [
  { id: "trois", nom: "3 séances, 4 500 pas par jour" },
  { id: "trois", nom: "3 séances, 2 500 pas par jour", marche: 2500 },
  { id: "trois", nom: "3 séances, 12 000 pas par jour", marche: 12000 },
  { id: "trois", nom: "3 séances, aucun capteur, rien de noté", marche: 0 },
  { id: "une", nom: "1 séance, 4 500 pas par jour" },
  { id: "une", nom: "1 séance, aucun capteur, rien de noté", marche: 0 },
  { id: "une", nom: "1 séance, en fauteuil, 20 minutes notées par jour", marche: 0, declare: () => 20 },
];
export const CHOIX = [["varie", "un peu de tout"], ["planches", "toujours des planches"], ["renseignement", "toujours un renseignement"]];
/** Les pas d'un jour : de la moitié à une fois et demie la moyenne, selon un tirage à part. */
const pasDuJour = (profil, graine, n) => Math.round(profil.marche * (0.5 + R.tirage(graine ^ 0x7a5, n)));

/** Les états et les habitants de js/core/hameau.js, pour quelqu'un qui pratique un sport d'endurance. */
function village(points, faits) {
  const stade = STADES.filter((s) => s.points <= points).length;
  return { stade, habitants: HABITANTS.filter((h) => stade >= h.stade && (points >= h.tard || h.famille === "endurance" || Boolean(h.fait && faits[h.fait]))).map((h) => h.id) };
}

/** Le bâtiment que le joueur choisit : le moins cher d'abord (« cher » : l'inverse), parmi ceux que les travaux déjà faits ouvrent. */
function choisir(etat, ordre) {
  const la = Object.keys(R.BATIMENTS).map((id) => ({ id, ...R.prochain(etat.batiments, id) })).filter((p) => p.prix && R.travaux(etat.batiments) >= p.avant);
  // Un coup que la bonne défense n'arrête plus : les remparts passent devant.
  const rempart = la.find((p) => p.id === "remparts");
  if (rempart && ordre !== "cher" && R.coup(R.travaux(etat.batiments)) * 0.5 >= R.VIE[etat.batiments.remparts || 0]) return rempart;
  return la.sort((a, b) => (ordre === "cher" ? b.prix - a.prix : a.prix - b.prix))[0] || null;
}

/** De l'Élan reçu, dépensé par le robot. Le même passé donne la même partie : on ne la rejoue pas. */
const DEJA = new Map();
function robot(chemin, atlas, elan) {
  if (!DEJA.has(chemin)) DEJA.set(chemin, jouer(AUBE, { ...atlas, elan: atlas.elan + elan }, ROBOT.COMPLET).etat);
  return DEJA.get(chemin);
}

/** Une partie complète. Rend { profil, semaines: [une ligne par semaine], bilan, etat }. */
export function partie(profil, { graine = GRAINE, semaines = SEMAINES, ordre = "prix", isaure = true, choix = "varie", premier = R.PREMIER, permis = M.TOUS, paie = profil.paie, bref = false } = {}) {
  const alea = hasard(graine + profil.id.length * 7919), avant = profil.avant, seances = [], lignes = [];
  let pieces = R.BIENVENUE, joursTotal = 0, atlas = Atlas.nouveau(AUBE), chemin = "";
  if (avant) {
    pieces += creditsAujourdhui({ jours: profil.jours(0).length, ...avant }).total;
    joursTotal = avant.semaines * profil.jours(0).length;
    for (let s = -5; s < 0; s++) for (const j of profil.jours(0)) { const jour = R.plus(DEBUT, s * 7 + j); seances.push({ jour, minutes: avant.minutes, cree: jour }); }
  }
  let etat = nouvelle({ ouvert: DEBUT, graine, pieces, premier, permis }), scene = village(joursTotal, {}), bourseVillage = 0;
  const depart = pieces, vus = new Set();
  let complet = null, bloque = 0, blocageMax = 0, ferme = 0, fermeMax = 0, noteMax = 0;
  // Une fois sur deux, le lieu d'un Effacé a déjà repris ses couleurs quand il vient.
  let rallumes = [];
  const marches = [], malus = {};
  let brume = 0;
  const faire = (action, jour) => { const r = agir(etat, action, { jour, habitants: scene.habitants.length, rallumes }); etat = r.etat; return r.evenements[0]; };

  // La première ouverture : Isaure, le puits et le premier chemin, avant toute séance.
  if (isaure) atlas = robot(chemin += "i", atlas, faire({ v: "accueillir" }, DEBUT).elan);
  let porte = null;

  for (let s = 0; s < semaines; s++) {
    const l = { malus: "", semaine: s + 1, jours: 0, gains: 0, village: 0, style: 0, reparations: 0, planches: 0, arrivees: 0, attaques: 0, defaites: 0, crans: 0, nouveautes: [], solde: 0, travaux: 0, abime: false };
    const nouveau = (quoi, cle = quoi) => { if (!vus.has(cle)) { vus.add(cle); l.nouveautes.push(quoi); } };
    const bouge = profil.irregulier ? POSITIONS[Math.floor(alea() * 5)] : profil.jours(s), lundi = R.plus(DEBUT, s * 7);
    if (profil.pause?.[0] === s) faire({ v: "pause" }, lundi);
    if (profil.pause?.[1] === s) faire({ v: "reprendre" }, lundi);
    for (let j = 0; j < 7; j++) marches.push({ jour: R.plus(lundi, j), pas: pasDuJour(profil, graine, s * 7 + j), minutes: (bouge.includes(j) ? 45 : 0) + (profil.declare?.(s, j) || 0) });
    // La caravane : à chaque arrivée, une chose sur trois. choix : "varie", ou toujours la même quand elle est proposée ; null, pas de caravane.
    const route = () => {
      const o = () => C.offre(etat.caravane, { devine: etat.batiments.tour >= 3 });
      for (let la = o(); la.length; la = o()) {
        const e = faire({ v: "choisir", quoi: la.includes(choix) ? choix : la[Math.floor(R.tirage(graine ^ 0x3b1, etat.caravane.choisies) * la.length)] }, R.plus(lundi, 6));
        l.arrivees++;
        if (e.quoi === "voyageur") nouveau(`voyageur ${etat.caravane.voyageurs}${e.habitant ? ", il reste" : ""}${e.rumeur ? ", une rumeur" : ""}`);
        if (e.quoi === "trouvaille") nouveau(`trouvaille de ${e.route}, ${etat.caravane.trouvailles[e.route]}`);
        if (e.fin) nouveau(`route en couleurs : ${e.route}`);
      }
    };
    const relire = (jour) => avancer(etat, seances.filter((x) => R.nombre(x.jour) > R.nombre(jour) - 130), jour, choix ? marches.slice(-C.RELECTURE - 7).filter((x) => x.jour <= jour) : []);
    for (const [rang, j] of bouge.entries()) {
      const jour = R.plus(lundi, j);
      seances.push({ jour, minutes: 45, cree: jour });
      joursTotal++; l.jours++;
      // La brume : deux Élan pour rallumer la balise, pris sur les prochains gagnés.
      const paye = Math.min(brume, Atlas.elanDuJour(rang + 1));
      brume -= paye;
      atlas = robot(chemin += paye ? `${rang}-${paye} ` : rang, atlas, Atlas.elanDuJour(rang + 1) - paye);
      const faits = atlas.regions.aube.faits, points = joursTotal + POIDS_OUVRAGE * Object.keys(faits).filter((f) => f.startsWith("ouvrage.")).length, neuf = village(points, faits);
      if (neuf.stade > scene.stade) nouveau(`village : ${STADES[neuf.stade - 1].id}`);
      for (const h of neuf.habitants) if (!scene.habitants.includes(h)) nouveau(`habitant : ${h}`);
      scene = neuf;

      const r = relire(jour);
      etat = r.etat;
      route();
      for (const e of r.evenements) {
        if (["gain", "quete", "page"].includes(e.type)) l.gains += e.n;
        if (e.type === "page") nouveau(`page ${etat.trouvailles / R.TROUVAILLES_PAR_PAGE}`);
        if (e.type === "aventurier") nouveau("l'aventurier");
        if (e.type === "page rare") nouveau(`page rare ${etat.pages}`);
      }
      // La personne joue : elle regarde l'attaque, répare, prend la quête, envoie quelqu'un, bâtit, puis s'habille.
      if (etat.attaque.arrive && etat.attaque.arrive <= jour) {
        const qui = approche(etat), pistes = R.indices(etat, qui), places = R.POSES[etat.batiments.forge || 0];
        const au = (liste) => [...liste].sort(() => alea() - 0.5).slice(0, places);
        const defenses = profil.attentif < 0 ? R.FAIBLESSES.filter((f) => f !== qui.faible).slice(0, places) : alea() < profil.attentif ? au(pistes) : au(R.FAIBLESSES);
        rallumes = R.tirage(graine ^ 0x11, etat.attaque.faites) < 0.5 ? [qui.id] : [];
        const e = faire({ v: "regarder", defenses }, jour);
        if (e.colere) malus.colere = (malus.colere || 0) + 1;
        const m = etat.malus;
        if (m && m.fin > jour && ["brume", "rancune"].includes(m.quoi) && m.vu !== jour && R.nombre(m.fin) - R.nombre(jour) === M.MALUS[m.quoi].jours) {
          malus[m.quoi] = (malus[m.quoi] || 0) + 1;
          if (m.quoi === "brume") brume -= faire({ v: "lever" }, jour).elan;
        }
        l.attaques++;
        nouveau(`Effacé : ${e.id}`);
        if (e.crans) { l.defaites++; l.crans += e.crans; noteMax = Math.max(noteMax, e.note); }
        l.bonne = e.bonne;
        if (e.bonne || !e.crans) l.gains += R.PRIME_DEFENSE;
      }
      if (etat.degats && (paie === "tout" || (paie === "une" && etat.degats.ferme))) { try { const planches = Boolean(etat.caravane.planches), id = paie === "une" ? [...etat.degats.choses].sort((a, b) => R.prixReparation(a, etat.batiments) - R.prixReparation(b, etat.batiments))[0] : null; l.reparations += faire({ v: "reparer", planches, id }, jour).prix; l.planches += Number(planches); } catch (e) { if (e.code !== "PIECES") throw e; } }
      if (permis.includes("pacte") && !profil.prudent) { try { faire({ v: "pactiser" }, jour); malus.pacte = (malus.pacte || 0) + 1; } catch (e) { if (e.code !== "PAS_DE_PACTE") throw e; } }
      if (etat.quete?.etat === "offerte") faire({ v: "accepter" }, jour);
      while (etat.expeditions.length < R.PARTIS[etat.batiments.ecurie || 0]) faire({ v: "partir" }, jour);
      // Le village bâti, on répare pour de bon ce que les habitants ont fait tenir.
      if (R.travaux(etat.batiments) >= R.TRAVAUX_TOTAL) for (const id of Object.keys(etat.rafistoles)) { try { l.reparations += faire({ v: "finir", id }, jour).prix; } catch (e) { if (e.code !== "PIECES") throw e; } }
      if (!etat.degats?.ferme) l.ouvert = true;
      const voulu = profil.style < 1 ? choisir(etat, ordre) : null;
      if (voulu && !empeche(etat, voulu.id, jour)) {
        const e = faire({ v: "batir", id: voulu.id }, jour);
        l.village += e.prix; bourseVillage += e.prix;
        nouveau(`${e.id} ${e.niveau}`);
      }
      if (complet === null && fini(etat)) complet = s + 1;
      // L'avatar : sa part des dépenses, sur ce qui est en vente cette semaine. Le village fini, tout y va.
      const libre = fini(etat), dejaStyle = Object.values(etat.styles).reduce((t, x) => t + x.prix, 0);
      const budget = libre || profil.style >= 1 ? etat.pieces : Math.min(etat.pieces, Math.floor((bourseVillage * profil.style) / (1 - profil.style)) - dejaStyle);
      const style = Object.keys(R.STYLES).filter((x) => !etat.styles[x] && R.STYLES[x] <= budget && R.enVente(x, R.lundi(jour), etat.batiments.marche || 0)).sort((a, b) => R.STYLES[a] - R.STYLES[b])[0];
      if (style) l.style += faire({ v: "acheter", style }, jour).prix;
    }
    if (porte === null && Atlas.vrai(AUBE, atlas, "epreuve.porte")) porte = s + 1;
    // Le dimanche, la personne ouvre l'application même sans séance : la caravane avance.
    if (!bouge.includes(6)) { etat = relire(R.plus(lundi, 6)).etat; route(); }
    // blocage : semaines finies avec des dégâts, même nouveaux. ferme : semaines sans un seul jour où bâtir était possible.
    if (l.jours) fermeMax = Math.max(fermeMax, (ferme = l.ouvert ? 0 : ferme + 1));
    if (l.jours) blocageMax = Math.max(blocageMax, (bloque = etat.degats?.ferme ? bloque + 1 : 0));
    l.malus = etat.malus?.quoi || "";
    l.solde = etat.pieces; l.travaux = R.travaux(etat.batiments); l.stade = scene.stade; l.habitants = scene.habitants.length; l.abime = Boolean(etat.degats);
    lignes.push(l);
    if (bref && complet !== null && s >= 51) break; // un an est mesuré et le village est fini : la suite ne sert à rien
  }
  const an = lignes.slice(0, 52), somme = (cle, t = an) => t.reduce((n, x) => n + x[cle], 0), actives = (n) => lignes.slice(0, n).filter((x) => x.jours);
  return { profil, semaines: lignes, etat, bilan: {
    depart, jours: somme("jours"), gains: somme("gains"), parSemaine: Math.round(somme("gains") / 52), travaux: an.at(-1).travaux, complet, porte, stade: an.at(-1).stade, habitants: an.at(-1).habitants,
    attaques: somme("attaques"), defaites: somme("defaites"), reparations: somme("reparations"), reparationMax: noteMax,  planches: somme("planches"), arrivees: somme("arrivees"), malus, sousMalus: actives(52).filter((x) => x.malus).length, routes: C.couleurs(etat.caravane).length,
    part: somme("gains") ? somme("reparations") / somme("gains") : 0, blocageMax, fermeMax, solde: an.at(-1).solde, soldeMax: Math.max(...an.map((x) => x.solde)), soldeFin: lignes.at(-1).solde, style: somme("style"),
    neuves12: actives(12).filter((x) => x.nouveautes.length).length, actives12: actives(12).length, neuves26: actives(26).filter((x) => x.nouveautes.length).length, actives26: actives(26).length,
    neuves52: actives(52).filter((x) => x.nouveautes.length).length, actives52: actives(52).length,
    attenteMax: actives(complet || semaines).reduce(([max, n], x) => (x.village ? [max, 0] : [Math.max(max, n + 1), n + 1]), [0, 0])[0] + 1,
    videMax: actives(26).reduce(([max, n], x) => (x.nouveautes.length ? [max, 0] : [Math.max(max, n + 1), n + 1]), [0, 0])[0],
  } };
}
/** Le bilan d'un profil avec d'autres réglages. Gardé en mémoire : la même demande ne se rejoue pas. */
const BILANS = new Map();
export function essai(id, o = {}) {
  const cle = JSON.stringify([id, o.graine ?? GRAINE, o.choix === undefined ? "varie" : o.choix, o.permis ?? M.TOUS, o.premier ?? R.PREMIER, o.paie ?? null, o.ordre ?? "prix", o.semaines ?? SEMAINES, Boolean(o.bref)]);
  if (!BILANS.has(cle)) BILANS.set(cle, partie(PROFILS.find((p) => p.id === id), o).bilan);
  return BILANS.get(cle);
}
/** La valeur du milieu sur n graines. Une partie s'arrête quand le village est fini, au bout d'un an au moins. */
export const milieu = (id, cle, o = {}, n = 7) => Array.from({ length: n }, (_, i) => essai(id, { semaines: 130, bref: true, ...o, graine: GRAINE + i * 101 })[cle] ?? Infinity).sort((a, b) => a - b)[n >> 1];
export const toutes = (o) => PROFILS.map((p) => partie(p, o));

/* ---------------------------------------------------------------- les tableaux */
const pourcent = (n) => `${(n * 100).toFixed(1).replace(".", ",")} %`;
const NOMS_MALUS = { arret: "bâtiment à l'arrêt", brume: "brume", rancune: "rancune", pacte: "pacte, toujours accepté" };
/** L'effet de chaque malus, seul puis ensemble, à trois séances. */
export const mesures = () => [["aucun", []], ...M.TOUS.map((q) => [NOMS_MALUS[q], [q]]), ["les quatre", M.TOUS]]
  .map(([nom, permis]) => [nom, `semaine ${milieu("trois", "complet", { permis })}`, pourcent(milieu("trois", "part", { permis })), milieu("trois", "sousMalus", { permis })]);
/** Ce que coûte le refus de payer, par rythme. */
export const reparations = () => ["une", "deux", "trois", "cinq"].map((id) => [PROFILS.find((p) => p.id === id).nom, ...["tout", "une", "rien"].map((paie) => `semaine ${milieu(id, "complet", { paie })}`)]);
const fr = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, " ");
const tableau = (tetes, lignes) => [`| ${tetes.join(" | ")} |`, `|${tetes.map(() => "---").join("|")}|`, ...lignes.map((l) => `| ${l.join(" | ")} |`)].join("\n");
export const bilan = (parties) => tableau(
  ["Profil", "Gains par semaine", "Travaux à un an, sur 24", "Village complet", "Attaques", "Qui abîment", "Réparations, part des gains", "La note la plus chère", "Semaines avec une nouveauté, sur les 12 premières", "Solde à un an"],
  parties.map(({ profil, bilan: b }) => [profil.nom, fr(b.parSemaine), b.travaux, b.complet ? `semaine ${b.complet}` : "pas en deux ans", b.attaques, b.defaites, `${(b.part * 100).toFixed(1).replace(".", ",")} %`, b.reparationMax, `${b.neuves12} sur ${b.actives12}`, fr(b.solde)]));
export const detail = ({ profil, semaines, bilan: b }) => `## ${profil.nom}\n\nDépart : ${fr(b.depart)} pièces.\n\n${tableau(
  ["Sem.", "Jours", "Gains", "Bâti", "Avatar", "Réparé", "Solde", "Travaux", "État du village", "Attaque", "Malus en fin de semaine", "Caravane", "Nouveautés"],
  semaines.slice(0, 52).map((l) => [l.semaine, l.jours, l.gains, l.village || "", l.style || "", l.reparations || "", fr(l.solde), l.travaux, `${l.stade}${l.abime ? ", abîmé" : ""}`, l.defaites ? `${l.bonne ? "bien défendu" : "battu"}, ${l.crans} à réparer` : l.attaques ? "repoussée" : "", NOMS_MALUS[l.malus]?.split(",")[0] || "", l.arrivees || "", l.nouveautes.join(", ")]))}`;
export const rapport = (parties, C1 = caravanes()) => `# Le grand jeu, l'économie : une année, semaine par semaine

Fichier produit par \`node tools/grand-jeu/economie/simulation.mjs --ecrire\`, graine ${GRAINE}. Ne pas le modifier à la main : un essai compare. Les règles et la lecture
des résultats sont dans \`docs/human-design-iii/grand-jeu/economie.md\`.

« Gains » compte les séances et les petits compléments. « Travaux » : les niveaux de bâtiments finis, sur ${R.TRAVAUX_TOTAL}. « État du village » : les dix états de
\`js/core/hameau.js\`.

## Le bilan

${bilan(parties)}

## La caravane

À trois séances par semaine, sauf mention contraire.

${tableau(["Qui marche comment", "Arrivées en un an", "Par semaine", "Routes en couleurs en deux ans", "Village complet"], C1.marches)}

La même personne, sept graines, valeur du milieu :

${tableau(["Ce qu'elle choisit à l'arrivée", "Village complet", "Réparations, part des gains", "Semaines avec une nouveauté, sur 52"], C1.choix)}

## Les malus

Trois séances par semaine, sept graines, valeur du milieu.

${tableau(["Malus", "Village complet", "Réparations, part des gains", "Semaines sous un malus, sur 52"], mesures())}

## Payer ses réparations, ou laisser faire les habitants

Sept graines, valeur du milieu : la semaine où le village est complet.

${tableau(["Rythme", "Paie tout", "Paie seulement la moins chère", "Ne paie jamais"], reparations())}

## La semaine à un seul jour

Sans le correctif : 120 pièces le premier jour, 80 le deuxième. Retenu dans les règles : 160, puis 40.

${tableau(["Joueur", "Gains par semaine, sans", "Avec", "Village complet, sans", "Avec"], doux())}

${parties.map(detail).join("\n\n")}
`;

/** Ce que la caravane change, par façon de marcher, puis par façon de choisir. */
export function caravanes() {
  const marches = MARCHES.map(({ nom, ...m }) => { const b = partie({ ...PROFILS.find((p) => p.id === m.id), ...m }).bilan; return [nom, b.arrivees, (b.arrivees / 52).toFixed(1).replace(".", ","), b.routes, b.complet ? `semaine ${b.complet}` : "pas en deux ans"]; });
  const choix = [[null, "pas de caravane"], ...CHOIX].map(([c, nom]) => [nom, `semaine ${milieu("trois", "complet", { choix: c })}`, pourcent(milieu("trois", "part", { choix: c })), milieu("trois", "neuves52", { choix: c })]);
  return { marches, choix };
}
/** La semaine à un seul jour payée 160 au lieu de 120 : qui en profite. */
export const doux = () => ["une", "malchance-une", "irregulier", "deux", "trois", "cinq"].map((id) => {
  const [a, b] = [R.SANS_CORRECTIF, R.PREMIER].map((premier) => essai(id, { premier, semaines: 130, bref: true }));
  return [PROFILS.find((x) => x.id === id).nom, a.parSemaine, b.parSemaine, a.complet ? `semaine ${a.complet}` : "au-delà de 130", b.complet ? `semaine ${b.complet}` : "au-delà de 130"];
});

/** Les mêmes profils avec d'autres graines, et deux façons de choisir : le pire et le meilleur de chaque nombre. */
export function graines(n, ids = PROFILS.map((p) => p.id)) {
  return Object.fromEntries(PROFILS.filter((p) => ids.includes(p.id)).map((p) => {
    const b = Array.from({ length: n }, (_, i) => partie(p, { graine: GRAINE + i * 101, ordre: i % 2 ? "cher" : "prix" }).bilan), entre = (cle) => [Math.min(...b.map((x) => x[cle] ?? Infinity)), Math.max(...b.map((x) => x[cle] ?? Infinity))];
    return [p.id, { complet: entre("complet"), defaites: entre("defaites"), reparationMax: entre("reparationMax")[1], blocageMax: entre("blocageMax")[1], fermeMax: entre("fermeMax")[1], part: Math.round(entre("part")[1] * 1000) / 10, neuves12: entre("neuves12") }];
  }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--graines")) { const ids = process.argv.slice(3); console.table(Object.fromEntries(Object.entries(graines(20, ids.length ? ids : undefined)).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([c, x]) => [c, [].concat(x).join(" à ")]))]))); process.exit(); }
  if (process.argv.includes("--isaure")) {
    const [avec, sans] = [true, false].map((isaure) => toutes({ isaure }));
    console.table(Object.fromEntries(avec.map(({ profil, bilan: a }, i) => { const b = sans[i].bilan; return [profil.id, { "village complet": `${a.complet} / ${b.complet}`, "porte de l'Aube": `${a.porte} / ${b.porte}`, "gains": `${a.gains} / ${b.gains}`, "nouveautés, 12 sem.": `${a.neuves12} / ${b.neuves12}` }]; })));
    process.exit();
  }
  if (process.argv.includes("--caravane")) { const c = caravanes(); console.table(c.marches); console.table(c.choix); console.table(mesures()); console.table(reparations()); console.table(doux()); process.exit(); }
  const parties = toutes();
  if (process.argv.includes("--ecrire")) writeFileSync(new URL("./resultats.md", import.meta.url), rapport(parties));
  console.table(Object.fromEntries(parties.map(({ profil, bilan: b }) => [profil.id, { sem: b.parSemaine, trav: b.travaux, complet: b.complet, stade: b.stade, att: b.attaques, def: b.defaites, rep: b.reparations, part: +(b.part * 100).toFixed(1), max: b.reparationMax, bloc: b.blocageMax, n12: `${b.neuves12}/${b.actives12}`, n26: `${b.neuves26}/${b.actives26}`, n52: `${b.neuves52}/${b.actives52}`, attente: b.attenteMax, vide: b.videMax, solde: b.solde, max1an: b.soldeMax, fin: b.soldeFin, style: b.style, depart: b.depart }])));
  console.table([["2 × 25 min", { jours: 2, minutes: 25, ressenti: 5 }], ["1 × 45", { jours: 1, minutes: 45, ressenti: 6 }], ["3 × 45", { jours: 3, minutes: 45, ressenti: 6 }], ["5 × 60", { jours: 5, minutes: 60, ressenti: 6 }], ["5 × 100", { jours: 5, minutes: 100, ressenti: 6 }], ["7 × 120", { jours: 7, minutes: 120, ressenti: 6 }]].map(([nom, p]) => ({ nom, ...creditsAujourdhui({ ...p, semaines: 52 }), nouveau: R.semaineDe(p.jours) })));
}
