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

test("C2-P2-6 / REPO-C2-08: a suggested exercise shows in the app language and is stored under its canonical French name", () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { exerciseFromInput, exerciseLabel } = require("../src/core/session");
  const { setLocaleForTests } = require("../src/i18n");
  /* eslint-enable @typescript-eslint/no-require-imports */
  try {
    setLocaleForTests("en");
    const shown = exerciseLabel("Développé couché");
    expect(shown).not.toBe("Développé couché");
    expect(exerciseFromInput(shown)).toBe("Développé couché");
    expect(exerciseFromInput(shown.toUpperCase())).toBe("Développé couché");
    expect(exerciseFromInput("My own drill")).toBe("My own drill");
    setLocaleForTests("fr");
    expect(exerciseFromInput("Développé couché")).toBe("Développé couché");
  } finally {
    setLocaleForTests("fr");
  }
});

test("REPO-C2-03 (LIVE): the twenty voies have their name and tagline in English and German", () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { LiveText } = require("../src/core/live");
  const { setLocaleForTests } = require("../src/i18n");
  const V = require("../src/core/web/live-voies.js");
  /* eslint-enable @typescript-eslint/no-require-imports */
  // E4.1 (E3-26): the module's texts now change language in place; compare with the French captured before any switch.
  setLocaleForTests("fr");
  const voies = JSON.parse(JSON.stringify(Object.values(V.VOIES))) as { id: string; name: string; tagline: string }[];
  expect(voies).toHaveLength(20);
  try {
    for (const lang of ["en", "de"]) {
      setLocaleForTests(lang);
      for (const v of voies) {
        expect(LiveText.voie(v.id, "name", v.name)).not.toBe(v.name);
        expect(LiveText.voie(v.id, "tagline", v.tagline)).not.toBe(v.tagline);
      }
    }
    setLocaleForTests("fr");
    expect(LiveText.voie("forge", "name", "La Forge")).toBe("La Forge");
  } finally {
    setLocaleForTests("fr");
  }
});

test("E3: when no mail app opens (iPhone without a mail account), the one way to write to us gives the address instead of nothing", async () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const RN = require("react-native");
  const { render, fireEvent } = require("@testing-library/react-native");
  const { HelpScreen } = require("../src/screens/settings/HelpScreen");
  const { FeedbackScreen } = require("../src/screens/settings/FeedbackScreen");
  /* eslint-enable @typescript-eslint/no-require-imports */
  const open = jest.spyOn(RN.Linking, "openURL").mockRejectedValue(new Error("no mail"));
  const show = (el: React.ReactElement) => render(<SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>{el}</SafeAreaProvider>);
  try {
    // L7: « Aide » keeps a single button; it leads to the screen that writes the mail.
    const nav = { navigate: jest.fn() };
    const help = show(<HelpScreen navigation={nav} route={{ key: "h", name: "Help" }} />);
    fireEvent.press(help.getByTestId("help-write"));
    expect(nav.navigate).toHaveBeenCalledWith("Feedback");
    help.unmount();
    const screen = show(<FeedbackScreen />);
    fireEvent.changeText(screen.getByTestId("feedback-text"), "Je ne peux plus ouvrir mon compte.");
    fireEvent.press(screen.getByTestId("feedback-send"));
    expect(String((await screen.findByTestId("feedback-failed")).props.children)).toContain("@");
  } finally {
    open.mockRestore();
  }
});
