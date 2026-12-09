/* E3 (owner report of 8 December 2026, « Mot de passe oublié » on iPhone): the request, the honest confirmation, what to do when
   nothing arrives, a resend once the server's minute has passed, the same answer for a known and an unknown address, offline and a
   server refusal. The e-mail itself and the page that sets the password are the website's (E1); a real inbox is the only proof of
   delivery and is not simulated here. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { setLocaleForTests } from "../src/i18n";

const mockReset = jest.fn();
let mockOnline = true;
jest.mock("../src/data/auth", () => ({ useAuth: () => ({ resetPassword: (email: string) => mockReset(email) }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { ForgotScreen, RESEND_AFTER_S } = require("../src/screens/auth/ForgotScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 375, height: 667 }, insets: { top: 20, left: 0, right: 0, bottom: 0 } };
const replace = jest.fn();
const show = (email = "") => render(<SafeAreaProvider initialMetrics={metrics}><ForgotScreen navigation={{ replace } as never} route={{ key: "f", name: "Forgot", params: { email } } as never} /></SafeAreaProvider>);
const settle = async () => { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); };

beforeEach(() => { jest.useFakeTimers(); mockReset.mockReset(); mockReset.mockResolvedValue(undefined); mockOnline = true; replace.mockReset(); });
afterEach(() => { jest.useRealTimers(); setLocaleForTests("fr"); });

test("the request is sent once for the typed address, and the confirmation promises nothing it cannot know", async () => {
  show("  Lea@Example.org ");
  fireEvent.press(screen.getByTestId("forgot-send"));
  await settle();
  expect(mockReset).toHaveBeenCalledTimes(1);
  // E4.1 merge with E2 (AUTH-03): the screen sends the normalised address it confirms; resetPassword normalises it the same way
  // (src/data/auth.tsx), so the server receives the identical value either way.
  expect(mockReset).toHaveBeenCalledWith("lea@example.org");
  expect(screen.getByText("Vérifie ta boîte mail")).toBeTruthy();
  expect(screen.getByText(/Si un compte existe pour/)).toBeTruthy();
  expect(screen.getByText("lea@example.org")).toBeTruthy();
  expect(screen.getByText(/courriers indésirables/)).toBeTruthy();
  expect(screen.queryByText("Lien envoyé")).toBeNull();
});

test("the link can be sent again only once the server's minute has passed, and a resend says only the last link works", async () => {
  show("lea@example.org");
  fireEvent.press(screen.getByTestId("forgot-send"));
  await settle();
  expect(RESEND_AFTER_S).toBe(60);
  expect(screen.getByText("Renvoyer le lien dans 60 s")).toBeTruthy();
  fireEvent.press(screen.getByTestId("forgot-resend")); // too early: nothing happens
  await settle();
  expect(mockReset).toHaveBeenCalledTimes(1);
  for (let i = 0; i < 59; i++) await act(async () => { jest.advanceTimersByTime(1000); });
  expect(screen.getByText("Renvoyer le lien dans 1 s")).toBeTruthy();
  await act(async () => { jest.advanceTimersByTime(1000); });
  expect(screen.getByText("Renvoyer le lien")).toBeTruthy();
  fireEvent.press(screen.getByTestId("forgot-resend"));
  await settle();
  expect(mockReset).toHaveBeenCalledTimes(2);
  expect(screen.getByTestId("forgot-notice").props.children).toMatch(/seul le dernier lien reçu fonctionne/);
  expect(screen.getByText("Renvoyer le lien dans 60 s")).toBeTruthy();
});

test("offline, a malformed address and a server refusal are said; nothing pretends to have been sent", async () => {
  mockOnline = false;
  const offline = show("lea@example.org");
  fireEvent.press(screen.getByTestId("forgot-send"));
  await settle();
  expect(mockReset).not.toHaveBeenCalled();
  expect(screen.getByText("L’envoi du lien demande Internet.")).toBeTruthy();
  expect(screen.queryByText("Vérifie ta boîte mail")).toBeNull();
  offline.unmount();
  mockOnline = true;
  const bad = show("pas-une-adresse");
  fireEvent.press(screen.getByTestId("forgot-send"));
  await settle();
  expect(mockReset).not.toHaveBeenCalled();
  bad.unmount();
  mockReset.mockRejectedValueOnce(new Error("Trop de demandes. Réessaie dans une minute."));
  show("lea@example.org");
  fireEvent.press(screen.getByTestId("forgot-send"));
  await settle();
  expect(screen.getByText("Trop de demandes. Réessaie dans une minute.")).toBeTruthy();
  expect(screen.queryByText("Vérifie ta boîte mail")).toBeNull();
});

test("a refusal of the resend keeps the confirmation and says why; the way back to sign-in keeps the address", async () => {
  show("lea@example.org");
  fireEvent.press(screen.getByTestId("forgot-send"));
  await settle();
  await act(async () => { jest.advanceTimersByTime(60_000); });
  for (let i = 0; i < 60; i++) await act(async () => { jest.advanceTimersByTime(1000); });
  mockReset.mockRejectedValueOnce(new Error("Service indisponible."));
  fireEvent.press(screen.getByTestId("forgot-resend"));
  await settle();
  expect(screen.getByTestId("forgot-error").props.children).toBe("Service indisponible.");
  expect(screen.getByText("Vérifie ta boîte mail")).toBeTruthy();
  fireEvent.press(screen.getByText("Retour à la connexion"));
  expect(replace).toHaveBeenCalledWith("Login", { email: "lea@example.org" });
});

test("English and German", async () => {
  for (const [locale, title, resend] of [["en", "Check your inbox", "Send again in 60 s"], ["de", "Sieh in dein Postfach", "Erneut senden in 60 s"]] as const) {
    setLocaleForTests(locale);
    const view = show("lea@example.org");
    fireEvent.press(screen.getByTestId("forgot-send"));
    await settle();
    expect(screen.getByText(title)).toBeTruthy();
    expect(screen.getByText(resend)).toBeTruthy();
    view.unmount();
  }
});
