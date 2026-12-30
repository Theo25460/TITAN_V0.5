/* From the Monday of the village (migration v2-44), the same card gives twelve coins, once a day in all: by an ad here, or without any
   for TITAN+, on every phone. Taken, it leaves without a word: no countdown, no reminder, and a day missed is never spoken of.

   E3 — the optional rewarded ad of the Atelier on iPhone (AdMob unit TITAN_iOS_Rewarded_RPG, reward « Bonus RPG »), and on Android from the
   Monday of the village only. Only ever shown to a free account that could see ads, behind its own server switch (ads.ios.rewarded,
   ads.android.rewarded). On Android it may be the only ad of the application: Google's consent form then waits for the button. The athlete chooses:
   nothing is loaded before the button is pressed, nothing is relaunched after, and refusing costs nothing.
   The app grants NOTHING. Google tells our server that the ad was watched to its end (signed server-side verification,
   functions/admob-ssv.mjs) and the server adds the credits once, inside its daily and weekly ceilings; this card then reads the
   server's own status to say what really happened. A click or a closed ad is not a reward. Never XP, never a rank. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { iosCadence } from "../ads/iosCadence";
import { bannerAllowed } from "../ads/policy";
import { REWARDED_BUILD, rewardedUnit } from "../ads/rewarded";
import { adsManager, createRewarded } from "../ads/sdk";
import { useAdContext, useAdsStart, useRewardedRemote } from "../ads/useAds";
import { useOwner } from "../data/auth";
import { claimDayCoins, fetchAdRewardStatus, gainsKey, montant, useGains, type AdRewardStatus } from "../data/gains";
import { relireVillage } from "../data/village";
import { t } from "../i18n";
import { errorMessage } from "../lib/errors";
import { useMessage } from "../ui/Message";
import { Button } from "./Button";
import { Card } from "./Card";
import { T } from "./Text";

const LOAD_TIMEOUT_MS = 10_000;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

type Props = { confirmTries?: number; confirmEveryMs?: number };

/** A build without ads renders nothing, except the coins of the day for TITAN+ once the village is open. */
export function RpgBonusCard(props: Props) {
  const gains = useGains();
  if (gains?.direct) return gains.ready ? <DirectCard gains={gains} /> : null;
  return REWARDED_BUILD ? <RpgBonusCardLive {...props} /> : null;
}

/** TITAN+: the same coins, the same place, no ad. The right and the day are checked by the server. */
function DirectCard({ gains }: { gains: AdRewardStatus }) {
  const owner = useOwner(), qc = useQueryClient(), dire = useMessage();
  const [busy, setBusy] = useState(false);
  const pieces = montant(gains.bonusCredits, true);
  async function take() {
    if (busy) return;
    setBusy(true);
    try {
      const { coins } = await claimDayCoins(owner);
      dire({ text: coins > 0 ? t("profil.objets.duJour.recu", { pieces: montant(coins, true) }) : t("profil.objets.duJour.deja") });
      await Promise.all([qc.invalidateQueries(), relireVillage(owner)]);
    } catch (e) {
      dire({ text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card style={{ gap: 8 }} testID="rpg-bonus-card">
      <T variant="bodyStrong">{t("profil.objets.duJour.titre")}</T>
      <T variant="small" tone="muted">{t("profil.objets.duJour.plus", { pieces })}</T>
      <Button small kind="secondary" label={t("profil.objets.duJour.prendre", { pieces })} loading={busy} disabled={busy} onPress={take} testID="day-coins-take" />
    </Card>
  );
}

function RpgBonusCardLive({ confirmTries = 6, confirmEveryMs = 2000 }: Props) {
  const owner = useOwner();
  const qc = useQueryClient();
  const remote = useRewardedRemote(), android = Platform.OS === "android";
  const c = useAdContext();
  useAdsStart(android ? { ...c, enabled: false } : c);
  // Android: nobody was asked yet, so the button may be offered; a refusal given to Google's form closes it.
  const now = adsManager.get(), asked = !android || (now.teen === (c.teen === true) && ["ready", "denied", "unasked"].includes(now.phase));
  const allowed = remote && (c.enabled || android) && bannerAllowed({ ...c, now: Date.now(), ...(asked ? {} : { consent: true, sdkReady: true }) }).ok;
  const unitId = rewardedUnit();
  const status = useQuery({ queryKey: gainsKey(owner), queryFn: () => fetchAdRewardStatus(owner), enabled: allowed && !!unitId, retry: false, staleTime: 30_000 });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const alive = useRef(true);
  const running = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  // The server function does not exist (migration not applied) or cannot be read: no card rather than a button that cannot reward.
  if ((!allowed && !(android && note)) || !unitId || !status.data) return null;
  const s = status.data, coins = s.coins === true;
  if (android && !coins) return null;
  // Taken: the card has nothing more to say, once the athlete has read what the server gave.
  if (coins && !s.ready && !note) return null;

  async function watch() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setNote(null);
    const before = s;
    const offs: (() => void)[] = [];
    try {
      // The form of Google, when it has not been answered yet: never before the athlete asked for an ad.
      if (android) {
        const { phase, canRequestAds } = await adsManager.start(c.teen === true);
        if (!alive.current) return;
        if (phase !== "ready" || !canRequestAds) return setNote(t("adventure.bonus.none"));
      }
      const outcome = await new Promise<"earned" | "closed" | "none">((resolve) => {
        let earned = false;
        let settled = false;
        const done = (o: "earned" | "closed" | "none") => { if (!settled) { settled = true; resolve(o); } };
        let ad: ReturnType<typeof createRewarded>;
        try {
          ad = createRewarded(unitId as string, owner);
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
      if (!android) iosCadence.rewardedCompleted();
      // The reward is the server's: wait for Google's callback to land, then say what the server recorded.
      for (let i = 0; i < confirmTries && alive.current; i++) {
        await wait(confirmEveryMs);
        const now = await fetchAdRewardStatus(owner).catch(() => null);
        if (!alive.current) return;
        if (now && now.lastAt && now.lastAt !== before.lastAt) {
          qc.setQueryData(gainsKey(owner), now);
          await qc.invalidateQueries();
          const credits = now.lastCredits ?? 0;
          if (now.coins) return setNote(now.lastOutcome === "granted" && credits > 0 ? t("profil.objets.duJour.recu", { pieces: montant(credits, true) }) : t("profil.objets.duJour.deja"));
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
      <T variant="bodyStrong">{t(coins ? "profil.objets.duJour.titre" : "adventure.bonus.title")}</T>
      <T variant="small" tone="muted">{coins ? t("profil.objets.duJour.pub", { pieces: montant(s.bonusCredits, true) }) : t("adventure.bonus.body", { credits: s.bonusCredits })}</T>
      {s.left > 0 && allowed ? (
        <>
          {coins ? null : <T variant="small" tone="faint">{t("adventure.bonus.left", { n: s.left })}</T>}
          <Button small kind="secondary" label={busy ? t("adventure.bonus.loading") : t("adventure.bonus.watch")} loading={busy} disabled={busy} onPress={watch} testID="rpg-bonus-watch" />
        </>
      ) : coins ? null : (
        <T variant="small" tone="faint" testID="rpg-bonus-done">{t("adventure.bonus.doneToday")}</T>
      )}
      {note ? <T variant="small" accessibilityRole="alert" testID="rpg-bonus-note">{note}</T> : null}
    </Card>
  );
}
