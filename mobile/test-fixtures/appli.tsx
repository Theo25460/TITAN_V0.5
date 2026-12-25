/* The whole application in a test: the real navigator and the real screens, on the invented account of the preview (preview/mocks), without
   any network. A test touches what the person sees, by its testID or its words, and `touches()` counts. Nothing is opened by its route.
   `lieu` is the place the preview would open: it only decides which server answers are given (« Adventure », « Coach »…). */
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { createNavigationContainerRef, NavigationContainer } from "@react-navigation/native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Linking } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

jest.mock("../src/data/auth", () => jest.requireActual("../preview/mocks/auth"));
// These two start from the real module they stand in for: it is let through while they load, as metro.config.js does for the preview.
jest.mock("../src/data/hooks", () => {
  jest.dontMock("../src/data/hooks");
  const m = jest.requireActual("../preview/mocks/hooks");
  jest.doMock("../src/data/hooks", () => m);
  return m;
});
jest.mock("../src/data/journey", () => {
  jest.dontMock("../src/data/journey");
  const m = jest.requireActual("../preview/mocks/journey");
  jest.doMock("../src/data/journey", () => m);
  return m;
});
jest.mock("../src/lib/supabase", () => {
  const { supabase } = jest.requireActual("../preview/mocks/supabase");
  const rpc = (name: string, args: Record<string, unknown> = {}) => {
    const repond = name === "titan_feature_flags_v1" ? () => ({ data: { flags: mockDrapeaux } }) : mockServeur[name];
    return repond ? { setHeader: () => Promise.resolve({ data: null, error: null, ...repond(args) }) } : supabase.rpc(name, args);
  };
  // The answers given by a test are private ones: they need the invented account to be signed in.
  const getSession = async () => (Object.keys(mockServeur).length ? { data: { session: { user: { id: "owner-a" }, access_token: "essai" } }, error: null } : supabase.auth.getSession());
  return { supabase: { ...supabase, rpc, auth: { ...supabase.auth, getSession } } };
});
jest.mock("../src/lib/gpsNative", () => jest.requireActual("../preview/mocks/gpsNative"));
jest.mock("../src/lib/network", () => {
  const { useSyncExternalStore } = jest.requireActual("react");
  const abonnes = new Set<() => void>();
  const suivre = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f); }; };
  let enLigne = true;
  return { ...jest.requireActual("../src/lib/network"), isOnline: () => enLigne, useOnline: () => useSyncExternalStore(suivre, () => enLigne), regler: (v: boolean) => { enLigne = v; abonnes.forEach((f) => f()); } };
});
jest.mock("expo-notifications", () => ({ ...jest.requireActual("expo-notifications"), getLastNotificationResponse: () => null }));
jest.mock("expo-splash-screen", () => ({ hideAsync: async () => undefined }));

// The first opening reads the whole application.
jest.setTimeout(30_000);

/** The flags the server gives: those of production that the screens read. */
let mockDrapeaux: Record<string, boolean> = {};
/** What the server answers by name, before the answers of the preview. */
type Reponses = Record<string, (args: Record<string, unknown>) => { data?: unknown; error?: { message: string; code?: string } }>;
let mockServeur: Reponses = {};
const PRODUCTION = { "screens.live": true, "screens.seasons": true, "screens.clubs": true, "screens.coachtools": true, "screens.commonquest": true, "screens.worldgoal": true };
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
/** A testID, the words on the screen, or the accessible name of a button or a link. */
export type Cible = string | RegExp | { texte: string | RegExp } | { nom: string | RegExp };

type Options = {
  lieu?: string;
  drapeaux?: Record<string, boolean>;
  serveur?: Reponses;
  /** What this phone already holds in its cache (a coach it knows, for instance), written before the first display. */
  avant?: (client: QueryClient) => unknown;
  /** The link that opened the application: closed until then. */
  lien?: string;
};
export async function ouvrirAppli({ lieu = "QG", drapeaux = {}, serveur = {}, avant, lien }: Options = {}) {
  mockServeur = serveur;
  mockDrapeaux = { ...PRODUCTION, ...drapeaux };
  (globalThis as { location?: unknown }).location = { hash: `#${lieu}` };
  /* eslint-disable @typescript-eslint/no-require-imports */
  require("../src/core");
  const { RootNavigator } = require("../src/navigation/RootNavigator");
  const { linking } = require("../src/navigation/linking");
  const { ToastProvider } = require("../src/components/Toast");
  const { DialogHost } = require("../src/components/Dialog");
  const { PickerHost } = require("../src/components/Picker");
  const { queryClient } = require("../src/data/queryClient");
  const { LiveSync } = require("../src/data/live");
  const { flagsKey } = require("../src/data/flags");
  const { keys } = require("../src/data/hooks");
  const fixtures = require("../preview/fixtures");
  /* eslint-enable @typescript-eslint/no-require-imports */
  const client = new QueryClient({ defaultOptions: { queries: { enabled: lieu !== "QG", retry: false } } });
  for (const c of [client, queryClient as QueryClient]) c.setQueryData(flagsKey("owner-a"), { flags: mockDrapeaux });
  client.setQueryData(keys.profile("owner-a"), fixtures.profile);
  client.setQueryData(keys.adventure("owner-a"), fixtures.adventure);
  client.setQueryData(keys.social("owner-a"), fixtures.social);
  await avant?.(client);
  const nav = createNavigationContainerRef();
  let recevoir: ((e: { url: string }) => void) | null = null;
  jest.spyOn(Linking, "getInitialURL").mockResolvedValue(lien ?? null);
  jest.spyOn(Linking, "addEventListener").mockImplementation(((_: string, f: typeof recevoir) => { recevoir = f; return { remove: () => undefined }; }) as never);
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <QueryClientProvider client={client}>
        <ToastProvider>
          <LiveSync />
          <NavigationContainer ref={nav} linking={linking}><RootNavigator /></NavigationContainer>
          <DialogHost />
          <PickerHost />
        </ToastProvider>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
  const calme = () => act(async () => { await new Promise((ok) => setTimeout(ok, 30)); });
  await calme();
  let n = 0;
  const trouver = (cible: Cible) => {
    // A screen left behind stays mounted under the current one: the last match is the one in front.
    const tous = typeof cible === "string" || cible instanceof RegExp ? screen.queryAllByTestId(cible)
      : "nom" in cible ? [...screen.queryAllByRole("button", { name: cible.nom }), ...screen.queryAllByRole("link", { name: cible.nom })] : screen.queryAllByText(cible.texte);
    if (!tous.length) throw new Error(`Rien à toucher : ${JSON.stringify(cible, (_, v) => (v instanceof RegExp ? String(v) : v))} sur ${ecran()}`);
    return tous[tous.length - 1]!;
  };
  const ecran = () => nav.getCurrentRoute()?.name ?? "";
  return {
    ecran, calme, trouver,
    pile: () => nav.getRootState()!.routes.map((r) => r.name),
    async toucher(cible: Cible) {
      const e = trouver(cible);
      if (e.props.accessibilityState?.disabled) throw new Error(`Ce bouton ne répond pas : ${String(cible)}`);
      fireEvent.press(e);
      n++;
      await calme();
    },
    ecrire(cible: string, texte: string) { fireEvent.changeText(trouver(cible), texte); },
    /** The network of the phone, cut or back. */
    reseau: (enLigne: boolean) => act(async () => { (jest.requireMock("../src/lib/network") as { regler(v: boolean): void }).regler(enLigne); }),
    /** A link received while the application is open. */
    recevoir: (url: string) => act(async () => { recevoir!({ url }); await new Promise((ok) => setTimeout(ok, 30)); }),
    params: () => nav.getCurrentRoute()?.params as Record<string, unknown> | undefined,
    /** The « back » of the phone; false when the application would close. */
    async retour() { const peut = nav.canGoBack(); if (peut) await act(async () => { nav.goBack(); }); await calme(); return peut; },
    touches: () => n,
    dans: (cible: string) => within(trouver(cible)),
  };
}
