/* R12 : les routines dans l'application — la page « Mes routines » et les deux boutons du formulaire de musculation. L'écriture est vérifiée par
   __tests__/routines.test.ts ; ici, ce que la personne voit et touche dans chaque état. */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { ExerciseDraft } from "../src/core/session";
import type { RoutineChange } from "../src/core/routines";
import type { RoutineOutcome } from "../src/data/routines";

const mockMessage = jest.fn(), mockAller = jest.fn();
const mockLu = { q: {} as Record<string, unknown>, routines: [] as { id: string; label: string; exercises: ExerciseDraft[] }[] };
let mockIssue: RoutineOutcome = "done", mockVend = true;
const mockEcrits: RoutineChange[] = [];
jest.mock("expo-crypto", () => ({ randomUUID: () => require("node:crypto").randomUUID() }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "u" }));
jest.mock("../src/data/hooks", () => ({ useProfile: () => mockLu.q, usePrefs: () => ({ routines: mockLu.routines }) }));
jest.mock("../src/data/routines", () => ({ ...jest.requireActual("../src/data/routines"), useSaveRoutine: () => ({ isPending: false, mutateAsync: async (c: RoutineChange) => { mockEcrits.push(c); return mockIssue; } }) }));
jest.mock("../src/lib/offreVisible", () => ({ offreVisible: (plus: boolean) => plus || mockVend }));
jest.mock("../src/ui/Message", () => ({ ...jest.requireActual("../src/ui/Message"), useMessage: () => mockMessage }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: mockAller, addListener: () => () => undefined }) }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { RoutinesScreen } = require("../src/screens/session/RoutinesScreen");
const { RoutineTools } = require("../src/screens/session/RoutineTools");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const serie = (weight: string, reps: string) => ({ weight, reps, rir: "", seconds: "" });
const squat = (weight = "80", reps = "5"): ExerciseDraft[] => [{ name: "Squat", variant: "", kind: "weighted", sets: [serie(weight, reps)] }];
const routines = (n: number) => Array.from({ length: n }, (_, k) => ({ id: `r${k + 1}`, label: `Routine ${k + 1}`, exercises: squat() }));
const lu = (is_elite: boolean) => ({ data: { id: "u", is_elite }, error: null, fetchStatus: "idle", isRefetching: false, refetch: jest.fn() });
const page = () => render(<SafeAreaProvider initialMetrics={metrics}><RoutinesScreen navigation={{ navigate: mockAller }} route={{ key: "r", name: "Routines" }} /></SafeAreaProvider>);
const lire = (n: unknown): string => (typeof n === "string" ? n : Array.isArray(n) ? n.map(lire).join(" ") : n && typeof n === "object" ? lire((n as { children?: unknown }).children) : "");
const dit = () => lire(screen.toJSON()).replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "").replace(/\s+/g, " ");
const toucher = async (id: string) => { await act(async () => { fireEvent.press(screen.getByTestId(id)); }); };

beforeEach(() => { mockLu.q = lu(false); mockLu.routines = routines(2); mockIssue = "done"; mockVend = true; mockEcrits.length = 0; mockMessage.mockClear(); mockAller.mockClear(); });

test("la liste : toucher une routine ouvre une séance de musculation déjà remplie", async () => {
  page();
  expect(dit()).toContain("2 sur 5");
  expect(screen.queryByTestId("routines-offer")).toBeNull();
  await toucher("routine-r2");
  expect(mockAller).toHaveBeenCalledWith("SessionForm", { sport: "muscu_gym", routine: "r2" });
});

test("aucune routine, attente, profil illisible : trois écrans différents", async () => {
  mockLu.routines = [];
  page();
  expect(dit()).toContain("Tu n’as gardé aucune routine.");
  await act(async () => { fireEvent.press(screen.getByText("Noter une séance")); });
  expect(mockAller).toHaveBeenCalledWith("SessionForm", { sport: "muscu_gym" });
  screen.unmount();
  mockLu.q = { data: undefined, error: null, fetchStatus: "fetching", isRefetching: false, refetch: jest.fn() };
  page();
  expect(screen.queryByTestId("routines-empty")).toBeNull();
  screen.unmount();
  mockLu.q = { data: undefined, error: null, fetchStatus: "paused", isRefetching: false, refetch: jest.fn() };
  page();
  expect(dit()).toContain("Tes routines ne sont pas arrivées.");
  expect(screen.queryByTestId("routines-empty")).toBeNull();
});

test("la limite se dit quand elle est atteinte ; TITAN+ en garde vingt ; un iPhone qui ne vend rien n'en parle pas", async () => {
  mockLu.routines = routines(5);
  page();
  expect(dit()).toContain("5 routines au plus. TITAN+ en garde 20.");
  await toucher("routines-plus");
  expect(mockAller).toHaveBeenCalledWith("TitanPlus");
  screen.unmount();
  mockVend = false;
  page();
  expect(dit()).not.toContain("TITAN+");
  screen.unmount();
  mockVend = true; mockLu.q = lu(true);
  page();
  expect(dit()).toContain("5 sur 20");
  expect(screen.queryByTestId("routines-offer")).toBeNull();
});

test("TITAN+ terminé avec douze routines : toutes restent utilisables, renommables et supprimables", async () => {
  mockLu.routines = routines(12);
  page();
  expect(dit()).toContain("Tes 12 routines restent utilisables. Pour en ajouter, il faut TITAN+.");
  expect(screen.getAllByTestId(/^routine-r\d+$/)).toHaveLength(12);
  await toucher("routine-options-r12");
  await toucher("routine-rename");
  fireEvent.changeText(screen.getByTestId("routine-name"), " Dos ");
  await toucher("routine-name-envoyer");
  await waitFor(() => expect(mockMessage).toHaveBeenCalledWith({ text: "Routine renommée." }));
  await toucher("routine-options-r1");
  await toucher("routine-remove");
  expect(dit()).toContain("Supprimer « Routine 1 » ?");
  expect(dit()).toContain("Tes séances déjà notées ne changent pas.");
  await toucher("routine-remove-yes");
  await waitFor(() => expect(mockMessage).toHaveBeenCalledWith({ text: "Routine supprimée." }));
  expect(mockEcrits).toEqual([{ do: "rename", id: "r12", label: "Dos" }, { do: "remove", id: "r1" }]);
});

test("hors ligne, une suppression ne dit jamais qu'elle est faite", async () => {
  mockIssue = "offline";
  page();
  await toucher("routine-options-r1");
  await toucher("routine-remove");
  await toucher("routine-remove-yes");
  expect(dit()).toContain("Pas de réseau. Réessaie une fois en ligne.");
  expect(mockMessage).not.toHaveBeenCalled();
});

const outils = (exercises: ExerciseDraft[], onFill = jest.fn()) => { render(<SafeAreaProvider initialMetrics={metrics}><RoutineTools exercises={exercises} fill={(r: { exercises: ExerciseDraft[] }) => r.exercises} onFill={onFill} onManage={() => mockAller("Routines")} /></SafeAreaProvider>); return onFill; };

test("le formulaire : rien à montrer sans routine ni série ; garder n'apparaît qu'avec une série remplie", () => {
  mockLu.routines = [];
  outils(squat("", ""));
  expect(screen.queryByTestId("routine-tools")).toBeNull();
  screen.unmount();
  outils(squat());
  expect(screen.queryByTestId("routines-open")).toBeNull();
  expect(screen.getByTestId("routine-keep")).toBeTruthy();
});

test("remplir la séance avec une routine : ce qui était tapé revient avec « Annuler »", async () => {
  const tape = squat("100", "3"), remplir = outils(tape);
  await toucher("routines-open");
  await toucher("routine-r1");
  expect(remplir).toHaveBeenLastCalledWith(mockLu.routines[0]!.exercises);
  const { text, action } = mockMessage.mock.calls[0][0];
  expect([text, action.label]).toEqual(["Routine 1 remplit ta séance.", "Annuler"]);
  act(() => action.onPress());
  expect(remplir).toHaveBeenLastCalledWith(tape);
});

test("la feuille des routines mène à la page qui les range", async () => {
  outils(squat());
  await toucher("routines-open");
  await toucher("routines-manage");
  expect(mockAller).toHaveBeenCalledWith("Routines");
});

test("garder : un nom est demandé, la limite se dit sous le champ, le même identifiant repart après une réponse perdue", async () => {
  outils(squat());
  await toucher("routine-keep");
  await toucher("routine-name-envoyer");
  expect(dit()).toContain("Donne un nom à ta routine.");
  fireEvent.changeText(screen.getByTestId("routine-name"), "Jambes");
  mockIssue = "full";
  await toucher("routine-name-envoyer");
  expect(dit()).toContain("Tu as déjà 5 routines. Reprends un nom pour en remplacer une.");
  mockIssue = "error";
  await toucher("routine-name-envoyer");
  expect(dit()).toContain("Pas de confirmation. Réessaie : rien ne sera en double.");
  mockIssue = "done";
  await toucher("routine-name-envoyer");
  await waitFor(() => expect(mockMessage).toHaveBeenCalledWith({ text: "Routine gardée." }));
  expect(mockEcrits).toHaveLength(3);
  expect(new Set(mockEcrits.map((c) => c.id)).size).toBe(1);
  expect(mockEcrits[0]!.id).toMatch(/^[0-9a-f-]{36}$/);
});
