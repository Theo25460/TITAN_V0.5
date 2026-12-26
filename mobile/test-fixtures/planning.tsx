/* Le Planning sous essai (L4) : un compte inventé dont le planning, les objectifs et le journal changent comme avec le vrai serveur. Les
   écrans, les modules communs et les phrases sont les vrais ; seuls la lecture et l'enregistrement sont remplacés. */
import { act, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useSyncExternalStore, type ReactElement } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "../src/components/Toast";
import { Progress, type Schedule } from "../src/core";
import type { Goal, TrainingLog } from "../src/core/types";
import { setLocaleForTests } from "../src/i18n";

export const mockNav = { navigate: jest.fn(), push: jest.fn(), replace: jest.fn(), goBack: jest.fn(), canGoBack: jest.fn(() => true), popTo: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), addListener: () => () => {}, isFocused: () => true };

type Prefs = { schedule: Schedule; cadencePauses: string[]; favoriteSports: string[]; weeklyGoalSessions: number };
type Monde = { compte: string; prefs: Prefs; logs: TrainingLog[]; goals: Goal[]; charge: boolean; /** Une lecture sans réponse ni copie : refusée par le serveur, ou en attente du réseau. */ panne: { journal?: Error | "reseau"; objectifs?: Error | "reseau" }; coverage: object | null; enLigne: boolean; refus: Error | null; fusion: boolean };
const DEPART: Monde = { compte: "owner-a", prefs: { schedule: {}, cadencePauses: [], favoriteSports: [], weeklyGoalSessions: 4 }, logs: [], goals: [], charge: false, panne: {}, coverage: null, enLigne: true, refus: null, fusion: false };
export const monde: Monde = { ...DEPART };
/** Ce qui a été envoyé, dans l'ordre. */
export const ecrits: { prefs: Partial<Prefs> }[] = [];
export const objectifsEcrits: { fields: Partial<Goal>; old?: Goal | null }[] = [];

const abonnes = new Set<() => void>();
let version = 0;
const changer = (plus: Partial<Monde>) => { Object.assign(monde, plus); version++; for (const f of abonnes) f(); };
export const poser = (plus: Partial<Monde>) => act(() => changer(plus));
const useMonde = () => { useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f); }, () => version); return monde; };
const vus = new WeakMap<object, TrainingLog[]>();
const actives = (l: TrainingLog[]) => { if (!vus.has(l)) vus.set(l, Progress.activeLogs(l)); return vus.get(l)!; };
const calme = { isLoading: false, isRefetching: false, isFetching: false, error: null, refetch: jest.fn(async () => {}) };

/** Ce que rend TanStack Query quand rien n'est arrivé : une erreur, ou une pause sans erreur tant que le réseau manque. */
const sansReponse = (p: Error | "reseau") => ({ data: undefined, error: p === "reseau" ? null : p, fetchStatus: p === "reseau" ? "paused" : "idle", refetch: mockRelire });
export const mockRelire = jest.fn(async () => {});

/** À la place de src/data/hooks. */
export const hooks = () => ({
  ...jest.requireActual("../src/data/hooks"),
  useLogs: () => { const m = useMonde(); return { ...calme, data: m.charge ? undefined : m.logs, isLoading: m.charge, isFetching: m.charge, ...(m.panne.journal ? sansReponse(m.panne.journal) : {}), logs: m.logs, active: actives(m.logs), archived: [], coverage: m.coverage }; },
  usePrefs: () => useMonde().prefs,
  useGoals: () => { const m = useMonde(); return { ...calme, data: m.goals, ...(m.panne.objectifs ? sansReponse(m.panne.objectifs) : {}) }; },
  useSavePrefs: () => ({ isPending: false, mutateAsync: async ({ prefs }: { prefs: Partial<Prefs> }) => {
    if (monde.refus) throw monde.refus;
    ecrits.push(JSON.parse(JSON.stringify({ prefs })));
    changer({ prefs: { ...monde.prefs, ...prefs } });
    return monde.fusion ? { scheduleMerged: true } : {};
  } }),
  useSaveGoal: () => ({ isPending: false, mutateAsync: async ({ fields, old }: { fields: Partial<Goal>; old?: Goal | null }) => {
    if (monde.refus) throw monde.refus;
    objectifsEcrits.push({ fields: { ...fields }, old });
    const g = (old ? { ...old, ...fields, revision: (old.revision ?? 1) + 1 } : { id: `nouveau-${objectifsEcrits.length}`, revision: 1, archived_at: null, ...fields }) as Goal;
    changer({ goals: old ? monde.goals.map((x) => (x.id === old.id ? g : x)) : [...monde.goals, g] });
    return g;
  } }),
});

/** Ce que le téléphone garde des réponses du serveur : la courte mémoire du coach y est (L8). Neuf à chaque essai. */
export const garde = { qc: new QueryClient() };

/** Un jeudi à midi, comme les maquettes : le 24 décembre 2026. */
export const JEUDI = new Date(2026, 11, 24, 12);
let n = 0;
export const seance = (jour: string, plus: object = {}) => ({ id: `s${++n}`, user_id: "owner-a", archived_at: null, revision: 1, xp: 300, syncStatus: "confirmed", sport: "running", unit: "km", val: 8, date: new Date(`${jour}T09:00:00`).toISOString(), details: { duration: 44 }, ...plus }) as unknown as TrainingLog;
export const muscu = (jour: string, min = 65, plus: object = {}) => seance(jour, { sport: "muscu_gym", unit: "min", val: min, details: { duration: min }, ...plus });

export async function partir(now: Date = JEUDI, plus: Partial<Monde> = {}) {
  jest.useFakeTimers({ now, doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] });
  setLocaleForTests("fr"); jest.clearAllMocks();
  mockNav.canGoBack.mockReturnValue(true);
  ecrits.length = 0; objectifsEcrits.length = 0; n = 0;
  Object.assign(monde, DEPART, plus, { prefs: { ...DEPART.prefs, ...plus.prefs } });
  version++;
  garde.qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
}
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
export const attendre = (ms = 700) => act(async () => { jest.advanceTimersByTime(ms); await Promise.resolve(); });
export async function montrer(ecran: ReactElement) {
  render(<QueryClientProvider client={garde.qc}><SafeAreaProvider initialMetrics={metrics}><ToastProvider>{ecran}</ToastProvider></SafeAreaProvider></QueryClientProvider>);
  await attendre(50);
}

/* Les espaces insécables et les liens de mots ne comptent pas dans une comparaison. */
export const plat = (s: unknown) => String(s ?? "").replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "");
const lire = (x: unknown, out: string[] = []): string[] => { if (typeof x === "string") out.push(x); else if (Array.isArray(x)) x.forEach((y) => lire(y, out)); else if (x && typeof x === "object") lire((x as { children?: unknown }).children, out); return out; };
export const textes = () => plat(lire(screen.toJSON()).join(" ")).replace(/ +/g, " ");
type Noeud = { children: unknown[] };
const mots = (x: unknown): string => (typeof x === "string" ? x : ((x as Noeud).children ?? []).map(mots).join(" "));
/** Les mots d'une partie de l'écran. */
export const dans = (id: string) => plat(mots(screen.getByTestId(id))).replace(/ +/g, " ").trim();
export const dit = (id: string) => plat(screen.getByTestId(id).props.accessibilityLabel);
