import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { Group, ListRow } from "../../components/ListRow";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import { ToggleRow } from "../../components/Toggle";
import { useToast } from "../../components/Toast";
import { useOwner } from "../../data/auth";
import { readLogsCache } from "../../data/logsCache";
import { useQueue } from "../../data/queue";
import { getDeviceLocale, getLocalePreference, LOCALES, setLocalePreference, t, useLocale, type LocalePreference } from "../../i18n";
import { loadDevicePrefs, saveDevicePrefs } from "../../lib/prefsLocal";
import { useReducedMotion } from "../../lib/motion";
import { useOnline } from "../../lib/network";

export function SettingsScreen() {
  const owner = useOwner();
  const qc = useQueryClient();
  const toast = useToast();
  const online = useOnline();
  const queue = useQueue();
  const reduced = useReducedMotion();
  useLocale();
  const [haptics, setHaptics] = useState(true);
  const [cached, setCached] = useState<number | null>(null);
  const [langPref, setLangPref] = useState<LocalePreference>(getLocalePreference());
  useEffect(() => {
    loadDevicePrefs().then((p) => setHaptics(p.haptics));
    readLogsCache(owner).then((c) => setCached(c?.logs.length ?? 0));
  }, [owner]);
  const ios = Platform.OS === "ios";
  const choose = (p: LocalePreference) => {
    setLangPref(p);
    setLocalePreference(p).catch(() => {});
  };
  const options: LocalePreference[] = ["system", ...LOCALES];
  return (
    <Screen>
      {/* i18n-dynamic: "language." (one row per supported language) */}
      <Group title={t("language.title")}>
        {options.map((p, i) => (
          <ListRow
            key={p}
            testID={`language-${p}`}
            title={p === "system" ? t("language.system") : t(`language.${p}`)}
            subtitle={p === "system" ? t("language.systemHint", { language: t(`language.${getDeviceLocale()}`) }) : undefined}
            selected={langPref === p}
            onPress={() => choose(p)}
            last={i === options.length - 1}
          />
        ))}
      </Group>
      <T variant="caption" tone="faint">
        {t("language.reference")}
      </T>
      <Group title={t("settings.main.interactions")}>
        <ToggleRow label={t("settings.main.haptics")} hint={t("settings.main.hapticsHint")} value={haptics} onChange={(v) => { setHaptics(v); saveDevicePrefs({ haptics: v }); }} />
        <ListRow
          icon="eye"
          title={t("settings.main.animations")}
          subtitle={ios ? t(reduced ? "settings.main.animationsReducedIos" : "settings.main.animationsFollowIos") : t(reduced ? "settings.main.animationsReducedAndroid" : "settings.main.animationsFollowAndroid")}
          last
        />
      </Group>
      <Group title={t("settings.main.deviceData")}>
        <ListRow icon="journal" title={t("settings.main.offlineJournal")} value={cached === null ? "…" : t("common.sessions", { count: cached })} />
        <ListRow icon="upload" title={t("settings.main.pending")} value={String(queue.items.length)} />
        <ListRow
          icon="restore"
          title={t("settings.main.refresh")}
          subtitle={online ? t("settings.main.refreshHint") : t("settings.main.refreshOffline")}
          onPress={
            online
              ? async () => {
                  await qc.invalidateQueries({ predicate: (q) => q.queryKey[1] === owner });
                  toast({ kind: "ok", title: t("settings.main.refreshedTitle"), message: t("settings.main.refreshedMessage") });
                }
              : undefined
          }
          last
        />
      </Group>
      <T variant="caption" tone="faint">
        {t("settings.main.pendingNote")}
      </T>
    </Screen>
  );
}
