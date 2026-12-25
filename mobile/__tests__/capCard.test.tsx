/* E4.1 — B2-05, REPO-B2-04, E2 R-20: the optional heading after a confirmed session on Android, « Plus tard » kept by ACCOUNT
   (owner's decision 09/12/2026) through onboardingComplete, a field the server already keeps. */
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import type { TrainingLog } from "../src/core/types";

const mockSave = jest.fn();
let mockPrefs = { weeklyGoalSessions: 3, favoriteSports: ["yoga"], cadencePauses: [], schedule: {}, onboardedAt: "2026-12-01T08:00:00Z", notifications: {} };
jest.mock("../src/data/hooks", () => ({ ...jest.requireActual("../src/data/hooks"), usePrefs: () => mockPrefs, useSavePrefs: () => ({ mutateAsync: (...a: unknown[]) => mockSave(...a), isPending: false }) }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { CapCard, capOffered } = require("../src/components/CapCard");
const { ToastProvider } = require("../src/components/Toast");
const { SafeAreaProvider } = require("react-native-safe-area-context");
/* eslint-enable @typescript-eslint/no-require-imports */
const log = { id: "l1", sport: "running", syncStatus: "confirmed", date: "2026-12-09T08:00:00Z", val: 5, unit: "km" } as unknown as TrainingLog;
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const show = (user: Record<string, unknown>) => render(<SafeAreaProvider initialMetrics={metrics}><ToastProvider><CapCard log={log} logs={[log]} user={user} /></ToastProvider></SafeAreaProvider>);
beforeEach(() => { mockSave.mockReset().mockResolvedValue({}); });

test("offered only to an account that skipped the four steps and has not kept or put off a heading", () => {
  expect(capOffered({ onboardedAt: "2026-12-01T08:00:00Z" })).toBe(true);
  expect(capOffered({ onboardedAt: "2026-12-01T08:00:00Z", onboardingComplete: true })).toBe(false);
  expect(capOffered({ onboardingComplete: true })).toBe(false);
  expect(capOffered({})).toBe(false);
  expect(capOffered(null)).toBe(false);
  show({ onboardedAt: "x", onboardingComplete: true });
  expect(screen.queryByTestId("session-cap")).toBeNull();
});

test("« Garder ce cap » saves the sport first, the cadence and ends the offer for the account", async () => {
  show({ onboardedAt: "2026-12-01T08:00:00Z" });
  expect(screen.getByText("Un cap pour la suite ?")).toBeTruthy();
  fireEvent.press(screen.getByTestId("cap-days-4"));
  fireEvent.press(screen.getByTestId("cap-keep"));
  await waitFor(() => expect(mockSave).toHaveBeenCalledWith({ prefs: { favoriteSports: ["running", "yoga"], weeklyGoalSessions: 4, onboardingComplete: true } }));
  await waitFor(() => expect(screen.queryByTestId("session-cap")).toBeNull());
});

test("« Plus tard » saves nothing about the athlete but the end of the offer, on the account (not on this phone)", async () => {
  show({ onboardedAt: "2026-12-01T08:00:00Z" });
  fireEvent.press(screen.getByTestId("cap-later"));
  await waitFor(() => expect(mockSave).toHaveBeenCalledWith({ prefs: { onboardingComplete: true } }));
  await waitFor(() => expect(screen.queryByTestId("session-cap")).toBeNull());
});

test("a failed save keeps the card and says so", async () => {
  mockSave.mockRejectedValue(new Error("Network offline; preferences preserved"));
  show({ onboardedAt: "2026-12-01T08:00:00Z" });
  fireEvent.press(screen.getByTestId("cap-later"));
  await waitFor(() => expect(screen.getByText("Choix non enregistré")).toBeTruthy());
  expect(screen.getByTestId("session-cap")).toBeTruthy();
});

test("on a small phone each day is a target of 48 dp, in width too: a lone figure made it 39", () => {
  show({ onboardedAt: "2026-12-01T08:00:00Z" });
  for (let n = 1; n <= 7; n++) {
    const { minWidth, minHeight } = StyleSheet.flatten(screen.getByTestId(`cap-days-${n}`).props.style);
    expect([n, minWidth >= 48, minHeight >= 48]).toEqual([n, true, true]);
  }
});
