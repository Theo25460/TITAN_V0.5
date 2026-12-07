/* B2 FF-09: Communauté › Mes suivis de coaching — a share is stopped natively after a confirmation (the website's revoke), and a coach is
   joined by their private code: preview first, then what will be shared, then the explicit consent; nothing is accepted before. */
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DialogHost, resetDialogs } from "../src/components/Dialog";
import { CoachFollows } from "../src/screens/community/CoachFollows";

jest.setTimeout(20000);
const slow = { timeout: 5000 };
const mockRpc = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true, isOnline: () => true }));
// The coach's own tools inside the sheet have their own suites; here they stay quiet.
jest.mock("../src/screens/community/CoachPrograms", () => ({ CoachPrograms: () => null }));
jest.mock("../src/screens/community/CoachCycles", () => ({ CoachCycles: () => null }));
jest.mock("../src/screens/community/CoachProposals", () => ({ CoachProposals: () => null }));

const TOKEN = "k".repeat(48);
let links: unknown[];
let answers: Record<string, unknown>;
const portalCalls = (action: string) => mockRpc.mock.calls.filter(([n, p]) => n === "titan_coach_portal" && p.p_action === action).map(([, p]) => p.p_data);
beforeEach(() => {
  jest.clearAllMocks();
  resetDialogs();
  links = [{ id: "own", athlete_id: "owner-a", coach_id: "coach", coach_name: "Lina", athlete_name: "Moi", sport: "running", paused: false, revision: 3 }];
  answers = {};
  mockRpc.mockImplementation((name: string, p: { p_action: string }) => {
    const v = name === "titan_coach_portal" ? (p.p_action === "snapshot" ? { owner: "owner-a", links } : answers[p.p_action] ?? { ok: true }) : null;
    const r = v instanceof Error ? { data: null, error: v } : { data: v, error: null };
    return { setHeader: () => Promise.resolve(r) };
  });
});
const show = () => render(<SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }}><CoachFollows owner="owner-a" online /><DialogHost /></SafeAreaProvider>);

test("stopping a share asks first, says what stays, then calls the website's revoke and reads the follows again", async () => {
  show();
  fireEvent.press(await screen.findByTestId("coach-revoke-own", undefined, slow));
  expect(screen.getByText("Arrêter ce partage ?")).toBeTruthy();
  expect(screen.getByText("Le suivi avec Lina s’arrête. Les séances ne sont plus accessibles ; ton journal reste intact.")).toBeTruthy();
  // « Retour » changes nothing.
  fireEvent.press(screen.getByText("Retour"));
  expect(portalCalls("revoke")).toEqual([]);
  fireEvent.press(screen.getByTestId("coach-revoke-own"));
  links = [];
  fireEvent.press(screen.getByText("Révoquer"));
  await waitFor(() => expect(portalCalls("revoke")).toEqual([{ link_id: "own", revision: 3 }]), slow);
  expect(await screen.findByText("Aucun suivi partagé sur ce compte.", undefined, slow)).toBeTruthy();
  expect(screen.getByTestId("coach-notice").props.children).toBe("Partage arrêté avec Lina.");
  expect(portalCalls("snapshot").length).toBe(2);
});

test("a refused revocation says why, in the website's words", async () => {
  answers.revoke = Object.assign(new Error("COACH_CONFLICT"), { code: "P0001" });
  show();
  fireEvent.press(await screen.findByTestId("coach-revoke-own", undefined, slow));
  fireEvent.press(screen.getByText("Révoquer"));
  await waitFor(() => expect(screen.getByTestId("coach-notice").props.children).toBe("Une modification plus récente existe. Actualise avant de recommencer."), slow);
});

test("joining by code: preview, then what will be shared, and nothing accepted before the explicit consent", async () => {
  links = [];
  answers.preview = { coach_name: "Lina" };
  show();
  const check = await screen.findByTestId("coach-join-check", undefined, slow);
  expect(check.props.accessibilityState?.disabled).toBe(true);
  fireEvent.changeText(screen.getByTestId("coach-join-token"), ` ${TOKEN} `);
  fireEvent.press(screen.getByTestId("coach-join-check"));
  expect(await screen.findByText("Partager avec Lina", undefined, slow)).toBeTruthy();
  expect(portalCalls("preview")).toEqual([{ token: TOKEN }]);
  expect(screen.getByTestId("coach-join-what").props.children).toMatch(/dates, sports, mesures et durées.*Il ne peut pas modifier ton journal/);
  // Without the consent the button stays off and nothing is sent.
  fireEvent.press(screen.getByTestId("coach-join-accept"));
  expect(portalCalls("accept")).toEqual([]);
  fireEvent.press(screen.getByTestId("coach-join-details"));
  fireEvent.press(screen.getByTestId("coach-join-consent"));
  fireEvent.changeText(screen.getByTestId("sport-search"), "natation");
  fireEvent.press(await screen.findByTestId("sport-result-swimming", undefined, slow));
  fireEvent.press(screen.getByTestId("coach-join-accept"));
  await waitFor(() => expect(portalCalls("accept")).toHaveLength(1), slow);
  const sent = portalCalls("accept")[0];
  expect(sent).toMatchObject({ token: TOKEN, sport: "swimming", share_details: true, share_notes: false, consent: true });
  expect(sent.since_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  await waitFor(() => expect(screen.getByTestId("coach-notice").props.children).toMatch(/^Partage activé/), slow);
});

test("an unknown or spent code says so and shares nothing", async () => {
  links = [];
  answers.preview = new Error("INVITE_UNAVAILABLE");
  show();
  fireEvent.changeText(await screen.findByTestId("coach-join-token", undefined, slow), TOKEN);
  fireEvent.press(screen.getByTestId("coach-join-check"));
  expect((await screen.findByTestId("coach-join-error", undefined, slow)).props.children).toBe("Ce code est indisponible, expiré ou déjà utilisé.");
  expect(screen.queryByTestId("coach-join-scope")).toBeNull();
  expect(portalCalls("accept")).toEqual([]);
});
