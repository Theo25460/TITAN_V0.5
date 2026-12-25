/* L10 : les touchers de la mission (section 10), comptés dans l'application comme tests/e2e/parcours.e2e.mjs les compte sur le site.
   De l'Accueil à l'objectif créé, trois touchers ; chaque écran ouvert est celui que le toucher d'avant a demandé. */
import type { ComponentType } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, screen, within } from "@testing-library/react-native";
import { attendre, mockNav, montrer, muscu, objectifsEcrits, partir, seance } from "../test-fixtures/planning";

jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => jest.requireActual("../test-fixtures/planning").monde.compte, useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => true, isOnline: () => true }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => jest.requireActual("../test-fixtures/planning").mockNav }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), ownerRpc: async () => null }));
jest.mock("../src/data/steps", () => ({ useSteps: () => ({ connected: false, refresh: async () => {} }) }));
jest.mock("../src/lib/useGpsRecording", () => ({ useGpsRecording: () => ({ rec: null }) }));
jest.mock("../src/data/live", () => ({ ...jest.requireActual("../src/data/live"), useLiveFlag: () => true, useSavedLive: () => null }));
jest.mock("../src/data/drafts", () => ({ ...jest.requireActual("../src/data/drafts"), useDrafts: () => ({ stored: null, timer: { elapsed: 0, started: null } }) }));
jest.mock("../src/components/AdBanner", () => ({ AdBanner: () => null, AdVisible: { Provider: ({ children }: { children: unknown }) => children } }));
jest.mock("../src/data/hooks", () => {
  const rien = () => ({ data: null, isLoading: false, isRefetching: false, isFetching: false, error: null, refetch: async () => {} });
  return { ...jest.requireActual("../test-fixtures/planning").hooks(), useAdventure: rien, useSocial: rien };
});
/* eslint-disable @typescript-eslint/no-require-imports */
const { QueryClientProvider } = require("@tanstack/react-query");
const { queryClient } = require("../src/data/queryClient");
const ECRANS: Record<string, ComponentType<{ navigation: typeof mockNav; route: object }>> = {
  Home: require("../src/screens/home/HomeScreen").HomeScreen,
  Plan: require("../src/screens/planning/PlanningScreen").PlanningScreen,
  Goals: require("../src/screens/planning/ObjectifsScreen").ObjectifsScreen,
};
/* eslint-enable @typescript-eslint/no-require-imports */

const aller = async (nom: string, params?: object) => {
  screen.unmount();
  const Ecran = ECRANS[nom]!;
  await montrer(<QueryClientProvider client={queryClient}><Ecran navigation={mockNav} route={{ key: nom, name: nom, params }} /></QueryClientProvider>);
  await attendre(1500);
};
/** Ouvre l'écran que le dernier toucher a demandé. */
const suivre = async () => { const [nom, params] = mockNav.navigate.mock.calls.at(-1) as [string, object | undefined]; await aller(nom, params); };

beforeEach(async () => { await AsyncStorage.clear(); await partir(undefined, { logs: [muscu("2026-12-21"), seance("2026-12-22")] }); });
afterEach(() => jest.useRealTimers());

test("créer un objectif : trois touchers depuis l'Accueil", async () => {
  let touchers = 0;
  const Accueil = ECRANS.Home!;
  const toucher = async (cible: Parameters<typeof fireEvent.press>[0]) => { touchers++; fireEvent.press(cible); await attendre(1500); };
  await montrer(<QueryClientProvider client={queryClient}><Accueil navigation={mockNav} route={{ key: "h", name: "Home" }} /></QueryClientProvider>);
  await attendre(1500);
  await toucher(within(screen.getByTestId("accueil-semaine")).getAllByRole("button")[0]!);
  await suivre();
  await toucher(screen.getByTestId("planning-nouvel-objectif"));
  await suivre();
  fireEvent.changeText(screen.getByTestId("oj-target"), "80");
  await toucher(screen.getByTestId("oj-enregistrer"));
  expect(objectifsEcrits).toHaveLength(1);
  expect(objectifsEcrits[0]!.fields).toMatchObject({ metric: "distance", target: 80 });
  expect(touchers).toBe(3);
});
