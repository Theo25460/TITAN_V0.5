/* R7: no health value leaves the phone without an agreement recorded on the account; a new account says its age; no advertising without a
   declared age of 15 or more. The account and the network are simulated. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

const mockAccount = { id: "00000000-0000-4000-8000-000000000001", created_at: "2026-01-02T00:00:00Z", user_metadata: {} as Record<string, unknown> };
const mockNet = { up: true }, mockCompleted = { on: false };
const mockRpc = jest.fn(), mockUpdateUser = jest.fn(), mockSignOut = jest.fn();
jest.mock("../src/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { access_token: "synthetic", user: { ...mockAccount, user_metadata: { ...mockAccount.user_metadata } } } } }),
      updateUser: async ({ data }: { data: Record<string, unknown> }) => {
        mockUpdateUser(data);
        if (!mockNet.up) return { data: {}, error: { message: "Network request failed" } };
        Object.assign(mockAccount.user_metadata, data);
        return { data: { user: { ...mockAccount, user_metadata: { ...mockAccount.user_metadata } } }, error: null };
      },
    },
    rpc: (name: string, args: unknown) => { mockRpc(name, args); const r = Promise.resolve({ data: name === "titan_update_training_session" || (mockCompleted.on && name === "titan_complete_session_v1") ? { id: "l1", category: "run" } : [{ log_id: "l1" }], error: null }); return Object.assign(r, { setHeader: () => r }); },
  },
}));
jest.mock("../src/data/auth", () => ({ useAuth: () => ({ signOut: mockSignOut }), useOwner: () => mockAccount.id }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { accords, answerHealth, detailsToSend, holdAccount, loadAnswer } = require("../src/data/accords") as typeof import("../src/data/accords");
const { completeSession, submitSession, updateSession } = require("../src/data/api") as typeof import("../src/data/api");
const { Accords, Training } = require("../src/core") as typeof import("../src/core");
const { askHealth } = require("../src/lib/askHealth") as typeof import("../src/lib/askHealth");
const { DialogHost, resetDialogs } = require("../src/components/Dialog") as typeof import("../src/components/Dialog");
const { AgeScreen } = require("../src/screens/auth/AgeScreen") as typeof import("../src/screens/auth/AgeScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const ME = mockAccount.id;
const payload = () => ({ sport: "running", category: "run", val: 5, unit: "km", date: "2026-12-20T10:00:00Z", details: { client_event_id: "e1", extras: { avg_hr: 151, pain_after: 3, cadence: 170 } } }) as never;
const sent = () => (mockRpc.mock.calls.at(-1)![1] as { p_details: { extras?: Record<string, unknown> } }).p_details;
/** A button acts just after its dialog has left. */
const after = () => act(async () => { await new Promise((r) => setTimeout(r, 20)); });
const ADULT = { age_band: "15+" };
const start = (meta: Record<string, unknown> = {}, over: Record<string, unknown> = {}) => {
  mockAccount.user_metadata = { ...meta };
  holdAccount(null);
  holdAccount({ ...mockAccount, ...over });
};
beforeEach(async () => { await AsyncStorage.clear(); mockNet.up = true; mockRpc.mockClear(); mockUpdateUser.mockClear(); mockSignOut.mockClear(); resetDialogs(); start(); });

test("without an answer, the session leaves without its health values and nobody is asked in the background", async () => {
  await submitSession(ME, payload());
  expect(sent()).toEqual({ client_event_id: "e1", extras: { cadence: 170 } });
  expect(mockUpdateUser).not.toHaveBeenCalled();
});

test("the agreement is asked once, kept on the account with its date, then the session leaves whole", async () => {
  start(ADULT);
  render(<DialogHost />);
  const answer = askHealth();
  await act(async () => {});
  await act(async () => { fireEvent.press(await screen.findByText("J’accepte")); });
  expect(await answer).toBe(true);
  expect(mockUpdateUser).toHaveBeenCalledWith({ health_consent: { granted: true, at: expect.any(String), version: Accords.santeDe(mockAccount.user_metadata)!.version } });
  expect(await askHealth()).toBe(true);
  expect(screen.queryByText("J’accepte")).toBeNull();
  await submitSession(ME, payload());
  expect(sent().extras).toEqual({ avg_hr: 151, pain_after: 3, cadence: 170 });
});

test("no age: it is asked first, then the agreement; closing it writes nothing", async () => {
  render(<DialogHost />);
  let answer = askHealth();
  await act(async () => {});
  expect(screen.getByText("Indique d’abord ton âge")).toBeTruthy();
  await act(async () => { fireEvent.press(screen.UNSAFE_getByProps({ accessibilityLabel: "Fermer", accessibilityRole: "button" })); });
  expect(await answer).toBeNull();
  expect(mockUpdateUser).not.toHaveBeenCalled();
  answer = askHealth();
  await act(async () => {});
  await act(async () => { fireEvent.press(await screen.findByText("15 ans ou plus")); });
  await after();
  await act(async () => { fireEvent.press(await screen.findByText("J’accepte")); });
  expect(await answer).toBe(true);
  expect(mockUpdateUser.mock.calls.map(([d]) => Object.keys(d)[0])).toEqual(["age_band", "health_consent"]);
  expect(accords.get()).toMatchObject({ healthRight: "yes", canNote: true });
});

test("13 or 14: the agreement is never asked, nothing new is noted, and what was agreed before still leaves", async () => {
  render(<DialogHost />);
  const answer = askHealth();
  await act(async () => {});
  await act(async () => { fireEvent.press(await screen.findByText("13 ou 14 ans")); });
  await after();
  expect(await answer).toBe(false);
  expect(screen.getByText("Les données de santé se notent à partir de 15 ans.")).toBeTruthy();
  expect(screen.queryByText("J’accepte")).toBeNull();
  expect(mockAccount.user_metadata).not.toHaveProperty("health_consent");
  start({ age_band: "13-14", ...Accords.repondreSante(true) });
  expect(accords.get()).toMatchObject({ healthAgreed: true, healthRight: "no", canNote: false });
  await submitSession(ME, payload());
  expect(sent().extras).toEqual({ avg_hr: 151, pain_after: 3, cadence: 170 });
});

test("a refusal is kept with its date; closing the question writes nothing", async () => {
  start(ADULT);
  render(<DialogHost />);
  let answer = askHealth();
  await act(async () => {});
  await act(async () => { fireEvent.press(screen.UNSAFE_getByProps({ accessibilityLabel: "Fermer", accessibilityRole: "button" })); });
  expect(await answer).toBeNull();
  expect(mockUpdateUser).not.toHaveBeenCalled();
  answer = askHealth();
  await act(async () => {});
  await act(async () => { fireEvent.press(await screen.findByText("Je refuse")); });
  expect(await answer).toBe(false);
  expect(accords.get().health).toMatchObject({ granted: false });
  await submitSession(ME, payload());
  expect(sent().extras).toEqual({ cadence: 170 });
});

test("offline, the agreement waits on the phone and the session waits for the agreement", async () => {
  mockNet.up = false;
  await answerHealth(true);
  expect(accords.get().healthAgreed).toBe(true);
  const failure = await submitSession(ME, payload()).catch((e: unknown) => e);
  expect(Training.sendFailure(failure as Error)).toMatchObject({ refused: false, stop: true });
  expect(mockRpc).not.toHaveBeenCalled();
  // The application was closed meanwhile: the answer is read again from the phone.
  start();
  await loadAnswer(ME);
  expect(accords.get().healthAgreed).toBe(true);
  mockNet.up = true;
  await submitSession(ME, payload());
  expect(sent().extras).toHaveProperty("avg_hr", 151);
  expect(await AsyncStorage.getItem(`titan.accords.v1:${ME}`)).toBeNull();
});

test("an agreement taken back offline counts at once", async () => {
  start(Accords.repondreSante(true, Date.now() - 60_000));
  mockNet.up = false;
  await answerHealth(false);
  expect(Accords.porteSante(await detailsToSend(ME, mockAccount.user_metadata, { extras: { avg_hr: 140 } }))).toBe(false);
});

test("« Compléter la séance »: the call itself holds the heart rate back, whatever screen makes it", async () => {
  const log = { id: "l1", revision: 2 } as never, values = { distance: { value: 8.2, source: "fit" }, avg_hr: { value: 151, source: "fit" } } as never;
  const partis = () => (mockRpc.mock.calls.at(-1)![1] as { p_values: object }).p_values;
  mockCompleted.on = true;
  await completeSession(ME, log, values, "fit:1");
  expect(partis()).toEqual({ distance: { value: 8.2, source: "fit" } });
  mockRpc.mockClear();
  await expect(completeSession(ME, log, { avg_hr: { value: 151, source: "fit" } } as never, "fit:1")).rejects.toThrow("NOTHING_TO_COMPLETE");
  expect(mockRpc).not.toHaveBeenCalled();
  await answerHealth(true);
  await completeSession(ME, log, values, "fit:1");
  expect(partis()).toEqual(values);
});

test("a correction follows the same rule, and erasing a value needs no agreement", async () => {
  const log = { id: "l1", revision: 2 } as never;
  await updateSession(log, { note: "x", extras: { avg_hr: 140 } });
  expect(mockRpc).toHaveBeenLastCalledWith("titan_update_training_session", { p_id: "l1", p_revision: 2, p_patch: { note: "x" } });
  await updateSession(log, { extras: { avg_hr: null } });
  expect(mockRpc).toHaveBeenLastCalledWith("titan_update_training_session", { p_id: "l1", p_revision: 2, p_patch: { extras: { avg_hr: null } } });
});

test("the age: asked at once for a new account, later for an older one, and only 15 or more opens advertising", () => {
  expect(accords.get()).toMatchObject({ ageMissing: true, ageRequired: false, adsAge: false });
  start({}, { created_at: "2026-12-28T00:00:00Z" });
  expect(accords.get()).toMatchObject({ ageRequired: true, adsAge: false });
  start({}, { created_at: "2026-12-28T00:00:00Z", is_anonymous: true });
  expect(accords.get()).toMatchObject({ ageMissing: false, ageRequired: false, adsAge: false });
  start(Accords.declarerAge("13-14"));
  expect(accords.get()).toMatchObject({ age: "13-14", ageMissing: false, adsAge: false });
  start(Accords.declarerAge("15+"));
  expect(accords.get().adsAge).toBe(true);
  holdAccount(null);
  expect(accords.get()).toMatchObject({ owner: null, adsAge: false });
});

test("the age question has no header above it: it starts under the status bar", () => {
  start({}, { created_at: "2026-12-28T00:00:00Z" });
  render(<SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 780 }, insets: { top: 42, left: 0, right: 0, bottom: 24 } }}><AgeScreen /></SafeAreaProvider>);
  expect(StyleSheet.flatten(screen.getByTestId("age-screen").props.style).paddingTop).toBe(42);
});

test("a Google account: nothing is chosen beforehand, the age is saved with the accepted terms, and signing out stays possible", async () => {
  start({}, { created_at: "2026-12-28T00:00:00Z", app_metadata: { provider: "google" } });
  render(<SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 780 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}><AgeScreen /></SafeAreaProvider>);
  expect(screen.getByTestId("age-15+").props.accessibilityState.checked).toBe(false);
  expect(screen.getByTestId("age-13-14").props.accessibilityState.checked).toBe(false);
  await act(async () => { fireEvent.press(screen.getByTestId("age-save")); });
  expect(screen.getByText("Indique ton âge pour continuer.")).toBeTruthy();
  expect(mockUpdateUser).not.toHaveBeenCalled();
  fireEvent.press(screen.getByTestId("age-13-14"));
  await act(async () => { fireEvent.press(screen.getByTestId("age-save")); });
  await waitFor(() => expect(accords.get().ageRequired).toBe(false));
  expect(mockUpdateUser).toHaveBeenCalledWith(expect.objectContaining({ age_band: "13-14", age_declared_at: expect.any(String), terms_version: Accords.CONDITIONS_VERSION }));
  fireEvent.press(screen.getByTestId("age-sign-out"));
  expect(mockSignOut).toHaveBeenCalled();
});
