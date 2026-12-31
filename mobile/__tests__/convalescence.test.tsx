/* « Une blessure ? » (lot K) : ce qui est dit avant, un seul bouton, la ligne, la semaine en pause, « Tu reprends ? » après une séance, les rappels
   qui se taisent. Les vrais écrans et les vraies règles ; le compte est simulé. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react-native";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { VillageMoteur, jourVillage } from "../src/core/village";
import { holdAccount } from "../src/data/accords";
import { flagsKey } from "../src/data/flags";
import { queryClient, shouldPersist } from "../src/data/queryClient";
import { convalescenceKey } from "../src/data/village";
import { setLocaleForTests } from "../src/i18n";

const mockCompte = { depuis: null as string | null, panne: false, appels: [] as unknown[], decouverte: false }, mockEcrit = jest.fn(), mockPrefs = { cadencePauses: [] as string[] };
const mockTel: { identifier: string; content: { title: string; body: string } }[] = [];
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(), SchedulableTriggerInputTypes: { DATE: "date" }, getPermissionsAsync: async () => ({ granted: true }), getAllScheduledNotificationsAsync: async () => [...mockTel],
  cancelScheduledNotificationAsync: async (id: string) => { mockTel.splice(mockTel.findIndex((n) => n.identifier === id), 1); }, scheduleNotificationAsync: async (n: (typeof mockTel)[number]) => { mockTel.push(n); },
}));
jest.mock("../src/lib/notificationChannels", () => ({ ACCENT: "#000", CATEGORY_REMINDER: "r", CHANNELS: { recap: { id: "recap" }, reminders: { id: "reminders" } }, ensureChannels: jest.fn() }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn", isDiscovery: mockCompte.decouverte }) }));
jest.mock("../src/lib/motion", () => ({ useReducedMotion: () => true, reducedMotion: () => true }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), ownerRpc: async (_o: string, nom: string, p: { p_on?: boolean }) => {
  if (nom !== "titan_convalescence_v1") throw new Error("Network request failed"); // le village se relit : ce n'est pas l'affaire de cet essai
  mockCompte.appels.push(p);
  if (mockCompte.panne) throw new Error("Network request failed");
  const { jourVillage: jour, VillageMoteur: V } = jest.requireActual("../src/core/village"), avant = mockCompte.depuis, told: object[] = [];
  if (p.p_on === true) mockCompte.depuis ??= jour();
  if (p.p_on === false && avant) { mockCompte.depuis = null; told.push({ type: "reprendre", pieces: V.plus(avant, 5) > jour() ? V.plus(avant, 5) : jour() }); }
  return { convalescence: mockCompte.depuis, told };
} }));
jest.mock("../src/data/hooks", () => ({ ...jest.requireActual("../src/data/hooks"), useLogs: () => ({ active: [], archived: [], data: [] }), useProfile: () => ({ data: { id: "owner-a" } }), useSavePrefs: () => ({ mutate: mockEcrit }),
  usePrefs: () => ({ weeklyGoalSessions: 3, schedule: {}, notifications: {}, cadencePauses: mockPrefs.cadencePauses }) }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { ToastProvider } = require("../src/components/Toast"), { DialogHost } = require("../src/components/Dialog"), C = require("../src/components/Convalescence") as typeof import("../src/components/Convalescence");
const { ConvalescenceSync, useConvalescence } = require("../src/data/convalescence") as typeof import("../src/data/convalescence"), { useReminderPlan } = require("../src/data/reminderPlan") as typeof import("../src/data/reminderPlan");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const autour = ({ children }: { children: ReactNode }) => <SafeAreaProvider initialMetrics={metrics}><QueryClientProvider client={queryClient}><ToastProvider>{children}<DialogHost /></ToastProvider></QueryClientProvider></SafeAreaProvider>;
const montrer = async (ui: ReactNode) => { const v = render(autour({ children: ui })); await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); return v; };
const touch = (id: string) => act(async () => { fireEvent.press(screen.getByTestId(id)); });
const ilya = (n: number) => VillageMoteur.plus(jourVillage(), -n);
const Fin = ({ libre = true }: { libre?: boolean }) => <C.TuReprends eventId="seance-1" libre={libre} />;

beforeEach(async () => {
  await AsyncStorage.clear(); queryClient.clear(); setLocaleForTests("fr"); mockTel.length = 0; mockEcrit.mockClear();
  Object.assign(mockCompte, { depuis: null, panne: false, appels: [], decouverte: false }); mockPrefs.cadencePauses = [];
  queryClient.setQueryData(flagsKey("owner-a"), { flags: { "screens.village": true } });
});
afterAll(() => { queryClient.clear(); });

test("drapeau fermé, ou visiteur : rien n'est lu et rien ne se montre", async () => {
  mockCompte.depuis = ilya(3); mockCompte.decouverte = true;
  await montrer(<C.LigneConvalescence />);
  mockCompte.decouverte = false; queryClient.setQueryData(flagsKey("owner-a"), { flags: {} });
  await montrer(<C.LigneConvalescence />);
  expect(mockCompte.appels).toEqual([]);
  expect(screen.queryByTestId("convalescence-ligne")).toBeNull();
});

test("proposée à qui a déclaré 15 ans ou plus ; un repos déjà commencé peut toujours finir", async () => {
  const lu = async () => { const { result } = renderHook(() => useConvalescence(), { wrapper: autour }); await waitFor(() => expect(result.current.su).toBe(true)); return result.current.propose; };
  for (const [age, oui] of [["15+", true], ["13-14", false], [null, false]] as const) {
    act(() => { holdAccount({ id: "owner-a", created_at: "2026-01-02T00:00:00Z", user_metadata: age ? { age_band: age } : {} }); });
    mockCompte.depuis = null; queryClient.removeQueries({ queryKey: convalescenceKey("owner-a") });
    expect(await lu()).toBe(oui);
    mockCompte.depuis = ilya(3); queryClient.removeQueries({ queryKey: convalescenceKey("owner-a") });
    expect(await lu()).toBe(true);
  }
});

test("la feuille dit avant ce qui s'arrête, un seul bouton vaut accord, et la semaine se met en pause une fois", async () => {
  const fermer = jest.fn();
  await montrer(<><C.FeuilleBlessure visible onClose={fermer} /><C.LigneConvalescence /><ConvalescenceSync /></>);
  for (const x of ["Ton personnage enfile un plâtre, et le village veille sur toi.", "Pas d’attaque et pas de pièces, pendant cinq jours au moins.", /vois un professionnel de santé/, /TITAN garde la date de début, et rien d’autre/, "C’est une information de santé. En appuyant, tu acceptes que TITAN garde cette date."]) expect(screen.getByText(x)).toBeTruthy();
  expect(mockCompte.appels).toEqual([{}]);
  await touch("convalescence-commencer");
  expect(mockCompte.appels).toEqual([{}, { p_on: true }]);
  expect(fermer).toHaveBeenCalledTimes(1);
  expect(screen.getByText("C’est noté. Repose-toi bien.")).toBeTruthy();
  expect(screen.getByTestId("convalescence-ligne")).toBeTruthy();
  expect(mockEcrit.mock.calls).toEqual([[{ prefs: { cadencePauses: [expect.stringMatching(/^\d{4}-\d\d-\d\d$/)] } }]]);
});

test("« Je reprends » dit quand les pièces reviennent ; sans réseau, rien ne change", async () => {
  mockCompte.depuis = ilya(1);
  await montrer(<C.LigneConvalescence />);
  await screen.findByTestId("convalescence-ligne");
  mockCompte.panne = true;
  await touch("convalescence-reprendre");
  expect(screen.getByText("Pas de réseau. Réessaie dans un moment.")).toBeTruthy();
  expect(screen.getByTestId("convalescence-ligne")).toBeTruthy();
  mockCompte.panne = false;
  await touch("convalescence-reprendre");
  expect(screen.getByText(/^Te revoilà\s! Tes pièces reviennent le (?:1er|\d{1,2})\s(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\.$/)).toBeTruthy();
  expect(screen.queryByTestId("convalescence-ligne")).toBeNull();
});

test("après une séance : la question attend la fin d'une scène, « Pas encore » ne change rien, et elle ne se repose pas", async () => {
  mockCompte.depuis = ilya(9);
  const v = await montrer(<Fin libre={false} />);
  expect(screen.queryByText("Tu reprends ?")).toBeNull();
  await act(async () => { v.rerender(autour({ children: <Fin /> })); });
  await waitFor(() => screen.getByText(/^Tu reprends\s\?$/));
  expect(screen.getByText("Ta séance est enregistrée. Si tu reprends, elle rapporte ses pièces.")).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByText("Pas encore")); });
  await act(async () => { v.rerender(autour({ children: <Fin /> })); });
  expect(screen.queryByText(/^Tu reprends\s\?$/)).toBeNull();
  expect(mockCompte.appels).toEqual([{}]);
});

test.each([[2, /^Ta séance est enregistrée\. Si tu reprends, tes pièces reviennent le (?:1er|\d{1,2})\s\p{L}+\.$/u], [5, /^Ta séance est enregistrée\. Si tu reprends, elle rapporte ses pièces\.$/]])("après %i jours de repos, la question ne promet que ce qui est vrai", async (jours, phrase) => {
  mockCompte.depuis = ilya(jours);
  await montrer(<Fin />);
  await waitFor(() => screen.getByText(/^Tu reprends\s\?$/));
  expect(screen.getByText(phrase)).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByText("Pas encore")); }); // une question sans réponse resterait devant la suivante
});

test("la date reste en mémoire : jamais dans ce que le téléphone garde", async () => {
  mockCompte.depuis = ilya(3);
  await montrer(<C.LigneConvalescence />);
  expect(queryClient.getQueryData(convalescenceKey("owner-a"))).toEqual({ depuis: ilya(3) });
  expect(shouldPersist(convalescenceKey("owner-a"))).toBe(false);
  expect(JSON.stringify(await AsyncStorage.multiGet(await AsyncStorage.getAllKeys()))).not.toMatch(/convalescence|blessure/i);
});

test("les rappels de sport se taisent pendant la convalescence, et reviennent après", async () => {
  const reglages = { weeklyRecap: true, training: true, days: [1, 2, 3, 4, 5, 6, 7], hour: 23, minute: 59 };
  mockCompte.depuis = ilya(3);
  const h = renderHook(() => useReminderPlan(jourVillage()), { wrapper: autour });
  await waitFor(() => expect(queryClient.getQueryData(convalescenceKey("owner-a"))).toBeTruthy());
  await act(async () => { await h.result.current.apply(reglages); });
  expect(mockTel).toEqual([]);
  const avant = h.result.current.key;
  await act(async () => { queryClient.setQueryData(convalescenceKey("owner-a"), { depuis: null }); });
  await waitFor(() => expect(h.result.current.key).not.toBe(avant));
  await act(async () => { await h.result.current.apply(reglages); });
  expect(mockTel.length).toBeGreaterThan(5);
});

test("sans réseau au démarrage, le téléphone ne sait pas : il ne change aucun rappel, puis se met à jour", async () => {
  mockCompte.panne = true; mockCompte.depuis = ilya(3);
  const h = renderHook(() => useConvalescence(), { wrapper: autour });
  await waitFor(() => expect(mockCompte.appels).toHaveLength(1));
  expect([h.result.current.su, h.result.current.depuis]).toEqual([false, null]);
  mockCompte.panne = false;
  await act(async () => { await queryClient.refetchQueries({ queryKey: convalescenceKey("owner-a") }); });
  await waitFor(() => expect([h.result.current.su, h.result.current.depuis]).toEqual([true, ilya(3)]));
});
