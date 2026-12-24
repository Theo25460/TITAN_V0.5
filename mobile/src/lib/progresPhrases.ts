/* Ce que Progrès écrit à partir du module commun : la phrase d'une courbe, ses repères, ses valeurs, dans la langue de l'application.
   Même logique que le site (js/app/progres.js). Aucun calcul ici. */
import { Format, Questions, Sports } from "../core";
import type { Barres, Faits, Ligne, Pas, Reponse, Tendance } from "../core/reponses";
import { formatDate, getLocale, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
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
};
export const ecrireValeur = (mesure: string, v: number): string => (VALEUR[mesure] ?? ((x: number) => Format.number(x)))(v);

/** « 18 km, contre 13 » : l'unité ne se répète pas. Une durée garde les siennes. */
const sansRepeter = (avant: string, recent: string) => {
  const u = / (km|m|kg|t|reps|Wdh\.|\/km|\/100 m|km\/h)$/.exec(recent)?.[0];
  return u && avant.endsWith(u) ? avant.slice(0, -u.length) : avant;
};
const minuscule = (nom: string) => (/^[A-ZÀ-Ý]{2}/.test(nom) ? nom : nom.charAt(0).toLocaleLowerCase() + nom.slice(1));
/** « de course à pied », « d’escalade », précédé d'une espace ; vide sans sport. */
export function deSport(sport: string | null): string {
  if (!sport) return "";
  const nom = Sports.label(sport);
  if (getLocale() === "de") return ` ${nom}`;
  if (getLocale() === "en") return ` of ${minuscule(nom)}`;
  return /^[aeiouyâéèêîôûh]/i.test(nom) ? ` d’${minuscule(nom)}` : ` de ${minuscule(nom)}`;
}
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

/** La réponse, et la mesure dont elle parle quand la phrase ne suffit pas. */
export function phrase(r: Reponse, f: Faits): { titre: string; detail: string } {
  const par = T(`par.${f.pas}`);
  if (r.forme === "barres") {
    const ecrit = (v: number, texte?: string | null) => texte || ecrireValeur(r.mesure, v);
    if (r.tendance) return { titre: T(r.tendance.sens, { verbe: verbe(r, f), par, ...comparer(r.tendance, ecrit) }), detail: "" };
    return { titre: T("moyenne", { valeur: ecrireValeur(r.mesure, r.moyenne || 0), par }), detail: "" };
  }
  if (r.forme === "crete") return { titre: T("regularite", { actives: r.actives, unites: unite(r.pas, getLocale() === "de" ? r.sur : r.actives), sur: r.sur }), detail: "" };
  if (r.forme === "parts") return { titre: T("tempsParSport", { nom: Sports.label(r.parts[0].sport), part: Math.round((r.parts[0].minutes / r.total) * 100) }), detail: "" };
  if (r.forme === "programme") {
    const l = f.sport ? r.autre ?? r.lignes[0] : r.lignes.reduce((a, b) => (b.actives > a.actives ? b : a));
    return { titre: T(!f.sport ? "programmeTous" : r.autre ? "programmeAussi" : "programmeSeul", { nom: Sports.label(l.sport), actives: l.actives, sur: l.sur }), detail: T("detailProgramme") };
  }
  return phraseLigne(r);
}
/** « semaines » seul : le nombre est déjà dans la phrase. */
const unite = (pas: Pas, count: number) => T(`unites.${pas}`, { count }).replace(/^\S+\s/, "");

function phraseLigne(r: Ligne): { titre: string; detail: string } {
  const ecrit = (v: number, texte?: string | null) => texte || ecrireValeur(r.mesure, v);
  if (r.id === "ressenti") return { titre: T("ressenti", { valeur: ecrireValeur("sur10", Questions.median(r.valeurs) ?? 0) }), detail: "" };
  const sens = r.tendance?.sens ?? "seule";
  const dit = r.tendance ? comparer(r.tendance, ecrit) : { recent: ecrit(r.valeurs.at(-1)!, r.textes.at(-1)), avant: "" };
  if (r.id === "allure") {
    const vitesse = r.mesure === "km/h", de = Math.round(r.de ?? 0), a = Math.round(r.a ?? 0);
    return { titre: T(`${vitesse ? "vitesse" : "allure"}.${sens}`, dit), detail: T(`${vitesse ? "detailVitesse" : "detailAllure"}.${de === a ? "egale" : "entre"}`, { de, a, unite: r.mesure === "min/100 m" ? "m" : "km" }) };
  }
  if (r.id === "cotation") return { titre: T(`cotation.${sens}`, dit), detail: "" };
  return { titre: T(`charge.${sens}`, { nom: r.nom ?? "", ...dit }), detail: T(r.mesure === "kg" ? "detailCharge" : "detailRepetitions") };
}

/* ---------- Les repères sous une courbe, et le nom de chaque valeur ---------- */
export const jourMois = (d: Date) => formatDate(d, { day: "numeric", month: "short" });
const moisCourt = (d: Date, annee = false) => formatDate(d, { month: "short", ...(annee ? { year: "numeric" } : {}) });
export const jourLong = (d: Date) => formatDate(d, { day: "numeric", month: "long", year: "numeric" });
const troisAuPlus = <X>(xs: X[]): X[] => (xs.length <= 3 ? xs : [xs[0], xs[Math.floor((xs.length - 1) / 2)], xs[xs.length - 1]]);
export const reperesSemaines = (debuts: Date[]): Mark[] => (debuts.length <= 6
  ? [0, debuts.length - 1].map((index) => ({ index, text: jourMois(debuts[index]) }))
  : troisAuPlus(debuts.flatMap((d, index) => (index && debuts[index - 1].getMonth() === d.getMonth() ? [] : [{ index, text: moisCourt(d) }]))));
type Decoupage = Pick<Faits, "pas" | "tranches">;
/** Trois au plus : des jours, des mois ou des années selon la période. */
export function reperes(f: Decoupage): Mark[] {
  const debuts = f.tranches.map((x) => x.debut);
  if (f.pas === "semaine") return reperesSemaines(debuts);
  return troisAuPlus(debuts.map((d, index) => ({ index, text: f.pas === "annee" ? String(d.getFullYear()) : moisCourt(d, debuts.length > 12) })));
}
export const libelle = (d: Date, pas: Pas) => (pas === "semaine" ? t("progres.semaineDu", { jour: jourMois(d) }) : pas === "mois" ? formatDate(d, { month: "long", year: "numeric" }) : String(d.getFullYear()));
export const libelles = (f: Decoupage) => f.tranches.map((x) => libelle(x.debut, f.pas));

/** Une ligne : ses repères, le nom et le texte de chacun de ses points. */
export function traits(r: Ligne): { marks: Mark[]; labels: string[]; texts: string[] } {
  const long = r.dates.length > 0 && r.dates.at(-1)!.getTime() - r.dates[0].getTime() > 300 * 86_400_000;
  const marks = troisAuPlus(r.dates.map((d, index) => ({ index, text: long ? moisCourt(d, true) : jourMois(d) })));
  return {
    marks: r.dates.length > 4 ? marks : marks.filter((_, k) => k === 0 || k === marks.length - 1),
    labels: r.dates.map((d) => (r.par === "seance" ? jourLong(d) : libelle(d, r.par))),
    texts: r.valeurs.map((v, k) => r.textes[k] || (r.mesure === "sur10" ? Format.number(v, 1) : ecrireValeur(r.mesure, v))),
  };
}

/* ---------- Trop peu de séances ---------- */
export const EXEMPLE = [30, 55, 0, 70, 45, 90, 60, 110, 80, 0, 95, 130];
export function phraseManque(f: Faits): string {
  const sport = deSport(f.sport);
  if (!f.manque) return t("progres.periodeVide", { sport, periode: T(`surPeriode.${f.periode}`) });
  return t("progres.manque", { count: f.manque, sport });
}
