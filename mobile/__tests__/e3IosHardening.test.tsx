/* E3 — iPhone hardening found by the code review: keyboard, live fallback line, Health Connect rows on the Sources screen. */
import { render } from "@testing-library/react-native";
import { Platform, ScrollView, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

const os = Platform.OS;
afterEach(() => {
  (Platform as { OS: string }).OS = os;
});

test("a screen without the avoiding view keeps the focused field above the iPhone keyboard; Android and avoiding screens unchanged", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Screen } = require("../src/components/Screen");
  const scrollOf = (keyboard: boolean) => {
    const r = render(<SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}><Screen keyboard={keyboard}><Text>x</Text></Screen></SafeAreaProvider>);
    const props = r.UNSAFE_getByType(ScrollView).props as { automaticallyAdjustKeyboardInsets?: boolean };
    r.unmount();
    return props.automaticallyAdjustKeyboardInsets;
  };
  (Platform as { OS: string }).OS = "ios";
  expect(scrollOf(false)).toBe(true);
  expect(scrollOf(true)).toBe(false);
  (Platform as { OS: string }).OS = "android";
  expect(scrollOf(false)).toBe(false);
});

test("the live fallback line is translated, and on iPhone the swim voie does not send the athlete to Health Connect", () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { LiveText, LiveVoies } = require("../src/core/live");
  const { setLocaleForTests } = require("../src/i18n");
  /* eslint-enable @typescript-eslint/no-require-imports */
  const nage = (LiveVoies.VOIES as Record<string, { fallback?: string }>).nage as unknown as { fallback: string };
  try {
    setLocaleForTests("en");
    (Platform as { OS: string }).OS = "android";
    expect(LiveText.fallback("sentier", "x")).toMatch(/^Without GPS/);
    expect(LiveText.fallback("nage", nage.fallback)).toMatch(/Health Connect/);
    (Platform as { OS: string }).OS = "ios";
    expect(LiveText.fallback("nage", nage.fallback)).not.toMatch(/Health Connect|Santé Connect/);
    setLocaleForTests("fr");
    expect(LiveText.fallback("nage", nage.fallback)).toBe("Le mode par défaut : chrono silencieux puis saisie au bord.");
    (Platform as { OS: string }).OS = "android";
    expect(LiveText.fallback("nage", nage.fallback)).toBe(nage.fallback);
  } finally {
    setLocaleForTests("fr");
  }
});
