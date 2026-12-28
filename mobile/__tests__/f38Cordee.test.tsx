/* F38: the words of a cordée in the language of the phone: routes, camps, paces, relay, « Repartir ensemble », story. In French they are the
   website's module's to the letter; in English and in German not one is left in French. What a person typed (their name) never changes. */
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "../src/components/Toast";
import { Cordee } from "../src/core/cordee";
import { setLocaleForTests } from "../src/i18n";
import { CordeeScreen } from "../src/screens/community/CordeeScreen";
import { Alone } from "../test-fixtures/stack";

jest.setTimeout(20000);
const mockRpc = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));

/* eslint-disable @typescript-eslint/no-explicit-any */
const site = (globalThis as any).TitanCordee, app = Cordee as any;
const LEA = { name: "Léa", me: false, family: "technique" }, ME = { name: "Moi", me: true, family: "force" }, NOBODY = { name: "Membre de la cordée", me: false, family: null };
const state = (o: object) => ({ route: "aube", status: "active", camps: 1, target: 40, total: 12, share: 10, joined: 4, variety: 2, kept: 0, needs: 2, families: ["technique", "endurance"], me: { counted: 3, strand: false }, ...o });
const relay = (o: object) => ({ relay: { status: "opened", can: null, hint: "own", opener: LEA, receiver: null, holder: null, handover: null, turn: [], ...o } });
const prop = (o: object) => ({ id: "p1", route: "marees", pace: "douce", days: 14, status: "open", by: LEA, mine: false, myAnswer: null, yes: 1, no: 0, eligible: 4, accepted: [LEA], others: 0, turn: ["accept", "decline"], ...o });
const suite = (o: object) => ({ suite: { hint: "propose", choice: false, can: ["propose"], previous: { route: "aube", pace: "soutenue", days: 14, summited: true }, proposals: [], ...o } });
const HINTS = ["transmit", "session", "own", "confirm", "other_day", "join", "done", "closed", "held", "holder", "holder_session", "paused", "offered", "alone"];
const handover = (o: object) => ({ pending: true, mine: false, forMe: false, open: false, to: null, ...o });

/** Everything the screens read, case after case. */
const CALLS: [string, unknown[]][] = [
  ...["aube", "marees", "forge", "aurores"].flatMap((route) => [["explain", [state({ route })]], ["explain", [state({ route, status: "summited", camps: 4 })]]] as [string, unknown[]][]),
  ...[{ me: null, camps: 0, families: [], joined: 1 }, { me: { counted: 1, strand: true }, kept: 1, target: 1, variety: 0 }, { me: { counted: 12, strand: true }, kept: 5, families: ["endurance", "force", "technique", "jeu", "mobilite"] }].map((o) => ["explain", [state(o)]] as [string, unknown[]]),
  ...HINTS.map((hint) => ["relay", [relay({ hint })]] as [string, unknown[]]),
  ...[{ status: "waiting", opener: null, can: "transmit" }, { opener: ME, can: "confirm" }, { opener: NOBODY }, { status: "confirmed", receiver: ME }, { status: "confirmed", opener: NOBODY, receiver: null }, { holder: ME, turn: ["take", "handover", "withdraw", "accept"], choices: [{ id: "a", name: "Sam" }, { id: "b", name: "" }] }, { holder: LEA },
    ...[{ mine: true, open: true }, { mine: true, to: LEA }, { forMe: true, open: true }, { forMe: true }, {}].map((h) => ({ handover: handover(h) }))].map((o) => ["relay", [relay(o)]] as [string, unknown[]]),
  ...["transmit", "confirm"].flatMap((a) => [["relayResult", [{ changed: true }, a]], ["relayResult", [{ changed: false }, a]]] as [string, unknown[]][]),
  ...["take", "handover", "withdraw", "accept", "other"].flatMap((a) => [["turnResult", [{}, a]], ["turnResult", [{ changed: false }, a]]] as [string, unknown[]][]),
  ...[...Object.keys(site.RELAY_MESSAGES)].map((k) => ["relayMessage", [{ message: k }]] as [string, unknown[]]), ["relayMessage", ["RIEN"]],
  ...[...Object.keys(site.SUITE_MESSAGES)].map((k) => ["suiteMessage", [{ message: k }]] as [string, unknown[]]), ["suiteMessage", ["RIEN"]],
  ...["propose", "answer", "mine", "in", "full", "alone", "closed", "suspended"].map((hint) => ["suite", [suite({ hint, choice: hint === "answer" })]] as [string, unknown[]]),
  ...[{}, { mine: true, yes: 2, no: 1, accepted: [ME, LEA], others: 2, turn: ["withdraw"] }, { myAnswer: "yes", no: 2, others: 1, accepted: [] }, { myAnswer: "no", by: NOBODY, accepted: [], others: 3 }, { by: null, accepted: [LEA], others: 1, pace: "soutenue", route: "forge" },
    { status: "started", joined: 3, myStatus: "joined" }, { status: "started", yes: 3, myStatus: "invited", route: "aurores", pace: "reguliere" }, { status: "started", myAnswer: "no" }, ...["withdrawn", "merged", "expired", "cancelled"].map((status) => ({ status }))].map((o) => ["suite", [suite({ proposals: [prop(o), prop({ id: "p2" })] })]] as [string, unknown[]]),
  ...["propose", "accept", "decline", "withdraw", "other"].map((a) => ["suiteResult", [{}, a]] as [string, unknown[]]), ["suiteResult", [{ changed: false }, "accept"]], ["suiteResult", [{ started: "x" }, "accept"]], ["suiteResult", [{ canonical: true }, "propose"]],
  ["story", [{ route: "marees", story: [{ kind: "formed", members: 4 }, { kind: "formed", members: 1 }, { kind: "follows", route: "aube", summited: true }, { kind: "follows", route: "aube" }, { kind: "relay_opened", who: ME }, { kind: "relay_opened", who: LEA }, { kind: "relay_opened", who: null }, { kind: "relay_confirmed", who: ME }, { kind: "relay_confirmed", who: LEA },
    { kind: "camps", camps: 1 }, { kind: "camps", camps: 3 }, { kind: "summit", total: 1 }, { kind: "summit", total: 40 }, { kind: "ended", total: 12, target: 40 }, ...["open", "started", "withdrawn", "merged", "expired", "cancelled"].map((status) => ({ kind: "proposal", by: LEA, route: "forge", pace: "douce", days: 7, yes: 2, no: status === "open" ? 1 : 0, status })), { kind: "proposal", by: ME, route: "forge", pace: "douce", days: 7, yes: 1, no: 2, status: "open" }, { kind: "suite", joined: 3, route: "aurores" }, { kind: "inconnu" }] }]],
  ["follows", [{ follows: { route: "aube", summited: true, group: 3, proposedBy: LEA } }]], ["follows", [{ follows: { route: "forge", summited: false, total: 12, target: 40, group: 3, proposedBy: ME } }]], ["follows", [{ follows: { route: "forge", total: 1, target: 40, group: 3, proposedBy: null } }]], ["follows", [{}]],
  ["itinerary", [{ route: "marees", pace: "douce", days: 14 }]],
];
const TABLES = ["ROUTES", "PACES", "FAMILIES", "RELAY", "RELAY_MESSAGES", "SUITE", "SUITE_MESSAGES", "LEAVE", "RULE", "DAYS"];
/** What is not a sentence: identifiers and states, the same whatever the language. */
const CODES = new Set(["id", "status", "action", "kind", "at", "can", "route", "pace", "step", "startedId", "expiresAt"]);
const FRENCH = /[«»·]|\b(le|la|les|un|une|et|ou|sur|avec|pour|tu|ta|ton|tes|est|par|semaine|jours|membre|cordée|longueurs?|relais)\b|undefined|NaN|\$\{/i;
function leaves(v: unknown, at = "", key = ""): [string, string, string][] {
  if (typeof v === "string") return [[at, key, v]];
  return v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => leaves(x, `${at}.${k}`, k)) : [[at, "code", String(v)]];
}
afterEach(() => setLocaleForTests("fr"));

test("in French, every word is the website's, to the letter", () => {
  setLocaleForTests("fr");
  for (const [name, args] of CALLS) expect([name, app[name](...args)]).toEqual([name, site[name](...args)]);
  for (const k of TABLES) expect(app[k]).toEqual(site[k]);
});

test.each(["en", "de"] as const)("in %s, the same facts, not one sentence left in French, and names untouched", (lang) => {
  setLocaleForTests(lang);
  const all = [...CALLS.map(([name, args]) => [name, app[name](...args), site[name](...args)] as const), ...TABLES.map((k) => [k, app[k], site[k]] as const)];
  const faults: string[] = [];
  for (const [name, mine, theirs] of all) {
    const a = leaves(mine), b = leaves(theirs);
    expect([name, a.map((x) => x[0])]).toEqual([name, b.map((x) => x[0])]);
    a.forEach(([at, key, text], i) => {
      const fr = b[i]![2];
      if (key === "code" || CODES.has(key) || fr === "" || (key === "name" && at.startsWith(".choices") && fr === "Sam")) { if (text !== fr) faults.push(`${name}${at} : ${text}`); return; }
      if (FRENCH.test(text) || (text === fr && !/^(Endurance|Technique)$/i.test(text))) faults.push(`${name}${at} : ${text}`);
      if (fr.includes("Léa") !== text.includes("Léa")) faults.push(`${name}${at} loses a name : ${text}`);
      for (const n of fr.match(/\d+/g) ?? []) if (!text.includes(n)) faults.push(`${name}${at} loses ${n} : ${text}`);
    });
  }
  expect(faults).toEqual([]);
});

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
test.each([["en", "The Tidal Pass", "Easy", "Member of the rope team"], ["de", "Die Gezeitenpassage", "Ruhig", "Mitglied der Seilschaft"]] as const)("in %s, the page of a cordée has no French left", async (lang, route, pace, somebody) => {
  setLocaleForTests(lang);
  const c = { id: "k", title: "La passe des Marées", route: "marees", pace: "douce", days: 14, startsAt: "2026-11-01T08:00:00Z", endsAt: "2026-11-15T08:00:00Z", status: "ended", myStatus: "joined", mine: true, share: 10, target: 40, total: 12, percent: 30, camps: 1, families: ["endurance"], variety: 0, joined: 2,
    me: { counted: 3, strand: false }, members: [{ id: "owner-a", name: "Moi", status: "joined", me: true, pitches: 3 }, { id: "u-lea", name: "Léa", status: "joined", me: false, pitches: 9 }, { id: null, name: "Membre de la cordée", status: "joined", me: false }],
    relay: null, follows: null, story: [{ kind: "formed", at: "2026-11-01T08:00:00Z", members: 3 }], ...suite({ proposals: [prop({})] }) };
  mockRpc.mockImplementation((name: string) => { const result = Promise.resolve({ data: name === "titan_feature_flags_v1" ? { flags: { "screens.cordee": true, "screens.cordee_suite": true } } : name === "titan_cordees_v1" ? { cordees: [c], titles: [] } : null, error: null }); return { setHeader: () => result, then: (yes: (v: unknown) => unknown) => result.then(yes) }; });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(<SafeAreaProvider initialMetrics={metrics}><QueryClientProvider client={client}><ToastProvider><Alone screen={CordeeScreen as never} params={{ id: "k" }} /></ToastProvider></QueryClientProvider></SafeAreaProvider>);
  await screen.findByTestId("cordee-k", undefined, { timeout: 5000 });
  const read = () => { const out: string[] = []; const walk = (n: any) => { if (typeof n === "string") out.push(n); else if (Array.isArray(n)) n.forEach(walk); else if (n?.children) walk(n.children); }; walk(screen.toJSON()); return out; };
  expect(read().filter((x) => FRENCH.test(x))).toEqual([]);
  expect(read()).toContain(somebody);
  await fireEvent.press(screen.getByTestId("cordee-suite-propose-k"));
  await waitFor(() => expect(read()).toContain(pace));
  expect(read()).toContain(route);
  expect(read().filter((x) => FRENCH.test(x))).toEqual([]);
  client.clear();
});
