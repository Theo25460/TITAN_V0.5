/* La Carte publique (L7 : PRF-11) : l'aperçu en direct au-dessus des interrupteurs, sur le même écran. Éteinte par défaut ; un nouveau lien
   ferme l'ancien, après une question. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Share, StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { TrainingLog } from "../src/core/types";
import { setLocaleForTests } from "../src/i18n";
import { PublicCardScreen } from "../src/screens/profile/PublicCardScreen";

const mockSave = jest.fn(), mockDire = jest.fn(), mockAlert = jest.fn(), mockSetOptions = jest.fn(), mockSetData = jest.fn(), mockRelire = jest.fn();
let mockOwner = "owner-a", mockOnline = true;
let mockCarte: { data?: { enabled: boolean; slug: string | null; show: Record<string, boolean> }; error?: unknown; isLoading?: boolean };
let mockLogs: TrainingLog[] = [];
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ setOptions: mockSetOptions }) }));
jest.mock("@tanstack/react-query", () => ({ ...jest.requireActual("@tanstack/react-query"), useQueryClient: () => ({ setQueryData: mockSetData }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => mockOnline }));
jest.mock("../src/ui/Message", () => ({ useMessage: () => mockDire }));
/** ENT-02: what « Choisir ton nom » answers (its own tests: choisirNom). */
const mockNommer = jest.fn((): boolean | Promise<boolean> => true);
jest.mock("../src/components/ChoisirNom", () => ({ useNomAvant: () => mockNommer }));
jest.mock("../src/components/Dialog", () => ({ Alert: { alert: (...a: unknown[]) => mockAlert(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => mockOwner }));
jest.mock("../src/data/api", () => ({ saveCard: (...a: unknown[]) => mockSave(...a) }));
jest.mock("../src/data/profil", () => ({ usePorte: () => ({ data: { key: "chapter:aube:2", label: null } }), useVitrine: () => ({ data: [{ key: "chapter:aube:1", label: null }] }) }));
jest.mock("../src/data/hooks", () => ({
  keys: { card: (o: string) => ["card", o] }, useCardSettings: () => ({ isLoading: false, isRefetching: false, refetch: mockRelire, ...mockCarte }),
  useProfile: () => ({ data: { username: "Alex Martin", appearance: {} } }), useAdventure: () => ({ data: { level: 14, avatar: "scout" } }), useLogs: () => ({ active: mockLogs }),
}));
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, bottom: 16, left: 0, right: 0 } };
const page = () => <SafeAreaProvider initialMetrics={metrics}><PublicCardScreen /></SafeAreaProvider>;
const TOUT = { name: true, level: true, totals: true, sports: true, titles: true };
const seance = (id: number, sport: string, minutes: number) => ({ id: `s${id}`, sport, val: 5, unit: "km", xp: 100, date: new Date(Date.now() - id * 86400000).toISOString(), details: { duration: minutes } }) as unknown as TrainingLog;
const partager = () => { const { headerRight } = mockSetOptions.mock.calls.at(-1)![0]; return headerRight(); };

beforeEach(() => {
  jest.clearAllMocks(); setLocaleForTests("fr");
  mockOwner = "owner-a"; mockOnline = true;
  mockCarte = { data: { enabled: true, slug: "abc123", show: { ...TOUT } } };
  mockLogs = ["running", "cycling", "swimming", "hiking", "strength", "rowing", "yoga"].flatMap((s, i) => [seance(i * 2 + 1, s, 120 - i * 10), seance(i * 2 + 2, s, 60)]);
  mockSave.mockImplementation(async (_o: string, enabled: boolean, show: object, nouveau: boolean) => ({ enabled, slug: nouveau ? "neuf" : "abc123", show }));
});

test("PRF-11 : l'aperçu montre ce que les autres verraient, avec six sports au plus et les trois insignes", () => {
  render(page());
  expect(screen.getByTestId("card-name").props.children).toBe("Alex Martin");
  expect(screen.getByTestId("card-level").props.children).toBe("Niveau 14, Gardien");
  expect(screen.getByTestId("card-title")).toBeTruthy();
  expect(screen.getByTestId("card-totals").children).toHaveLength(3);
  expect(screen.getByTestId("card-sports").children).toHaveLength(6);
  expect(screen.getByTestId("vitrine-insignes")).toBeTruthy();
  expect(screen.getAllByTestId(/^card-show-/)).toHaveLength(5);
  expect(screen.getByText("Ta santé, tes lieux et tes notes restent privés.")).toBeTruthy();
});

test("chaque interrupteur change l'aperçu et rien d'autre", () => {
  for (const [bloc, absent] of [["name", null], ["level", "card-level"], ["totals", "card-totals"], ["sports", "card-sports"], ["titles", "vitrine-insignes"]] as const) {
    mockCarte = { data: { enabled: true, slug: "abc123", show: { ...TOUT, [bloc]: false } } };
    const v = render(page());
    if (absent) expect(screen.queryByTestId(absent)).toBeNull(); else expect(screen.getByTestId("card-name").props.children).toBe("Athlète TITAN");
    if (bloc === "titles") expect(screen.queryByTestId("card-title")).toBeNull();
    v.unmount();
  }
});

test("un choix part au serveur avec les autres, et la carte allumée le reste", async () => {
  render(page());
  await act(async () => { fireEvent(screen.getByTestId("card-show-sports"), "valueChange", false); });
  expect(mockSave).toHaveBeenCalledWith("owner-a", true, { ...TOUT, sports: false }, false);
  expect(mockSetData).toHaveBeenCalledWith(["card", "owner-a"], expect.objectContaining({ enabled: true }));
});

test("éteinte par défaut : un interrupteur, l'aperçu pâli, aucun partage", async () => {
  mockCarte = { data: { enabled: false, slug: null, show: { ...TOUT } } };
  render(page());
  expect(screen.queryAllByTestId(/^card-show-/)).toHaveLength(0);
  expect(StyleSheet.flatten(screen.getByTestId("card-preview").props.style).opacity).toBe(0.5);
  expect(partager()).toBeNull();
  await act(async () => { fireEvent(screen.getByTestId("card-enabled"), "valueChange", true); });
  expect(mockSave).toHaveBeenCalledWith("owner-a", true, TOUT, false);
  expect(mockDire).toHaveBeenLastCalledWith({ text: "Carte activée." });
});

test("ENT-02 : allumer la carte montre mon nom, la question vient d'abord ; fermée, rien ne part ; les autres réglages ne demandent rien", async () => {
  mockCarte = { data: { enabled: false, slug: null, show: { ...TOUT } } };
  mockNommer.mockImplementationOnce(async () => false);
  const { rerender } = render(page());
  await act(async () => { fireEvent(screen.getByTestId("card-enabled"), "valueChange", true); });
  expect(mockNommer).toHaveBeenCalledTimes(1);
  expect(mockSave).not.toHaveBeenCalled();
  await act(async () => { fireEvent(screen.getByTestId("card-enabled"), "valueChange", true); });
  expect(mockSave).toHaveBeenCalledTimes(1);
  expect(mockNommer).toHaveBeenCalledTimes(2);
  mockCarte = { data: { enabled: true, slug: "abc123", show: { ...TOUT } } };
  rerender(page());
  await act(async () => { fireEvent(screen.getByTestId("card-show-sports"), "valueChange", false); });
  await act(async () => { fireEvent(screen.getByTestId("card-enabled"), "valueChange", false); });
  expect(mockSave).toHaveBeenCalledTimes(3);
  expect(mockNommer).toHaveBeenCalledTimes(2);
});

test("partager : le lien se lit et part ; un nouveau lien demande d'abord", async () => {
  const envoyer = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" } as never);
  const v = render(page());
  const bouton = partager() as React.ReactElement<{ onPress: () => void }>;
  act(() => bouton.props.onPress());
  v.rerender(page());
  expect(screen.getByTestId("card-link").props.children).toMatch(/\/u\/abc123$/);
  fireEvent.press(screen.getByTestId("card-send"));
  expect(envoyer.mock.calls[0]![0]).toEqual({ message: expect.stringMatching(/^Ma carte TITAN : .*\/u\/abc123$/) });
  fireEvent.press(screen.getByTestId("card-new-link"));
  expect(mockSave).not.toHaveBeenCalled();
  const [titre, phrase, boutons] = mockAlert.mock.calls[0] as [string, string, { text: string; onPress?: () => Promise<void> }[]];
  expect([titre, phrase]).toEqual(["Créer un nouveau lien ?", "L’ancien lien et ses codes QR cesseront de fonctionner."]);
  await act(async () => { await boutons.find((b) => b.text === "Créer le lien")!.onPress!(); });
  expect(mockSave).toHaveBeenCalledWith("owner-a", true, TOUT, true);
  expect(mockDire).toHaveBeenLastCalledWith({ text: "Nouveau lien prêt." });
  envoyer.mockRestore();
});

test("hors ligne, rien ne part ; après un changement de compte, la réponse d'avant ne dit rien", async () => {
  mockOnline = false;
  const v = render(page());
  await act(async () => { fireEvent(screen.getByTestId("card-enabled"), "valueChange", false); });
  expect(mockSave).not.toHaveBeenCalled();
  expect(mockDire).toHaveBeenLastCalledWith({ text: "Il faut le réseau pour changer cela." });
  mockOnline = true; mockDire.mockClear();
  let finir!: (v: unknown) => void;
  mockSave.mockReturnValue(new Promise((ok) => { finir = ok; }));
  v.rerender(page());
  await act(async () => { fireEvent(screen.getByTestId("card-enabled"), "valueChange", false); });
  mockOwner = "owner-b";
  v.rerender(page());
  await act(async () => { finir({ enabled: false, slug: null, show: TOUT }); });
  expect(mockSetData).toHaveBeenCalledWith(["card", "owner-a"], expect.anything());
  expect(mockDire).not.toHaveBeenCalled();
});

test("les réglages ne sont pas arrivés : la panne se dit et se relit", () => {
  mockCarte = { data: undefined, error: new Error("NETWORK") };
  render(page());
  expect(screen.queryByTestId("card-enabled")).toBeNull();
  fireEvent.press(screen.getByText("Réessayer"));
  expect(mockRelire).toHaveBeenCalled();
});
