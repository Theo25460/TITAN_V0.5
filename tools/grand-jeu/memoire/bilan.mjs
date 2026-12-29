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
import { deMois, enChiffres, enLettres, grand, moisDe, remplir, trous } from "./mots.mjs";
import * as T from "./textes-bilan.mjs";

export const MOTS_AU_PLUS = 105;
const petit = (t) => t[0].toLowerCase() + t.slice(1);
const numeroDe = (mois) => Number(mois.slice(0, 4)) * 12 + Number(mois.slice(5, 7)) - 1;
const avantDe = (mois) => { const n = numeroDe(mois) - 1; return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`; };
const FORCE = ["premiere", "retour", "seuil", "compte", "plus-loin", "plus-haut", "plus-lourd", "nouveau-sport", "sport-retrouve"];
const tour = (liste, k) => liste[((k % liste.length) + liste.length) % liste.length];
/** Le k-ième texte. S'il est double et qu'une valeur manque au premier, le second. null : il manque quelque chose. */
const pret = (liste, k, v) => { const t = [tour(liste, k)].flat().find((x) => trous(x).every((y) => v[y])); return t ? remplir(t, v) : null; };
const le = (jour) => (jour.endsWith("-01") ? "le 1er" : `le ${Number(jour.slice(8))}`);
const liste = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} et ${xs.at(-1)}`);
const compteDe = (n) => `${enLettres(n)} ${n > 1 ? "séances" : "séance"}`;

/** « un peu plus de huit heures » : juste, sans donner l'air d'un chronomètre. */
export function duree(minutes) {
  if (minutes < 55) return `${enChiffres(minutes, 0)} minutes`;
  const h = Math.floor((minutes + 5) / 60), reste = minutes - h * 60, heures = (n) => `${enLettres(n)} ${n > 1 ? "heures" : "heure"}`;
  const plus = `un peu plus ${h === 1 ? "d’" : "de "}${heures(h)}`;
  return reste <= 5 ? heures(h) : reste < 25 ? plus : reste < 37 ? `${heures(h)} et demie` : reste < 45 ? `${plus} et demie` : `presque ${heures(h + 1)}`;
}
const longueur = (famille, d) => (famille !== "natation" ? `${enChiffres(d, d < 20 ? 1 : 0)} km` : d < 5000 ? `${enChiffres(d, 0)} m` : `${enChiffres(d / 1000)} km`);
/** Un sport par son nom. null : on en parle sans le nommer. */
function nomDe(s) {
  if (s.plusieurs) return null;
  if (["course", "marche", "velo", "natation"].includes(s.famille)) return s.famille;
  if (T.SPORT[s.sport]) return s.sport;
  const g = genreDe(s.sport);
  return g === "yoga" ? (PRECISIONS.yoga(s.sport) ? "yoga" : null) : ["muscu", "corps", "danse", "grimpe"].includes(g) || T.GENRE[g] ? g : null;
}
const fiche = (x) => T.SPORT[x] || T.GENRE[x];
const avec = ([a, nom]) => (a === "l’" ? `l’${nom}` : `${a} ${nom}`);
const du = ([a, nom]) => ({ la: "de la ", le: "du ", "l’": "de l’", les: "des " })[a] + nom;
const de = ([, nom]) => (/^[aeiouéâ]/.test(nom) ? `d’${nom}` : `de ${nom}`);
const somme = (l, f) => (l.length && l.every((s) => f(s)) ? l.reduce((t, s) => t + f(s), 0) : null);

/** Un mois de séances, rangé par sport, du plus fréquent au moins fréquent. */
function mesure(faites) {
  const par = new Map();
  for (const s of faites) { const x = nomDe(s) || "autre"; par.set(x, [...(par.get(x) || []), s]); }
  const rang = [...par].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1)), noms = rang.filter(([x]) => x !== "autre"), [premier] = noms;
  return { n: faites.length, rang, noms, premier: premier && { id: premier[0], n: premier[1].length, distance: T.PLUS_LONGUE[premier[0]] ? somme(premier[1], distance) : null, seances: premier[1] }, minutes: somme(faites, (s) => s.minutes) };
}

function ouvrir(x, k, mois) {
  const v = { mois, demois: deMois(mois), seances: compteDe(x.n), fois: `${enLettres(x.n)} fois`, duree: x.minutes && duree(x.minutes) }, p = x.premier, f = p && fiche(p.id);
  v.Mois = grand(mois);
  if (p) Object.assign(v, { v: f[2], en: f[3], du: du(f), seancesde: `${compteDe(x.n)} ${de(f)}`, total: p.distance && longueur(p.id, p.distance) });
  if (x.n === 1) {
    const s = x.rang[0][1][0], d = p?.distance;
    v.le = le(s.jour); v.Le = grand(v.le);
    v.une = d ? `une ${T.PLUS_LONGUE[p.id]} de ${longueur(p.id, d)}` : `une séance${p ? ` ${de(f)}` : ""}${s.minutes ? ` de ${duree(s.minutes)}`.replace("de une", "d’une").replace("de un ", "d’un ") : ""}`;
    return pret(T.UNE, k, v);
  }
  if (x.rang.length === 1 && p) { v.total ||= v.duree; return pret(f[2] ? T.SEUL : T.SEUL_NOM, k, v) || pret(T.SIMPLE, k, v); }
  if (!p) return pret(T.SIMPLE, k, v);
  if (p.n * 2 > x.n && p.n > 1) return pret(T.SURTOUT, k, v) || pret(T.SIMPLE, k, v);
  const noms = x.noms.slice(0, x.rang.length > 5 ? 4 : 5).map(([id]) => fiche(id)), autres = x.rang.length > noms.length;
  if (noms.length + autres < 2) return pret(T.SIMPLE, k, v);
  v.liste = liste([...noms.map(du), ...(autres ? ["d’autres sports"] : [])]); v.entre = liste([...noms.map(avec), ...(autres ? ["d’autres sports"] : [])]);
  return pret(T.PARTAGE, k, v) || pret(T.SIMPLE, k, v);
}

/** Une hausse nette : un quart de plus, avec assez de séances des deux côtés. Sinon null, et rien ne se dit. */
function hausse(x, y) {
  if (x.n < 4 || y.n < 4) return null;
  const p = x.premier, q = y.premier;
  if (p?.distance && q?.id === p.id && q.distance && p.n >= 3 && q.n >= 3 && p.distance >= q.distance * 1.25) return { plus: longueur(p.id, Math.round(p.distance) - Math.round(q.distance)), en: fiche(p.id)[3], En: grand(fiche(p.id)[3]) };
  return x.n >= y.n * 1.25 && x.n - y.n >= 2 ? { plus: compteDe(x.n - y.n) } : null;
}

function fort(j, k) {
  const v = { le: le(j.jour), Le: grand(le(j.jour)) }, famille = j.famille || j.seance?.famille;
  if (j.type === "seuil") v.quoi = T.SEUIL[famille].replace("{x}", enChiffres(j.seuil, 0));
  if (j.type === "compte") v.rang = T.RANG[j.combien];
  if (j.type === "plus-loin") Object.assign(v, { quoi: T.PLUS_LONGUE[famille], valeur: longueur(famille, j.distance) });
  if (j.type === "plus-lourd") v.valeur = `${enChiffres(j.charge)} kg`;
  if (j.type === "plus-haut") v.valeur = `${enChiffres(j.denivele, 0)} m`;
  if (j.type === "nouveau-sport" || j.type === "sport-retrouve") { const id = nomDe(j.seance); v.nom = id ? avec(fiche(id)) : j.type === "nouveau-sport" ? "un nouveau sport" : "un sport que tu connaissais déjà"; }
  return pret(T.FORT[j.type], k, v);
}
/** Sans grand jour, la plus longue sortie du mois, si elle se détache des autres. */
function plusLongue(x, k) {
  const p = x.premier;
  if (x.n < 3 || !p || p.n < 2) return null;
  const loin = Boolean(p.distance), f = loin ? distance : (s) => s.minutes, l = [...p.seances].sort((a, b) => f(b) - f(a));
  if (!f(l[0]) || !l.every(f) || !(f(l[0]) >= f(l[1]) * 1.05) || (!loin && x.rang.length > 1)) return null;
  return remplir(tour(loin ? T.FORT.sortie : T.FORT.seance, k), { le: le(l[0].jour), Le: grand(le(l[0].jour)), valeur: loin ? longueur(p.id, f(l[0])) : duree(f(l[0])), en: fiche(p.id)[3] });
}

/** Ce qui a changé au village, dans l'ordre où c'est arrivé. Deux choses au plus, les plus grandes d'abord. */
function changements(v, mois, k, an) {
  const ici = (x) => x.jour.startsWith(mois), out = [], dire = (poids, jour, texte, o = {}) => out.push({ poids, jour, texte, o });
  if (v.complet?.startsWith(mois)) dire(0, v.complet, T.COMPLET);
  const venus = Object.entries(v.arrivees).filter(([id, d]) => d.startsWith(mois) && T.ARRIVE[id]);
  const noms = Object.entries(v.arrivees).filter(([id, d]) => d.startsWith(mois) && id !== "isaure").map(([id]) => HABITANTS[id].nom);
  if (venus.length > 1) dire(1, venus.at(-1)[1], tour(T.ENSEMBLE, k), { noms: liste(noms) }); else if (venus.length) dire(1, venus[0][1], T.ARRIVE[venus[0][0]]);
  const finis = v.finis.filter(ici).sort((a, b) => (a.niveau === 1 ? 0 : 1) - (b.niveau === 1 ? 0 : 1) || (a.jour < b.jour ? 1 : -1)), [b] = finis;
  if (b && !v.complet?.startsWith(mois)) dire(2, b.jour, T.BATI[b.id][b.niveau - 1]);
  const [fete] = Object.entries(v.changes).filter(([id, d]) => id.startsWith("fete-") && d.startsWith(mois)).map(([id, d]) => [id.split("-")[1], d]);
  if (fete && FETES.some((f) => f.id === fete[0])) dire(3, fete[1], tour(T.FETE[fete[0]], an));
  // Une vague d'ombres vient chaque semaine : seules les marquantes se racontent.
  const vague = v.attaques.filter((x) => ici(x) && x.marquante).at(-1), sorte = (x) => (x.geant ? "GRANDE" : x.crans ? "CASSE" : "TIENT");
  if (vague) dire(4, vague.jour, tour(T[sorte(vague)], v.attaques.filter((x) => x.marquante && x.jour < vague.jour && sorte(x) === sorte(vague)).length));
  return out.sort((a, c) => a.poids - c.poids).slice(0, 2).sort((a, c) => nombre(a.jour) - nombre(c.jour)).map((x, i, l) => remplir(x.texte, { le: i && l[0].jour === x.jour && l[0].texte.includes("{le}") ? "ce jour-là" : le(x.jour), ...x.o }));
}

/**
 * @param {object} o  village, seances, complet : comme lettreDuJour() de choisir.mjs. mois : « 2027-03 », un mois fini.
 * @returns {{ id: string, qui: "isaure", mois: string, texte: string, paragraphes: string[], regles: object } | null}  texte : les deux paragraphes, séparés par une ligne vide. null : le village n'existait pas encore.
 */
export function bilan({ village, seances, complet, mois }) {
  if (mois < village.ouvert.slice(0, 7)) return null;
  const fin = `${mois}-${new Date(Date.UTC(Number(mois.slice(0, 4)), Number(mois.slice(5, 7)), 0)).getUTCDate()}`, v = villageAu(village, fin), c = chronique(seances, { jour: fin, complet });
  const k = numeroDe(mois) - numeroDe(village.ouvert), an = Math.floor(k / 12), m = Number(mois.slice(5, 7)) - 1, nom = moisDe(fin), du = (q) => c.sur ? c.seances.filter((s) => s.jour.startsWith(q)) : [];
  const x = mesure(du(mois)), sport = [], ici = [], neuf = changements(v, mois, k, an);
  const la = (l) => (Array.isArray(l) ? l.slice(1).every((q) => v.arrivees[q]) : true), reserve = [0, 1].map((i) => T.DETAILS[m][(an * 2 + i) % 6]).filter(la).map((l) => (Array.isArray(l) ? l[0] : l)), detail = () => reserve.shift();

  if (x.n) {
    sport.push(ouvrir(x, k, nom));
    const avant = avantDe(mois), y = mesure(du(avant)), plus = avant > village.ouvert.slice(0, 7) && hausse(x, y);
    if (plus && !hausse(y, mesure(du(avantDe(avant))))) sport.push(remplir(tour(plus.en && x.rang.length > 1 ? T.ECART_LOIN : T.ECART, k), { ...plus, avant: moisDe(`${avant}-01`) }));
    const [j] = c.jalons.filter((q) => q.jour.startsWith(mois) && FORCE.includes(q.type) && (q.type !== "retour" || q.pause >= 21) && (q.type !== "compte" || T.RANG[q.combien]) && !(x.n === 1 && q.type.startsWith("plus")) && !(q.type === "plus-loin" && c.seances.some((s) => s.famille === q.famille && s.debut > q.seance.debut && distance(s) >= q.distance))).sort((a, b) => FORCE.indexOf(a.type) - FORCE.indexOf(b.type) || b.n - a.n);
    const moment = j ? fort(j, c.jalons.filter((q) => q.type === j.type && q.n < j.n).length) : plusLongue(x, k);
    if (moment) sport.push(moment);
  } else sport.push(remplir(tour(neuf.length ? T.DOUX : [...T.DOUX.slice(0, 5), ...T.CALME, ...T.DOUX.slice(5)], k), { mois: nom, Mois: grand(nom), demois: deMois(nom) }), grand(detail()));

  ici.push(...neuf);
  const mots = () => [...sport, ...ici].join(" ").split(/\s+/).length;
  // La petite chose du mois : la seule touche d'humour. Elle cède la place quand il y a déjà beaucoup à dire.
  if (reserve.length && (ici.length < 2 || (x.n && mots() < MOTS_AU_PLUS - 25))) ici.push(detail());
  if (!neuf.length) ici.push(petit(tour(T.APRES[m], an)));
  const second = `${tour(x.n ? T.OUVRE : T.OUVRE_DOUX, k)}${ici.map((t, i) => (i ? grand(t) : t)).join(" ")}`;
  const paragraphes = [sport.join(" "), second];
  return { id: `bilan/${mois}`, qui: "isaure", mois, texte: paragraphes.join("\n\n"), paragraphes, regles: { village: REGLES_DU_VILLAGE, memoire: VERSION } };
}
