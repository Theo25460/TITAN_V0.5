/* Réglages › Exporter: the carnet (F21, behind screens.carnet), the sessions as a table (CSV) and the full copy prepared by the server (JSON).
   Same files, same columns and same warnings as before, on their own page. */
import { useNavigation } from "@react-navigation/native";
import { useState } from "react";
import { View } from "react-native";
import { Alert } from "../../components/Dialog";
import { Icon } from "../../components/Icon";
import { Screen } from "../../components/Screen";
import { useToast } from "../../components/Toast";
import { Format, Ledger, Sports } from "../../core";
import { assertOwner, exportOwnData } from "../../data/api";
import { useAuth } from "../../data/auth";
import { useServerFlag } from "../../data/flags";
import { useLogs } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { shareTextFile, toCsv } from "../../lib/exportFile";
import { useOnline } from "../../lib/network";
import { colors } from "../../theme/tokens";
import { ListRow } from "../../ui/Rows";

export function DataExportScreen() {
  useLocale();
  const { owner } = useAuth();
  const toast = useToast();
  const online = useOnline();
  const { logs, archived, coverage } = useLogs();
  // E4.1 (E2A-DATA-04): the CSV holds the rows on this phone; when the journal is not all here yet, the screen says so first.
  const partial = coverage?.complete === false;
  const count = Ledger.csvRows([...logs, ...archived], "all").length;
  const [busy, setBusy] = useState(false);
  const navigation = useNavigation<{ navigate: (name: "MonCarnet") => void }>(), carnet = useServerFlag("screens.carnet");

  async function run(job: () => Promise<void>) {
    setBusy(true);
    try {
      await job();
    } catch (e) {
      toast({ kind: "err", title: t("settings.account.exportFailed"), message: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  const exportCsv = () => run(async () => {
    // V1.6.3: the journal and its archives, each row with its state and its canonical reference: the same columns and rows as the
    // website export (src/core/web/history-ledger.js). A refused entry is not part of the history (it has its own copy).
    const all = [...logs, ...archived].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const rows: unknown[][] = [Ledger.CSV_HEAD, ...Ledger.csvRows(all, "all", { label: (s) => Sports.label(s) })];
    await shareTextFile(`titan-journal-${Format.dateKey(new Date())}.csv`, toCsv(rows), "text/csv");
  });

  function askExportCsv() {
    if (!partial) return void exportCsv();
    Alert.alert(t("settings.account.exportPartialTitle"), t("settings.account.exportPartialBody"), [
      { text: t("settings.account.exportPartialWait"), style: "cancel" },
      { text: t("settings.account.exportPartialGo"), onPress: () => void exportCsv() },
    ]);
  }

  function exportAll() {
    if (!owner) return;
    if (!online) return toast({ kind: "warn", title: t("settings.account.connectionNeeded"), message: t("settings.account.exportServer") });
    void run(async () => {
      const data = await exportOwnData(owner);
      await assertOwner(owner);
      await shareTextFile(`titan-donnees-${Format.dateKey(new Date())}.json`, JSON.stringify(data, null, 2), "application/json");
    });
  }

  return (
    <Screen>
      <View>
        {carnet ? <ListRow visual={<Icon name="shield" size={22} color={colors.tx2} />} title={t("settings.carnet.titre")} detail={t("settings.carnet.rangee")} onPress={() => navigation.navigate("MonCarnet")} testID="account-carnet" /> : null}
        <ListRow visual={<Icon name="download" size={22} color={colors.tx2} />} title={t("settings.account.exportCsv")} chevron={false} onPress={busy ? undefined : askExportCsv} testID="account-export-csv"
          detail={!partial ? t("settings.account.exportCsvHint", { count }) : coverage?.total ? t("settings.account.exportCsvPartial", { count, total: coverage.total }) : t("settings.account.exportCsvPartialUnknown", { count })} />
        <ListRow visual={<Icon name="layers" size={22} color={colors.tx2} />} title={t("settings.account.exportAll")} detail={t("settings.account.exportAllHint")} chevron={false} onPress={busy ? undefined : exportAll} testID="account-export-all" last />
      </View>
    </Screen>
  );
}
