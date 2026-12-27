/* Social lot D on Android — what happened between friends since the last visit, at the top of the Fil. Behind screens.digest. It reads the
   same last-visit time as the QG card (src/lib/visit.ts, per account, on this phone) without writing it, asks the server digest
   (titan_social_digest_v1) and words it with the website's module. One row, that opens the rest; each line leads where it speaks of.
   Nothing shows when nothing happened. */
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import type { IconName } from "../../components/Icon";
import { SocialDigestWords, type DigestLine } from "../../core/cordee";
import * as api from "../../data/api";
import { useServerFlag } from "../../data/flags";
import { t, useLocale } from "../../i18n";
import { useOnline } from "../../lib/network";
import { loadLastVisit } from "../../lib/visit";
import { navigateHref } from "../../navigation/href";
import { sheetsClosed } from "../../ui/modalTurn";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Mark } from "./parts";

const ICON: Record<DigestLine["kind"], IconName> = { celebrate: "medal", together: "route", circle: "heart", memory: "compass", suggest: "sparkle" };
/** Un sommet atteint donne un titre d'expédition : son insigne l'annonce. */
const dessin = (l: DigestLine) => (l.id.startsWith("summit-") ? "expedition" : undefined);
/** An anchor of the website's Communauté, or a whole address. */
const address = (href: string) => (href.startsWith("#") ? `/social${href}` : href);

export function CircleDigestCard({ owner, navigation }: { owner: string; navigation: { navigate: (name: string, params?: object) => void } }) {
  useLocale();
  const online = useOnline();
  const enabled = useServerFlag("screens.digest");
  const [open, setOpen] = useState(false);
  const q = useQuery({
    queryKey: ["social-digest", owner],
    queryFn: async () => {
      const since = await loadLastVisit(owner);
      return api.fetchSocialDigest(owner, typeof since === "number" && Number.isFinite(since) ? new Date(since).toISOString() : null);
    },
    enabled: enabled && online,
    retry: false,
    staleTime: 5 * 60_000,
  });
  if (!enabled || !q.data || !SocialDigestWords.hasNews(q.data)) return null;
  const lines: DigestLine[] = SocialDigestWords.lines(q.data).filter((l) => l.kind !== "suggest");
  const [first] = lines;
  if (!first) return null;
  const go = (l: DigestLine) => navigateHref(navigation, address(l.href));
  const later = (l: DigestLine) => async () => { setOpen(false); await sheetsClosed(); go(l); };
  const only = lines.length === 1;
  return (
    <View testID="circle-digest">
      <ListRow visual={<Mark icon={ICON[first.kind]} dessin={only ? dessin(first) : undefined} />} title={only ? first.text : t("community.digest.title")} detail={only ? undefined : t("community.digest.more", { count: lines.length })} onPress={() => (only ? go(first) : setOpen(true))} last testID="digest-open" />
      <LocalSheet visible={open} onClose={() => setOpen(false)} title={t("community.digest.title")}>
        <View>{lines.map((l, i) => <ListRow key={l.id} visual={<Mark icon={ICON[l.kind]} dessin={dessin(l)} framed={false} />} title={l.text} onPress={later(l)} last={i === lines.length - 1} testID={`digest-${l.id}`} />)}</View>
      </LocalSheet>
    </View>
  );
}
