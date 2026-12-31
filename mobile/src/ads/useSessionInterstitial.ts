import { useCallback, useEffect, useRef } from "react";
import { useOwner } from "../data/auth";
import { houseScreen } from "./house";
import { countSession, houseScreenAllowed, interstitialAllowed, recordShown, type AdState } from "./policy";
import { sessionInterstitial } from "./sdk";
import { updateAdState } from "./store";
import { useAdContext, useAdsStart } from "./useAds";

/** After-session advertising, from the result screen only.
    - counts the session once it is CONFIRMED by the server (never a queued or failed save);
    - preloads in the background when the policy could allow one;
    - at "Terminer", shows it only if it is already loaded and every ceiling allows it. When Google has none, or is not asked at all (13-14, age not said), our
      own screen for TITAN+ takes the same turn (HouseAd.tsx); an ad still on its way is not waited for: the user simply leaves;
    - never after a new record (`celebrate`): that moment belongs to the athlete, and the session does not use up the turn;
    - only while the server switches ads.android and ads.android.interstitial are open.
    The caller always navigates itself: this hook never blocks, delays or replaces the user's action. */
export function useSessionInterstitial(eventId: string, confirmed: boolean, countable: boolean) {
  const owner = useOwner();
  const c = useAdContext();
  useAdsStart(c);
  const state = useRef<{ owner: string; eventId: string; value: AdState } | null>(null);
  const showing = useRef(false);
  const ctx = useRef(c);
  ctx.current = { ...c, now: Date.now(), busy: !confirmed || !countable };

  useEffect(() => {
    state.current = null;
    if (!confirmed || !countable || !eventId) return;
    let alive = true;
    (async () => {
      const s = await updateAdState(owner, (previous) => countSession(previous, eventId));
      if (!alive) return;
      state.current = { owner, eventId, value: s };
      if (alive && c.enabled && c.interstitial && interstitialAllowed(s, { ...ctx.current, busy: false }, true).ok) sessionInterstitial.prepare();
    })().catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, eventId, confirmed, countable, c.enabled, c.interstitial, c.sdkReady, c.consent, c.premium]);

  return useCallback(async (opts?: { celebrate?: boolean }) => {
    if (showing.current || opts?.celebrate) return false;
    try {
      const current = state.current;
      // An unread/stale result is skipped immediately: never await storage and show after the transition.
      if (!confirmed || !countable || !current || current.owner !== owner || current.eventId !== eventId) return false;
      const s = current.value;
      if (!ctx.current.enabled || !ctx.current.interstitial) return false;
      const google = interstitialAllowed(s, ctx.current, sessionInterstitial.isReady()).ok;
      if (!google && !houseScreenAllowed(s, ctx.current, sessionInterstitial.isPending()).ok) return false;
      showing.current = true;
      const shown = google ? await sessionInterstitial.show() : houseScreen.show(owner);
      if (shown) {
        state.current = { owner, eventId, value: recordShown(s, Date.now()) };
        await updateAdState(owner, (latest) => recordShown(latest, Date.now()));
      }
      return shown;
    } catch {
      return false;
    } finally {
      showing.current = false;
    }
  }, [owner, eventId, confirmed, countable]);
}
