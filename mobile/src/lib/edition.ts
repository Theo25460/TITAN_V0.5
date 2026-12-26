/* N2 : un modèle dans son éditeur. Les cases sont du texte, comme dans la saisie ; le format gardé est celui du module commun. Les mêmes règles que
   le site (js/app/modeles.js). */
import { Modeles, Structure } from "../core";
import { num, partieSaisie, type PartieDraft } from "../core/session";
import type { Bloc, Genre, Partie, Serie, Structuree } from "../core/structureTypes";
import { typed } from "./entry";
import { partieVide, reprendreMesures } from "./structure";

export type Cases = { reps: string; kg: string };
export type ExerciceEdite = Cases & { kind: Genre; name: string; ex: string; variant: string; rest: string; /** Une cible par série. */ chaque: boolean; series: string; sets: Cases[] };
export type EffortEdite = { kind: "effort"; name: string; fois: string; n: string; unite: "m" | "s" | "min"; rest: string };
export type BlocEdite = ExerciceEdite | EffortEdite;
export type PartieEditee = PartieDraft & { blocs: BlocEdite[] };
export type Edition = { titre: string; parts: PartieEditee[] };

const ecrit = (v: number | undefined) => (v === undefined ? "" : typed(v));
const cases = (s: Serie | undefined): Cases => ({ reps: ecrit(s?.reps ?? s?.s), kg: ecrit(s?.kg) });
export const exerciceNeuf = (e: { name: string; ex: string; kind: Genre }): ExerciceEdite => ({ ...e, variant: "", rest: "90", chaque: false, series: "3", reps: "", kg: "", sets: [] });
export const effortNeuf = (name: string): EffortEdite => ({ kind: "effort", name, fois: "", n: "", unite: "m", rest: "" });
export const partieNeuve = (sport: string): PartieEditee => ({ ...partieVide(sport), blocs: [] });

function enBloc(b: Bloc): BlocEdite {
  if (b.kind === "effort") {
    const { m, s = 0 } = b.sets[0]?.plan ?? {}, minutes = s % 60 === 0;
    return { kind: "effort", name: b.name, fois: String(b.sets.length), n: ecrit(m || (minutes ? s / 60 : s)), unite: m ? "m" : minutes ? "min" : "s", rest: ecrit(b.rest) };
  }
  return { kind: b.kind ?? "weighted", name: b.name, ex: b.ex ?? "", variant: b.variant ?? "", rest: ecrit(b.rest), chaque: Structure.groupes(b).length > 1, series: String(b.sets.length), ...cases(b.sets[0]?.plan), sets: b.sets.map((s) => cases(s.plan)) };
}
export const enEdition = (s: Structuree, titre = ""): Edition => ({ titre, parts: s.parts.map((p) => ({ ...partieVide(p.sport), ...(p.plan ? reprendreMesures(p.plan, p.sport) : {}), blocs: (p.blocks ?? []).map(enBloc) })) });

const nSeries = (b: ExerciceEdite) => Math.max(1, Math.min(Structure.MAX.sets, Math.round(num(b.series) || 1)));
/** « Régler chaque série » : autant de lignes que de séries, avec la cible commune. */
export const chaqueSerie = (b: ExerciceEdite): ExerciceEdite => ({ ...b, chaque: true, sets: Array.from({ length: nSeries(b) }, () => ({ reps: b.reps, kg: b.kg })) });
const vise = (v: string) => (num(v) ?? 0) > 0;
/** Des répétitions à compléter : null, il manque un nombre. */
function deBloc(b: BlocEdite): Bloc | null {
  const rest = num(b.rest), repos = rest !== null ? { rest } : {};
  if (b.kind === "effort") {
    const n = num(b.n) ?? 0, fois = Math.min(Structure.MAX.sets, Math.round(num(b.fois) ?? 0));
    return n > 0 && fois > 0 ? { kind: "effort", name: b.name, ...repos, sets: Array.from({ length: fois }, () => ({ plan: b.unite === "m" ? { m: n } : { s: b.unite === "min" ? Math.round(n * 60) : n } })) } : null;
  }
  const cible = (c: Cases) => ({ plan: { ...(vise(c.reps) ? { [b.kind === "hold" ? "s" : "reps"]: num(c.reps)! } : {}), ...(vise(c.kg) ? { kg: num(c.kg)! } : {}) } });
  return { kind: b.kind, name: b.name, ...(b.ex ? { ex: b.ex } : {}), ...(b.variant ? { variant: b.variant } : {}), ...repos, sets: b.chaque ? b.sets.map(cible) : Array.from({ length: nSeries(b) }, () => cible(b)) };
}
/** Le premier exercice sans cible, et sa case : il disparaîtrait du modèle, alors l'éditeur la demande. */
export function sansCible(e: Edition): { nom: string; champ: string } | null {
  for (const [k, p] of e.parts.entries()) for (const [j, b] of p.blocs.entries()) {
    if (b.kind === "effort") { if (!deBloc(b)) return { nom: b.name, champ: `${k}-${j}-${vise(b.fois) ? "n" : "fois"}` }; continue; }
    if (!b.chaque) { if (!vise(b.reps)) return { nom: b.name, champ: `${k}-${j}-reps` }; continue; }
    const i = b.sets.findIndex((s) => !vise(s.reps));
    if (i >= 0) return { nom: b.name, champ: `${k}-${j}-${i}-reps` };
  }
  return null;
}
/** Le modèle à garder ; null quand il ne dit rien. Un seul sport a besoin d'une cible, plusieurs non. */
export function deEdition(e: Edition): Structuree | null {
  const parts = e.parts.map((p): Partie => {
    const plan = partieSaisie(p).done ?? {}, blocks = p.blocs.map(deBloc).filter((b) => b !== null);
    return { sport: p.sport, ...(Object.keys(plan).length ? { plan } : {}), blocks };
  });
  const s = Structure.nettoyer({ v: Structure.VERSION, parts });
  return s && (s.parts.length > 1 || s.parts[0]!.plan || s.parts[0]!.blocks?.length) ? s : null;
}

/** « {nom}, copie », puis « {nom}, copie 2 » : un nom que la liste n'a pas. */
export function nomLibre(titres: string[], base: string): string {
  const pris = new Set(titres.map(Structure.cle));
  let nom = base;
  for (let n = 2; pris.has(Structure.cle(nom)); n++) nom = `${base} ${n}`;
  return nom;
}
/** Ce qui reste du titre avant « , copie 2 ». */
export const TITRE_COPIE = Modeles.TITRE - 12;
