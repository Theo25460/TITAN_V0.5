/* E3 — the optional rewarded ad of the Atelier on iPhone (AdMob unit TITAN_iOS_Rewarded_RPG, reward « Bonus RPG »).
   Only ever shown to a free account that could see ads, behind its own server switch (ads.ios.rewarded). The athlete chooses:
   nothing is loaded before the button is pressed, nothing is relaunched after, and refusing costs nothing.
   The app grants NOTHING. Google tells our server that the ad was watched to its end (signed server-side verification,
   functions/admob-ssv.mjs) and the server adds the credits once, inside its daily and weekly ceilings; this card then reads the
   server's own status to say what really happened. A click or a closed ad is not a reward. Never XP, never a rank. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { IOS_ADS_BUILD, iosUnitId } from "../ads/iosAdIds";
import { iosCadence } from "../ads/iosCadence";
import { bannerAllowed } from "../ads/policy";
import { createIosRewarded } from "../ads/sdk";
import { useAdContext, useAdsStart, useIosRewardedRemote } from "../ads/useAds";
import { ownerRpc } from "../data/api";
import { useOwner } from "../data/auth";
import { t } from "../i18n";
import { Button } from "./Button";
import { Card } from "./Card";
import { T } from "./Text";

export type AdRewardStatus = { today: number; dailyMax: number; left: number; bonusCredits: number; lastAt: string | null; lastCredits: number | null; lastOutcome: string | null };
export const fetchAdRewardStatus = (owner: string) => ownerRpc<AdRewardStatus>(owner, "titan_ad_reward_status_v1", {});
const LOAD_TIMEOUT_MS = 10_000;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

type Props = { confirmTries?: number; confirmEveryMs?: number };

/** A build without iPhone ads renders nothing and reads nothing from the server. */
export function RpgBonusCard(props: Props) {
  return IOS_ADS_BUILD ? <RpgBonusCardLive {...props} /> : null;
}

function RpgBonusCardLive({ confirmTries = 6, confirmEveryMs = 2000 }: Props) {
  const owner = useOwner();
  const qc = useQueryClient();
  const remote = useIosRewardedRemote();
  const c = useAdContext();
  useAdsStart(c);
  const allowed = remote && c.enabled && bannerAllowed({ ...c, now: Date.now() }).ok;
  const unitId = iosUnitId("rewardedRpg");
  const status = useQuery({ queryKey: ["ad-reward", owner], queryFn: () => fetchAdRewardStatus(owner), enabled: allowed && !!unitId, retry: false, staleTime: 30_000 });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const alive = useRef(true);
  const running = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  // The server function does not exist (migration not applied) or cannot be read: no card rather than a button that cannot reward.
  if (!allowed || !unitId || !status.data) return null;
  const s = status.data;

  async function watch() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setNote(null);
    const before = s;
    const offs: (() => void)[] = [];
    try {
      const outcome = await new Promise<"earned" | "closed" | "none">((resolve) => {
        let earned = false;
        let settled = false;
        const done = (o: "earned" | "closed" | "none") => { if (!settled) { settled = true; resolve(o); } };
        let ad: ReturnType<typeof createIosRewarded>;
        try {
          ad = createIosRewarded(unitId as string, owner);
        } catch {
          return done("none");
        }
        const timer = setTimeout(() => done("none"), LOAD_TIMEOUT_MS);
        offs.push(() => clearTimeout(timer));
        offs.push(ad.onLoaded(() => { clearTimeout(timer); ad.show().catch(() => done("none")); }));
        offs.push(ad.onEarned(() => { earned = true; }));
        offs.push(ad.onClosed(() => done(earned ? "earned" : "closed")));
        offs.push(ad.onError(() => done("none")));
        ad.load();
      });
      if (!alive.current) return;
      if (outcome === "none") return setNote(t("adventure.bonus.none"));
      if (outcome === "closed") return setNote(t("adventure.bonus.closedEarly"));
      // Watched to the end by choice: no imposed ad right after it.
      iosCadence.rewardedCompleted();
      // The reward is the server's: wait for Google's callback to land, then say what the server recorded.
      for (let i = 0; i < confirmTries && alive.current; i++) {
        await wait(confirmEveryMs);
        const now = await fetchAdRewardStatus(owner).catch(() => null);
        if (!alive.current) return;
        if (now && now.lastAt && now.lastAt !== before.lastAt) {
          qc.setQueryData(["ad-reward", owner], now);
          await qc.invalidateQueries();
          const credits = now.lastCredits ?? 0;
          return setNote(now.lastOutcome !== "granted" ? t("adventure.bonus.doneToday") : credits > 0 ? t("adventure.bonus.granted", { credits }) : t("adventure.bonus.capped"));
        }
      }
      if (alive.current) setNote(t("adventure.bonus.pending"));
    } finally {
      offs.forEach((off) => off());
      running.current = false;
      if (alive.current) setBusy(false);
    }
  }

  return (
    <Card style={{ gap: 8 }} testID="rpg-bonus-card">
      <T variant="bodyStrong">{t("adventure.bonus.title")}</T>
      <T variant="small" tone="muted">{t("adventure.bonus.body", { credits: s.bonusCredits })}</T>
      {s.left > 0 ? (
        <>
          <T variant="caption" tone="faint">{t("adventure.bonus.left", { n: s.left })}</T>
          <Button small kind="secondary" label={busy ? t("adventure.bonus.loading") : t("adventure.bonus.watch")} loading={busy} disabled={busy} onPress={watch} testID="rpg-bonus-watch" />
        </>
      ) : (
        <T variant="caption" tone="faint" testID="rpg-bonus-done">{t("adventure.bonus.doneToday")}</T>
      )}
      {note ? <T variant="small" accessibilityRole="alert" testID="rpg-bonus-note">{note}</T> : null}
    </Card>
  );
}
