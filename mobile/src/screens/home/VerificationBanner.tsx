/* B2 FF-08: what the website's shell says at the top of every page (js/app/shell.js, showVerifyAlert), said on the Accueil, in one line: a check asked by
   the team is waiting for an answer. Also, as the website's Recours page reads it (js/app/recours.js), a suspended account or a session
   set aside while it is checked, which can be contested. The answer and the appeal are written on the website (/recours): the app only
   tells and opens the door. Two existing reads (titan_my_verification_requests_v1, titan_my_review_state_v1); a server without them, an
   error or no connection shows nothing, as on the website. Nothing here is a sanction or decides anything. */
import { useQuery } from "@tanstack/react-query";
import { Linking, View } from "react-native";
import { ownerRpc } from "../../data/api";
import { useOwner } from "../../data/auth";
import { webUrl, RECOURS_URL } from "../../lib/webHub";
import { t } from "../../i18n";
import { Banner } from "../../ui/Rows";

type Verification = { open?: number } | null;
type Review = { account?: { suspended?: boolean; banned?: boolean } | null; excludedSessions?: { id: string; hasOpenAppeal?: boolean }[] | null } | null;
export type ReviewNotice = { kind: "verify" | "review"; text: string; cta: string; url: string };

/** The one notice to show, or null: an open check first (the detail is on the website's page), then a measure that can be contested. */
export function reviewNotice(verification: Verification, review: Review): ReviewNotice | null {
  const open = Math.max(0, Number(verification?.open) || 0);
  if (open)
    return {
      kind: "verify",
      text: t("accueil.avis.verifier", { count: open }),
      cta: t("accueil.avis.repondre"),
      url: RECOURS_URL,
    };
  const sessions = Array.isArray(review?.excludedSessions) ? review!.excludedSessions! : [];
  if (review?.account?.suspended) {
    return { kind: "review", text: t(review.account.banned ? "accueil.avis.bloque" : "accueil.avis.suspendu"), cta: t("accueil.avis.contester"), url: webUrl("/recours") };
  }
  if (sessions.length) {
    const all = sessions.every((s) => s.hasOpenAppeal);
    return {
      kind: "review",
      text: t("accueil.avis.ecartee", { count: sessions.length }),
      cta: t(all ? "accueil.avis.recours" : "accueil.avis.contester"),
      url: webUrl("/recours"),
    };
  }
  return null;
}

export const reviewKey = (owner: string) => ["review-notice", owner] as const;

export function VerificationBanner() {
  const owner = useOwner();
  const q = useQuery({
    queryKey: reviewKey(owner),
    queryFn: async () => {
      // Each read is optional: an older server without one of them simply shows nothing for it.
      const [verification, review] = await Promise.all([
        ownerRpc<Verification>(owner, "titan_my_verification_requests_v1", {}).catch(() => null),
        ownerRpc<Review>(owner, "titan_my_review_state_v1", {}).catch(() => null),
      ]);
      return reviewNotice(verification, review);
    },
    staleTime: 5 * 60_000, // the website checks again after five minutes, too
    retry: false,
  });
  const n = q.data;
  if (!n) return null;
  return (
    <View testID="qg-review" accessibilityRole="alert">
      <Banner text={n.text} action={n.cta} onAction={() => void Linking.openURL(n.url).catch(() => {})} />
    </View>
  );
}
