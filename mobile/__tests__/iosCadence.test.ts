/* E3 — the advertising clock of the iPhone app, on a simulated clock: 0 / 179 / 180 / 210 / 240 s, one ad per window whatever the
   navigation, no background time, no catch-up, bounded back-off, restart and account change, rewarded view. */
import { cadenceConfig, createCadence } from "../src/ads/iosCadence";

function clock(config = cadenceConfig()) {
  let t = 1_000_000;
  const c = createCadence(config, () => t);
  c.reset();
  c.resume();
  return { c, advance: (s: number) => { t += s * 1000; }, config };
}

test("the configuration is 210 s by default and stays inside the owner's ranges", () => {
  expect(cadenceConfig()).toMatchObject({ intervalMs: 210_000, bannerVisibleMs: 25_000 });
  expect(cadenceConfig("180", "20")).toMatchObject({ intervalMs: 180_000, bannerVisibleMs: 20_000 });
  expect(cadenceConfig("240", "30")).toMatchObject({ intervalMs: 240_000, bannerVisibleMs: 30_000 });
  expect(cadenceConfig("60", "5")).toMatchObject({ intervalMs: 180_000, bannerVisibleMs: 20_000 });
  expect(cadenceConfig("3600", "600")).toMatchObject({ intervalMs: 240_000, bannerVisibleMs: 30_000 });
  expect(cadenceConfig("soon", "")).toMatchObject({ intervalMs: 210_000, bannerVisibleMs: 25_000 });
});

test("nothing at 0 s, 179 s or 209 s; eligible at 210 s (default), at 180 s and at 240 s when configured so", () => {
  const d = clock();
  expect(d.c.claim("a")).toBe(false);
  d.advance(179);
  expect(d.c.isEligible()).toBe(false);
  d.advance(1);
  expect(d.c.claim("a")).toBe(false); // 180 s with the default 210
  d.advance(29);
  expect(d.c.claim("a")).toBe(false); // 209 s
  d.advance(1);
  expect(d.c.isEligible()).toBe(true); // 210 s
  const low = clock(cadenceConfig("180"));
  low.advance(179);
  expect(low.c.claim("a")).toBe(false);
  low.advance(1);
  expect(low.c.claim("a")).toBe(true);
  const high = clock(cadenceConfig("240"));
  high.advance(239);
  expect(high.c.claim("a")).toBe(false);
  high.advance(1);
  expect(high.c.claim("a")).toBe(true);
});

test("one opportunity per window, all placements together, however fast the athlete navigates", () => {
  const { c, advance } = clock();
  advance(210);
  expect(c.claim("dashboard")).toBe(true);
  expect(c.claim("statistics")).toBe(false);
  expect(c.claim("feed")).toBe(false);
  expect(c.claim("dashboard")).toBe(false);
  c.impression("dashboard");
  for (const s of ["statistics", "feed", "dashboard", "statistics"]) expect(c.claim(s)).toBe(false);
  c.release("dashboard"); // the athlete leaves the screen: the ad is gone
  advance(209);
  for (const s of ["statistics", "feed", "dashboard"]) expect(c.claim(s)).toBe(false);
  advance(1);
  expect(c.claim("feed")).toBe(true);
  expect(c.claim("statistics")).toBe(false);
});

test("the window restarts at the impression, not at the request, and only the holder can report one", () => {
  const { c, advance } = clock();
  advance(210);
  expect(c.claim("dashboard")).toBe(true);
  advance(4); // loading
  c.impression("statistics"); // not the holder: ignored
  expect(c.activeMs()).toBe(214_000);
  c.impression("dashboard");
  expect(c.activeMs()).toBe(0);
  c.impression("dashboard"); // reported twice: counted once
  advance(25);
  c.release("dashboard");
  expect(c.activeMs()).toBe(25_000);
  advance(184);
  expect(c.isEligible()).toBe(false); // 209 s after the impression
  advance(1);
  expect(c.isEligible()).toBe(true);
});

test("time in the background does not count and nothing is caught up", () => {
  const { c, advance } = clock();
  advance(100);
  c.pause();
  advance(3600); // an hour away
  c.resume();
  expect(c.isEligible()).toBe(false);
  expect(c.activeMs()).toBe(100_000);
  advance(109);
  expect(c.isEligible()).toBe(false);
  advance(1);
  expect(c.claim("dashboard")).toBe(true);
  c.impression("dashboard");
  c.release("dashboard");
  // A very long active stretch still gives ONE ad, then a full window again: no burst.
  advance(3 * 210);
  expect(c.claim("feed")).toBe(true);
  c.impression("feed");
  c.release("feed");
  expect(c.claim("statistics")).toBe(false);
  // Pausing twice or resuming twice changes nothing.
  c.pause(); c.pause(); advance(500); c.resume(); c.resume();
  expect(c.activeMs()).toBe(0);
});

test("a failed request or a screen left before the ad showed is not retried in a loop: bounded back-off of active time", () => {
  const { c, advance } = clock();
  advance(210);
  expect(c.claim("dashboard")).toBe(true);
  c.release("dashboard"); // no fill
  expect(c.claim("dashboard")).toBe(false);
  expect(c.claim("statistics")).toBe(false); // another placement cannot ask at once either
  advance(59);
  expect(c.claim("statistics")).toBe(false);
  advance(1);
  expect(c.claim("statistics")).toBe(true); // 60 s later
  c.release("statistics"); // fails again
  advance(119);
  expect(c.claim("feed")).toBe(false);
  advance(1);
  expect(c.claim("feed")).toBe(true); // 120 s later
  c.release("feed");
  advance(239);
  expect(c.claim("feed")).toBe(false);
  advance(1);
  expect(c.claim("feed")).toBe(true); // 240 s later
  c.release("feed");
  advance(240);
  expect(c.claim("feed")).toBe(true); // the back-off never grows beyond 240 s
  c.impression("feed"); // an ad finally shows: the back-off is forgotten
  c.release("feed");
  advance(210);
  expect(c.claim("dashboard")).toBe(true);
  // Back-off time is active time too: the background does not shorten it.
  c.release("dashboard");
  c.pause(); advance(600); c.resume();
  expect(c.claim("dashboard")).toBe(false);
});

test("a restart or another account starts a full window; a watched rewarded ad restarts it too", () => {
  const { c, advance } = clock();
  advance(205);
  c.reset(); // account change
  advance(5);
  expect(c.isEligible()).toBe(false);
  advance(205);
  expect(c.isEligible()).toBe(true);
  c.rewardedCompleted(); // the athlete chose and watched a rewarded ad
  expect(c.isEligible()).toBe(false);
  advance(209);
  expect(c.claim("dashboard")).toBe(false);
  advance(1);
  expect(c.claim("dashboard")).toBe(true);
  c.reset(); // a reset also frees an opportunity that was held
  expect(c.holder()).toBeNull();
});
