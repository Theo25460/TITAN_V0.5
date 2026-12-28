/* F20, la crête du plan sur la page d'un objectif : les mêmes cas que le site (tests/e2e/crete.e2e.mjs). Drapeau fermé, ouvert et tardif, coach
   parti, lecture ratée, visiteur, trois langues, et ce que le téléphone n'a pas le droit de garder. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { Dimensions } from "react-native";
import { CretePlan, type Phrase } from "../src/core/crete";
import type { Goal } from "../src/core/types";
import { flagsKey } from "../src/data/flags";
import { shouldPersist } from "../src/data/queryClient";
import { setLocaleForTests, t } from "../src/i18n";
import crete from "../src/i18n/messages/crete";
import { attendre, dans, garde, mockNav, monde, montrer, partir, plat, poser, seance, textes } from "../test-fixtures/planning";

const mockServeur = jest.fn(async (_owner: string, _nom: string, _p: { p_action?: string; p_data?: { link_id?: string; offset?: number } }): Promise<unknown> => null);
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), ownerRpc: (o: string, n: string, p: object) => mockServeur(o, n, p) }));
jest.mock("../src/data/auth", () => ({ useOwner: () => jest.requireActual("../test-fixtures/planning").monde.compte, useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => jest.requireActual("../test-fixtures/planning").monde.enLigne }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => jest.requireActual("../test-fixtures/planning").mockNav }));
jest.mock("../src/data/hooks", () => jest.requireActual("../test-fixtures/planning").hooks());
/* eslint-disable-next-line @typescript-eslint/no-require-imports */
const { ObjectifsScreen } = require("../src/screens/planning/ObjectifsScreen");

const but = (plus: object = {}) => ({ id: "g1", user_id: "owner-a", title: "Semi", metric: "distance", sport: "running", target: 100, start_date: "2026-12-07", end_date: "2027-01-03", archived_at: null, revision: 3, ...plus }) as unknown as Goal;
/** Quatre semaines avec Léa : 2 faites, 1 faite sur 2, la semaine en cours, puis 2 à venir. */
const JOURS: [string, boolean][] = [["2026-12-07", true], ["2026-12-09", true], ["2026-12-14", true], ["2026-12-16", false], ["2026-12-21", true], ["2026-12-26", false], ["2026-12-28", false], ["2026-12-30", false]];
const lignes = () => JOURS.map(([jour, faite], i) => ({ id: `a${i}`, planned_date: jour, moved_date: null, status: faite ? "completed" : "accepted", session_id: faite ? `f${i}` : null }));
const journal = () => JOURS.flatMap(([jour, faite], i) => (faite ? [seance(jour, { id: `f${i}`, client_event_id: `f${i}`, val: 9 })] : []));
let drapeaux: Record<string, boolean>, etat: "active" | "revoked", panne: Error | null;
const lectures = () => mockServeur.mock.calls.filter(([, nom]) => /coach/.test(nom)).map(([, nom, p]) => `${nom} ${p.p_action}`);
const poserDrapeaux = (d: Record<string, boolean>) => { drapeaux = d; garde.qc.setQueryData(flagsKey("owner-a"), { flags: d }); };
const ouvrir = async (largeur = 350) => {
  await montrer(<ObjectifsScreen navigation={mockNav} route={{ key: "g", name: "Goals", params: { objectif: "g1" } }} />);
  await attendre(50);
  if (screen.queryByTestId("crete-dessin")) { fireEvent(screen.getByTestId("crete-dessin"), "layout", { nativeEvent: { layout: { width: largeur, height: 160, x: 0, y: 0 } } }); await attendre(50); }
};

beforeEach(async () => {
  await AsyncStorage.clear();
  await partir(undefined, { logs: journal(), goals: [but()], coverage: { complete: true } });
  etat = "active"; panne = null;
  poserDrapeaux({ "screens.crete_plan": true });
  mockServeur.mockImplementation(async (_o, nom, p) => {
    if (nom === "titan_feature_flags_v1") return { flags: drapeaux };
    if (panne) throw panne;
    if (nom === "titan_coach_portal" && p.p_action === "snapshot") return { owner: "owner-a", links: etat === "active" ? [{ id: "l1", athlete_id: "owner-a", coach_id: "c", coach_name: "Léa", paused: false }] : [] };
    if (nom === "titan_coach_followup_v1" && p.p_action === "athlete") return { owner: "owner-a", links: [{ id: "l1", coach_name: "Léa", state: etat }] };
    return { total: JOURS.length, rows: lignes() };
  });
});
afterEach(() => jest.useRealTimers());

test("la semaine en cours, ce qui est fait et ce qui reste avec Léa ; la courbe et le « comme d'habitude » s'effacent", async () => {
  await ouvrir();
  expect(textes()).toMatch(/Semaine 3 sur 4/);
  expect(dans("crete-detail")).toBe("1 séance faite, encore 1 avec Léa");
  expect(screen.queryByTestId("chart")).toBeNull();
  expect(dans("objectif-phrase")).toBe("Encore 64 km en 11 jours.");
  expect(textes()).toMatch(/Un sommet par semaine\. Plus il y a de séances, plus il est haut\. La neige marque une semaine complète\./);
});

test("les repères : la semaine en cours toujours, les dates quand elles ne la touchent pas, moins en texte agrandi", async () => {
  const reperes = () => screen.getAllByTestId("crete-repere", { includeHiddenElements: true }).map((x) => plat(x.props.children));
  const taille = jest.spyOn(Dimensions, "get");
  for (const [fontScale, attendus] of [[1, ["7 déc.", "Semaine 3"]], [2, ["Semaine 3"]]] as const) {
    taille.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale });
    await ouvrir();
    expect(reperes()).toEqual(attendus);
    screen.unmount();
  }
  taille.mockRestore();
});

test("drapeau fermé : la page d'avant, et le coach n'est pas demandé", async () => {
  poserDrapeaux({});
  await ouvrir();
  expect(screen.getByTestId("chart")).toBeTruthy();
  expect(screen.queryByTestId("crete")).toBeNull();
  expect(dans("objectif-phrase")).toMatch(/comme d’habitude\.$/);
  expect(lectures()).toEqual([]);
});

test("le drapeau arrive tard : la courbe d'abord, puis la crête", async () => {
  poserDrapeaux({});
  await ouvrir();
  expect(screen.getByTestId("chart")).toBeTruthy();
  await act(async () => poserDrapeaux({ "screens.crete_plan": true }));
  for (let i = 0; i < 5; i++) await attendre(50);
  expect(screen.getByTestId("crete")).toBeTruthy();
  expect(screen.queryByTestId("chart")).toBeNull();
});

test("chaque semaine se lit, au lecteur d'écran et au doigt", async () => {
  await ouvrir();
  const dessin = () => screen.getByTestId("crete-dessin"), valeur = () => plat(dessin().props.accessibilityValue.text);
  expect(valeur()).toBe("Semaine 3, du 21 déc. au 27 déc., 1 séance faite, encore 1");
  fireEvent(dessin(), "accessibilityAction", { nativeEvent: { actionName: "decrement" } });
  expect(valeur()).toBe("Semaine 2, du 14 déc. au 20 déc., 1 séance faite");
  fireEvent(dessin(), "responderGrant", { nativeEvent: { locationX: 4 } });
  expect(valeur()).toBe("Semaine 1, du 7 déc. au 13 déc., 2 séances faites, semaine complète");
  fireEvent(dessin(), "responderMove", { nativeEvent: { locationX: 346 } });
  expect(valeur()).toBe("Semaine 4, du 28 déc. au 3 janv., 2 séances prévues");
});

test("le coach s'en va, suivi fermé : la page d'avant, avec les mêmes séances comptées", async () => {
  etat = "revoked";
  await ouvrir();
  expect(screen.getByTestId("chart")).toBeTruthy();
  expect(screen.getAllByTestId(/^seance-/)).toHaveLength(4);
  expect(textes()).toMatch(/36 km sur 100/);
  expect(textes()).not.toMatch(/perdu|effacé|Léa/i);
});

test("le coach s'en va, suivi ouvert : ce qui a été fait reste, plus rien n'est prévu, et il n'est plus nommé", async () => {
  etat = "revoked";
  poserDrapeaux({ "screens.crete_plan": true, "screens.coach_followup": true });
  await ouvrir();
  expect(dans("crete-detail")).toBe("1 séance faite");
  expect(lectures()).toEqual(["titan_coach_followup_v1 athlete", "titan_coach_followup_v1 list"]);
});

test("une lecture ratée ou sans réseau : la courbe, jamais une crête à moitié", async () => {
  panne = new Error("500");
  await ouvrir();
  expect(screen.getByTestId("chart")).toBeTruthy();
  expect(screen.queryByTestId("crete")).toBeNull();
  screen.unmount(); garde.qc.clear(); panne = null; poserDrapeaux({ "screens.crete_plan": true }); poser({ enLigne: false });
  await ouvrir();
  expect(screen.getByTestId("chart")).toBeTruthy();
});

test("une lecture qui dure : sa place, puis la courbe, puis la crête quand elle arrive", async () => {
  let repondre: (v: unknown) => void = () => {};
  const vrai = mockServeur.getMockImplementation()!;
  mockServeur.mockImplementation((o, nom, p) => (p.p_action === "snapshot" ? new Promise((r) => { repondre = r; }) : vrai(o, nom, p)));
  await ouvrir();
  expect(screen.getByTestId("crete-attente")).toBeTruthy();
  await attendre(4100);
  expect(screen.getByTestId("chart")).toBeTruthy();
  await act(async () => repondre({ owner: "owner-a", links: [{ id: "l1", athlete_id: "owner-a", coach_name: "Léa", paused: false }] }));
  await attendre(50);
  expect(screen.getByTestId("crete")).toBeTruthy();
});

test("la date de l'objectif recule : la crête suit, sans relire le coach", async () => {
  await ouvrir();
  const avant = lectures().length;
  poser({ goals: [but({ end_date: "2027-01-17" })] });
  await attendre(50);
  expect(textes()).toMatch(/Semaine 3 sur 6/);
  expect(lectures()).toHaveLength(avant);
});

test("sans compte : rien n'est demandé, et la courbe reste", async () => {
  poser({ compte: "guest_1" });
  garde.qc.setQueryData(flagsKey("guest_1"), { flags: { "screens.crete_plan": true } });
  await ouvrir();
  expect(screen.getByTestId("chart")).toBeTruthy();
  expect(lectures()).toEqual([]);
  expect(monde.compte).toBe("guest_1");
});

test("rien de ce que dit le coach n'est gardé sur le téléphone", async () => {
  await ouvrir();
  const cles = garde.qc.getQueryCache().getAll().map((q) => q.queryKey).filter((k) => k.includes("crete"));
  expect(cles).toHaveLength(1);
  expect(cles.map(shouldPersist)).toEqual([false]);
});

test("les phrases de la crête existent dans les trois langues, sans blanc à remplir", () => {
  const S = (plus: object) => ({ n: 1, lundi: "2026-12-07", dimanche: "2026-12-13", etat: "passee", prevu: 2, fait: 2, reste: 0, complete: true, legere: false, seances: [], ...plus }) as never;
  const semaines = [S({}), S({ legere: true }), S({ complete: false }), S({ fait: 0, complete: false }), S({ etat: "encours", fait: 1, reste: 1, complete: false }), S({ etat: "avenir", fait: 0, reste: 1, complete: false }), S({ etat: "avenir", fait: 0, reste: 1, complete: false, legere: true }), S({ etat: "avenir", prevu: 0, fait: 0, complete: false })];
  const c = { semaines, ici: 4, fait: 7, reste: 3, source: "coach" as const, arrete: false, liens: ["l1"] }, mots = CretePlan.dire(c, { l1: "Léa" });
  const dire = ([cle, v]: Phrase): string => t(`crete.${cle}` as "crete.faites", { ...Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Array.isArray(x) ? dire(x) : x])), count: Number(v.n ?? 0) });
  // Aucune clé n'échappe à cet essai : celles que rend « dire », et les trois que l'écran écrit lui-même.
  const phrases = [mots.titre, mots.detail, ...mots.semaines, CretePlan.dire({ ...c, ici: -1 }).titre], dites = new Set(["numero", "dates", "legende"]);
  const noter = ([cle, v]: Phrase) => { dites.add(cle); Object.values(v).forEach((x) => { if (Array.isArray(x)) noter(x); }); };
  phrases.forEach(noter);
  expect([...dites].map((k) => `crete.${k}`).sort()).toEqual(Object.keys(crete.fr).sort());
  for (const langue of ["fr", "en", "de"] as const) {
    setLocaleForTests(langue);
    for (const p of phrases) { const dit = dire(p); expect(dit).not.toMatch(/[{}]|crete\./); expect(dit.length).toBeGreaterThan(3); }
    expect(Object.keys(crete[langue]).sort()).toEqual(Object.keys(crete.fr).sort());
  }
  setLocaleForTests("en");
  expect(plat(dire(mots.detail))).toBe("1 session done, 1 to go with Léa");
});
