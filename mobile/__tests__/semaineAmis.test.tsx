/* F11 — la semaine des amis en tête du Fil, dans l'application : comptes privé, ami, bloqué, sans ami ; serveur sans la fonction ; sans réseau. Les
   mêmes règles que tests/e2e/semaine-amis.e2e.mjs, avec et sans la Cordée commune. */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DialogHost, resetDialogs } from "../src/components/Dialog";
import { ToastProvider } from "../src/components/Toast";
import { sharedOnes } from "../src/screens/community/TogetherSheet";
import { cle, LINA, NOE, serveur, type Modele, type Serveur, TOUT } from "../test-fixtures/commune";
import { Alone, plain } from "../test-fixtures/stack";

jest.setTimeout(30000);
const lent = { timeout: 8000 };
const mockRpc = jest.fn(), mockNet = { online: true };
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => mockNet.online, isOnline: () => mockNet.online }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn", notice: null, clearNotice: () => undefined }) }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "owner-a", items: [] }) }));
jest.mock("../src/data/hooks", () => ({ ...jest.requireActual("../src/data/hooks"), useLogs: () => ({ active: [], logs: [] }), useProfile: () => ({ data: null }), usePrefs: () => ({}) }));
jest.mock("../src/screens/planning/donnees", () => ({ usePlanning: () => ({ schedule: { sessions: [] }, today: new Date().toISOString().slice(0, 10), ecrire: jest.fn() }) }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { CommunityScreen } = require("../src/screens/community/CommunityScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const cadre = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const AMIS = [{ id: "z", name: "Zoé Martin", week_days: 7, last_active: cle(0) }, { id: "p", name: "Privé Durand", week_days: null }, { id: "c", name: "Calme Petit", week_days: 0 }, { id: "e", name: "Élise Roy", week_days: 1, last_active: null }, { id: "a", name: "Adam Blanc", week_days: 3, last_active: null }];
const FERMEE = { crew: null, absent: TOUT, drapeaux: { "screens.cordee_commune": false } };
let s: Serveur, client: QueryClient;
const allers: string[] = [];
function monter(changer: Partial<Modele> = {}, profil: object | null = null) {
  s = serveur(changer); mockRpc.mockImplementation(s.rpc); allers.length = 0;
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  if (profil) client.setQueryData(["profile", "owner-a"], profil);
  render(<QueryClientProvider client={client}><SafeAreaProvider initialMetrics={cadre}><ToastProvider><Alone screen={CommunityScreen as never} params={{ vue: "fil" }} navigate={(n) => { allers.push(n); }} /><DialogHost /></ToastProvider></SafeAreaProvider></QueryClientProvider>);
}
const trouver = (id: string) => screen.findByTestId(id, undefined, lent);
const toucher = async (id: string) => { const el = await trouver(id); await act(async () => { fireEvent.press(el); }); };
const lire = (el: { children: unknown[] }): string => el.children.map((c) => (typeof c === "string" ? plain(c) : lire(c as never))).join(" ");
const bande = async () => within(await trouver("week-strip")).getAllByTestId(/^week-(?!cheer|who|invite|strip)/).map((x) => x.props.testID as string);
beforeEach(() => { jest.clearAllMocks(); resetDialogs(); mockNet.online = true; });

test.each([["l'ancien Fil", FERMEE], ["le Fil de la Cordée", {}]])("%s : qui a bougé, par ordre alphabétique ; rien sur les autres, ni nombre ni rang", async (_, changer) => {
  monter({ amis: AMIS, moments: [], outings: [], ...changer });
  await trouver("week-cheer-a");
  expect(await bande()).toEqual(["week-a", "week-e", "week-z"]);
  const dit = lire((await trouver("week-friends")) as never);
  // F39 : les visages se passent de titre ; la bande garde son nom.
  expect(screen.getByTestId("week-friends").props.accessibilityLabel).toBe("Cette semaine");
  expect(dit).toMatch(/^\s*Adam.*A bougé.*Élise.*A bougé.*Zoé.*Aujourd’hui/);
  expect(dit).not.toMatch(/Privé|Calme|\d|jours|classement|repos/i);
  expect(screen.getByText("Aucune séance partagée ce mois-ci.")).toBeTruthy();
});
test("une sortie et la semaine des amis prennent chacune la place d'un partage ; les autres restent à un geste", async () => {
  monter();
  await trouver("week-strip"); await trouver("partage-p1");
  await waitFor(() => expect(screen.getAllByTestId(/^partage-p\d/)).toHaveLength(1), lent);
  await toucher("moments-more");
  await waitFor(() => expect(screen.getAllByTestId(/^partage-p\d/).length).toBeGreaterThan(2), lent);
});

test("encourager se fait en un geste et se reprend", async () => {
  monter({ amis: AMIS, ...FERMEE });
  await toucher("week-cheer-a");
  await waitFor(() => expect(screen.getByTestId("week-cheer-a").props.accessibilityState).toMatchObject({ selected: true }));
  expect(screen.getByTestId("week-cheer-a").props.accessibilityLabel).toBe("Envoyé, Adam Blanc");
  await toucher("week-cheer-a");
  await waitFor(() => expect(screen.getByTestId("week-cheer-a").props.accessibilityState).toMatchObject({ selected: false }));
  expect(s.vers("titan_week_cheer_v1")).toEqual([{ p_to: "a", p_on: true }, { p_to: "a", p_on: false }]);
  expect(s.vers("titan_social_overview")).toHaveLength(1);
});
test("ceux qui m'encouragent sont nommés, même si personne n'est dans la bande", async () => {
  monter({ amis: [AMIS[1]!], semaine: { given: [], received: [{ id: "n", name: "Noé Petit" }, { id: "l", name: "Lina Moreau" }] }, ...FERMEE });
  expect(lire((await trouver("week-received")) as never)).toBe("Lina et Noé t’encouragent.");
  expect(screen.queryByTestId("week-strip")).toBeNull();
});
test("un serveur sans la fonction : la semaine se montre, un visage ouvre la fiche, aucun « Encourager »", async () => {
  monter({ amis: AMIS, ...FERMEE, absent: [...TOUT, "titan_week_cheers_v1", "titan_week_cheer_v1"] });
  await toucher("week-who-a");
  expect(screen.queryByText("Encourager")).toBeNull();
  expect(await screen.findByText("Adam Blanc", undefined, lent)).toBeTruthy();
});
test("personne ne partage sa semaine : aucun bloc ; un Fil vide mène au réglage quand la mienne est cachée", async () => {
  monter({ amis: [AMIS[1]!], moments: [], ...FERMEE }, { privacy: { showStats: false } });
  await trouver("week-show-mine");
  expect(screen.getByText("Ils verront ton niveau et tes jours actifs de la semaine.")).toBeTruthy();
  await toucher("week-show-mine");
  expect(allers).toContain("Privacy");
  expect(screen.queryByTestId("week-friends")).toBeNull();
  expect(screen.queryByText(/Privé|Calme/)).toBeNull();
});
test.each([["l'ancien Fil", FERMEE], ["le Fil de la Cordée", {}]])("%s, le lundi : une phrase sur ce qui vient, aucun nom, aucun reproche", async (_, changer) => {
  monter({ amis: [AMIS[1]!, AMIS[2]!], moments: [], outings: [], ...changer });
  expect(await screen.findByText("Tes amis apparaîtront ici dès qu’ils auront bougé cette semaine.", undefined, lent)).toBeTruthy();
  expect(screen.queryByTestId("week-friends")).toBeNull();
  expect(screen.queryByText(/Privé|Calme|n’ont rien/)).toBeNull();
});
test("sans ami : l'écran invite, sans bande ni exemple", async () => {
  monter({ amis: [], moments: [], ...FERMEE });
  await trouver("invite-somebody");
  expect(screen.queryByTestId("week-friends")).toBeNull();
  expect(s.vers("titan_week_cheers_v1")).toEqual([]);
});
test("un ami bloqué quitte la bande avec la lecture suivante ; un refus se dit et fait relire", async () => {
  monter({ amis: AMIS, ...FERMEE, refus: { titan_week_cheer_v1: "WEEK_CHEER_GONE" } });
  await trouver("week-cheer-a");
  s.m.amis = AMIS.filter((a) => a.id !== "a");
  await toucher("week-cheer-a");
  expect(await screen.findByText("Cette semaine n’est plus partagée.", undefined, lent)).toBeTruthy();
  await waitFor(() => expect(screen.queryByTestId("week-a")).toBeNull());
  expect(await bande()).toEqual(["week-e", "week-z"]);
});
test("sans réseau, la semaine déjà lue reste et le geste échoue sans rien changer", async () => {
  monter({ amis: AMIS, ...FERMEE });
  await trouver("week-cheer-a");
  mockNet.online = false;
  mockRpc.mockImplementation(() => ({ setHeader: async () => { throw new TypeError("Network request failed"); } }));
  await act(async () => { client.setQueryData(["week-cheers", "owner-a"], { given: ["z"], received: [] }); });
  await toucher("week-cheer-a");
  expect(await screen.findByText(/connexion|réseau/i, undefined, lent)).toBeTruthy();
  expect(screen.getByTestId("week-cheer-a").props.accessibilityState).toMatchObject({ selected: false });
  expect(screen.getByTestId("week-cheer-z").props.accessibilityState).toMatchObject({ selected: true });
  expect(await bande()).toEqual(["week-a", "week-e", "week-z"]);
});
test("une personne au refuge n'est pas dans la bande ; un ou deux amis laissent la place d'inviter", async () => {
  monter({ amis: [{ id: LINA, name: "Lina Moreau" }, { id: NOE, name: "Noé Petit" }] });
  await waitFor(async () => expect(await bande()).toEqual([`week-${LINA}`, `week-${NOE}`]), lent);
  expect(screen.getByTestId("week-invite")).toBeTruthy();
});
test("vingt amis : une ligne de visages entiers dans la bande, tous dans la liste, où l'on encourage aussi", async () => {
  monter({ amis: Array.from({ length: 20 }, (_, i) => ({ id: `f${i}`, name: `${String.fromCharCode(84 - i)}na`, week_days: 1 + (i % 7), last_active: null })), ...FERMEE });
  await trouver("week-cheer-f19");
  expect((await bande()).length).toBeLessThanOrEqual(6);
  expect((await trouver("week-strip")).props.horizontal).toBeUndefined();
  await toucher("week-all");
  expect(within(await trouver("week-sheet")).getAllByTestId(/^week-row-/)).toHaveLength(20);
  await toucher("week-cheer-all-f0");
  await waitFor(() => expect(s.m.semaine.given).toEqual(["f0"]));
});
test("un seul objectif commun sous cinquante personnes ; ce que j'ai rejoint reste", () => {
  const quete = (members: number, joined = false) => ({ id: "q", title: "Q", detail: "", weekStart: cle(0), endsAt: cle(3), target: 10, minutes: 1, members, joined, mine: 0, state: "open" }) as never;
  const but = (members: number, joined = false) => ({ id: "g", title: "G", detail: null, startsOn: cle(-1), endsOn: cle(3), levels: [10], minutes: 1, members, joined, mine: 0, level: 0, state: "open" }) as never;
  const ids = (l: { id: string }[]) => l.map((k) => k.id);
  expect(ids(sharedOnes(quete(4), but(12), null))).toEqual(["world-goal"]);
  expect(ids(sharedOnes(quete(4, true), but(12), null))).toEqual(["common-quest"]);
  expect(ids(sharedOnes(quete(4), but(50), null))).toEqual(["common-quest", "world-goal"]);
});
