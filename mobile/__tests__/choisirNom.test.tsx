/* ENT-02: an account starts with a name it did not choose. Before the first gesture that shows it to somebody, one sheet asks for a name,
   saves it, then the gesture leaves by itself, once. Nothing is asked of somebody who has a name, nor twice on the same phone. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NavigationRouteContext } from "@react-navigation/native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "../src/components/Toast";
import { keys } from "../src/data/hooks";
import { NOM_PROVISOIRE, NOMS_PROVISOIRES, nomProvisoire } from "../src/lib/nom";
import { spaces } from "../src/theme/tokens";
import { profile, social } from "../test-fixtures/data";
import { Alone } from "../test-fixtures/stack";

const mockRpc = jest.fn();
const mockAccount: { owner: string | null } = { owner: "owner-a" };
const mockNet = { online: true };
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => mockNet.online, isOnline: () => mockNet.online }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: mockAccount.owner ? { user: { id: mockAccount.owner }, access_token: "t" } : null } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => { if (!mockAccount.owner) throw new Error("No signed-in account"); return mockAccount.owner; }, useAuth: () => ({ owner: mockAccount.owner }) }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "a", items: [] }) }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { ChoisirNom } = require("../src/components/ChoisirNom");
const { InviteSheet } = require("../src/screens/community/InviteSheet");
const { FriendsScreen } = require("../src/screens/community/FriendsScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 360, height: 780 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const SRC = join(__dirname, "../src");
let refuse: boolean;
let hold: Promise<void> | null;
beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockAccount.owner = "owner-a";
  mockNet.online = true;
  refuse = false;
  hold = null;
  mockRpc.mockImplementation((name: string, args: Record<string, unknown>) => {
    const answer = async () => {
      if (name === "titan_save_profile_state") {
        await hold;
        return refuse ? { data: null, error: { code: "22023", message: "NAME_REFUSED" } } : { data: { id: "owner-a", username: args.p_username, state_version: 8 }, error: null };
      }
      return { data: name === "titan_social_overview" ? { ...social, requests_in: [{ id: "zoe", name: "Zoé", avatar: "scout", at: "2026-12-23T10:00:00Z" }] } : name === "titan_feature_flags_v1" ? { flags: {} } : { status: "sent" }, error: null };
    };
    const result = answer();
    return { setHeader: () => result, then: (yes: (v: unknown) => unknown, no?: (e: unknown) => unknown) => result.then(yes, no) };
  });
});
const sent = () => mockRpc.mock.calls.map(([n]) => n as string).filter((n) => /save_profile_state|social_request|social_respond/.test(n));
function open(ui: React.ReactElement, name: string | null = NOM_PROVISOIRE) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity, staleTime: Infinity } } });
  if (name) qc.setQueryData(keys.profile("owner-a"), { ...profile, id: "owner-a", username: name, state_version: 7 });
  const view = render(<QueryClientProvider client={qc}><SafeAreaProvider initialMetrics={metrics}><ToastProvider>{ui}<ChoisirNom /></ToastProvider></SafeAreaProvider></QueryClientProvider>);
  return { qc, view };
}
const invite = <InviteSheet visible code="TN-AB12" onClose={jest.fn()} />;
const press = async (id: string) => { const target = await screen.findByTestId(id); await act(async () => { fireEvent.press(target); }); };

test("the first gesture asks for a name, saves it, then leaves by itself, once; the next one asks nothing", async () => {
  const { qc } = open(invite);
  await press("community-friend-request");
  expect(await screen.findByText("Choisir ton nom")).toBeTruthy();
  expect(screen.getAllByTestId("nom-champ")).toHaveLength(1);
  expect(screen.getByTestId("nom-champ").props.value).toBe("");
  expect(sent()).toEqual([]);
  await press("nom-garder");
  expect(await screen.findByText("2 caractères minimum.")).toBeTruthy();
  fireEvent.changeText(screen.getByTestId("nom-champ"), "  Inès <b>  ");
  await act(async () => { fireEvent.press(screen.getByTestId("nom-garder")); fireEvent.press(screen.getByTestId("nom-garder")); });
  await waitFor(() => expect(sent()).toEqual(["titan_save_profile_state", "titan_social_request"]));
  expect(mockRpc.mock.calls.find(([n]) => n === "titan_save_profile_state")![1].p_username).toBe("Inès b");
  expect(mockRpc.mock.calls.find(([n]) => n === "titan_social_request")![1]).toEqual({ p_code: "TN-AB12" });
  expect(screen.queryByTestId("nom-champ")).toBeNull();
  expect((qc.getQueryData(keys.profile("owner-a")) as { username: string }).username).toBe("Inès b");
  await press("community-friend-request");
  await waitFor(() => expect(sent()).toEqual(["titan_save_profile_state", "titan_social_request", "titan_social_request"]));
});

test("« Plus tard » lets the gesture leave, and the question never comes back for this account on this phone", async () => {
  open(invite);
  await press("community-friend-request");
  await press("nom-plus-tard");
  await waitFor(() => expect(sent()).toEqual(["titan_social_request"]));
  await press("community-friend-request");
  await waitFor(() => expect(sent()).toEqual(["titan_social_request", "titan_social_request"]));
  expect(screen.queryByTestId("nom-champ")).toBeNull();
  expect((await AsyncStorage.getAllKeys()).filter((k) => k.includes("nom"))).toEqual(["titan.nom.v1:owner-a"]);
});

test("closing the sheet does nothing, and the same gesture asks again", async () => {
  open(<NavigationRouteContext.Provider value={{ key: "f", name: "Friends" }}><Alone screen={FriendsScreen} /></NavigationRouteContext.Provider>);
  for (let i = 0; i < 2; i++) {
    await press("accept-zoe");
    // The sheet of the root takes the colour of the screen that asked.
    expect(JSON.stringify((await screen.findByTestId("nom-garder")).props.style)).toContain(spaces.cercle.accent);
    const crosses = screen.getAllByTestId("sheet-close");
    await act(async () => { fireEvent.press(crosses[crosses.length - 1]!); });
    await waitFor(() => expect(screen.queryByTestId("nom-champ")).toBeNull());
    expect(sent()).toEqual([]);
  }
  // Refusing somebody shows no name: nothing is asked.
  await press("refuse-zoe");
  await waitFor(() => expect(sent()).toEqual(["titan_social_respond"]));
  expect(screen.queryByTestId("nom-champ")).toBeNull();
});

test("a name the server refuses does not lose the gesture; offline, the gesture says so itself and nothing is asked", async () => {
  refuse = true;
  open(invite);
  await press("community-friend-request");
  fireEvent.changeText(await screen.findByTestId("nom-champ"), "Inès");
  await press("nom-garder");
  await waitFor(() => expect(sent()).toEqual(["titan_save_profile_state", "titan_social_request"]));
  screen.unmount();
  await AsyncStorage.clear();
  mockRpc.mockClear();
  mockNet.online = false;
  open(invite);
  await press("community-friend-request");
  expect(screen.queryByTestId("nom-champ")).toBeNull();
  expect(sent()).toEqual([]);
  expect(screen.getByTestId("community-friend-code").props.value).toBe("TN-AB12");
});

test("a chosen name: no sheet, no extra call; a profile not read yet asks nothing either", async () => {
  for (const name of ["Camille", null]) {
    const { view } = open(invite, name);
    mockRpc.mockClear();
    await press("community-friend-request");
    await waitFor(() => expect(sent()).toEqual(["titan_social_request"]));
    expect(screen.queryByTestId("nom-champ")).toBeNull();
    view.unmount();
  }
});

test("another account while the sheet is open: the gesture never leaves", async () => {
  const { qc, view } = open(<Alone screen={FriendsScreen} />);
  await press("accept-zoe");
  fireEvent.changeText(await screen.findByTestId("nom-champ"), "Inès");
  let free = () => {};
  hold = new Promise((go) => { free = go; });
  await press("nom-garder");
  mockAccount.owner = null;
  await act(async () => { view.rerender(<QueryClientProvider client={qc}><SafeAreaProvider initialMetrics={metrics}><ToastProvider><ChoisirNom /></ToastProvider></SafeAreaProvider></QueryClientProvider>); });
  await act(async () => { free(); });
  expect(sent()).toEqual(["titan_save_profile_state"]);
  expect(screen.queryByTestId("nom-champ")).toBeNull();
});

test("one list of the names nobody chose, the same as the website; the name given at the start is in it", () => {
  expect(nomProvisoire(NOM_PROVISOIRE)).toBe(true);
  for (const n of ["Camille", "", null, undefined]) expect(nomProvisoire(n)).toBe(false);
  const site = readFileSync(join(__dirname, "../../js/app/nom.js"), "utf8").match(/const PROVISOIRES = (\[[^\]]+\])/)![1]!;
  expect(JSON.parse(site)).toEqual([...NOMS_PROVISOIRES]);
  expect(readFileSync(join(SRC, "data/auth.tsx"), "utf8")).toMatch(/username: NOM_PROVISOIRE/);
});

test("every gesture that shows a name to somebody goes through the question, and its sheet can show it", () => {
  const files = [...readdirSync(join(SRC, "screens/community")).map((f) => `community/${f}`), "inbox/InboxScreen.tsx", "session/SessionResultScreen.tsx", "profile/PublicCardScreen.tsx"].filter((f) => f.endsWith(".tsx"));
  const gestures = /api\.(?:friendRequest|friendLinkCreate|friendLinkAccept|challengeCreate|challengeOpenCreate|challengeLinkCreate|challengeLinkAccept|cordeeCreate|clubJoin|clubCreate|guildJoin|momentShare|duoInvite)\(|\bacceptCoach\(/;
  const seen: string[] = [];
  for (const f of files) {
    const text = readFileSync(join(SRC, "screens", f), "utf8");
    if (!gestures.test(text)) continue;
    seen.push(f);
    // The options of the gesture may be written on the following lines.
    for (const m of text.matchAll(new RegExp(gestures, "g"))) expect([f, m[0], /named: |nommer\(\)/.test(text.slice(Math.max(0, m.index - 260), m.index + 420))]).toEqual([f, m[0], true]);
  }
  expect(seen.length).toBeGreaterThan(7);
  // iOS shows a sheet over another one only from inside it: each sheet where such a gesture is made holds the question.
  const held = { InviteSheet: 2, ChallengeSheet: 1, Clubs: 1, NewChallengeSheet: 1, CordeeSheets: 2, Duo: 2, Team: 1, FriendsScreen: 1, CoachJoin: 1 };
  expect(Object.fromEntries(Object.keys(held).map((f) => [f, readFileSync(join(SRC, `screens/community/${f}.tsx`), "utf8").split("<ChoisirNom />").length - 1]))).toEqual(held);
  for (const f of ["inbox/InboxScreen.tsx", "session/ChoixPartage.tsx", "profile/PublicCardScreen.tsx"]) expect(readFileSync(join(SRC, "screens", f), "utf8")).toMatch(/useNomAvant\(owner\)/);
  // F41 : après une séance et sur sa page, « Montrer à mes amis » passe par la même feuille, qui pose la question avant tout envoi.
  const choix = readFileSync(join(SRC, "screens/session/ChoixPartage.tsx"), "utf8");
  expect(choix.indexOf("await nommer()")).toBeGreaterThan(0); expect(choix.indexOf("await nommer()")).toBeLessThan(choix.indexOf("await onShare(null)")); expect(choix.indexOf("await nommer()")).toBeLessThan(choix.indexOf("setTrace(d)"));
  for (const f of ["SessionResultScreen", "SessionDetailScreen"]) expect(readFileSync(join(SRC, `screens/session/${f}.tsx`), "utf8")).toMatch(/<ChoixPartage /);
  expect(readFileSync(join(SRC, "App.tsx"), "utf8")).toMatch(/<ChoisirNom \/>/);
});
