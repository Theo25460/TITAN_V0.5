import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useRef, useState } from "react";
import { Button } from "../../components/Button";
import { Field } from "../../components/Field";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import { useAuth } from "../../data/auth";
import { rich, t } from "../../i18n";
import { useOnline } from "../../lib/network";
import type { RootParams } from "../../navigation/types";
import { EMAIL_RE } from "./LoginScreen";

/** The server accepts one recovery e-mail a minute per address: the resend button waits for it instead of failing. */
export const RESEND_AFTER_S = 60;

/** « Mot de passe oublié ». The link of the e-mail opens the secure page of titan-app.fr (Safari on iPhone), where the new password is
    chosen; it then works in the app. The answer is the same whether an account exists or not (nothing is revealed about an address).
    E3 (owner report of 8 December 2026): the confirmation says what to do when nothing arrives, and the link can be sent again once
    the server's minute has passed — same behaviour as the website (docs/v2/e-final/e1/EMAIL_AUTH.md).
    E2 (AUTH-02, AUTH-03), kept by the E4.1 merge: one request at a time even when the keyboard and the button fire together (a ref,
    not the busy state, which updates after the render), and the confirmation and the resend use the exact address of the request. */
export function ForgotScreen({ navigation, route }: NativeStackScreenProps<RootParams, "Forgot">) {
  const { resetPassword } = useAuth();
  const online = useOnline();
  const [email, setEmail] = useState(route.params?.email ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [wait, setWait] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [receiptEmail, setReceiptEmail] = useState<string | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => Math.max(0, w - 1)), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function submit() {
    if (inFlight.current) return;
    const address = receiptEmail ?? email.trim().toLowerCase();
    if (!EMAIL_RE.test(address)) return setError(t("auth.field.emailInvalid"));
    if (!online) return setError(t("auth.forgot.offline"));
    inFlight.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await resetPassword(address);
      setReceiptEmail(address);
      if (sent) setNotice(t("auth.forgot.resent"));
      setSent(true);
      setWait(RESEND_AFTER_S);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Screen keyboard>
      {sent ? (
        <>
          <T variant="h1">{t("auth.forgot.sentTitle")}</T>
          <T>
            {rich("auth.forgot.sentBody", { email: <T variant="bodyStrong">{receiptEmail}</T> })}
          </T>
          <T variant="small" tone="muted">{t("auth.forgot.sentHelp")}</T>
          <Button
            kind="secondary"
            label={wait > 0 ? t("auth.forgot.resendIn", { s: wait }) : t("auth.forgot.resend")}
            disabled={wait > 0 || busy}
            loading={busy}
            onPress={submit}
            testID="forgot-resend"
          />
          {notice ? <T variant="small" tone="muted" accessibilityRole="alert" testID="forgot-notice">{notice}</T> : null}
          {error ? <T variant="small" tone="warn" accessibilityRole="alert" testID="forgot-error">{error}</T> : null}
          <Button label={t("auth.forgot.backToLogin")} onPress={() => navigation.replace("Login", { email: receiptEmail ?? email })} />
        </>
      ) : (
        <>
          <T variant="h1">{t("auth.forgot.title")}</T>
          <T tone="muted">{t("auth.forgot.intro")}</T>
          <Field label={t("auth.field.email")} value={email} onChangeText={setEmail} editable={!busy} error={error} autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" onSubmitEditing={submit} />
          <Button label={t("auth.forgot.send")} loading={busy} onPress={submit} testID="forgot-send" />
        </>
      )}
    </Screen>
  );
}
