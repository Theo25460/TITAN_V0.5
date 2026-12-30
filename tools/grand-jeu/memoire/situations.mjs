/* Quand une lettre a quelque chose de vrai à dire. Chaque situation rend null, ou { v, temoin } :
     v        les valeurs du texte, calculées ici et nulle part ailleurs ;
     temoin   le jour dont la lettre parle : celui qui écrit devait déjà être au village. null : tout le monde peut le savoir.
   v est écrit dans la langue de la personne ; ce qui est vrai ne dépend jamais d'elle.
   rang 1 : cela vient d'arriver. 2 : un anniversaire. 3 : ce qui dure. sport : la lettre part de ce que la personne a fait. Pur. */
import { COMPARER } from "../phrases/faits.mjs";
import { Atlas, cle, nombre } from "../economie/regles.mjs";
import { HABITANTS } from "../progression/habitants.mjs";
import { ARRIVEES } from "../progression/regles.mjs";
import { chronique, distance } from "./chronique.mjs";
import { villageAu } from "./journal.mjs";
import { JOURS, nomDuJour } from "./mots.mjs";
import { langue as parler } from "./langues/index.mjs";

const milieu = (xs) => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/** Tout ce qui est vrai ce jour-là, calculé une fois. relire : on vérifie une lettre déjà reçue. Un fait qui est arrivé plus tôt qu’on ne croyait, parce que d’anciennes
    séances ont été ajoutées, reste un fait : elle n’est pas reprise pour cela. accueil : la personne n’a encore reçu aucune lettre, c’est la première. */
export function contexte({ village, seances, complet, jour, relire = false, accueil = false, langue }) {
  const L = parler(langue), v = villageAu(village, jour), c = chronique(seances, { jour, complet }), n = nombre(jour);
  const ici = c.seances.filter((s) => s.jour >= v.ouvert);
  return { parler: L, mots: L.mots, jour, n, v, c, ici, relire, accueil, age: n - nombre(v.ouvert), depuis: L.mots.depuisMois(v.ouvert, jour), jalons: c.jalons.filter((j) => relire || j.jour >= v.ouvert) };
}
const nb = (c, n) => ({ n: c.mots.enLettres(n), N: c.mots.grand(c.mots.enLettres(n)) });
const il = (c, jour) => c.n - nombre(jour);
const recent = (c, jour, jours) => c.relire || il(c, jour) <= jours;
const dernierJalon = (c, test, jours) => c.jalons.findLast((j) => test(j) && il(c, j.jour) <= jours);
const entre = (c, de, a, test = () => true) => c.ici.filter((s) => c.n - s.n >= de && c.n - s.n <= a && test(s));

/* ---------------------------------------------------------------- le sport */
const compte = (combien) => (c) => { const j = c.jalons.findLast((x) => x.type === "compte" && x.combien === combien && recent(c, x.jour, 10)); return j && { v: {}, temoin: j.jour }; };
/** Tant de séances d'un genre depuis l'ouverture, dont une récente. */
const fois = (test, min) => (c) => { const l = c.ici.filter(test); return l.length >= min && (c.relire || l.length <= 100) && il(c, l.at(-1).jour) <= 21 && { v: { ...nb(c, l.length), mois: c.depuis }, temoin: null }; };
const genre = (...g) => (s) => g.includes(s.genre) && !s.plusieurs;
const famille = (f) => (s) => s.famille === f;
/** Un total qui vient de passer un cap : « plus de 500 km ». */
const cap = (mesure, caps, unite) => (c) => {
  let total = 0, passe = null;
  for (const s of c.ici) { const avant = total; total += mesure(s) || 0; for (const x of caps) if (avant <= x * unite && total > x * unite) passe = { x, jour: s.jour }; }
  return passe && recent(c, passe.jour, 14) && { v: { n: c.mots.enChiffres(passe.x), mois: c.depuis }, temoin: null };
};
const TAILLE = { natation: (m) => Math.round(m / 50) * 50 };
const arrondi = (f, x) => (TAILLE[f] || ((k) => Math.round(k)))(x);
/** Le même mois l'an dernier : trois séances de chaque côté, et un cinquième de plus. Une baisse ne rend rien. */
const memeMois = (f) => (c) => {
  if (Number(c.jour.slice(8)) < 15) return null;
  const m = c.jour.slice(0, 7), avant = `${Number(m.slice(0, 4)) - 1}${m.slice(4)}`, du = (k) => c.ici.filter((s) => s.jour.startsWith(k) && s.famille === f && !["tapis", "velo-salle"].includes(s.genre) && distance(s));
  const a = du(avant), b = du(m);
  if (a.length < 3 || b.length < 3) return null;
  const x = arrondi(f, milieu(a.map(distance))), y = arrondi(f, milieu(b.map(distance)));
  return x > 0 && y >= x * 1.2 && { v: { mois: c.mots.moisDe(c.jour), a: c.mots.enChiffres(x, 0), b: c.mots.enChiffres(y, 0) }, temoin: `${avant}-01` };
};
/** Une distance qui était une première, et qui revient : la date de la première, et le nombre depuis. */
const habitude = (f) => (c) => {
  const j = c.jalons.findLast((x) => x.type === "seuil" && x.famille === f && il(c, x.jour) >= 60);
  if (!j || il(c, j.jour) > 330) return null;
  const l = c.ici.filter((s) => s.famille === f && s.debut > j.seance.debut && distance(s) >= j.seuil);
  return l.length >= 6 && l.length <= 60 && il(c, l.at(-1).jour) <= 30 && { v: { date: c.mots.dateDe(j.jour), km: c.mots.enChiffres(j.seuil), ...nb(c, l.length) }, temoin: j.jour };
};
const anciens = (type, de, a, f = null) => (c) => {
  const j = c.jalons.find((x) => x.type === type && (!f || x.famille === f) && il(c, x.jour) >= de && il(c, x.jour) <= a);
  if (!j) return null;
  const l = c.ici.filter((s) => s.famille === j.seance.famille && s.debut > j.seance.debut && distance(s) >= j.seuil);
  return { v: { date: c.mots.dateDe(j.jour), km: j.seuil && c.mots.enChiffres(j.seuil), ...nb(c, l.length) }, temoin: j.jour, depuis: l.length };
};
/** Rien d'aussi long depuis : quelques mètres de plus le surlendemain ne font pas un jalon, mais « ta plus longue » serait faux. */
const plusLoin = (f) => (c) => { const j = dernierJalon(c, (x) => x.type === "plus-loin" && x.famille === f, 10); return j && !c.c.seances.some((s) => s.famille === f && s.debut > j.seance.debut && distance(s) >= j.distance) && { v: { km: c.mots.enChiffres(j.distance, f === "natation" ? 0 : 1), date: c.mots.dateDe(j.jour) }, temoin: j.jour }; };
const retrouve = (f) => (c) => { const j = dernierJalon(c, (x) => x.type === "sport-retrouve" && x.famille === f && x.pause >= 90, 6); return j && { v: { jour: c.mots.nomDuJour(j.jour), Jour: c.mots.grand(c.mots.nomDuJour(j.jour)) }, temoin: j.jour }; };
const heure = (test) => (c) => { const l = entre(c, 0, 60, (s) => typeof s.minute === "number"), bons = l.filter(test); return l.length >= 6 && bons.length >= l.length * 0.7 && { v: {}, temoin: null }; };
const jours = (seances) => new Set(seances.map((s) => s.jour));
/** Les semaines entières d'avant celle-ci : le nombre de jours actifs de chacune. */
export function semainesPleines(c, combien) {
  const lundi = nombre(Atlas.lundi(c.jour)), la = jours(c.ici);
  return Array.from({ length: combien }, (_, i) => { const l = lundi - 7 * (i + 1); return { lundi: cle(l), entiere: cle(l) >= c.v.ouvert, jours: Array.from({ length: 7 }, (_, d) => d).filter((d) => la.has(cle(l + d))) }; });
}

/* ---------------------------------------------------------------- le village */
const bati = (id, { niveau = 1, jours: j = 30, vu = true } = {}) => (c) => { const b = c.v.finis.find((x) => x.id === id && x.niveau === niveau); return b && recent(c, b.jour, j) && { v: { date: c.mots.dateDe(b.jour) }, temoin: vu ? b.jour : null }; };
const anniversaire = (qui) => (c) => { const le = c.v.arrivees[qui]; return le && il(c, le) >= 365 && il(c, le) <= 400 && { v: { date: c.mots.dateDe(le) }, temoin: null }; };
/** Une vague de monstres. Il en vient une par semaine : seules les marquantes (journal.mjs) valent une lettre. */
const vague = (test) => (c) => { const a = c.v.attaques.findLast((x) => x.marquante); return a && il(c, a.jour) <= 12 && test(a) && { v: { date: c.mots.dateDe(a.jour) }, temoin: a.jour }; };
const vu = (motif, j) => (c) => { const x = Object.entries(c.v.changes).findLast(([id, le]) => motif.test(id) && recent(c, le, j)); return x && { v: { date: c.mots.dateDe(x[1]) }, temoin: x[1] }; };

const SPORT = [
  ["debut", 1, "Les premières séances depuis l’ouverture", (c) => { const n = c.ici.length; return n >= 2 && n <= 999 && (c.relire || c.accueil || (n <= 12 && il(c, c.ici[0].jour) <= 45)) && { v: nb(c, n), temoin: null }; }],
  ["compte-25", 1, "Vingt-cinq séances", compte(25)], ["compte-50", 1, "Cinquante séances", compte(50)], ["compte-75", 1, "Soixante-quinze séances", compte(75)], ["compte-100", 1, "Cent séances", compte(100)], ["compte-150", 1, "Cent cinquante séances", compte(150)], ["compte-200", 1, "Deux cents séances", compte(200)],
  ["retour", 1, "Une séance après trois semaines ou plus", (c) => { const j = dernierJalon(c, (x) => x.type === "retour" && x.pause >= 21, 6); return j && { v: { jour: c.mots.nomDuJour(j.jour), Jour: c.mots.grand(c.mots.nomDuJour(j.jour)) }, temoin: j.jour }; }],
  ["velo-retrouve", 1, "Le vélo, après trois mois ou plus", retrouve("velo")], ["nage-retrouvee", 1, "La natation, après trois mois ou plus", retrouve("natation")],
  ["nouveau-sport", 1, "Un sport essayé pour la première fois", (c) => { const j = dernierJalon(c, (x) => x.type === "nouveau-sport", 12); return j && { v: { date: c.mots.dateDe(j.jour) }, temoin: j.jour }; }],
  ["longue-marche", 1, "Plus longue marche", plusLoin("marche")], ["longue-course", 1, "Plus longue course", plusLoin("course")], ["longue-velo", 1, "Plus longue sortie à vélo", plusLoin("velo")], ["longue-nage", 1, "Plus longue nage", plusLoin("natation")],
  ["cumul-pied", 1, "Un cap de distance à pied", cap((s) => (["course", "marche"].includes(s.famille) ? s.km : 0), [100, 250, 500, 1000, 1500, 2000, 3000], 1)],
  ["cumul-velo", 1, "Un cap de distance à vélo", cap((s) => (s.famille === "velo" ? s.km : 0), [250, 500, 1000, 2000, 3000, 5000, 7500, 10000], 1)],
  ["cumul-nage", 1, "Un cap de distance à la nage", cap((s) => (s.famille === "natation" ? s.metres : 0), [10, 25, 50, 100, 150, 200], 1000)],
  ["cumul-heures", 1, "Un cap d’heures de sport", cap((s) => s.minutes, [25, 50, 100, 200, 300, 500], 60)],
  ["cumul-montee", 1, "Un cap de montée", cap((s) => s.denivele, [2000, 5000, 10000, 20000, 30000], 1)],
  ["premiere-six-mois", 2, "La première séance, six mois après", anciens("premiere", 178, 200)], ["premiere-un-an", 2, "La première séance, un an après", anciens("premiere", 365, 395)], ["premiere-deux-ans", 2, "La première séance, deux ans après", anciens("premiere", 730, 760)],
  ["seuil-six-mois", 2, "Une première distance en courant, six mois après", anciens("seuil", 178, 200, "course")],
  ["seuil-un-an", 2, "Une première distance en courant, un an après", (c) => { const r = anciens("seuil", 365, 395, "course")(c); return r && r.depuis >= 5 && r; }],
  ["habitude-course", 3, "Une distance de course devenue habituelle", habitude("course")], ["habitude-marche", 3, "Une distance de marche devenue habituelle", habitude("marche")], ["habitude-velo", 3, "Une distance de vélo devenue habituelle", habitude("velo")],
  ["mois-course", 3, "Courir plus loin que le même mois l’an dernier", memeMois("course")], ["mois-marche", 3, "Marcher plus loin que le même mois l’an dernier", memeMois("marche")],
  ["mois-velo", 3, "Rouler plus loin que le même mois l’an dernier", memeMois("velo")], ["mois-nage", 3, "Nager plus loin que le même mois l’an dernier", memeMois("natation")],
  ["fois-muscu", 3, "Des séances de musculation", fois(genre("muscu"), 10)], ["fois-yoga", 3, "Des séances de yoga", fois((s) => ["yoga", "yoga_mobility"].includes(s.sport), 8)], ["fois-marche", 3, "Des marches", fois(famille("marche"), 12)],
  ["fois-course", 3, "Des courses", fois(famille("course"), 15)], ["fois-nage", 3, "Des séances de natation", fois(famille("natation"), 8)], ["fois-danse", 3, "Des séances de danse", fois(genre("danse"), 6)], ["fois-grimpe", 3, "Des séances d’escalade", fois(genre("grimpe"), 6)],
  ["fois-equipe", 3, "Des séances en équipe", fois(genre("equipe"), 6)], ["fois-raquette", 3, "Des séances de raquette", fois((s) => s.genre === "raquette" && s.sport !== "badminton", 6)], ["fois-combat", 3, "Des séances de sport de combat", fois(genre("combat"), 6)],
  ["fois-velo", 3, "Des séances de vélo", fois((s) => s.famille === "velo" && !s.plusieurs, 10)], ["fois-rando", 3, "Des randonnées", fois(genre("rando"), 5)], ["fois-tapis", 3, "Des séances sur un tapis de course", fois(genre("tapis"), 6)], ["fois-corps", 3, "Du renforcement sans matériel", fois(genre("corps"), 8)],
  ["fois-etire", 3, "Des séances pour s’étirer et respirer", fois((s) => ["pilates", "stretching", "taichi", "qigong"].includes(s.sport) && !s.plusieurs, 6)], ["fois-neige", 3, "Des sorties dans la neige", fois(genre("neige"), 3)], ["fois-glisse", 3, "Des séances de patin, de roller ou de planche", fois(genre("glisse"), 5)],
  ["fois-bateau", 3, "Des sorties sur l’eau", fois(genre("bateau"), 5)], ["fois-rameur", 3, "Des séances de rameur", fois(genre("rameur"), 6)], ["fois-cardio", 3, "Des séances de cardio", fois(genre("cardio"), 8)], ["fois-precision", 3, "Des séances où l’on vise", fois(genre("precision"), 5)],
  ["fois-cheval", 3, "Des séances à cheval", fois(genre("cheval"), 5)], ["fois-badminton", 3, "Des séances de badminton", fois((s) => s.sport === "badminton" && !s.plusieurs, 6)], ["fois-multi", 3, "Plusieurs sports à la suite", fois((s) => s.genre === "multi", 3)],
  ["semaines", 3, "Le nombre de semaines où la personne a bougé", (c) => { const n = new Set(c.ici.map((s) => Atlas.lundi(s.jour))).size; return n >= 10 && n <= 100 && c.ici.length && il(c, c.ici.at(-1).jour) <= 10 && { v: nb(c, n), temoin: null }; }],
  ["depuis-moi", 3, "Les séances depuis l’arrivée de celui qui écrit", (c, qui) => { const le = c.v.arrivees[qui], n = le && c.ici.filter((s) => s.jour >= le).length; return n >= 20 && n <= 100 && il(c, c.ici.at(-1).jour) <= 10 && { v: nb(c, n), temoin: null }; }],
  ["une-par-semaine", 3, "Une séance par semaine, depuis deux mois", (c) => { const l = semainesPleines(c, 8), n = l.reduce((t, s) => t + s.jours.length, 0); return l.every((s) => s.entiere) && l.filter((s) => s.jours.length).length >= 7 && n <= 11 && { v: {}, temoin: null }; }],
  ["jour-fixe", 3, "Un jour de la semaine qui revient", (c) => {
    const l = semainesPleines(c, 12), n = l.reduce((t, s) => t + s.jours.length, 0);
    const d = JOURS.map((_, i) => i).sort((a, b) => l.filter((s) => s.jours.includes(b)).length - l.filter((s) => s.jours.includes(a)).length)[0];
    return l.every((s) => s.entiere) && n <= 48 && l.filter((s) => s.jours.includes(d)).length >= 9 && { v: { jour: c.mots.JOURS[d] }, temoin: null };
  }],
  ["matin", 3, "Des séances avant huit heures", heure((s) => s.minute >= 240 && s.minute < 480)], ["soir", 3, "Des séances après vingt heures", heure((s) => s.minute >= 1200)],
  ["midi", 3, "Des séances à l’heure du déjeuner", heure((s) => s.minute >= 690 && s.minute < 840)],
  ["weekend", 3, "Des séances le samedi et le dimanche", (c) => { const l = entre(c, 0, 60), k = l.filter((s) => ["samedi", "dimanche"].includes(nomDuJour(s.jour))).length; return l.length >= 6 && k >= l.length * 0.7 && { v: {}, temoin: null }; }],
  ["dehors", 3, "Des séances dehors", (c) => { const l = entre(c, 0, 60), k = l.filter((s) => s.dehors).length; return k >= 8 && k >= l.length * 0.6 && { v: {}, temoin: null }; }],
  ["ensemble", 3, "Des séances à plusieurs", (c) => { const n = entre(c, 0, 60, (s) => s.ensemble).length; return n >= 3 && n <= 60 && { v: nb(c, n), temoin: null }; }],
  ["courtes", 3, "Des séances de vingt minutes ou moins", (c) => { const n = entre(c, 0, 60, (s) => s.minutes >= 5 && s.minutes <= 20).length; return n >= 5 && n <= 60 && { v: nb(c, n), temoin: null }; }],
  ["sports", 3, "Plusieurs sports essayés", (c) => { const n = new Set(c.ici.map((s) => s.sport)).size; return n >= 5 && n <= 20 && { v: nb(c, n), temoin: null }; }], // « vingt et un sports » : le jeu n'écrit que le féminin
  ["allure", 3, "Une allure qui a changé en quelques mois", (c) => {
    const l = c.ici.filter((s) => s.genre === "course" && !s.plusieurs && s.km >= 2 && s.minutes), neuves = l.filter((s) => c.n - s.n <= 45), taille = neuves.length >= 4 ? milieu(neuves.map((s) => s.km)) : 0;
    const pareilles = (x) => x.filter((s) => Math.abs(s.km - taille) / Math.max(s.km, taille) <= COMPARER.taille && !(s.denivele / s.km > COMPARER.deniveleParKm)).map((s) => (s.minutes * 60) / s.km);
    const a = pareilles(l.filter((s) => c.n - s.n >= 120 && c.n - s.n <= 240)), b = pareilles(neuves);
    if (a.length < 4 || b.length < 4) return null;
    const gain = Math.floor((milieu(a) - milieu(b)) / 5) * 5;
    return gain >= 10 && gain <= 60 && { v: { n: c.mots.enLettres(gain) }, temoin: null };
  }],
  ["charge", 3, "Des charges plus lourdes qu’il y a quelques mois", (c) => {
    const l = c.ici.filter((s) => s.genre === "muscu" && s.charge), a = l.filter((s) => c.n - s.n >= 90 && c.n - s.n <= 210), b = l.filter((s) => c.n - s.n <= 45);
    if (a.length < 4 || b.length < 4) return null;
    const x = Math.round(milieu(a.map((s) => s.charge))), y = Math.round(milieu(b.map((s) => s.charge)));
    return y >= x * 1.1 && { v: { a: c.mots.enChiffres(x, 0), b: c.mots.enChiffres(y, 0) }, temoin: null };
  }],
  ["repos", 3, "Quelques jours sans séance", (c) => { const s = c.ici.at(-1), j = s && il(c, s.jour); return j >= 2 && j <= 5 && entre(c, 2, 14).length >= 2 && { v: {}, temoin: null }; }],
];
const VILLAGE = [
  ...Object.entries({ tour: "La tour", forge: "La forge", ecurie: "L’écurie", infirmerie: "L’infirmerie", renard: "La tanière du renard", marche: "Le marché", four: "Le four", moulin: "Le moulin", scene: "La scène" }).map(([id, nom]) => [`bati-${id}`, 1, `${nom} : le chantier est fini`, bati(id)]),
  ["moulin-tourne", 3, "Le moulin tourne, et Maïa l’entend", (c) => { const b = c.v.finis.find((x) => x.id === "moulin"), le = b && c.v.arrivees.maia && [b.jour, c.v.arrivees.maia].sort()[1]; return le && il(c, le) >= 14 && (c.relire || il(c, le) <= 120) && { v: {}, temoin: null }; }],
  ["rempart-pierre", 1, "Le rempart passe à la pierre", bati("remparts", { niveau: 2 })],
  ["vague-tenue", 1, "Une vague de monstres n’a rien cassé", vague((a) => !a.crans && !a.grande)], ["vague-casse", 1, "Une vague de monstres a cassé quelque chose", vague((a) => a.crans && !a.grande)], ["grande-ombre", 1, "Un grand monstre est venu le dernier", vague((a) => a.grande)],
  ["complet", 1, "Tout est bâti", (c) => c.v.complet && il(c, c.v.complet) <= 30 && { v: { date: c.mots.dateDe(c.v.complet) }, temoin: c.v.complet }],
  ["seize", 1, "Les seize habitants sont là", (c) => { const l = Object.values(c.v.arrivees); return l.length === ARRIVEES.length && il(c, l.sort().at(-1)) <= 30 && { v: {}, temoin: null }; }],
  ["fete-crepes", 1, "Le concours de crêpes", vu(/^fete-crepes-/, 12)], ["fete-table", 1, "La grande table", vu(/^fete-table-/, 12)], ["fete-pommes", 1, "La fête des pommes", vu(/^fete-pommes-/, 12)], ["fete-soupe", 1, "La longue soupe", vu(/^fete-soupe-/, 12)], ["fete-lanternes", 1, "La nuit des lanternes", vu(/^fete-lanternes-/, 12)],
  ["printemps", 2, "Le printemps", vu(/^saison-printemps-/, 20)], ["ete", 2, "L’été", vu(/^saison-ete-/, 20)], ["automne", 2, "L’automne", vu(/^saison-automne-/, 20)], ["hiver", 2, "L’hiver", vu(/^saison-hiver-/, 20)],
  ["arbre", 1, "L’arbre de la place a une branche de plus", vu(/^arbre-1$/, 20)],
  ["an-village", 2, "Un an au village", (c) => c.age >= 365 && c.age <= 400 && { v: {}, temoin: null }],
  ...Object.keys(HABITANTS).filter((id) => id !== "isaure" && id !== "joren").map((id) => [`an-${id}`, 2, `Un an depuis l’arrivée : ${HABITANTS[id].nom}`, anniversaire(id)]),
];
export const SITUATIONS = Object.freeze(Object.fromEntries([...SPORT.map((x) => [true, ...x]), ...VILLAGE.map((x) => [false, ...x])].map(([sport, id, rang, titre, vraie]) => [id, { id, rang, titre, sport, vraie }])));

/** Rien ne se dit du sport quand la liste des séances n’est pas entière. */
export const vraie = (id, c, qui) => ((!SITUATIONS[id].sport || c.c.sur) && SITUATIONS[id].vraie(c, qui)) || null;
