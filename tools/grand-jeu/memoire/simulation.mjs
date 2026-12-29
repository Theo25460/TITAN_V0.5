// Six personnes fictives, jour après jour, pendant trois ans, avec les vraies règles du village. Ni horloge, ni hasard : une graine fixe.
//   node tools/grand-jeu/memoire/simulation.mjs            → le compte rendu
//   node tools/grand-jeu/memoire/simulation.mjs --ecrire   → resultats.md
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as R from "../economie/regles.mjs";
import * as Jeu from "../partage/partie.mjs";
import { choix, empeche } from "../progression/partie.mjs";
import { BATIMENTS } from "../progression/regles.mjs";
import { conseil, debord } from "../progression/vagues.mjs";
import { change } from "../progression/annee.mjs";
import { momentPret } from "../progression/habitants.mjs";
import { lireJournal } from "./journal.mjs";
import { lettreDuJour } from "./choisir.mjs";
import { LETTRE, LETTRES } from "./lettres/index.mjs";
import { SITUATIONS } from "./situations.mjs";
import { souvenirs } from "./souvenirs.mjs";

export const DEBUT = "2027-01-04", JOURS = 1096, GRAINE = 20261228;
const sorte = (sport, o) => ({ sport, ...o });
const marche = (km) => sorte("walking", { km }), course = (km, o) => sorte("running", { km, ...o }), velo = (km) => sorte("cycling_road", { km }), nage = (metres) => sorte("swimming", { metres });
const muscu = (charge) => sorte("muscu_gym", { minutes: 50, charge }), yoga = () => sorte("yoga", { minutes: 40 });
/** Une valeur qui monte doucement, avec des hauts et des bas : de « a » à « b » en trois ans. */
const monte = (a, b, t, h) => Math.round((a + (b - a) * Math.min(1, t * 1.4)) * (0.85 + 0.35 * h) * 10) / 10;
const TROIS = [0, 2, 4], CINQ = [0, 1, 2, 4, 5];
/** jours(semaine, tirage) : les jours où la personne bouge. seance(k, t, h, jour) : la k-ième séance, au temps t (0 à 1), avec un tirage h. passe : la part des autres jours où elle ouvre le jeu. */
export const PROFILS = [
  { id: "une", nom: "Une séance par semaine : marche, et natation l’été", passe: 0.35, heure: 620, jours: (s, h) => [h < 0.85 ? 6 : 5], seance: (k, t, h, jour) => (["06", "07", "08"].includes(jour.slice(5, 7)) && k % 2 ? nage(Math.round(monte(500, 1100, t, h) / 50) * 50) : marche(monte(5, 10, t, h))) },
  { id: "trois", nom: "Trois séances par semaine : course, musculation, vélo", passe: 0.8, heure: 1090, jours: () => TROIS, seance: (k, t, h) => [course(monte(5, 11, t, h), { ensemble: k % 4 === 0 }), muscu(Math.round(monte(40, 70, t, h) / 2.5) * 2.5), velo(monte(20, 55, t, h))][k % 3] },
  { id: "cinq", nom: "Cinq séances par semaine : vélo, course, natation, musculation, yoga", passe: 0.9, heure: 420, jours: () => CINQ, seance: (k, t, h) => [velo(monte(30, 80, t, h)), course(monte(7, 14, t, h)), yoga(), nage(Math.round(monte(1200, 2200, t, h) / 50) * 50), muscu(Math.round(monte(50, 80, t, h) / 2.5) * 2.5)][k % 5] },
  { id: "irregulier", nom: "Irrégulier, de zéro à quatre séances : tennis et danse", passe: 0.5, heure: 1230, jours: (s, h) => [[], [2], [1, 4], TROIS, [0, 2, 4, 5]][Math.floor(h * 5)], seance: (k) => sorte(k % 3 === 2 ? "dance" : "tennis", { minutes: 60, ensemble: true }) },
  { id: "pause", nom: "Trois séances, puis deux mois d’arrêt : course et yoga", passe: 0.8, heure: 1090, absent: [20, 29], jours: (s) => (s >= 20 && s < 29 ? [] : TROIS), seance: (k, t, h) => (k % 3 === 1 ? yoga() : course(monte(4, 9, t, h))) },
  { id: "debutant", nom: "Débutant : séances courtes, deux par semaine, puis la course", passe: 0.6, heure: 1140, jours: (s, h) => (h < 0.15 ? [2] : [1, 5]), seance: (k, t, h) => (t < 0.15 ? sorte("bodyweight", { minutes: 12 + Math.round(h * 8) }) : k % 3 ? course(monte(1.5, 6, t, h)) : marche(monte(3, 6, t, h))) },
];

const ALLURE = { running: 6.4, walking: 12, cycling_road: 2.6 };
function seance(profil, k, i, jour) {
  const t = i / JOURS, h = R.tirage(GRAINE ^ 0x71, i), s = profil.seance(k, t, h, jour);
  const minutes = s.minutes ?? Math.round(s.km ? s.km * ALLURE[s.sport] * (1 - 0.12 * t) : s.metres / 40);
  return { id: `${profil.id}-${k}`, debut: R.nombre(jour) * 864e5 + profil.heure * 6e4, jour, minute: profil.heure, minutes, km: null, metres: null, denivele: null, terrain: "|", series: s.charge ? 12 : 0, charge: null, ensemble: false, dehors: Boolean(s.km), plusieurs: false, valable: true, ...s };
}
/** Le chantier commencé d'abord ; ce qui défend si une vague passerait ; sinon le moins cher. */
function voulu(s) {
  const c = choix(s);
  return c.find((id) => s.progres.poses[id]) || (debord(s) && ["remparts", "tour"].find((id) => c.includes(id))) || c.sort((a, b) => BATIMENTS[a].prix[s.batiments[a] || 0] - BATIMENTS[b].prix[s.batiments[b] || 0])[0] || null;
}

/** Trois ans d'une personne. pas(jour, { village, seances, etat }) est appelé à chaque visite, à la fin de la journée : c'est là qu'on lit la mémoire. */
export function vivreTroisAns(profil, { jours = JOURS, ouvert = DEBUT, graine = GRAINE + PROFILS.indexOf(profil), pas = () => {} } = {}) {
  let s = Jeu.nouvelle({ ouvert, graine, pieces: 200, paye: ouvert }), changes = {};
  const seances = [], lignes = [], visites = [];
  for (let i = 0; i < jours; i++) {
    const jour = R.plus(ouvert, i), sem = Math.floor(i / 7), bouge = profil.jours(sem, R.tirage(GRAINE ^ 0x51f, sem)).includes(i % 7);
    if (profil.absent && sem >= profil.absent[0] && sem < profil.absent[1]) continue;
    if (!(bouge || i === 0 || R.tirage(GRAINE ^ 0xace, i) < profil.passe)) continue;
    if (bouge) seances.push(seance(profil, seances.length, i, jour));
    visites.push(jour);
    const ecrire = (kind, told) => { if (told.length) lignes.push({ kind, told, day: jour }); };
    const faire = (a) => { const r = Jeu.agir(s, a); s = r.etat; ecrire("act", r.evenements); };
    const r = Jeu.avancer(s, seances.filter((x) => R.nombre(x.jour) > R.nombre(jour) - 130).map((x) => ({ jour: x.jour, minutes: x.minutes, cree: x.jour })), jour);
    s = r.etat; ecrire(i ? "day" : "start", r.evenements);
    if (s.attaque.arrive && s.attaque.arrive <= jour) {
      // Trois fois sur quatre, la personne lit la prévision et pose ce qu'on lui conseille, si elle a de quoi.
      if (R.tirage(GRAINE ^ 0x99, i) < 0.75) for (const { prix, pieges } = conseil(s), l = prix <= s.pieces ? [...pieges] : []; l.length;) faire({ v: "poser", piege: l.shift() });
      faire({ v: "regarder" });
    }
    if (s.degats) { try { faire({ v: "reparer" }); } catch (e) { if (!["PIECES", "RESERVE"].includes(e.code)) throw e; } }
    for (let id; (id = voulu(s)) && !empeche(s, id, jour);) faire({ v: "batir", id });
    const c = change({ ouvert, jour, habitants: s.progres.habitants, vus: changes });
    if (c) changes = { ...changes, [c.id]: jour };
    const m = momentPret(s, jour);
    if (m) faire({ v: "vivre", id: m.id });
    pas(jour, { village: { ouvert, graine, evenements: lireJournal(lignes), changes }, seances, etat: s });
  }
  return { profil, ouvert, seances, lignes, changes, visites, etat: s, village: { ouvert, graine, evenements: lireJournal(lignes), changes }, fin: R.plus(ouvert, jours - 1) };
}
/** La même vie, et les lettres reçues au fil des visites. */
export function courrier(profil, o) {
  const recues = [];
  const vie = vivreTroisAns(profil, { ...o, pas: (jour, { village, seances }) => { const l = lettreDuJour({ village, seances, complet: true, jour, recues }); if (l) recues.push(l); } });
  return { ...vie, recues };
}

/* ---------------------------------------------------------------- les tableaux */
const tableau = (tetes, lignes) => [`| ${tetes.join(" | ")} |`, `|${tetes.map(() => "---").join("|")}|`, ...lignes.map((l) => `| ${l.join(" | ")} |`)].join("\n");
/** Le compte rendu, d'après des vies déjà simulées par courrier(). */
export function tableaux(vies) {
  const parMois = (v) => { const m = {}; for (let i = 0; i < 36; i++) m[`${2027 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`] = 0; for (const r of v.recues) if (r.jour.slice(0, 7) in m) m[r.jour.slice(0, 7)]++; return Object.values(m); };
  const somme = (l) => l.reduce((a, b) => a + b, 0), chiffres = (v, an) => { const m = parMois(v).slice(an * 12, an * 12 + 12); return `${somme(m)} (${m.filter((n) => !n).length})`; };
  const vues = new Set(vies.flatMap((v) => v.recues.map((r) => r.id))), sport = (v) => v.recues.filter((r) => SITUATIONS[r.situation].sport).length;
  const lignes = vies.map((v) => {
    const l = v.recues, pages = souvenirs({ village: v.village, seances: v.seances, complet: true, jour: v.fin }), visites = {};
    for (const s of pages) visites[s.jour.slice(0, 7)] = (visites[s.jour.slice(0, 7)] || 0) + 1;
    return { v, l, pages, plusDePages: Math.max(...Object.values(visites)), ecart: Math.min(...l.slice(1).map((r, i) => R.nombre(r.jour) - R.nombre(l[i].jour))), suites: l.filter((r, i) => i && LETTRE[r.id].chute && LETTRE[l[i - 1].id].chute).length };
  });
  return `# La mémoire du village : trois ans de six personnes fictives

Écrit par \`node tools/grand-jeu/memoire/simulation.mjs --ecrire\`, avec les vraies règles du jeu. Du 4 janvier 2027 au 3 janvier 2030.

## Les lettres

Entre parenthèses, les mois sans lettre. Un mois sans fait nouveau reste vide : c'est voulu.

${tableau(["Personne", "Séances", "Lettres, an 1", "an 2", "an 3", "Au plus en un mois", "Jours entre deux, au moins", "Relues", "Parlent de sport", "Chutes drôles", "Chutes de suite"], lignes.map(({ v, l, ecart, suites }) => [v.profil.nom, v.seances.length, chiffres(v, 0), chiffres(v, 1), chiffres(v, 2), Math.max(...parMois(v)), ecart, l.length - new Set(l.map((r) => r.id)).size, sport(v), l.filter((r) => LETTRE[r.id].chute).length, suites]))}

Lettres par mois, de janvier 2027 à décembre 2029 :

${tableau(["Personne", "An 1", "An 2", "An 3"], vies.map((v) => { const m = parMois(v); return [v.profil.nom, ...[0, 1, 2].map((a) => m.slice(a * 12, a * 12 + 12).join(" "))]; }))}

Sur ${LETTRES.length} lettres, ${LETTRES.length - vues.size} ne sont reçues par aucune des six en trois ans. Elles attendent d'autres sports ou d'autres vies ; l'essai « chaque lettre dit vrai » vérifie que chacune peut partir.

## Les souvenirs

${tableau(["Personne", "Pages en trois ans", "Au plus en un mois", "Avec une séance", "Jours ordinaires"], lignes.map(({ v, pages, plusDePages }) => [v.profil.nom, pages.length, plusDePages, pages.filter((s) => s.seance).length, pages.filter((s) => s.sujet === "ordinaire").length]))}
`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const texte = tableaux(PROFILS.map((p) => courrier(p)));
  if (process.argv.includes("--ecrire")) writeFileSync(new URL("resultats.md", import.meta.url), texte); else console.log(texte);
}
