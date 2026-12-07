/* B2 FF-08: what the website's shell says at the top of every page (js/app/shell.js, showVerifyAlert), said on the QG: a check asked by
   the team is waiting for an answer. Also, as the website's Recours page reads it (js/app/recours.js), a suspended account or a session
   set aside while it is checked, which can be contested. The answer and the appeal are written on the website (/recours): the app only
   tells and opens the door. Two existing reads (titan_my_verification_requests_v1, titan_my_review_state_v1); a server without them, an
   error or no connection shows nothing, as on the website. Nothing here is a sanction or decides anything. */
import { useQuery } from "@tanstack/react-query";
import { Linking, StyleSheet, View } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Icon } from "../../components/Icon";
import { T } from "../../components/Text";
import { ownerRpc } from "../../data/api";
import { useOwner } from "../../data/auth";
import { webUrl, RECOURS_URL } from "../../lib/webHub";
import { colors, space } from "../../theme/tokens";

type Verification = { open?: number } | null;
type Review = { account?: { suspended?: boolean; banned?: boolean } | null; excludedSessions?: { id: string; hasOpenAppeal?: boolean }[] | null } | null;
export type ReviewNotice = { kind: "verify" | "review"; text: string; cta: string; url: string };

/** The one notice to show, or null: an open check first (the website's exact words), then a measure that can be contested. */
export function reviewNotice(verification: Verification, review: Review): ReviewNotice | null {
  const open = Math.max(0, Number(verification?.open) || 0);
  if (open)
    return {
      kind: "verify",
      text: `${open > 1 ? "Des vérifications te sont demandées" : "Une vérification t’est demandée"} par l’équipe TITAN. Aucune sanction automatique : lis la demande et réponds.`,
      cta: "Lire et répondre",
      url: RECOURS_URL,
    };
  const sessions = Array.isArray(review?.excludedSessions) ? review!.excludedSessions! : [];
  if (review?.account?.suspended) {
    return { kind: "review", text: `Ton compte est actuellement ${review.account.banned ? "bloqué" : "suspendu"}. Si tu penses que c’est une erreur, tu peux le contester : une personne de l’équipe relit ta demande.`, cta: "Voir et contester", url: webUrl("/recours") };
  }
  if (sessions.length) {
    const all = sessions.every((s) => s.hasOpenAppeal);
    const what = sessions.length > 1 ? `${sessions.length} de tes séances sont mises à l’écart` : "Une de tes séances est mise à l’écart";
    return {
      kind: "review",
      text: `${what} des classements et des défis le temps d’une vérification. Rien n’est supprimé. ${all ? "Recours en cours : une personne de l’équipe relit ta demande." : "Si tu penses que c’est une erreur, tu peux contester."}`,
      cta: all ? "Voir mes recours" : "Voir et contester",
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
    <Card tone="flat" style={styles.card} testID="qg-review" accessibilityRole="alert">
      <View style={styles.row}>
        <Icon name="info" size={20} color={colors.tx2} />
        <T variant="small" style={{ flex: 1 }} testID="qg-review-text">{n.text}</T>
      </View>
      <Button small kind="secondary" icon="globe" label={n.cta} onPress={() => Linking.openURL(n.url).catch(() => {})} testID="qg-review-open" />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.s2 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: space.s2 },
});
