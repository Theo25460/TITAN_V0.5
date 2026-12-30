/* N4 : la carte des sorties dans l'application. Les mêmes traces et les mêmes règles que le site (tests/carte-sortie.test.mjs) ; ce qui part du
   téléphone ; et, drapeau fermé, aucune carte chargée ni appelée. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { CATALOGS } from "../src/i18n/messages";

const mockApi: Record<string, jest.Mock> = Object.fromEntries(["routesLibrary", "routeGet", "routeGetV2", "routeForEvent", "routesList", "routesNear", "routeShared", "cleDeCoupe", "stretches", "stretchSave", "stretchDelete", "privateZones", "privateZoneSave", "privateZoneDelete", "routeDelete", "routeRename", "siteFunction"].map((n) => [n, jest.fn()]));
jest.mock("../src/data/api", () => new Proxy({ __esModule: true } as Record<string, unknown>, { get: (o, n: string) => (n in o ? o[n] : mockApi[n] ? (...a: unknown[]) => mockApi[n]!(...a) : undefined) }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "o1", useAuth: () => ({ owner: "o1" }) }));
let mockOffre = true;
jest.mock("../src/lib/offreVisible", () => ({ offreVisible: (plus: boolean) => plus || mockOffre }));
let mockLigne = true;
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), isOnline: () => mockLigne }));
let mockElite = false;
jest.mock("../src/data/hooks", () => ({ ...jest.requireActual("../src/data/hooks"), useProfile: () => ({ data: { is_elite: mockElite } }) }));
const mockPartage = jest.fn(async (..._a: unknown[]) => undefined);
jest.mock("../src/lib/exportFile", () => ({ shareTextFile: (...a: unknown[]) => mockPartage(...a) }));
const mockPosition = jest.fn();
jest.mock("../src/lib/places", () => ({ ...jest.requireActual("../src/lib/places"), locateOnce: (...a: unknown[]) => mockPosition(...a) }));
/* MapLibre est natif : ici, une carte qui répond quand on le lui demande. `mockCharge` dit si le module a été demandé. */
let mockCharge = 0;
const mockVers = jest.fn();
jest.mock("@maplibre/maplibre-react-native", () => {
  mockCharge++;
  const React = jest.requireActual("react"), { View } = jest.requireActual("react-native");
  const Map = ({ ref, ...p }: Record<string, unknown>) => { React.useImperativeHandle(ref, () => ({ getZoom: async () => 13, setSourceVisibility: async () => undefined })); return React.createElement(View, { testID: "maplibre", ...p }); };
  const Camera = ({ ref }: Record<string, unknown>) => { React.useImperativeHandle(ref, () => ({ fitBounds: () => undefined, easeTo: (o: unknown) => mockVers(o) })); return null; };
  return { Map, Camera, GeoJSONSource: ({ id, data, children }: Record<string, unknown>) => React.createElement(View, { testID: `source-${id}`, data }, children), Layer: ({ id, beforeId }: Record<string, unknown>) => React.createElement(View, { testID: `couche-${id}`, beforeId }) };
});

/* eslint-disable @typescript-eslint/no-require-imports */
const { TRACES, montee, T0 } = require("../../tests/fixtures/carte/traces.cjs") as { TRACES: Record<string, () => Lue>; montee: (o?: { facteur?: number; t0?: number; envers?: boolean }) => Lue; T0: number };
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { DialogHost, resetDialogs } = require("../src/components/Dialog");
const { RouteDetailScreen } = require("../src/screens/session/RoutesScreen");
const { PrivateZonesScreen } = require("../src/screens/settings/PrivateZonesScreen");
const Carte = require("../src/lib/carte") as typeof import("../src/lib/carte");
const { trace } = require("../src/lib/trace") as typeof import("../src/lib/trace");
const { decodeTrack } = require("../src/lib/gpsTrack") as typeof import("../src/lib/gpsTrack");
const { aPartager } = require("../src/lib/partage") as typeof import("../src/lib/partage");
const { coupeTrace } = require("../src/lib/coupeTrace") as typeof import("../src/lib/coupeTrace");
const { storyRoute } = require("../src/lib/storyRoute") as typeof import("../src/lib/storyRoute");
const { openCarte } = require("../src/data/carte") as typeof import("../src/data/carte");
const { _resetLibraryForTests } = require("../src/lib/routeLibrary");
const { setLocaleForTests } = require("../src/i18n");
/* eslint-enable @typescript-eslint/no-require-imports */

type Point = { lat: number; lon: number; ele: number | null; t: number | null; hr: number | null; power: number | null };
type Lue = { segs: Point[][]; laps: unknown[]; pauses: [number, number][] };
const JOUR = 86400000, id = (n: number) => `00000000-0000-4000-8000-0000000d${String(n).padStart(4, "0")}`;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const doc = (t: Lue) => trace().encoder(t as any, { t0: t.segs[0]![0]!.t ?? T0 })!;
const suite = (nom: string) => { const d = doc(TRACES[nom]!()); return Carte.suiteDe(d, decodeTrack(d))!; };
const ligne = (n: number, t: Lue, plus: Record<string, unknown> = {}) => { const p = t.segs.flat(), a = p[0]!.t ?? T0; return { id: id(n), sport: "trail", startedAt: new Date(a).toISOString(), distanceM: 13354, durationS: p.at(-1)!.t ? Math.round((p.at(-1)!.t! - a) / 1000) : 0, ascentM: 400, points: p.length, eventId: null, name: "", origin: "recorded", summary: null, track: doc(t), ...plus }; };
type Ligne = ReturnType<typeof ligne>;
/** Un module du site, lu tel quel. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-implied-eval
const duSite = (f: string): any => { const m = { exports: {} }; new Function("module", "require", "window", readFileSync(join(__dirname, "../..", f), "utf8"))(m, (x: string) => duSite(join(dirname(f), x)), undefined); return m.exports; };
const lent = (n: number) => new Promise((r) => setTimeout(r, n));

let reseau: jest.SpyInstance;
beforeEach(async () => {
  jest.clearAllMocks(); Object.values(mockApi).forEach((m) => m.mockReset());
  mockElite = false; mockLigne = true; mockOffre = true; resetDialogs(); _resetLibraryForTests(); Carte._oublierFond(); await AsyncStorage.clear();
  reseau = jest.spyOn(globalThis, "fetch").mockImplementation(async () => { throw new TypeError("Network request failed"); });
  mockApi.cleDeCoupe!.mockResolvedValue("0b9d2f4e-51c6-4c7a-8a3d-6f20e4b7c915");
  mockApi.privateZones!.mockResolvedValue([]); mockApi.stretches!.mockResolvedValue([]);
  act(() => openCarte(true));
});
afterEach(() => { reseau.mockRestore(); act(() => openCarte(false)); setLocaleForTests("fr"); });

/* ---------- Les règles, sans écran ---------- */
test("les dix traces de référence se lisent comme sur le site, avec ou sans leur document", () => {
  const site = duSite("js/core/carte-sortie.js"), lire = duSite("js/core/trace.js").lire;
  expect(Object.keys(TRACES)).toHaveLength(10);
  for (const [nom, faire] of Object.entries(TRACES)) {
    const d = doc(faire()), s = Carte.suiteDe(d, null)!, la = site.suite(lire(d));
    expect([nom, s.total, s.points.length, Carte.carte().disponibles(s)]).toEqual([nom, la.total, la.points.length, site.disponibles(la)]);
    expect(Carte.carte().portions(s)).toEqual(site.portions(la));
    // Un parcours gardé sans son document se dessine encore : les positions suffisent.
    expect(Math.abs(Carte.suiteDe(null, decodeTrack(d))!.total - s.total)).toBeLessThan(5);
  }
  expect(Carte.suiteDe({} as never, null)).toBeNull();
});

test("les textes français sont ceux du site", () => {
  const plat = (o: Record<string, unknown>, p = ""): [string, string][] => Object.entries(o).flatMap(([k, v]) => (typeof v === "string" ? [[p + k, v] as [string, string]] : plat(v as Record<string, unknown>, `${p}${k}.`)));
  const textes = new Map(plat(duSite("js/textes/fr.js").TEXTES.carte)), propres = /^zones\.gps/, ecarts: string[] = [];
  for (const [k, v] of Object.entries(CATALOGS.fr)) {
    if (!k.startsWith("carte.") || typeof v !== "string") continue;
    const cle = k.slice(6);
    if (!propres.test(cle) && textes.get(cle)?.replace(/\u00a0|\u202f/g, " ") !== v.replace(/\u00a0|\u202f/g, " ")) ecarts.push(`${cle} : « ${v} » / « ${textes.get(cle)} »`);
  }
  expect(textes.size).toBeGreaterThan(100);
  expect(ecarts).toEqual([]);
});

test("le profil : sans altitude, l'allure la plus rapide est en haut", () => {
  const t = TRACES["sans altitude"]!();
  // Deux moitiés : la seconde va deux fois plus vite.
  const pts = t.segs[0]!; let h = T0; pts.forEach((p, i) => { p.t = Math.round(h / 1000) * 1000; h += i < pts.length / 2 ? 10000 : 5000; });
  const s = Carte.suiteDe(doc(t), null)!, p = Carte.profil(s, "allure", Carte.carte().echelle(s, "allure"), 300, 132);
  const y = [...p.crete.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const), moyenne = (l: readonly (readonly [number, number])[]) => l.reduce((n, q) => n + q[1], 0) / l.length;
  expect(moyenne(y.filter(([x]) => x > 180))).toBeLessThan(moyenne(y.filter(([x]) => x < 120)) - 20);
});

test("le dessin sans fond : cadré comme la carte, et un toucher retrouve le point", () => {
  const s = suite("montée, crête et descente"), marge = { top: 32, right: 64, bottom: 32, left: 32 }, p = Carte.projection(Carte.carte().emprise(s.points), 390, 380, marge);
  for (const q of s.points) { const [x, y] = p.vers(q.lat, q.lon); expect(x).toBeGreaterThanOrEqual(31); expect(x).toBeLessThanOrEqual(327); expect(y).toBeGreaterThanOrEqual(31); expect(y).toBeLessThanOrEqual(349); }
  const q = Carte.carte().au(s, 5000), [lat, lon] = p.depuis(...p.vers(q.lat, q.lon));
  expect(Math.abs(Carte.carte().plusPres(s, lat, lon, 5000).m - 5000)).toBeLessThan(60);
});

/* ---------- Ce qui part du téléphone ---------- */
const parti = [[[4585000, 611000], [4585400, 611000], [4585900, 611200]]];
test("un partage montre ce que le serveur a coupé, et rien d'autre", async () => {
  const track = decodeTrack(doc(montee()));
  mockApi.routeShared!.mockResolvedValue({ segs: parti, distanceM: 1000, zone: true });
  const r = await aPartager("o1", id(9), track);
  expect(r.track!.segs.map((s) => s.map((p) => [Math.round(p.lat * 1e5), Math.round(p.lon * 1e5)]))).toEqual(parti);
  expect(r.track!.segs.flat().every((p) => p.alt === null && !p.t)).toBe(true);
  // Tout est dans une zone : rien ne part.
  mockApi.routeShared!.mockResolvedValue({ segs: null, distanceM: 0, zone: true });
  expect(await aPartager("o1", id(9), track)).toEqual({ track: null, raison: "court" });
  // Un refus ou une panne : rien ne part non plus, jamais la coupe du téléphone à la place.
  mockApi.routeShared!.mockRejectedValue(new Error("TITAN_ERROR"));
  expect(await aPartager("o1", id(9), track)).toEqual({ track: null, raison: "panne" });
});
test("le téléphone ne coupe lui-même que là où aucune zone ne peut exister", async () => {
  const track = decodeTrack(doc(montee())), premier = track.segs[0]![0]!;
  const loin = (r: Awaited<ReturnType<typeof aPartager>>) => { const p = r.track!.segs[0]![0]!; return Math.hypot((p.lat - premier.lat) * 111195, (p.lon - premier.lon) * 77000); };
  // Un serveur d'avant la migration : la même règle, 300 m au moins à chaque bout.
  mockApi.routeShared!.mockResolvedValue(null);
  expect(loin(await aPartager("o1", id(9), track))).toBeGreaterThanOrEqual(299);
  // Un parcours encore sur le téléphone : seulement si le compte dit n'avoir aucune zone.
  expect(loin(await aPartager("o1", null, track))).toBeGreaterThanOrEqual(299);
  mockApi.privateZones!.mockResolvedValue([{ id: "z", name: "Maison", lat: 45.85, lon: 6.11, radiusM: 400 }]);
  expect(await aPartager("o1", null, track)).toEqual({ track: null, raison: "panne" });
  mockApi.privateZones!.mockRejectedValue(new Error("Network request failed"));
  expect((await aPartager("o1", null, track)).track).toBeNull();
  // La même coupe que celle du site et du serveur, avec le secret du compte ; sans lui, rien ne part.
  mockApi.privateZones!.mockResolvedValue([]);
  const attendu = coupeTrace().coupe(track.segs, "0b9d2f4e-51c6-4c7a-8a3d-6f20e4b7c915");
  expect((await aPartager("o1", null, track)).track!.segs).toEqual(attendu);
  expect(mockApi.cleDeCoupe).toHaveBeenCalledWith("o1");
  mockApi.cleDeCoupe!.mockResolvedValue(null);
  expect(await aPartager("o1", null, track)).toEqual({ track: null, raison: "panne" });
  mockApi.routeShared!.mockResolvedValue(null);
  expect(await aPartager("o1", id(9), track)).toEqual({ track: null, raison: "panne" });
});
test("la carte à partager d'une séance suit la même coupe ; sans réponse, elle n'a pas de tracé", async () => {
  mockApi.routeForEvent!.mockResolvedValue({ id: id(9) }); mockApi.routeGet!.mockResolvedValue({ track: doc(montee()) });
  mockApi.routeShared!.mockResolvedValue({ segs: parti, distanceM: 1000, zone: true });
  expect((await storyRoute("o1", "seance"))!.segs[0]).toHaveLength(3);
  expect(mockApi.routeShared).toHaveBeenCalledWith("o1", id(9));
  mockApi.routeShared!.mockRejectedValue(new Error("x"));
  expect(await storyRoute("o1", "seance")).toBeNull();
});
test("la carte à partager a aussi le tracé entier, avec les chiffres de ce que chacun montre", async () => {
  mockApi.routeForEvent!.mockResolvedValue({ id: id(9) }); mockApi.routeGet!.mockResolvedValue({ track: doc(montee()) });
  const entier = [[[4584500, 611000], ...parti[0]!, [4586500, 611300]]];
  const serveur = (tout: object | null | Error) => mockApi.routeShared!.mockImplementation(async (_o: string, _i: string, whole?: boolean) => { if (!whole) return { segs: parti, distanceM: 1012, seconds: 400, cut: true }; if (tout instanceof Error) throw tout; return tout; });
  serveur({ segs: entier, distanceM: 2222, seconds: 900, cut: false });
  const r = (await storyRoute("o1", "seance"))!;
  expect([r.segs[0]!.length, r.part, r.whole!.segs[0]!.length, r.whole!.part]).toEqual([3, { m: 1012, s: 400 }, 5, null]);
  expect(mockApi.routeShared!.mock.calls).toEqual([["o1", id(9)], ["o1", id(9), true]]);
  // Une zone privée cache encore quelque chose : les chiffres restent ceux de cette partie.
  serveur({ segs: entier, distanceM: 2222, seconds: null, cut: true });
  expect((await storyRoute("o1", "seance"))!.whole!.part).toEqual({ m: 2222, s: null });
  // Le tracé entier n'arrive pas, ou le serveur ne connaît pas ce choix : il n'est pas proposé, et rien ne le remplace.
  for (const x of [new Error("x"), null]) { serveur(x); const seul = (await storyRoute("o1", "seance"))!; expect([seul.segs[0]!.length, seul.whole]).toEqual([3, null]); }
  // Un serveur sans la fonction n'a aucune zone : le téléphone coupe, et connaît le tracé entier.
  mockApi.routeShared!.mockResolvedValue(null);
  mockApi.cleDeCoupe!.mockResolvedValue("0b9d2f4e-51c6-4c7a-8a3d-6f20e4b7c915");
  const track = decodeTrack(doc(montee())), ici = (await storyRoute("o1", "seance"))!, attendu = coupeTrace().partie(track.segs, "0b9d2f4e-51c6-4c7a-8a3d-6f20e4b7c915")!;
  expect(ici.part).toEqual({ m: attendu.m, s: attendu.s });
  expect([ici.segs.flat().length, ici.whole!.segs.flat().length, ici.whole!.part]).toEqual([attendu.segs.flat().length, track.segs.flat().length, null]);
});
test("les pauses de la montre ne comptent pas dans la partie visible", async () => {
  const d = doc(montee()), t = d.segs[0]!, milieu = t[Math.floor(t.length / 2)]![2] as number;
  mockApi.routeForEvent!.mockResolvedValue({ id: id(9) }); mockApi.routeShared!.mockResolvedValue(null);
  mockApi.cleDeCoupe!.mockResolvedValue("0b9d2f4e-51c6-4c7a-8a3d-6f20e4b7c915");
  mockApi.routeGet!.mockResolvedValue({ track: d });
  const sans = (await storyRoute("o1", "seance"))!.part!;
  mockApi.routeGet!.mockResolvedValue({ track: { ...d, v: 2, pauses: [[0, 1], [milieu, milieu + 5]] } });
  expect((await storyRoute("o1", "seance"))!.part).toEqual({ m: sans.m, s: sans.s! - 5 });
});

/* ---------- L'écran du parcours ---------- */
const nav = { navigate: jest.fn(), goBack: jest.fn(), push: jest.fn(), setOptions: jest.fn() };
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav() }));
const mockNav = () => nav;
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const monter = (Ecran: any, params: unknown, nom: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}><SafeAreaProvider initialMetrics={metrics}><ToastProvider><Ecran navigation={nav} route={{ key: "k", name: nom, params }} /><DialogHost /></ToastProvider></SafeAreaProvider></QueryClientProvider>);
const servir = (lignes: Ligne[]) => {
  mockApi.routesLibrary!.mockResolvedValue({ routes: lignes.map(({ track: _t, ...r }) => r), legacy: false });
  mockApi.routeGetV2!.mockImplementation(async (_o: string, qui: string) => { const r = lignes.find((x) => x.id === qui); if (!r) throw new Error("ROUTE_NOT_FOUND"); return { ...r, legacy: false }; });
};
const poser = () => { for (const v of screen.queryAllByTestId("carte")) fireEvent(v, "layout", { nativeEvent: { layout: { width: 390, height: 380, x: 0, y: 0 } } }); };
const ouvrir = async (lignes: Ligne[] = [ligne(9, montee())]) => { servir(lignes); monter(RouteDetailScreen, { id: id(9) }, "Route"); await screen.findByTestId("carte-sortie"); await act(async () => { poser(); await lent(5); }); };
/** L'hôte de la carte répond : son index, puis le dessin de l'application. */
const servirFond = () => {
  const style = { version: 8, layers: [{ id: "eau", type: "fill" }, { id: "villes", type: "symbol" }] };
  reseau.mockImplementation(async (url: string) => ({ ok: true, json: async () => (url.endsWith("/carte.json") ? { applications: { fr: "https://carte.titan-app.fr/style-app-fr.json" } } : style) }));
  return style;
};
type Noeud = { children: (string | Noeud)[] };
const lireTexte = (n: Noeud): string => n.children.map((c) => (typeof c === "string" ? c : lireTexte(c))).join(" ");
const texteDe = (testID: string) => lireTexte(screen.getByTestId(testID) as unknown as Noeud).replace(/\s+/g, " ").trim();
const rang = (nom: string) => screen.getByRole("button", { name: new RegExp(`^${nom}, `) });

test("drapeau fermé : l'écran d'avant, aucune carte chargée, aucun appel à l'hôte de la carte", async () => {
  act(() => openCarte(false));
  servir([ligne(9, montee())]);
  monter(RouteDetailScreen, { id: id(9) }, "Route");
  await screen.findByText("Comparer mes sorties sur ce parcours");
  expect(screen.queryByTestId("carte-sortie")).toBeNull();
  expect(screen.queryByTestId("carte")).toBeNull();
  expect(reseau).not.toHaveBeenCalled();
  expect(mockCharge).toBe(0);
  for (const n of ["stretches", "privateZones", "routesNear"]) expect(mockApi[n]).not.toHaveBeenCalled();
});

test("l'hôte de la carte ne répond pas : le tracé en couleur reste, le profil et les portions marchent, le crédit ne ment pas", async () => {
  await ouvrir();
  expect(screen.getByTestId("carte-dessin")).toBeTruthy();
  expect(screen.queryByTestId("carte-credit")).toBeNull();
  // Une phrase dit ce qui manque, sous la carte, sans rien ouvrir ni rien bloquer.
  expect(await screen.findByTestId("carte-sans-fond")).toHaveTextContent("Le fond de carte n’est pas disponible. Ton tracé reste lisible.");
  expect(nav.setOptions).toHaveBeenLastCalledWith({ title: `Trail, 14 septembre${new Date().getFullYear() === 2026 ? "" : " 2026"}` }); // le même titre que sur le site
  expect(mockCharge).toBe(0);
  expect(reseau.mock.calls.map((c) => c[0])).toEqual(["https://carte.titan-app.fr/carte.json"]);
  expect(texteDe("carte-portion")).toContain("Toute la sortie");
  expect(texteDe("carte-portion")).toMatch(/13,4 km/);
  // La première montée : une portion se choisit d'un toucher, ses nombres suivent, un second toucher rend la sortie entière.
  fireEvent.press(rang("Montée"));
  expect(texteDe("carte-portion")).toMatch(/^Montée/);
  expect(texteDe("carte-portion")).toMatch(/\d{3} m/);
  fireEvent.press(rang("Montée"));
  expect(texteDe("carte-portion")).toContain("Toute la sortie");
  fireEvent.press(screen.getByTestId("carte-calques"));
  expect(await screen.findAllByText("Le fond de carte n’est pas disponible. Ton tracé reste lisible.")).toHaveLength(2);
});

test("la carte arrive : MapLibre reçoit notre dessin, le crédit d'OpenStreetMap est là, le tracé passe sous les noms", async () => {
  const style = servirFond();
  await ouvrir();
  const carte = await screen.findByTestId("maplibre");
  expect(JSON.parse(carte.props.mapStyle)).toEqual(style);
  expect(carte.props).toMatchObject({ dragPan: false, attribution: false, logo: false });
  await act(async () => { carte.props.onDidFinishLoadingStyle(); });
  await act(async () => { screen.getByTestId("maplibre").props.onDidFinishRenderingMapFully(); });
  expect(screen.getByTestId("carte-fond")).toBeTruthy();
  expect(screen.queryByTestId("carte-sans-fond")).toBeNull();
  expect(screen.getByTestId("carte-credit")).toHaveTextContent("© OpenStreetMap");
  expect(screen.getByTestId("couche-ct-traits").props.beforeId).toBe("villes");
  expect(screen.getByTestId("source-ct-traits").props.data.features.length).toBeGreaterThan(3);
});

test("un style d'un autre hôte est refusé", async () => {
  reseau.mockImplementation(async () => ({ ok: true, json: async () => ({ applications: { fr: "https://ailleurs.example/style.json" } }) }));
  await expect(Carte.lireFond("fr")).rejects.toThrow("style");
  expect(reseau).toHaveBeenCalledTimes(1);
});

test("un lecteur d'écran déplace le point et les poignées, et entend où il est", async () => {
  await ouvrir();
  fireEvent(screen.getByTestId("carte-profil").children[0] as never, "layout", { nativeEvent: { layout: { width: 350, height: 176, x: 0, y: 0 } } });
  const curseur = (q: string) => screen.getByTestId(`carte-${q}`);
  expect(curseur("a").props.accessibilityLabel).toBe("Fin de la portion");
  const avant = curseur("ici").props.accessibilityValue.text;
  expect(avant).toMatch(/Distance .+ km, Temps .+, Allure .+ \/km/);
  fireEvent(curseur("ici"), "accessibilityAction", { nativeEvent: { actionName: "increment" } });
  expect(curseur("ici").props.accessibilityValue.text).not.toBe(avant);
  fireEvent(curseur("a"), "accessibilityAction", { nativeEvent: { actionName: "decrement" } });
  await waitFor(() => expect(texteDe("carte-portion")).toContain("Portion choisie"));
});

test("les passages : deux sans TITAN+, tous avec ; seuls les deux bouts de la portion partent", async () => {
  const lignes = [ligne(9, montee()), ...([[1, 0.9, -28], [2, 1.1, -21], [3, 0.95, -14], [4, 1.05, -7]] as const).map(([n, facteur, j]) => ligne(n, montee({ facteur, t0: T0 + j * JOUR })))];
  mockApi.routesNear!.mockResolvedValue(lignes.slice(1).map((r) => ({ id: r.id, sport: r.sport, startedAt: r.startedAt, distanceM: r.distanceM })));
  await ouvrir(lignes);
  fireEvent.press(rang("Montée"));
  fireEvent.press(screen.getByTestId("carte-vue-passages"));
  await screen.findByTestId("carte-plus");
  expect(screen.getAllByTestId(/^carte-face-/)).toHaveLength(1);
  expect(texteDe("carte-reponse")).toMatch(/Ton meilleur passage va .+ plus vite/);
  expect(texteDe("carte-compare")).toContain("Le terrain et la météo ne sont pas corrigés.");
  const [, a, b] = mockApi.routesNear!.mock.calls[0]!;
  expect([a, b].flat().every(Number.isInteger)).toBe(true);
  expect(mockApi.routesNear!.mock.calls[0]).toHaveLength(3);
  // Seule la sortie la plus récente a été lue en plus de celle-ci.
  expect(mockApi.routeGetV2!.mock.calls.map((c) => c[1])).toEqual([id(9), id(4)]);
  fireEvent.press(screen.getByTestId("carte-plus"));
  expect(nav.navigate).toHaveBeenLastCalledWith("TitanPlus");
  screen.unmount();
  // Un iPhone sans achat intégré : la même limite, sans offre.
  mockOffre = false;
  await ouvrir(lignes);
  fireEvent.press(rang("Montée"));
  fireEvent.press(screen.getByTestId("carte-vue-passages"));
  await screen.findByTestId("carte-compare");
  await waitFor(() => expect(screen.queryByText("Lecture de tes sorties")).toBeNull());
  expect(screen.getAllByTestId(/^carte-face-/)).toHaveLength(1);
  expect(screen.queryByTestId("carte-plus")).toBeNull();
  screen.unmount();
  mockElite = true;
  await ouvrir(lignes);
  fireEvent.press(rang("Montée"));
  fireEvent.press(screen.getByTestId("carte-vue-passages"));
  await waitFor(() => expect(screen.getAllByTestId(/^carte-face-/)).toHaveLength(4));
  expect(screen.queryByTestId("carte-plus")).toBeNull();
});

test("les passages sans la migration, puis sans réponse : l'écran le dit et propose de réessayer", async () => {
  mockApi.routesNear!.mockRejectedValueOnce(Object.assign(new Error("RPC_MISSING"), { missing: true }));
  await ouvrir();
  fireEvent.press(rang("Montée"));
  fireEvent.press(screen.getByTestId("carte-vue-passages"));
  expect(await screen.findByText("La comparaison des passages n’est pas encore ouverte.")).toBeTruthy();
  mockApi.routesNear!.mockRejectedValueOnce(new Error("boom")).mockResolvedValueOnce([]);
  fireEvent.press(screen.getByTestId("carte-vue-portions")); fireEvent.press(screen.getByTestId("carte-vue-passages"));
  fireEvent.press(await screen.findByTestId("carte-encore"));
  expect(await screen.findByText("Aucune autre sortie ne passe ici.")).toBeTruthy();
});

test("suivre une portion : un nom, la seule portion choisie part, puis elle se retrouve en tête", async () => {
  mockApi.stretchSave!.mockRejectedValueOnce(new Error("STRETCH_LIMIT")).mockResolvedValueOnce({ id: "p1" });
  await ouvrir();
  fireEvent.press(rang("Montée"));
  fireEvent.press(await screen.findByTestId("carte-suivre"));
  fireEvent.changeText(screen.getByTestId("carte-suivre-nom"), "Côte du Semnoz");
  await act(async () => { fireEvent.press(screen.getByTestId("carte-suivre-oui")); await lent(5); });
  expect(screen.getByText("Tu suis déjà 30 portions. Retire-en une pour ajouter celle-ci.")).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByTestId("carte-suivre-oui")); await lent(5); });
  const [, envoi] = mockApi.stretchSave!.mock.calls[1]!, tout = Carte.suiteDe(doc(montee()), null)!;
  expect(envoi).toMatchObject({ name: "Côte du Semnoz", sport: "trail" });
  expect(envoi.clientId).toBe(mockApi.stretchSave!.mock.calls[0]![1].clientId);
  expect(envoi.line.length).toBeLessThan(tout.points.length);
  expect(await screen.findByText("Portions suivies")).toBeTruthy();
  expect(screen.queryByTestId("carte-suivre")).toBeNull();
});

test("partager le parcours demande la coupe au serveur ; une panne ne laisse rien partir ; « Télécharger » garde la sortie entière", async () => {
  await ouvrir();
  mockApi.routeShared!.mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce({ segs: parti, distanceM: 1000, zone: true });
  const bouton = screen.getByRole("button", { name: /Partager/ });
  await act(async () => { fireEvent.press(bouton); await lent(5); });
  expect(mockPartage).not.toHaveBeenCalled();
  expect(screen.getByText("Le partage n’a pas abouti. Rien n’est parti.")).toBeTruthy();
  await act(async () => { fireEvent.press(bouton); await lent(5); });
  const gpx = String(mockPartage.mock.calls[0]!.find((x) => /<gpx/.test(String(x))));
  expect(gpx.match(/<trkpt/g)).toHaveLength(3);
  expect(gpx).not.toMatch(/<ele>|<time>/);
});

/* ---------- Les zones privées ---------- */
const maison = { id: "z1", name: "Maison", lat: 45.8992, lon: 6.1294, radiusM: 400 };
test("les zones privées : la liste, cinq au plus, et ce que dit un serveur sans la migration", async () => {
  mockApi.privateZones!.mockResolvedValue([maison]);
  monter(PrivateZonesScreen, undefined, "PrivateZones");
  fireEvent.press(await screen.findByTestId("zone-0"));
  expect(nav.push).toHaveBeenLastCalledWith("PrivateZones", { zone: "z1" });
  expect(screen.getByText("400 m autour")).toBeTruthy();
  screen.unmount();
  mockApi.privateZones!.mockResolvedValue(Array.from({ length: 5 }, (_, i) => ({ ...maison, id: `z${i}` })));
  monter(PrivateZonesScreen, undefined, "PrivateZones");
  await screen.findByTestId("zone-4");
  expect(screen.queryByTestId("zones-ajouter")).toBeNull();
  screen.unmount();
  mockApi.privateZones!.mockResolvedValue(null);
  monter(PrivateZonesScreen, undefined, "PrivateZones");
  expect(await screen.findByText("Les zones privées ne sont pas encore ouvertes.")).toBeTruthy();
});

test("ajouter une zone : la position se lit une fois, à la demande ; le nom et le lieu sont exigés avant l'envoi", async () => {
  mockPosition.mockResolvedValue({ ok: true, lat: 45.8992, lon: 6.1294, accuracyM: 12, at: 0 });
  mockApi.privateZoneSave!.mockRejectedValueOnce(new Error("ZONE_LIMIT")).mockResolvedValueOnce({ id: "z9", created: true });
  monter(PrivateZonesScreen, { zone: "nouvelle" }, "PrivateZones");
  const garder = async () => { await act(async () => { fireEvent.press(screen.getByTestId("zone-garder")); await lent(5); }); };
  await screen.findByTestId("zone-garder");
  expect(mockPosition).not.toHaveBeenCalled();
  // Sans carte, une phrase le dit, rien n'est choisi à la place de la personne, et les coordonnées restent derrière leur bouton.
  expect(await screen.findByTestId("zone-sans-carte")).toHaveTextContent("La carte n’est pas disponible. Utilise ta position, le départ de ta dernière sortie ou des coordonnées.");
  expect(screen.queryByTestId("zone-lieu")).toBeNull(); expect(mockApi.routesList).not.toHaveBeenCalled();
  await garder();
  expect(screen.getByTestId("zone-erreur")).toHaveTextContent("Donne un nom à cette zone.");
  fireEvent.changeText(screen.getByTestId("zone-nom"), " Maison ");
  await garder();
  expect(screen.getByTestId("zone-erreur")).toHaveTextContent("Indique où se trouve cette zone.");
  expect(screen.getByTestId("zone-lieu").props.value).toBe(""); // sans carte, le refus mène aux coordonnées
  await act(async () => { fireEvent.press(screen.getByTestId("zone-ici")); await lent(5); });
  expect(screen.getByTestId("zone-lieu").props.value).toBe("45.89920, 6.12940");
  expect(screen.getByTestId("zone-phrase")).toHaveTextContent("Position trouvée, à 12 m près.");
  fireEvent.press(screen.getByTestId("zone-rayon-600"));
  await garder();
  expect(screen.getByTestId("zone-erreur")).toHaveTextContent("Cinq zones au plus. Supprimes-en une pour en ajouter.");
  await garder();
  expect(mockApi.privateZoneSave).toHaveBeenLastCalledWith("o1", { id: null, name: "Maison", lat: 45.8992, lon: 6.1294, radiusM: 600 });
  expect(nav.goBack).toHaveBeenCalledTimes(1);
});

test.each([
  ["fr", { outings: 1, challenges: 0 }, "Zone enregistrée.", "Ton parcours la traversait. Il est retiré d’une sortie. Le reste ne change pas."],
  ["fr", { outings: 2, challenges: 1 }, "Zone enregistrée.", "Tes parcours la traversaient. Ils sont retirés de 2 sorties et d’un défi. Le reste ne change pas."],
  ["en", { outings: 0, challenges: 1 }, "Zone saved.", "Your route went through it. It is removed from one challenge. Nothing else changes."],
  ["de", { outings: 2, challenges: 2 }, "Zone gespeichert.", "Deine Strecken führten hindurch. Sie sind aus 2 Ausflügen und aus 2 Wettstreiten entfernt. Sonst ändert sich nichts."],
  ["fr", { outings: 0, challenges: 0 }, "Zone enregistrée. Tes prochains partages la cachent.", null],
] as const)("une zone qui retire un parcours déjà posé le dit (%s, %j)", async (langue, retire, titre, suite) => {
  setLocaleForTests(langue);
  mockApi.privateZones!.mockResolvedValue([maison]); mockApi.privateZoneSave!.mockResolvedValue({ id: "z1", created: false, ...retire });
  monter(PrivateZonesScreen, { zone: "z1" }, "PrivateZones");
  await act(async () => { fireEvent.press(await screen.findByTestId("zone-garder")); await lent(5); });
  expect(await screen.findByText(titre)).toBeTruthy();
  if (suite) expect(screen.getByText(suite)).toBeTruthy(); else expect(screen.queryByText(/retiré/)).toBeNull();
});

test("le départ de la dernière sortie place la zone ; la supprimer demande une confirmation", async () => {
  mockApi.privateZones!.mockResolvedValue([maison]);
  mockApi.routesList!.mockResolvedValue([ligne(1, montee({ t0: T0 - JOUR })), ligne(9, montee()), ligne(3, montee({ t0: T0 + JOUR }), { origin: "planned" })]);
  mockApi.routeGet!.mockResolvedValue({ track: doc(montee()) }); mockApi.privateZoneDelete!.mockResolvedValue(true);
  monter(PrivateZonesScreen, { zone: "z1" }, "PrivateZones");
  await act(async () => { fireEvent.press(await screen.findByTestId("zone-depart")); await lent(5); });
  expect(mockApi.routeGet).toHaveBeenCalledWith("o1", id(9));
  fireEvent.press(screen.getByTestId("zone-saisir"));
  expect(screen.getByTestId("zone-lieu").props.value).toBe("45.85000, 6.11000");
  await act(async () => { fireEvent.press(screen.getByTestId("zone-retirer")); await lent(5); });
  expect(mockApi.privateZoneDelete).not.toHaveBeenCalled();
  expect(screen.getByText("Supprimer « Maison » ?")).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getAllByText("Supprimer la zone").at(-1)!); await lent(5); });
  expect(mockApi.privateZoneDelete).toHaveBeenCalledWith("o1", "z1");
  expect(nav.goBack).toHaveBeenCalled();
});

test("une zone se place en déplaçant la carte sous le point, d'une touche, ou avec + et − ; de trop loin, aucun lieu n'est choisi", async () => {
  servirFond();
  mockApi.routesList!.mockResolvedValue([ligne(9, montee())]); mockApi.routeGet!.mockResolvedValue({ track: doc(montee()) }); mockApi.privateZoneSave!.mockResolvedValue({ id: "z9", created: true });
  monter(PrivateZonesScreen, { zone: "nouvelle" }, "PrivateZones");
  const carte = await screen.findByTestId("maplibre"), derniere = () => mockVers.mock.calls.at(-1)![0] as { center: [number, number]; zoom: number };
  expect(mockApi.routesList).not.toHaveBeenCalled();
  // Une zone neuve s'ouvre sur le départ de la dernière sortie, et le dit.
  await act(async () => { fireEvent(carte, "didFinishLoadingStyle"); await lent(5); });
  expect(screen.getByTestId("zone-phrase")).toHaveTextContent("Départ de ta sortie du 14 septembre.");
  expect(derniere().center).toEqual([6.11, 45.85]);
  fireEvent.press(screen.getByTestId("zone-saisir"));
  const lieu = () => screen.getByTestId("zone-lieu").props.value as string, zoom = derniere().zoom, cercle = () => (screen.getByTestId("zone-cercle").props.style as { width?: number }[])[1]!.width!;
  const arrive = (lon: number, lat: number, z: number, userInteraction: boolean) => act(async () => { fireEvent(carte, "regionDidChange", { nativeEvent: { center: [lon, lat], zoom: z, userInteraction } }); });
  await arrive(6.11, 45.85, zoom, false);
  expect(lieu()).toBe("45.85000, 6.11000"); // l'arrivée de la carte n'est pas un geste
  expect(cercle()).toBeGreaterThan(150);
  await arrive(6.112, 45.851, zoom, true);
  expect(lieu()).toBe("45.85100, 6.11200"); expect(screen.queryByTestId("zone-phrase")).toBeNull();
  // Toucher un endroit l'amène sous le point.
  await act(async () => { fireEvent(carte, "press", { nativeEvent: { lngLat: [6.114, 45.852], point: [10, 10] } }); });
  expect(derniere()).toMatchObject({ center: [6.114, 45.852], zoom });
  await arrive(6.114, 45.852, zoom, false);
  expect(lieu()).toBe("45.85200, 6.11400");
  await act(async () => { fireEvent.press(screen.getByRole("button", { name: "Rapprocher" })); });
  expect(derniere().zoom).toBeCloseTo(Math.min(17, zoom + 1), 5);
  // De trop loin, le cercle ne montrerait rien.
  await arrive(6.114, 45.852, 8, true);
  expect(screen.queryByTestId("zone-cercle")).toBeNull();
  expect(screen.getByTestId("zone-phrase")).toHaveTextContent("Rapproche la carte pour voir le cercle."); expect(lieu()).toBe("");
  await arrive(6.114, 45.852, zoom, true);
  fireEvent.changeText(screen.getByTestId("zone-nom"), "Maison");
  await act(async () => { fireEvent.press(screen.getByTestId("zone-garder")); await lent(5); });
  expect(mockApi.privateZoneSave).toHaveBeenLastCalledWith("o1", { id: null, name: "Maison", lat: 45.852, lon: 6.114, radiusM: 400 });
});

test("hors connexion, un partage ne part pas : les zones du compte n'ont pas pu être retirées", async () => {
  mockLigne = false;
  for (const qui of [id(9), null]) expect(await aPartager("o1", qui, decodeTrack(doc(montee())))).toEqual({ track: null, raison: "horsLigne" });
  expect(mockApi.routeShared).not.toHaveBeenCalled();
});
