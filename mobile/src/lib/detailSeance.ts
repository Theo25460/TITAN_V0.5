/* Ce que dit la page d'une séance (L3) : six mesures au plus, une phrase ou rien, les kilomètres, les séries. Les nombres viennent des
   modules partagés avec le site ; ici on ne fait que les choisir et les écrire. */
import { Format, GpsEngine, GpsSession, SportContracts, Structure, Training } from "../core";
import type { PhraseSeance } from "../core/reponses";
import { climbLabel, exerciseLabel, rpeText } from "../core/session";
import { metricFields, metricLabel, metricOptionLabel, metricUnitFor, type MetricField } from "../core/sportMetrics";
import type { Bloc, Serie as Cible } from "../core/structureTypes";
import type { Exercise, TrainingLog } from "../core/types";
import { formatDate, formatNumber, getLocale, t } from "../i18n";
import type { Track } from "./gpsTrack";
import { resultMeasures, type Sentence } from "./result";
import { direBloc, direMesures, direRepos, direSerie, effortFait } from "./structure";

export type Case = { id: string; nom: string; valeur: string; unite: string; /** ce qui se dit en plus, sans se lire */ dit?: string };
export type Ligne = { id: string; nom: string; valeur: string };

const rempli = (v: unknown) => v !== undefined && v !== null && v !== "";
/** Déjà dites par les mesures communes ou par la ligne d'escalade. */
const ditAilleurs = (id: string, x: Record<string, unknown>) => ["max_done", "successful_routes", "climbing_discipline", "grade_system", "location"].includes(id) || (id === "attempts" && rempli(x.successful_routes));
function ecrire(f: MetricField, v: unknown): { valeur: string; unite: string } {
  if (typeof v === "boolean") return { valeur: v ? t("common.yes") : t("common.no"), unite: "" };
  return { valeur: f.type === "number" && Number.isFinite(Number(v)) ? formatNumber(Number(v), 2) : f.type === "select" ? metricOptionLabel(String(v)) : String(v), unite: metricUnitFor(f.unit, Number(v)) };
}

/** La mesure principale d'abord, puis cinq autres au plus ; le ressenti ferme la grille. Le reste va dans « Autres mesures ». */
export function mesuresDetail(log: TrainingLog): { grille: Case[]; autres: Ligne[] } {
  const d = log.details ?? {}, extras = (d.extras ?? {}) as Record<string, unknown>, rpe = Number(d.bio?.rpe), effort = rpe >= 1 && rpe <= 10;
  const grille: Case[] = resultMeasures(log, 4).filter((m) => m.id !== "rpe").map((m) => ({ id: m.id, nom: m.name, valeur: m.value, unite: m.unit }));
  const autres: Ligne[] = [], champs = metricFields(log.sport, true).filter((f) => !ditAilleurs(f.id, extras) && rempli(extras[f.id])).map((f) => SportContracts.named(log.sport, f));
  // Le cardio est la mesure que tous les sports partagent : il passe avant les champs propres au sport.
  for (const f of [...champs.filter((x) => x.id === "avg_hr"), ...champs.filter((x) => x.id !== "avg_hr")]) {
    const { valeur, unite } = ecrire(f, extras[f.id]), nom = f.id === "avg_hr" ? t("progres.fiche.cardio") : metricLabel(f);
    if (f.type === "number" && grille.length < (effort ? 5 : 6)) grille.push({ id: f.id, nom, valeur, unite: f.id === "avg_hr" ? "" : unite });
    else autres.push({ id: f.id, nom, valeur: unite ? `${valeur} ${unite}` : valeur });
  }
  // « 6b » se lit autrement selon l'échelle : elle n'est dite nulle part ailleurs.
  if (rempli(extras.grade_system)) autres.push({ id: "grade_system", nom: t("progres.fiche.echelle"), valeur: climbLabel(String(extras.grade_system)) });
  // Tapée ou corrigée sur un fichier GPX, la durée est la parole de la personne, pas une mesure du fichier.
  if (d.gpxStats?.durationSource === "declared") autres.push({ id: "duration_source", nom: t("progres.fiche.duree"), valeur: t("progres.fiche.aLaMain") });
  if (effort) grille.push({ id: "rpe", nom: t("session.detail.rpe"), valeur: String(rpe), unite: t("progres.fiche.sur10"), dit: rpeText(rpe) });
  return { grille, autres };
}

/** « Bloc, en salle » : ce que la cotation ne dit pas seule, en deux informations (DES-10). */
export function lieuEscalade(log: TrainingLog): string {
  const x = (log.details?.extras ?? {}) as Record<string, unknown>;
  return x.climbing_discipline ? [x.climbing_discipline, x.location].filter(Boolean).map((v) => climbLabel(String(v))).join(", ") : "";
}

/** « septembre », « septembre 2025 », ou « 3 décembre » quand c'est le mois de la séance. */
function depuis(date: Date, seance: Date, now: Date): { cle: "progres.fiche.depuisMois" | "progres.fiche.depuisJour"; quand: string } {
  const an = date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" as const };
  if (date.getFullYear() === seance.getFullYear() && date.getMonth() === seance.getMonth()) return { cle: "progres.fiche.depuisJour", quand: jour(date, an) };
  return { cle: "progres.fiche.depuisMois", quand: formatDate(date, { month: "long", ...an }) };
}
function jour(date: Date, an: { year?: "numeric" }): string {
  const dit = formatDate(date, { day: "numeric", month: "long", ...an });
  return getLocale() === "fr" && date.getDate() === 1 ? dit.replace(/^1(?=\s)/, "1er") : dit;
}

/** Une phrase, ou rien : une séance moins bonne garde ses chiffres, sans commentaire (PRO-17, PRO-18). */
export function phraseSeance(p: PhraseSeance, log: TrainingLog, now = new Date()): Sentence | null {
  if (!p) return null;
  if (p.id === "cotation") return { strong: p.valeur, rest: t("progres.fiche.cotation", { avant: p.avant }) };
  if ("nom" in p) {
    const nom = exerciseLabel(p.nom), que = t("entry.result.than", { day: jour(p.depuis, p.depuis.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
    return { strong: p.id === "charge" ? t("entry.result.heavier", { name: nom, n: Format.number(p.ecart, 2) }) : t("entry.result.moreReps", { name: nom, count: p.ecart }), rest: que };
  }
  if (p.id === "meilleure") {
    const { cle, quand } = depuis(p.depuis, Training.at(log), now);
    return { strong: t(p.mesure === "swimPace" ? "progres.fiche.rapideNage" : "progres.fiche.rapide"), rest: t(cle, { quand }) };
  }
  if (p.id === "pareil") return { strong: t(p.mesure === "speed" ? "progres.fiche.memeVitesse" : "progres.fiche.memeAllure"), rest: t("progres.fiche.commeDernieres", { n: p.sur }) };
  const rest = t("progres.fiche.queDernieres", { n: p.sur });
  if (p.mesure === "speed") return { strong: t("entry.result.speed", { n: Format.number(p.ecart, 1) }), rest };
  // Une allure est en minutes : une seconde au moins, sinon il n'y a rien à dire.
  const n = Math.round(p.ecart * 60);
  return n > 0 ? { strong: t(p.mesure === "swimPace" ? "entry.result.swimPace" : "entry.result.pace", { n }), rest } : null;
}

export type Kilometre = { n: number; nom: string; dit: string; temps: string; vitesse: number; rapide: boolean };
/** Les kilomètres gardés avec la séance, sinon ceux que le moteur GPS lit dans son tracé. Il en faut deux pour comparer. */
export function kilometres(log: TrainingLog, track: Track | null): Kilometre[] {
  const gardes = (log.details?.gpxStats as { splits?: { distanceKm?: number; durationSeconds?: number }[] } | undefined)?.splits;
  let lus = (Array.isArray(gardes) ? gardes : []).map((s) => ({ km: Number(s?.distanceKm), s: Number(s?.durationSeconds) }));
  if (!lus.length && track) {
    try {
      const pause = (log.details as { gps?: { autoPause?: boolean } } | undefined)?.gps?.autoPause !== false;
      lus = GpsEngine.analyse({ sport: log.sport, segs: track.segs }, { autoPause: pause }).splits.map((s) => ({ km: s.distanceM / 1000, s: s.movingS }));
    } catch { lus = []; }
  }
  const bons = lus.filter((x) => x.km > 0 && x.s > 0);
  if (bons.length < 2) return [];
  const entier = (x: { km: number }) => x.km >= 0.999, vite = Math.max(...bons.filter(entier).map((x) => x.km / x.s));
  return bons.map((x, k) => {
    const n = k + 1, rapide = entier(x) && x.km / x.s === vite, temps = GpsSession.chrono(x.s), reste = `${Format.number(x.km, 1)} km`;
    return { n, nom: entier(x) ? String(n) : reste, temps, vitesse: x.km / x.s, rapide, dit: [entier(x) ? t("progres.fiche.km", { n }) : reste, temps, rapide ? t("progres.fiche.plusRapide") : ""].filter(Boolean).join(", ") };
  });
}

type Serie = Partial<Exercise["setRows"][number]> & { prevu?: Cible };
/** `notes` : l'exercice remplacé, le repos d'un effort répété ; `reste` : les séries prévues et non faites. */
export type Exercice = { nom: string; volume: string; tete: string[]; lignes: string[][]; notes?: string[]; reste?: string };
/** Une ligne par série ; une colonne n'existe que si une série la remplit. */
const enTable = (exercises: (Pick<Exercise, "name" | "variant" | "volume" | "sets"> & { setRows?: Serie[] })[]): Exercice[] => exercises.map((e) => {
  const series: Serie[] = e.setRows ?? [], colonnes = [
    { nom: t("modeles.prevu"), de: (s: Serie) => direSerie(s.prevu) },
    { nom: t("ui.series.kilos"), de: (s: Serie) => (s.weight ? Format.number(s.weight, 2) : "") },
    { nom: t("ui.series.reps"), de: (s: Serie) => (s.reps && !s.seconds ? Format.number(s.reps) : "") },
    { nom: t("progres.fiche.duree"), de: (s: Serie) => (s.seconds ? `${s.seconds} s` : "") },
    { nom: t("progres.fiche.reserve"), de: (s: Serie) => (s.rir !== null && s.rir !== undefined ? String(s.rir) : "") },
  ].filter((c) => series.some((s) => c.de(s)));
  return {
    nom: [exerciseLabel(e.name), e.variant].filter(Boolean).join(", "), volume: e.volume ? Format.weight(e.volume) : !series.length && e.sets ? t("progres.series", { count: e.sets }) : "",
    tete: [t("progres.fiche.serie"), ...colonnes.map((c) => c.nom)], lignes: series.map((s, k) => [String(k + 1), ...colonnes.map((c) => c.de(s))]),
  };
});
export const exercices = (log: TrainingLog): Exercice[] => enTable(log.details?.exercises ?? []);

/** N2 : une séance qui avait un plan, ou plusieurs sports. Le prévu à côté du fait, sport par sport. */
export type PartieLue = { sport: string; /** Dite seulement quand la séance a plusieurs sports. */ fait: string; prevu: string; blocs: Exercice[] };
function enBloc(b: Bloc): Exercice {
  if (b.kind === "effort") return { nom: direBloc(b), volume: t(effortFait(b) ? "modeles.commePrevu" : "modeles.nonFait"), tete: [], lignes: [], notes: b.rest ? [direRepos(b.rest)] : [] };
  const setRows = b.sets.map(({ plan, done }) => ({ weight: done?.kg, reps: done?.reps, seconds: done?.s, rir: done?.rir, prevu: plan })), manquent = b.sets.filter((s) => s.plan && !s.done).length;
  const [lu] = enTable([{ name: b.name, variant: b.variant, setRows, volume: b.sets.reduce((n, { done }) => n + (done?.kg ?? 0) * (done?.reps ?? 0), 0) }]);
  return { ...lu!, notes: b.swap ? [t("modeles.alaplace", { nom: exerciseLabel(b.swap) })] : [], reste: manquent ? t("modeles.ditReste", { count: manquent }) : "" };
}
/** null : la séance se lit comme avant. */
export function partiesSeance(log: TrainingLog): PartieLue[] | null {
  if (!log.details?.structure) return null;
  const { parts } = Structure.lire(log);
  return parts.map((p) => ({ sport: p.sport, fait: parts.length > 1 ? direMesures(p.done) : "", prevu: direMesures(p.plan), blocs: (p.blocks ?? []).map(enBloc) }));
}
