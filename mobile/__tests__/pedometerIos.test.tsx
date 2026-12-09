import { act, renderHook, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState } from "react-native";
import { _resetPedometerStoreForTests, usePedometer } from "../src/data/pedometer";
import { _setPedometerForTests, createIosPedometer, iosPermissions, IOS_DAYS, type PedometerNativeIos } from "../src/lib/pedometer";
import { applyDayTotals, emptyLedger, MAX_DAY, partialFirstDay, todaySteps } from "../src/lib/stepLedger";
import { localDay } from "../src/lib/steps";

/* E5 — iPhone step counter (Core Motion, modules/titan-pedometer/ios): exact counts per local day that replace, never add. */

let mockOwner = "owner-a";
jest.mock("../src/data/auth", () => ({ useOwner: () => mockOwner }));

const midnight = (daysAgo: number) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return d.getTime();
};
const key = (daysAgo: number) => localDay(new Date(midnight(daysAgo)));

/** A fake Core Motion: `history[n]` is the count of the day n days ago (0 = today); `status` is iOS's authorisation. */
function fakeMotion(history: number[], status = "notDetermined") {
  const listeners = new Set<(e: { start: number; steps: number; at: number }) => void>();
  const state = { status, history: [...history], askedDays: 0 };
  const native: PedometerNativeIos = {
    isAvailable: () => true,
    authorizationStatus: () => state.status,
    requestPermissionAsync: jest.fn(async () => {
      if (state.status === "notDetermined") state.status = "authorized";
      return state.status;
    }),
    readDaysAsync: async (days) => {
      state.askedDays = days;
      if (state.status !== "authorized") throw new Error("ERR_NOT_AUTHORIZED");
      return state.history.slice(0, days).map((steps, i) => ({ start: midnight(i), steps })).reverse();
    },
    addListener: (_e, cb) => {
      listeners.add(cb);
      return { remove: () => listeners.delete(cb) };
    },
  };
  const walk = (n: number) => {
    state.history[0] = (state.history[0] ?? 0) + n;
    listeners.forEach((l) => l({ start: midnight(0), steps: state.history[0]!, at: Date.now() }));
  };
  return { native, state, listeners, walk };
}

describe("iPhone day totals (stepLedger.applyDayTotals)", () => {
  test("a day's count is replaced, never added: the same answer twice changes nothing", () => {
    const at = Date.now();
    const once = applyDayTotals(emptyLedger(), { days: [{ day: key(0), steps: 4200 }], at });
    const twice = applyDayTotals(once, { days: [{ day: key(0), steps: 4200 }], at: at + 1000 });
    expect(twice.days[key(0)]).toBe(4200);
    expect(todaySteps(twice, at)).toBe(4200);
    // The whole day is iOS's own measure: it is "your steps today", not "counted since 14:12".
    expect(partialFirstDay(twice, at)).toBe(false);
  });

  test("days before the counter was switched on for this account are not imported; a later gap is recovered exactly", () => {
    const at = Date.now();
    const first = applyDayTotals(emptyLedger(), { days: [{ day: key(2), steps: 9000 }, { day: key(1), steps: 8000 }, { day: key(0), steps: 100 }], at });
    expect(first.days[key(2)]).toBeUndefined();
    expect(first.days[key(1)]).toBeUndefined();
    expect(first.days[key(0)]).toBe(100);
    // Three days later (simulated by moving "first" back), the days with TITAN closed come back as iOS measured them, not as estimates.
    const earlier = { ...first, firstAt: midnight(3) };
    const later = applyDayTotals(earlier, { days: [{ day: key(2), steps: 9000 }, { day: key(1), steps: 8000 }, { day: key(0), steps: 300 }], at });
    expect([later.days[key(2)], later.days[key(1)], later.days[key(0)]]).toEqual([9000, 8000, 300]);
    expect(later.est).toEqual({});
  });

  test("malformed, negative or absurd answers are ignored or capped; a day iOS does not answer is not set to zero", () => {
    const at = Date.now();
    const l = applyDayTotals(emptyLedger(), { days: [{ day: "nope", steps: 5 }, { day: key(0), steps: -3 }, { day: key(0), steps: NaN }], at });
    expect(l.days[key(0)]).toBeUndefined();
    expect(applyDayTotals(emptyLedger(), { days: [{ day: key(0), steps: 1e9 }], at }).days[key(0)]).toBe(MAX_DAY);
    expect(applyDayTotals(emptyLedger(), { days: [], at: NaN })).toEqual(emptyLedger());
  });
});

describe("iPhone pedometer adapter", () => {
  test("iOS asks once; a refusal is 'blocked' (only Réglages can change it), never asked again", async () => {
    const m = fakeMotion([10]);
    const perms = iosPermissions(m.native);
    expect(await perms.check()).toBe(false);
    expect(await perms.request()).toBe("granted");
    expect(await perms.check()).toBe(true);
    const refused = fakeMotion([10], "denied");
    expect(await iosPermissions(refused.native).request()).toBe("blocked");
    expect(refused.native.requestPermissionAsync).not.toHaveBeenCalled();
    expect(await iosPermissions(null).request()).toBe("denied");
  });

  test("reading asks iOS for the last week, and gives nothing (not a zero) when access is missing", async () => {
    const m = fakeMotion([50, 60], "authorized");
    const p = createIosPedometer(m.native);
    const r = await p.read();
    expect(m.state.askedDays).toBe(IOS_DAYS);
    expect(r && "days" in r ? r.days : null).toEqual([{ day: key(1), steps: 60 }, { day: key(0), steps: 50 }]);
    m.state.status = "denied";
    expect(await p.read()).toBeNull();
    expect(await createIosPedometer(null).read()).toBeNull();
  });
});

describe("iPhone pedometer in the store", () => {
  let onApp: ((s: string) => void) | null = null;
  beforeEach(async () => {
    _resetPedometerStoreForTests();
    await AsyncStorage.clear();
    mockOwner = "owner-a";
    jest.spyOn(AppState, "addEventListener").mockImplementation(((_: string, l: (s: string) => void) => {
      onApp = l;
      return { remove: () => { onApp = null; } };
    }) as never);
  });
  afterEach(() => jest.restoreAllMocks());

  test("switched on: today's count shows at once, moves with the stream, and a re-read never doubles it", async () => {
    const m = fakeMotion([1200, 7000]);
    _setPedometerForTests(createIosPedometer(m.native));
    const { result } = renderHook(() => usePedometer());
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(m.native.requestPermissionAsync).not.toHaveBeenCalled();
    await act(async () => { await result.current.enable(); });
    await waitFor(() => expect(result.current.ledger.days[key(0)]).toBe(1200));
    expect(result.current.ledger.days[key(1)]).toBeUndefined();
    await waitFor(() => expect(m.listeners.size).toBe(1));
    act(() => m.walk(30));
    expect(result.current.ledger.days[key(0)]).toBe(1230);
    // Back in front: the read answers the same total again; it replaces, so the number stays 1 230.
    await act(async () => { onApp?.("background"); onApp?.("active"); });
    await waitFor(() => expect(m.listeners.size).toBe(1));
    expect(result.current.ledger.days[key(0)]).toBe(1230);
  });

  test("access withdrawn in Réglages while TITAN was in the background: counting stops and the screen can say where to fix it", async () => {
    const m = fakeMotion([500]);
    _setPedometerForTests(createIosPedometer(m.native));
    const { result } = renderHook(() => usePedometer());
    await waitFor(() => expect(result.current.ready).toBe(true));
    await act(async () => { await result.current.enable(); });
    await waitFor(() => expect(m.listeners.size).toBe(1));
    await act(async () => { onApp?.("background"); });
    expect(m.listeners.size).toBe(0);
    m.state.status = "denied";
    await act(async () => { onApp?.("active"); });
    await waitFor(() => expect(result.current.permission).toBe("blocked"));
    expect(m.listeners.size).toBe(0);
    expect(result.current.ledger.days[key(0)]).toBe(500);
  });

  test("another account on the same iPhone starts empty and off", async () => {
    const m = fakeMotion([800], "authorized");
    _setPedometerForTests(createIosPedometer(m.native));
    const a = renderHook(() => usePedometer());
    await waitFor(() => expect(a.result.current.ready).toBe(true));
    await act(async () => { await a.result.current.enable(); });
    await waitFor(() => expect(a.result.current.ledger.days[key(0)]).toBe(800));
    a.unmount();
    _resetPedometerStoreForTests();
    mockOwner = "owner-b";
    const b = renderHook(() => usePedometer());
    await waitFor(() => expect(b.result.current.ready).toBe(true));
    expect(b.result.current.enabled).toBe(false);
    expect(b.result.current.ledger.firstAt).toBeNull();
  });
});
