/* N5 — the Atlas in the tests of the app: a server that plays the real rules (src/core/web/atlas-moteur.js), like tests/e2e/_atlas.mjs on the site. */
import { Atlas, AtlasPassage, aujourdhui, type AtlasAction, type AtlasEtatJeu, type AtlasNote, type AtlasPack, type AtlasRepris } from "../src/core/atlas";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = globalThis as any;
export const AUBE = g.TitanAtlasAube as AtlasPack;
const Moteur = Atlas as typeof Atlas & {
  nouveau(pack: AtlasPack): AtlasEtatJeu; lundi(day: string): string;
  agir(pack: AtlasPack, etat: AtlasEtatJeu, action: AtlasAction): { etat: AtlasEtatJeu; note: AtlasNote | null; cout: number };
};
/** Plays a list of actions on a new game. `elan`: what is left at the end. */
export function partie(actions: AtlasAction[], elan = 12) {
  let etat: AtlasEtatJeu = { ...Moteur.nouveau(AUBE), elan: 9999 };
  const journal: AtlasNote[] = [];
  for (const a of actions) { const r = Moteur.agir(AUBE, etat, a); etat = r.etat; if (r.note) journal.unshift({ ...r.note, le: aujourdhui(), n: -r.cout }); }
  return { etat: { ...etat, elan }, journal };
}
export const debut = () => ({ etat: { ...Moteur.nouveau(AUBE), elan: 12 }, journal: [] as AtlasNote[] });
/** An account that comes from the old Adventure (N6): what the server answers at its first visit. `mondes`: { aube: { n, dates } }. */
export function ancien(mondes: AtlasRepris["mondes"], { elan = 0, jours = 12, ...plus }: { elan?: number; jours?: number } & Partial<AtlasRepris> = {}) {
  const passage: AtlasRepris = { le: aujourdhui(), elan, mondes, ...plus };
  return { etat: AtlasPassage.poser(AUBE, { ...Moteur.nouveau(AUBE), elan: jours }, passage), journal: [] as AtlasNote[], passage };
}

/** One account's Atlas on the server. `mode`: "" works; "echec" no network; "absente" functions unknown; anything else, the refusal of every action.
    `passage` (N6): what the account carried from the old Adventure, null for nothing, "inconnu" for a server that does not have the passage yet. */
export function serveurAtlas(depart: { etat: AtlasEtatJeu; journal: AtlasNote[]; passage?: AtlasRepris | null | "inconnu" } = debut()) {
  const s = { passage: null as AtlasRepris | null | "inconnu", ...depart, mode: "", appels: [] as string[], recus: new Set<string>(), semaine: 10 };
  const repris = () => (s.passage === "inconnu" ? {} : { passage: s.passage && { ...s.passage, vu: s.recus.size > 0 } });
  const repondre = () => ({ version: 1, ...repris(), state: s.etat, opened: Moteur.lundi(aujourdhui()), today: aujourdhui(), weeks: { [Moteur.lundi(aujourdhui())]: s.semaine }, journal: s.journal });
  return Object.assign(s, {
    rpc(name: string, args: Record<string, unknown>): { data: unknown; error: { code: string; message: string } | null } {
      const action = args.p_action as AtlasAction | undefined;
      s.appels.push(action ? action.v : "lire");
      if (s.mode === "echec") return { data: null, error: { code: "", message: "Network request failed" } };
      if (s.mode === "absente") return { data: null, error: { code: "PGRST202", message: `Could not find the function public.${name}` } };
      if (action && s.mode) return { data: null, error: { code: "22023", message: s.mode } };
      if (action && !s.recus.has(String(args.p_action_id))) {
        try {
          const r = Moteur.agir(AUBE, s.etat, action);
          s.etat = r.etat; s.recus.add(String(args.p_action_id));
          if (r.note) s.journal = [{ ...r.note, le: aujourdhui(), n: -r.cout }, ...s.journal];
        } catch (e) { return { data: null, error: { code: "22023", message: (e as { code: string }).code } }; }
      }
      return { data: JSON.parse(JSON.stringify(repondre())), error: null };
    },
  });
}
