/* F41 — « Montrer le tracé » dans l'application : mêmes situations que tests/traces-amis-donnees.test.mjs et tests/e2e/trace-amis.e2e.mjs côté site. Le serveur
   est simulé ; ses refus à lui sont dans sql/tests/300_friend_traces.sql. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { shouldPersist } from "../src/data/queryClient";
import { setLocaleForTests } from "../src/i18n";
import { CATALOGS } from "../src/i18n/messages";

jest.setTimeout(30000);
const mockRpc = jest.fn(), mockNet = { online: true }, mockJournal: { logs: Record<string, unknown>[] } = { logs: [] };
let mockCompte = "owner-a";
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: mockCompte }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => mockNet.online, isOnline: () => mockNet.online }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), usePreventRemove: jest.fn(), useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn() }) }));
jest.mock("../src/data/auth", () => ({ useOwner: () => mockCompte, useAuth: () => ({ owner: mockCompte, status: "signedIn", isDiscovery: false }) }));
jest.mock("../src/data/hooks", () => ({
  useLogs: () => ({ logs: mockJournal.logs, active: mockJournal.logs, confirmed: mockJournal.logs, archived: [], coverage: { complete: true } }),
  useProfile: () => ({ data: { level: 1, xp: 0, username: "Lina" } }),
  usePrefs: () => ({ weeklyGoalSessions: 7, cadencePauses: [] }),
  useSocial: () => ({ data: undefined }),
  useAdventure: () => ({ data: { owner: "owner-a", selected_world: null, level: 1, xp: 0, campaigns: [] }, isFetchedAfterMount: true, isFetching: false, isError: false }),
  useAdventureAction: () => ({ mutateAsync: jest.fn(async () => ({})) }),
  syncNow: jest.fn(async () => undefined),
}));
const SEANCE = "11111111-0000-4000-8000-000000000001";
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "owner-a", items: [], sending: false }), discard: jest.fn(), retryItem: jest.fn() }));
jest.mock("../src/data/receipts", () => ({ useReceipt: () => ({ log_id: "11111111-0000-4000-8000-000000000001", xp: 0, credits: 0, requested_xp: 0, level_after: 1, xp_after: 0, leveled_up: 0, reward_held: false }) }));
jest.mock("../src/components/ChoisirNom", () => ({ useNomAvant: () => async () => true }));
jest.mock("../src/ads/useSessionInterstitial", () => ({ useSessionInterstitial: () => async () => false }));
jest.mock("../src/lib/review", () => ({ maybeAskForReview: jest.fn(async () => false) }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { SessionResultScreen } = require("../src/screens/session/SessionResultScreen");
const { TraceAmis } = require("../src/components/TraceAmis");
const D = require("../src/data/tracesAmis") as typeof import("../src/data/tracesAmis");
const { _resetRpcMissing } = require("../src/data/api") as typeof import("../src/data/api");
/* eslint-enable @typescript-eslint/no-require-imports */

const DESSIN = { v: 1, w: 1000, h: 500, lines: [[0, 0, 500, 250, 1000, 500]] }, ENTIER = { v: 1, w: 1000, h: 600, lines: [[0, 0, 500, 250, 1000, 600]] };
const APERCU = { cut: { ...DESSIN, km: 7.4, s: 3240 }, whole: { ...ENTIER, km: null, s: null }, km: [8.2], min: [60], elsewhere: false };
const m = (n: number) => `22222222-0000-4000-8000-${String(n).padStart(12, "0")}`;
type Reponse = { data?: unknown; error?: { code?: string; message: string } | null };
/** Le serveur : ses drapeaux, et une réponse par fonction. */
const etat = { ouvert: true, rep: {} as Record<string, (p: Record<string, unknown>) => Reponse | Promise<Reponse>>, appels: [] as [string, Record<string, unknown>][] };
const appels = (nom: string) => etat.appels.filter(([n]) => n === nom).map(([, p]) => p);
const serveur = (nom: string, p: Record<string, unknown>) => {
  etat.appels.push([nom, p]);
  const r = nom === "titan_feature_flags_v1" ? { data: { flags: { "screens.traces_amis": etat.ouvert } }, error: null }
    : etat.rep[nom] ? etat.rep[nom]!(p) : { data: null, error: { code: "PGRST202", message: `Could not find the function public.${nom}` } };
  const promesse = Promise.resolve(r).then((x) => ({ data: x.data ?? null, error: x.error ?? null }));
  return Object.assign(promesse, { setHeader: () => promesse });
};
let client: QueryClient;
const enveloppe = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }}><ToastProvider>{children}</ToastProvider></SafeAreaProvider>
  </QueryClientProvider>
);
beforeEach(async () => {
  setLocaleForTests("fr"); jest.clearAllMocks(); _resetRpcMissing(); await AsyncStorage.clear();
  Object.assign(etat, { ouvert: true, rep: {}, appels: [] }); Object.assign(mockNet, { online: true }); mockCompte = "owner-a";
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  mockRpc.mockImplementation((n: string, p: Record<string, unknown>) => serveur(n, p ?? {}));
});
afterEach(() => client.clear());

/* ---------- Lire ---------- */
const cartes = (ids: string[], vu = true) => renderHook(({ l }: { l: string[] }) => l.map((i) => D.useTraceAmi(mockCompte, i, vu)), { wrapper: enveloppe, initialProps: { l: ids } }); // eslint-disable-line react-hooks/rules-of-hooks

test("les cartes d'une page se demandent ensemble, vingt au plus, chacune une seule fois", async () => {
  etat.rep.titan_moment_traces_v1 = () => ({ data: { [m(1)]: DESSIN } });
  const ids = Array.from({ length: 45 }, (_, i) => m(i + 1)), { result, rerender } = cartes(ids);
  await waitFor(() => expect(result.current[0]).toEqual(DESSIN));
  const lots = appels("titan_moment_traces_v1").map((p) => (p.p_ids as string[]).length);
  expect(lots).toEqual([20, 20, 5]);
  expect(result.current.slice(1).every((d) => d === null)).toBe(true);
  rerender({ l: ids });
  await act(async () => {});
  expect(appels("titan_moment_traces_v1")).toHaveLength(3);
});

test("un drapeau fermé, une carte hors de l'écran ou une absence de réseau : rien n'est demandé", async () => {
  etat.rep.titan_moment_traces_v1 = () => ({ data: { [m(1)]: DESSIN } });
  etat.ouvert = false;
  const a = cartes([m(1)]); await act(async () => {}); expect(a.result.current).toEqual([null]); a.unmount(); client.clear();
  etat.ouvert = true;
  const b = cartes([m(1)], false); await act(async () => {}); expect(b.result.current).toEqual([null]); b.unmount();
  mockNet.online = false;
  const c = cartes([m(1)]); await act(async () => {}); expect(c.result.current).toEqual([null]);
  expect(appels("titan_moment_traces_v1")).toHaveLength(0);
});

test("un serveur sans la migration, une panne ou une forme inconnue : pas de tracé, et aucune erreur", async () => {
  for (const rep of [undefined, () => ({ error: { code: "57014", message: "canceling statement" } }), () => ({ data: { [m(1)]: { v: 2, d: "M0 0" } } }), () => ({ data: [1] })] as (undefined | (() => Reponse))[]) {
    if (rep) etat.rep.titan_moment_traces_v1 = rep; else delete etat.rep.titan_moment_traces_v1;
    const v = cartes([m(1)]);
    await waitFor(() => expect(appels("titan_moment_traces_v1").length).toBeGreaterThan(0));
    await act(async () => {});
    expect(v.result.current).toEqual([null]);
    v.unmount(); client.clear(); _resetRpcMissing(); etat.appels = [];
  }
});

test("rien ne s'écrit sur le téléphone, et un autre compte ne reprend rien", async () => {
  etat.rep.titan_moment_traces_v1 = () => ({ data: { [m(1)]: DESSIN } });
  const v = cartes([m(1)]);
  await waitFor(() => expect(v.result.current[0]).toEqual(DESSIN));
  for (const q of client.getQueryCache().getAll().filter((x) => JSON.stringify(x.state.data ?? "").includes("lines"))) expect(shouldPersist(q.queryKey)).toBe(false);
  mockCompte = "owner-b"; etat.rep.titan_moment_traces_v1 = () => ({ data: {} });
  v.rerender({ l: [m(1)] });
  expect(v.result.current).toEqual([null]);
});

test("retirer : le dessin s'en va aussitôt, et rien n'est redemandé", async () => {
  etat.rep.titan_moment_traces_v1 = () => ({ data: { [m(1)]: DESSIN } });
  etat.rep.titan_moment_trace_remove_v1 = () => ({ data: true });
  const v = cartes([m(1)]);
  await waitFor(() => expect(v.result.current[0]).toEqual(DESSIN));
  await act(async () => { expect(await D.retirerTrace(client, "owner-a", m(1))).toBe(true); });
  await waitFor(() => expect(v.result.current).toEqual([null]));
  expect(appels("titan_moment_trace_remove_v1")).toEqual([{ p_moment: m(1) }]);
  expect(appels("titan_moment_traces_v1")).toHaveLength(1);
});

test("le dessin se lit comme une image, aux proportions fixes ; une forme inconnue ne dessine rien", () => {
  const v = render(<TraceAmis dessin={DESSIN} nom="Le tracé de Lina" />);
  const image = v.getByLabelText("Le tracé de Lina");
  expect(image.props.accessibilityRole).toBe("image");
  expect(JSON.stringify(v.toJSON())).toContain("M0 0L500 250 1000 500");
  v.rerender(<TraceAmis dessin={{ v: 1, w: 5000, h: 1, lines: [] }} nom="Le tracé de Lina" />);
  expect(v.queryByLabelText("Le tracé de Lina")).toBeNull();
});

/* ---------- Partager ---------- */
const fuseau = Intl.DateTimeFormat().resolvedOptions().timeZone;
const sortie = (jours: number, km: number, min: number) => { const id = jours ? `d${jours}` : SEANCE; return { id, client_event_id: id, sport: "running", val: km, unit: "km", date: new Date(Date.now() - jours * 86400000).toISOString(), timezone: fuseau, xp: 0, credits: 0, syncStatus: "confirmed", details: { val1: km, val2: min, duration: min } }; };
const AVANT = [sortie(60, 14.2, 86), sortie(39, 9.4, 40), sortie(32, 8, 34)];
const nav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), dispatch: jest.fn() };
async function resultat(logs = [...AVANT, sortie(0, 8.2, 60)]) {
  mockJournal.logs = logs;
  render(<SessionResultScreen navigation={nav} route={{ key: "r", name: "SessionResult", params: { eventId: SEANCE } }} />, { wrapper: enveloppe });
  await act(async () => {});
}
const toucher = async (id: string) => { const el = await screen.findByTestId(id); await act(async () => { fireEvent.press(el); }); await act(async () => {}); };
const amis = async () => { await toucher("result-share"); await toucher("share-friends"); };
const cocher = async (oui: boolean, id = "trace-montrer") => { const el = screen.getByTestId(id); await act(async () => { fireEvent(el, "valueChange", oui); fireEvent.press(el); }); };

test("drapeau fermé, serveur ancien ou séance sans tracé : le partage d'aujourd'hui, sans une question de plus", async () => {
  etat.rep.titan_moment_share = () => ({ data: m(9) });
  for (const prepare of [() => { etat.ouvert = false; }, () => { etat.ouvert = true; }, () => { etat.rep.titan_moment_trace_preview_v1 = () => ({ data: null }); }]) {
    etat.appels = []; client.clear(); _resetRpcMissing(); prepare();
    await resultat(); await amis();
    await waitFor(() => expect(appels("titan_moment_share")).toHaveLength(1));
    expect(screen.queryByTestId("trace-montrer")).toBeNull();
    expect(appels("titan_moment_share_trace_v1")).toHaveLength(0);
    if (!etat.ouvert) expect(appels("titan_moment_trace_preview_v1")).toHaveLength(0);
    screen.unmount();
  }
});

test("la case est éteinte ; sans la toucher, le partage part sans tracé", async () => {
  etat.rep.titan_moment_trace_preview_v1 = () => ({ data: APERCU });
  etat.rep.titan_moment_share = () => ({ data: m(9) });
  await resultat(); await amis();
  const c = await screen.findByTestId("trace-montrer");
  expect(c.props.accessibilityState?.checked ?? c.props.value).toBe(false);
  expect(screen.queryByLabelText("Le tracé que tes amis verront")).toBeNull();
  expect(screen.queryByTestId("trace-cacher")).toBeNull();
  expect(appels("titan_moment_share")).toHaveLength(0);
  await toucher("trace-partager");
  await waitFor(() => expect(appels("titan_moment_share")).toHaveLength(1));
  expect(appels("titan_moment_share_trace_v1")).toHaveLength(0);
  expect(appels("titan_moment_share")[0]).toMatchObject({ p_kind: "session", p_visibility: "friends", p_log_id: SEANCE });
});

const dessine = () => JSON.stringify(screen.toJSON());
test("allumée, elle montre le dessin exact, départ caché, et le partage part avec lui en une fois", async () => {
  etat.rep.titan_moment_trace_preview_v1 = () => ({ data: APERCU });
  etat.rep.titan_moment_share_trace_v1 = () => ({ data: m(9) });
  await resultat(); await amis();
  await screen.findByTestId("trace-montrer"); await cocher(true);
  expect(screen.getByLabelText("Le tracé que tes amis verront")).toBeTruthy();
  expect(dessine()).toContain("M0 0L500 250 1000 500");
  expect(screen.getByTestId("trace-cacher").props.accessibilityState).toMatchObject({ checked: true });
  // Le dessin est juste sous ce qui le montre, au-dessus de ce qui le change, comme sur le site.
  expect(dessine().indexOf("trace-montrer")).toBeLessThan(dessine().indexOf("Le tracé que tes amis verront")); expect(dessine().indexOf("Le tracé que tes amis verront")).toBeLessThan(dessine().indexOf("trace-cacher"));
  expect(screen.getByText("Tes amis voient les chiffres de la partie visible.")).toBeTruthy();
  const bouton = screen.getByTestId("trace-partager");
  await act(async () => { fireEvent.press(bouton); fireEvent.press(bouton); });
  await waitFor(() => expect(appels("titan_moment_share_trace_v1")).toHaveLength(1));
  expect(appels("titan_moment_share_trace_v1")[0]).toMatchObject({ p_log_id: SEANCE, p_sport: "running", p_hide_start: true });
  const dit = String(appels("titan_moment_share_trace_v1")[0]!.p_title);
  expect(dit).not.toMatch(/8,2|7:19|60 min|1 h/);
  expect(dit).toMatch(/7,4\skm/); expect(dit).toMatch(/54\smin/); expect(dit).toMatch(/7:18\s\/km/);
  expect(appels("titan_moment_share")).toHaveLength(0);
  await waitFor(() => expect(screen.queryByTestId("trace-partager")).toBeNull());
});

test("« Cacher le point de départ » décochée : le tracé part entier, avec les vrais chiffres, et une phrase le dit", async () => {
  etat.rep.titan_moment_trace_preview_v1 = () => ({ data: APERCU });
  etat.rep.titan_moment_share_trace_v1 = () => ({ data: m(9) });
  await resultat(); await amis();
  await screen.findByTestId("trace-montrer"); await cocher(true); await cocher(false, "trace-cacher");
  expect(dessine()).toContain("M0 0L500 250 1000 600");
  expect(screen.getByText("Le départ et l’arrivée se voient.")).toBeTruthy();
  await toucher("trace-partager");
  await waitFor(() => expect(appels("titan_moment_share_trace_v1")).toHaveLength(1));
  expect(appels("titan_moment_share_trace_v1")[0]).toMatchObject({ p_log_id: SEANCE, p_hide_start: false });
  expect(String(appels("titan_moment_share_trace_v1")[0]!.p_title)).toMatch(/8,2\skm/);
});

test("une zone privée reste cachée même départ montré ; éteindre le tracé cache de nouveau le départ", async () => {
  etat.rep.titan_moment_trace_preview_v1 = () => ({ data: { ...APERCU, whole: { ...ENTIER, km: 7.9, s: 3480 } } });
  await resultat(); await amis();
  await screen.findByTestId("trace-montrer"); await cocher(true); await cocher(false, "trace-cacher");
  expect(screen.getByText("Le départ se voit. Tes zones privées restent cachées.")).toBeTruthy();
  await cocher(false); expect(screen.queryByTestId("trace-cacher")).toBeNull();
  await cocher(true); expect(screen.getByTestId("trace-cacher").props.accessibilityState).toMatchObject({ checked: true });
});

test("un groupe, un défi ou une carte publique montre les vrais chiffres : une phrase le dit, tant que le départ est caché", async () => {
  etat.rep.titan_moment_trace_preview_v1 = () => ({ data: { ...APERCU, elsewhere: true } });
  await resultat(); await amis();
  await screen.findByTestId("trace-montrer"); await cocher(true);
  const phrase = "Chiffres de la partie visible. Ton groupe, tes défis ou ta carte publique montrent les vrais. Ton départ peut se deviner.";
  expect(screen.getByText(phrase)).toBeTruthy();
  await cocher(false, "trace-cacher"); expect(screen.queryByText(phrase)).toBeNull();
});

test.each(["TRACE_UNAVAILABLE", "TRACE_AGE"])("le serveur refuse le tracé (%s) : une phrase, plus de case, et le partage reste possible sans lui", async (refus) => {
  etat.rep.titan_moment_trace_preview_v1 = () => ({ data: APERCU });
  etat.rep.titan_moment_share_trace_v1 = () => ({ error: { code: "P0001", message: refus } });
  etat.rep.titan_moment_share = () => ({ data: m(9) });
  await resultat(); await amis();
  await screen.findByTestId("trace-montrer"); await cocher(true); await toucher("trace-partager");
  expect(await screen.findByText("Ce tracé ne peut plus être montré. Tu peux partager sans lui.")).toBeTruthy();
  expect(screen.queryByTestId("trace-montrer")).toBeNull();
  await toucher("trace-partager");
  await waitFor(() => expect(appels("titan_moment_share")).toHaveLength(1));
});

test("fermer ne partage rien, et la case est de nouveau éteinte la fois d'après", async () => {
  etat.rep.titan_moment_trace_preview_v1 = () => ({ data: APERCU });
  await resultat(); await amis();
  await screen.findByTestId("trace-montrer"); await cocher(true); await toucher("sheet-close");
  expect(appels("titan_moment_share_trace_v1")).toHaveLength(0);
  await amis();
  const c = await screen.findByTestId("trace-montrer");
  expect(c.props.accessibilityState?.checked ?? c.props.value).toBe(false);
});

test("un record se partage comme avant ; le partage automatique ne montre jamais de tracé", async () => {
  etat.rep.titan_moment_trace_preview_v1 = () => ({ data: APERCU });
  etat.rep.titan_moment_share = () => ({ data: m(9) });
  await resultat([...AVANT, sortie(0, 15.8, 98)]); await amis();
  await waitFor(() => expect(appels("titan_moment_share")).toHaveLength(1));
  expect(appels("titan_moment_share")[0]).toMatchObject({ p_kind: "record" });
  expect(appels("titan_moment_trace_preview_v1")).toHaveLength(0);
  screen.unmount(); etat.appels = [];
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  await (require("../src/lib/community") as typeof import("../src/lib/community")).writeAutoShare("owner-a", true);
  await resultat();
  await waitFor(() => expect(appels("titan_moment_share")).toHaveLength(1));
  expect(appels("titan_moment_trace_preview_v1")).toHaveLength(0);
  expect(appels("titan_moment_share_trace_v1")).toHaveLength(0);
});

test("les mots existent en trois langues", () => {
  for (const cle of ["session.trace.montrer", "session.trace.nom", "session.trace.sans", "session.trace.depart", "session.trace.departCache", "session.trace.departDevine", "session.trace.departMontre", "session.trace.departZones"]) {
    const mots = (["fr", "en", "de"] as const).map((l) => (CATALOGS[l] as Record<string, string>)[cle]);
    expect(mots.every(Boolean)).toBe(true); expect(new Set(mots).size).toBe(3);
  }
});
