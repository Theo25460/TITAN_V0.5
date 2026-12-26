/* N2 : la séance structurée dans l'application. Ouvrir un modèle ou refaire une séance donne des cibles, jamais des valeurs ; les règles sont
   celles du module commun (src/core/web/structure.js), les mesures d'une séance combinée comprises. */
import { Format, Sports, Structure } from "../core";
import { aDesExercices, aUneDistance, draftDuration, enMetres, exerciseDraftPayload, num, partieSaisie, saisi, type ExerciseDraft, type PartieDraft, type SessionDraft, type SetDraft, type StructureDraft } from "../core/session";
import type { Bloc, Mesures, Modele, Partie, Serie, Structuree } from "../core/structureTypes";
import type { TrainingLog } from "../core/types";
import { metricFields } from "../core/sportMetrics";
import { t } from "../i18n";
import { typed } from "./entry";
import { restLabel } from "./restTimer";

export const { TRANSITION } = Structure;

/* ---------- Dire ---------- */
export const nomPartie = (sport: string) => (sport === TRANSITION ? t("modeles.transition") : Sports.label(sport));
const temps = (s: number) => (s % 60 === 0 ? `${s / 60} min` : s > 60 ? `${Math.floor(s / 60)} min ${s % 60}` : `${s} s`);
const metres = (m: number) => (m >= 1000 ? Format.distance(m / 1000) : `${Format.number(m)} m`);
/** Une série dans une colonne : « 60 × 8 », « 45 s », « 400 m ». La même écriture que la dernière fois. */
export function direSerie(p: Serie | undefined): string {
  if (!p) return "";
  if (p.s) return `${p.s} s`;
  if (p.m) return metres(p.m);
  return p.reps ? (p.kg ? `${typed(p.kg)} × ${p.reps}` : String(p.reps)) : "";
}
/** « 3 × 8 à 60 kg, 2 × 6 à 70 kg », « 6 × 400 m ». */
export const direBloc = (b: Bloc) => Structure.groupes(b).map(({ n, plan }) => {
  const quoi = plan.s ? (b.kind === "effort" ? temps(plan.s) : `${plan.s} s`) : plan.m ? metres(plan.m) : String(plan.reps ?? "");
  return plan.kg && plan.reps ? t("modeles.groupe", { n, reps: quoi, charge: Format.weight(plan.kg) }) : `${n} × ${quoi}`;
}).join(", ");
/** « 10 km, 45 min ». */
export const direMesures = (m: Mesures | undefined) => (m ? [m.km ? Format.distance(m.km) : m.m ? `${Format.number(m.m)} m` : "", m.min ? (m.min < 1 ? Format.duration(m.min) : Format.clock(m.min)) : ""].filter(Boolean).join(", ") : "");
export const direRepos = (s: number | undefined) => (s ? t("modeles.reposDe", { v: restLabel(s) }) : "");
const suite = (sports: string[], nommer: (id: string) => string = Sports.label) => sports.map(nommer).join(", ");
/** Le nom d'un ensemble de parties : l'épreuve, sinon ses sports, une fois chacun. */
export function nomParties(parts: { sport: string }[], choisi = ""): string {
  const nom = Structure.MULTISPORT.includes(choisi) ? choisi : Structure.epreuve(parts);
  return nom ? Sports.label(nom) : suite([...new Set(parts.map((p) => p.sport).filter((s) => s !== TRANSITION))]);
}
/** Le nom d'une séance du journal. Une séance de plusieurs sports, sans épreuve, porte leurs noms ; les autres, celui de leur sport. */
export const nomSeance = (log: Pick<TrainingLog, "sport"> & Partial<TrainingLog>, nommer: (id: string) => string = Sports.label) => (Structure.estCombinee(log) && !Structure.MULTISPORT.includes(log.sport) ? suite(Structure.sportsDe(log), nommer) : nommer(log.sport));
/** Une séance entière a ce sport, ou l'une de ses parties. */
export const contientSport = (log: Pick<TrainingLog, "sport"> & Partial<TrainingLog>, sport: string) => log.sport === sport || Structure.sportsDe(log).includes(sport);
/** « 5 exercices », « 8 km, 45 min », « 6 × 400 m », « Natation, Vélo, Course à pied » : ce qu'il y a dans un modèle. */
export function detailModele(s: Structuree, nommer: (id: string) => string = Sports.label): string {
  const vraies = s.parts.filter((p) => p.sport !== TRANSITION), [p] = vraies;
  if (vraies.length > 1) return suite([...new Set(vraies.map((x) => x.sport))], nommer);
  const exercices = (p!.blocks ?? []).filter((b) => b.kind !== "effort").length;
  return exercices ? t("session.row.exercises", { count: exercices }) : direMesures(p!.plan) || (p!.blocks ?? []).map(direBloc)[0] || "";
}
/** Le même, avec le nom du sport : « Musculation en salle, 5 exercices ». */
export function resumeModele(s: Structuree): string {
  const vraies = s.parts.filter((p) => p.sport !== TRANSITION);
  return vraies.length > 1 ? detailModele(s) : [Sports.label(vraies[0]!.sport), detailModele(s)].filter(Boolean).join(", ");
}
/** Le sport sous lequel un modèle s'ouvre. */
export const sportModele = (s: Structuree) => Structure.epreuve(s.parts) || s.parts.find((p) => p.sport !== TRANSITION)!.sport;

/* ---------- Ouvrir ---------- */
const heures = (min?: number) => { const s = Math.round((min ?? 0) * 60); return s > 0 ? { durH: s >= 3600 ? String(Math.floor(s / 3600)) : "", durM: String(Math.floor((s % 3600) / 60)), durS: s % 60 ? String(s % 60) : "" } : { durH: "", durM: "", durS: "" }; };
const efforts = (p: Partie) => { const e = (p.blocks ?? []).filter((b) => b.kind === "effort"); return e.length ? { efforts: e } : {}; };
/** `remplie` : ce qui était déjà fait revient dans les cases (une séance refusée que l'on corrige). */
const saisie = (p: Partie, partie: number | undefined, remplie: boolean): ExerciseDraft[] => {
  const blocs = (p.blocks ?? []).filter((b) => b.kind !== "effort");
  return Structure.versSaisie(p).map(({ repos, ...e }, i) => ({
    ...e, ...(repos !== undefined ? { rest: repos } : {}), ...(partie === undefined ? {} : { partie }), ...(remplie && blocs[i]!.swap ? { remplace: blocs[i]!.swap } : {}),
    sets: e.sets.map((x, j) => { const d = remplie ? blocs[i]!.sets[j]?.done : undefined; return d ? { ...x, ...depuisCible(d), rir: d.rir === undefined ? "" : String(d.rir) } : x; }),
  }));
};
export const partieVide = (sport: string): PartieDraft => ({ sport, durH: "", durM: "", durS: "", distance: "" });
const enPartie = (p: Partie, remplie: boolean): PartieDraft => ({ ...partieVide(p.sport), ...(remplie && p.done ? reprendreMesures(p.done, p.sport) : {}), ...(p.plan ? { plan: p.plan } : {}), ...efforts(p) });

/** Des cibles, et des cases vides. */
export function ouvrirCibles(s: Structuree, base: SessionDraft, plus: Pick<StructureDraft, "origine" | "titre"> = {}, remplie = false): SessionDraft {
  if (s.parts.length > 1) return { ...base, exercises: s.parts.flatMap((p, k) => saisie(p, k, remplie)), structure: { ...plus, parties: s.parts.map((p) => enPartie(p, remplie)) } };
  const [p] = s.parts, exercises = saisie(p!, undefined, remplie);
  return { ...base, exercises: exercises.length ? exercises : base.exercises, structure: { ...plus, ...(p!.plan ? { plan: p!.plan } : {}), ...efforts(p!) } };
}
export const ouvrirModele = (m: Modele, base: SessionDraft) => ouvrirCibles(m.structure, base, { origine: m.id, titre: m.title });
/** « Refaire » une séance qui avait un plan ou plusieurs sports : ses cibles reviennent. null : elle se refait comme avant. */
export function refaireCibles(log: TrainingLog, base: SessionDraft): SessionDraft | null {
  if (!log.details?.structure) return null;
  const s = Structure.enModele(Structure.lire(log));
  return s ? ouvrirCibles(s, base) : null;
}
/** Une séance refusée que l'on corrige : ce qui était prévu et ce qui était fait, tels quels. `rendue` : le même brouillon sans structure. */
export function corrigerCibles(log: TrainingLog, rendue: SessionDraft): SessionDraft {
  if (!log.details?.structure) return rendue;
  const s = Structure.lire(log);
  return s.parts.length ? ouvrirCibles(s, rendue, s.from ? { origine: s.from } : {}, true) : rendue;
}
/** Le modèle que donne une séance : ce qui était prévu, sinon ce qui a été fait. null : rien à garder. */
export const modeleDe = (log: Pick<TrainingLog, "sport" | "unit" | "val" | "details">) => Structure.enModele(Structure.lire(log));
/** La même chose depuis la saisie, sans passer par le journal : un exercice garde son lien avec la bibliothèque et son repos. */
export function modeleDuBrouillon(d: SessionDraft): Structuree | null {
  const tape = (e: ExerciseDraft, s: SetDraft): Serie => Object.fromEntries(Object.entries({ [e.kind === "hold" ? "s" : "reps"]: num(e.kind === "hold" ? s.seconds : s.reps), kg: num(s.weight) }).filter(([, v]) => (v ?? 0) > 0));
  const exercices = d.exercises.filter((e) => e.name.trim()).map((e) => ({ ...saisi(e), sets: e.sets.map((s) => ({ ...s, prevu: s.prevu ?? tape(e, s) })) }));
  const { parties, plan, efforts } = d.structure ?? {}, seul = partieSaisie({ ...d, distance: enMetres(d.sport) ? d.meters : d.distance }).done!;
  return Structure.enModele(Structure.deSaisie({ sport: d.sport, exercices, parties: parties?.map(partieSaisie), plan: plan ?? (Object.keys(seul).length ? seul : null), efforts }));
}

/* ---------- Une séance combinée ---------- */
export const combinee = (d: SessionDraft) => Boolean(d.structure?.parties);
/** Les épreuves dont on connaît les sports. Un raid, une course à obstacles ou un pentathlon moderne gardent leur saisie. */
export const detaillable = (sport: string) => Boolean(PARTIES_EPREUVE[sport]);
/** Ce que la séance oublie en s'ouvrant à plusieurs sports : « total » (les parties le remplacent), « detail » (cotations, valeur), ou rien. */
export function oublie(d: SessionDraft): "" | "total" | "detail" {
  const ecrit = (v: unknown) => String(v ?? "").trim() !== "", c = d.climbing;
  if (combinee(d)) return "";
  if (detaillable(d.sport)) return [d.durH, d.durM, d.durS, d.distance, d.meters].some(ecrit) || d.structure?.plan || d.structure?.efforts?.length ? "total" : "";
  return (Sports.formOf(d.sport) === "climbing" && [c.attempts, c.successes, c.best].some(ecrit)) || ecrit(d.value) ? "detail" : "";
}
/** La séance telle qu'elle est tapée devient la première partie. */
export function enParties(d: SessionDraft, ajoutees: string[]): SessionDraft {
  if (!d.structure?.parties && Structure.MULTISPORT.includes(d.sport) && !detaillable(d.sport)) return d;
  const { plan, efforts: e, parties, ...reste } = d.structure ?? {};
  const premiere: PartieDraft = { sport: d.sport, durH: d.durH, durM: d.durM, durS: d.durS, distance: enMetres(d.sport) ? d.meters : d.distance, ...(plan ? { plan } : {}), ...(e ? { efforts: e } : {}) };
  const avant = parties ?? (Structure.MULTISPORT.includes(d.sport) ? (PARTIES_EPREUVE[d.sport] ?? []).map(partieVide) : [premiere]), nouvelles = ajoutees.map(partieVide);
  const vides = nouvelles.flatMap((p, k): ExerciseDraft[] => (aDesExercices(p.sport) ? [{ name: "", variant: "", kind: Sports.formOf(p.sport) === "bodyweight" ? "bodyweight" : "weighted", sets: [{ weight: "", reps: "", rir: "", seconds: "" }], partie: avant.length + k }] : []));
  const exercises = parties ? d.exercises : aDesExercices(d.sport) ? d.exercises.map((x) => ({ ...x, partie: 0 })) : [];
  const vide = parties ? {} : { durH: "", durM: "", durS: "", distance: "", meters: "", value: "" };
  return { ...d, ...vide, exercises: [...exercises, ...vides], structure: { ...reste, parties: [...avant, ...nouvelles] } };
}
/** Une partie en moins. Il n'en reste qu'une : la séance redevient celle de son sport, avec ce qui y était tapé. */
export function sansPartie(d: SessionDraft, k: number, vierge: (sport: string) => SessionDraft): SessionDraft {
  const parties = d.structure?.parties ?? [], restantes = parties.filter((_, i) => i !== k), vraies = restantes.filter((p) => p.sport !== TRANSITION);
  const exercises = d.exercises.filter((e) => (e.partie ?? 0) !== k).map((e) => ({ ...e, partie: (e.partie ?? 0) - ((e.partie ?? 0) > k ? 1 : 0) }));
  if (vraies.length > 1 || (vraies.length && Structure.MULTISPORT.includes(d.sport))) return { ...d, exercises, structure: { ...d.structure, parties: restantes } };
  const seule = vraies[0] ?? parties[k]!, base = vierge(seule.sport), { parties: _, ...reste } = d.structure ?? {}, rang = restantes.indexOf(seule);
  const siens = exercises.filter((e) => e.partie === rang).map(({ partie: __, ...e }) => e);
  const structure: StructureDraft = { ...reste, ...(seule.plan ? { plan: seule.plan } : {}), ...(seule.efforts ? { efforts: seule.efforts } : {}) };
  // Les mesures de la séance (cardio, dénivelé, cotations) suivent le sport qui reste, s'il les connaît.
  const meme = seule.sport === d.sport, extras = meme ? d.extras : Object.fromEntries(metricFields(seule.sport, true).flatMap((f) => (d.extras?.[f.id] === undefined ? [] : [[f.id, d.extras[f.id]]])));
  return {
    ...base, ...(meme ? { climbing: d.climbing, pool: d.pool } : {}), extras: { ...base.extras, ...extras }, ...(Sports.hasElevation(seule.sport) ? { elevation: d.elevation } : {}), when: d.when, date: d.date, time: d.time, rpe: d.rpe, note: d.note, durH: seule.durH, durM: seule.durM, durS: seule.durS,
    ...(enMetres(seule.sport) ? { meters: seule.distance } : aUneDistance(seule.sport) ? { distance: seule.distance } : {}),
    exercises: siens.length ? siens : base.exercises, ...(Object.keys(structure).length ? { structure } : {}),
  };
}
/** Une partie monte d'un rang, ses exercices avec elle. */
export function monterPartie(d: SessionDraft, k: number): SessionDraft {
  const p = [...(d.structure?.parties ?? [])];
  if (!(k > 0) || !p[k]) return d;
  [p[k - 1], p[k]] = [p[k]!, p[k - 1]!];
  return { ...d, exercises: d.exercises.map((e) => ({ ...e, partie: e.partie === k ? k - 1 : e.partie === k - 1 ? k : e.partie })), structure: { ...d.structure, parties: p } };
}
/** « 51,5 km, 1 h 24 » : l'ensemble, transitions comprises ; vide tant que rien n'est écrit. */
export function totalDit(parties: PartieDraft[]): string {
  const { min, km } = Structure.total(parties.map((p) => partieSaisie(p) as Partie));
  return direMesures({ min, km });
}
/** Les parties habituelles d'une épreuve, dans leur ordre ; vide quand elle n'en a pas. */
export const PARTIES_EPREUVE: Record<string, string[]> = {
  triathlon: ["swimming", TRANSITION, "cycling", TRANSITION, "running"], duathlon: ["running", TRANSITION, "cycling", TRANSITION, "running"], aquathlon: ["swimming", TRANSITION, "running"],
  swimrun: ["running", "swimming", "running"],
};

/* ---------- Une série, un plan ---------- */
/** La cible, écrite dans les cases comme la personne l'aurait tapée. */
export const depuisCible = (p: Serie) => ({ weight: p.kg ? typed(p.kg) : "", reps: p.reps ? String(p.reps) : "", seconds: p.s ? String(p.s) : "" });
export const reprendreMesures = (m: Mesures, sport: string): Partial<PartieDraft> => ({ ...(m.min ? heures(m.min) : {}), ...(aUneDistance(sport) && (m.km || m.m) ? { distance: enMetres(sport) ? String(m.m ?? Math.round((m.km ?? 0) * 1000)) : typed(m.km ?? (m.m ?? 0) / 1000) } : {}) });
/** Coché : fait comme prévu. Décoché : la cible reste. */
export const cocherEffort = (liste: Bloc[], i: number, fait: boolean): Bloc[] => liste.map((b, k) => (k === i ? { ...b, sets: b.sets.map(({ plan }) => ({ plan, ...(fait && plan ? { done: plan } : {}) })) } : b));
export const effortFait = (b: Bloc) => b.sets.every((s) => s.done);

/** Remplacer un exercice : les séries faites restent à l'ancien, les autres passent au nouveau. La cible garde ses répétitions, pas ses kilos. */
export function remplacerExercice(liste: ExerciseDraft[], i: number, par: { ex?: string; name: string; kind: ExerciseDraft["kind"] }, jour: boolean): ExerciseDraft[] {
  const avant = liste[i]!, faite = (s: ExerciseDraft["sets"][number]) => s.done || num(avant.kind === "hold" ? s.seconds : s.reps) !== null;
  const faites = avant.sets.filter(faite), reste = avant.sets.filter((s) => !faite(s)), nom = avant.name.trim();
  const cible = ({ kg: _, ...p }: Serie): Serie | undefined => ((par.kind === "hold" ? p.s : p.reps) ? p : undefined);
  const vides = (reste.length ? reste : [undefined]).map((s) => { const prevu = s?.prevu ? cible(s.prevu) : undefined; return { weight: "", reps: "", rir: "", seconds: "", ...(prevu ? { prevu } : {}) }; });
  const origine = avant.remplace ?? nom;
  const nouveau: ExerciseDraft = { name: par.name, variant: "", kind: par.kind, sets: vides, ...(par.ex ? { ex: par.ex } : {}), ...(avant.rest !== undefined ? { rest: avant.rest } : {}), ...(avant.partie !== undefined ? { partie: avant.partie } : {}), ...(jour && origine && (avant.remplace || avant.sets.some((s) => s.prevu)) ? { remplace: origine } : {}) };
  return [...liste.slice(0, i), ...(faites.length ? [{ ...avant, sets: faites }] : []), nouveau, ...liste.slice(i + 1)];
}

/** Il y a de quoi garder un modèle : une série, une durée ou une distance. */
export const aGarder = (d: SessionDraft) => exerciseDraftPayload(d.exercises).length > 0 || d.exercises.some((e) => e.sets.some((s) => s.prevu)) || Boolean(d.structure?.parties?.some((p) => draftDuration(p) || num(p.distance) || p.plan));
