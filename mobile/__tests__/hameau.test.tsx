/* F24 : le hameau qui prend vie, dans l'application. L'état suit les jours actifs, rien ne se perd après une absence, et rien ne paraît tant que le
   drapeau est fermé. Les règles seules sont vérifiées par tests/hameau.test.mjs. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cloneElement, useRef, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { flagsKey } from "../src/data/flags";
import { setLocaleForTests } from "../src/i18n";
import { forgetAccountCache } from "../src/lib/storage";

const mock = { logs: [] as Record<string, unknown>[], complete: true, panne: false, relit: false, enLigne: true, atlas: false, reduit: true, sait: false, aDire: false, hameau: null as unknown }, mockAgir = jest.fn(), mockFin = jest.fn(), mockRelire = jest.fn(), mockNav = { navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(), addListener: () => () => {} };
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn", isDiscovery: false }) }));
jest.mock("../src/data/atlas", () => ({ ...jest.requireActual("../src/data/atlas"), useAtlasOuvert: () => mock.atlas, agirAtlas: (...x: unknown[]) => { mockAgir(...x); mock.hameau = (x[1] as { hameau: unknown }).hameau; },
  useAtlas: () => ({ vue: mock.atlas ? { aDire: mock.aDire, base: { ...(mock.sait ? { hameau: true } : {}) }, etat: { ...(mock.hameau ? { hameau: mock.hameau } : {}), regions: { aube: { faits: { "ouvrage.puits": 1, "ouvrage.forge": "ancien" } } } } } : null }) }));
jest.mock("../src/data/hooks", () => ({ ...jest.requireActual("../src/data/hooks"), useLogs: () => ({ logs: mock.logs, active: mock.logs, coverage: { complete: mock.complete }, isError: mock.panne, isFetching: mock.relit, refetch: mockRelire }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => mock.enLigne }));
jest.mock("../src/lib/motion", () => ({ useReducedMotion: () => mock.reduit, reducedMotion: () => mock.reduit }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { HameauScreen } = require("../src/screens/hameau/Hameau");
const { useMomentHameau } = require("../src/screens/hameau/moment");
const { BoutonHameau } = require("../src/screens/hameau/Rappels");
const { RangeeJeu } = require("../src/screens/home/RangeeJeu");
const { oublierJeuPourLesEssais } = require("../src/data/jeu");
const { oublierHameauPourLesEssais } = require("../src/data/hameau");
/* eslint-enable @typescript-eslint/no-require-imports */

const CLE = "titan.hameau.v1:owner-a";
const jours = (n: number, depuis = 0, sport = "running") => Array.from({ length: n }, (_, i) => { const d = new Date(Date.now() - (depuis + i * 2) * 864e5 - 6e4).toISOString(); return { id: `d${i}`, client_event_id: `d${i}`, sport, date: d, created_at: d, val: 8, unit: "km", details: { duration: 45 } }; });
const garde = async () => JSON.parse((await AsyncStorage.getItem(CLE)) ?? "{}");
const pose = async () => { await act(async () => {}); await act(async () => {}); };
const monter = async (node: React.ReactElement, ouvert = true) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  qc.setQueryData(flagsKey("owner-a"), { flags: { "screens.hameau": ouvert } });
  // Un nouvel élément à chaque appel : le même objet ne serait pas relu.
  const meme = () => <QueryClientProvider client={qc}><SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }}>{cloneElement(node)}</SafeAreaProvider></QueryClientProvider>;
  const vue = render(meme());
  await pose();
  return { ...vue, meme };
};
const dit = (id: string) => String([screen.getByTestId(id).props.children].flat().join("")).replace(/[\u00a0\u202f\u2060]/g, (c) => (c === "\u2060" ? "" : " "));
const toucher = async (id: string) => { fireEvent.press(screen.getByTestId(id)); await pose(); };

beforeEach(async () => { await AsyncStorage.clear(); oublierHameauPourLesEssais(); oublierJeuPourLesEssais(); setLocaleForTests("fr"); jest.clearAllMocks(); Object.assign(mock, { logs: [], complete: true, panne: false, relit: false, enLigne: true, atlas: false, reduit: true, sait: false, aDire: false, hameau: null }); });

test("drapeau fermé : ni ligne, ni bouton, rien de gardé, et l'adresse mène à l'Aventure", async () => {
  mock.logs = jours(25);
  await monter(<><RangeeJeu jour="2026-12-28" /><BoutonHameau /><HameauScreen /></>, false);
  expect(screen.queryByTestId(/^accueil-hameau|^carte-hameau|^hameau-etat/)).toBeNull();
  expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", { screen: "Adventure" });
  expect(await AsyncStorage.getItem(CLE)).toBeNull();
});

test.each([[1, 1, "Encore 1 jour actif"], [8, 3, "Encore 4 jours actifs"], [25, 5, "Encore 7 jours actifs"], [72, 8, "Encore 28 jours actifs"], [141, 10, null]])("%i jours actifs : l'état %i, sans l'Atlas", async (n, etat, reste) => {
  mock.logs = jours(n);
  await monter(<HameauScreen />);
  expect(screen.getByTestId(`hameau-etat-${etat}`)).toBeTruthy();
  if (reste) expect(dit("hameau-reste")).toContain(reste); else expect(screen.getByTestId("hameau-complet")).toBeTruthy();
});

test("les ouvrages de l'Atlas avancent le village quand il est ouvert", async () => {
  mock.logs = jours(3); mock.atlas = true;
  await monter(<HameauScreen />);
  expect(screen.getByTestId("hameau-etat-4")).toBeTruthy();
});

test("un journal incomplet n'annonce aucun nombre et ne perd pas l'état acquis", async () => {
  await AsyncStorage.setItem(CLE, JSON.stringify({ memoire: { stade: 7, habitants: ["odile"], vu: 7, vus: ["odile"] } }));
  mock.logs = jours(3); mock.complete = false;
  await monter(<HameauScreen />);
  expect(screen.getByTestId("hameau-etat-7")).toBeTruthy();
  expect(screen.getByTestId("hameau-incomplet")).toBeTruthy();
});

test("téléphone neuf : la place de l'image attend le journal, sans jamais montrer un village vide, puis le vrai paraît sans rien annoncer", async () => {
  mock.logs = jours(1); mock.complete = false;
  const v = await monter(<HameauScreen />);
  expect(screen.getByTestId("journal-encore")).toBeTruthy();
  expect(screen.queryByTestId(/^hameau-etat-|^hameau-couche|^habitant-|^hameau-arranger/)).toBeNull();
  expect(dit("journal-encore")).toBe("Ton journal arrive encore.");
  const forme = (id: string) => { const { width, aspectRatio } = StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style); return [width, aspectRatio]; };
  const place = forme("hameau-place");
  expect(await garde()).toEqual({});
  mock.logs = jours(72); mock.complete = true;
  v.rerender(v.meme());
  await pose();
  expect(forme("hameau-etat-8")).toEqual(place);
  expect(screen.queryByTestId(/^hameau-neuf-(stade|habitant)|^journal-/)).toBeNull();
  expect((await garde()).memoire).toMatchObject({ stade: 8, vu: 8 });
});

test("téléphone neuf : hors ligne ou lecture en échec, l'écran le dit ; « Réessayer » relit le journal", async () => {
  mock.complete = false; mock.enLigne = false;
  const v = await monter(<HameauScreen />);
  expect(dit("journal-horsLigne")).toBe("Hors ligne. Ton journal n’est pas encore sur cet appareil.");
  expect(screen.queryByTestId("journal-reessayer")).toBeNull();
  Object.assign(mock, { enLigne: true, panne: true });
  v.rerender(v.meme());
  expect(dit("journal-panne")).toBe("Ton journal n’a pas pu être lu.");
  await toucher("journal-reessayer");
  expect(mockRelire).toHaveBeenCalledTimes(1);
  mock.relit = true;
  v.rerender(v.meme());
  expect(screen.getByTestId("journal-encore")).toBeTruthy();
});

test("téléphone neuf : l'Accueil dit que le journal arrive ; un compte vraiment neuf a sa ruine", async () => {
  mock.logs = jours(1); mock.complete = false;
  const v = await monter(<RangeeJeu jour="2026-12-28" />);
  expect(screen.getByText(/Ton journal arrive encore/)).toBeTruthy();
  expect(screen.queryByText(/Quatre murs/)).toBeNull();
  v.unmount();
  mock.logs = []; mock.complete = true;
  await monter(<HameauScreen />);
  expect(screen.getByTestId("hameau-etat-1")).toBeTruthy();
});

test("l'Accueil dit ce qui est neuf ; le hameau le montre une fois", async () => {
  await AsyncStorage.setItem(CLE, JSON.stringify({ memoire: { stade: 3, habitants: ["odile"], vu: 3, vus: ["odile"] } }));
  mock.logs = jours(12);
  const v = await monter(<RangeeJeu jour="2026-12-28" />);
  expect(screen.getByText(/Nouveau : l’atelier\./)).toBeTruthy();
  await toucher("accueil-hameau");
  expect(mockNav.navigate).toHaveBeenCalledWith("Hameau");
  v.unmount();
  const w = await monter(<HameauScreen />);
  expect(screen.getByTestId("hameau-neuf-stade")).toBeTruthy();
  expect((await garde()).memoire).toMatchObject({ stade: 4, vu: 4 });
  w.unmount();
  await monter(<RangeeJeu jour="2026-12-28" />);
  expect(screen.queryByText(/Nouveau/)).toBeNull();
});

test("après 60 jours, le village est intact ; un habitant se présente, puis accueille sans compter", async () => {
  mock.logs = jours(25, 60);
  await monter(<HameauScreen />);
  expect(screen.getByTestId("hameau-etat-5")).toBeTruthy();
  await toucher("habitant-odile");
  expect(screen.getByTestId("parole-arrivee")).toBeTruthy();
  await toucher("hameau-parole-fermer");
  await toucher("habitant-odile");
  expect(screen.getByTestId("parole-retour")).toBeTruthy();
  await toucher("hameau-scene");
  expect(screen.getByText(/elle te laisse sa plus belle pomme/)).toBeTruthy();
});

test("nommer et poser un décor : gardé sur le téléphone, nettoyé, et montré", async () => {
  mock.logs = jours(25);
  await monter(<HameauScreen />);
  await toucher("hameau-arranger");
  fireEvent.changeText(screen.getByTestId("hameau-nom"), "Val <Clair>");
  await toucher("place-chemin");
  await toucher("poser-lanterne");
  expect((await garde()).village).toEqual({ nom: "Val Clair", decors: { chemin: "lanterne" } });
  expect(screen.getByTestId("hameau-decor-chemin")).toBeTruthy();
});

test("se déconnecter garde le nom du village, qui n'existe qu'ici ; effacer le compte l'emporte", async () => {
  await AsyncStorage.setItem(CLE, JSON.stringify({ village: { nom: "Val Clair", decors: {} } }));
  await forgetAccountCache("owner-a");
  expect((await garde()).village.nom).toBe("Val Clair");
  await forgetAccountCache("owner-a", { keepQueue: false });
  expect(await AsyncStorage.getItem(CLE)).toBeNull();
});

test("compte supprimé pendant que la ligne de l'Accueil est encore là : elle ne réécrit rien, et se tait", async () => {
  mock.logs = jours(8);
  await monter(<RangeeJeu jour="2026-12-28" />);
  expect((await garde()).memoire).toBeTruthy();
  await act(async () => { await forgetAccountCache("owner-a", { keepQueue: false }); });
  await pose();
  expect(await AsyncStorage.getItem(CLE)).toBeNull();
  expect(screen.queryByTestId("accueil-hameau")).toBeNull();
});

test("ouvert avant que le journal soit complet : la nouveauté montrée est notée dès qu'il l'est, et ne se répète pas", async () => {
  await AsyncStorage.setItem(CLE, JSON.stringify({ memoire: { stade: 3, habitants: ["odile"], vu: 3, vus: ["odile"] } }));
  mock.logs = jours(12); mock.complete = false;
  const v = await monter(<HameauScreen />);
  expect(screen.getByTestId("hameau-neuf-stade")).toBeTruthy();
  mock.complete = true;
  v.rerender(v.meme());
  await pose();
  expect(screen.getByTestId("hameau-neuf-stade")).toBeTruthy();
  expect((await garde()).memoire).toMatchObject({ stade: 4, vu: 4 });
});

test("le village arrangé suit la personne : le compte le reçoit quand il sait le garder, et rend celui d'un autre appareil", async () => {
  mock.logs = jours(25); mock.atlas = true; mock.sait = true;
  const v = await monter(<HameauScreen />);
  await toucher("hameau-arranger");
  expect(dit("hameau-garde")).toBe("Gardé avec ton compte.");
  await toucher("place-chemin");
  await toucher("poser-lanterne");
  expect(mockAgir).toHaveBeenCalledTimes(1);
  expect(mockAgir).toHaveBeenCalledWith("owner-a", { v: "equiper", hameau: { nom: "", decors: { chemin: "lanterne" } } });
  expect((await garde()).attend).toBe(false);
  v.unmount();
  mock.hameau = { nom: "Val Haut", decors: { rive: "ruche" } };
  await monter(<HameauScreen />);
  expect(screen.getByTestId("hameau-decor-rive")).toBeTruthy();
  expect(mockAgir).toHaveBeenCalledTimes(1);
  expect((await garde()).village.nom).toBe("Val Haut");
});

test("un serveur sans la migration, ou un passage pas encore lu : rien ne part, et l'écran dit que c'est gardé ici", async () => {
  mock.logs = jours(25); mock.atlas = true;
  for (const [sait, aDire] of [[false, false], [true, true]] as const) {
    Object.assign(mock, { sait, aDire });
    const v = await monter(<HameauScreen />);
    await toucher("hameau-arranger");
    await toucher("poser-banc");
    expect(dit("hameau-garde")).toBe("Gardé sur cet appareil.");
    expect((await garde()).attend).toBe(true);
    v.unmount();
  }
  expect(mockAgir).not.toHaveBeenCalled();
});

test("les couches se montrent ensemble : tant qu'une n'est pas lue, le village attend", async () => {
  mock.logs = jours(8);
  await monter(<HameauScreen />);
  const opacite = () => StyleSheet.flatten(screen.getByTestId("hameau-couches", { includeHiddenElements: true }).props.style).opacity, couches = screen.queryAllByTestId(/^hameau-couche-/, { includeHiddenElements: true });
  expect(couches.length).toBeGreaterThan(1);
  expect(opacite()).toBe(0);
  for (const c of couches) await act(async () => { fireEvent(c, "loadEnd"); });
  expect(opacite()).toBeUndefined();
});

/** L'écran de fin garde la première réponse, comme SessionResultScreen. */
function Fin({ log }: { log: unknown }) {
  const vie = useMomentHameau(log, mock.logs), tenu = useRef<{ ligne: string; Scene?: React.ComponentType<object>; vu?: () => void } | null>(null), [ouverte, ouvrir] = useState(false);
  tenu.current = tenu.current ?? vie;
  const m = tenu.current;
  return m ? <><Text testID="ligne" onPress={() => { m.vu?.(); ouvrir(true); }}>{m.ligne}</Text>{ouverte && m.Scene ? <m.Scene {...{ onContinue: () => { mockFin(); ouvrir(false); }, onClose: () => ouvrir(false) }} /> : null}</> : null;
}
test("fin de séance : un état nouveau a sa ligne et sa scène ; seule la chose montrée est vue", async () => {
  mock.logs = jours(20);
  await monter(<Fin log={mock.logs[0]} />);
  expect(dit("ligne")).toBe("Nouveau : le jardin.");
  await toucher("ligne");
  expect(screen.getByTestId("hameau-etat-5", { includeHiddenElements: true })).toBeTruthy();
  await toucher("hameau-continuer");
  expect(mockFin).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId("hameau-scene")).toBeNull();
  expect((await garde()).memoire).toMatchObject({ vu: 5, vus: [] });
});
test("fin de séance : quelqu'un arrive ; un petit changement n'a que sa ligne ; rien sans séance confirmée", async () => {
  await AsyncStorage.setItem(CLE, JSON.stringify({ memoire: { stade: 5, habitants: ["odile"], vu: 5, vus: ["odile"] } }));
  mock.logs = jours(26);
  const vue = await monter(<Fin log={mock.logs[0]} />);
  expect(dit("ligne")).toBe("Tomaz vient de s’installer.");
  await toucher("ligne");
  expect((await garde()).memoire).toMatchObject({ vu: 5, vus: ["odile", "tomaz"] });
  vue.unmount(); mock.logs = jours(27);
  const autre = await monter(<Fin log={mock.logs[0]} />);
  await toucher("ligne");
  expect(screen.queryByTestId("hameau-scene")).toBeNull();
  autre.unmount();
  await monter(<Fin log={null} />);
  expect(screen.queryByTestId("ligne")).toBeNull();
});
