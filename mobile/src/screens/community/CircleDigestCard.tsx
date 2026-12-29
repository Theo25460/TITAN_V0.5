/* Social lot D on Android — what happened between friends since the last visit, at the top of the Fil. Behind screens.digest. It reads the
   time of the last visit (src/lib/visit.ts, per account, on this phone), asks the server digest (titan_social_digest_v1) and words it with
   src/lib/digest.ts. F38: what was read here is told once. The visit is written as soon as the digest is there; the digest itself stays the
   same until the person leaves Communauté (useDigestVisit). One row, that opens the rest; each line leads where it speaks of.
   Nothing shows when nothing happened. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import type { IconName } from "../../components/Icon";
import type { DigestLine, SocialDigest } from "../../core/cordee";
import * as api from "../../data/api";
import { useServerFlag } from "../../data/flags";
import { t, useLocale } from "../../i18n";
import { digestLines } from "../../lib/digest";
import { useOnline } from "../../lib/network";
import { loadLastVisit, saveLastVisit } from "../../lib/visit";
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

const digestKey = (owner: string) => ["social-digest", owner] as const;
/** at: when it was asked. known: this phone had seen a visit before; without one, nothing is said to be new since it. */
type Read = { digest: SocialDigest | null; at: number; known: boolean };
type Tab = { addListener?: (event: "blur" | "focus", then: () => void) => () => void; getState?: () => { index: number; routes: readonly { key: string }[] } };
/** The visit of Communauté: it ends when another tab is chosen, not when a page opens above it. The next one asks again. */
export function useDigestVisit(owner: string, navigation: object, route?: { key?: string }) {
  const qc = useQueryClient(), over = useRef(false), key = route?.key;
  useEffect(() => {
    const tab = navigation as Tab;
    if (!tab.addListener || !tab.getState || !key) return;
    const leave = tab.addListener("blur", () => { const s = tab.getState!(); over.current = s.routes[s.index]?.key !== key; });
    const back = tab.addListener("focus", () => { if (over.current) { over.current = false; void qc.resetQueries({ queryKey: digestKey(owner) }); } });
    return () => { leave(); back(); };
  }, [qc, owner, navigation, key]);
}

export function CircleDigestCard({ owner, navigation }: { owner: string; navigation: { navigate: (name: string, params?: object) => void } }) {
  useLocale();
  const online = useOnline();
  const enabled = useServerFlag("screens.digest");
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: digestKey(owner),
    queryFn: async (): Promise<Read> => {
      // Asked again during the same visit, it starts from the same moment.
      const before = qc.getQueryData<Read>(digestKey(owner)), stored = before ? null : await loadLastVisit(owner), at = Date.now();
      const known = before ? before.known : typeof stored === "number" && Number.isFinite(stored);
      return { digest: await api.fetchSocialDigest(owner, before ? before.digest?.since ?? null : known ? new Date(stored!).toISOString() : null), at, known };
    },
    enabled: enabled && online,
    retry: false,
    staleTime: 5 * 60_000,
  });
  const at = q.data?.at;
  useEffect(() => { if (at) void saveLastVisit(owner, at); }, [owner, at]);
  if (!enabled || !q.data) return null;
  const lines = digestLines(q.data.digest).filter((l) => q.data.known || l.id !== "active");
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
