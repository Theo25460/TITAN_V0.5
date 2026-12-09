import { useNavigation } from "@react-navigation/native";
import { useState } from "react";
import { View } from "react-native";
import { ProfileRecovery } from "../../components/ProfileRecovery";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Alert } from "../../components/Dialog";
import { Field } from "../../components/Field";
import { Group, ListRow } from "../../components/ListRow";
import { Screen } from "../../components/Screen";
import { Section } from "../../components/Section";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Format, Ledger, Sports } from "../../core";
import { assertOwner, exportOwnData } from "../../data/api";
import { useAuth } from "../../data/auth";
import { useLogs, useProfile, useSavePrefs } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { shareTextFile, toCsv } from "../../lib/exportFile";
import { useOnline } from "../../lib/network";
import { space } from "../../theme/tokens";

export function AccountScreen() {
  useLocale();
  const navigation = useNavigation();
  const { owner, email, updatePassword } = useAuth();
  const profile = useProfile();
  const save = useSavePrefs();
  const toast = useToast();
  const online = useOnline();
  const { logs, archived, coverage } = useLogs();
  // E4.1 (E2A-DATA-04): the CSV holds the rows on this phone; when the journal is not all here yet, the screen says so first.
  const partial = coverage?.complete === false;
  const [name, setName] = useState(profile.data?.username ?? "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  async function rename() {
    const clean = name.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);
    if (clean.length < 2) return toast({ kind: "err", title: t("settings.account.nameShortTitle"), message: t("settings.account.min2") });
    try {
      await save.mutateAsync({ prefs: { name: clean }, username: clean });
      toast({ kind: "ok", title: t("settings.account.nameSaved") });
    } catch (e) {
      toast({ kind: "err", title: t("settings.account.nameNotSaved"), message: errorMessage(e) });
    }
  }

  async function changePassword() {
    if (password.length < 8) return toast({ kind: "err", title: t("settings.account.passwordShortTitle"), message: t("settings.save.passwordHint") });
    setBusy("pwd");
    try {
      await updatePassword(password);
      setPassword("");
      toast({ kind: "ok", title: t("settings.account.passwordChanged"), message: t("settings.account.passwordChangedBody") });
    } catch (e) {
      toast({ kind: "err", title: t("settings.account.changeFailed"), message: errorMessage(e) });
    } finally {
      setBusy(null);
    }
  }

  function askExportCsv() {
    if (!partial) return void exportCsv();
    Alert.alert(t("settings.account.exportPartialTitle"), t("settings.account.exportPartialBody"), [
      { text: t("settings.account.exportPartialWait"), style: "cancel" },
      { text: t("settings.account.exportPartialGo"), onPress: () => void exportCsv() },
    ]);
  }

  async function exportCsv() {
    setBusy("csv");
    try {
      // V1.6.3: the journal and its archives, each row with its state and its canonical reference: the same columns and rows as the
      // website export (src/core/web/history-ledger.js). A refused entry is not part of the history (it has its own copy).
      const all = [...logs, ...archived].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      const rows: unknown[][] = [Ledger.CSV_HEAD, ...Ledger.csvRows(all, "all", { label: (s) => Sports.label(s) })];
      await shareTextFile(`titan-journal-${Format.dateKey(new Date())}.csv`, toCsv(rows), "text/csv");
    } catch (e) {
      toast({ kind: "err", title: t("settings.account.exportFailed"), message: errorMessage(e) });
    } finally {
      setBusy(null);
    }
  }

  async function exportAll() {
    if (!owner) return;
    if (!online) return toast({ kind: "warn", title: t("settings.account.connectionNeeded"), message: t("settings.account.exportServer") });
    setBusy("json");
    try {
      const data = await exportOwnData(owner);
      await assertOwner(owner);
      await shareTextFile(`titan-donnees-${Format.dateKey(new Date())}.json`, JSON.stringify(data, null, 2), "application/json");
    } catch (e) {
      toast({ kind: "err", title: t("settings.account.exportFailed"), message: errorMessage(e) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen keyboard>
      <ProfileRecovery />
      <Card style={{ gap: space.s3 }}>
        <Field label={t("settings.save.name")} value={name} onChangeText={setName} maxLength={24} />
        <Button small kind="secondary" label={t("settings.account.saveName")} loading={save.isPending} disabled={!online || name.trim() === (profile.data?.username ?? "")} onPress={rename} />
      </Card>
      <Card style={{ gap: space.s3 }}>
        <T variant="caption" tone="muted">
          {t("settings.account.email")}
        </T>
        <T variant="bodyStrong">{email}</T>
        <Field label={t("settings.account.newPassword")} value={password} onChangeText={setPassword} secure autoComplete="new-password" hint={t("settings.account.newPasswordHint")} />
        <Button small kind="secondary" label={t("settings.account.changePassword")} loading={busy === "pwd"} disabled={!online || !password} onPress={changePassword} />
      </Card>
      <Section title={t("settings.account.myData")}>
        <Group>
          <ListRow icon="download" title={t("settings.account.exportCsv")} subtitle={partial
            ? coverage?.total ? t("settings.account.exportCsvPartial", { count: Ledger.csvRows([...logs, ...archived], "all").length, total: coverage.total }) : t("settings.account.exportCsvPartialUnknown", { count: Ledger.csvRows([...logs, ...archived], "all").length })
            : t("settings.account.exportCsvHint", { count: Ledger.csvRows([...logs, ...archived], "all").length })} onPress={busy ? undefined : askExportCsv} testID="account-export-csv" />
          <ListRow icon="layers" title={t("settings.account.exportAll")} subtitle={t("settings.account.exportAllHint")} onPress={busy ? undefined : exportAll} last />
        </Group>
      </Section>
      <View style={{ gap: space.s2 }}>
        <Button kind="danger" label={t("settings.delete.button")} icon="trash" onPress={() => navigation.navigate("DeleteAccount")} />
        <T variant="caption" tone="faint" center>
          {t("settings.account.deleteNote")}
        </T>
      </View>
    </Screen>
  );
}
