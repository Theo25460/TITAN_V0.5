/* What TITAN gives from the Monday of the village (migration v2-44). The amounts are the server's: this file only reads them.
   Nothing is asked while the village is closed, and an older server leaves every screen as it is. */
import { useQuery } from "@tanstack/react-query";
import { t } from "../i18n";
import { Format } from "../core";
import { ownerRpc } from "./api";
import { useOwner } from "./auth";
import { queryClient } from "./queryClient";
import { useVillageOuvert } from "./village";

export type AdRewardStatus = { today: number; dailyMax: number; left: number; bonusCredits: number; lastAt: string | null; lastCredits: number | null; lastOutcome: string | null; coins?: boolean; direct?: boolean; ready?: boolean; week?: number };
export const gainsKey = (owner: string) => ["ad-reward", owner];
export const fetchAdRewardStatus = (owner: string) => ownerRpc<AdRewardStatus>(owner, "titan_ad_reward_status_v1", {});
export const claimDayCoins = (owner: string) => ownerRpc<{ coins: number; balance: number; day: string }>(owner, "titan_day_coins_claim_v1", {});

/** The gains of the Monday, or null: before it, while the village is closed, or when they cannot be read. */
export function useGains(): AdRewardStatus | null {
  const owner = useOwner(), village = useVillageOuvert();
  const q = useQuery({ queryKey: gainsKey(owner), queryFn: () => fetchAdRewardStatus(owner), enabled: village, retry: false, staleTime: 30_000 }, queryClient);
  return village && q.data?.coins ? q.data : null;
}

/** One balance, one word: « pièces » once the village is open, « crédits » before. */
export const montant = (n: number, pieces: boolean) => t(pieces ? "profil.pieces" : "profil.credits", { count: Math.round(n), n: Format.number(n) });
export { useVillageOuvert as usePieces } from "./village";
