/* Réglages › Mot de passe: the same rule and the same call as before, on its own page. */
import { useState } from "react";
import { View } from "react-native";
import { Field } from "../../components/Field";
import { Screen } from "../../components/Screen";
import { useToast } from "../../components/Toast";
import { useAuth } from "../../data/auth";
import { t, useLocale } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { useOnline } from "../../lib/network";
import { Button } from "../../ui/Button";

export function PasswordScreen() {
  useLocale();
  const { updatePassword } = useAuth();
  const toast = useToast();
  const online = useOnline();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function change() {
    if (password.length < 8) return toast({ kind: "err", title: t("settings.account.passwordShortTitle"), message: t("settings.save.passwordHint") });
    setBusy(true);
    try {
      await updatePassword(password);
      setPassword("");
      toast({ kind: "ok", title: t("settings.account.passwordChanged"), message: t("settings.account.passwordChangedBody") });
    } catch (e) {
      toast({ kind: "err", title: t("settings.account.changeFailed"), message: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen keyboard>
      <Field label={t("settings.account.newPassword")} value={password} onChangeText={setPassword} secure autoComplete="new-password" hint={t("settings.account.newPasswordHint")} />
      <View><Button label={t("settings.account.changePassword")} loading={busy} disabled={!online || !password} onPress={change} testID="password-change" /></View>
    </Screen>
  );
}
