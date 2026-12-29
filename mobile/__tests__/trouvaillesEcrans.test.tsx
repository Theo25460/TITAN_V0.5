/* F25 : les trouvailles et le compagnon, dans l'application. Ce que la page annonce est exact, rien ne se perd après une absence, et rien ne paraît tant
   que le drapeau est fermé. Les règles seules sont vérifiées par tests/trouvailles.test.mjs et tests/compagnon.test.mjs. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Children, cloneElement, Fragment } from "react";
import { ATLAS_IMAGES } from "../src/core/atlasImages.generated";
import { Compagnon, Trouvailles } from "../src/core/trouvailles";
import { flagsKey } from "../src/data/flags";
import { setLocaleForTests } from "../src/i18n";
import { forgetAccountCache } from "../src/lib/storage";

const mock = { logs: [] as Record<string, unknown>[], complete: true, panne: false, enLigne: true, visiteur: false }, mockRelire = jest.fn(), mockNav = { navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn() };
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn", isDiscovery: mock.visiteur }) }));
jest.mock("../src/data/hooks", () => ({ ...jest.requireActual("../src/data/hooks"), useLogs: () => ({ logs: mock.logs, active: mock.logs, coverage: { complete: mock.complete }, isError: mock.panne, isFetching: false, refetch: mockRelire }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => mock.enLigne }));
jest.mock("../src/lib/motion", () => ({ useReducedMotion: () => true, reducedMotion: () => true }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { TrouvaillesScreen } = require("../src/screens/trouvailles/Trouvailles");
const { RangeeJeu } = require("../src/screens/home/RangeeJeu");
const { oublierJeuPourLesEssais } = require("../src/data/jeu");
const { oublierTrouvaillesPourLesEssais } = require("../src/data/trouvailles");
/* eslint-enable @typescript-eslint/no-require-imports */

/** Seul drapeau ouvert ici : la ligne de jeu de l'Accueil est la sienne. */
const RangeeTrouvailles = () => <RangeeJeu jour="2026-12-28" />;
const CLE = "titan.trouvailles.v1:owner-a", cache = { includeHiddenElements: true };
/** `n` jours actifs, un sur deux, un sport après l'autre ; le premier sport ouvre le journal. */
const jours = (n: number, sports = ["running"], depuis = 0) => Array.from({ length: n }, (_, i) => { const d = new Date(Date.now() - (depuis + i * 2) * 864e5 - 6e4).toISOString(); return { id: `d${n - i}`, client_event_id: `d${n - i}`, sport: sports[(n - 1 - i) % sports.length], date: d, created_at: d, val: 45, unit: "min", details: { duration: 45 } }; });
const garde = async () => JSON.parse((await AsyncStorage.getItem(CLE)) ?? "{}");
const pose = async () => { await act(async () => {}); await act(async () => {}); };
const monter = async (node: React.ReactElement, ouvert = true) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  qc.setQueryData(flagsKey("owner-a"), { flags: { "screens.trouvailles": ouvert } });
  // Un nouvel élément à chaque appel : le même objet ne serait pas relu.
  const meme = () => <QueryClientProvider client={qc}><SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }}>{node.type === Fragment ? Children.map((node.props as { children: React.ReactElement[] }).children, (x) => cloneElement(x)) : cloneElement(node)}</SafeAreaProvider></QueryClientProvider>;
  const vue = render(meme());
  await pose();
  return { ...vue, meme };
};
const net = (s: string) => s.replace(/[\u00a0\u202f\u2060]/g, (c) => (c === "\u2060" ? "" : " "));
const texte = (id: string) => { const lire = (n: unknown): string => (typeof n === "string" ? n : Array.isArray(n) ? n.map(lire).join("") : n && typeof n === "object" && "children" in n ? lire((n as { children: unknown }).children) : ""); return net(lire(screen.getByTestId(id))); };
const toucher = async (id: string) => { fireEvent.press(screen.getByTestId(id)); await pose(); };

beforeEach(async () => { await AsyncStorage.clear(); oublierTrouvaillesPourLesEssais(); oublierJeuPourLesEssais(); setLocaleForTests("fr"); jest.clearAllMocks(); Object.assign(mock, { logs: [], complete: true, panne: false, enLigne: true, visiteur: false }); });

test("drapeau fermé : aucune ligne, rien de gardé, et l'adresse mène à l'Aventure", async () => {
  mock.logs = jours(12);
  await monter(<><RangeeTrouvailles /><TrouvaillesScreen /></>, false);
  expect(screen.queryByTestId(/^ligne-trouvailles|^trouvailles|^compagnon/)).toBeNull();
  expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", { screen: "Adventure" });
  expect(await AsyncStorage.getItem(CLE)).toBeNull();
});

test("avant la première journée active : le renardeau attend, et trois silhouettes disent où les chercher", async () => {
  await monter(<TrouvaillesScreen />);
  expect(screen.getByTestId("compagnon-attend")).toBeTruthy();
  expect(texte("compagnon-phrase")).toBe("Un renardeau t’attend à ta première journée active.");
  expect(texte("chercher-rougegorge")).toContain("Encore 1 journée active : course à pied, marche, vélo");
  expect(screen.getAllByTestId(/^chercher-/)).toHaveLength(3);
  expect(texte("feuillet-compte")).toBe("0 sur 10");
});

test("ce qui est annoncé est exact : la trouvaille promise dans une journée est là le lendemain", async () => {
  mock.logs = jours(3);
  const v = await monter(<TrouvaillesScreen />);
  const [promise] = screen.getAllByTestId(/^chercher-/), id = String(promise!.props.testID).replace("chercher-", "");
  expect(texte(`chercher-${id}`)).toContain("Encore 1 journée active");
  expect(screen.getByTestId(`trouvaille-${id}`).props.accessibilityLabel).toMatch(/pas encore trouvée$/);
  mock.logs = jours(4);
  v.rerender(v.meme()); await pose();
  expect(screen.getByTestId(`trouvaille-${id}`).props.accessibilityLabel).toMatch(/, Nouvelle trouvaille$/);
  expect(screen.getByTestId(`trouvaille-${id}-neuve`)).toBeTruthy();
  expect((await garde()).carnet.vues).toContain(id);
});

test("un compte qui a déjà des séances reçoit tout d'un coup : rien ne s'annonce comme nouveau", async () => {
  mock.logs = jours(30, ["running", "swimming"]);
  await monter(<><RangeeTrouvailles /><TrouvaillesScreen /></>);
  expect(screen.queryByTestId(/-neuve$/)).toBeNull();
  expect(texte("ligne-trouvailles")).toContain("Tes trouvailles");
});

test("l'Accueil dit la trouvaille pas encore vue ; la page la montre, puis elle n'est plus nouvelle", async () => {
  mock.logs = jours(3);
  const v = await monter(<RangeeTrouvailles />);
  mock.logs = jours(4);
  v.rerender(v.meme()); await pose();
  expect(texte("ligne-trouvailles")).toContain("Nouvelle trouvaille");
  await toucher("ligne-trouvailles");
  expect(mockNav.navigate).toHaveBeenCalledWith("Trouvailles");
  v.unmount();
  (await monter(<TrouvaillesScreen />)).unmount();
  await monter(<RangeeTrouvailles />);
  expect(texte("ligne-trouvailles")).toContain("encore");
});

test("rien ne se perd : après un an d'arrêt, ou une séance supprimée, le carnet et le compagnon restent", async () => {
  mock.logs = jours(20);
  const v = await monter(<TrouvaillesScreen />), eues = (await garde()).carnet.eues;
  v.unmount(); oublierTrouvaillesPourLesEssais();
  mock.logs = jours(5, ["running"], 365);
  await monter(<TrouvaillesScreen />);
  expect((await garde()).carnet.eues).toEqual(eues);
  expect((await garde()).compagnon.age).toBe(2);
  expect(screen.queryByText(/perdu|manqu|absen|triste|faim/i)).toBeNull();
});

test("un appareil neuf dont le journal arrive : la page attend, sans montrer un carnet vide ; hors ligne et en panne, elle dit pourquoi", async () => {
  Object.assign(mock, { logs: jours(2), complete: false });
  const v = await monter(<><RangeeTrouvailles /><TrouvaillesScreen /></>);
  expect(screen.getByTestId("compagnon-place", cache)).toBeTruthy();
  expect(screen.queryByTestId(/^chercher-|^trouvaille-|^feuillet-/)).toBeNull();
  expect(texte("ligne-trouvailles")).not.toMatch(/\d/);
  expect(await AsyncStorage.getItem(CLE)).toBeNull();
  mock.panne = true;
  v.rerender(v.meme()); await pose();
  await toucher("journal-reessayer");
  expect(mockRelire).toHaveBeenCalled();
  Object.assign(mock, { panne: false, complete: true, logs: jours(12) });
  v.rerender(v.meme()); await pose();
  await toucher("page-chemin");
  expect(texte("feuillet-compte")).toBe("10 sur 10");
  expect(screen.queryByTestId(/-neuve$/)).toBeNull();
});

test("un téléphone qui connaît déjà le carnet le montre hors ligne, sans annoncer de nombre", async () => {
  mock.logs = jours(6);
  (await monter(<TrouvaillesScreen />)).unmount();
  Object.assign(mock, { logs: jours(2), complete: false, enLigne: false });
  await monter(<TrouvaillesScreen />);
  expect(screen.getByTestId("trouvailles-incomplet")).toBeTruthy();
  expect(texte("feuillet-compte")).toBe("6 sur 10");
  expect(screen.queryByTestId("compagnon-reste")).toBeNull();
});

test("de près : une trouvaille dit ce qu'elle a de vrai ; une silhouette dit tous les chemins", async () => {
  mock.logs = jours(3);
  await monter(<TrouvaillesScreen />);
  await toucher("trouvaille-rougegorge");
  expect(net(String(screen.getAllByTestId("vue-phrase").map((x) => [x.props.children].flat().join("")).join("|")))).toContain("Il chante même en hiver");
  await toucher("page-pre");
  expect(texte("feuillet-compte")).toBe("0 sur 10");
  const variee = screen.getAllByTestId(/^trouvaille-/).map((x) => String(x.props.testID).replace("trouvaille-", "")).at(-1)!;
  await toucher(`trouvaille-${variee}`);
  // Une condition de variété a toujours un autre chemin, avec le même sport.
  expect(screen.getAllByTestId("vue-phrase").length).toBeGreaterThanOrEqual(2);
});

test("une page complète donne son paysage ; il se met derrière le compagnon et reste", async () => {
  mock.logs = jours(12);
  const v = await monter(<TrouvaillesScreen />);
  // La page finie laisse la place à celle de la prochaine trouvaille ; un doigt la rouvre.
  expect(screen.queryByTestId("feuillet-complet")).toBeNull();
  await toucher("page-chemin");
  expect(screen.getByTestId("feuillet-complet")).toBeTruthy();
  await toucher("feuillet-mettre");
  expect(screen.queryByTestId("feuillet-mettre")).toBeNull();
  expect((await garde()).decor).toBe("chemin");
  await toucher("compagnon-choisir");
  expect(screen.getByTestId("decor-chemin").props.accessibilityState).toMatchObject({ checked: true });
  await toucher("decor-aube");
  expect((await garde()).decor).toBe("aube");
  v.unmount();
  await monter(<TrouvaillesScreen />);
  await toucher("page-chemin");
  expect(screen.getByTestId("feuillet-mettre")).toBeTruthy();
});

test("tous les paysages gagnés : la feuille n'en promet plus d'autre", async () => {
  for (const [n, promesse] of [[60, true], [400, false]] as const) {
    mock.logs = jours(n);
    const v = await monter(<TrouvaillesScreen />);
    await toucher("compagnon-choisir");
    expect(screen.queryAllByTestId(/^decor-/).length === 9).toBe(!promesse);
    expect(screen.queryAllByText("Une page complète en donne un autre.")).toHaveLength(promesse ? 1 : 0);
    v.unmount();
  }
});

test("chaque trouvaille, avec son ombre, chaque pose et chaque paysage a son image dans l'application", () => {
  const noms = [...Compagnon.AGES.flatMap((a) => Compagnon.GESTES.map((g) => Compagnon.image({ qui: "renard", age: a.id, geste: g.id }))), ...Compagnon.AUTRES.flatMap((a) => a.gestes.map((g) => Compagnon.image({ qui: a.id, age: null, geste: g }))),
    "attend", "paysage-aube", ...Trouvailles.PAGES.map((p) => `paysage-${p.id}`)].map((n) => `compagnon/${n}`);
  expect([...noms, ...Trouvailles.PAGES.flatMap((p) => p.trouvailles.flatMap((t) => [`trouvailles/${t.id}`, `trouvailles/${t.id}-o`]))].filter((n) => !ATLAS_IMAGES[n])).toEqual([]);
});

test("le compagnon change de geste au toucher ; un autre animal peut accompagner, et l'on peut revenir au renard", async () => {
  mock.logs = jours(90);
  await monter(<TrouvaillesScreen />);
  const avant = texte("compagnon-phrase");
  fireEvent.press(screen.getByTestId(/^compagnon-renard-/)); await pose();
  expect(texte("compagnon-phrase")).not.toBe(avant);
  await toucher("compagnon-choisir");
  await toucher("qui-hermine");
  expect(texte("compagnon-phrase")).toContain("Ton hermine");
  await toucher("qui-renard");
  expect(texte("compagnon-phrase")).toContain("Ton renard");
});

test("sans compte, tout marche ; se déconnecter garde le carnet, supprimer le compte l'efface", async () => {
  Object.assign(mock, { visiteur: true, complete: false, logs: jours(4) });
  await monter(<TrouvaillesScreen />);
  expect(texte("feuillet-compte")).toBe("4 sur 10");
  await act(async () => { await forgetAccountCache("owner-a"); });
  expect((await garde()).carnet.eues).toHaveLength(4);
  await act(async () => { await forgetAccountCache("owner-a", { keepQueue: false }); });
  expect(await AsyncStorage.getItem(CLE)).toBeNull();
});

test.each([["en", "Robin"], ["de", "Rotkehlchen"]] as const)("en %s, aucun mot ne manque", async (langue, nom) => {
  setLocaleForTests(langue);
  mock.logs = jours(3);
  await monter(<TrouvaillesScreen />);
  expect(texte("trouvaille-rougegorge")).toBe(nom);
  expect(screen.queryByText(/trouvailles\./)).toBeNull();
});
