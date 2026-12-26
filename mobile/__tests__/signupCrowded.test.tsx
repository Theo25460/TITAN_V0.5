/* Sign-up when the confirmation e-mails no longer leave (audit 05, F2): the real wait, and two ways in on the same screen. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { setLocaleForTests, t } from "../src/i18n";
import { toAppError } from "../src/lib/errors";

jest.setTimeout(60000);
const mockSignUp = jest.fn();
const mockAnonymous = jest.fn(async () => ({ error: null as null | { message: string } }));
let mockGoogle = false, mockOpen = true;
jest.mock("../src/lib/supabase", () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), signUp: (...a: unknown[]) => mockSignUp(...a), signInAnonymously: () => mockAnonymous(), startAutoRefresh() {}, stopAutoRefresh() {} } },
}));
jest.mock("../src/lib/googleAuth", () => ({ ...jest.requireActual("../src/lib/googleAuth"), googleOffered: () => mockGoogle }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), fetchPublicFlags: async () => ({ "auth.anonymous": mockOpen }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => true }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { AuthProvider } = require("../src/data/auth");
const { SignupScreen } = require("../src/screens/auth/SignupScreen");
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { QueryClient, QueryClientProvider } = require("@tanstack/react-query");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn(), setOptions: jest.fn() };
const LIMIT = { message: "email rate limit exceeded", status: 429, code: "over_email_send_rate_limit" };
const REFUSED = { message: "Error sending confirmation email", status: 500, code: "unexpected_failure" };

async function submit(error: object) {
  mockSignUp.mockResolvedValue({ data: {}, error });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SafeAreaProvider initialMetrics={metrics}>
        <ToastProvider><AuthProvider><SignupScreen navigation={nav} route={{ key: "k", name: "Signup" }} /></AuthProvider></ToastProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
  await act(async () => {});
  fireEvent.changeText(screen.getByTestId("signup-name"), "Fixture");
  fireEvent.changeText(screen.getByTestId("signup-email"), "fixture@example.test");
  fireEvent.changeText(screen.getByTestId("signup-password"), "motdepasse");
  fireEvent.press(screen.getByLabelText(t("auth.signup.termsA11y")));
  fireEvent.press(screen.getByTestId("age-15+"));
  await act(async () => { fireEvent.press(screen.getByTestId("signup-submit")); });
}
afterEach(() => { setLocaleForTests("fr"); mockGoogle = false; mockOpen = true; jest.clearAllMocks(); });

test.each([LIMIT, REFUSED])("the refusal is told as it is, and trying without an account starts from there: %j", async (error) => {
  await submit(error);
  expect(screen.getByText("Beaucoup d’inscriptions en ce moment : l’e-mail de confirmation n’est pas parti. Essaie sans compte, ou reviens dans une heure.")).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByTestId("signup-discovery")); });
  expect(mockAnonymous).toHaveBeenCalledTimes(1);
});

test("with Google on this phone, it is named first; another error offers nothing more", async () => {
  mockGoogle = true;
  await submit(LIMIT);
  expect(screen.getByText("Beaucoup d’inscriptions en ce moment : l’e-mail de confirmation n’est pas parti. Continue avec Google, ou essaie sans compte.")).toBeTruthy();
  screen.unmount();
  await submit({ message: "User already registered" });
  expect(screen.queryByTestId("signup-discovery")).toBeNull();
});

test("a door that is closed is never named: discovery accounts have a flag, Google a build switch", async () => {
  mockOpen = false;
  await submit(LIMIT);
  expect(screen.getByText("Beaucoup d’inscriptions en ce moment : l’e-mail de confirmation n’est pas parti. Reviens dans une heure.")).toBeTruthy();
  expect(screen.queryByTestId("signup-discovery")).toBeNull();
  screen.unmount();
  mockGoogle = true;
  await submit(REFUSED);
  expect(screen.getByText("Beaucoup d’inscriptions en ce moment : l’e-mail de confirmation n’est pas parti. Continue avec Google, ou reviens dans une heure.")).toBeTruthy();
});

test("a link asked again says the real wait, in the three languages", () => {
  for (const [locale, hour] of [["fr", /dans une heure/], ["en", /in an hour/], ["de", /in einer Stunde/]] as const) {
    setLocaleForTests(locale);
    for (const error of [LIMIT, REFUSED, { message: "Error sending recovery email" }]) {
      expect(toAppError(error).code).toBe("EMAIL_UNAVAILABLE");
      expect(toAppError(error).message).toMatch(hour);
      expect(toAppError(error).permanent).toBe(false);
    }
    expect(t("auth.signup.crowdedGoogle")).toMatch(/Google/);
  }
  setLocaleForTests("fr");
  expect(toAppError({ message: "For security purposes, you can only request this after 43 seconds.", status: 429, code: "over_email_send_rate_limit" }).code).toBe("RATE_LIMITED");
});
