// LE GRAND JEU, l'économie : des joueurs simulés, semaine après semaine, avec une graine fixe.
//   node tools/grand-jeu/economie/simulation.mjs            → le bilan de tous les profils
//   node tools/grand-jeu/economie/simulation.mjs --graines [profil…]  → vingt graines par profil : le pire et le meilleur
//   node tools/grand-jeu/economie/simulation.mjs --isaure  → avec / sans les quatre Élan de la première ouverture
//   node tools/grand-jeu/economie/simulation.mjs --ecrire   → resultats.md, le détail semaine par semaine
// L'Atlas est joué par son vrai robot (tools/atlas/robot.mjs) ; les états du village et les habitants sont ceux de js/core/hameau.js.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { AUBE, Atlas, STYLES as ROBOT, hasard, jouer } from "../../atlas/robot.mjs";
import * as R from "./regles.mjs";
import { agir, approche, avancer, empeche, nouvelle } from "./partie.mjs";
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
/** « jours(semaine) » : les jours où la personne bouge, 0 pour lundi. style : la part de la bourse gardée pour l'avatar. attentif : la chance de poser la défense que les indices désignent. */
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
].map((p) => ({ style: 0.1, attentif: 0.75, ...p }));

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
export function partie(profil, { graine = GRAINE, semaines = SEMAINES, ordre = "prix", isaure = true } = {}) {
  const alea = hasard(graine + profil.id.length * 7919), avant = profil.avant, seances = [], lignes = [];
  let pieces = R.BIENVENUE, joursTotal = 0, atlas = Atlas.nouveau(AUBE), chemin = "";
  if (avant) {
    pieces += creditsAujourdhui({ jours: profil.jours(0).length, ...avant }).total;
    joursTotal = avant.semaines * profil.jours(0).length;
    for (let s = -5; s < 0; s++) for (const j of profil.jours(0)) { const jour = R.plus(DEBUT, s * 7 + j); seances.push({ jour, minutes: avant.minutes, cree: jour }); }
  }
  let etat = nouvelle({ ouvert: DEBUT, graine, pieces }), scene = village(joursTotal, {}), bourseVillage = 0;
  const depart = pieces, vus = new Set();
  let complet = null, abimeDepuis = null, blocageMax = 0, reparationMax = 0;
  const faire = (action, jour) => { const r = agir(etat, action, { jour, habitants: scene.habitants.length }); etat = r.etat; return r.evenements[0]; };

  // La première ouverture : Isaure, le puits et le premier chemin, avant toute séance.
  if (isaure) atlas = robot(chemin += "i", atlas, faire({ v: "accueillir" }, DEBUT).elan);
  let porte = null;

  for (let s = 0; s < semaines; s++) {
    const l = { semaine: s + 1, jours: 0, gains: 0, village: 0, style: 0, reparations: 0, attaques: 0, defaites: 0, crans: 0, nouveautes: [], solde: 0, travaux: 0, abime: false };
    const nouveau = (quoi, cle = quoi) => { if (!vus.has(cle)) { vus.add(cle); l.nouveautes.push(quoi); } };
    const bouge = profil.irregulier ? POSITIONS[Math.floor(alea() * 5)] : profil.jours(s), lundi = R.plus(DEBUT, s * 7);
    if (profil.pause?.[0] === s) faire({ v: "pause" }, lundi);
    if (profil.pause?.[1] === s) faire({ v: "reprendre" }, lundi);
    for (const [rang, j] of bouge.entries()) {
      const jour = R.plus(lundi, j);
      seances.push({ jour, minutes: 45, cree: jour });
      joursTotal++; l.jours++;
      atlas = robot(chemin += rang, atlas, Atlas.elanDuJour(rang + 1));
      const faits = atlas.regions.aube.faits, points = joursTotal + POIDS_OUVRAGE * Object.keys(faits).filter((f) => f.startsWith("ouvrage.")).length, neuf = village(points, faits);
      if (neuf.stade > scene.stade) nouveau(`village : ${STADES[neuf.stade - 1].id}`);
      for (const h of neuf.habitants) if (!scene.habitants.includes(h)) nouveau(`habitant : ${h}`);
      scene = neuf;

      const r = avancer(etat, seances.filter((x) => R.nombre(x.jour) > R.nombre(jour) - 130), jour);
      etat = r.etat;
      for (const e of r.evenements) {
        if (["gain", "quete", "page"].includes(e.type)) l.gains += e.n;
        if (e.type === "page") nouveau(`page ${etat.trouvailles / R.TROUVAILLES_PAR_PAGE}`);
        if (e.type === "aventurier") nouveau("l'aventurier");
      }
      // La personne joue : elle regarde l'attaque, répare, prend la quête, envoie quelqu'un, bâtit, puis s'habille.
      if (etat.attaque.arrive && etat.attaque.arrive <= jour) {
        const qui = approche(etat), pistes = R.indices(etat, qui), places = R.POSES[etat.batiments.forge || 0];
        const au = (liste) => [...liste].sort(() => alea() - 0.5).slice(0, places);
        const defenses = profil.attentif < 0 ? R.FAIBLESSES.filter((f) => f !== qui.faible).slice(0, places) : alea() < profil.attentif ? au(pistes) : au(R.FAIBLESSES);
        const e = faire({ v: "regarder", defenses }, jour);
        l.attaques++;
        nouveau(`Effacé : ${e.id}`);
        if (e.crans) { l.defaites++; l.crans += e.crans; abimeDepuis = s; } else l.gains += R.PRIME_DEFENSE;
      }
      if (etat.degats) { try { const { prix } = faire({ v: "reparer" }, jour); l.reparations += prix; reparationMax = Math.max(reparationMax, prix); } catch (e) { if (e.code !== "PIECES") throw e; } }
      if (etat.quete?.etat === "offerte") faire({ v: "accepter" }, jour);
      while (etat.expeditions.length < R.PARTIS[etat.batiments.ecurie || 0]) faire({ v: "partir" }, jour);
      const voulu = profil.style < 1 ? choisir(etat, ordre) : null;
      if (voulu && !empeche(etat, voulu.id, jour)) {
        const e = faire({ v: "batir", id: voulu.id }, jour);
        l.village += e.prix; bourseVillage += e.prix;
        nouveau(`${e.id} ${e.niveau}`);
      }
      // L'avatar : sa part des dépenses, sur ce qui est en vente cette semaine. Le village fini, tout y va.
      const fini = R.travaux(etat.batiments) >= R.TRAVAUX_TOTAL, dejaStyle = Object.values(etat.styles).reduce((t, x) => t + x.prix, 0);
      const permis = fini || profil.style >= 1 ? etat.pieces : Math.min(etat.pieces, Math.floor((bourseVillage * profil.style) / (1 - profil.style)) - dejaStyle);
      const style = Object.keys(R.STYLES).filter((x) => !etat.styles[x] && R.STYLES[x] <= permis && R.enVente(x, R.lundi(jour), etat.batiments.marche || 0)).sort((a, b) => R.STYLES[a] - R.STYLES[b])[0];
      if (style) l.style += faire({ v: "acheter", style }, jour).prix;
    }
    if (porte === null && Atlas.vrai(AUBE, atlas, "epreuve.porte")) porte = s + 1;
    if (!etat.degats) abimeDepuis = null;
    else blocageMax = Math.max(blocageMax, s - abimeDepuis + 1);
    l.solde = etat.pieces; l.travaux = R.travaux(etat.batiments); l.stade = scene.stade; l.habitants = scene.habitants.length; l.abime = Boolean(etat.degats);
    if (complet === null && l.travaux === R.TRAVAUX_TOTAL) complet = s + 1;
    lignes.push(l);
  }
  const an = lignes.slice(0, 52), somme = (cle, t = an) => t.reduce((n, x) => n + x[cle], 0), actives = (n) => lignes.slice(0, n).filter((x) => x.jours);
  return { profil, semaines: lignes, etat, bilan: {
    depart, jours: somme("jours"), gains: somme("gains"), parSemaine: Math.round(somme("gains") / 52), travaux: an.at(-1).travaux, complet, porte, stade: an.at(-1).stade, habitants: an.at(-1).habitants,
    attaques: somme("attaques"), defaites: somme("defaites"), reparations: somme("reparations"), reparationMax,
    part: somme("gains") ? somme("reparations") / somme("gains") : 0, blocageMax, solde: an.at(-1).solde, soldeMax: Math.max(...an.map((x) => x.solde)), soldeFin: lignes.at(-1).solde, style: somme("style"),
    neuves12: actives(12).filter((x) => x.nouveautes.length).length, actives12: actives(12).length, neuves26: actives(26).filter((x) => x.nouveautes.length).length, actives26: actives(26).length,
    neuves52: actives(52).filter((x) => x.nouveautes.length).length, actives52: actives(52).length,
    attenteMax: actives(complet || semaines).reduce(([max, n], x) => (x.village ? [max, 0] : [Math.max(max, n + 1), n + 1]), [0, 0])[0] + 1,
    videMax: actives(26).reduce(([max, n], x) => (x.nouveautes.length ? [max, 0] : [Math.max(max, n + 1), n + 1]), [0, 0])[0],
  } };
}
export const toutes = (o) => PROFILS.map((p) => partie(p, o));

/* ---------------------------------------------------------------- les tableaux */
const fr = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, " ");
const tableau = (tetes, lignes) => [`| ${tetes.join(" | ")} |`, `|${tetes.map(() => "---").join("|")}|`, ...lignes.map((l) => `| ${l.join(" | ")} |`)].join("\n");
export const bilan = (parties) => tableau(
  ["Profil", "Gains par semaine", "Travaux à un an, sur 24", "Village complet", "Attaques", "Défaites", "Réparations, part des gains", "Réparation la plus chère", "Semaines avec une nouveauté, sur les 12 premières", "Solde à un an"],
  parties.map(({ profil, bilan: b }) => [profil.nom, fr(b.parSemaine), b.travaux, b.complet ? `semaine ${b.complet}` : "pas en deux ans", b.attaques, b.defaites, `${(b.part * 100).toFixed(1).replace(".", ",")} %`, b.reparationMax, `${b.neuves12} sur ${b.actives12}`, fr(b.solde)]));
export const detail = ({ profil, semaines, bilan: b }) => `## ${profil.nom}\n\nDépart : ${fr(b.depart)} pièces.\n\n${tableau(
  ["Sem.", "Jours", "Gains", "Bâti", "Avatar", "Réparé", "Solde", "Travaux", "État du village", "Attaque", "Nouveautés"],
  semaines.slice(0, 52).map((l) => [l.semaine, l.jours, l.gains, l.village || "", l.style || "", l.reparations || "", fr(l.solde), l.travaux, `${l.stade}${l.abime ? ", abîmé" : ""}`, l.defaites ? `battu, ${l.crans} à réparer` : l.attaques ? "repoussée" : "", l.nouveautes.join(", ")]))}`;
export const rapport = (parties) => `# Le grand jeu, l'économie : une année, semaine par semaine

Fichier produit par \`node tools/grand-jeu/economie/simulation.mjs --ecrire\`, graine ${GRAINE}. Ne pas le modifier à la main : un essai compare. Les règles et la lecture
des résultats sont dans \`docs/human-design-iii/grand-jeu/economie.md\`.

« Gains » compte les séances et les petits compléments. « Travaux » : les niveaux de bâtiments finis, sur ${R.TRAVAUX_TOTAL}. « État du village » : les dix états de
\`js/core/hameau.js\`.

## Le bilan

${bilan(parties)}

${parties.map(detail).join("\n\n")}
`;

/** Les mêmes profils avec d'autres graines, et deux façons de choisir : le pire et le meilleur de chaque nombre. */
export function graines(n, ids = PROFILS.map((p) => p.id)) {
  return Object.fromEntries(PROFILS.filter((p) => ids.includes(p.id)).map((p) => {
    const b = Array.from({ length: n }, (_, i) => partie(p, { graine: GRAINE + i * 101, ordre: i % 2 ? "cher" : "prix" }).bilan), entre = (cle) => [Math.min(...b.map((x) => x[cle] ?? Infinity)), Math.max(...b.map((x) => x[cle] ?? Infinity))];
    return [p.id, { complet: entre("complet"), defaites: entre("defaites"), reparationMax: entre("reparationMax")[1], blocageMax: entre("blocageMax")[1], part: Math.round(entre("part")[1] * 1000) / 10, neuves12: entre("neuves12") }];
  }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--graines")) { const ids = process.argv.slice(3); console.table(Object.fromEntries(Object.entries(graines(20, ids.length ? ids : undefined)).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([c, x]) => [c, [].concat(x).join(" à ")]))]))); process.exit(); }
  if (process.argv.includes("--isaure")) {
    const [avec, sans] = [true, false].map((isaure) => toutes({ isaure }));
    console.table(Object.fromEntries(avec.map(({ profil, bilan: a }, i) => { const b = sans[i].bilan; return [profil.id, { "village complet": `${a.complet} / ${b.complet}`, "porte de l'Aube": `${a.porte} / ${b.porte}`, "gains": `${a.gains} / ${b.gains}`, "nouveautés, 12 sem.": `${a.neuves12} / ${b.neuves12}` }]; })));
    process.exit();
  }
  const parties = toutes();
  if (process.argv.includes("--ecrire")) writeFileSync(new URL("./resultats.md", import.meta.url), rapport(parties));
  console.table(Object.fromEntries(parties.map(({ profil, bilan: b }) => [profil.id, { sem: b.parSemaine, trav: b.travaux, complet: b.complet, stade: b.stade, att: b.attaques, def: b.defaites, rep: b.reparations, part: +(b.part * 100).toFixed(1), max: b.reparationMax, bloc: b.blocageMax, n12: `${b.neuves12}/${b.actives12}`, n26: `${b.neuves26}/${b.actives26}`, n52: `${b.neuves52}/${b.actives52}`, attente: b.attenteMax, vide: b.videMax, solde: b.solde, max1an: b.soldeMax, fin: b.soldeFin, style: b.style, depart: b.depart }])));
  console.table([["2 × 25 min", { jours: 2, minutes: 25, ressenti: 5 }], ["1 × 45", { jours: 1, minutes: 45, ressenti: 6 }], ["3 × 45", { jours: 3, minutes: 45, ressenti: 6 }], ["5 × 60", { jours: 5, minutes: 60, ressenti: 6 }], ["5 × 100", { jours: 5, minutes: 100, ressenti: 6 }], ["7 × 120", { jours: 7, minutes: 120, ressenti: 6 }]].map(([nom, p]) => ({ nom, ...creditsAujourdhui({ ...p, semaines: 52 }), nouveau: R.semaineDe(p.jours) })));
}
