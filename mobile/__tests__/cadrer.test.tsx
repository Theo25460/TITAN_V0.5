import { BottomTabBarHeightContext } from "@react-navigation/bottom-tabs";
import { render } from "@testing-library/react-native";
import { Dimensions } from "react-native";
import { resserrement, useCadrer } from "../src/lib/cadrer";

it("a row cut by the bottom bar is made whole by a small tightening, never by a large one", () => {
  expect(resserrement(740, 744, 68)).toBe(0); // only its hairline shows
  expect(resserrement(700, 744, 68)).toBe(30); // 44 points shown out of 68: the picture gives 24, and 6 of air
  expect(resserrement(676, 744, 68)).toBe(0); // it fits
  expect(resserrement(728, 744, 68)).toBe(58); // 16 shown: 52 to give, the most
  expect(resserrement(736, 744, 68)).toBe(-8); // almost hidden: it goes under the bar
  expect(resserrement(900, 744, 68)).toBe(0);
});

/** The first row starts at `haut` minus what the picture gave, when there is a picture to shorten. */
function monter(haut: number, suit: boolean) {
  let vu = 0, rendus = 0;
  function Essai() {
    const { ref, moins } = useCadrer("seance");
    vu = moins; rendus += 1;
    (ref as { current: unknown }).current = { getBoundingClientRect: () => ({ top: suit ? haut - moins : haut, height: 200 }) };
    return null;
  }
  render(<BottomTabBarHeightContext.Provider value={64}><Essai /></BottomTabBarHeightContext.Provider>);
  return { vu, rendus };
}
it("a session without a picture has nothing to shorten: the screen settles instead of redrawing until React stops it", () => {
  Dimensions.set({ window: { width: 390, height: 844, scale: 2, fontScale: 1 } });
  const barre = 844 - 64;
  const image = monter(barre - 44, true);
  expect(image.vu).toBe(30); expect(image.rendus).toBeLessThanOrEqual(3);
  for (const reste of [44, 40, 30, 16, 8]) { const rien = monter(barre - reste, false); expect(rien.vu).toBe(0); expect(rien.rendus).toBeLessThanOrEqual(9); }
});
