/* E3 — the optional rewarded ad of the Atelier (iPhone). The app grants nothing: it shows the ad the athlete asked for, then reads
   what the SERVER recorded after Google's signed callback. Cancelled, completed, replayed, no fill, late callback; never for an
   account without ads, never without its server switch; the advertising clock restarts after a watched ad. */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppState } from "react-native";

process.env.EXPO_PUBLIC_TITAN_IOS_ADS = "test";
const OWNER = "00000000-0000-4000-8000-0000000000a1";
let mockContext: Record<string, unknown>;
let mockRewardedOn = true;
let mockStatus: Record<string, unknown> | Error;
const mockRpc = jest.fn();
type Fake = { listeners: Record<string, (() => void)[]>; load: jest.Mock; show: jest.Mock; unitId: string; userId: string };
const mockAds: Fake[] = [];
jest.mock("../src/data/auth", () => ({ useOwner: () => "00000000-0000-4000-8000-0000000000a1", useAuth: () => ({ owner: "00000000-0000-4000-8000-0000000000a1" }) }));
jest.mock("../src/ads/useAds", () => ({ useAdContext: () => mockContext, useAdsStart: () => undefined, useRewardedRemote: () => mockRewardedOn }));
const mockDire = jest.fn();
let mockVillage = false;
jest.mock("../src/data/village", () => ({ useVillageOuvert: () => mockVillage, relireVillage: async () => undefined }));
jest.mock("../src/ui/Message", () => ({ useMessage: () => mockDire }));
jest.mock("../src/data/api", () => ({ ownerRpc: (_o: string, name: string) => mockRpc(name) }));
jest.mock("../src/ads/sdk", () => ({
  adsManager: { get: () => ({ phase: "ready", teen: false }) },
  createRewarded: (unitId: string, userId: string) => {
    const ad: Fake = { listeners: { loaded: [], earned: [], closed: [], error: [] }, load: jest.fn(), show: jest.fn(async () => undefined), unitId, userId };
    mockAds.push(ad);
    const on = (k: string) => (l: () => void) => { ad.listeners[k]!.push(l); return () => undefined; };
    return { load: ad.load, show: ad.show, onLoaded: on("loaded"), onEarned: on("earned"), onClosed: on("closed"), onError: on("error") };
  },
}));

/* eslint-disable @typescript-eslint/no-require-imports */
const { RpgBonusCard } = require("../src/components/RpgBonusCard");
const { queryClient } = require("../src/data/queryClient");
const { IosAdsClock } = require("../src/ads/IosAdsClock");
const { iosCadence, cadenceConfig, createCadence } = require("../src/ads/iosCadence");
const { IOS_TEST_UNITS } = require("../src/ads/iosAdIds");
/* eslint-enable @typescript-eslint/no-require-imports */

const free = { enabled: true, interstitial: false, now: 0, premium: false, profileKnown: true, adsAge: true, consent: true, sdkReady: true, online: true, sessionActive: false, busy: false };
const status = (over: Record<string, unknown> = {}) => ({ today: 0, dailyMax: 3, left: 3, bonusCredits: 25, lastAt: null, lastCredits: null, lastOutcome: null, ...over });
const show = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><RpgBonusCard confirmTries={3} confirmEveryMs={5} /></QueryClientProvider>);
const fire = (k: string) => act(() => mockAds.at(-1)!.listeners[k]!.forEach((l) => l()));

beforeEach(() => {
  mockContext = { ...free };
  mockRewardedOn = true;
  mockStatus = status();
  mockAds.length = 0;
  mockVillage = false;
  mockDire.mockReset();
  queryClient.clear();
  mockRpc.mockReset();
  mockRpc.mockImplementation(async () => { if (mockStatus instanceof Error) throw mockStatus; return mockStatus; });
});

test("offered only to a free account that may see ads, behind its own switch, and only when the server can reward", async () => {
  for (const setup of [() => { mockRewardedOn = false; }, () => { mockContext = { ...free, premium: true }; }, () => { mockContext = { ...free, consent: false }; }, () => { mockContext = { ...free, sessionActive: true }; }, () => { mockStatus = new Error("PGRST202"); }]) {
    mockContext = { ...free }; mockRewardedOn = true; mockStatus = status();
    setup();
    const view = show();
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    expect(screen.queryByTestId("rpg-bonus-card")).toBeNull();
    expect(mockAds).toHaveLength(0);
    view.unmount();
  }
});

test("the card says what the bonus is and is not; nothing is loaded before the athlete asks", async () => {
  show();
  expect(await screen.findByText("Bonus RPG")).toBeTruthy();
  expect(screen.getByText(/25 crédits\. Aucun XP, aucun avantage sportif, aucun effet sur les classements\. Tu peux refuser sans rien perdre\./)).toBeTruthy();
  expect(screen.getByText("Bonus restants aujourd’hui : 3")).toBeTruthy();
  expect(mockAds).toHaveLength(0);
});

test("watched to the end: the app waits for the server, then announces exactly what the server recorded, and the ad clock restarts", async () => {
  const restarted = jest.spyOn(iosCadence, "rewardedCompleted");
  show();
  fireEvent.press(await screen.findByTestId("rpg-bonus-watch"));
  expect(mockAds).toHaveLength(1);
  expect(mockAds[0]).toMatchObject({ unitId: IOS_TEST_UNITS.rewarded, userId: OWNER });
  expect(mockAds[0]!.load).toHaveBeenCalledTimes(1);
  await fire("loaded");
  expect(mockAds[0]!.show).toHaveBeenCalledTimes(1);
  await fire("earned");
  expect(screen.queryByTestId("rpg-bonus-note")).toBeNull(); // the SDK event alone announces nothing
  mockStatus = status({ today: 1, left: 2, lastAt: "2026-12-08T21:00:00Z", lastCredits: 25, lastOutcome: "granted" });
  await fire("closed");
  expect((await screen.findByTestId("rpg-bonus-note")).props.children).toBe("Bonus RPG reçu : +25 crédits.");
  expect(restarted).toHaveBeenCalledTimes(1);
  expect(mockAds).toHaveLength(1); // never relaunched by itself
  restarted.mockRestore();
});

test("closed before the end, no ad available, late callback, weekly ceiling and daily limit are each said honestly", async () => {
  const run = async (events: string[], after?: Record<string, unknown>) => {
    const view = show();
    fireEvent.press(await screen.findByTestId("rpg-bonus-watch"));
    for (const e of events) { if (e === "closed" && after) mockStatus = after; await fire(e); }
    const note = (await screen.findByTestId("rpg-bonus-note")).props.children as string;
    view.unmount();
    mockStatus = status();
    return note;
  };
  const restarted = jest.spyOn(iosCadence, "rewardedCompleted");
  expect(await run(["loaded", "closed"])).toBe("Publicité fermée avant la fin : aucun bonus.");
  expect(await run(["error"])).toBe("Aucune publicité disponible pour le moment. Réessaie plus tard.");
  expect(restarted).not.toHaveBeenCalled(); // an ad that was not watched does not restart the clock
  expect(await run(["loaded", "earned", "closed"])).toBe("Publicité vue en entier. Ton bonus est en cours de validation : il arrivera dans quelques instants.");
  expect(await run(["loaded", "earned", "closed"], status({ today: 1, lastAt: "2026-12-08T21:05:00Z", lastCredits: 0, lastOutcome: "granted" }))).toMatch(/plafond de crédits de la semaine/);
  expect(await run(["loaded", "earned", "closed"], status({ today: 3, left: 0, lastAt: "2026-12-08T21:06:00Z", lastCredits: 0, lastOutcome: "daily_limit" }))).toBe("Tu as reçu tous tes bonus du jour. Reviens demain.");
  restarted.mockRestore();
});

test("no button once the day's bonuses are used; a double press starts one ad", async () => {
  mockStatus = status({ today: 3, left: 0 });
  const done = show();
  expect(await screen.findByTestId("rpg-bonus-done")).toBeTruthy();
  expect(screen.queryByTestId("rpg-bonus-watch")).toBeNull();
  done.unmount();
  mockStatus = status();
  show();
  const button = await screen.findByTestId("rpg-bonus-watch");
  fireEvent.press(button);
  fireEvent.press(button);
  await waitFor(() => expect(mockAds).toHaveLength(1));
});

test("the advertising clock only counts the foreground and starts a full window at app start and for another account", () => {
  let t = 0;
  const cadence = createCadence(cadenceConfig(), () => t);
  const handlers: ((s: string) => void)[] = [];
  const add = jest.spyOn(AppState, "addEventListener").mockImplementation(((_: string, h: (s: string) => void) => { handlers.push(h); return { remove: () => undefined }; }) as never);
  Object.defineProperty(AppState, "currentState", { value: "active", configurable: true });
  render(<IosAdsClock enabled cadence={cadence} />);
  t += 150_000;
  act(() => handlers.at(-1)!("background"));
  t += 3_600_000;
  act(() => handlers.at(-1)!("active"));
  expect(cadence.activeMs()).toBe(150_000);
  t += 60_000;
  expect(cadence.isEligible()).toBe(true);
  render(<IosAdsClock enabled={false} cadence={cadence} />); // a build without ads never touches the clock
  expect(cadence.isEligible()).toBe(true);
  add.mockRestore();
});

/* ---------- From the Monday of the coins (migration v2-44) ---------- */
const monday = (over: Record<string, unknown> = {}) => status({ dailyMax: 1, left: 1, bonusCredits: 12, coins: true, direct: false, ready: true, week: 25, ...over });

test("from the Monday, a free account is offered one ad a day for twelve coins; taken, the card says so once, then never again that day", async () => {
  mockVillage = true;
  mockStatus = monday();
  const view = show();
  expect(await screen.findByText("Les pièces du jour")).toBeTruthy();
  expect(screen.getByText("12 pièces une fois par jour, après une pub. C’est au choix.")).toBeTruthy();
  expect(screen.queryByText(/restants|crédits/)).toBeNull();
  fireEvent.press(screen.getByTestId("rpg-bonus-watch"));
  await fire("loaded");
  await fire("earned");
  mockStatus = monday({ today: 1, left: 0, ready: false, lastAt: "2027-01-05T18:00:00Z", lastCredits: 12, lastOutcome: "granted" });
  await fire("closed");
  expect((await screen.findByTestId("rpg-bonus-note")).props.children).toBe("12 pièces de plus.");
  expect(screen.queryByTestId("rpg-bonus-watch")).toBeNull();
  view.unmount();
  show();
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
  expect(screen.queryByTestId("rpg-bonus-card")).toBeNull();
  expect(screen.queryByText(/demain/i)).toBeNull();
});

test("TITAN+ takes the same twelve coins without an ad; the server decides, and a day already taken shows nothing", async () => {
  mockVillage = true;
  mockContext = { ...free, premium: true };
  mockStatus = monday({ direct: true });
  mockRpc.mockImplementation(async (name: string) => {
    if (name !== "titan_day_coins_claim_v1") return mockStatus;
    mockStatus = monday({ direct: true, ready: false, left: 0 });
    return { coins: 12, balance: 112, day: "2027-01-05" };
  });
  show();
  const button = await screen.findByTestId("day-coins-take");
  expect(screen.getByText("12 pièces une fois par jour, sans pub avec TITAN+.")).toBeTruthy();
  await act(async () => { fireEvent.press(button); fireEvent.press(button); });
  expect(mockRpc.mock.calls.filter(([n]) => n === "titan_day_coins_claim_v1")).toHaveLength(1);
  expect(mockDire).toHaveBeenCalledWith({ text: "12 pièces de plus." });
  expect(mockAds).toHaveLength(0);
  await waitFor(async () => { await queryClient.invalidateQueries(); expect(screen.queryByTestId("rpg-bonus-card")).toBeNull(); });
});

test("a refusal of the server is said, and the button stays", async () => {
  mockVillage = true;
  mockStatus = monday({ direct: true });
  mockRpc.mockImplementation(async (name: string) => { if (name === "titan_day_coins_claim_v1") throw new Error("PLUS_REQUIRED"); return mockStatus; });
  show();
  await act(async () => { fireEvent.press(await screen.findByTestId("day-coins-take")); });
  expect(mockDire).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId("day-coins-take")).toBeTruthy();
});
