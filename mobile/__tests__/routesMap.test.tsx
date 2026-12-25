/* SEA-31 — « Mes points » est une couche de la carte des parcours : un toucher ouvre un point, la carte agrandie en ajoute un, le retour
   d'Android la réduit. Sans parcours ni point, aucune carte vide. Rien n'est demandé au téléphone ni au serveur de plus qu'avant. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { BackHandler } from "react-native";
import { DrawMap } from "../src/components/DrawMap";
import { GpsNav } from "../src/core";
import { addPlace, listPlaces, _resetPlacesSyncForTests } from "../src/lib/places";
import { saveRouteOffline, _resetLibraryForTests } from "../src/lib/routeLibrary";
import { toScreen, type View as MapView } from "../src/lib/tiles";
import { drag, touch } from "../test-fixtures/carte";

const mockLocation = { asked: 0, reads: 0 };
jest.mock("expo-location", () => ({
  Accuracy: { High: 4 },
  hasServicesEnabledAsync: async () => true,
  getForegroundPermissionsAsync: async () => ({ granted: false, canAskAgain: true }),
  requestForegroundPermissionsAsync: async () => { mockLocation.asked++; return { granted: false, canAskAgain: true }; },
  getCurrentPositionAsync: async () => { mockLocation.reads++; return null; },
  getLastKnownPositionAsync: async () => null,
}));
const mockApi = { routesLibrary: jest.fn(), placesList: jest.fn(), placeSave: jest.fn(), placeDelete: jest.fn(), siteFunction: jest.fn() } as Record<string, jest.Mock>;
jest.mock("../src/data/api", () => Object.fromEntries(["routesLibrary", "placesList", "placeSave", "placeDelete", "siteFunction", "routeSaveV2", "routeRename"].map((nom) => [nom, (...a: unknown[]) => mockApi[nom]?.(...a)])));
const mockAccount = { owner: "o1" };
jest.mock("../src/data/auth", () => ({ useOwner: () => mockAccount.owner, useAuth: () => ({ owner: mockAccount.owner }) }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { QueryClient, QueryClientProvider } = require("@tanstack/react-query");
const { PlacesScreen } = require("../src/screens/session/PlacesScreen");
const { RoutesScreen } = require("../src/screens/session/RoutesScreen");
const { DialogHost, resetDialogs } = require("../src/components/Dialog");
/* eslint-enable @typescript-eslint/no-require-imports */
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { navigate: jest.fn(), goBack: jest.fn() };
let client: unknown;
const page = (el: React.ReactElement) => <QueryClientProvider client={client}><SafeAreaProvider initialMetrics={metrics}><ToastProvider>{el}<DialogHost /></ToastProvider></SafeAreaProvider></QueryClientProvider>;
const map = () => screen.UNSAFE_getByType(DrawMap).props as { view: MapView; places: { id: string; lat: number; lon: number }[]; others: unknown[] };
/** The box of the map before it is measured: 360 × 480. */
const onScreen = (p: { lat: number; lon: number }) => toScreen(p, map().view, 360, 480);
const FOUNTAIN = { name: "Fontaine du col", kind: "water" as const, lat: 48.58391, lon: 7.74552 };
const PASS = { name: "Parking du bas", kind: "other" as const, lat: 48.6, lon: 7.77 };
const withRoute = (owner = "o1") => saveRouteOffline(owner, "11111111-1111-4111-8111-111111111111", { ...GpsNav.makeRoute([[{ lat: 48.58, lon: 7.74 }, { lat: 48.6, lon: 7.76 }]], { sport: "running", origin: "recorded" })!, name: "Tour du lac" });

beforeEach(async () => {
  _resetLibraryForTests(); _resetPlacesSyncForTests(); resetDialogs();
  await AsyncStorage.clear();
  mockAccount.owner = "o1"; Object.assign(mockLocation, { asked: 0, reads: 0 });
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  Object.values(mockApi).forEach((m) => m.mockReset());
  mockApi.routesLibrary!.mockResolvedValue({ routes: [], legacy: false });
  mockApi.placesList!.mockRejectedValue(new Error("Network request failed"));
  mockApi.placeSave!.mockRejectedValue(new Error("Network request failed"));
});

test("sans parcours ni point : aucune carte vide, l'écran dit quoi faire", async () => {
  render(page(<RoutesScreen navigation={nav} />));
  await waitFor(() => expect(mockApi.routesLibrary).toHaveBeenCalled());
  expect(screen.queryByTestId("draw-map")).toBeNull();
  fireEvent.press(screen.getByTestId("routes-view-points"));
  expect(await screen.findByTestId("places-empty")).toBeTruthy();
  expect(screen.queryByTestId("draw-map")).toBeNull();
});

test("mes parcours et mes points sur la même carte ; toucher un point ouvre sa fiche, où il se renomme et se supprime", async () => {
  await withRoute();
  const p = await addPlace("o1", FOUNTAIN);
  await addPlace("o1", PASS);
  render(page(<RoutesScreen navigation={nav} />));
  await waitFor(() => expect(map().places).toHaveLength(2));
  await waitFor(() => expect(map().others).toHaveLength(1));
  const at = onScreen(p);
  expect(touch(at.x + 6, at.y - 6)).toBe(true);
  expect(screen.getByTestId("place-name").props.value).toBe("Fontaine du col");
  fireEvent.changeText(screen.getByTestId("place-name"), "Fontaine du haut");
  fireEvent.press(screen.getByTestId("place-save"));
  await waitFor(async () => expect((await listPlaces("o1")).map((x) => x.name).sort()).toEqual(["Fontaine du haut", "Parking du bas"]));
  await waitFor(() => expect(screen.queryByTestId("place-name")).toBeNull());
  const again = onScreen(p);
  touch(again.x, again.y);
  fireEvent.press(screen.getByTestId("place-delete"));
  fireEvent.press(await screen.findByTestId(/^dialog-destructive-/));
  await waitFor(async () => expect((await listPlaces("o1")).map((x) => x.name)).toEqual(["Parking du bas"]));
  expect(mockLocation).toMatchObject({ asked: 0, reads: 0 }); // looking at the map never asks for the position
});

test("petite, la carte n'ajoute rien par accident ; agrandie, un toucher pose un point et le retour d'Android la réduit", async () => {
  let back: (() => boolean | null | undefined) | null = null;
  const listen = jest.spyOn(BackHandler, "addEventListener").mockImplementation((_n, f) => { back = f as () => boolean | null | undefined; return { remove: () => { back = null; } } as never; });
  const p = await addPlace("o1", FOUNTAIN);
  render(page(<PlacesScreen navigation={nav} />));
  await waitFor(() => expect(map().places).toHaveLength(1));
  const beside = () => { const at = onScreen(p); return [at.x + 90, at.y + 70] as const; };
  touch(...beside());
  expect(screen.queryByTestId("place-name")).toBeNull();
  const before = map().view;
  drag(180, 240, [[-60, 0], [-90, 20]]);
  expect(map().view).toEqual(before); // the finger scrolls the page, not the map

  fireEvent.press(screen.getByTestId("routes-map-size"));
  expect(back).not.toBeNull();
  drag(180, 240, [[-60, 0], [-90, 20]]);
  expect(map().view).not.toEqual(before);
  touch(...beside());
  expect(screen.getByTestId("place-here-read")).toBeTruthy();
  fireEvent.changeText(screen.getByTestId("place-name"), "Banc");
  fireEvent.press(screen.getByTestId("place-save"));
  await waitFor(async () => expect(await listPlaces("o1")).toHaveLength(2));
  const bench = (await listPlaces("o1")).find((x) => x.name === "Banc")!;
  expect(bench.lat).toBeLessThan(FOUNTAIN.lat); // to the south east of the fountain, where the finger was
  expect(bench.lon).toBeGreaterThan(FOUNTAIN.lon);
  await waitFor(() => expect(screen.queryByTestId("place-name")).toBeNull());
  let taken: boolean | null | undefined;
  act(() => { taken = back!(); });
  expect(taken).toBe(true);
  expect(back).toBeNull();
  expect(screen.getByTestId("routes-view-points")).toBeTruthy();
  listen.mockRestore();
});

test("ouvrir « Mes points » ne demande au serveur que les points ; un autre compte ne voit rien du précédent", async () => {
  await addPlace("o1", FOUNTAIN);
  const seen = render(page(<PlacesScreen navigation={nav} />));
  await waitFor(() => expect(map().places).toHaveLength(1));
  expect(mockApi.routesLibrary).not.toHaveBeenCalled();
  mockAccount.owner = "o2";
  seen.rerender(page(<PlacesScreen navigation={nav} />));
  expect(await screen.findByTestId("places-empty")).toBeTruthy();
  expect(screen.queryByTestId("draw-map")).toBeNull();
  expect(screen.queryByText("Fontaine du col")).toBeNull();
});
