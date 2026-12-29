/* F25 : l'Accueil n'a qu'une ligne de jeu parmi le personnage, les trouvailles et le hameau. La règle seule est vérifiée par tests/accueil.test.mjs ;
   ici, ce que la personne voit, ce que le téléphone retient, et le chemin vers les deux autres. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { flagsKey } from "../src/data/flags";
import { setLocaleForTests } from "../src/i18n";
import { forgetAccountCache } from "../src/lib/storage";

const mock = { logs: [] as Record<string, unknown>[], complete: true }, mockNav = { navigate: jest.fn() };
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn", isDiscovery: false }) }));
jest.mock("../src/data/hooks", () => ({ ...jest.requireActual("../src/data/hooks"), useLogs: () => ({ logs: mock.logs, active: mock.logs, coverage: { complete: mock.complete }, isError: false, isFetching: false, refetch: jest.fn() }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => true }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { LignesJeu, RangeeJeu } = require("../src/screens/home/RangeeJeu");
const { oublierJeuPourLesEssais } = require("../src/data/jeu");
const { oublierPersonnagePourLesEssais } = require("../src/data/personnage");
const { oublierTrouvaillesPourLesEssais } = require("../src/data/trouvailles");
const { oublierHameauPourLesEssais } = require("../src/data/hameau");
const { queryClient } = require("../src/data/queryClient");
/* eslint-enable @typescript-eslint/no-require-imports */

const CLE = "titan.accueil-jeu.v1:owner-a", LIGNES = /^(accueil-personnage|ligne-trouvailles|accueil-hameau)$/, TOUS = { "screens.personnage": true, "screens.trouvailles": true, "screens.hameau": true };
const jours = (n: number) => Array.from({ length: n }, (_, i) => { const d = new Date(Date.now() - i * 2 * 864e5 - 6e4).toISOString(); return { id: `d${i}`, client_event_id: `d${i}`, sport: "running", date: d, created_at: d, val: 45, unit: "min", details: { duration: 45 } }; });
const oublier = () => { oublierJeuPourLesEssais(); oublierPersonnagePourLesEssais(); oublierTrouvaillesPourLesEssais(); oublierHameauPourLesEssais(); };
const monter = async (jour = "2026-12-28", flags: object = TOUS, node = <RangeeJeu jour={jour} />) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  qc.setQueryData(flagsKey("owner-a"), { flags });
  const vue = render(<QueryClientProvider client={qc}><SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>{node}</SafeAreaProvider></QueryClientProvider>);
  for (let i = 0; i < 3; i++) await act(async () => {});
  return vue;
};
const montree = () => screen.queryAllByTestId(LIGNES).map((x) => String(x.props.testID));

beforeEach(async () => { await AsyncStorage.clear(); oublier(); setLocaleForTests("fr"); jest.clearAllMocks(); Object.assign(mock, { logs: [], complete: true }); });

test("les trois ouverts : une seule ligne, la plus avancée ; ce que l'historique a gagné est gardé pour les trois", async () => {
  mock.logs = jours(7); // personnage : 1 sur 4 ; trouvailles : 7 sur 10 ; hameau : 1 sur 6
  await monter();
  expect(montree()).toEqual(["ligne-trouvailles"]);
  expect(JSON.parse((await AsyncStorage.getItem(CLE))!)).toEqual({ id: "trouvailles", n: 1, actifs: 7, vues: { trouvailles: "2026-12-28" } });
  for (const cle of ["personnage", "trouvailles", "hameau"]) expect(await AsyncStorage.getItem(`titan.${cle}.v1:owner-a`)).not.toBeNull();
});

test("à moins de dix points d'écart, la moins vue récemment prend son tour ; dans la journée, la ligne ne change pas", async () => {
  mock.logs = jours(9); // personnage : 3 sur 4 ; trouvailles : 8 sur 10 ; hameau : 3 sur 6
  for (const [jour, attendue] of [["2026-12-28", "accueil-personnage"], ["2026-12-28", "accueil-personnage"], ["2026-12-29", "ligne-trouvailles"], ["2026-12-30", "accueil-personnage"]] as const) {
    const v = await monter(jour);
    expect(montree()).toEqual([attendue]);
    v.unmount(); oublier();
  }
});

test("montrée trois jours actifs de suite, une ligne laisse la place", async () => {
  await AsyncStorage.setItem(CLE, JSON.stringify({ id: "trouvailles", n: 3, actifs: 6, vues: { trouvailles: "2026-12-27" } }));
  mock.logs = jours(7);
  await monter();
  expect(montree()).toEqual(["accueil-personnage"]);
});

test("une nouveauté pas encore regardée passe devant une suite proche", async () => {
  await AsyncStorage.setItem("titan.hameau.v1:owner-a", JSON.stringify({ memoire: { stade: 2, habitants: ["odile"], vu: 2, vus: ["odile"] } }));
  mock.logs = jours(9);
  await monter();
  expect(montree()).toEqual(["accueil-hameau"]);
});

test("un drapeau fermé n'est jamais choisi ; tous fermés, rien ne paraît et rien n'est retenu", async () => {
  mock.logs = jours(8);
  const v = await monter("2026-12-28", { "screens.hameau": true });
  expect(montree()).toEqual(["accueil-hameau"]);
  v.unmount(); oublier(); await AsyncStorage.clear();
  await monter("2026-12-28", {});
  expect(montree()).toEqual([]);
  expect(await AsyncStorage.getItem(CLE)).toBeNull();
});

test("le village ouvert : aucune ligne de jeu à l'Accueil ; les trouvailles ne se montrent nulle part à côté, même drapeau ouvert", async () => {
  mock.logs = jours(9);
  const flags = { ...TOUS, "screens.village": true };
  queryClient.setQueryData(flagsKey("owner-a"), { flags });
  const v = await monter("2026-12-28", flags);
  expect(montree()).toEqual([]);
  v.unmount();
  await monter("2026-12-28", flags, <LignesJeu personnage aller={() => undefined} />);
  expect(screen.queryByTestId("ligne-trouvailles")).toBeNull();
  queryClient.clear();
});

test("téléphone neuf : une seule ligne dit que le journal arrive", async () => {
  Object.assign(mock, { logs: jours(3), complete: false });
  await monter();
  expect(montree()).toHaveLength(1);
  expect(screen.getByText("Ton journal arrive encore.")).toBeTruthy();
  expect(await AsyncStorage.getItem(CLE)).toBeNull(); // le choix ne compte qu'une fois le journal là
});

test("supprimer le compte efface aussi ce que l'Accueil retenait, sans le réécrire", async () => {
  mock.logs = jours(8);
  await monter();
  await act(async () => { await forgetAccountCache("owner-a", { keepQueue: false }); });
  await act(async () => {});
  expect(montree()).toEqual([]);
  expect((await AsyncStorage.getAllKeys()).filter((k) => k.endsWith(":owner-a"))).toEqual([]);
});

test("le Carnet mène au personnage et aux trouvailles ; l'Atlas ouvert a déjà le sien ; tout fermé, aucun vide", async () => {
  mock.logs = jours(7);
  const aller = jest.fn();
  let v = await monter("2026-12-28", TOUS, <LignesJeu personnage aller={aller} />);
  expect(montree()).toEqual(["accueil-personnage", "ligne-trouvailles"]);
  // Le Carnet garde ce qui est vécu, jamais une condition (L5).
  const dit = JSON.stringify(v.toJSON()).replace(/\u00a0/g, " ");
  expect(dit).toContain("7 jours actifs"); expect(dit).toContain("7 sur 80"); expect(dit).not.toMatch(/encore/i);
  for (const id of ["accueil-personnage", "ligne-trouvailles"]) fireEvent.press(screen.getByTestId(id));
  expect(aller.mock.calls).toEqual([["Profile"], ["Trouvailles"]]);
  v.unmount(); v = await monter("2026-12-28", TOUS, <LignesJeu personnage={false} aller={aller} />);
  expect(montree()).toEqual(["ligne-trouvailles"]);
  v.unmount(); await monter("2026-12-28", {}, <LignesJeu personnage aller={aller} />);
  expect(screen.queryByTestId("carnet-jeu")).toBeNull();
});
