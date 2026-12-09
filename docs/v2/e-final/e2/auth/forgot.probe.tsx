/** Android recovery UI on the D1 candidate. All account calls are mocked. */
import React from "react";
import { TextInput } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ForgotScreen } from "../../../../../mobile/src/screens/auth/ForgotScreen";
import { setLocaleForTests, t } from "../../../../../mobile/src/i18n";

const mockReset = jest.fn();
let mockOnline = true;
jest.mock("../../../../../mobile/src/data/auth", () => ({ useAuth: () => ({ resetPassword: mockReset }) }));
jest.mock("../../../../../mobile/src/lib/network", () => ({ useOnline: () => mockOnline }));
jest.mock("../../../../../mobile/src/lib/supabase", () => ({ supabase: {} }));

const requestEmail = "first@example.invalid";
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
function open(email = requestEmail) {
  render(<SafeAreaProvider initialMetrics={metrics}>
    <ForgotScreen navigation={{ replace: jest.fn() } as never} route={{ name: "Forgot", key: "forgot", params: { email } }} />
  </SafeAreaProvider>);
}
beforeEach(() => {
  mockReset.mockReset();
  mockOnline = true;
  setLocaleForTests("fr");
});
test("invalid address is rejected before requesting an email", () => {
  open("invalid");
  fireEvent.press(screen.getByText(t("auth.forgot.send")));
  expect(screen.getByText(t("auth.field.emailInvalid"))).toBeTruthy();
  expect(mockReset).not.toHaveBeenCalled();
});
test("an offline device makes no request and explains the failure", () => {
  mockOnline = false;
  open();
  fireEvent.press(screen.getByText(t("auth.forgot.send")));
  expect(screen.getByText(t("auth.forgot.offline"))).toBeTruthy();
  expect(mockReset).not.toHaveBeenCalled();
});
test("a provider error leaves the address and the retry available", async () => {
  mockReset.mockRejectedValueOnce(new Error("Service de recette indisponible"));
  open();
  fireEvent.press(screen.getByText(t("auth.forgot.send")));
  expect(await screen.findByText("Service de recette indisponible")).toBeTruthy();
  expect(screen.getByDisplayValue(requestEmail)).toBeTruthy();
  expect(screen.getByText(t("auth.forgot.send"))).toBeTruthy();
});
test("the keyboard and button share a single pending request", async () => {
  let finish!: () => void;
  mockReset.mockImplementation(() => new Promise<void>(resolve => { finish = resolve; }));
  open();
  fireEvent.press(screen.getByText(t("auth.forgot.send")));
  fireEvent(screen.UNSAFE_getByType(TextInput), "submitEditing");
  await act(async () => { finish(); });
  expect(mockReset).toHaveBeenCalledTimes(1);
});
test("the receipt identifies the submitted address even if the field is edited in flight", async () => {
  let finish!: () => void;
  mockReset.mockImplementation(() => new Promise<void>(resolve => { finish = resolve; }));
  open();
  fireEvent.press(screen.getByText(t("auth.forgot.send")));
  const field = screen.UNSAFE_getByType(TextInput);
  if (field.props.editable !== false) fireEvent.changeText(field, "different@example.invalid");
  await act(async () => { finish(); });
  await waitFor(() => expect(screen.getByText(t("auth.forgot.sentTitle"))).toBeTruthy());
  expect(mockReset).toHaveBeenCalledWith(requestEmail);
  expect(screen.getByText(requestEmail)).toBeTruthy();
});
