/* After-session advertising from the result screen: counted only when confirmed, shown only when ready and every ceiling allows,
   never delaying the user, recorded so the next one respects the gap. SDK, storage and rights are faked. */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Pressable, Text } from "react-native";
import { declaredAdult, declaredTeen, undeclared, visitor } from "../test-fixtures/accords";

process.env.EXPO_PUBLIC_TITAN_ADS = "1";
process.env.EXPO_PUBLIC_TITAN_BILLING = "1";
// eslint-disable-next-line @typescript-eslint/no-require-imports
require("react-native").Platform.OS = "android";

const mockStorage = { failWrites: false };
const mockDisk = new Map<string, unknown>();
const mockIdentity = { owner: "owner-a" };
const mockRights = { is_elite: false };
const mockAds = { phase: "ready", canRequestAds: true, privacyOptions: false };
const mockInter = { prepare: jest.fn(), ready: true, pending: true, show: jest.fn(async () => true) };
const mockFlags: Record<string, boolean> = {};
jest.mock("../src/data/auth", () => ({ useOwner: () => mockIdentity.owner }));
jest.mock("../src/data/flags", () => ({ useServerFlag: (key: string, enabled = true) => enabled && mockFlags[key] === true }));
jest.mock("../src/data/hooks", () => ({ useProfile: () => ({ data: mockRights }) }));
jest.mock("../src/data/drafts", () => ({ useDrafts: () => ({ ready: true, timer: { elapsed: 0, started: null } }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true }));
jest.mock("../src/lib/gpsNative", () => ({ recorder: { load: async () => null, subscribe: () => () => undefined } }));
jest.mock("../src/lib/storage", () => ({
  ownerKey: (s: string, o: string) => `${s}:${o}`,
  readJSON: async (k: string, d: unknown) => (mockDisk.has(k) ? JSON.parse(JSON.stringify(mockDisk.get(k))) : d),
  writeJSON: async (k: string, v: unknown) => { if (mockStorage.failWrites) throw new Error("disk full"); mockDisk.set(k, JSON.parse(JSON.stringify(v))); },
}));
jest.mock("../src/ads/sdk", () => ({
  adsManager: { subscribe: () => () => undefined, get: () => mockAds, start: () => Promise.resolve() },
  sessionInterstitial: { prepare: () => mockInter.prepare(), isReady: () => mockInter.ready, isPending: () => mockInter.pending, show: () => mockInter.show() },
}));

/* eslint-disable @typescript-eslint/no-require-imports */
const { useSessionInterstitial } = require("../src/ads/useSessionInterstitial");
const { houseScreen } = require("../src/ads/house");
/* eslint-enable @typescript-eslint/no-require-imports */

function Probe({ id, confirmed = true, countable = true, celebrate = false, onResult }: { id: string; confirmed?: boolean; countable?: boolean; celebrate?: boolean; onResult: (v: boolean) => void }) {
  const go = useSessionInterstitial(id, confirmed, countable);
  return (
    <Pressable testID="done" onPress={() => go({ celebrate }).then(onResult)}>
      <Text>Terminer</Text>
    </Pressable>
  );
}
const state = () => mockDisk.get("ads:owner-a") as { sessions: number; today: number; lastShownSession: number } | undefined;
async function finishSession(id: string, over: Partial<{ confirmed: boolean; countable: boolean; celebrate: boolean }> = {}) {
  const results: boolean[] = [];
  const view = render(<Probe id={id} {...over} onResult={(v) => results.push(v)} />);
  await act(async () => {});
  await act(async () => void fireEvent.press(screen.getByTestId("done")));
  await waitFor(() => expect(results.length).toBe(1));
  view.unmount();
  return results[0];
}

const mockOurs = jest.fn();
houseScreen.mount(mockOurs);
beforeEach(() => {
  mockOurs.mockClear();
  mockInter.pending = true;
  declaredAdult("owner-a");
  for (const k of Object.keys(mockFlags)) delete mockFlags[k];
  Object.assign(mockFlags, { "ads.android": true, "ads.android.interstitial": true });
  mockDisk.clear();
  mockStorage.failWrites = false;
  mockIdentity.owner = "owner-a";
  Object.assign(mockRights, { is_elite: false });
  Object.assign(mockAds, { phase: "ready", canRequestAds: true });
  mockInter.ready = true;
  mockInter.prepare.mockClear();
  mockInter.show.mockReset().mockResolvedValue(true);
});

test("the first sessions are discovery: counted, nothing shown, nothing preloaded", async () => {
  for (const id of ["s1", "s2"]) expect(await finishSession(id)).toBe(false);
  expect(state()?.sessions).toBe(2);
  expect(mockInter.show).not.toHaveBeenCalled();
  expect(mockInter.prepare).not.toHaveBeenCalled();
});

test("from the fifth session: preloaded in the background, shown at Terminer, then not again for five sessions", async () => {
  for (const id of ["s1", "s2", "s3", "s4"]) await finishSession(id);
  expect(await finishSession("s5")).toBe(true);
  expect(mockInter.prepare).toHaveBeenCalled();
  expect(state()).toMatchObject({ sessions: 5, today: 1, lastShownSession: 5 });
  for (const id of ["s6", "s7", "s8", "s9"]) expect(await finishSession(id)).toBe(false);
  expect(mockInter.show).toHaveBeenCalledTimes(1);
});

test("a session reported twice (re-render, reopened result) counts once", async () => {
  await finishSession("same");
  await finishSession("same");
  expect(state()?.sessions).toBe(1);
});

test("not confirmed (queued/failed save) or historical: not counted and never shown", async () => {
  for (const id of ["a", "b", "c"]) await finishSession(id);
  mockInter.show.mockClear();
  expect(await finishSession("q1", { confirmed: false })).toBe(false);
  expect(await finishSession("h1", { countable: false })).toBe(false);
  expect(state()?.sessions).toBe(3);
  expect(mockInter.show).not.toHaveBeenCalled();
});

test("Premium never sees one, and an ad that is not ready is skipped without waiting", async () => {
  Object.assign(mockRights, { is_elite: true });
  for (const id of ["a", "b", "c", "d"]) expect(await finishSession(id)).toBe(false);
  expect(mockInter.show).not.toHaveBeenCalled();
  Object.assign(mockRights, { is_elite: false });
  mockInter.ready = false;
  expect(await finishSession("e")).toBe(false);
  expect(mockInter.show).not.toHaveBeenCalled();
});

test("without consent no ad is requested", async () => {
  Object.assign(mockAds, { canRequestAds: false });
  for (const id of ["a", "b", "c", "d"]) expect(await finishSession(id)).toBe(false);
  expect(mockInter.prepare).not.toHaveBeenCalled();
});

test("a show that throws is swallowed: the user just leaves", async () => {
  for (const id of ["a", "b", "c", "d"]) await finishSession(id);
  mockInter.show.mockRejectedValueOnce(new Error("sdk"));
  expect(await finishSession("e")).toBe(false);
});

test("historical results cannot show an already prepared interstitial", async () => {
  mockInter.ready = false;
  for (const id of ["a", "b", "c", "d", "e"]) await finishSession(id);
  mockInter.ready = true;
  expect(await finishSession("historical", { countable: false })).toBe(false);
  expect(mockInter.show).not.toHaveBeenCalled();
});

test("changing account cannot reuse another account's eligible session state", async () => {
  mockInter.ready = false;
  for (const id of ["a", "b", "c", "d"]) await finishSession(id);
  const view = render(<Probe id="e" onResult={() => {}} />);
  await act(async () => {});
  mockIdentity.owner = "owner-b";
  mockInter.ready = true;
  const results: boolean[] = [];
  view.rerender(<Probe id="historical-b" countable={false} onResult={(v) => results.push(v)} />);
  await act(async () => void fireEvent.press(screen.getByTestId("done")));
  await waitFor(() => expect(results).toEqual([false]));
  expect(mockInter.show).not.toHaveBeenCalled();
});

test("two result screens count distinct confirmed sessions without losing a write", async () => {
  mockInter.ready = false;
  const first = render(<Probe id="concurrent-a" onResult={() => {}} />);
  const second = render(<Probe id="concurrent-b" onResult={() => {}} />);
  await act(async () => {});
  expect(state()?.sessions).toBe(2);
  first.unmount();
  second.unmount();
});

test("repeated finish presses cannot launch another ad while the first is pending", async () => {
  mockInter.ready = false;
  for (const id of ["a", "b", "c", "d"]) await finishSession(id);
  mockInter.ready = true;
  let close!: (shown: boolean) => void;
  mockInter.show.mockImplementationOnce(() => new Promise<boolean>((resolve) => { close = resolve; }));
  const results: boolean[] = [];
  render(<Probe id="e" onResult={(value) => results.push(value)} />);
  await act(async () => {});
  await act(async () => {
    fireEvent.press(screen.getByTestId("done"));
    fireEvent.press(screen.getByTestId("done"));
  });
  await act(async () => { fireEvent.press(screen.getByTestId("done")); });
  expect(mockInter.show).toHaveBeenCalledTimes(1);
  await act(async () => { close(true); });
  expect(state()?.today).toBe(1);
});

test("failed durable frequency writes suppress the ad", async () => {
  mockInter.ready = false;
  for (const id of ["a", "b", "c", "d"]) await finishSession(id);
  mockInter.ready = true;
  mockStorage.failWrites = true;
  expect(await finishSession("e")).toBe(false);
  expect(mockInter.show).not.toHaveBeenCalled();
});

test("server switch ads.android.interstitial closed (absent or false): sessions still counted, nothing preloaded or shown", async () => {
  delete mockFlags["ads.android.interstitial"];
  for (const id of ["a", "b", "c", "d", "e", "f"]) expect(await finishSession(id)).toBe(false);
  expect(state()?.sessions).toBe(6);
  expect(mockInter.prepare).not.toHaveBeenCalled();
  expect(mockInter.show).not.toHaveBeenCalled();
});

test("master switch ads.android closed: the interstitial switch alone opens nothing", async () => {
  mockFlags["ads.android"] = false;
  for (const id of ["a", "b", "c", "d", "e"]) expect(await finishSession(id)).toBe(false);
  expect(mockInter.show).not.toHaveBeenCalled();
});

test("a new record is celebrated, never followed by an interstitial; the next eligible session can show one", async () => {
  for (const id of ["a", "b", "c", "d"]) await finishSession(id);
  expect(await finishSession("record", { celebrate: true })).toBe(false);
  expect(mockInter.show).not.toHaveBeenCalled();
  expect(state()).toMatchObject({ sessions: 5, today: 0, lastShownSession: 0 });
  expect(await finishSession("next")).toBe(true);
});

test.each([["13 and 14", declaredTeen], ["an age not said", undeclared]])("%s: our screen at the fifth session, at the same pace, and nothing asked to Google", async (_who, hold) => {
  hold("owner-a");
  mockInter.pending = false;
  for (const id of ["s1", "s2", "s3", "s4"]) expect(await finishSession(id)).toBe(false);
  expect(await finishSession("s5", { celebrate: true })).toBe(false);
  expect(await finishSession("s6")).toBe(true);
  expect(mockOurs).toHaveBeenCalledTimes(1);
  expect(mockOurs).toHaveBeenCalledWith("owner-a");
  expect(state()).toMatchObject({ sessions: 6, today: 1, lastShownSession: 6 });
  for (const id of ["s7", "s8", "s9", "s10"]) expect(await finishSession(id)).toBe(false);
  expect(mockInter.prepare).not.toHaveBeenCalled();
  expect(mockInter.show).not.toHaveBeenCalled();
});

test("15 or more: our screen only when Google has none, never beside the one of Google nor in place of an ad on its way", async () => {
  for (const id of ["a", "b", "c", "d"]) await finishSession(id);
  mockInter.ready = false;
  expect(await finishSession("e")).toBe(false); // still loading
  mockInter.pending = false;
  expect(await finishSession("f")).toBe(true); // no fill
  expect(mockOurs).toHaveBeenCalledTimes(1);
  mockOurs.mockClear();
  mockDisk.clear();
  mockInter.ready = true;
  for (const id of ["a", "b", "c", "d"]) await finishSession(id);
  expect(await finishSession("e")).toBe(true);
  expect(mockInter.show).toHaveBeenCalledTimes(1);
  expect(mockOurs).not.toHaveBeenCalled();
});

test("our screen never comes for TITAN+, a visitor without an account, or with the switches closed", async () => {
  mockInter.pending = false; mockInter.ready = false;
  const five = async () => { mockDisk.clear(); for (const id of ["a", "b", "c", "d", "e", "f"]) expect(await finishSession(id)).toBe(false); };
  declaredTeen("owner-a"); Object.assign(mockRights, { is_elite: true }); await five();
  Object.assign(mockRights, { is_elite: false }); visitor("owner-a"); await five();
  declaredTeen("owner-a"); mockFlags["ads.android.interstitial"] = false; await five();
  expect(mockOurs).not.toHaveBeenCalled();
});
