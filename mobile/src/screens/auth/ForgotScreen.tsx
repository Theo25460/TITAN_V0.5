import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useState } from "react";
import { Button } from "../../components/Button";
import { Field } from "../../components/Field";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import { useAuth } from "../../data/auth";
import { rich, t } from "../../i18n";
import { useOnline } from "../../lib/network";
import type { RootParams } from "../../navigation/types";
import { EMAIL_RE } from "./LoginScreen";

export function ForgotScreen({ navigation, route }: NativeStackScreenProps<RootParams, "Forgot">) {
  const { resetPassword } = useAuth();
  const online = useOnline();
  const [email, setEmail] = useState(route.params?.email ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit() {
    if (!EMAIL_RE.test(email.trim())) return setError(t("auth.field.emailInvalid"));
    if (!online) return setError(t("auth.forgot.offline"));
    setBusy(true);
    setError(null);
    try {
      await resetPassword(email);
      setSent(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen keyboard>
      {sent ? (
        <>
          <T variant="h1">{t("auth.forgot.sentTitle")}</T>
          <T>
            {rich("auth.forgot.sentBody", { email: <T variant="bodyStrong">{email.trim().toLowerCase()}</T> })}
          </T>
          <Button label={t("auth.forgot.backToLogin")} onPress={() => navigation.replace("Login", { email })} />
        </>
      ) : (
        <>
          <T variant="h1">{t("auth.forgot.title")}</T>
          <T tone="muted">{t("auth.forgot.intro")}</T>
          <Field label={t("auth.field.email")} value={email} onChangeText={setEmail} error={error} autoCapitalize="none" keyboardType="email-address" autoComplete="email" onSubmitEditing={submit} />
          <Button label={t("auth.forgot.send")} loading={busy} onPress={submit} />
        </>
      )}
    </Screen>
  );
}
