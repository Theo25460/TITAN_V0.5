/* F39 : le relief d'une séance, et sa vue 3D dans l'application. Le parcours se lève à son altitude ; la caméra le suit ; rien n'avance seul quand le
   téléphone demande moins de mouvement ; sans réseau, le bouton n'existe pas. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

const mockVers = jest.fn(), mockSaut = jest.fn();
let mockLigne = true, mockCalme = false;
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), isOnline: () => mockLigne, useOnline: () => mockLigne }));
jest.mock("../src/lib/motion", () => ({ ...jest.requireActual("../src/lib/motion"), reducedMotion: () => mockCalme }));
jest.mock("@maplibre/maplibre-react-native", () => {
  const React = jest.requireActual("react"), { View } = jest.requireActual("react-native");
  const Camera = ({ ref }: Record<string, unknown>) => { React.useImperativeHandle(ref, () => ({ easeTo: (o: unknown) => mockVers(o), jumpTo: (o: unknown) => mockSaut(o) })); return null; };
  return { Map: (p: Record<string, unknown>) => React.createElement(View, { ...p, testID: "maplibre" }), Camera, GeoJSONSource: ({ id, data, children }: Record<string, unknown>) => React.createElement(View, { testID: `source-${id}`, data }, children), Layer: ({ id, filter }: Record<string, unknown>) => React.createElement(View, { testID: `couche-${id}`, filter }) };
});

/* eslint-disable @typescript-eslint/no-require-imports */
const { TRACES, montee } = require("../../tests/fixtures/carte/traces.cjs") as { TRACES: Record<string, () => unknown>; montee: () => unknown };
const { trace } = require("../src/lib/trace") as typeof import("../src/lib/trace");
const Carte = require("../src/lib/carte") as typeof import("../src/lib/carte");
const V = require("../src/lib/survol") as typeof import("../src/lib/survol");
const R = require("../src/lib/relief") as typeof import("../src/lib/relief");
const { BoutonSurvol, Survol } = require("../src/components/Survol") as typeof import("../src/components/Survol");
const { ReliefSeance } = require("../src/components/ReliefSeance") as typeof import("../src/components/ReliefSeance");
const { ToastProvider } = require("../src/components/Toast");
const { setLocaleForTests } = require("../src/i18n");
/* eslint-enable @typescript-eslint/no-require-imports */

type Lue = { segs: { t: number | null }[][] };
const suite = (lu: unknown) => Carte.suiteDe(trace().encoder(lu as never, { t0: (lu as Lue).segs[0]![0]!.t ?? Date.UTC(2026, 8, 14, 7) })!, null)!;
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const monter = (quoi: React.ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}><ToastProvider>{quoi}</ToastProvider></SafeAreaProvider>);
let reseau: jest.SpyInstance;
beforeEach(() => {
  jest.useFakeTimers(); jest.clearAllMocks(); mockLigne = true; mockCalme = false; setLocaleForTests("fr"); Carte._oublierFond();
  const style = { version: 8, layers: [{ id: "eau", type: "fill" }, { id: "villes", type: "symbol" }, { id: "noms-utiles", type: "symbol" }] };
  reseau = jest.spyOn(globalThis, "fetch").mockImplementation((async (url: string) => ({ ok: true, json: async () => (String(url).endsWith("/carte.json") ? { applications: { fr: "https://carte.titan-app.fr/style-app-fr.json" }, applicationsClaires: { fr: "https://carte.titan-app.fr/style-clair-app-fr.json" } } : style) })) as never);
});
afterEach(() => { reseau.mockRestore(); jest.useRealTimers(); });
const passer = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });

test("le parcours se lève à son altitude, sans relier un trou de la montre, et sans jamais sortir de l'écran", () => {
  for (const [nom, faire] of Object.entries(TRACES)) {
    const s = suite(faire()), { murs, lignes } = V.lever(s);
    for (const f of murs.features) {
      expect([nom, f.properties.haut > 0 && f.properties.haut < s.total, f.properties.m <= s.total + 1]).toEqual([nom, true, true]);
      expect(f.geometry.coordinates[0]).toHaveLength(5);
      expect(f.geometry.coordinates.flat(2).every(Number.isFinite)).toBe(true);
    }
    expect(lignes.features.length).toBeLessThan(400);
    if (!s.points.some((p) => p.ele !== null)) { expect(murs.features).toEqual([]); expect(V.survolPossible(s)).toBe(false); }
  }
  const s = suite(montee()), hauts = V.lever(s).murs.features.map((f) => f.properties);
  const sommet = hauts.reduce((a, b) => (b.haut > a.haut ? b : a)), vrai = s.points.reduce((a, b) => ((b.ele ?? -1) > (a.ele ?? -1) ? b : a));
  expect(Math.abs(sommet.m - vrai.m)).toBeLessThan(s.total * 0.02);
  expect(V.versCap(350, 10, 1)).toBeCloseTo(370);
  expect(V.versCap(10, 350, 0.5)).toBeCloseTo(0);
});

test("le bouton n'existe que si la carte est là et que la sortie a une altitude", async () => {
  const s = suite(montee()), ouvrir = jest.fn();
  monter(<BoutonSurvol suite={s} onPress={ouvrir} />);
  await passer(20);
  fireEvent.press(screen.getByTestId("detail-3d"));
  expect(ouvrir).toHaveBeenCalledTimes(1);
  screen.unmount(); mockLigne = false; Carte._oublierFond();
  monter(<BoutonSurvol suite={s} onPress={ouvrir} />);
  await passer(20);
  expect(screen.queryByTestId("detail-3d")).toBeNull();
});

test("la sortie se rejoue : la caméra suit, la partie faite se colore, la barre et le lecteur d'écran la parcourent", async () => {
  const s = suite(montee()), fermer = jest.fn();
  monter(<Survol suite={s} sport="trail" nom="Trail" onFermer={fermer} />);
  await passer(20);
  // De jour, le dessin clair ; les noms trop fins n'y sont plus.
  expect(reseau.mock.calls.map((c) => c[0])).toEqual(["https://carte.titan-app.fr/carte.json", "https://carte.titan-app.fr/style-clair-app-fr.json"]);
  expect(JSON.parse(screen.getByTestId("maplibre").props.mapStyle).layers.map((l: { id: string }) => l.id)).toEqual(["eau", "villes"]);
  expect(screen.getByTestId("survol-lire").props.accessibilityState).toEqual({ disabled: true });
  await act(async () => { screen.getByTestId("maplibre").props.onDidFinishLoadingStyle(); });
  await act(async () => { screen.getByTestId("maplibre").props.onDidFinishRenderingMapFully(); });
  expect(screen.getByTestId("survol-credit")).toHaveTextContent("© OpenStreetMap");
  await passer(2000);
  const fait = () => screen.getByTestId("couche-sv-mur").props.filter[2] as number;
  expect(fait()).toBeGreaterThan(0);
  expect(mockVers).toHaveBeenLastCalledWith(expect.objectContaining({ pitch: V.PENCHE, easing: "linear" }));
  fireEvent.press(screen.getByTestId("survol-lire"));
  const arrete = fait();
  await passer(2000);
  expect(fait()).toBe(arrete);
  fireEvent(screen.getByTestId("survol-barre"), "accessibilityAction", { nativeEvent: { actionName: "increment" } });
  expect(fait()).toBeCloseTo(arrete + s.total * 0.05, 0);
  expect(screen.getByTestId("survol-lecture").props.accessibilityLabel).toMatch(/^Distance .+ km, Altitude .+ m, (Allure|Cardio) /);
  // Arrivée : elle s'arrête d'elle-même et propose de recommencer.
  fireEvent.press(screen.getByTestId("survol-lire"));
  await passer(61_000);
  expect(fait()).toBeCloseTo(s.total, 0);
  expect(screen.getByTestId("survol-lire").props.accessibilityLabel).toBe("Revoir depuis le départ");
  fireEvent.press(screen.getByTestId("survol-fermer"));
  expect(fermer).toHaveBeenCalledTimes(1);
});

test("moins de mouvement : rien n'avance seul, la caméra ne glisse pas", async () => {
  mockCalme = true;
  monter(<Survol suite={suite(montee())} sport="trail" nom="Trail" onFermer={jest.fn()} />);
  await passer(20);
  await act(async () => { screen.getByTestId("maplibre").props.onDidFinishLoadingStyle(); });
  await act(async () => { screen.getByTestId("maplibre").props.onDidFinishRenderingMapFully(); });
  await passer(3000);
  expect(screen.getByTestId("couche-sv-mur").props.filter[2]).toBe(0);
  expect(mockVers).not.toHaveBeenCalled();
  expect(mockSaut).toHaveBeenCalled();
});

test("la carte ne vient pas : la page revient, avec une phrase", async () => {
  mockLigne = false;
  const fermer = jest.fn();
  monter(<Survol suite={suite(montee())} sport="trail" nom="Trail" onFermer={fermer} />);
  await passer(12_500);
  expect(fermer).toHaveBeenCalledTimes(1);
  expect(screen.getByText("La vue en 3D n’a pas pu s’ouvrir. Réessaie avec du réseau.")).toBeTruthy();
});

test("le relief et le cardio d'une séance : chacun dit ses bornes ; sans mesure, rien ; ce que chaque kilomètre a fait monter", () => {
  const log = { id: "x", details: {} } as never, s = suite(montee()), points = R.pointsRelief(log, s), r = R.relief(points, 350, 132)!;
  expect(r.alt).not.toBeNull();
  expect(r.aires).toHaveLength(r.crete.length);
  monter(<ReliefSeance points={points} />);
  expect(screen.getByTestId("detail-relief")).toHaveTextContent(/De \d+ à \d.* m d’altitude/);
  screen.unmount();
  const n = Math.ceil(s.total / 1000), monte = R.montees(points, n)!;
  expect(monte).toHaveLength(n);
  expect(Math.abs(monte.reduce((a, b) => a + b, 0) - Carte.carte().stats(s, 0, s.total)!.monteeM)).toBeLessThan(60);
  expect(R.relief(R.pointsRelief(log, null), 350, 132)).toBeNull();
  // Sans tracé gardé, le profil resté avec la séance ; un point sans altitude coupe la ligne.
  const profil = [0, 1, 2, null, 4, 5].map((a, i) => ({ distanceKm: i, altitude: a === null ? null : 100 + a * 10 }));
  expect(R.relief(R.pointsRelief({ id: "y", details: { gpxStats: { profile: profil } } } as never, null), 350, 132)!.crete).toHaveLength(2);
});
