import { resserrement } from "../src/lib/cadrer";

it("a row cut by the bottom bar is made whole by a small tightening, never by a large one", () => {
  expect(resserrement(740, 744, 68)).toBe(0); // only its hairline shows
  expect(resserrement(700, 744, 68)).toBe(30); // 44 points shown out of 68: the picture gives 24, and 6 of air
  expect(resserrement(676, 744, 68)).toBe(0); // it fits
  expect(resserrement(728, 744, 68)).toBe(58); // 16 shown: 52 to give, the most
  expect(resserrement(736, 744, 68)).toBe(-8); // almost hidden: it goes under the bar
  expect(resserrement(900, 744, 68)).toBe(0);
});
