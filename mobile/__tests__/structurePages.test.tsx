/* N2 : la page d'une séance structurée, et ce que « Nouvelle séance » propose en plus. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "../src/components/Toast";
import type { Structuree } from "../src/core/structureTypes";
import type { SessionDetails, TrainingLog } from "../src/core/types";
import { changerModeles, chargerModeles, garderModele, oublierModeles, ouvrirStructure } from "../src/data/modeles";
import { recordsSeance } from "../src/lib/recordPhrases";
import { logs as fixtures } from "../test-fixtures/data";

const mockGo = jest.fn();
let mockLogs: TrainingLog[] = [], mockPrefs: Record<string, unknown> = {};
jest.mock("expo-crypto", () => ({ randomUUID: () => require("node:crypto").randomUUID() }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: mockGo, dispatch: jest.fn(), goBack: jest.fn() }) }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "a", useAuth: () => ({ owner: "a" }) }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), ownerRpc: async () => { throw Object.assign(new Error("absent"), { code: "PGRST202" }); } }));
jest.mock("../src/data/hooks", () => ({
  ...jest.requireActual("../src/data/hooks"),
  useLogs: () => ({ logs: mockLogs, active: mockLogs, confirmed: mockLogs, archived: [], data: mockLogs, isError: false, refetch: jest.fn() }),
  usePrefs: () => mockPrefs, useProfile: () => ({ data: null }), useUpdateSession: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));
jest.mock("../src/data/drafts", () => ({ useDraftSport: () => null }));
jest.mock("../src/data/live", () => ({ useLiveFlag: () => false, useSavedLive: () => null }));
jest.mock("../src/lib/useGpsRecording", () => ({ useGpsRecording: () => ({ rec: null }) }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { SessionDetailScreen } = require("../src/screens/session/SessionDetailScreen");
const { RecordScreen } = require("../src/screens/session/RecordScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), push: jest.fn(), setOptions: jest.fn(), canGoBack: () => true };
const montrer = async (node: React.ReactNode) => {
  const vue = render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><SafeAreaProvider initialMetrics={metrics}><ToastProvider>{node}</ToastProvider></SafeAreaProvider></QueryClientProvider>);
  await act(async () => { await chargerModeles("a"); });
  return vue;
};
const fiche = (id = "s1") => montrer(<SessionDetailScreen navigation={nav} route={{ key: "k", name: "SessionDetail", params: { id } }} />);
const press = async (id: string) => { await act(async () => { fireEvent.press(screen.getByTestId(id)); }); };
const M1 = "00000000-0000-4000-8000-000000000001";
const log = (id: string, sport: string, val: number, unit: string, details: SessionDetails, jours = 1): TrainingLog => ({ ...fixtures[1]!, id, client_event_id: `${id}-event`, sport, val, unit, details, date: new Date(Date.now() - jours * 86400000).toISOString(), syncStatus: "confirmed", archived_at: null } as unknown as TrainingLog);

const FORCE: SessionDetails = {
  duration: 50, exercises: [{ name: "Presse à cuisses", variant: "", kind: "weighted", sets: 2, reps: 8, volume: 1300, setRows: [{ weight: 80, reps: 8, rir: null, seconds: null }, { weight: 82.5, reps: 8, rir: null, seconds: null }] }],
  structure: { v: 1, from: M1, parts: [{ sport: "muscu_gym", blocks: [{ name: "Presse à cuisses", swap: "Squat", kind: "weighted", sets: [{ plan: { reps: 8 }, done: { reps: 8, kg: 80 } }, { plan: { reps: 8 }, done: { reps: 8, kg: 82.5 } }, { plan: { reps: 6 } }] }] }] },
} as unknown as SessionDetails;
const DEUX: SessionDetails = {
  duration: 77.5, unitOverride: "min", extras: { distance_unknown: true },
  structure: { v: 1, parts: [{ sport: "running", plan: { km: 6, min: 30 }, done: { km: 5, min: 25 } }, { sport: "transition", done: { min: 2.5 } }, { sport: "cycling", done: { km: 20, min: 50 } }] },
} as unknown as SessionDetails;

beforeEach(async () => {
  [mockGo, ...Object.values(nav)].forEach((f) => typeof f === "function" && "mockClear" in f && (f as jest.Mock).mockClear());
  mockLogs = []; mockPrefs = { favoriteSports: ["running"], routines: [] };
  await AsyncStorage.clear();
  oublierModeles();
  ouvrirStructure(true);
});
afterEach(() => ouvrirStructure(false));

describe("la page d'une séance", () => {
  test("le prévu à côté du fait, l'exercice remplacé, les séries laissées", async () => {
    mockLogs = [log("s1", "muscu_gym", 50, "min", FORCE)];
    await fiche();
    const p = within(screen.getByTestId("detail-partie-0"));
    expect(p.getByText("Presse à cuisses")).toBeTruthy();
    expect(p.getByText("À la place de Squat")).toBeTruthy();
    // L'en-tête du tableau est caché du lecteur d'écran : chaque ligne dit le nom de ses colonnes.
    expect([1, 2, 3].map((k) => p.getByTestId(`serie-${k}`).props.accessibilityLabel)).toEqual(["Série 1, Prévu 8, kg 80, reps 8", "Série 2, Prévu 8, kg 82,5, reps 8", "Série 3, Prévu 6"]);
    expect(p.getByTestId("serie-reste").props.children).toBe("1 série prévue non faite");
    expect(screen.queryByTestId("detail-series")).toBeNull(); // les séries ne sont dites qu'une fois
  });
  test("plusieurs sports : le titre les nomme, chacun a sa part, avec ses secondes", async () => {
    mockLogs = [log("s1", "running", 77.5, "min", DEUX)];
    await fiche();
    expect(within(screen.getByTestId("detail-titre")).getByText("Course à pied, Vélo")).toBeTruthy();
    const dit = (k: number) => within(screen.getByTestId(`detail-partie-${k}`));
    expect(dit(0).getByText(/^5\skm, 25\smin$/)).toBeTruthy();
    expect(dit(0).getByText(/^Prévu\s?: 6\skm, 30\smin$/)).toBeTruthy();
    expect(dit(1).getByText("Transition")).toBeTruthy();
    expect(dit(1).getByText("2:30")).toBeTruthy();
  });
  test("un record d'une partie ouvre la séance entière", async () => {
    const s = log("s1", "running", 77.5, "min", DEUX);
    mockLogs = [s, log("s0", "cycling", 10, "km", { duration: 40 } as SessionDetails, 9)];
    expect(recordsSeance(mockLogs, s).map((r) => r.sport)).toContain("cycling");
    await fiche("s1#2");
    expect(within(screen.getByTestId("detail-titre")).getByText("Course à pied, Vélo")).toBeTruthy();
  });
  test("« Garder comme modèle » : un nom, et il est dans la bibliothèque ; le modèle d'origine se met à jour sous son nom", async () => {
    await changerModeles("a", garderModele("Jambes", { v: 1, parts: [{ sport: "muscu_gym", plan: { min: 30 } }] }, M1));
    mockLogs = [log("s1", "muscu_gym", 50, "min", FORCE)];
    await fiche();
    await press("garder-modele");
    expect(screen.getByTestId("modele-nom").props.value).toBe("Jambes");
    await press("modele-nom-envoyer");
    const { templates } = await chargerModeles("a");
    expect(templates).toHaveLength(1);
    expect(templates[0]).toMatchObject({ id: M1, structure: { parts: [{ blocks: [{ name: "Presse à cuisses", sets: [{ plan: { reps: 8 } }, { plan: { reps: 8 } }, { plan: { reps: 6 } }] }] }] } });
    expect(JSON.stringify(templates[0]!.structure)).not.toMatch(/swap|done|from/);
  });
  test("drapeau fermé : une séance déjà structurée se lit, rien ne propose d'en faire un modèle ; une séance simple n'a rien de nouveau", async () => {
    ouvrirStructure(false);
    mockLogs = [log("s1", "running", 77.5, "min", DEUX), log("s2", "running", 8, "km", { duration: 40 } as SessionDetails, 3)];
    const vue = await fiche();
    expect(screen.getByTestId("detail-parties")).toBeTruthy();
    expect(screen.queryByTestId("garder-modele")).toBeNull();
    vue.unmount();
    await fiche("s2");
    expect(screen.queryByTestId("detail-parties")).toBeNull();
  });
});

describe("Nouvelle séance", () => {
  const MODELE: Structuree = { v: 1, parts: [{ sport: "cycling", plan: { min: 60, km: 30 } }, { sport: "running", plan: { min: 25 } }] };
  const prevue = (quoi: object) => { mockPrefs = { ...mockPrefs, cadencePauses: [], schedule: { [["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][new Date().getDay()]!]: quoi } }; };
  test("un modèle se refait d'un toucher ; « Mes modèles » dit combien il y en a", async () => {
    await changerModeles("a", garderModele("Enchaînement", MODELE, M1));
    await montrer(<RecordScreen />);
    await press(`template-${M1}`);
    expect(mockGo).toHaveBeenLastCalledWith("SessionForm", { sport: "cycling", modele: M1 });
    expect(within(screen.getByTestId("record-templates")).getByText("1")).toBeTruthy();
    await press("record-templates");
    expect(mockGo.mock.lastCall![0]).toBe("Modeles");
  });
  test("drapeau fermé : ni modèle, ni séance prévue, ni « Mes modèles »", async () => {
    await changerModeles("a", garderModele("Enchaînement", MODELE, M1));
    ouvrirStructure(false);
    await montrer(<RecordScreen />);
    for (const id of [`template-${M1}`, "record-templates", "record-planned"]) expect(screen.queryByTestId(id)).toBeNull();
  });
  test("la séance prévue aujourd'hui passe devant : son modèle s'il existe, sinon ses cibles, sans rien remplir", async () => {
    prevue({ sport: "running", minutes: null, note: "8 km · Footing" }); // le planning garde les kilomètres devant la note
    const vue = await montrer(<RecordScreen />);
    const ligne = screen.getByTestId("record-planned");
    expect(within(ligne).getByText("Footing")).toBeTruthy();
    expect(within(ligne).getByText(/^Prévue aujourd’hui, 8\skm$/)).toBeTruthy();
    await press("record-planned");
    expect(mockGo).toHaveBeenLastCalledWith("SessionForm", { sport: "running", mode: "done", prevue: { minutes: null, km: 8, cible: true } });
    vue.unmount();
    prevue({ sport: "cycling", minutes: 85, note: "Enchaînement" });
    await changerModeles("a", garderModele("Enchaînement", MODELE, M1));
    await montrer(<RecordScreen />);
    await press("record-planned");
    expect(mockGo).toHaveBeenLastCalledWith("SessionForm", { sport: "cycling", modele: M1 });
  });
});
