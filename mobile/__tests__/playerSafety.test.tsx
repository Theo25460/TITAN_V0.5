/* E3 (App Store Review Guideline 1.2, owner decision A7): « Signaler » and « Bloquer » next to what another member wrote.
   Blocking is always offered for a known player (the existing titan_block_user accepts any member); reporting only while the server
   flag content_report_v1 is open (the proposed migration is applied); one's own content and a target with no possible action show no
   control at all. The reason is sent as is, the server finds the author and copies the text itself. */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DialogHost, resetDialogs } from "../src/components/Dialog";
import { PlayerSafetyButton, type SafetyTarget } from "../src/components/PlayerSafety";
import { ToastProvider } from "../src/components/Toast";
import { Accords } from "../src/core";
import { setLocaleForTests } from "../src/i18n";

jest.setTimeout(20000);
const mockRpc = jest.fn();
let mockOnline = true;
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));
jest.mock("../src/lib/network", () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline }));

const metrics = { frame: { x: 0, y: 0, width: 375, height: 667 }, insets: { top: 20, left: 0, right: 0, bottom: 0 } };
let flags: Record<string, boolean>;
let reportResult: unknown;
beforeEach(() => {
  jest.clearAllMocks();
  resetDialogs();
  mockOnline = true;
  flags = {};
  reportResult = true;
  mockRpc.mockImplementation((name: string) => {
    let data: unknown = null;
    let error: unknown = null;
    if (name === "titan_feature_flags_v1") data = { flags };
    if (name === "titan_block_user") data = true;
    if (name === "titan_content_report_v1") { if (reportResult instanceof Error) error = reportResult; else data = reportResult; }
    const r = Promise.resolve({ data, error });
    return { setHeader: () => r, then: (f: (v: unknown) => unknown, g?: (e: unknown) => unknown) => r.then(f, g) };
  });
});
afterEach(() => setLocaleForTests("fr"));

const show = (target: SafetyTarget, onBlocked?: () => void) =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ToastProvider>
          <PlayerSafetyButton target={target} onBlocked={onBlocked} testID="safety" />
          <DialogHost />
        </ToastProvider>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
const calls = (name: string) => mockRpc.mock.calls.filter((c) => c[0] === name);
/** The server flags are read once the control is on screen: the menu is opened only after they arrived. */
async function flagsRead() {
  await waitFor(() => expect(calls("titan_feature_flags_v1").length).toBeGreaterThan(0));
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 30)); });
}
const bea: SafetyTarget = { userId: "user-b", name: "Bea", where: "guild_member" };

test("report flag closed: any other player can still be blocked, from any surface; no report is offered or sent", async () => {
  const onBlocked = jest.fn();
  show(bea, onBlocked);
  fireEvent.press(await screen.findByTestId("safety"));
  expect(await screen.findByText("Bloquer")).toBeTruthy();
  expect(screen.queryByText("Signaler")).toBeNull();
  fireEvent.press(screen.getByText("Bloquer"));
  expect(await screen.findByText("Bloquer Bea ?")).toBeTruthy();
  expect(screen.getByText(/Comptes bloqués/)).toBeTruthy();
  fireEvent.press(screen.getAllByText("Bloquer").at(-1)!);
  await waitFor(() => expect(calls("titan_block_user")).toHaveLength(1));
  expect(calls("titan_block_user")[0]![1]).toEqual({ p_blocked_id: "user-b", p_reason: "guild_member" });
  await waitFor(() => expect(onBlocked).toHaveBeenCalledTimes(1));
  expect(await screen.findByText("Bea est bloqué.")).toBeTruthy();
  expect(calls("titan_content_report_v1")).toHaveLength(0);
});

test("no control for one's own content, nor when nothing can be done (unnamed author, report flag closed)", async () => {
  const mine = show({ userId: "owner-a", name: "Moi", where: "moment" });
  await waitFor(() => expect(calls("titan_feature_flags_v1").length).toBeGreaterThan(0));
  expect(screen.queryByTestId("safety")).toBeNull();
  mine.unmount();
  show({ name: "Défi du mois", kind: "challenge", targetId: "c1", where: "challenge" });
  await waitFor(() => expect(calls("titan_feature_flags_v1").length).toBeGreaterThan(1));
  expect(screen.queryByTestId("safety")).toBeNull();
});

test("report flag open: a player's name is reported with a reason from the short list; the team's reading time is stated", async () => {
  flags = { content_report_v1: true };
  show(bea);
  await flagsRead();
  expect(screen.getByTestId("safety").props.accessibilityLabel).toBe("Options pour Bea : signaler ou bloquer");
  fireEvent.press(screen.getByTestId("safety"));
  fireEvent.press(await screen.findByText("Signaler"));
  expect(await screen.findByText("Signaler Bea")).toBeTruthy();
  expect(screen.getByText(new RegExp(`sous ${Accords.SIGNALEMENT_HEURES} heures\\. La personne n’en est pas informée`))).toBeTruthy();
  fireEvent.press(screen.getByText("Harcèlement ou insultes"));
  await waitFor(() => expect(calls("titan_content_report_v1")).toHaveLength(1));
  expect(calls("titan_content_report_v1")[0]![1]).toEqual({ p_kind: "profile", p_target_user: "user-b", p_target_id: null, p_reason: "harassment", p_details: null });
  expect(await screen.findByText("Signalement envoyé.")).toBeTruthy();
  expect(calls("titan_block_user")).toHaveLength(0);
});

test("a Moment is reported by its id; a challenge whose author is not named can be reported but offers no block", async () => {
  flags = { content_report_v1: true };
  const moment = show({ userId: "user-b", name: "Bea", kind: "moment", targetId: "m-1", where: "moment" });
  await flagsRead();
  fireEvent.press(screen.getByTestId("safety"));
  fireEvent.press(await screen.findByText("Signaler"));
  expect(await screen.findByText("Signaler ce contenu")).toBeTruthy();
  fireEvent.press(screen.getByText("Contenu déplacé"));
  await waitFor(() => expect(calls("titan_content_report_v1")).toHaveLength(1));
  expect(calls("titan_content_report_v1")[0]![1]).toEqual({ p_kind: "moment", p_target_user: "user-b", p_target_id: "m-1", p_reason: "inappropriate", p_details: null });
  moment.unmount();
  resetDialogs();
  show({ name: "Défi du mois", kind: "challenge", targetId: "c-1", where: "challenge" });
  await waitFor(() => expect(screen.getByTestId("safety").props.accessibilityLabel).toBe("Signaler ce contenu à l’équipe TITAN"));
  fireEvent.press(screen.getByTestId("safety"));
  expect(await screen.findByText("Signaler")).toBeTruthy();
  expect(screen.queryByText("Bloquer")).toBeNull();
});

test("the server's refusals are said in words, offline says so, and nothing pretends to have worked", async () => {
  flags = { content_report_v1: true };
  reportResult = new Error("CONTENT_NOT_FOUND");
  const first = show(bea);
  await flagsRead();
  fireEvent.press(screen.getByTestId("safety"));
  fireEvent.press(await screen.findByText("Signaler"));
  fireEvent.press(await screen.findByText("Publicité"));
  expect(await screen.findByText(/n’est plus disponible/)).toBeTruthy();
  expect(screen.queryByText("Signalement envoyé.")).toBeNull();
  first.unmount();
  resetDialogs();
  mockOnline = false;
  show(bea);
  await waitFor(() => expect(screen.getByTestId("safety")).toBeTruthy());
  fireEvent.press(screen.getByTestId("safety"));
  fireEvent.press(await screen.findByText("Bloquer"));
  fireEvent.press((await screen.findAllByText("Bloquer")).at(-1)!);
  await waitFor(() => expect(screen.queryByText("Bea est bloqué.")).toBeNull());
  expect(calls("titan_block_user")).toHaveLength(0);
});

test("English and German: the same controls, in the app language", async () => {
  flags = { content_report_v1: true };
  for (const [locale, label, report] of [["en", "Options for Bea: report or block", "Report Bea"], ["de", "Optionen für Bea: melden oder blockieren", "Bea melden"]] as const) {
    setLocaleForTests(locale);
    resetDialogs();
    mockRpc.mockClear();
    const view = show(bea);
    await flagsRead();
    expect(screen.getByTestId("safety").props.accessibilityLabel).toBe(label);
    fireEvent.press(screen.getByTestId("safety"));
    fireEvent.press(await screen.findByText(locale === "en" ? "Report" : "Melden"));
    expect(await screen.findByText(report)).toBeTruthy();
    view.unmount();
  }
});

test("E3-12: a member reports a club announcement with a reason, through the club report function already on the server", async () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { ClubReportButton } = require("../src/components/PlayerSafety");
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ToastProvider>
        <ClubReportButton clubId="club-1" announcementId="ann-1" name="Les Coureurs" testID="club-report" />
        <DialogHost />
      </ToastProvider>
    </SafeAreaProvider>,
  );
  fireEvent.press(screen.getByTestId("club-report"));
  fireEvent.press(await screen.findByText("Publicité"));
  await waitFor(() => expect(calls("titan_club_report_v1")).toHaveLength(1));
  expect(calls("titan_club_report_v1")[0]![1]).toEqual({ p_club: "club-1", p_announcement: "ann-1", p_reason: "spam", p_details: null });
});
