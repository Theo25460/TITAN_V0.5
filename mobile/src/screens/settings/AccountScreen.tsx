/* Réglages › Nom et e-mail. The password, the exports and the deletion have their own rows in Réglages. */
import { useState } from "react";
import { View } from "react-native";
import { ProfileRecovery } from "../../components/ProfileRecovery";
import { Field } from "../../components/Field";
import { Screen } from "../../components/Screen";
import { useToast } from "../../components/Toast";
import { useAuth } from "../../data/auth";
import { useProfile, useSavePrefs } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { useOnline } from "../../lib/network";
import { Button } from "../../ui/Button";
import { Txt } from "../../ui/Txt";

export function AccountScreen() {
  useLocale();
  const { email } = useAuth();
  const profile = useProfile();
  const save = useSavePrefs();
  const toast = useToast();
  const online = useOnline();
  const [name, setName] = useState(profile.data?.username ?? "");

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

  return (
    <Screen keyboard>
      <ProfileRecovery />
      <Field label={t("settings.save.name")} value={name} onChangeText={setName} maxLength={24} />
      <Button label={t("settings.account.saveName")} loading={save.isPending} disabled={!online || name.trim() === (profile.data?.username ?? "")} onPress={rename} testID="account-save-name" />
      {email ? <View style={{ gap: 2 }}>
        <Txt as="secondary">{t("settings.account.email")}</Txt>
        <Txt as="row" selectable>{email}</Txt>
      </View> : null}
    </Screen>
  );
}
