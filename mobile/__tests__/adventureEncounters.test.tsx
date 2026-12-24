import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { opened as wrap } from "../test-fixtures/adventure";
let mockResolve: ((data: unknown) => void) | null = null;
const mockFetch = jest.fn();
const mockAction = jest.fn();
jest.mock("../src/data/adventureRpg", () => ({ fetchAdventureRpg: (...args: unknown[]) => mockFetch(...args), adventureRpgAction: (...args: unknown[]) => mockAction(...args) }));
import { AdventureEncounters } from "../src/components/AdventureEncounters";
const fixture = (owner = "a") => ({ version: 1, owner, world: "aube", active: false, chapter: 1, target: 15, days: 0, effort: 0, milestones: [], rewards: [], familyTitles: [] });
beforeEach(() => { mockResolve = null; mockFetch.mockReset(); mockAction.mockReset(); mockFetch.mockResolvedValue(fixture()); });
test("read-only mount never starts a journey; start requires an explicit tap", async () => {
 mockAction.mockResolvedValue(fixture()); wrap(<AdventureEncounters owner="a" world="aube" />);
 await screen.findByText("Des récits en plus"); expect(mockAction).not.toHaveBeenCalled();
 fireEvent.press(screen.getByText("Commencer")); await waitFor(() => expect(mockAction).toHaveBeenCalledWith("a", "aube", "start", null, null));
});
test("missing RPC has a readable failure and retry, no invented rewards", async () => {
 mockFetch.mockRejectedValue(new Error("PGRST202")); wrap(<AdventureEncounters owner="a" world="aube" />);
 await screen.findByText("La rencontre ne répond pas. Rien n’est perdu."); expect(screen.queryByText("Commencer")).toBeNull();
 mockFetch.mockResolvedValue(fixture()); fireEvent.press(screen.getByText("Réessayer")); await screen.findByText("Commencer"); expect(mockAction).not.toHaveBeenCalled();
});
test("old read cannot repopulate after account switch or unmount", async () => {
 mockFetch.mockImplementationOnce(() => new Promise(resolve => { mockResolve = resolve; }));
 const result = wrap(<AdventureEncounters owner="a" world="aube" />);
 await waitFor(() => expect(mockFetch).toHaveBeenCalledWith("a", "aube"));
 mockFetch.mockResolvedValue(fixture("b"));
 result.rerender(<AdventureEncounters owner="b" world="aube" />);
 await act(async () => { mockResolve!({ ...fixture("a"), active: true, rewards: [{ ordinal: 1 }] }); });
 expect(await screen.findByText("Commencer")).toBeTruthy();
 expect(screen.queryByTestId("encounters-path")).toBeNull(); result.unmount();
});
test("an answer that names another account or another world is never shown", async () => {
 mockFetch.mockResolvedValue({ ...fixture("b"), active: true }); wrap(<AdventureEncounters owner="a" world="aube" />);
 await act(async () => {}); expect(screen.queryByTestId("encounters-path")).toBeNull(); expect(screen.queryByText("Commencer")).toBeNull();
});
test("guest does not call any server function", () => {
 wrap(<AdventureEncounters owner="guest_local" world="aube" />); expect(mockFetch).not.toHaveBeenCalled(); expect(mockAction).not.toHaveBeenCalled();
 expect(screen.getByText("Avec un compte, d’autres récits t’attendent ici.")).toBeTruthy();
});
test("the way walked is one touch away: eighteen steps in three parts, without a write", async () => {
 const milestones = Array.from({ length: 18 }, (_, i) => ({ ordinal: i + 1, arc: Math.floor(i / 6) + 1, chapter: 1, kind: "x", effortTarget: 15, daysTarget: 1, ready: false, earned: i < 3 }));
 mockFetch.mockResolvedValue({ ...fixture(), active: true, effort: 40, days: 2, milestones, rewards: [{ ordinal: 1 }, { ordinal: 2, choice: 0 }, { ordinal: 3 }] });
 wrap(<AdventureEncounters owner="a" world="aube" />);
 const row = await screen.findByTestId("encounters-path"); expect(row.props.accessibilityLabel).toMatch(/3 sur 18/);
 expect(screen.queryByTestId("encounters-path-sheet")).toBeNull();
 fireEvent.press(row);
 const sheet = within(screen.getByTestId("encounters-path-sheet"));
 expect(sheet.getAllByTestId(/^encounter-step-/)).toHaveLength(18);
 expect(sheet.getAllByText("en cours")).toHaveLength(1); expect(sheet.getAllByText("à venir")).toHaveLength(14);
 expect(mockAction).not.toHaveBeenCalled();
});
