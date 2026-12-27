/* N8 — autour de la Cordée : le profil sportif, privé tant qu'on ne l'ouvre pas ; la régularité entre volontaires, plafonnée à cinq jours ; les avis sur
   téléphone, que deux accords ouvrent et que tout peut fermer ; ce que la cloche et l'Accueil en disent. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "../src/components/Toast";
import { DialogHost, resetDialogs } from "../src/components/Dialog";
import { inboxItems } from "../src/data/inbox";
import { setLocaleForTests } from "../src/i18n";
import { avisInscrit, avisPossibles, inscrireTelephone, oublierTelephone, suivreTelephone } from "../src/lib/avis";
import { ami, cle, defi, jour, LINA, membre, moi, serveur, sortie, type Modele, type Serveur, TOUT } from "../test-fixtures/commune";
import { Alone, plain } from "../test-fixtures/stack";

jest.setTimeout(30000);
const lent = { timeout: 8000 };
const mockRpc = jest.fn(), mockNet = { online: true };
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => mockNet.online, isOnline: () => mockNet.online }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/lib/motion", () => ({ useReducedMotion: () => true, reducedMotion: () => true }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn", notice: null, clearNotice: () => undefined }) }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "owner-a", items: [] }), flushQueue: jest.fn() }));
jest.mock("../src/data/hooks", () => ({ ...jest.requireActual("../src/data/hooks"), useLogs: () => ({ active: [], logs: [] }), useProfile: () => ({ data: null }), usePrefs: () => ({}) }));
jest.mock("expo-notifications", () => ({ ...jest.requireActual("expo-notifications"), getPermissionsAsync: jest.fn(), requestPermissionsAsync: jest.fn(), getExpoPushTokenAsync: jest.fn(), setNotificationChannelAsync: jest.fn(), unregisterForNotificationsAsync: jest.fn() }));
const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav, useIsFocused: () => true }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { AvisSheet, ProfilDe, ProfilSheet, RefugeClub, RegulariteCommune } = require("../src/screens/commune/Profil");
const { FriendsScreen } = require("../src/screens/community/FriendsScreen");
const { InboxScreen } = require("../src/screens/inbox/InboxScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const cadre = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
let s: Serveur;
const allers: [string, object | undefined][] = [];
function montrer(noeud: React.ReactElement, changer: Partial<Modele> = {}) {
  s = serveur(changer); mockRpc.mockImplementation(s.rpc); allers.length = 0;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  render(<QueryClientProvider client={client}><SafeAreaProvider initialMetrics={cadre}><ToastProvider>{noeud}<DialogHost /></ToastProvider></SafeAreaProvider></QueryClientProvider>);
}
const ecran = (E: unknown, changer: Partial<Modele> = {}, params?: object) => montrer(<Alone screen={E as never} params={params} navigate={(n, p) => { allers.push([n, p]); }} />, changer);
const trouver = (id: string) => screen.findByTestId(id, undefined, lent);
const toucher = async (id: string) => { const el = await trouver(id); await act(async () => { fireEvent.press(el); }); };
const lire = (el: { children: unknown[] }): string => el.children.map((c) => (typeof c === "string" ? plain(c) : lire(c as never))).join(" ");
const dit = async (id: string) => lire((await trouver(id)) as never);
const rien = () => undefined;

const PROJET = "00000000-0000-4000-8000-000000000000", config = Constants.expoConfig as unknown as { extra?: { push?: string } }, extra: { push?: string } = { ...config.extra };
config.extra = extra;
const { getPermissionsAsync: permission, requestPermissionsAsync: demande, getExpoPushTokenAsync: jeton, setNotificationChannelAsync: canal, unregisterForNotificationsAsync: couper } = Notifications as unknown as Record<string, jest.Mock>;
beforeEach(async () => {
  jest.clearAllMocks(); resetDialogs(); await AsyncStorage.clear(); mockNet.online = true; extra.push = PROJET;
  permission!.mockResolvedValue({ granted: true, canAskAgain: true } as never); demande!.mockResolvedValue({ granted: true } as never); jeton!.mockResolvedValue({ type: "expo", data: "ExponentPushToken[a]" } as never);
  canal!.mockResolvedValue(null as never); couper!.mockResolvedValue(undefined as never);
  s = serveur(); mockRpc.mockImplementation(s.rpc);
});
afterEach(async () => { delete extra.push; await act(async () => { setLocaleForTests("fr"); }); });

/* ---------- Le profil sportif ---------- */
test("mon profil est privé au départ, et le reste tant que je ne l'ouvre pas", async () => {
  montrer(<ProfilSheet owner="owner-a" visible onClose={rien} />);
  await toucher("profil-sport-running");
  await toucher("profil-niveau-regulier");
  await act(async () => { fireEvent.changeText(screen.getByTestId("profil-region"), "  Annecy "); });
  await toucher("profil-garder");
  await waitFor(() => expect(s.vers("titan_sport_profile_save_v1")).toHaveLength(1));
  expect(s.vers("titan_sport_profile_save_v1")[0]!.p).toMatchObject({ sports: ["running"], level: "regulier", area: "Annecy", visible: false, regularity: false });
});
test("dans la feuille d'une relation : ce qu'elle montre, et une séance à lui proposer ; rien si elle garde son profil pour elle", async () => {
  const proposer = jest.fn();
  montrer(<ProfilDe owner="owner-a" qui={LINA} onProposer={proposer} />, { profils: { [LINA]: { sports: ["cycling", "running"], level: "avance", seeks: "compagnie", area: "Annecy", visible: true } } });
  expect(await dit("profil-sportif")).toMatch(/Annecy/);
  await toucher("person-proposer");
  expect(proposer).toHaveBeenCalledWith("cycling");
  screen.unmount();
  montrer(<ProfilDe owner="owner-a" qui={LINA} onProposer={proposer} />);
  await trouver("person-proposer");
  await waitFor(() => expect(s.vers("titan_sport_profile_v1")).toHaveLength(1));
  expect(screen.queryByTestId("profil-sportif")).toBeNull();
});

/* ---------- La régularité ---------- */
test("la régularité se lit d'abord face à soi ; participer est un choix, et garde le reste du profil", async () => {
  montrer(<RegulariteCommune owner="owner-a" />, { profil: { sports: ["trail"], level: "avance", visible: true } });
  expect(await dit("regularite")).toMatch(/13 jours/);
  expect(screen.queryByTestId(`regularite-${LINA}`)).toBeNull();
  await toucher("regularite-participer");
  await trouver(`regularite-${LINA}`);
  expect(s.vers("titan_sport_profile_save_v1")[0]!.p).toMatchObject({ sports: ["trail"], level: "avance", visible: true, regularity: true });
  await toucher("regularite-quitter");
  await trouver("regularite-participer");
});
test("la règle des cinq jours se lit, et aucun rang n'est écrit", async () => {
  montrer(<RegulariteCommune owner="owner-a" />, { regularite: { mine: { now: 13, before: 11 }, list: [{ ...ami(0), days: 15 }, { ...moi, days: 13 }] } });
  const tout = await dit("regularite");
  expect(tout).toMatch(/cinq jours/i);
  expect(tout).not.toMatch(/\b1er\b|\b2e\b|rang|classement|gagn|retard/i);
});

/* ---------- Le refuge d'un club ---------- */
test("le refuge du club grandit avec les saisons finies ; sans la migration il n'apparaît pas", async () => {
  montrer(<RefugeClub owner="owner-a" club="club-1" />);
  expect(await dit("club-refuge")).toMatch(/2 saisons/);
  screen.unmount();
  montrer(<RefugeClub owner="owner-a" club="club-1" />, { absent: TOUT });
  await waitFor(() => expect(s.vers("titan_club_refuge_v1")).toHaveLength(1));
  expect(screen.queryByTestId("club-refuge")).toBeNull();
});

/* ---------- Les avis sur ce téléphone ---------- */
test("une version construite sans le projet Expo n'en parle pas, et ne demande jamais rien au téléphone", async () => {
  delete extra.push;
  expect(avisPossibles()).toBe(false);
  await expect(inscrireTelephone("owner-a")).rejects.toThrow("PUSH_UNAVAILABLE");
  await suivreTelephone("owner-a");
  ecran(FriendsScreen);
  await toucher("friends-options");
  await trouver("profil-ouvrir");
  expect(screen.queryByTestId("avis-ouvrir")).toBeNull();
  expect(jeton).not.toHaveBeenCalled(); expect(demande).not.toHaveBeenCalled();
});
test("dire oui : le téléphone s'inscrit avec sa langue, puis chaque motif se règle", async () => {
  montrer(<AvisSheet owner="owner-a" visible onClose={rien} />);
  await trouver("avis-forme");
  expect(screen.queryByTestId("avis-reponse")).toBeNull();
  await toucher("avis-ici");
  await trouver("avis-reponse");
  expect(s.vers("titan_device_v1")).toEqual([{ p_token: "ExponentPushToken[a]", p_platform: expect.stringMatching(/ios|android/), p_lang: "fr" }]);
  await toucher("avis-coach");
  await waitFor(() => expect(s.m.avis.coach).toBe(false));
  await toucher("avis-par-jour-3");
  await waitFor(() => expect(s.m.avis.perDay).toBe(3));
  await toucher("avis-ici");
  await waitFor(() => expect(screen.queryByTestId("avis-reponse")).toBeNull());
  expect(s.vers("titan_device_v1").at(-1)).toMatchObject({ p_platform: null });
  expect(await avisInscrit("owner-a")).toBe(false);
});
test("le téléphone refuse : une phrase et le chemin des réglages, rien ne part au serveur", async () => {
  permission!.mockResolvedValue({ granted: false, canAskAgain: false } as never);
  montrer(<AvisSheet owner="owner-a" visible onClose={rien} />);
  await toucher("avis-ici");
  await trouver("avis-reglages");
  expect(s.vers("titan_device_v1")).toEqual([]); expect(jeton).not.toHaveBeenCalled();
});
test("l'inscription échoue : la bascule reste éteinte et une phrase le dit", async () => {
  jeton!.mockRejectedValue(new Error("réseau"));
  montrer(<AvisSheet owner="owner-a" visible onClose={rien} />);
  await toucher("avis-ici");
  await trouver("commune-refus");
  expect(screen.queryByTestId("avis-reponse")).toBeNull(); expect(await avisInscrit("owner-a")).toBe(false);
});
test("à l'ouverture, une adresse renouvelée ou une autre langue se redit ; sinon rien ne part", async () => {
  await inscrireTelephone("owner-a");
  await suivreTelephone("owner-a");
  expect(s.vers("titan_device_v1")).toHaveLength(1);
  jeton!.mockResolvedValue({ type: "expo", data: "ExponentPushToken[b]" } as never);
  await suivreTelephone("owner-a");
  setLocaleForTests("de");
  await suivreTelephone("owner-a");
  expect(s.vers("titan_device_v1").map((x) => [x.p_token, x.p_lang])).toEqual([["ExponentPushToken[a]", "fr"], ["ExponentPushToken[b]", "fr"], ["ExponentPushToken[b]", "de"]]);
});
test("des notifications coupées dans le téléphone, ou une déconnexion : ce téléphone s'oublie, hors ligne aussi", async () => {
  await inscrireTelephone("owner-a");
  permission!.mockResolvedValue({ granted: false, canAskAgain: false } as never);
  await suivreTelephone("owner-a");
  expect(s.vers("titan_device_v1").at(-1)).toMatchObject({ p_platform: null }); expect(couper).not.toHaveBeenCalled();
  await inscrireTelephone("owner-a");
  mockRpc.mockImplementation(() => { const r = Promise.resolve({ data: null, error: { message: "Network request failed" } }); return { setHeader: () => r, then: r.then.bind(r) }; });
  await oublierTelephone("owner-a");
  expect(couper).toHaveBeenCalledTimes(1); expect(await avisInscrit("owner-a")).toBe(false);
  await oublierTelephone("owner-a");
  expect(couper).toHaveBeenCalledTimes(1);
});

/* ---------- La cloche ---------- */
const ATTENTE = { crew: null, invites: [{ crew: "c-1", name: "Cordée du lac", count: 3, from: ami(0) }], outings: [sortie()], proposals: [{ id: "q1", mine: false, who: ami(1), sport: "running", day: cle(1), minutes: 45, status: "pending" as const }],
  defis: [defi({ mine: false, me: "invited", from: ami(2), members: [membre(moi, 0, { status: "invited" }), membre(ami(2), 1)] })] };
test("la cloche montre les quatre demandes de la Cordée, et chacune mène à l'écran où l'on répond", async () => {
  ecran(InboxScreen, ATTENTE);
  for (const id of ["cordee-c-1", "sortie-s1", "seance-q1", "defi-d1"]) await trouver(`inbox-${id}`);
  expect(s.vers("titan_waiting_v1").length).toBeGreaterThan(0);
  // Une seule petite lecture : la cloche ne demande ni le Fil, ni les sorties, ni les défis en entier.
  for (const n of ["titan_feed_v1", "titan_outings_v1", "titan_defis_v1", "titan_crew_v1"]) expect(s.vers(n)).toHaveLength(0);
  expect(screen.queryAllByText(/[{}]|commune\./)).toEqual([]);
});
test("drapeau fermé ou serveur sans la migration : la cloche reste celle d'avant", async () => {
  ecran(InboxScreen, { ...ATTENTE, drapeaux: { "screens.cordee_commune": false } });
  await waitFor(() => expect(s.vers("titan_social_overview").length).toBeGreaterThan(0));
  expect(s.vers("titan_waiting_v1")).toHaveLength(0); expect(screen.queryByTestId("inbox-cordee-c-1")).toBeNull();
  screen.unmount();
  ecran(InboxScreen, { ...ATTENTE, absent: TOUT });
  await waitFor(() => expect(s.vers("titan_waiting_v1").length).toBeGreaterThan(0));
  expect(screen.queryByTestId("inbox-cordee-c-1")).toBeNull();
});
test("les demandes attendent une réponse : elles passent devant les bonnes nouvelles", () => {
  const attente = { invites: [{ crew: "c-1", name: "Cordée du lac", from: ami(0) }], outings: [], proposals: [], defis: [] };
  const items = inboxItems({ owner: "a", cordee: attente, social: { me: { id: "a" }, friends: [], requests_in: [], requests_out: [], challenges: [], expedition: null, moments: [{ id: "m1", title: "Sortie", mine: true, cheers: 2, created_at: jour(-0.5) }] } } as never, Date.now());
  expect(items.map((i) => i.id)).toEqual(["cordee-c-1", "cheer-m1"]);
  expect(items[0]).toMatchObject({ waits: true, kind: "cordee" });
});
