import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { assertOwner, fetchProfile, savePreferences } from "../data/api";
import { useOwner } from "../data/auth";
import { keys } from "../data/hooks";
import { listProfileCopies, mergePreferenceCopy, removeProfileCopy, type ProfileCopy } from "../data/profileCopies";
import { getLocaleTag, t } from "../i18n";
import { errorMessage } from "../lib/errors";
import { shareTextFile } from "../lib/exportFile";
import { space } from "../theme/tokens";
import { Button } from "./Button";
import { Card } from "./Card";
import { Sheet } from "./Sheet";
import { T } from "./Text";
import { useToast } from "./Toast";

/** Pending edits survive app closure and sign-out. Recovery always uses the current server revision. */
export function ProfileRecovery() {
  const owner = useOwner();
  const qc = useQueryClient();
  const toast = useToast();
  const copies = useQuery({ queryKey: ["profile-copies", owner], queryFn: () => listProfileCopies(owner), retry: false });
  const [selected, setSelected] = useState<ProfileCopy | null>(null);
  const [busy, setBusy] = useState(false);
  const active = selected?.owner === owner ? selected : null;

  async function exportCopy(copy: ProfileCopy) {
    setBusy(true);
    try {
      await assertOwner(owner);
      await shareTextFile(`titan-preferences-${copy.at.replace(/[:.]/g, "-")}.json`, JSON.stringify(copy, null, 2), "application/json");
    } catch (e) { toast({ kind: "err", title: t("common.recovery.exportFailed"), message: errorMessage(e) }); }
    finally { setBusy(false); }
  }
  async function restore() {
    if (!active || busy) return;
    const copy = active;
    setBusy(true);
    try {
      await assertOwner(owner);
      const fresh = await fetchProfile(owner);
      await assertOwner(owner);
      if (!fresh) throw new Error("PROFILE_UNAVAILABLE");
      const edit = mergePreferenceCopy(copy, fresh);
      const receipt = await savePreferences(fresh, edit.prefs, { username: edit.username, privacy: edit.privacy });
      await assertOwner(owner);
      qc.setQueryData(keys.profile(owner), receipt);
      await removeProfileCopy(owner, copy.key);
      await copies.refetch();
      setSelected(null);
      toast({ kind: "ok", title: t("common.recovery.recovered") });
    } catch (e) { toast({ kind: "err", title: t("common.recovery.kept"), message: errorMessage(e) }); }
    finally { setBusy(false); }
  }
  if (copies.error) return <Card><T>{t("common.recovery.unreadable")}</T></Card>;
  if (!copies.data?.length) return null;
  return <Card style={{ gap: space.s3 }}>
    <T variant="h3">{t("common.recovery.title")}</T>
    <T>{t("common.recovery.intro")}</T>
    {copies.data.map(copy => <View key={copy.key} style={{ gap: space.s2 }}>
      <T variant="bodyStrong">{new Date(copy.at).toLocaleString(getLocaleTag())}</T>
      <Button small kind="secondary" label={t("common.recovery.export")} disabled={busy} onPress={() => exportCopy(copy)} />
      <Button small label={t("common.recovery.reapply")} disabled={busy} onPress={() => setSelected(copy)} />
    </View>)}
    <Sheet visible={!!active} onClose={() => { if (!busy) setSelected(null); }} title={t("common.recovery.sheetTitle")}>
      <T>{t("common.recovery.sheetText")}</T>
      {active?.base === null ? <T>{t("common.recovery.uncertain")}</T> : null}
      <Button label={t("common.recovery.confirm")} loading={busy} onPress={restore} />
      <Button kind="ghost" label={t("common.cancel")} disabled={busy} onPress={() => setSelected(null)} />
    </Sheet>
  </Card>;
}
