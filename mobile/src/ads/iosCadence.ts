/* E3 — the single advertising clock of the iPhone app (owner decision of 8 December 2026). Pure and injected with its clock, so
   every rule is tested without a device:
   - nothing before `intervalMs` of ACTIVE use after the app opens (210 s by default, tunable between 180 and 240 s);
   - then at most ONE non-voluntary ad per window, all placements together — never one per screen;
   - the window restarts at the last ad really DISPLAYED (an impression), never at a request;
   - time in the background does not count, and nothing is caught up: a long absence still gives one ad, not several;
   - the clock only makes an ad ELIGIBLE. It never shows one: a compatible screen asks when the athlete arrives on it (`claim`),
     and an opportunity that is not taken is simply lost;
   - a request that fails (no fill, error, offline) or a screen left before the ad showed is not retried in a loop: the next
     request waits a bounded back-off (60 s, 120 s, then 240 s of active use);
   - a rewarded ad the athlete chose and watched restarts the window too: no imposed ad right after it;
   - the state lives in memory: a restart or another account starts a full window again (conservative on purpose). */
export type CadenceConfig = { intervalMs: number; bannerVisibleMs: number; backoffMs: number[] };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const seconds = (raw: string | undefined, fallback: number, min: number, max: number) => {
  const parsed = Number.parseInt(raw ?? "", 10);
  return clamp(Number.isFinite(parsed) ? parsed : fallback, min, max) * 1000;
};

/** The centralised configuration. The two variables are local build settings; values outside the owner's ranges are brought back inside. */
export const IOS_CADENCE: CadenceConfig = {
  intervalMs: seconds(process.env.EXPO_PUBLIC_TITAN_IOS_AD_INTERVAL_SEC, 210, 180, 240),
  bannerVisibleMs: seconds(process.env.EXPO_PUBLIC_TITAN_IOS_AD_BANNER_SEC, 25, 20, 30),
  backoffMs: [60_000, 120_000, 240_000],
};
export const cadenceConfig = (interval?: string, banner?: string): CadenceConfig => ({
  intervalMs: seconds(interval, 210, 180, 240), bannerVisibleMs: seconds(banner, 25, 20, 30), backoffMs: [60_000, 120_000, 240_000],
});

export function createCadence(config: CadenceConfig = IOS_CADENCE, now: () => number = () => Date.now()) {
  let active = false; // the app is in the foreground
  let since = 0; // when the current active stretch began
  let banked = 0; // active milliseconds counted before the current stretch, since the last impression
  let holder: string | null = null; // the slot that holds the window's single opportunity
  let displayed = false; // the holder's ad was really displayed
  let failures = 0;
  let notBefore = 0; // active milliseconds before which no new request is made (back-off)

  const activeMs = () => banked + (active ? Math.max(0, now() - since) : 0);
  const restart = () => {
    banked = 0;
    since = now();
    failures = 0;
    notBefore = 0;
  };

  return {
    activeMs,
    /** The app came to the foreground. */
    resume() {
      if (active) return;
      active = true;
      since = now();
    },
    /** The app left the foreground: the stretch is banked, the time away will not count. */
    pause() {
      if (!active) return;
      banked += Math.max(0, now() - since);
      active = false;
    },
    /** App start or another account: a full window again, and no opportunity held. */
    reset() {
      holder = null;
      displayed = false;
      restart();
    },
    isEligible: () => holder === null && activeMs() >= Math.max(config.intervalMs, notBefore),
    holder: () => holder,
    /** A compatible screen the athlete just arrived on asks for the window's opportunity. True = this slot may request ONE ad. */
    claim(slot: string): boolean {
      if (holder !== null || activeMs() < Math.max(config.intervalMs, notBefore)) return false;
      holder = slot;
      displayed = false;
      return true;
    },
    /** The holder's ad is on screen: the window restarts now. */
    impression(slot: string) {
      if (holder !== slot || displayed) return;
      displayed = true;
      restart();
    },
    /** The holder gives the opportunity back: its ad ended, or it never showed (then the next request waits a back-off). */
    release(slot: string) {
      if (holder !== slot) return;
      holder = null;
      if (!displayed) {
        notBefore = activeMs() + config.backoffMs[Math.min(failures, config.backoffMs.length - 1)]!;
        failures++;
      }
      displayed = false;
    },
    /** A rewarded ad the athlete chose was watched to its end: no imposed ad right after it. */
    rewardedCompleted() {
      restart();
    },
  };
}
export type Cadence = ReturnType<typeof createCadence>;

/** The app's one clock. */
export const iosCadence = createCadence();
