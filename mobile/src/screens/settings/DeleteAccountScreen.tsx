import { useState } from "react";
import { Linking, Platform, View } from "react-native";
import { Alert } from "../../components/Dialog";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Field } from "../../components/Field";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import { assertOwner, deleteOwnAccount } from "../../data/api";
import { useAuth } from "../../data/auth";
import { useQueue } from "../../data/queue";
import { t, useLocale } from "../../i18n";
import { IOS_BILLING_BUILD, manageInAppStore } from "../../lib/appleBilling";
import { SUPPORT_EMAIL } from "../../lib/config";
import { errorMessage } from "../../lib/errors";
import { useOnline } from "../../lib/network";
import { cancelReminders } from "../../lib/reminders";
import { space } from "../../theme/tokens";

/** Account deletion from inside the app (Google Play requirement, App Store rule 5.1.1(v)), through the same server function as the website.
    C2: the confirmation word follows the app language (SUPPRIMER, DELETE, LÖSCHEN). */
export function DeleteAccountScreen() {
  useLocale();
  const { owner, signOut } = useAuth();
  const online = useOnline();
  const queue = useQueue();
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (!owner) return;
    setBusy(true);
    setError(null);
    try {
      await deleteOwnAccount(owner);
      await assertOwner(owner).then(cancelReminders).catch(() => {});
      await signOut({ forget: true });
      Alert.alert(t("settings.delete.doneTitle"), t("settings.delete.doneMessage"));
    } catch (e) {
      setError(t("settings.delete.error", { error: errorMessage(e), email: SUPPORT_EMAIL }));
      setBusy(false);
    }
  }

  const word = t("settings.delete.confirmWord");
  return (
    <Screen keyboard>
      <T variant="h2">{t("settings.delete.title")}</T>
      <Card style={{ gap: space.s2 }}>
        <T>{t("settings.delete.intro")}</T>
        <T variant="small">{t("settings.delete.item1")}</T>
        <T variant="small">{t("settings.delete.item2")}</T>
        <T variant="small">{t("settings.delete.item3")}</T>
        <T variant="small">{t("settings.delete.item4")}</T>
        <T variant="small">{t("settings.delete.irreversible")}</T>
      </Card>
      {/* E-10: deleting the account does not stop a store subscription; said before the confirmation field, never after. The plans are
          only sold outside the iPhone app. C3 (App Store rule 2.3.10): the iPhone app names no other store; it says where to cancel in
          neutral words (no purchase link, nothing to buy here). Android keeps the Google Play wording. */}
      <Card tone="amber" style={{ gap: space.s1 }} testID="delete-subscription-warning">
        <T variant="bodyStrong">{t("settings.delete.subscriptionTitle")}</T>
        <T variant="small">{t(Platform.OS === "ios" ? "settings.delete.subscriptionIos" : "settings.delete.subscriptionAndroid")}</T>
        {/* E3 (E3-17; Apple's account-deletion guidance): an iPhone build that sells opens Apple's own subscription management here,
            so cancelling before deleting is one tap. A failure says where to find it by hand. */}
        {Platform.OS === "ios" && IOS_BILLING_BUILD ? (
          <Button small kind="secondary" label={t("settings.ios.manage")} onPress={() => manageInAppStore().catch(() => setError(t("settings.ios.manageFallback")))} testID="delete-manage-subscription" />
        ) : null}
      </Card>
      {queue.items.length ? <T variant="small" tone="warn">{t("settings.delete.pending", { count: queue.items.length })}</T> : null}
      <Field label={t("settings.delete.confirmLabel", { word })} value={confirm} onChangeText={setConfirm} autoCapitalize="characters" autoCorrect={false} />
      {error ? <T variant="small" tone="err" accessibilityRole="alert">{error}</T> : null}
      <Button kind="danger" label={t("settings.delete.button")} icon="trash" loading={busy} disabled={!online || confirm.trim().toUpperCase() !== word} onPress={() => Alert.alert(t("settings.delete.lastTitle"), t("settings.delete.lastMessage"), [{ text: t("common.cancel"), style: "cancel" }, { text: t("common.delete"), style: "destructive", onPress: run }])} testID="delete-account-submit" />
      {!online ? <T variant="caption" tone="warn">{t("settings.delete.offline")}</T> : null}
      <View>
        <Button kind="ghost" label={t("settings.delete.ask")} onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t("settings.delete.mailSubject"))}`).catch(() => Alert.alert(t("settings.delete.ask"), t("settings.feedback.failed", { email: SUPPORT_EMAIL })))} />
      </View>
    </Screen>
  );
}
