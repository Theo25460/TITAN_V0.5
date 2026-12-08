/* B2 R-9: the QG steps line no longer vanishes when the read fails. Like the website's QG (js/app/pas.js glance), it gives the reason,
   or names the number it still shows as « dernière valeur connue ». The hook is replaced by a fixed answer. */
import { fireEvent, render, screen } from "@testing-library/react-native";
import { summarize, type DayRow } from "../src/lib/steps";

const mockNavigate = jest.fn();
let mockOnline = true;
jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { StepsCardView } = require("../src/components/StepsCard");
/* eslint-enable @typescript-eslint/no-require-imports */

const today = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();
const own = (over: Record<string, unknown> = {}) => ({ supported: true, enabled: false, permission: "unknown", live: false, startedAt: null, partialFirstDay: false, estimatedToday: 0, enable: jest.fn(), disable: jest.fn(), clear: jest.fn(), ...over });
const state = (rows: DayRow[], over: Record<string, unknown> = {}) => ({
  view: summarize(rows, today, null), source: rows.some((r) => r.day === today) ? "health_connect" : null, goal: null, setGoal: jest.fn(), refresh: jest.fn(), syncing: false, error: null, connected: true, loading: false, hasAny: rows.length > 0, failed: false, readFailed: false, own: own(), ...over,
});
const freshness = () => (screen.getByTestId("steps-freshness").props.children as unknown[]).join("");

beforeEach(() => { mockNavigate.mockClear(); mockOnline = true; });

test("a failed read with nothing known on this phone says so on the QG, and opens Mes pas", () => {
  render(<StepsCardView quiet s={state([], { failed: true, readFailed: true, own: own({ supported: false }) })} />);
  expect(screen.getByText("Lecture impossible pour l’instant : aucune valeur connue sur ce téléphone. Nouvel essai au prochain passage.")).toBeTruthy();
  fireEvent.press(screen.getByTestId("steps-failed"));
  expect(mockNavigate).toHaveBeenCalledWith("Steps");
});

test("TITAN's counter is on but the account cannot be read and nothing is counted yet: the reason, not an empty space", () => {
  render(<StepsCardView quiet s={state([], { readFailed: true, connected: true, own: own({ enabled: true, permission: "granted" }) })} />);
  expect(screen.getByTestId("steps-failed")).toBeTruthy();
  expect(screen.getByText(/Lecture impossible pour l’instant/)).toBeTruthy();
});

test("offline with nothing known: the reason is the connection", () => {
  mockOnline = false;
  render(<StepsCardView quiet s={state([], { failed: true, readFailed: true, own: own({ supported: false }) })} />);
  expect(screen.getByText("Hors ligne : aucune valeur connue sur ce téléphone.")).toBeTruthy();
});

test("a failed read with a number kept on this phone shows it as the last known value", () => {
  render(<StepsCardView quiet s={state([{ day: today, steps: 4200, updatedAt: new Date().toISOString() }], { readFailed: true })} />);
  expect(screen.getByText("4 200")).toBeTruthy();
  expect(freshness()).toMatch(/ · dernière valeur connue$/);
  expect(screen.getByTestId("steps-card").props.accessibilityLabel).toMatch(/dernière valeur connue/);
});

test("offline: the same words; a read that works says nothing of the kind", () => {
  mockOnline = false;
  const view = render(<StepsCardView quiet s={state([{ day: today, steps: 4200, updatedAt: new Date().toISOString() }])} />);
  expect(freshness()).toMatch(/dernière valeur connue/);
  view.unmount();
  mockOnline = true;
  render(<StepsCardView quiet s={state([{ day: today, steps: 4200, updatedAt: new Date().toISOString() }])} />);
  expect(freshness()).not.toMatch(/dernière valeur connue/);
});

test("TITAN's own counter is read on the phone: its number is never called stale", () => {
  render(<StepsCardView quiet s={state([{ day: today, steps: 1234, sources: ["titan"] }], { readFailed: true, source: "titan", own: own({ enabled: true, permission: "granted", live: true }) })} />);
  expect(freshness()).not.toMatch(/dernière valeur connue/);
});

test("the invitations stay as they were: a sensor not switched on is still invited, whatever the server says", () => {
  render(<StepsCardView quiet s={state([], { readFailed: true })} />);
  expect(screen.getByTestId("steps-invite")).toBeTruthy();
  expect(screen.queryByTestId("steps-failed")).toBeNull();
});
