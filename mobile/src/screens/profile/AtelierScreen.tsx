import { useQueryClient } from "@tanstack/react-query";
import { useNavigation } from "@react-navigation/native";
import { useState } from "react";
import { Image, Platform, StyleSheet, View } from "react-native";
import { Alert } from "../../components/Dialog";
import { Avatar } from "../../components/Avatar";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { RpgBonusCard } from "../../components/RpgBonusCard";
import { Sheet } from "../../components/Sheet";
import { ProgressBar } from "../../components/Progress";
import { Screen } from "../../components/Screen";
import { Section } from "../../components/Section";
import { Segmented } from "../../components/Segmented";
import { ErrorState, LoadingCards } from "../../components/States";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Format } from "../../core";
import { CARD_STYLES, MAP_OVERLAYS } from "../../core/cosmetics";
import { worldImages } from "../../core/images";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { keys, useAdventure, useAtelier } from "../../data/hooks";
import { errorMessage } from "../../lib/errors";
import { IOS_BILLING_BUILD } from "../../lib/appleBilling";
import { useOnline } from "../../lib/network";
import { t, useLocale } from "../../i18n";
import { colors, radius, space } from "../../theme/tokens";

type Slot = "frame" | "map" | "card";
const SLOTS: Slot[] = ["frame", "map", "card"];
const slotLabel = (slot: Slot) => (slot === "frame" ? t("adventure.atelier.frames") : slot === "map" ? t("adventure.atelier.maps") : t("adventure.atelier.cards"));

/** Where TITAN+ can be bought in the app: Android, and an iPhone build with App Store purchases. */
const plusOffered = () => Platform.OS !== "ios" || IOS_BILLING_BUILD;

function statusOf(item: api.AtelierItem, equipped: boolean) {
  if (equipped) return t("adventure.atelier.equipped");
  if (item.owned) return t("adventure.atelier.owned");
  if (item.unlock === "credits") return t("adventure.atelier.price", { price: Format.number(item.price) });
  if (item.unlock === "rank") return t("adventure.atelier.rankReward", { level: item.min_level });
  // E4.1 (REPO-B1-20): TITAN+ is on sale on Android (Play, since 19/11) and in an iPhone build with App Store purchases (E3,
  // decision A1); the piece says it comes with TITAN+, as on the website. An iPhone build without purchases never announces it.
  if (item.unlock === "plus") return plusOffered() ? t("adventure.atelier.plusIncluded") : t("adventure.atelier.locked");
  return t("adventure.atelier.locked");
}

function Piece({ item, avatar, level, large = false }: { item: api.AtelierItem; avatar?: string | null; level: number; large?: boolean }) {
  const card = CARD_STYLES[item.cosmetic];
  const overlay = MAP_OVERLAYS[item.cosmetic];
  return (
    <View style={[styles.preview, large && { height: 164 }]} importantForAccessibility="no-hide-descendants">
      {item.slot === "frame" ? <Avatar id={avatar} frame={item.cosmetic} size={large ? 116 : 58} />
        : item.slot === "map" ? <View style={styles.mapPrev}>
          <Image source={worldImages.valley} style={styles.mapArt} resizeMode="cover" accessibilityIgnoresInvertColors />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: overlay?.color, opacity: overlay?.opacity ?? 0 }]} />
        </View> : <View style={[styles.cardPrev, large && { width: "85%", height: 128, padding: 16 }, { backgroundColor: card?.bg, borderColor: card?.line }]}>
          <T variant="caption" color={card?.ac}>TITAN</T>
          <T variant={large ? "h2" : "bodyStrong"} color={card?.tx}>{t("adventure.atelier.level", { level })}</T>
        </View>}
    </View>
  );
}

/** Cosmetics only, bought with credits earned by training; possession and appearance are decided by the server. */
export function AtelierScreen() {
  const navigation = useNavigation();
  useLocale();
  const owner = useOwner();
  const qc = useQueryClient();
  const q = useAtelier();
  const adventure = useAdventure().data;
  const toast = useToast();
  const online = useOnline();
  const [slot, setSlot] = useState<Slot>("frame");
  const [busy, setBusy] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const a = q.data;

  async function refresh() {
    await Promise.all([qc.invalidateQueries({ queryKey: keys.atelier(owner) }), qc.invalidateQueries({ queryKey: keys.profile(owner) }), qc.invalidateQueries({ queryKey: keys.adventure(owner) })]);
  }

  async function equip(item: api.AtelierItem) {
    setBusy(item.id);
    try {
      await api.setAppearance(owner, item.slot, item.id);
      await refresh();
      toast({ kind: "ok", title: t("adventure.atelier.equippedToast", { name: item.name }) });
    } catch (e) {
      toast({ kind: "err", title: t("adventure.atelier.equipFailed"), message: errorMessage(e) });
    } finally {
      setBusy(null);
    }
  }

  function buy(item: api.AtelierItem) {
    Alert.alert(t("adventure.atelier.buyTitle", { name: item.name }), t("adventure.atelier.buyMessage", { price: Format.number(item.price) }), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("adventure.atelier.buyConfirm", { price: item.price }),
        onPress: async () => {
          setBusy(item.id);
          try {
            await api.purchaseItem(owner, item.id);
            // The exchange is done once the server accepted it. Putting the piece on is a second request: if it fails, the
            // player keeps the piece and is told it is not worn yet, instead of believing it is (it was swallowed before).
            const worn = await api.setAppearance(owner, item.slot, item.id).then(() => true, () => false);
            await refresh();
            toast(worn
              ? { kind: "ok", title: t("adventure.atelier.addedEquipped", { name: item.name }) }
              : { kind: "ok", title: t("adventure.atelier.added", { name: item.name }), message: t("adventure.atelier.notWorn") });
          } catch (e) {
            toast({ kind: "err", title: t("adventure.atelier.buyFailed"), message: errorMessage(e) });
            await refresh();
          } finally {
            setBusy(null);
          }
        },
      },
    ]);
  }

  if (q.isLoading && !a) return <Screen><LoadingCards /></Screen>;
  if (!a) return <Screen><ErrorState error={q.error} onRetry={() => q.refetch()} /></Screen>;

  const items = a.items.filter((i) => i.slot === slot);
  const equipped = a.appearance?.[slot];
  const piece = items.find(item => item.id === selected);
  const level = adventure?.level ?? a.level;

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <Card tone="amber" style={{ gap: 6 }}>
        <T variant="eyebrow" tone="amber">
          {t("adventure.atelier.credits")}
        </T>
        <T variant="numLarge" tone="amber">
          {Format.number(a.credits)}
        </T>
        <T variant="small">{t("adventure.atelier.creditsNote")}</T>
        <View style={{ gap: 4 }}>
          <T variant="caption" tone="faint">
            {t("adventure.atelier.week", { credits: Format.number(a.week_credits), cap: Format.number(a.week_credit_cap) })}
          </T>
          <ProgressBar value={a.week_credits / Math.max(1, a.week_credit_cap)} color={colors.am} height={5} accessibilityLabel={t("adventure.atelier.weekA11y")} />
        </View>
      </Card>
      {/* E3, iPhone only: the optional rewarded ad (server switch ads.ios.rewarded). Renders nothing anywhere else. */}
      {Platform.OS === "ios" ? <RpgBonusCard /> : null}
      <Segmented value={slot} onChange={setSlot} options={SLOTS.map((s) => ({ value: s, label: slotLabel(s) }))} accessibilityLabel={t("adventure.atelier.category")} />
      {!online ? <T variant="caption" tone="warn">{t("adventure.atelier.offline")}</T> : null}
      <Section title={slotLabel(slot)}>
        <View style={styles.grid}>
          {items.map((item) => {
            const isOn = equipped === item.cosmetic;
            const status = statusOf(item, isOn);
            return (
              <Card key={item.id} style={styles.item} onPress={() => setSelected(item.id)}
                testID={`atelier-preview-${item.id}`} accessibilityLabel={t("adventure.atelier.itemA11y", { name: item.name, status })}>
                <Piece item={item} avatar={adventure?.avatar} level={level} />
                <T variant="bodyStrong">{item.name}</T>
                <T variant="caption" tone={isOn ? "accent" : "muted"}>{status}</T>
              </Card>
            );
          })}
        </View>
      </Section>
      <T variant="caption" tone="faint">
        {t("adventure.atelier.catalogueNote")}
      </T>
      {piece ? (
        <Sheet visible onClose={() => setSelected(null)} title={piece.name}>
          <Piece item={piece} avatar={adventure?.avatar} level={level} large />
          <T variant="bodyStrong">{statusOf(piece, equipped === piece.cosmetic)}</T>
          {piece.description ? <T variant="small">{piece.description}</T> : null}
          {!online ? <T tone="warn">{t("adventure.atelier.connect")}</T> : null}
          {equipped !== piece.cosmetic && (piece.owned ? (
            <Button label={t("adventure.atelier.equip")} disabled={!online || !!busy} loading={busy === piece.id} onPress={() => void equip(piece)} />
          ) : piece.unlock === "credits" ? (
            <>
              <T variant="small">{a.credits < piece.price
                ? t("adventure.atelier.missing", { credits: Format.number(piece.price - a.credits) })
                : t("adventure.atelier.balanceAfter", { credits: Format.number(a.credits - piece.price) })}</T>
              <Button kind="amber" label={t("adventure.atelier.buy", { price: Format.number(piece.price) })} disabled={!online || !!busy || a.credits < piece.price}
                onPress={() => { setSelected(null); buy(piece); }} />
            </>
          ) : piece.unlock === "plus" && plusOffered() ? (
            <Button kind="secondary" icon="crown" label={t("adventure.atelier.seePlus")} testID="atelier-see-plus"
              onPress={() => { setSelected(null); navigation.navigate("TitanPlus" as never); }} />
          ) : null)}
        </Sheet>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.s3 },
  item: { width: "47.5%", flexGrow: 1, gap: space.s2, alignItems: "flex-start" },
  preview: { alignSelf: "stretch", height: 92, alignItems: "center", justifyContent: "center", borderRadius: radius.r2, backgroundColor: colors.bg1 },
  mapPrev: { width: "100%", height: "100%", borderRadius: radius.r2, overflow: "hidden" },
  // A bundled image carries its own pixel size in its style: without an explicit size the painting is not scaled to its box.
  mapArt: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  cardPrev: { maxWidth: "100%", width: 110, height: 70, borderRadius: 10, borderWidth: 1, padding: 8, justifyContent: "space-between" },
});
