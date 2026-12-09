import { Platform } from "react-native";
import { render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SessionDetailScreen } from "../../../../../mobile/src/screens/session/SessionDetailScreen";
import { logs as mockLogs } from "../../../../../mobile/test-fixtures/data";

jest.mock("../../../../../mobile/src/data/auth", () => ({ useOwner: () => "fixture" }));
jest.mock("../../../../../mobile/src/lib/supabase", () => ({ supabase: {} }));
jest.mock("expo-notifications", () => ({}));
jest.mock("../../../../../mobile/src/data/hooks", () => ({
  useLogs: () => ({
    data: mockLogs.slice(0, 1),
    logs: mockLogs.slice(0, 1),
    archived: [],
    coverage: { complete: false, count: 1, total: 2, checkedAt: null, oldest: mockLogs[0].date },
    isFetching: true,
  }),
}));

test("the session beyond the first page is not called missing while the next page is loading", () => {
  expect(Platform.OS).toBe("android");
  const insets = { top: 24, left: 0, right: 0, bottom: 16 };
  const nav = { navigate: jest.fn(), replace: jest.fn() };
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 800 }, insets }}>
      <SessionDetailScreen navigation={nav as never} route={{ key: "detail", name: "SessionDetail", params: { id: mockLogs[1].id } }} />
    </SafeAreaProvider>,
  );
  expect(screen.queryByText("Séance introuvable")).toBeNull();
});
