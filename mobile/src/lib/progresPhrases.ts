/* Ce que Progrès écrit à partir du module commun : la phrase d'une courbe, ses repères, ses valeurs, dans la langue de l'application.
   Même logique que le site (js/app/progres.js). Aucun calcul ici. */
import { Format, Questions, Sports } from "../core";
import { exerciseLabel } from "../core/session";
import type { Barres, Comparaison, Faits, Ligne, Pas, Repere, RepereDit, RepereMatchs, Reponse, Resultat, Tendance } from "../core/reponses";
import { formatDate, getLocale, hasMessage, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import { direCondition, nommerChamps, R, suite } from "./repereNoms";
import { shortSport } from "./repeat";
import type { Mark } from "../ui/Charts";
import { effortName } from "../ui/Controls";

// i18n-dynamic: "progres."
const T = (cle: string, v?: Record<string, string | number>) => t(`progres.${cle}` as MessageKey, v);

/* ---------- Écrire une valeur ---------- */
const minSec = (min: number) => { const s = Math.round(min * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const VALEUR: Record<string, (v: number) => string> = {
  km: (v) => `${Format.number(v, 1)} km`,
  m: (v) => `${Format.number(v)} m`,
  min: (v) => (v > 0 ? Format.duration(v) : t("progres.zeroMinute")),
  kg: (v) => Format.weight(v),
  reps: (v) => t("progres.repetitions", { n: Format.number(v) }),
  "min/km": (v) => `${minSec(v)} /km`,
  "min/100 m": (v) => `${minSec(v)} /100 m`,
  "km/h": (v) => `${Format.number(v, 1)} km/h`,
  sur10: (v) => t("ui.effort.value", { n: Format.number(v), name: effortName(v) }),
  seances: (v) => t("common.sessions", { count: v }),
  series: (v) => t("progres.series", { count: v }),
  charge: (v) => t("progres.charge10", { n: Format.number(v) }),
  "min/500 m": (v) => `${minSec(v)} /500 m`,
  // F6 : les mesures propres à chaque sport.
  ...Object.fromEntries(["coups", "lancers", "points", "cibles", "sauts", "%", "W", "m/min", "s", "chrono", "metres"].map((u) => [u, (v: number) => Format.recordValue(u, v)])),
};
export const ecrireValeur = (mesure: string, v: number): string => (VALEUR[mesure] ?? ((x: number) => Format.number(x)))(v);

/** « 18 km, contre 13 » : l'unité ne se répète pas. Une durée garde les siennes. */
const UNITES = "\\/km|\\/100 m|\\/500 m|km\\/h|m\\/min|km|m|kg|t|W|%|reps|Wdh\\.|coups|lancers|points|cibles|sauts|strokes|throws|hits|jumps|Schläge|Würfe|Punkte|Treffer|Sprünge";
const FIN = new RegExp(` (${UNITES})$`), SECONDES = /^\d+(?:[.,]\d+)?( s)$/;
export const sansRepeter = (avant: string, recent: string) => {
  const u = FIN.exec(recent)?.[0] ?? SECONDES.exec(recent)?.[1];
  return u && avant.endsWith(u) ? avant.slice(0, -u.length) : avant;
};
export const minuscule = (nom: string) => (/^[A-ZÀ-Ý]{2}/.test(nom) ? nom : nom.charAt(0).toLocaleLowerCase() + nom.slice(1));
/** « de course », « d’escalade », « of running », « Laufen » : ce qui suit une quantité. */
export function deNom(nom: string): string {
  if (getLocale() === "de") return nom;
  if (getLocale() === "en") return `of ${minuscule(nom)}`;
  // Le y de yoga et le h de handball ne s'élident pas ; un seul sport a un h muet.
  return /^(?:[aeiouâéèêîôûœ]|halt)/i.test(nom) ? `d’${minuscule(nom)}` : `de ${minuscule(nom)}`;
}
/** La même suite, précédée d'une espace ; vide sans sport. */
export const deSport = (sport: string | null): string => (sport ? ` ${deNom(Sports.label(sport))}` : "");
/** « Course », « Muscu » : le nom court d'une rangée ou d'une phrase, comme sur le site. Deux sports au même nom court gardent leur nom entier. */
export const nomsCourts = (sports: string[]): string[] => { const noms = sports.map(shortSport); return noms.map((nom, k) => (noms.indexOf(nom) === noms.lastIndexOf(nom) ? nom : Sports.label(sports[k]!))); };
export const nomSport = (sport: string | null) => (sport ? Sports.label(sport) : t("progres.tousSports"));

/* ---------- La phrase d'une courbe ---------- */
const VERBES: Record<string, string> = { running: "cours", trail: "cours", cycling: "roules", walking: "marches", hiking: "marches" };
function verbe(r: Barres, f: Faits) {
  if (r.mesure === "kg") return T("verbes.souleves");
  if (r.id !== "volume" || !f.sport) return T("verbes.bouges");
  return T(`verbes.${VERBES[f.sport] ?? (f.forme === "swim" ? "nages" : f.famille === "endurance" && Sports.profileOf(f.sport) === "cycling" ? "roules" : "bouges")}`);
}
function comparer(tendance: NonNullable<Tendance>, ecrit: (v: number, texte?: string | null) => string) {
  const recent = ecrit(tendance.recent, tendance.recentTexte);
  return { recent, avant: sansRepeter(ecrit(tendance.avant, tendance.avantTexte), recent) };
}

/** Deux nombres qui s'écrivent pareil ne sont ni une hausse ni une baisse. */
const sensDit = (x: NonNullable<Tendance>, ecrit: (v: number, texte?: string | null) => string) => (ecrit(x.recent, x.recentTexte) === ecrit(x.avant, x.avantTexte) ? "pareil" : x.sens);
/** La moyenne sous la grande crête. */
export const moyenneDite = (minutes: number) => T("moyenneCourte", { valeur: ecrireValeur("min", minutes) });
/** Une moyenne attend une première semaine (ou un mois, ou une année) entière. D'ici là, le total de celle en cours. */
const moyenneOuTotal = (r: Barres, pas: Pas) => (r.moyenne === null ? T(`enCours.${pas}`, { valeur: ecrireValeur(r.mesure, r.valeurs.at(-1) ?? 0) }) : T("moyenne", { valeur: ecrireValeur(r.mesure, r.moyenne), par: T(`par.${pas}`) }));

/** Le temps estimé d'une somme, sous elle ; rien quand toutes les durées sont notées. */
export const phraseEstimees = (minutes: number) => (minutes ? t("progres.estimees", { duree: ecrireValeur("min", minutes) }) : "");

/* ---------- F6 : le repère du sport ---------- */
const GENRES: Resultat[] = ["gagne", "nul", "perdu"];
const compteDe = (c: Record<Resultat, number>) => GENRES.filter((g) => c[g]).map((g) => R(`matchs.${g}`, { count: c[g] })).join(", ");
const phrases = (...xs: string[]) => xs.filter(Boolean).join(" ");
/** Ce que mesure la réponse, et dans quelles conditions : « Coups, 18 trous. » */
function mesureDuRepere(x: Repere): string {
  const nom = R(`mesures.${x.mesure}`), tete = x.nom ? R("avecNom", { nom: exerciseLabel(x.nom), mesure: suite(nom) }) : nom;
  return `${[tete, ...x.conditions.map(direCondition)].join(", ")}.`;
}
/** La réponse de js/core/repere.js en mots, comme sur le site. null : rien à dire. */
export function direRepere(x: Repere | RepereMatchs | { etat: "absent" }, sport: string): { titre: string; detail: string } | null {
  if (x.etat === "absent") return null;
  if (x.etat === "sans") return hasMessage(`progres.repere.sans.${x.raison}`) ? { titre: R("sans.titre"), detail: R(`sans.${x.raison}`) } : null;
  const prudence = x.prudence.map((p) => R(`prudence.${p}`)), noter = x.manque?.champs.length ? R("noter", { champs: nommerChamps(x.manque.champs, sport) }) : "";
  if (noter && !x.n) return { titre: R("comparer"), detail: noter };
  if ("derniers" in x) {
    const n = x.derniers.length;
    // Moins de victoires : les deux comptes, l'un sous l'autre, sans verdict.
    if (!x.avant || x.etat === "baisse") return { titre: R("matchs.manque", { count: n, compte: compteDe(x.compte) }), detail: x.avant ? phrases(R("matchs.avant", { n: GENRES.reduce((s, g) => s + x.avant![g], 0), compte: compteDe(x.avant) }), ...prudence) : R("matchs.encore", { count: x.manque?.n ?? 0 }) };
    return { titre: R(`matchs.${x.etat}`, { recent: R("matchs.gagne", { count: x.compte.gagne }), avant: x.avant.gagne, sur: n }), detail: phrases(...prudence) };
  }
  if (x.etat === "manque") return { titre: R("encore", { count: x.manque?.n ?? 0 }), detail: phrases(mesureDuRepere(x), x.n ? R("deja", { count: x.n }) : "", noter) };
  const recent = x.recentTexte || ecrireValeur(x.unite, x.recent), avant = x.avantTexte || ecrireValeur(x.unite, x.avant);
  return { titre: R(recent === avant ? "stable" : x.etat, { recent, avant: sansRepeter(avant, recent) }), detail: phrases(mesureDuRepere(x), R("seances", { k: x.k }), ...prudence) };
}
const estRepere = (r: Reponse): r is RepereDit => r.id === "repere";

/** La réponse, et la mesure dont elle parle quand la phrase ne suffit pas. */
export function phrase(r: Reponse, f: Faits): { titre: string; detail: string } {
  if (estRepere(r)) return direRepere(r.repere, f.sport ?? "") ?? { titre: "", detail: "" };
  const par = T(`par.${f.pas}`);
  if (r.forme === "barres") {
    const ecrit = (v: number, texte?: string | null) => texte || ecrireValeur(r.mesure, v);
    if (r.tendance) return { titre: T(sensDit(r.tendance, ecrit), { verbe: verbe(r, f), par, ...comparer(r.tendance, ecrit) }), detail: "" };
    return { titre: moyenneOuTotal(r, f.pas), detail: "" };
  }
  if (r.forme === "crete") return { titre: T("regularite", { actives: r.actives, unites: unite(r.pas, getLocale() === "de" ? r.sur : r.actives), sur: r.sur }), detail: "" };
  if (r.forme === "parts") return { titre: T("tempsParSport", { nom: nomsCourts(r.parts.map((p) => p.sport))[0]!, part: Math.round((r.parts[0].minutes / r.total) * 100) }), detail: "" };
  if (r.forme === "programme") {
    const l = f.sport ? r.autre ?? r.lignes[0] : r.lignes.reduce((a, b) => (b.actives > a.actives ? b : a));
    return { titre: T(!f.sport ? "programmeTous" : r.autre ? "programmeAussi" : "programmeSeul", { nom: nomsCourts(r.lignes.map((x) => x.sport))[r.lignes.findIndex((x) => x.sport === l.sport)] ?? shortSport(l.sport), actives: l.actives, semaines: T("unites.semaine", { count: l.actives }), sur: r.dernieres ? T("dernieres", { n: l.sur }) : l.sur }), detail: "" };
  }
  return phraseLigne(r);
}
/** « semaines » seul : le nombre est déjà dans la phrase. */
const unite = (pas: Pas, count: number) => T(`unites.${pas}`, { count }).replace(/^\S+\s/, "");

function phraseLigne(r: Ligne): { titre: string; detail: string } {
  const ecrit = (v: number, texte?: string | null) => texte || ecrireValeur(r.mesure, v);
  if (r.id === "ressenti") return { titre: T("ressenti", { valeur: ecrireValeur("sur10", Questions.median(r.valeurs) ?? 0) }), detail: "" };
  const sens = r.tendance ? sensDit(r.tendance, ecrit) : "seule";
  const dit = r.tendance ? comparer(r.tendance, ecrit) : { recent: ecrit(r.valeurs.at(-1)!, r.textes.at(-1)), avant: "" };
  if (r.id === "allure") {
    const vitesse = r.mesure === "km/h", de = Math.round(r.de ?? 0), a = Math.round(r.a ?? 0);
    return { titre: T(`${vitesse ? "vitesse" : "allure"}.${sens}`, dit), detail: T(`${vitesse ? "detailVitesse" : "detailAllure"}.${de === a ? "egale" : "entre"}`, { de, a, unite: r.mesure === "min/100 m" ? "m" : "km" }) };
  }
  if (r.id === "cotation") return { titre: T(`cotation.${sens}`, dit), detail: "" };
  return { titre: T(`charge.${sens}`, { nom: exerciseLabel(r.nom ?? ""), ...dit }), detail: T(r.mesure === "kg" ? "detailCharge" : "detailRepetitions") };
}

/* ---------- Les repères sous une courbe, et le nom de chaque valeur ---------- */
export const premier = (dit: string) => (getLocale() === "fr" ? dit.replace(/^1(?=\s)/, "1er") : dit);
export const jourMois = (d: Date) => premier(formatDate(d, { day: "numeric", month: "short" }));
const moisCourt = (d: Date, annee = false) => formatDate(d, { month: "short", ...(annee ? { year: "numeric" } : {}) });
export const jourLong = (d: Date) => premier(formatDate(d, { day: "numeric", month: "long", year: "numeric" }));
const troisAuPlus = <X>(xs: X[]): X[] => (xs.length <= 3 ? xs : [xs[0], xs[Math.floor((xs.length - 1) / 2)], xs[xs.length - 1]]);
/** Deux noms trop proches s'écriraient l'un sur l'autre : le dernier passe d'abord, le mois presque fini laisse sa place. */
const espacer = (xs: Mark[], n: number) => xs.reduceRight<Mark[]>((gardes, x) => (!gardes.length || gardes[0].index - x.index >= (n - 1) / 5 ? [x, ...gardes] : gardes), []);
export const reperesSemaines = (debuts: Date[]): Mark[] => (debuts.length <= 6
  ? [0, debuts.length - 1].map((index) => ({ index, text: jourMois(debuts[index]) }))
  : troisAuPlus(espacer(debuts.flatMap((d, index) => (index && debuts[index - 1].getMonth() === d.getMonth() ? [] : [{ index, text: moisCourt(d) }])), debuts.length)));
type Decoupage = Pick<Faits, "pas" | "tranches">;
/** Trois au plus : des jours, des mois ou des années selon la période. */
export function reperes(f: Decoupage): Mark[] {
  const debuts = f.tranches.map((x) => x.debut);
  if (f.pas === "semaine") return reperesSemaines(debuts);
  return troisAuPlus(debuts.map((d, index) => ({ index, text: f.pas === "annee" ? String(d.getFullYear()) : moisCourt(d, debuts.length > 12) })));
}
export const libelle = (d: Date, pas: Pas) => (pas === "semaine" ? t("progres.semaineDu", { jour: jourMois(d) }) : pas === "mois" ? formatDate(d, { month: "long", year: "numeric" }) : String(d.getFullYear()));
export const libelles = (f: Decoupage) => f.tranches.map((x) => libelle(x.debut, f.pas));

/** Sous une ligne, dont les points ne sont pas réguliers : des jours, puis des mois, puis des mois et leur année. */
export function reperesDates(dates: Date[]): Mark[] {
  if (dates.length && dates.at(-1)!.getTime() - dates[0].getTime() > 300 * 86_400_000) return troisAuPlus(dates.map((d, index) => ({ index, text: moisCourt(d, true) })));
  const mois = espacer(dates.flatMap((d, index) => (index && dates[index - 1].getMonth() === d.getMonth() ? [] : [{ index, text: moisCourt(d) }])), dates.length);
  return mois.length > 2 ? troisAuPlus(mois) : [...new Set([0, dates.length - 1])].filter((k) => dates[k]).map((index) => ({ index, text: jourMois(dates[index]) }));
}
const SANS_UNITE = new RegExp(`(\\d)[ \\u00a0\\u202f]*(?:${UNITES})$`);
/** Sur une courbe, une valeur s'écrit sans l'unité que la phrase a déjà dite : « 5:33 », « 102,5 ». */
export const sansUnite = (texte: string) => texte.replace(SANS_UNITE, "$1");
/** Une ligne : ses repères, le nom et le texte de chacun de ses points. */
export function traits(r: Pick<Ligne, "par" | "mesure" | "valeurs" | "dates" | "textes">): { marks: Mark[]; labels: string[]; texts: string[] } {
  return {
    marks: reperesDates(r.dates),
    labels: r.dates.map((d) => (r.par === "seance" ? jourLong(d) : libelle(d, r.par))),
    texts: r.valeurs.map((v, k) => r.textes[k] || (r.mesure === "sur10" ? Format.number(v, 1) : ecrireValeur(r.mesure, v))),
  };
}

/* ---------- Les valeurs d'une courbe, en tableau (ACS-02) ---------- */
export type LigneDeTableau = { nom: string; valeur: string };
/** La plus ancienne d'abord, comme sur la courbe. Le temps par sport garde son ordre ; le programme nomme les sports de chaque semaine. */
export function tableau(r: Reponse, f: Decoupage): LigneDeTableau[] {
  if (r.forme === "parts") return r.parts.map((p) => ({ nom: Sports.label(p.sport), valeur: ecrireValeur("min", p.minutes) }));
  if (r.forme === "programme") return r.debuts.map((cle, k) => ({ nom: libelle(new Date(`${cle}T12:00:00`), "semaine"), valeur: r.lignes.filter((l) => l.forces[k] > 0).map((l) => Sports.label(l.sport)).join(", ") || t("progres.rien") }));
  if (r.forme === "mot") return [];
  if (r.forme === "bilan") return r.dates.map((d, k) => ({ nom: jourLong(d), valeur: R(`resultats.${r.resultats[k]}`) }));
  if (r.forme === "ligne") { const { labels, texts } = traits(r); return labels.map((nom, k) => ({ nom, valeur: texts[k] })); }
  return libelles(f).map((nom, k) => ({ nom, valeur: r.valeurs[k] > 0 ? ecrireValeur(r.mesure, r.valeurs[k]) : t("progres.rien") }));
}
/** Une autre mesure : les nombres seuls, sans verbe. */
export function phraseMesure(r: Barres & { pas: Pas }): string {
  const par = T(`par.${r.pas}`);
  if (!r.tendance) return moyenneOuTotal(r, r.pas);
  const ecrit = (v: number) => ecrireValeur(r.mesure, v);
  return T(sensDit(r.tendance, ecrit) === "pareil" ? "pareil" : "moins", { par, ...comparer(r.tendance, ecrit) });
}

/* ---------- Les totaux de la période ---------- */
export type Total = { id: string; valeur: string; unite: string; nom: string; /** Ce qu'il était sur autant de semaines d'avant (ABO-04). */ avant?: string };
const TOTAUX: Record<string, (x: Faits["totaux"]) => [number, string]> = {
  seances: (x) => [x.seances, Format.number(x.seances)],
  temps: (x) => [x.minutes, ecrireValeur("min", x.minutes)],
  distance: (x) => [x.km + x.metres / 1000, ecrireValeur("km", x.km + x.metres / 1000)],
  denivele: (x) => [x.denivele, ecrireValeur("m", x.denivele)],
  longue: (x) => [x.plusLongue, ecrireValeur("km", x.plusLongue)],
  souleve: (x) => [x.volume, ecrireValeur("kg", x.volume)],
  series: (x) => [x.series, Format.number(x.series)],
  jours: (x) => [x.jours, Format.number(x.jours)],
  sports: (x) => [x.sports, Format.number(x.sports)],
};
export const TOTAUX_IDS = ["seances", "temps", "jours", "distance", "denivele", "longue", "souleve", "series", "sports"];
const DE_BASE = ["seances", "temps", "distance", "souleve", "series", "jours", "sports"];
/** Les chiffres choisis ; sans choix, les quatre premiers qui ont une valeur, comme sur le site. Un zéro n'apparaît que si la personne l'a demandé. */
export const totauxMontres = (f: Faits, face: Comparaison | null, choix: string[]) =>
  choix.length ? choix : DE_BASE.filter((id) => (id !== "sports" || !f.sport) && TOTAUX[id]!((face ? face.recent : f.totaux))[0] > 0).slice(0, 4);
/** « 14 h 20 » reste entier ; « 86 km » sépare le nombre de son unité.
    face : les dernières semaines entières et celles d'avant ; chaque total dit alors ce qu'il était. */
export function totaux(f: Faits, face: Comparaison | null = null, choix: string[] = []): Total[] {
  const x = face ? face.recent : f.totaux;
  return totauxMontres(f, face, choix).map((id) => {
    const de = TOTAUX[id]!, [count, ecrit] = de(x), [, valeur, unite] = /^(.*\d)(?:\s(\D+))?$/.exec(ecrit) ?? [null, ecrit, ""];
    return { id, valeur, unite: unite ?? "", nom: T(`total.${id}`, { count: id === "seances" || id === "jours" || id === "series" || id === "sports" ? count : 2 }), avant: face ? t("progres.avantValeur", { valeur: sansRepeter(de(face.avant)[1], ecrit) }) : undefined };
  });
}

/* ---------- Trop peu de séances ---------- */
export const EXEMPLE = [30, 55, 0, 70, 45, 90, 60, 110, 80, 0, 95, 130];
export function phraseManque(f: Faits): string {
  const sport = deSport(f.sport);
  if (!f.manque) return t("progres.periodeVide", { sport, periode: T(`surPeriode.${f.periode}`) });
  return t("progres.manque", { count: f.manque, sport });
}
