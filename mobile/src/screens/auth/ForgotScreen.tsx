import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useRef, useState } from "react";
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
  const [receiptEmail, setReceiptEmail] = useState<string | null>(null);
  const inFlight = useRef(false);

  async function submit() {
    if (inFlight.current) return;
    const address = email.trim().toLowerCase();
    if (!EMAIL_RE.test(address)) return setError(t("auth.field.emailInvalid"));
    if (!online) return setError(t("auth.forgot.offline"));
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      await resetPassword(address);
      setReceiptEmail(address);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Screen keyboard>
      {receiptEmail ? (
        <>
          <T variant="h1">{t("auth.forgot.sentTitle")}</T>
          <T>
            {rich("auth.forgot.sentBody", { email: <T variant="bodyStrong">{receiptEmail}</T> })}
          </T>
          <Button label={t("auth.forgot.backToLogin")} onPress={() => navigation.replace("Login", { email: receiptEmail })} />
        </>
      ) : (
        <>
          <T variant="h1">{t("auth.forgot.title")}</T>
          <T tone="muted">{t("auth.forgot.intro")}</T>
          <Field label={t("auth.field.email")} value={email} onChangeText={setEmail} editable={!busy} error={error} autoCapitalize="none" keyboardType="email-address" autoComplete="email" onSubmitEditing={submit} />
          <Button label={t("auth.forgot.send")} loading={busy} onPress={submit} />
        </>
      )}
    </Screen>
  );
}
