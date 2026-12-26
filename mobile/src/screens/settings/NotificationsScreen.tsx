import { DateTimePickerAndroid } from "../../components/Picker";
import * as Notifications from "expo-notifications";
import { useEffect, useState } from "react";
import { Linking, Platform, View } from "react-native";
import { Button } from "../../components/Button";
import { Group } from "../../components/ListRow";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import { ToggleRow } from "../../components/Toggle";
import { useToast } from "../../components/Toast";
import { useOwner } from "../../data/auth";
import { useLogs, useProfile, useSavePrefs, prefsOf } from "../../data/hooks";
import { useReminderPlan } from "../../data/reminderPlan";
import { t, useLocale } from "../../i18n";
import { ask } from "../../components/Dialog";
import { PERMISSION_COPY } from "../../lib/permissionCopy";
import { ensurePermission, readReminders, type ReminderSettings } from "../../lib/reminders";
import { usualHour } from "../../lib/habits";
import { ownerKey, writeJSON } from "../../lib/storage";
import { space } from "../../theme/tokens";
import { Chip } from "../../ui/Controls";

/** Monday = 1 … Sunday = 7, as stored in the reminder settings. */
const days = () => [t("settings.notifications.day1"), t("settings.notifications.day2"), t("settings.notifications.day3"), t("settings.notifications.day4"), t("settings.notifications.day5"), t("settings.notifications.day6"), t("settings.notifications.day7")];

/** Reminders are off by default, personalised and never guilt-inducing (CDC: onboarding and notifications). */
export function NotificationsScreen() {
  useLocale();
  const ios = Platform.OS === "ios";
  const owner = useOwner();
  const toast = useToast();
  const savePrefs = useSavePrefs();
  const { active } = useLogs();
  const profile = useProfile(), waits = profile.isLoading && !profile.data, account = JSON.stringify(prefsOf(profile.data).notifications);
  const plan = useReminderPlan();
  const [s, setS] = useState<ReminderSettings | null>(null);
  const [denied, setDenied] = useState(false);
  /** Turned on for the account, on a phone that was never asked (R8). */
  const [silent, setSilent] = useState(false);
  useEffect(() => {
    if (waits) return;
    let alive = true;
    void Promise.all([readReminders(owner, JSON.parse(account)), Notifications.getPermissionsAsync().then((p) => p?.granted !== false, () => true)]).then(([read, granted]) => {
      if (!alive) return;
      setS((now) => now ?? read);
      setSilent(!granted);
    });
    return () => { alive = false; };
  }, [owner, waits, account]);
  if (!s) return <Screen>{null}</Screen>;

  async function update(next: ReminderSettings) {
    if ((next.weeklyRecap || next.training) && !(await ensurePermission(() => ask(PERMISSION_COPY.notifications.title, PERMISSION_COPY.notifications.message, { confirmLabel: PERMISSION_COPY.notifications.confirmLabel })))) {
      setDenied(true);
      return;
    }
    setDenied(false);
    setSilent(false);
    setS(next);
    await writeJSON(ownerKey("reminders", owner), next);
    try {
      await plan.apply(next);
      savePrefs.mutate({ prefs: { notifications: { weeklyRecap: next.weeklyRecap, training: next.training, days: next.days, hour: next.hour, minute: next.minute } } });
    } catch {
      toast({ kind: "err", title: t("settings.notifications.errorTitle"), message: ios ? t("settings.notifications.errorIos") : t("settings.notifications.errorAndroid") });
    }
  }

  return (
    <Screen>
      <T tone="muted">{t("settings.notifications.intro")}</T>
      <Group>
        <ToggleRow label={t("settings.notifications.recap")} hint={t("settings.notifications.recapHint")} value={s.weeklyRecap} onChange={(v) => update({ ...s, weeklyRecap: v })} />
        <ToggleRow label={t("settings.notifications.training")} hint={t("settings.notifications.trainingHint")} value={s.training} onChange={(v) => update({ ...s, training: v })} last />
      </Group>
      {(() => {
        // H3: the hour learned from the journal, offered as the reminder time (30 minutes before).
        const h = usualHour(active);
        if (h === null || !s.training) return null;
        const at = { hour: h === 0 ? 23 : h - 1, minute: 30 };
        if (s.hour === at.hour && s.minute === at.minute) return null;
        return (
          <Button small kind="secondary" icon="clock" label={t("settings.notifications.usualHour", { hour: h, reminderHour: at.hour })} onPress={() => update({ ...s, ...at })} testID="usual-hour" />
        );
      })()}
      {s.training ? (
        <View style={{ gap: space.s3 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {days().map((d, i) => (
              <Chip key={i} label={d} selected={s.days.includes(i + 1)} onPress={() => update({ ...s, days: s.days.includes(i + 1) ? s.days.filter((x) => x !== i + 1) : [...s.days, i + 1].sort() })} />
            ))}
          </View>
          <Button
            kind="secondary"
            icon="clock"
            label={t("settings.notifications.at", { time: `${String(s.hour).padStart(2, "0")}:${String(s.minute).padStart(2, "0")}` })}
            onPress={() => {
              const value = new Date();
              value.setHours(s.hour, s.minute, 0, 0);
              DateTimePickerAndroid.open({ value, mode: "time", is24Hour: true, onChange: (e, d) => e.type === "set" && d && update({ ...s, hour: d.getHours(), minute: d.getMinutes() }) });
            }}
          />
        </View>
      ) : null}
      {silent && !denied && (s.training || s.weeklyRecap) ? (
        <View style={{ gap: space.s2 }}>
          <T variant="small" tone="warn">{t("settings.notifications.notYet")}</T>
          <Button small kind="secondary" label={t("settings.notifications.allow")} onPress={() => update(s)} testID="reminders-allow" />
        </View>
      ) : null}
      {denied ? (
        <View style={{ gap: space.s2 }}>
          <T variant="small" tone="warn">{ios ? t("settings.notifications.deniedIos") : t("settings.notifications.deniedAndroid")}</T>
          <Button small kind="secondary" label={ios ? t("settings.notifications.openIos") : t("settings.notifications.openAndroid")} onPress={() => Linking.openSettings()} />
        </View>
      ) : null}
    </Screen>
  );
}
