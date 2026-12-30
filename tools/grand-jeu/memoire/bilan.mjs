/* Le bilan du mois : une lettre d'Isaure, en deux petits paragraphes. Le premier dit ce que la personne a fait : le compte, le temps ou la distance, le sport qui
   revient, le moment fort, et une hausse quand elle est nette. Le second dit ce qui a changé au village, puis une petite chose du mois. Un mois sans séance reste
   doux : le premier paragraphe parle du mois, sans rien compter. Une baisse n'est jamais dite, une absence non plus. Pur. */
import { nombre } from "../economie/regles.mjs";
import { FETES } from "../progression/annee.mjs";
import { HABITANTS } from "../progression/habitants.mjs";
import { PRECISIONS, genreDe } from "../phrases/sports.mjs";
import { REGLES_DU_VILLAGE, VERSION } from "./regles.mjs";
import { chronique, distance } from "./chronique.mjs";
import { villageAu } from "./journal.mjs";
import { grand, remplir as poser, trous } from "./mots.mjs";
import { langue as parler } from "./langues/index.mjs";
import { DETAILS, GENRE, PLUS_LONGUE, RANG, SPORT } from "./textes-bilan.mjs";

export const MOTS_AU_PLUS = 105;
const numeroDe = (mois) => Number(mois.slice(0, 4)) * 12 + Number(mois.slice(5, 7)) - 1;
const avantDe = (mois) => { const n = numeroDe(mois) - 1; return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`; };
const FORCE = ["premiere", "retour", "seuil", "compte", "plus-loin", "plus-haut", "plus-lourd", "nouveau-sport", "sport-retrouve"];
const tour = (liste, k) => liste[((k % liste.length) + liste.length) % liste.length];
/** Un texte rempli. propre : ce que la langue retouche ensuite (en allemand, « am 15.. » ne garde qu'un point). */
const remplir = (T, t, v) => (T.propre || String)(poser(t, v));
/** Le k-ième texte. S'il est double et qu'une valeur manque au premier, le second. null : il manque quelque chose. */
const pret = (T, liste, k, v) => { const t = [tour(liste, k)].flat().find((x) => trous(x).every((y) => v[y])); return t ? remplir(T, t, v) : null; };
export const duree = (minutes, langue) => parler(langue).bilan.duree(minutes);
/** Un sport par son nom. null : on en parle sans le nommer. */
function nomDe(s) {
  if (s.plusieurs) return null;
  if (["course", "marche", "velo", "natation"].includes(s.famille)) return s.famille;
  if (SPORT[s.sport]) return s.sport;
  const g = genreDe(s.sport);
  return g === "yoga" ? (PRECISIONS.yoga(s.sport) ? "yoga" : null) : ["muscu", "corps", "danse", "grimpe"].includes(g) || GENRE[g] ? g : null;
}
const somme = (l, f) => (l.length && l.every((s) => f(s)) ? l.reduce((t, s) => t + f(s), 0) : null);

/** Un mois de séances, rangé par sport, du plus fréquent au moins fréquent. */
function mesure(faites) {
  const par = new Map();
  for (const s of faites) { const x = nomDe(s) || "autre"; par.set(x, [...(par.get(x) || []), s]); }
  const rang = [...par].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1)), noms = rang.filter(([x]) => x !== "autre"), [premier] = noms;
  return { n: faites.length, rang, noms, premier: premier && { id: premier[0], n: premier[1].length, distance: PLUS_LONGUE[premier[0]] ? somme(premier[1], distance) : null, seances: premier[1] }, minutes: somme(faites, (s) => s.minutes) };
}

function ouvrir(x, k, mois, T) {
  const p = x.premier, v = { ...T.mois(mois), ...T.compte(x.n), duree: x.minutes && T.duree(x.minutes), ...(p && { ...T.sport(p.id, x.n), total: p.distance && T.longueur(p.id, p.distance) }) };
  if (x.n === 1) {
    const s = x.rang[0][1][0], d = p?.distance;
    return pret(T, T.UNE, k, { ...v, ...T.jour(s.jour), ...T.une(p?.id || null, d && T.longueur(p.id, d), s.minutes && T.duree(s.minutes)) });
  }
  if (x.rang.length === 1 && p) { v.total ||= v.duree; return pret(T, v.v ? T.SEUL : T.SEUL_NOM, k, v) || pret(T, T.SIMPLE, k, v); }
  if (!p) return pret(T, T.SIMPLE, k, v);
  if (p.n * 2 > x.n && p.n > 1) return pret(T, T.SURTOUT, k, v) || pret(T, T.SIMPLE, k, v);
  const noms = x.noms.slice(0, x.rang.length > 5 ? 4 : 5).map(([id]) => id), autres = x.rang.length > noms.length;
  if (noms.length + autres < 2) return pret(T, T.SIMPLE, k, v);
  Object.assign(v, T.melange(noms, autres));
  return pret(T, T.PARTAGE, k, v) || pret(T, T.SIMPLE, k, v);
}

/** Une hausse nette : un quart de plus, avec assez de séances des deux côtés. Sinon null, et rien ne se dit. */
function hausse(x, y, T) {
  if (x.n < 4 || y.n < 4) return null;
  const p = x.premier, q = y.premier;
  if (p?.distance && q?.id === p.id && q.distance && p.n >= 3 && q.n >= 3 && p.distance >= q.distance * 1.25) return T.plusLong(p.id, T.longueur(p.id, Math.round(p.distance) - Math.round(q.distance)));
  return x.n >= y.n * 1.25 && x.n - y.n >= 2 ? T.plusDe(x.n - y.n) : null;
}

function fort(j, k, L) {
  const T = L.bilan, v = T.jour(j.jour), famille = j.famille || j.seance?.famille;
  if (j.type === "seuil") Object.assign(v, T.seuil(famille, L.mots.enChiffres(j.seuil, 0)));
  if (j.type === "compte") v.rang = T.RANG[j.combien];
  if (j.type === "plus-loin") Object.assign(v, T.record(famille), { valeur: T.longueur(famille, j.distance) });
  if (j.type === "plus-lourd") v.valeur = `${L.mots.enChiffres(j.charge)} kg`;
  if (j.type === "plus-haut") v.valeur = `${L.mots.enChiffres(j.denivele, 0)} m`;
  if (j.type === "nouveau-sport" || j.type === "sport-retrouve") Object.assign(v, T.nouveau(nomDe(j.seance), j.type === "nouveau-sport"));
  return pret(T, T.FORT[j.type], k, v);
}
/** Sans grand jour, la plus longue sortie du mois, si elle se détache des autres. */
function plusLongue(x, k, T) {
  const p = x.premier;
  if (x.n < 3 || !p || p.n < 2) return null;
  const loin = Boolean(p.distance), f = loin ? distance : (s) => s.minutes, l = [...p.seances].sort((a, b) => f(b) - f(a));
  if (!f(l[0]) || !l.every(f) || !(f(l[0]) >= f(l[1]) * 1.05) || (!loin && x.rang.length > 1)) return null;
  return remplir(T, tour(loin ? T.FORT.sortie : T.FORT.seance, k), { ...T.sport(p.id, x.n), ...T.jour(l[0].jour), valeur: loin ? T.longueur(p.id, f(l[0])) : T.duree(f(l[0])) });
}

/** Ce qui a changé au village, dans l'ordre où c'est arrivé. Deux choses au plus, les plus grandes d'abord. */
function changements(v, mois, k, an, T) {
  const ici = (x) => x.jour.startsWith(mois), out = [], dire = (poids, jour, texte, o = {}) => out.push({ poids, jour, texte, o });
  if (v.complet?.startsWith(mois)) dire(0, v.complet, T.COMPLET);
  const venus = Object.entries(v.arrivees).filter(([id, d]) => d.startsWith(mois) && T.ARRIVE[id]);
  const noms = Object.entries(v.arrivees).filter(([id, d]) => d.startsWith(mois) && id !== "isaure").map(([id]) => HABITANTS[id].nom);
  if (venus.length > 1) dire(1, venus.at(-1)[1], tour(T.ENSEMBLE, k), { noms: T.liste(noms) }); else if (venus.length) dire(1, venus[0][1], T.ARRIVE[venus[0][0]]);
  const finis = v.finis.filter(ici).sort((a, b) => (a.niveau === 1 ? 0 : 1) - (b.niveau === 1 ? 0 : 1) || (a.jour < b.jour ? 1 : -1)), [b] = finis;
  if (b && !v.complet?.startsWith(mois)) dire(2, b.jour, T.BATI[b.id][b.niveau - 1]);
  const [fete] = Object.entries(v.changes).filter(([id, d]) => id.startsWith("fete-") && d.startsWith(mois)).map(([id, d]) => [id.split("-")[1], d]);
  if (fete && FETES.some((f) => f.id === fete[0])) dire(3, fete[1], tour(T.FETE[fete[0]], an));
  // Une vague de monstres vient chaque semaine : seules les marquantes se racontent.
  const vague = v.attaques.filter((x) => ici(x) && x.marquante).at(-1), sorte = (x) => (x.grande ? "GRANDE" : x.crans ? "CASSE" : "TIENT");
  if (vague) dire(4, vague.jour, tour(T[sorte(vague)], v.attaques.filter((x) => x.marquante && x.jour < vague.jour && sorte(x) === sorte(vague)).length));
  return out.sort((a, c) => a.poids - c.poids).slice(0, 2).sort((a, c) => nombre(a.jour) - nombre(c.jour)).map((x, i, l) => remplir(T, x.texte, { ...(i && l[0].jour === x.jour && /\{le\}/i.test(l[0].texte) ? T.ceJour : T.jour(x.jour)), ...x.o }));
}

/**
 * @param {object} o  village, seances, complet : comme lettreDuJour() de choisir.mjs. mois : « 2027-03 », un mois fini. langue : « fr », « en » ou « de ».
 * @returns {{ id: string, qui: "isaure", mois: string, texte: string, paragraphes: string[], regles: object } | null}  texte : les deux paragraphes, séparés par une ligne vide. null : le village n'existait pas encore.
 */
export function bilan({ village, seances, complet, mois, langue }) {
  if (mois < village.ouvert.slice(0, 7)) return null;
  const fin = `${mois}-${new Date(Date.UTC(Number(mois.slice(0, 4)), Number(mois.slice(5, 7)), 0)).getUTCDate()}`, v = villageAu(village, fin), c = chronique(seances, { jour: fin, complet });
  const k = numeroDe(mois) - numeroDe(village.ouvert), an = Math.floor(k / 12), m = Number(mois.slice(5, 7)) - 1, du = (q) => c.sur ? c.seances.filter((s) => s.jour.startsWith(q)) : [], x = mesure(du(mois));
  const la = (l) => (Array.isArray(l) ? l.slice(1).every((q) => v.arrivees[q]) : true), details = [0, 1].map((i) => (an * 2 + i) % 6).filter((i) => la(DETAILS[m][i]));
  /** place : reste-t-il de la place pour la petite chose du mois ? On le mesure en français, pour que la même lettre dise la même chose dans toutes les langues. */
  const composer = (L, place) => {
    const T = L.bilan, nom = L.mots.moisDe(fin), sport = [], ici = [], neuf = changements(v, mois, k, an, T), reserve = [...details], detail = () => [T.DETAILS[m][reserve.shift()]].flat()[0];
    if (x.n) {
      sport.push(ouvrir(x, k, nom, T));
      const avant = avantDe(mois), y = mesure(du(avant)), plus = avant > village.ouvert.slice(0, 7) && hausse(x, y, T);
      if (plus && !hausse(y, mesure(du(avantDe(avant))), T)) sport.push(remplir(T, tour(plus.en && x.rang.length > 1 ? T.ECART_LOIN : T.ECART, k), { ...plus, avant: L.mots.moisDe(`${avant}-01`) }));
      const [j] = c.jalons.filter((q) => q.jour.startsWith(mois) && FORCE.includes(q.type) && (q.type !== "retour" || q.pause >= 21) && (q.type !== "compte" || RANG[q.combien]) && !(x.n === 1 && q.type.startsWith("plus")) && !(q.type === "plus-loin" && c.seances.some((s) => s.famille === q.famille && s.debut > q.seance.debut && distance(s) >= q.distance))).sort((a, b) => FORCE.indexOf(a.type) - FORCE.indexOf(b.type) || b.n - a.n);
      const moment = j ? fort(j, c.jalons.filter((q) => q.type === j.type && q.n < j.n).length, L) : plusLongue(x, k, T);
      if (moment) sport.push(moment);
    } else sport.push(remplir(T, tour(neuf.length ? T.DOUX : [...T.DOUX.slice(0, 5), ...T.CALME, ...T.DOUX.slice(5)], k), T.mois(nom)), grand(detail()));

    ici.push(...neuf);
    const large = place ?? [...sport, ...ici].join(" ").split(/\s+/).length < MOTS_AU_PLUS - 25;
    // La petite chose du mois : la seule touche d'humour. Elle cède la place quand il y a déjà beaucoup à dire.
    if (reserve.length && (ici.length < 2 || (x.n && large))) ici.push(detail());
    if (!neuf.length) ici.push(T.petit(tour(T.APRES[m], an)));
    return { large, paragraphes: [sport.join(" "), `${tour(x.n ? T.OUVRE : T.OUVRE_DOUX, k)}${ici.map((t, i) => (i ? grand(t) : t)).join(" ")}`] };
  };
  const L = parler(langue), { large, paragraphes: francais } = composer(parler("fr")), paragraphes = L.code === "fr" ? francais : composer(L, large).paragraphes;
  return { id: `bilan/${mois}`, qui: "isaure", mois, texte: paragraphes.join("\n\n"), paragraphes, regles: { village: REGLES_DU_VILLAGE, memoire: VERSION } };
}
