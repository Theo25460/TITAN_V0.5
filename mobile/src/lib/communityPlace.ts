/* Where a website address of Communauté lands in the app: the same names (?vue=…), the same anchors (#defis, #amis, #inviter…). */
import type { CommunityParams, CommunityPlace } from "../navigation/types";

const PLACES: readonly CommunityPlace[] = ["fil", "defis", "clubs", "amis", "equipe", "club", "cordee", "sortie"];
/** The anchors of the website's page, those of the addresses sent before it had views included. */
const ANCHORS: Record<string, CommunityParams> = {
  moments: { vue: "fil" }, amis: { vue: "amis" }, inviter: { vue: "amis", sheet: "invite" },
  defis: { vue: "defis" }, duels: { vue: "defis" }, duo: { vue: "defis" }, cordee: { vue: "defis" }, expedition: { vue: "defis" },
  guilde: { vue: "clubs" }, clubs: { vue: "clubs" },
};
const KEPT = ["ami", "guilde", "invitation", "defi", "rdv", "id", "epreuve"] as const;

export const isCommunityPlace = (v: unknown): v is CommunityPlace => PLACES.includes(v as CommunityPlace);

/** What an address asks: its query first, else its anchor. Nothing asked: undefined, and the tab stays where it was. */
export function communityPlace(query: Record<string, string>, fragment?: string): CommunityParams | undefined {
  const params: CommunityParams = {};
  for (const k of KEPT) if (query[k]) params[k] = query[k];
  if (isCommunityPlace(query.vue)) params.vue = query.vue;
  if (Object.keys(params).length) return params;
  return ANCHORS[fragment ?? ""];
}

/** The same, for a link opened from outside: an anchor written as a query. */
export function communityAnchor(fragment?: string): string {
  const params = ANCHORS[fragment ?? ""];
  return params ? `?${Object.entries(params).map(([k, v]) => `${k}=${v}`).join("&")}` : "";
}
