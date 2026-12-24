import { useNavigation } from "@react-navigation/native";
import { useSyncExternalStore } from "react";
import { Linking, Platform } from "react-native";
import { ADS_BUILD } from "../../ads/adIds";
import { IOS_ADS_BUILD } from "../../ads/iosAdIds";
import { adsManager } from "../../ads/sdk";
import { useAdsRemote } from "../../ads/useAds";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Group, ListRow } from "../../components/ListRow";
import { Screen } from "../../components/Screen";
import { ErrorState, LoadingCards } from "../../components/States";
import { T } from "../../components/Text";
import { ToggleRow } from "../../components/Toggle";
import { useToast } from "../../components/Toast";
import { useOwner } from "../../data/auth";
import { useCoachMemory } from "../../data/coachMemory";
import { useProfile, useSavePrefs } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { useOnline } from "../../lib/network";
import { COMMUNITY_RULES_URL, localizedWebUrl } from "../../lib/webHub";
import type { RootParams } from "../../navigation/types";
import { space } from "../../theme/tokens";

type Key = "publicProfile" | "showStats" | "socialPresence" | "friendRankings";
const items = (): [Key, string, string][] => [
  ["publicProfile", t("settings.privacy.publicProfile"), t("settings.privacy.publicProfileHint")],
  ["showStats", t("settings.privacy.showStats"), t("settings.privacy.showStatsHint")],
  ["socialPresence", t("settings.privacy.socialPresence"), t("settings.privacy.socialPresenceHint")],
  ["friendRankings", t("settings.privacy.friendRankings"), t("settings.privacy.friendRankingsHint")],
];

/** Private by default: every sharing choice is explicit and reversible (same privacy object as the website). */
export function PrivacyScreen() {
  useLocale();
  const profile = useProfile();
  const save = useSavePrefs();
  const toast = useToast();
  const online = useOnline();
  const navigation = useNavigation<{ navigate: (name: "MyCoach", params?: RootParams["MyCoach"]) => void }>(), coaching = useCoachMemory(useOwner());
  const p = profile.data;
  const ads = useSyncExternalStore(adsManager.subscribe, adsManager.get);
  const adsRemote = useAdsRemote();
  if (profile.isLoading && !p) return <Screen><LoadingCards count={1} /></Screen>;
  if (!p) return <Screen><ErrorState error={profile.error} onRetry={() => profile.refetch()} /></Screen>;
  const ITEMS = items();
  const privacy = { publicProfile: false, showStats: false, socialPresence: false, friendRankings: false, ...(p.privacy || {}) };
  return (
    <Screen>
      <T tone="muted">{t("settings.privacy.intro")}</T>
      <Group>
        {ITEMS.map(([key, label, hint], i) => (
          <ToggleRow
            key={key}
            testID={`privacy-${key}`}
            label={label}
            hint={hint}
            value={privacy[key] === true}
            disabled={!online || save.isPending}
            onChange={(v) => save.mutateAsync({ prefs: {}, privacy: { ...privacy, [key]: v } }).catch((e) => toast({ kind: "err", title: t("settings.privacy.notSaved"), message: errorMessage(e) }))}
            last={i === ITEMS.length - 1}
          />
        ))}
      </Group>
      {!online ? <T variant="caption" tone="warn">{t("settings.privacy.offline")}</T> : null}
      {/* FF-12: what the Communauté accepts, and how reporting and blocking work (the website's official text). */}
      <Button small kind="ghost" icon="globe" label={t("settings.legal.communityRules")} testID="privacy-community-rules" onPress={() => Linking.openURL(localizedWebUrl(COMMUNITY_RULES_URL)).catch(() => {})} />

      {/* What a coach can see, in one place, then the way to each of mine (L8): « Ce que mon coach voit » changes or stops the sharing.
          A phone that has not read yet whether there is a coach offers « Mon coach »; without a coach, there is nothing to open. */}
      <Card style={{ gap: space.s3 }}>
        <T variant="bodyStrong">{t("settings.privacy.coachTitle")}</T>
        <T variant="small" tone="muted">
          {t("settings.privacy.coachBody")}
        </T>
        <T variant="small" tone="muted">{t("settings.privacy.coachNone")}</T>
      </Card>
      {!coaching ? <Group><ListRow icon="shield" title={t("coach.mien")} onPress={() => navigation.navigate("MyCoach")} last testID="privacy-coaching" /></Group>
        : coaching.coaches.length ? <Group>{coaching.coaches.map((c, i, all) => <ListRow key={c.id} icon="eye" title={t("coach.partage.titre")} subtitle={c.name} onPress={() => navigation.navigate("MyCoach", { partage: c.id })} last={i === all.length - 1} testID={`privacy-coach-${c.id}`} />)}</Group> : null}
      <T variant="caption" tone="faint">
        {Platform.OS === "ios" && IOS_ADS_BUILD ? t("settings.privacy.adsNoteIos") : ADS_BUILD ? t("settings.privacy.adsNote") : Platform.OS === "ios" ? t("settings.privacy.noAdsIos") : t("settings.privacy.noAdsAndroid")}
      </T>
      {adsRemote.banners && !p.is_elite ? (
        <Card style={{ gap: space.s3 }}>
          <T variant="bodyStrong">{t("settings.privacy.adsTitle")}</T>
          <T variant="small" tone="muted">
            {Platform.OS === "ios" ? t("settings.privacy.adsBodyIos") : t("settings.privacy.adsBody")}
          </T>
          <Button
            small
            kind="secondary"
            label={t("settings.privacy.adsManage")}
            testID="ads-privacy-options"
            onPress={async () => {
              await adsManager.start();
              await adsManager.openPrivacyOptions();
            }}
          />
          {ads.phase === "denied" ? <T variant="caption" tone="faint">{t("settings.privacy.adsDenied")}</T> : null}
        </Card>
      ) : null}
    </Screen>
  );
}
