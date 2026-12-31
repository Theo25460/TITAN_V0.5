import { useNavigation } from "@react-navigation/native";
import { useRef, useState, useSyncExternalStore } from "react";
import { Linking, Platform } from "react-native";
import { ADS_BUILD } from "../../ads/adIds";
import { IOS_ADS_BUILD } from "../../ads/iosAdIds";
import { adsManager } from "../../ads/sdk";
import { useAdsRemote, useParentAsked, useRewardedRemote, useTeenAds } from "../../ads/useAds";
import { ageName } from "../../components/AgeChoice";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { FeuilleBlessure } from "../../components/Convalescence";
import { Group, ListRow } from "../../components/ListRow";
import { ParentSheet } from "../../components/ParentNotice";
import { Screen } from "../../components/Screen";
import { Alert, ask } from "../../components/Dialog";
import { ErrorState, LoadingCards } from "../../components/States";
import { T } from "../../components/Text";
import { ToggleRow } from "../../components/Toggle";
import { useToast } from "../../components/Toast";
import { Accords, Format, type AgeBand } from "../../core";
import { useOwner } from "../../data/auth";
import { accords, answerHealth, answerParent, declareAge, useAccords } from "../../data/accords";
import { useConvalescence } from "../../data/convalescence";
import { useCoachMemory } from "../../data/coachMemory";
import { routesHealth } from "../../data/api";
import { useCarte } from "../../data/carte";
import { tracesOpen } from "../../data/traces";
import { useLogs, useProfile, useSavePrefs, useUpdateSession } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { askHealth } from "../../lib/askHealth";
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

/** R7: the age and the agreement on health data. Both can be changed here at any time; taking the agreement back also offers to erase what
    past sessions hold. */
function AccordsGroup({ online }: { online: boolean }) {
  const { owner, age, health, healthAgreed, healthRight } = useAccords();
  const toast = useToast(), logs = useLogs(), update = useUpdateSession();
  const all = useRef(logs);
  all.current = logs;
  const held = () => [...all.current.active, ...all.current.archived].filter((l) => l.syncStatus === "confirmed" && Accords.effacerSante(l.details));
  const same = () => accords.get().owner === owner;
  const [busy, setBusy] = useState(false), { depuis } = useConvalescence(), [blessure, setBlessure] = useState(false);
  function changeAge() {
    const say = (band: AgeBand) => () => declareAge(band).catch(() => { if (same()) toast({ kind: "err", title: t("accords.age.failed") }); });
    Alert.alert(t("accords.age.title"), t("accords.age.help"), [...Accords.TRANCHES.map((band) => ({ text: ageName(band), onPress: say(band) })), { text: t("common.cancel"), style: "cancel" as const }]);
  }
  async function changeHealth(agree: boolean) {
    if (agree) return void askHealth();
    setBusy(true);
    try {
      await answerHealth(false);
      // N3: a kept trace can hold the heart rate of each point. Null: the account did not answer.
      const n = held().length, traces = owner && online ? await routesHealth(owner, false).catch(() => null) : 0, unknown = traces === null && tracesOpen();
      if (!n && unknown && same()) toast({ kind: "warn", title: t("accords.health.tracesLeft") });
      if (!(n || traces) || !online || !same()) return;
      const text = [n ? t("accords.health.eraseText", { count: n }) : "", traces ? t(n ? "accords.health.eraseTraces" : "accords.health.eraseTracesOnly", { count: traces }) : ""].filter(Boolean).join(" ");
      if (!(await ask(t("accords.health.eraseTitle"), text, { confirmLabel: t("accords.health.eraseYes"), cancelLabel: t("accords.health.eraseNo") }))) return;
      let left = n;
      try { for (const log of held()) { if (!same()) return; await update.mutateAsync({ log, patch: Accords.effacerSante(log.details)! }); left--; } } catch { /* what is left is said below */ }
      const tracesLeft = unknown || (!!traces && !!owner && same() && await routesHealth(owner, true).then(() => false, () => true));
      if (same()) toast(tracesLeft && !left ? { kind: "warn", title: t("accords.health.tracesLeft") } : left ? { kind: "warn", title: t("accords.health.eraseLeft", { count: left }) } : { kind: "ok", title: t("accords.health.erased") });
    } finally { setBusy(false); }
  }
  const said = health ? ` ${t(health.granted ? "accords.health.agreedOn" : "accords.health.refusedOn", { day: Format.longDate(new Date(health.at)) })}` : "";
  // Before 15, the line of the health data only takes back an agreement already given.
  const withHealth = healthAgreed || healthRight !== "no";
  return (
    <Group>
      <ListRow icon="user" title={t("accords.age.title")} subtitle={age ? ageName(age) : t("accords.age.unknown")} onPress={changeAge} last={!withHealth && !depuis} testID="privacy-age" />
      {depuis ? <ListRow icon="pansement" title={t("convalescence.reglage.titre")} subtitle={t("convalescence.reglage.depuis", { jour: Format.longDate(new Date(`${depuis}T12:00:00`)) })} onPress={() => setBlessure(true)} last={!withHealth} testID="privacy-convalescence" /> : null}
      <FeuilleBlessure visible={blessure} onClose={() => setBlessure(false)} />
      {withHealth ? <ToggleRow testID="privacy-health" label={t("accords.health.setting")} hint={`${t("accords.health.settingHint")}${said}`} value={healthAgreed} disabled={busy} onChange={(v) => { void changeHealth(v); }} last /> : null}
    </Group>
  );
}

/** 13 and 14: the agreement of a parent about the ads, given or taken back here at any time. */
function ParentCard() {
  const { parentAds } = useAccords(), [open, setOpen] = useState(false);
  if (!useParentAsked()) return null;
  const yes = parentAds?.granted === true;
  return (
    <Card style={{ gap: space.s3 }} testID="privacy-parent">
      <T variant="bodyStrong">{t("settings.privacy.adsTitle")}</T>
      <T variant="small" tone="muted">{yes ? t("accords.parent.agreedOn", { day: Format.longDate(new Date(parentAds.at)) }) : t("settings.privacy.adsParentWithout")}</T>
      <Button small kind="secondary" label={t(yes ? "accords.parent.withdraw" : "accords.parent.ask")} onPress={() => { if (yes) void answerParent(false); else setOpen(true); }} testID={yes ? "parent-withdraw" : "parent-ask"} />
      <ParentSheet visible={open} onClose={() => setOpen(false)} />
    </Card>
  );
}

/** Private by default: every sharing choice is explicit and reversible (same privacy object as the website). */
export function PrivacyScreen() {
  useLocale();
  const profile = useProfile();
  const save = useSavePrefs();
  const toast = useToast();
  const online = useOnline();
  const navigation = useNavigation<{ navigate: (name: "MyCoach" | "PrivateZones", params?: RootParams["MyCoach"]) => void }>(), mapped = useCarte(), coaching = useCoachMemory(useOwner());
  const p = profile.data;
  const ads = useSyncExternalStore(adsManager.subscribe, adsManager.get);
  const adsRemote = useAdsRemote(), rewarded = useRewardedRemote(), { adsAge } = useAccords(), teen = useTeenAds();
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
      {!online ? <T variant="small" tone="warn">{t("settings.privacy.offline")}</T> : null}
      <AccordsGroup online={online} />
      {mapped ? <Group><ListRow icon="lock" title={t("carte.zones.titre")} subtitle={t("carte.zones.rangee")} onPress={() => navigation.navigate("PrivateZones")} last testID="privacy-zones" /></Group> : null}
      {/* FF-12: what the Communauté accepts, and how reporting and blocking work (the website's official text). */}
      <Button small kind="ghost" icon="globe" label={t("settings.legal.communityRules")} testID="privacy-community-rules" onPress={() => Linking.openURL(localizedWebUrl(COMMUNITY_RULES_URL)).catch(() => {})} />

      {/* What a coach can see, in one place, then the way to each of mine (L8): « Ce que mon coach voit » changes or stops the sharing.
          « Mon coach » is always there: what this phone remembers may be old, and that screen is the way to stop a sharing. */}
      <Card style={{ gap: space.s3 }}>
        <T variant="bodyStrong">{t("settings.privacy.coachTitle")}</T>
        <T variant="small" tone="muted">
          {t("settings.privacy.coachBody")}
        </T>
        <T variant="small" tone="muted">{t("settings.privacy.coachNone")}</T>
      </Card>
      <Group>
        {coaching?.coaches.map((c) => <ListRow key={c.id} icon="eye" title={t("coach.partage.titre")} subtitle={c.name} onPress={() => navigation.navigate("MyCoach", { partage: c.id })} testID={`privacy-coach-${c.id}`} />)}
        <ListRow icon="shield" title={t("coach.mien")} onPress={() => navigation.navigate("MyCoach")} last testID="privacy-coaching" />
      </Group>
      <T variant="small" tone="faint">
        {teen ? t("settings.privacy.adsNoteTeen") : Platform.OS === "ios" && IOS_ADS_BUILD ? t("settings.privacy.adsNoteIos") : ADS_BUILD ? t("settings.privacy.adsNote") : Platform.OS === "ios" ? t("settings.privacy.noAdsIos") : t("settings.privacy.noAdsAndroid")}
      </T>
      <ParentCard />
      {(adsRemote.banners || rewarded) && !p.is_elite && adsAge ? (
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
          {ads.phase === "denied" ? <T variant="small" tone="faint">{t("settings.privacy.adsDenied")}</T> : null}
        </Card>
      ) : null}
    </Screen>
  );
}
