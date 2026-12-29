/* « Balise allumée »: the one staged moment of TITAN. It takes over what was asked of the former « révélation de progression »: only what the
   server confirmed, short, shortened by a touch, absent with « réduire les animations », and whole on a small phone. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Animated, StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { BeaconMoment, beaconWords } from "../src/components/BeaconMoment";
import { Codex } from "../src/core";
import { setLocaleForTests } from "../src/i18n";
import { motion } from "../src/theme/tokens";

let mockReduced = false;
jest.mock("../src/lib/motion", () => ({ useReducedMotion: () => mockReduced, reducedMotion: () => mockReduced }));
const mockHaptic = jest.fn();
jest.mock("../src/lib/haptics", () => ({ haptic: (k: string) => mockHaptic(k) }));

const onContinue = jest.fn(), onClose = jest.fn();
const show = (number = 4) => render(<SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 740 }, insets: { top: 24, bottom: 0, left: 0, right: 0 } }}><BeaconMoment beacon={{ world: "marees", number }} onContinue={onContinue} onClose={onClose} /></SafeAreaProvider>);
const opacity = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style).opacity as number;
beforeEach(() => { mockReduced = false; jest.clearAllMocks(); setLocaleForTests("fr"); jest.useFakeTimers(); });
afterEach(() => jest.useRealTimers());

test("it lights up within 1.2 s, with one light vibration, and never closes by itself", () => {
  const timing = jest.spyOn(Animated, "timing");
  show();
  const ends = timing.mock.calls.map(([, c]) => (c.delay ?? 0) + (c.duration ?? 0));
  expect(Math.max(...ends)).toBeLessThanOrEqual(motion.beacon);
  expect(motion.beacon).toBe(1200);
  expect(mockHaptic.mock.calls).toEqual([["light"]]);
  act(() => { jest.advanceTimersByTime(10_000); });
  expect(onContinue).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.press(screen.getByTestId("beacon-continue"));
  expect(onContinue).toHaveBeenCalledTimes(1);
  timing.mockRestore();
});

test("a touch shortens it: the beacon is lit at once, and nothing closes", () => {
  show();
  expect(opacity("beacon-far")).toBe(0);
  act(() => { fireEvent.press(screen.getByTestId("beacon-shorten", { includeHiddenElements: true })); });
  expect(opacity("beacon-far")).toBeGreaterThan(0);
  expect(onContinue).not.toHaveBeenCalled();
});

test("with reduced motion there is no staging: the beacon is already lit", () => {
  mockReduced = true;
  const timing = jest.spyOn(Animated, "timing");
  show();
  expect(timing).not.toHaveBeenCalled();
  expect(opacity("beacon-far")).toBeGreaterThan(0);
  timing.mockRestore();
});

test("the ninth beacon ends its world; the others name the next one; every beacon has its words in the three languages", () => {
  for (const lang of ["fr", "en", "de"] as const) {
    setLocaleForTests(lang);
    for (const w of Codex.worlds) for (const c of w.chapters) {
      const words = beaconWords({ world: w.id, number: c.index })!;
      expect(words.image).toBeTruthy();
      expect(words.title).toContain(String(c.index));
      expect(words.story.length).toBeGreaterThan(20);
    }
  }
  setLocaleForTests("fr");
  expect(beaconWords({ world: "marees", number: 4 })!.story).toMatch(/te rapproche de la prochaine\s: /);
  expect(beaconWords({ world: "marees", number: 9 })!.world).toMatch(/monde terminé$/);
  expect(beaconWords({ world: "marees", number: 9 })!.story).not.toMatch(/la prochaine/);
  expect(beaconWords({ world: "nowhere", number: 1 })).toBeNull();
});
