/* Le français : la langue d'origine. Les textes sont dans ../lettres, ../textes-bilan.mjs, ../textes-souvenirs.mjs et ../textes-longs.mjs ; ici, ce qui les accorde.
   Chaque langue rend le même paquet : voir en/index.mjs et de/index.mjs. Pur. */
import { FETES, SAISONS, TEMPS_QUI_PASSE } from "../../progression/annee.mjs";
import { HABITANTS, MOMENTS } from "../../progression/habitants.mjs";
import { ACCES } from "../acces.mjs";
import { LETTRES, MOTS } from "../lettres/index.mjs";
import * as mots from "../mots.mjs";
import * as B from "../textes-bilan.mjs";
import * as L from "../textes-longs.mjs";
import * as S from "../textes-souvenirs.mjs";

const { deMois, enChiffres, enLettres, grand, nomDuJour, moisDe } = mots;
const parId = (l, f) => Object.fromEntries(l.map((x) => [x.id, f(x)]));

/* ---------------------------------------------------------------- le bilan */
const compteDe = (n) => `${enLettres(n)} ${n > 1 ? "séances" : "séance"}`;
const liste = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} et ${xs.at(-1)}`);
const le = (jour) => (jour.endsWith("-01") ? "le 1er" : `le ${Number(jour.slice(8))}`);
/** « un peu plus de huit heures » : juste, sans donner l'air d'un chronomètre. */
function duree(minutes) {
  if (minutes < 55) return `${enChiffres(minutes, 0)} minutes`;
  const h = Math.floor((minutes + 5) / 60), reste = minutes - h * 60, heures = (n) => `${enLettres(n)} ${n > 1 ? "heures" : "heure"}`;
  const plus = `un peu plus ${h === 1 ? "d’" : "de "}${heures(h)}`;
  return reste <= 5 ? heures(h) : reste < 25 ? plus : reste < 37 ? `${heures(h)} et demie` : reste < 45 ? `${plus} et demie` : `presque ${heures(h + 1)}`;
}
const fiche = (x) => B.SPORT[x] || B.GENRE[x];
const avec = ([a, nom]) => (a === "l’" ? `l’${nom}` : `${a} ${nom}`);
const du = ([a, nom]) => ({ la: "de la ", le: "du ", "l’": "de l’", les: "des " })[a] + nom;
const de = ([, nom]) => (/^[aeiouéâ]/.test(nom) ? `d’${nom}` : `de ${nom}`);

const bilan = {
  ...B, duree, liste,
  petit: (t) => t[0].toLowerCase() + t.slice(1),
  longueur: (famille, d) => (famille !== "natation" ? `${enChiffres(d, d < 20 ? 1 : 0)} km` : d < 5000 ? `${enChiffres(d, 0)} m` : `${enChiffres(d / 1000)} km`),
  jour: (jour) => ({ le: le(jour), Le: grand(le(jour)) }),
  ceJour: { le: "ce jour-là" },
  mois: (mois) => ({ mois, Mois: grand(mois), demois: deMois(mois) }),
  compte: (n) => ({ seances: compteDe(n), fois: `${enLettres(n)} fois` }),
  sport: (id, n) => { const f = fiche(id); return { v: f[2], en: f[3], du: du(f), seancesde: `${compteDe(n)} ${de(f)}` }; },
  /** La seule séance du mois. id : le sport, ou null. long : sa distance, écrite. temps : sa durée, écrite. */
  une: (id, long, temps) => ({ une: long ? `une ${B.PLUS_LONGUE[id]} de ${long}` : `une séance${id ? ` ${de(fiche(id))}` : ""}${temps ? ` de ${temps}`.replace("de une", "d’une").replace("de un ", "d’un ") : ""}` }),
  melange: (ids, autres) => ({ liste: liste([...ids.map((x) => du(fiche(x))), ...(autres ? ["d’autres sports"] : [])]), entre: liste([...ids.map((x) => avec(fiche(x))), ...(autres ? ["d’autres sports"] : [])]) }),
  plusDe: (n) => ({ plus: compteDe(n) }),
  plusLong: (id, long) => ({ plus: long, en: fiche(id)[3], En: grand(fiche(id)[3]) }),
  seuil: (famille, x) => ({ quoi: B.SEUIL[famille].replace("{x}", x) }),
  record: (famille) => ({ quoi: B.PLUS_LONGUE[famille] }),
  /** Un sport essayé (neuf) ou retrouvé. id : null quand on ne sait pas le nommer. */
  nouveau: (id, neuf) => ({ nom: id ? avec(fiche(id)) : neuf ? "un nouveau sport" : "un sport que tu connaissais déjà" }),
};

/* ---------------------------------------------------------------- les souvenirs */
const petite = (t) => t.replace(/^(Un|Une|Le|La|Les|L’|Il|On|Des|De|Quelqu’un|Quelques|Tout|Chacun|Cette) ?/, (x) => x.toLowerCase());
const souvenirs = {
  ...S,
  CAP: { pied: "à pied", velo: "à vélo" },
  SAISONS, FETES: parId(FETES, (f) => [f.nom, f.ans]), TEMPS_TEXTE: parId(TEMPS_QUI_PASSE, (t) => t.texte), MOMENT_TEXTE: parId(MOMENTS, (m) => m.texte),
  memeJour: (texte) => `Le même jour, ${texte}`,
  /** Ce que faisait le village ce jour-là, quand le titre est pris par le sport. avecTitre : la phrase seule ne dirait pas de quoi elle parle. */
  suite: (titre, phrase, avecTitre) => `Le même jour, ${avecTitre ? `${petite(titre)}. ${phrase}` : petite(phrase)}`,
  jourDe: (jour) => `Un ${nomDuJour(jour)} de ${moisDe(jour)}`.replace(/de (?=[ao])/, "d’"),
};

/* ---------------------------------------------------------------- le temps de construction */
/** a et b : la fourchette, en semaines ou en mois. */
function temps({ a, b, mois }) {
  const lettres = (n) => (mois && n === 1 ? "un" : enLettres(n)), nom = (n) => (mois ? "mois" : n > 1 ? "semaines" : "semaine");
  return a === b ? `Environ ${lettres(a)} ${nom(a)} à ton rythme` : `${grand(lettres(a))} à ${lettres(b)} ${nom(b)} à ton rythme`;
}

export default {
  code: "fr", mots, bilan, souvenirs, temps,
  lettres: parId(LETTRES, ({ texte, choix }) => ({ texte, choix })), arrivee: MOTS,
  longs: { VOIX: L.VOIX, premiere: L.PREMIERE, en: L.EN },
  registre: { metier: Object.fromEntries(Object.entries(HABITANTS).map(([id, h]) => [id, h.metier])), caractere: Object.fromEntries(Object.entries(HABITANTS).map(([id, h]) => [id, h.manie])), nine: "Nine arrive", depuis: (date) => `Au village depuis le ${date}` },
  acces: Object.fromEntries(Object.entries(ACCES).map(([id, a]) => [id, a.nom])),
};
