/* L1 (NAV-24): the list behind the bell. One line, one action, built from answers this phone already holds. A friend request is settled in
   two touches from any tab: the bell, then « Accepter ». */
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Progress } from "../src/core";
import { keys, matchesQuery } from "../src/data/hooks";
import { rememberCoach } from "../src/data/coachMemory";
import { inboxItems } from "../src/data/inbox";
import { setLocaleForTests } from "../src/i18n";

const mockSocial = jest.fn();
const mockRespond = jest.fn(async (_id: string, _accept: boolean) => ({}));
const mockRpc = jest.fn(async (_owner: string, _name: string, _args: object): Promise<unknown> => null);
let mockOnline = true;
const mockNavigate = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "a", useAuth: () => ({ owner: "a", status: "signedIn" }) }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "a", items: [] }), flushQueue: jest.fn() }));
jest.mock("../src/lib/network", () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), fetchSocial: () => mockSocial(), friendRespond: (id: string, accept: boolean) => mockRespond(id, accept), ownerRpc: (o: string, n: string, a: object) => mockRpc(o, n, a), cadenceClaim: (o: string, week: string) => mockRpc(o, "titan_cadence_week_claim_v1", { p_week: week }) }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { InboxScreen } = require("../src/screens/inbox/InboxScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const NOW = Date.parse("2026-12-24T09:00:00Z");
const me = { id: "a", friend_code: "TN-A", findable: true };
const social = (over: object = {}) => ({ me, friends: [], requests_in: [], requests_out: [], moments: [], challenges: [], expedition: null, ...over });
const request = { id: "r1", name: "Sam", avatar: "keeper", at: "2026-12-23T10:00:00Z" };
const challenge = (over: object = {}) => ({ id: "c1", title: "Sept jours", my_status: "invited", status: "active", ends_at: "2026-12-30T00:00:00Z", members: [], ...over });
const moment = (over: object = {}) => ({ id: "m1", title: "Sortie longue", mine: true, cheers: 2, created_at: "2026-12-23T18:00:00Z", ...over });
const row = (over: object = {}) => ({ id: "p1", link_state: "active", can_act: true, state: "awaiting", coach_name: "Hélène", title: "Côtes", planned_date: "2026-12-26", ...over });
const list = (data: object) => inboxItems({ owner: "a", ...data } as never, NOW).map((i) => i.id);

test("what waits for an answer comes first, the good news after; an old cheer, an ended challenge, someone else's moment say nothing", () => {
  expect(list({
    social: social({
      requests_in: [{ ...request, id: "r0", at: "2026-12-20T10:00:00Z" }, request],
      challenges: [challenge(), challenge({ id: "c2", status: "ended" }), challenge({ id: "c3", my_status: "joined" })],
      moments: [moment(), moment({ id: "m2", mine: false }), moment({ id: "m3", cheers: 0 }), moment({ id: "m4", created_at: "2026-12-01T10:00:00Z" })],
    }),
    matches: [{ log_id: "l1", needs_review: true }, { log_id: "l2", needs_review: true }, { log_id: "l3", needs_review: false }],
    coaching: { owner: "a", rows: [row(), row({ id: "p2", state: "accepted" }), row({ id: "p3", link_state: "paused" }), row({ id: "p4", state: "reproposed" })] },
  })).toEqual(["friend-r1", "friend-r0", "challenge-c1", "coach-p1", "coach-p4", "matches", "cheer-m1"]);
  expect(list({})).toEqual([]);
});

test("a beacon ready to be lit waits too; the answers of another account are never read", () => {
  const spy = jest.spyOn(Progress, "campaignProgress").mockImplementation(((c: { id: string }) => ({ ready: c.id === "w1" })) as never);
  try {
    const campaigns = [{ id: "w1", chapter: 4 }, { id: "w2", chapter: 2 }, { id: "w3", chapter: 0 }];
    expect(list({ adventure: { owner: "a", campaigns } })).toEqual(["beacon-w1"]);
    // N6: the Atlas has taken its place, the old beacon calls nobody any more.
    expect(list({ adventure: { owner: "a", campaigns }, atlas: true })).toEqual([]);
    expect(list({ adventure: { owner: "b", campaigns }, coaching: { owner: "b", rows: [row()] } })).toEqual([]);
  } finally { spy.mockRestore(); }
});

test("F3: a message waits too: the athletes of a coach are counted, a coach is named", () => {
  const items = inboxItems({ owner: "a", messages: { coaches: [{ id: "l1", name: "Hélène" }], athletes: ["l2", "l3"] } } as never, NOW);
  expect(items).toMatchObject([{ id: "message-athletes", waits: true, kind: "message", athletes: 2 }, { id: "message-l1", waits: true, kind: "message", coach: "Hélène" }]);
  expect(list({ messages: { coaches: [], athletes: [] } })).toEqual([]);
});

const held = (over: object = {}) => ({ week: "2026-12-21", days: 3, target: 3, held: true, claimed: false, reward: 50, ...over });
const weeks = (current: object, previous: object = { week: "2026-12-14", held: false }) => ({ current: held(current), previous: held(previous) });

test("a held week waits until its credits are collected: this one, and the one before", () => {
  expect(list({ cadence: weeks({}, { week: "2026-12-14" }) })).toEqual(["week-2026-12-21", "week-2026-12-14"]);
  expect(list({ cadence: weeks({ claimed: true }) })).toEqual([]);
  expect(list({ cadence: weeks({ held: false }) })).toEqual([]);
  expect(list({ cadence: null })).toEqual([]);
});

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const show = async (cached: object | null, fresh = cached, more?: (qc: QueryClient) => void) => {
  mockSocial.mockResolvedValue(fresh);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  if (cached) qc.setQueryData(keys.social("a"), cached);
  more?.(qc);
  render(<QueryClientProvider client={qc}><SafeAreaProvider initialMetrics={metrics}><InboxScreen navigation={{ navigate: mockNavigate }} /></SafeAreaProvider></QueryClientProvider>);
  await act(async () => {});
};
beforeEach(() => { jest.clearAllMocks(); mockRpc.mockResolvedValue(null); mockOnline = true; });
afterEach(() => setLocaleForTests("fr"));

test("a friend request: who, when, and « Accepter » on the right; one touch settles it", async () => {
  await show(social({ requests_in: [request] }));
  const line = within(screen.getByTestId("inbox-friend-r1"));
  expect(line.getByText("Sam te demande en ami")).toBeTruthy();
  expect(line.getAllByRole("button").map((b) => b.props.accessibilityLabel)).toContain("Accepter la demande de Sam");
  mockSocial.mockResolvedValue(social());
  await act(async () => { fireEvent.press(line.getByText("Accepter")); });
  expect(mockRespond).toHaveBeenCalledWith("r1", true);
  // The server is read again: the line leaves because the answer says so, not because the screen hid it.
  expect(screen.queryByTestId("inbox-friend-r1")).toBeNull();
  expect(screen.getByText("Rien ne t’attend pour l’instant.")).toBeTruthy();
});

test("the name opens the request in Communauté, where it can also be declined or reported", async () => {
  await show(social({ requests_in: [request] }));
  fireEvent.press(screen.getByLabelText("Voir la demande de Sam"));
  expect(mockNavigate).toHaveBeenCalledWith("Tabs", { screen: "Community", params: { vue: "amis" } });
});

test("offline, the line stays and the button says why it cannot answer", async () => {
  mockOnline = false;
  await show(social({ requests_in: [request] }));
  await act(async () => { fireEvent.press(screen.getByText("Accepter")); });
  expect(mockRespond).not.toHaveBeenCalled();
  expect(screen.getByText("Reconnecte-toi pour répondre.")).toBeTruthy();
});

test("a list that could not be read never says that nothing is waiting; it offers to try again", async () => {
  mockSocial.mockRejectedValue(new Error("network"));
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  render(<QueryClientProvider client={qc}><SafeAreaProvider initialMetrics={metrics}><InboxScreen navigation={{ navigate: mockNavigate }} /></SafeAreaProvider></QueryClientProvider>);
  expect(await screen.findByText("Tes notifications n’ont pas pu être lues.")).toBeTruthy();
  expect(screen.queryByText("Rien ne t’attend pour l’instant.")).toBeNull();
  mockSocial.mockResolvedValue(social({ requests_in: [request] }));
  await act(async () => { fireEvent.press(screen.getByText("Réessayer")); });
  expect(await screen.findByTestId("inbox-friend-r1")).toBeTruthy();
});

test.each([
  ["an old empty answer", social(), []],
  ["another line that this phone holds", null, [{ log_id: "l1", needs_review: true }]],
])("%s does not hide that the community could not be read", async (_name, cached, matches) => {
  mockSocial.mockRejectedValue(new Error("network"));
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  if (cached) qc.setQueryData(keys.social("a"), cached, { updatedAt: Date.now() - 6 * 86_400_000 });
  qc.setQueryData(matchesQuery("a").queryKey, matches as never);
  render(<QueryClientProvider client={qc}><SafeAreaProvider initialMetrics={metrics}><InboxScreen navigation={{ navigate: mockNavigate }} /></SafeAreaProvider></QueryClientProvider>);
  expect(await screen.findByText(matches.length ? "Tout n’a pas pu être lu." : "Tes notifications n’ont pas pu être lues.")).toBeTruthy();
  expect(screen.queryByText("Rien ne t’attend pour l’instant.")).toBeNull();
  expect(screen.queryAllByTestId("inbox-matches")).toHaveLength(matches.length);
  mockSocial.mockResolvedValue(social({ requests_in: [request] }));
  await act(async () => { fireEvent.press(screen.getByText("Réessayer")); });
  expect(await screen.findByTestId("inbox-friend-r1")).toBeTruthy();
  expect(screen.queryByText(/n’(a|ont) pas pu être lu/)).toBeNull();
});

test("a challenge opens the challenges, a cheer has no button", async () => {
  await show(social({ challenges: [challenge()], moments: [moment({ created_at: new Date().toISOString() })] }));
  const invited = within(screen.getByTestId("inbox-challenge-c1"));
  expect(invited.getByText("Invitation au défi « Sept jours »")).toBeTruthy();
  fireEvent.press(invited.getByText("Voir"));
  expect(mockNavigate).toHaveBeenCalledWith("Tabs", { screen: "Community", params: { vue: "defis" } });
  expect(screen.getByText("2 bravos pour « Sortie longue »")).toBeTruthy();
  expect(within(screen.getByTestId("inbox-cheer-m1")).queryAllByRole("button")).toEqual([]);
});

test.each([["en", "Sam sent you a friend request", "Accept"], ["de", "Sam möchte mit dir befreundet sein", "Annehmen"]] as const)("the list speaks %s", async (locale, sentence, button) => {
  setLocaleForTests(locale);
  await show(social({ requests_in: [request] }));
  expect(screen.getByText(sentence)).toBeTruthy();
  expect(screen.getByText(button)).toBeTruthy();
});

test("the credits of a held week are collected from the bell, in one touch and once", async () => {
  mockRpc.mockImplementation(async (_o, name) => (name === "titan_cadence_week_status_v1" ? weeks({}) : { week: "2026-12-21", credits: 50, balance: 90 }));
  await show(social());
  const line = within(await screen.findByTestId("inbox-week-2026-12-21"));
  expect(line.getByText("Semaine tenue")).toBeTruthy();
  expect(line.getByText(/^3 jours sur 3, 50.crédits$/)).toBeTruthy();
  mockRpc.mockImplementation(async (_o, name) => (name === "titan_cadence_week_status_v1" ? weeks({ claimed: true }) : { week: "2026-12-21", credits: 50, balance: 90 }));
  await act(async () => { fireEvent.press(line.getByText("Récupérer")); fireEvent.press(line.getByText("Récupérer")); });
  expect(mockRpc.mock.calls.filter(([, n]) => n === "titan_cadence_week_claim_v1")).toEqual([["a", "titan_cadence_week_claim_v1", { p_week: "2026-12-21" }]]);
  expect(screen.queryByTestId("inbox-week-2026-12-21")).toBeNull();
  expect(screen.getByText("Rien ne t’attend pour l’instant.")).toBeTruthy();
});

test("offline, the credits stay on the line and the button says why it cannot collect them", async () => {
  mockOnline = false;
  await show(social(), social(), (qc) => qc.setQueryData(["cadence-week", "a"], weeks({})));
  await act(async () => { fireEvent.press(screen.getByText("Récupérer")); });
  expect(mockRpc.mock.calls.map(([, n]) => n)).not.toContain("titan_cadence_week_claim_v1");
  expect(screen.getByText("Reconnecte-toi pour répondre.")).toBeTruthy();
  expect(screen.getByTestId("inbox-week-2026-12-21")).toBeTruthy();
});

test("F3: a coach opens the bell: who wrote is read there, said on one line, and leads to the coach space; nobody followed, nothing asked", async () => {
  const lus = () => mockRpc.mock.calls.filter((c) => c[1] === "titan_coach_unread_v1").length;
  mockRpc.mockImplementation(async (_o, nom) => (nom === "titan_feature_flags_v1" ? { flags: { "screens.coachtools": true } } : nom === "titan_coach_unread_v1" ? { l1: 2, l9: 0, x: 1 } : null));
  const sait = (liens: object[], space: boolean) => (qc: QueryClient) => rememberCoach(qc, "a", { links: liens as never, space });
  await show(social(), social(), sait([], true));
  const rangee = await screen.findByTestId("inbox-message-athletes");
  expect(within(rangee).getByText(/^2\s*sportifs t’ont écrit$/)).toBeTruthy();
  fireEvent.press(within(rangee).getByRole("button"));
  expect(mockNavigate).toHaveBeenCalledWith("Coach");
  expect(lus()).toBe(1);
  screen.unmount();
  await show(social(), social(), sait([{ id: "l1", coach_name: "Hélène" }], false));
  fireEvent.press(within(await screen.findByTestId("inbox-message-l1")).getByRole("button"));
  expect(mockNavigate).toHaveBeenLastCalledWith("MyCoach");
  screen.unmount(); mockRpc.mockClear();
  await show(social(), social(), sait([], false));
  await act(async () => {});
  expect(lus()).toBe(0);
});
