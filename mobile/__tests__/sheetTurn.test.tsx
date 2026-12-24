/* On an iPhone the system shows one modal at a time: a sheet asked for while another is still closing would never appear. */
import { act, render, screen } from "@testing-library/react-native";
import { Modal, Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { sheetsClosed, timing } from "../src/ui/modalTurn";
import { LocalSheet } from "../src/ui/Sheet";
import { Txt } from "../src/ui/Txt";

const metrics = { frame: { x: 0, y: 0, width: 360, height: 740 }, insets: { top: 0, bottom: 0, left: 0, right: 0 } };
const Two = ({ open }: { open: "a" | "b" | null }) => (
  <SafeAreaProvider initialMetrics={metrics}>
    <LocalSheet visible={open === "a"} onClose={() => {}} title="First"><Txt>first</Txt></LocalSheet>
    <LocalSheet visible={open === "b"} onClose={() => {}} title="Second"><Txt>second</Txt></LocalSheet>
  </SafeAreaProvider>
);
const os = Platform.OS;
beforeEach(() => { timing.closingMs = 600; jest.useFakeTimers(); });
afterEach(() => { act(() => { jest.runOnlyPendingTimers(); }); jest.useRealTimers(); Platform.OS = os; });

test("iOS: the second sheet waits for the end of the first one", () => {
  Platform.OS = "ios";
  const view = render(<Two open="a" />);
  expect(screen.getByText("first")).toBeTruthy();
  const first = view.UNSAFE_getAllByType(Modal)[0]!;
  view.rerender(<Two open="b" />);
  expect(screen.queryByText("first")).toBeNull();
  expect(screen.queryByText("second")).toBeNull();
  act(() => { first.props.onDismiss(); });
  expect(screen.getByText("second")).toBeTruthy();
});

test("iOS: without the signal of the system it opens all the same", () => {
  Platform.OS = "ios";
  const view = render(<Two open="a" />);
  view.rerender(<Two open="b" />);
  act(() => { jest.advanceTimersByTime(700); });
  expect(screen.getByText("second")).toBeTruthy();
});

test("iOS: asked again for the sheet it came from, nothing stays blocked", () => {
  Platform.OS = "ios";
  const view = render(<Two open="a" />);
  view.rerender(<Two open="b" />);
  view.rerender(<Two open={null} />);
  act(() => { jest.advanceTimersByTime(700); });
  expect(screen.queryByText("second")).toBeNull();
  view.rerender(<Two open="a" />);
  expect(screen.getByText("first")).toBeTruthy();
});

test("iOS: what the system opens itself (a file to choose) can wait for the sheets too", async () => {
  Platform.OS = "ios";
  const view = render(<Two open="a" />);
  view.rerender(<Two open={null} />);
  const done = jest.fn();
  void sheetsClosed().then(done);
  await act(async () => {});
  expect(done).not.toHaveBeenCalled();
  await act(async () => { jest.advanceTimersByTime(700); });
  expect(done).toHaveBeenCalled();
});

test("Android: the second sheet opens at once", () => {
  Platform.OS = "android";
  const view = render(<Two open="a" />);
  view.rerender(<Two open="b" />);
  expect(screen.getByText("second")).toBeTruthy();
});
