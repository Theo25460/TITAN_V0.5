/* The phone's own step counter (V12-01 "nos propres pas"): TITAN reads the hardware step sensor through its own small native module,
   with no Health Connect, no Google Fit and no account involved. On Android the module only answers "what is the cumulative total
   since boot" (once, or as a stream while the app is open); the bookkeeping per day lives in stepLedger.ts.
   E5 — iPhone: the same module reads Core Motion (CMPedometer, no HealthKit), which answers exact counts per local day for the last
   days iOS keeps; those arrive as `DayTotals` and replace the day's number instead of being added.
   Everything here is injectable so tests (and the web preview) run with a fake sensor. */
import { requireOptionalNativeModule } from "expo";
import { PermissionsAndroid, Platform } from "react-native";
import { localDay } from "./steps";
import type { DayTotals, Reading } from "./stepLedger";

/** What the counter reports: a cumulative total (Android) or exact counts per local day (iPhone). */
export type PedometerUpdate = Reading | DayTotals;

export type PedometerNative = {
  isAvailable(): boolean;
  bootEpochMs(): number;
  readTotalAsync(timeoutMs: number): Promise<number>;
  addListener(event: "onStep", cb: (e: { total: number; at: number }) => void): { remove(): void };
};

export type PermissionState = "granted" | "denied" | "blocked";
export type PedometerPermissions = { check(): Promise<boolean>; request(): Promise<PermissionState> };

/** Android 10+ asks for "physical activity"; before that the step counter needs no permission. */
export const androidPermissions: PedometerPermissions = {
  async check() {
    if (Platform.OS !== "android" || Number(Platform.Version) < 29) return true;
    return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION);
  },
  async request() {
    if (Platform.OS !== "android" || Number(Platform.Version) < 29) return "granted";
    // No rationale object: its text would be shown in a system dialog. TITAN explains in its own dialog BEFORE this call (permissionCopy).
    const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION);
    return r === PermissionsAndroid.RESULTS.GRANTED ? "granted" : r === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ? "blocked" : "denied";
  },
};

export function createPedometer(native: PedometerNative | null, permissions: PedometerPermissions = androidPermissions) {
  const supported = () => {
    try {
      return !!native && native.isAvailable();
    } catch {
      return false;
    }
  };
  return {
    supported,
    permission: () => permissions.check().catch(() => false),
    request: () => permissions.request().catch((): PermissionState => "denied"),
    /** One reading of the cumulative total, or null when the sensor does not answer (no number is invented). */
    async read(timeoutMs = 2500): Promise<Reading | null> {
      if (!native || !supported()) return null;
      try {
        const total = await native.readTotalAsync(timeoutMs);
        return Number.isFinite(total) ? { total, boot: native.bootEpochMs(), at: Date.now() } : null;
      } catch {
        return null;
      }
    },
    /** Streams readings while the caller is subscribed (the app being open); returns the unsubscribe function. */
    watch(onReading: (r: Reading) => void): () => void {
      if (!native || !supported()) return () => {};
      const sub = native.addListener("onStep", (e) => {
        if (Number.isFinite(e.total)) onReading({ total: e.total, boot: native.bootEpochMs(), at: Number.isFinite(e.at) ? e.at : Date.now() });
      });
      return () => sub.remove();
    },
  };
}

export type Pedometer = {
  supported(): boolean;
  permission(): Promise<boolean>;
  request(): Promise<PermissionState>;
  read(timeoutMs?: number): Promise<PedometerUpdate | null>;
  watch(onUpdate: (u: PedometerUpdate) => void): () => void;
};

/** iPhone module (modules/titan-pedometer/ios): Core Motion, per local day. */
export type PedometerNativeIos = {
  isAvailable(): boolean;
  authorizationStatus(): string;
  requestPermissionAsync(): Promise<string>;
  readDaysAsync(days: number): Promise<{ start: number; steps: number }[]>;
  addListener(event: "onSteps", cb: (e: { start: number; steps: number; at: number }) => void): { remove(): void };
};

/** Days asked to iOS on each opening: what it keeps (about a week), so a few days with TITAN closed are recovered exactly. */
export const IOS_DAYS = 7;

/** iOS asks once; after a refusal only Réglages › TITAN can change it, so any refusal is "blocked" (TITAN then says where). */
export const iosPermissions = (native: PedometerNativeIos | null): PedometerPermissions => ({
  async check() {
    return !!native && native.authorizationStatus() === "authorized";
  },
  async request() {
    if (!native) return "denied";
    const s = native.authorizationStatus() === "notDetermined" ? await native.requestPermissionAsync() : native.authorizationStatus();
    return s === "authorized" ? "granted" : "blocked";
  },
});

const dayRows = (rows: { start: number; steps: number }[]) =>
  rows.filter((r) => Number.isFinite(r.start) && Number.isFinite(r.steps) && r.steps >= 0).map((r) => ({ day: localDay(new Date(r.start)), steps: r.steps }));

export function createIosPedometer(native: PedometerNativeIos | null, permissions: PedometerPermissions = iosPermissions(native)): Pedometer {
  const supported = () => {
    try {
      return !!native && native.isAvailable();
    } catch {
      return false;
    }
  };
  return {
    supported,
    permission: () => permissions.check().catch(() => false),
    request: () => permissions.request().catch((): PermissionState => "denied"),
    /** The last days' counts, or null when iOS does not answer (refused, revoked, unavailable): no number is invented. */
    async read(): Promise<DayTotals | null> {
      if (!native || !supported()) return null;
      try {
        const days = dayRows(await native.readDaysAsync(IOS_DAYS));
        return days.length ? { days, at: Date.now() } : null;
      } catch {
        return null;
      }
    },
    /** Today's count, streamed while the caller is subscribed (the app being open). */
    watch(onUpdate: (u: PedometerUpdate) => void): () => void {
      if (!native || !supported()) return () => {};
      const sub = native.addListener("onSteps", (e) => {
        const days = dayRows([e]);
        if (days.length) onUpdate({ days, at: Number.isFinite(e.at) ? e.at : Date.now() });
      });
      return () => sub.remove();
    },
  };
}

let instance: Pedometer | null = null;
export function pedometer(): Pedometer {
  if (!instance) {
    if (Platform.OS === "ios") instance = createIosPedometer(requireOptionalNativeModule("TitanPedometer") as PedometerNativeIos | null);
    else instance = createPedometer(Platform.OS === "android" ? (requireOptionalNativeModule("TitanPedometer") as PedometerNative | null) : null);
  }
  return instance;
}
export const _setPedometerForTests = (p: Pedometer | null) => {
  instance = p;
};
