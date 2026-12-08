/* C2 — the free loop on iPhone, in every language: account → session → idempotent receipt → log → progression, with an
   interruption in the middle. The iPhone shares the Android/Web contract: same payload, same client_event_id, same
   server function; the language changes the display only, never the data. (Jest runs the iOS platform of jest-expo.) */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { Format, Sports } from "../src/core";
import { buildSession, freshDraft, toPayload } from "../src/core/session";
import { setLocaleForTests, t } from "../src/i18n";

const mockSubmit = jest.fn();
jest.mock("../src/data/api", () => ({
  submitSession: (owner: string, p: unknown) => mockSubmit(owner, p),
  assertOwner: async (owner: string) => ({ user: { id: owner } }),
}));
jest.mock("../src/lib/supabase", () => ({ supabase: {} }));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const queue = require("../src/data/queue") as typeof import("../src/data/queue");

const NOW = new Date("2026-12-07T18:30:00");
const ID = "c2c2c2c2-0000-4000-8000-000000000001";
const receipt = { log_id: "srv-1", xp: 320, credits: 32, credits_after: 532, xp_after: 820, level_after: 2, level_bonus: 0, leveled_up: 0, requested_xp: 320, requested_credits: 32, weekly_xp_remaining: 9000, weekly_credits_remaining: 900, server_version: "sport-effort-v300" };

function payloadIn(lang: "fr" | "en" | "de", distance: string) {
  setLocaleForTests(lang);
  const b = buildSession({ ...freshDraft("running", NOW), distance, durM: "55", rpe: 6 }, NOW);
  expect(b.errors).toEqual([]);
  return toPayload(b, "running", ID, "Europe/Paris", false, NOW.getTime());
}

afterEach(() => setLocaleForTests("fr"));
beforeEach(async () => {
  await AsyncStorage.clear();
  mockSubmit.mockReset();
  await queue.loadQueue("owner-ios");
});

test("the suite runs the iPhone platform", () => expect(Platform.OS).toBe("ios"));

test("the same session gives the same payload in French, English and German (ids, units, values, date)", () => {
  const fr = payloadIn("fr", "10,5");
  const en = payloadIn("en", "10.5");
  const de = payloadIn("de", "10,5");
  expect(en).toEqual(fr);
  expect(de).toEqual(fr);
  expect(fr).toMatchObject({ sport: "running", unit: "km", val: 10.5 });
  expect(fr.details).toMatchObject({ client_event_id: ID, schemaVersion: 2, duration: 55 });
});

test("interrupted on the way (app killed, then offline), the session is sent once with its receipt, then the log shows it", async () => {
  setLocaleForTests("de");
  const p = payloadIn("de", "10,5");
  await queue.enqueue("owner-ios", p);
  // The app is killed right after saving: the session is on the phone.
  await queue.loadQueue(null);
  await queue.loadQueue("owner-ios");
  expect(queue.queueSnapshot().items).toHaveLength(1);
  // Back in the tunnel: the network fails, nothing is lost.
  mockSubmit.mockRejectedValueOnce(new TypeError("Network request failed"));
  expect(await queue.flushQueue("owner-ios")).toMatchObject({ sent: 0, offline: true, remaining: 1 });
  // Killed again, then the connection comes back: the SAME payload (same client_event_id) is sent; the server answers
  // with its idempotent receipt even if the first attempt had reached it.
  await queue.loadQueue(null);
  await queue.loadQueue("owner-ios");
  mockSubmit.mockResolvedValue(receipt);
  const r = await queue.flushQueue("owner-ios");
  expect(r.sent).toBe(1);
  expect(r.receipts[ID]).toEqual(receipt);
  expect(mockSubmit).toHaveBeenLastCalledWith("owner-ios", p);
  expect(mockSubmit.mock.calls.every(([, sent]) => (sent as typeof p).details.client_event_id === ID)).toBe(true);
  // Nothing left to send: a later flush never sends it twice.
  expect(await queue.flushQueue("owner-ios")).toMatchObject({ sent: 0, remaining: 0 });
  expect(mockSubmit).toHaveBeenCalledTimes(2);
});

test("while waiting, the log shows the session as provisional, worded in the app language", async () => {
  await queue.enqueue("owner-ios", payloadIn("en", "10.5"));
  const [log] = queue.provisionalLogs(queue.queueSnapshot().items, new Set());
  expect(log.sport).toBe("running");
  setLocaleForTests("en");
  expect(`${Sports.label(log.sport)} · ${Format.distance(Number(log.val))}`).toBe(`${Sports.label("running")} · 10.5 km`);
  expect(t("common.sessions", { count: 1 })).toBe("1 session");
  setLocaleForTests("de");
  expect(Format.distance(Number(log.val))).toBe("10,5 km");
});
