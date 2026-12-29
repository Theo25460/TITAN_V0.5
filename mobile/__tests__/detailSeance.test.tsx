/* L3, le détail d'une séance (PRO-16, 17, 18, 21, 22, 23, ACS-01, ACS-02) : le tracé d'abord, six mesures au plus, une phrase ou rien, le
   découpage, puis « Refaire ». Corriger, archiver et signaler sont dans le menu. Le vrai écran, des séances inventées. */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Linking, StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Alert } from "../src/components/Dialog";
import { ToastProvider } from "../src/components/Toast";
import type { TrainingLog } from "../src/core/types";
import { setLocaleForTests } from "../src/i18n";
import { recordText } from "../src/core/moment";
import { climbLabel } from "../src/core/session";
import { lieuEscalade, mesuresDetail } from "../src/lib/detailSeance";
import { encodeTrack, type Track } from "../src/lib/gpsTrack";

const mockApi = { routeForEvent: jest.fn(), routeGet: jest.fn(), sessionMatches: jest.fn(), sessionChanges: jest.fn() };
const mockState: { logs: TrainingLog[]; archived: TrainingLog[] } = { logs: [], archived: [] };
const mockQueue: { owner: string; sending: boolean; items: unknown[] } = { owner: "owner-a", sending: false, items: [] };
let mockOnline = true;
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), routeForEvent: (...a: unknown[]) => mockApi.routeForEvent(...a), routeGet: (...a: unknown[]) => mockApi.routeGet(...a), sessionMatches: (...a: unknown[]) => mockApi.sessionMatches(...a), sessionChanges: (...a: unknown[]) => mockApi.sessionChanges(...a) }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", isDiscovery: false }) }));
jest.mock("../src/data/queue", () => ({ ...jest.requireActual("../src/data/queue"), useQueue: () => mockQueue }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => mockOnline }));
jest.mock("../src/data/hooks", () => ({
  ...jest.requireActual("../src/data/hooks"),
  useLogs: () => ({ logs: mockState.logs, archived: mockState.archived, data: [...mockState.logs, ...mockState.archived], isError: false, isFetching: false, refetch: jest.fn() }),
  useProfile: () => ({ data: { id: "owner-a", username: "Camille" } }),
}));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SessionDetailScreen } = require("../src/screens/session/SessionDetailScreen");
const { FeedbackScreen } = require("../src/screens/settings/FeedbackScreen");
const { openCarte } = require("../src/data/carte");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 412, height: 915 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const id = (i: number) => `abcdef${String(i).padStart(2, "0")}-0000-4000-8000-000000000000`;
const row = (i: number, sport: string, date: string, o: Partial<TrainingLog> = {}): TrainingLog => ({
  id: id(i), client_event_id: id(i), user_id: "owner-a", sport, category: "cardio", unit: "min", val: 30, xp: 10, revision: 1, archived_at: null, syncStatus: "confirmed", date, details: { duration: 30 }, ...o,
}) as TrainingLog;
const course = (i: number, date: string, km: number, minutes: number, details: object = {}): TrainingLog => row(i, "running", date, { unit: "km", val: km, xp: 886, details: { duration: minutes, ...details } as never });
const nav = { navigate: jest.fn(), push: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setOptions: jest.fn(), canGoBack: () => true };
const boite = (enfant: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <SafeAreaProvider initialMetrics={metrics}><ToastProvider>{enfant}</ToastProvider></SafeAreaProvider>
  </QueryClientProvider>,
);
const show = async (log: TrainingLog, autres: TrainingLog[] = []) => {
  if (log.archived_at) { mockState.logs = autres; mockState.archived = [log]; } else { mockState.logs = [log, ...autres]; mockState.archived = []; }
  boite(<SessionDetailScreen navigation={nav} route={{ key: "k", name: "SessionDetail", params: { id: log.id } }} />);
  await act(async () => {});
};
const plat = (s: string) => s.replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "");
const lire = (x: unknown): string => (typeof x === "string" ? x : Array.isArray(x) ? x.map(lire).join(" ") : x && typeof x === "object" ? lire((x as { children?: unknown }).children) : "");
const textes = () => plat(lire(screen.toJSON())).replace(/\s+/g, " ");
const dits = (testID: string | RegExp) => screen.queryAllByTestId(testID).map((x) => plat(String(x.props.accessibilityLabel)));
const mesures = () => dits(/^mesure-/);
const phrase = () => (screen.queryByTestId("detail-phrase") ? plat(texteDe("detail-phrase")) : null);
const texteDe = (testID: string) => { const noeuds: string[] = []; const va = (n: { children?: unknown[] } | string) => { if (typeof n === "string") noeuds.push(n); else (n.children ?? []).forEach((c) => va(c as never)); }; va(screen.getByTestId(testID) as never); return noeuds.join(""); };
/** L'ordre des repères à l'écran, de haut en bas. */
const ordre = () => { const vus: string[] = []; const va = (n: unknown): void => { if (Array.isArray(n)) return n.forEach(va); if (!n || typeof n !== "object") return; const { props, children } = n as { props?: { testID?: string }; children?: unknown }; if (props?.testID?.startsWith("detail-")) vus.push(props.testID); va(children); }; va(screen.toJSON()); return vus; };

/** Une trace d'un kilomètre toutes les `s` secondes, un point toutes les dix secondes. */
function trace(secondes: number[]): Track {
  const t0 = Date.UTC(2026, 11, 22, 7, 10), segs: Track["segs"] = [[]];
  let t = t0, m = 0;
  for (const s of secondes) for (let k = 0; k < s / 10; k++) { segs[0]!.push({ lat: 45 + m / 111320, lon: 5.7, t, alt: null, altAcc: null, acc: 5 } as never); t += 10_000; m += 1000 / (s / 10); }
  segs[0]!.push({ lat: 45 + m / 111320, lon: 5.7, t, alt: null, altAcc: null, acc: 5 } as never);
  return { segs, rejected: 0 };
}

beforeAll(() => { jest.useFakeTimers({ now: new Date(2026, 11, 24, 12), doNotFake: ["nextTick", "setImmediate", "clearImmediate", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame", "performance"] }); });
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks(); setLocaleForTests("fr"); mockOnline = true; mockQueue.items = [];
  mockApi.routeForEvent.mockResolvedValue(null); mockApi.routeGet.mockResolvedValue(null); mockApi.sessionMatches.mockResolvedValue([]); mockApi.sessionChanges.mockResolvedValue([]);
});

const CINQ = [1, 2, 3, 4, 5].map((k) => course(20 + k, `2026-12-${String(k * 3).padStart(2, "0")}T07:00:00Z`, 11, 61 + 11 * 5 / 60));

test("PRO-16 : le tracé en premier sous le retour et les actions, puis le nom, la note, les mesures, la phrase, le découpage et « Refaire »", async () => {
  mockApi.routeForEvent.mockResolvedValue({ id: "route-1" });
  mockApi.routeGet.mockResolvedValue({ id: "route-1", track: encodeTrack(trace([342, 333, 330])) });
  await show(course(1, "2026-12-22T07:10:00Z", 11.3, 62 + 14 / 60, { elevation: 96, bio: { rpe: 6 }, extras: { avg_hr: 151 }, note: "Bonnes jambes." }));
  await waitFor(() => expect(screen.getByTestId("detail-trace")).toBeTruthy());
  expect(ordre()).toEqual(["detail-retour", "detail-share", "detail-menu", "detail-trace", "detail-titre", "detail-xp", "detail-note", "detail-mesures", "detail-km", "detail-refaire"]);
  fireEvent.press(screen.getByTestId("detail-trace"));
  expect(nav.navigate).toHaveBeenLastCalledWith("Route", { id: "route-1" });
  fireEvent.press(screen.getByTestId("detail-retour"));
  expect(nav.goBack).toHaveBeenCalledTimes(1);
});

test("N4, carte ouverte : le tracé en couleur prend la place du dessin, et un toucher ouvre toujours le parcours", async () => {
  mockApi.routeForEvent.mockResolvedValue({ id: "route-1" });
  mockApi.routeGet.mockResolvedValue({ id: "route-1", track: encodeTrack(trace([342, 333, 330])) });
  act(() => openCarte(true));
  try {
    await show(course(1, "2026-12-22T07:10:00Z", 11.3, 62 + 14 / 60));
    fireEvent.press(await screen.findByTestId("carte-ouvrir"));
    expect(nav.navigate).toHaveBeenLastCalledWith("Route", { id: "route-1" });
    expect(screen.queryByTestId("detail-trace")).toBeNull();
    // Le reste de la fiche ne bouge pas.
    expect(screen.getByTestId("detail-km")).toBeTruthy();
  } finally { act(() => openCarte(false)); }
});

// F39 (changé exprès) : une distance sans tracé n'a plus de dessin, le signe du sport suffit ; un trait bleu se prenait pour un parcours.
test("sans tracé : aucun dessin de parcours, le signe du sport, le nom, la date, six mesures au plus", async () => {
  await show(course(1, "2026-12-22T07:10:00Z", 11.3, 62 + 14 / 60, { elevation: 96, bio: { rpe: 6 }, extras: { avg_hr: 151, stroke_rate: 170 } }));
  expect(screen.queryByTestId("detail-trace")).toBeNull();
  expect(screen.queryByTestId("detail-image")).toBeNull();
  expect(screen.getByTestId("detail-sport")).toBeTruthy();
  expect(textes()).toMatch(/Course à pied/);
  expect(textes()).toMatch(/Mardi 22 décembre, 07:10/);
  expect(mesures()).toEqual(["Distance, 11,3 km", "Durée, 1:02:14", "Allure, 5:30 /km", "Dénivelé, 96 m", "Cardio moyen, 151", "Ressenti, 6 sur 10, Assez soutenu"].map((s) => (s.startsWith("Ressenti") ? expect.stringMatching(/^Ressenti, 6 sur 10/) : s)));
});

test("PRO-17, PRO-22, PRO-23 : « +886 XP », et jamais un serveur, une règle, une méthode ou un identifiant", async () => {
  await show(course(1, "2026-12-22T07:10:00Z", 11.3, 62, { serverReward: { xp: 886 }, bio: { rpe: 6 }, credits: 40 }), CINQ);
  expect(plat(texteDe("detail-xp"))).toBe("+886 XP");
  fireEvent.press(screen.getByTestId("detail-menu"));
  for (const langue of ["fr", "en", "de"] as const) {
    act(() => setLocaleForTests(langue));
    expect(textes()).not.toMatch(/serveur|server|officiel|official|offiziell|règle|rule|Regel|méthode|médiane|median|référence|reference|Referenz|intensit|abcdef/i);
    expect(textes()).not.toMatch(/[{}]/);
  }
});

test("un plafond et une séance historique se disent en peu de mots", async () => {
  await show(course(1, "2026-12-22T07:10:00Z", 11.3, 62, { dailyCapped: true }));
  expect(plat(texteDe("detail-xp"))).toBe("+886 XP, plafond atteint");
  screen.unmount();
  await show({ ...course(1, "2025-01-22T07:10:00Z", 11.3, 62, { historical: true }), xp: 0 });
  expect(plat(texteDe("detail-xp"))).toBe("Sans XP");
});

test("PRO-17 : une phrase quand la séance progresse ou tient, dans les trois langues", async () => {
  // Une sortie plus rapide est passée entre-temps : la comparaison se fait à la médiane des dernières, pas à un record.
  const allure = (s: number) => (11 * s) / 60, trois = [340, 330, 340].map((s, k) => course(20 + k, `2026-12-0${3 * (k + 1)}T07:00:00Z`, 11, allure(s)));
  await show(course(1, "2026-12-22T07:10:00Z", 11, allure(331)), trois);
  expect(phrase()).toBe("9 s par kilomètre plus vite que tes 3 dernières sorties de cette distance.");
  act(() => setLocaleForTests("en"));
  expect(phrase()).toBe("9 s per kilometre faster than your last 3 outings of this distance.");
  act(() => setLocaleForTests("de"));
  expect(phrase()).toBe("9 s pro Kilometer schneller als bei deinen letzten 3 Einheiten dieser Distanz.");
  screen.unmount(); setLocaleForTests("fr");
  await show(course(1, "2026-12-22T07:10:00Z", 11, allure(338)), trois);
  expect(phrase()).toBe("Même allure que tes 3 dernières sorties de cette distance.");
});

test("PRO-17 : la plus rapide depuis un mois nommé", async () => {
  const mois = [9, 10, 11].map((m, k) => course(30 + k, `2026-${String(m).padStart(2, "0")}-05T07:00:00Z`, 11, 63)), plus = [6, 12].map((d, k) => course(40 + k, `2026-11-${String(d).padStart(2, "0")}T07:00:00Z`, 11, 63));
  await show(course(1, "2026-12-22T07:10:00Z", 11, 60), [...mois, ...plus]);
  expect(phrase()).toBe("Ta sortie la plus rapide sur cette distance depuis septembre.");
  expect(phrase()!.split(" ").length).toBeLessThanOrEqual(12);
});

test("PRO-18 : une séance moins bonne ne reçoit aucun commentaire, le chiffre reste", async () => {
  await show(course(1, "2026-12-22T07:10:00Z", 11, 75), CINQ);
  expect(phrase()).toBeNull();
  expect(mesures()).toContain("Allure, 6:49 /km");
  expect(textes()).not.toMatch(/moins|baisse|recul|lent|plus bas|dommage/i);
});

test("PRO-16, ACS-02 : kilomètre par kilomètre, le temps écrit, le plus rapide nommé, la barre la plus longue", async () => {
  const splits = [342, 333, 330, 324, 321, 326, 318].map((s, k) => ({ index: k + 1, distanceKm: 1, durationSeconds: s }));
  await show(course(1, "2026-12-22T07:10:00Z", 7.3, 40, { gpxStats: { splits: [...splits, { index: 8, distanceKm: 0.3, durationSeconds: 100 }] } }));
  expect(textes()).toMatch(/Kilomètre par kilomètre/);
  const lignes = dits(/^km-\d/);
  expect(lignes).toHaveLength(8);
  expect(lignes[0]).toBe("Kilomètre 1, 5:42");
  expect(lignes[6]).toBe("Kilomètre 7, 5:18, le plus rapide");
  expect(lignes[7]).toBe("0,3 km, 1:40");
  const longueur = (k: number) => parseFloat(String(StyleSheet.flatten(within(screen.getByTestId(`km-${k}`)).getByTestId("km-barre").props.style).width));
  expect(longueur(7)).toBe(100);
  expect(longueur(1)).toBeLessThan(longueur(2));
});

test("les kilomètres d'un tracé enregistré, et la liste entière d'une longue sortie en un toucher", async () => {
  mockApi.routeForEvent.mockResolvedValue({ id: "route-1" });
  mockApi.routeGet.mockResolvedValue({ id: "route-1", track: encodeTrack(trace(Array.from({ length: 15 }, (_, k) => 300 + k * 10))) });
  await show(course(1, "2026-12-22T07:10:00Z", 15, 90));
  await waitFor(() => expect(dits(/^km-\d/)).toHaveLength(12));
  expect(dits(/^km-\d/)[0]).toMatch(/^Kilomètre 1, (4:59|5:00|5:01), le plus rapide$/);
  fireEvent.press(screen.getByRole("button", { name: /^Voir les 1[56] kilomètres$/ }));
  await waitFor(() => expect(dits(/^km-\d/).length).toBeGreaterThan(24));
});

test("PRO-16 : les séries en tableau, une ligne par série, la charge et les répétitions en colonnes", async () => {
  await show(row(1, "muscu_gym", "2026-12-21T18:00:00Z", { unit: "kg", val: 80, details: { duration: 65, exercises: [
    { name: "Squat", kind: "weighted", variant: "barre haute", volume: 1200, setRows: [{ weight: 80, reps: 5, rir: 2 }, { weight: 82.5, reps: 5, rir: 1 }] },
    { name: "Gainage", kind: "hold", setRows: [{ seconds: 45, reps: 0 }] },
  ] } as never }));
  expect(dits(/^serie-/)).toEqual(["Série 1, kg 80, reps 5, En réserve 2", "Série 2, kg 82,5, reps 5, En réserve 1", "Série 1, Durée 45 s"]);
  expect(textes()).toMatch(/Squat, barre haute/);
  expect(textes()).toMatch(/1,2 t/);
});

test("PRO-21 : aucun bouton pleine largeur ; « Refaire » reprend la séance", async () => {
  await show(course(1, "2026-12-22T07:10:00Z", 11.3, 62));
  const refaire = screen.getByTestId("detail-refaire");
  expect(StyleSheet.flatten(refaire.props.style).alignSelf).toBe("flex-start");
  expect(screen.queryAllByRole("button").map((b) => b.props.testID).filter(Boolean)).toEqual(["detail-retour", "detail-share", "detail-menu", "detail-refaire"]);
  fireEvent.press(refaire);
  expect(nav.navigate).toHaveBeenLastCalledWith("SessionForm", { sport: "running", duplicateOf: id(1) });
  fireEvent.press(screen.getByTestId("detail-share"));
  expect(nav.navigate).toHaveBeenLastCalledWith("ShareStory", expect.objectContaining({ kind: "session" }));
});

test("le menu : corriger, les séances comparables, les modifications, archiver, signaler", async () => {
  mockApi.sessionChanges.mockResolvedValue([{ revision: 2, at: "2026-12-23T10:00:00Z", changes: [{ field: "note", from: null, to: null }] }]);
  await show({ ...course(1, "2026-12-22T07:10:00Z", 11, 75), revision: 2 }, CINQ);
  await waitFor(() => expect(mockApi.sessionChanges).toHaveBeenCalled());
  const ouvrir = () => fireEvent.press(screen.getByTestId("detail-menu"));
  ouvrir();
  await waitFor(() => expect(screen.getAllByTestId(/^menu-/).map((x) => x.props.testID)).toEqual(["menu-corriger", "menu-comparables", "menu-modifications", "menu-archiver", "menu-anomalie"]));
  fireEvent.press(screen.getByTestId("menu-corriger"));
  expect(nav.navigate).toHaveBeenLastCalledWith("SessionEdit", { id: id(1) });
  ouvrir(); fireEvent.press(screen.getByTestId("menu-comparables"));
  await waitFor(() => expect(dits(/^comparable-/).length).toBe(5));
  fireEvent.press(screen.getAllByTestId(/^comparable-/)[0]!);
  expect(nav.push).toHaveBeenLastCalledWith("SessionDetail", { id: id(25) });
  ouvrir(); fireEvent.press(screen.getByTestId("menu-modifications"));
  await waitFor(() => expect(screen.getAllByTestId("changes-entry")).toHaveLength(1));
  fireEvent.press(screen.getByTestId("sheet-close"));
  ouvrir(); fireEvent.press(screen.getByTestId("menu-anomalie"));
  expect(nav.navigate).toHaveBeenLastCalledWith("Feedback", { seance: { id: id(1), sport: "running", date: "2026-12-22T07:10:00Z" } });
});

test("hors ligne : corriger et archiver le disent et ne font rien", async () => {
  mockOnline = false;
  await show(course(1, "2026-12-22T07:10:00Z", 11.3, 62));
  fireEvent.press(screen.getByTestId("detail-menu"));
  for (const x of ["menu-corriger", "menu-archiver"]) {
    expect(plat(texteDe(x))).toMatch(/Connexion nécessaire/);
    fireEvent.press(screen.getByTestId(x));
  }
  expect(nav.navigate).not.toHaveBeenCalled();
});

test("deux sources à départager se voient sur la fiche, sans règle ni recouvrement", async () => {
  mockApi.sessionMatches.mockResolvedValue([{ source: "health_connect", external_id: "hc-1", status: "linked", log_id: id(1), linked_log_id: id(1), split_log_id: null, sport: "running", started_at: "2026-12-22T07:12:00Z", ended_at: "2026-12-22T08:10:00Z", minutes: 58, km: 11.2, match_rule: "v1", match_overlap: 0.9, needs_review: true, reasons: [], decision: null, decided_at: null, events: [] }]);
  await show(course(1, "2026-12-22T07:10:00Z", 11.3, 62));
  await waitFor(() => expect(screen.getByTestId("detail-verifier")).toBeTruthy());
  fireEvent.press(screen.getByTestId("detail-verifier"));
  await waitFor(() => expect(screen.getByTestId("match-card")).toBeTruthy());
  expect(textes()).not.toMatch(/Règle|Recouvrement|serveur/i);
  // Un iPhone ne montre qu'une fenêtre à la fois : la feuille se ferme avant la question.
  const question = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  fireEvent.press(screen.getByTestId("match-distinct"));
  expect(screen.queryByTestId("match-card")).toBeNull();
  await waitFor(() => expect(question).toHaveBeenCalledTimes(1));
  question.mockRestore();
});

test("une séance pas encore envoyée : son état et l'action, ni correction ni archive, aucun « + »", async () => {
  mockQueue.items = [{ key: "k1", status: "error", attempts: 2, queuedAt: "2026-12-22T08:00:00Z", lastAttemptAt: "2026-12-22T09:00:00Z", reason: "Distance trop longue", code: "22023", payload: { details: { client_event_id: id(1) } } }];
  await show({ ...course(1, "2026-12-22T07:10:00Z", 11.3, 62), syncStatus: "error" });
  expect(screen.getByTestId("sync-card")).toBeTruthy();
  expect(textes()).toMatch(/Refusée : à corriger/);
  expect(textes()).toMatch(/Distance trop longue/);
  expect(textes()).not.toMatch(/serveur|Référence|abcdef|\+\d+ XP/i);
  expect(screen.queryByTestId("detail-share")).toBeNull();
  fireEvent.press(screen.getByTestId("sync-correct"));
  expect(nav.navigate).toHaveBeenLastCalledWith("SessionForm", { sport: "running", duplicateOf: id(1), replaces: "k1" });
  fireEvent.press(screen.getByTestId("detail-menu"));
  expect(screen.queryByTestId("menu-corriger")).toBeNull();
  expect(screen.queryByTestId("menu-archiver")).toBeNull();
});

test("PRO-23 : l'identifiant part dans le message à l'assistance, jamais à l'écran", async () => {
  const ouvrir = jest.spyOn(Linking, "openURL").mockResolvedValue(true as never);
  boite(<FeedbackScreen navigation={nav} route={{ key: "f", name: "Feedback", params: { seance: { id: id(1), sport: "running", date: "2026-12-22T07:10:00Z" } } }} />);
  expect(textes()).toMatch(/Course à pied, 22 décembre 2026/);
  expect(textes()).not.toMatch(/abcdef/);
  fireEvent.changeText(screen.getByTestId("feedback-text"), "La distance affichée est fausse.");
  await act(async () => { fireEvent.press(screen.getByTestId("feedback-send")); });
  expect(decodeURIComponent(String(ouvrir.mock.calls[0]![0]))).toMatch(/abcdef01/);
  ouvrir.mockRestore();
});

test("une valeur longue (« 1 Std. 01 Min. ») passe la grille sur deux colonnes au lieu de se couper", async () => {
  const ecran = jest.spyOn(require("react-native"), "useWindowDimensions").mockReturnValue({ width: 412, height: 915, scale: 2, fontScale: 1 });
  const largeur = () => (StyleSheet.flatten(screen.getByTestId("mesure-duration").props.style) as { width: string }).width;
  await show(course(1, "2026-11-08T10:00:00Z", 11, 61));
  expect(largeur()).toBe(`${100 / 3}%`);
  screen.unmount();
  act(() => setLocaleForTests("de"));
  await show(course(1, "2026-11-08T10:00:00Z", 11, 61));
  expect(largeur()).toBe("50%");
  act(() => setLocaleForTests("fr"));
  ecran.mockRestore();
});

const bloc = (i: number, date: string, cotation: string): TrainingLog => row(i, "bouldering", date, { val: 90, details: { duration: 90, extras: { climbing_discipline: "Bloc", grade_system: "Fontainebleau bloc", max_done: cotation, successful_routes: 5 } } as never });
test("un record de la séance : sa valeur, son gain, sa page ; une marque égalée n'en est pas un", async () => {
  const avant = [bloc(2, "2026-11-01T10:00:00Z", "6B")];
  await show(bloc(1, "2026-11-08T10:00:00Z", "6C"), avant);
  expect(dits(/^detail-record-grade/)).toEqual(["Meilleure cotation, avant 6B, 6C"]);
  expect(textes()).not.toMatch(/NaN|undefined/);
  fireEvent.press(screen.getByTestId(/^detail-record-grade/));
  expect(nav.navigate).toHaveBeenLastCalledWith("RecordPage", { sport: "bouldering", id: expect.stringMatching(/^grade:/) });
  screen.unmount();
  await show(bloc(1, "2026-11-08T10:00:00Z", "6B"), avant);
  expect(screen.queryByTestId("detail-records")).toBeNull();
  screen.unmount();
  await show(course(1, "2026-11-08T10:00:00Z", 10, 50), [course(2, "2026-11-01T10:00:00Z", 10, 51)]);
  expect(dits(/^detail-record-time/)).toEqual(["10 km, −1 min depuis novembre, 50:00"]);
});

test("escalade : la discipline et le lieu, deux informations au plus (DES-10)", () => {
  expect(lieuEscalade({ ...bloc(1, "2026-11-08T10:00:00Z", "6C"), details: { extras: { climbing_discipline: "Bloc", location: "Salle", grade_system: "Fontainebleau bloc" } } } as never)).toBe("Bloc, Salle");
});

test("escalade : l'échelle de la cotation reste dite, dans « Autres mesures », dans la langue de la personne", () => {
  const echelle = () => mesuresDetail(bloc(1, "2026-11-08T10:00:00Z", "6C")).autres.map((m) => `${m.nom} : ${m.valeur}`);
  expect(echelle()).toEqual(["Échelle : Fontainebleau bloc"]);
  act(() => setLocaleForTests("en"));
  expect(echelle()).toEqual([`Grading scale : ${climbLabel("Fontainebleau bloc")}`]);
  act(() => setLocaleForTests("fr"));
  expect(mesuresDetail(course(1, "2026-11-08T10:00:00Z", 10, 50)).autres.some((m) => m.id === "grade_system")).toBe(false);
});

test("R3 : une durée tapée sur un fichier GPX est dite « notée à la main », dans la langue de la personne", () => {
  const sortie = (gpxStats: object) => ({ ...course(1, "2026-11-08T10:00:00Z", 10, 50), details: { duration: 50, gpxStats } }) as never;
  const dite = (gpxStats: object) => mesuresDetail(sortie(gpxStats)).autres.map((m) => `${m.nom} : ${m.valeur}`);
  expect(dite({ movingMinutes: null, durationSource: "declared" })).toEqual(["Durée : Notée à la main"]);
  expect(dite({ movingMinutes: 50 })).toEqual([]);
  for (const [langue, attendu] of [["en", "Duration : Entered by hand"], ["de", "Dauer : Von Hand eingetragen"]] as const) {
    act(() => setLocaleForTests(langue));
    expect(dite({ movingMinutes: 40, durationSource: "declared" })).toEqual([attendu]);
  }
  act(() => setLocaleForTests("fr"));
});

test("une cotation s'écrit telle quelle partout où un record est nommé, jamais NaN", () => {
  expect(recordText({ unit: "", value: "6C" } as never)).toBe("6C");
  expect(plat(recordText({ unit: "km", value: 12 } as never))).toBe("12 km");
});
