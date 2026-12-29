/* F41 — les tracés choisis par des amis dans le Fil de l'application, « Retirer le tracé », et le partage depuis la page d'une sortie. Mêmes situations
   que tests/e2e/fil-traces.e2e.mjs côté site. Le serveur est simulé : ce qu'il refuse est dans sql/tests/300_friend_traces.sql. */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DialogHost, resetDialogs } from "../src/components/Dialog";
import { ToastProvider } from "../src/components/Toast";
import { CATALOGS } from "../src/i18n/messages";
import { partages, serveur, type Modele, type Serveur, TOUT } from "../test-fixtures/commune";
import { Alone } from "../test-fixtures/stack";

jest.setTimeout(30000);
const mockRpc = jest.fn(), mockNet = { online: true }, mockLogs: { active: unknown[]; logs: unknown[]; archived: unknown[]; data: unknown[] } = { active: [], logs: [], archived: [], data: [] };
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => mockNet.online, isOnline: () => mockNet.online }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn", isDiscovery: false, notice: null, clearNotice: () => undefined }) }));
jest.mock("../src/data/queue", () => ({ ...jest.requireActual("../src/data/queue"), useQueue: () => ({ owner: "owner-a", items: [] }) }));
jest.mock("../src/data/hooks", () => ({ ...jest.requireActual("../src/data/hooks"), useLogs: () => mockLogs, useProfile: () => ({ data: { username: "Camille" } }), usePrefs: () => ({}) }));
jest.mock("../src/screens/planning/donnees", () => ({ usePlanning: () => ({ schedule: { sessions: [] }, today: new Date().toISOString().slice(0, 10), ecrire: jest.fn() }) }));
jest.mock("../src/components/ChoisirNom", () => ({ ...jest.requireActual("../src/components/ChoisirNom"), useNomAvant: () => async () => true }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { CommunityScreen } = require("../src/screens/community/CommunityScreen");
const { SessionDetailScreen } = require("../src/screens/session/SessionDetailScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const LIGNE = { v: 1, w: 1000, h: 500, lines: [[0, 0, 500, 250, 1000, 500]] };
const cadre = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const id = (n: number) => `99999999-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** Les tracés que le serveur connaît, et ce qu'il répond quand on les demande (rien : tout de suite). */
let traces: Record<string, object>, retenir: Promise<unknown> | null, s: Serveur, client: QueryClient;
const allers: [string, object | undefined][] = [];
function monter(Ecran: unknown, params?: object, changer: Partial<Modele> = {}, ouvert = true) {
  s = serveur({ outings: [], ...changer, drapeaux: { "screens.traces_amis": ouvert, ...changer.drapeaux } }); allers.length = 0;
  mockRpc.mockImplementation((n: string, p?: Record<string, unknown>) => {
    if (s.m.absent.includes(n)) return s.rpc(n, p);
    if (n === "titan_moment_traces_v1") s.m.plus[n] = Object.fromEntries((p!.p_ids as string[]).filter((i) => traces[i]).map((i) => [i, traces[i]]));
    if (n === "titan_moment_trace_remove_v1") { s.m.plus[n] = !!traces[String(p!.p_moment)]; delete traces[String(p!.p_moment)]; }
    const r = s.rpc(n, p);
    if (n !== "titan_moment_traces_v1" || !retenir) return r;
    const plus_tard = retenir.then(() => r.setHeader());
    return Object.assign(plus_tard, { setHeader: () => plus_tard });
  });
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  render(<QueryClientProvider client={client}><SafeAreaProvider initialMetrics={cadre}><ToastProvider><Alone screen={Ecran as never} params={params} navigate={(n, p) => { allers.push([n, p]); }} /><DialogHost /></ToastProvider></SafeAreaProvider></QueryClientProvider>);
}
const lents = { timeout: 8000 };
const trouver = (testID: string) => screen.findByTestId(testID, undefined, lents);
const toucher = async (testID: string) => { const el = await trouver(testID); await act(async () => { fireEvent.press(el); }); };
const demandes = () => s.vers("titan_moment_traces_v1").map((p) => p.p_ids as string[]);
/** Des amis qui ne montrent pas leur semaine : les partages ouvrent le Fil. */
const calmes = () => serveur().m.amis.map((x) => ({ ...x, week_days: null, last_active: null }));
const fil = (n: number) => Array.from({ length: n }, (_, i) => ({ ...partages()[0]!, id: id(i + 1), title: "Course à pied", detail: "9,6 km en 48 min", replies: [], mine: i === 1, created_at: new Date(Date.now() - (i + 1) * 3600000).toISOString() }));
const lignes = () => (screen.getByTestId("community-feed").props.data as { trace?: unknown }[]);
beforeEach(() => { jest.clearAllMocks(); resetDialogs(); mockNet.online = true; traces = { [id(1)]: LIGNE, [id(2)]: LIGNE, [id(12)]: LIGNE }; retenir = null; Object.assign(mockLogs, { active: [], logs: [], archived: [], data: [] }); });

/** Le serveur ne répond qu'une fois lâché. */
const lent = () => { let lacher = () => {}; retenir = new Promise<void>((ok) => { lacher = ok; }); return () => act(async () => { lacher(); }); };
const dansPartage = (n: number, prefixe = "partage") => screen.queryAllByTestId("image-trace").filter((x) => { for (let p: typeof x | null = x; p; p = p.parent) if (p.props.testID === `${prefixe}-${id(n)}`) return true; return false; }).length;

test("le tracé arrive avec les mots, en une demande ; un partage sans tracé garde sa forme d'avant", async () => {
  const lacher = lent();
  monter(CommunityScreen, { vue: "fil" }, { moments: fil(3), amis: calmes() });
  await waitFor(() => expect(demandes()).toHaveLength(1), lents);
  expect(screen.queryByTestId(`partage-${id(1)}`)).toBeNull();
  await lacher();
  await trouver(`partage-${id(1)}`);
  expect([1, 2, 3].map((n) => dansPartage(n) > 0)).toEqual([true, true, false]);
  expect(screen.getAllByLabelText("La forme du parcours")).toHaveLength(2);
  expect(demandes()).toEqual([[id(1), id(2), id(3)]]);
});
test("une réponse trop lente n'arrête pas le Fil : les mots d'abord, le tracé les rejoint", async () => {
  const lacher = lent();
  monter(CommunityScreen, { vue: "fil" }, { moments: fil(3), amis: calmes() });
  await trouver(`partage-${id(1)}`);
  expect(screen.queryAllByTestId("image-trace")).toHaveLength(0);
  await lacher();
  await waitFor(() => expect(dansPartage(1)).toBeGreaterThan(0));
});
test("la suite arrive avec ses tracés, demandés d'avance, vingt au plus à la fois", async () => {
  monter(CommunityScreen, { vue: "fil" }, { moments: fil(14), parPage: 10, amis: calmes() });
  await trouver(`partage-${id(1)}`);
  const lacher = lent();
  await toucher("moments-more");
  await waitFor(() => expect(demandes()).toHaveLength(2));
  expect(lignes()).toHaveLength(3);
  await lacher();
  await waitFor(() => expect(lignes()).toHaveLength(10));
  // La page suivante vient du serveur : elle attend aussi les siens.
  const encore = lent();
  await toucher("moments-more");
  await waitFor(() => expect(demandes()).toHaveLength(3));
  expect(lignes()).toHaveLength(10);
  await encore();
  await waitFor(() => expect(lignes()).toHaveLength(14));
  expect(lignes().map((l) => Boolean(l.trace)).flatMap((oui, i) => (oui ? [i + 1] : []))).toEqual([1, 2, 12]);
  expect(demandes().every((d) => d.length <= 20)).toBe(true);
  expect(new Set(demandes().flat()).size).toBe(demandes().flat().length);
});
test("drapeau fermé, ou serveur sans la migration : le Fil d'avant, sans attendre et sans erreur", async () => {
  for (const [ouvert, absent] of [[false, []], [true, ["titan_moment_traces_v1"]]] as [boolean, string[]][]) {
    monter(CommunityScreen, { vue: "fil" }, { moments: fil(3), amis: calmes(), absent }, ouvert);
    await trouver(`partage-${id(1)}`);
    expect(screen.queryAllByTestId("image-trace")).toHaveLength(0);
    if (!ouvert) expect(demandes()).toHaveLength(0);
    await toucher(`partage-qui-${id(2)}`); await trouver("my-share");
    expect(screen.queryByTestId("remove-trace")).toBeNull();
    screen.unmount();
  }
});
test("« Retirer le tracé » : un toucher, le partage reste ; le partage d'à côté ne bouge pas", async () => {
  monter(CommunityScreen, { vue: "fil" }, { moments: fil(3), amis: calmes() });
  await toucher(`partage-qui-${id(2)}`);
  expect(screen.getByText("Seuls tes amis le voient. Ni note, ni santé, ni lieu.")).toBeTruthy();
  await toucher("remove-trace");
  await waitFor(() => expect(dansPartage(2)).toBe(0));
  expect(await screen.findByText("Tracé retiré. Ton partage reste.")).toBeTruthy();
  expect(s.vers("titan_moment_trace_remove_v1")).toEqual([{ p_moment: id(2) }]);
  expect(s.vers("titan_moment_delete")).toHaveLength(0);
  expect(screen.getByTestId(`partage-${id(2)}`)).toBeTruthy();
  expect(dansPartage(1)).toBeGreaterThan(0);
});
test("tirer pour relire : un tracé retiré par son ami disparaît", async () => {
  monter(CommunityScreen, { vue: "fil" }, { moments: fil(3), amis: calmes() });
  await waitFor(() => expect(dansPartage(1)).toBeGreaterThan(0), lents);
  delete traces[id(1)];
  await act(async () => { screen.getByTestId("community-feed").props.refreshControl.props.onRefresh(); });
  await waitFor(() => expect(dansPartage(1)).toBe(0));
  expect(dansPartage(2)).toBeGreaterThan(0);
});
test("le Fil d'avant, sans la Cordée commune, montre et retire de la même façon", async () => {
  const social = (await serveur({ amis: calmes() }).rpc("titan_social_overview").setHeader() as { data: object }).data;
  monter(CommunityScreen, { vue: "fil" }, { absent: TOUT, plus: { titan_social_overview: { ...social, moments: fil(3).map((m) => ({ ...m, visibility: "friends", author: { ...m.author, avatar: "scout" } })) } } });
  await waitFor(() => expect(dansPartage(1, "moment")).toBeGreaterThan(0), lents);
  await toucher(`moment-who-${id(2)}`);
  await toucher("remove-trace");
  await waitFor(() => expect(dansPartage(2, "moment")).toBe(0));
  expect(screen.getByTestId(`moment-${id(2)}`)).toBeTruthy();
});

/* ---------- La page d'une sortie ---------- */
const APERCU = { cut: { ...LIGNE, km: 7.4, s: 3240 }, whole: { ...LIGNE, km: null, s: null }, km: [8.2], min: [60], elsewhere: false }, COURSE = id(700);
async function sortie({ ouvert = true, recul = 1, plus = {} as Record<string, unknown> } = {}) {
  const date = new Date(Date.now() - recul * 86400000).toISOString(), log = { id: COURSE, client_event_id: COURSE, user_id: "owner-a", sport: "running", category: "cardio", unit: "km", val: 8.2, xp: 80, revision: 1, archived_at: null, syncStatus: "confirmed", date, details: { duration: 60 } };
  Object.assign(mockLogs, { active: [log], logs: [log], data: [log] });
  monter(SessionDetailScreen, { id: COURSE }, { plus: { titan_moment_trace_preview_v1: APERCU, titan_moment_share_trace_v1: id(900), titan_moment_share: id(901), ...plus } }, ouvert);
  await trouver("detail-share");
  await waitFor(() => expect(client.getQueryState(["server-flags", "owner-a"])?.status).toBe("success"));
  await act(async () => { await new Promise((ok) => setTimeout(ok, 0)); }); // la réponse, puis l'écran qui l'apprend
}
test("« Partager » propose l'image ou les amis, et le tracé part de là, départ caché", async () => {
  await sortie(); await toucher("detail-share");
  await toucher("share-friends");
  const c = await trouver("trace-montrer"); await act(async () => { fireEvent(c, "valueChange", true); fireEvent.press(c); });
  await toucher("trace-partager");
  await waitFor(() => expect(s.vers("titan_moment_share_trace_v1")).toHaveLength(1));
  const p = s.vers("titan_moment_share_trace_v1")[0]!;
  expect(p).toMatchObject({ p_log_id: COURSE, p_sport: "running", p_hide_start: true });
  expect(String(p.p_title)).toMatch(/7,4\skm/); expect(String(p.p_title)).not.toMatch(/8,2/);
  expect(await screen.findByText("Partagé avec tes amis")).toBeTruthy();
  expect(allers).toEqual([]);
});
test("l'image s'ouvre comme avant ; sans tracé à montrer, le partage part sans une question de plus", async () => {
  await sortie(); await toucher("detail-share"); await toucher("share-image");
  expect(allers.at(-1)).toEqual(["ShareStory", expect.objectContaining({ kind: "session" })]);
  screen.unmount();
  await sortie({ plus: { titan_moment_trace_preview_v1: null } }); await toucher("detail-share"); await toucher("share-friends");
  await waitFor(() => expect(s.vers("titan_moment_share")).toHaveLength(1));
  expect(s.vers("titan_moment_share")[0]).toMatchObject({ p_kind: "session", p_log_id: COURSE, p_visibility: "friends" });
  expect(screen.queryByTestId("trace-montrer")).toBeNull();
});
test("drapeau fermé, ou sortie de plus de trente jours : « Partager » ouvre l'image comme avant", async () => {
  for (const o of [{ ouvert: false }, { recul: 40 }]) {
    await sortie(o); await toucher("detail-share");
    expect(allers.at(-1)).toEqual(["ShareStory", expect.objectContaining({ kind: "session" })]);
    expect(screen.queryByTestId("share-friends")).toBeNull();
    screen.unmount();
  }
});
test("les mots existent en trois langues", () => {
  for (const cle of ["community.shares.whoTrace", "community.shares.removeTrace", "community.shares.traceRemoved"]) {
    const mots = (["fr", "en", "de"] as const).map((l) => (CATALOGS[l] as Record<string, string>)[cle]);
    expect(mots.every(Boolean)).toBe(true); expect(new Set(mots).size).toBe(3);
  }
});
