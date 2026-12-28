/* AUD-21: the picture a proud moment becomes — a 9:16 story card (rendered at 360×640, captured at 1080×1920). The lake,
   one dominant number in ink, the week in notches and the site address. Amber for a record alone (F39). */
import { forwardRef } from "react";
import { View } from "react-native";
import { feuille } from "../theme/mode";
import { colors, space, textStyles } from "../theme/tokens";
import { Lac } from "../ui/Lac";
import { Brand } from "./Brand";
import { Icon, type IconName } from "./Icon";
import { T } from "./Text";
import { t } from "../i18n";

export type ShareCardData = {
  eyebrow: string;
  title: string;
  value: string;
  caption?: string | null;
  facts?: [string, string][];
  icon?: IconName;
  week?: { done: number; target: number } | null;
  record?: boolean;
};

export const SHARE_CARD_SIZE = { width: 360, height: 640 } as const;

export const ShareCard = forwardRef<View, { data: ShareCardData }>(function ShareCard({ data }, ref) {
  const accent = data.record ? colors.am : colors.tx;
  const notches = data.week ? Math.max(data.week.target, data.week.done) : 0;
  return (
    <View ref={ref} collapsable={false} style={styles.card} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ flex: 1 }}><Lac height="100%" width={SHARE_CARD_SIZE.width} rounded={false} />
        <View style={styles.sky}>
          <View style={styles.row}>
            {data.icon ? <Icon name={data.icon} size={26} color={accent} /> : null}
            <T variant="eyebrow" color={accent}>{data.eyebrow}</T>
          </View>
          <T variant="h2" color={colors.tx}>{data.title}</T>
        </View>
      </View>
      <View style={styles.body}>
      <View style={{ gap: space.s2 }}>
        <T style={[styles.value, { color: accent }]} numberOfLines={1} adjustsFontSizeToFit>{data.value}</T>
        {data.caption ? <T variant="small" color={colors.tx2}>{data.caption}</T> : null}
        {data.facts?.length ? (
          <View style={styles.facts}>
            {data.facts.slice(0, 3).map(([k, v]) => (
              <View key={k} style={{ flex: 1, gap: 2 }}>
                <T variant="caption" color={colors.tx3}>{k}</T>
                <T variant="bodyStrong" color={colors.tx}>{v}</T>
              </View>
            ))}
          </View>
        ) : null}
        {data.week ? (
          <View style={{ gap: space.s2 }}>
            <T variant="caption" color={colors.tx3}>{t("session.shareCard.week", { done: data.week.done, goal: data.week.target })}</T>
            <View style={styles.row}>
              {Array.from({ length: notches }, (_, i) => (
                <View key={i} style={[styles.notch, i < data.week!.done && { backgroundColor: accent, borderColor: accent }]} />
              ))}
            </View>
          </View>
        ) : null}
      </View>
      <View style={styles.foot}>
        <Brand size={24} />
        <T variant="caption" color={colors.tx3}>titan-app.fr</T>
      </View>
      </View>
    </View>
  );
});

const styles = feuille(() => ({
  card: { width: SHARE_CARD_SIZE.width, height: SHARE_CARD_SIZE.height, backgroundColor: colors.bg, overflow: "hidden" },
  // Le lac prend toute la place que le texte laisse ; le titre se lit dans son ciel. Aucun vide entre les deux.
  sky: { position: "absolute", top: 0, left: 0, right: 0, padding: space.s6, gap: space.s2 },
  body: { padding: space.s6, gap: space.s6 },
  foot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  row: { flexDirection: "row", alignItems: "center", gap: space.s2 },
  value: { ...textStyles.figureHuge },
  facts: { flexDirection: "row", gap: space.s3, paddingTop: space.s3, borderTopWidth: 1, borderTopColor: colors.line },
  notch: { flex: 1, height: 10, borderRadius: 5, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bg3 },
}));
