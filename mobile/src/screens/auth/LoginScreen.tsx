import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useRef, useState } from "react";
import { type TextInput, View } from "react-native";
import { Button } from "../../components/Button";
import { GoogleButton } from "../../components/GoogleButton";
import { Field } from "../../components/Field";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import { useAuth } from "../../data/auth";
import { t } from "../../i18n";
import { googleOffered } from "../../lib/googleAuth";
import { useOnline } from "../../lib/network";
import type { RootParams } from "../../navigation/types";
import { space } from "../../theme/tokens";

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function LoginScreen({ navigation, route }: NativeStackScreenProps<RootParams, "Login">) {
  const { signIn, notice, clearNotice } = useAuth();
  const online = useOnline();
  const [email, setEmail] = useState(route.params?.email ?? "");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  async function submit() {
    if (busy) return;
    const next: typeof errors = {};
    if (!EMAIL_RE.test(email.trim())) next.email = t("auth.field.emailInvalid");
    if (!password) next.password = t("auth.login.passwordMissing");
    setErrors(next);
    if (next.email || next.password) {
      (next.email ? emailRef : passwordRef).current?.focus();
      return;
    }
    if (!online) return setErrors({ form: t("auth.login.offline") });
    setBusy(true);
    clearNotice();
    try {
      await signIn(email, password);
    } catch (e) {
      setErrors({ form: (e as Error).message });
      setBusy(false);
    }
  }

  return (
    <Screen keyboard>
      <View style={{ gap: space.s2 }}>
        <T variant="h1">{t("auth.login.title")}</T>
        <T variant="body" tone="muted">
          {t("auth.login.subtitle")}
        </T>
      </View>
      {notice ? <T tone="warn" variant="small">{notice}</T> : null}
      <Field ref={emailRef} label={t("auth.field.email")} value={email} onChangeText={setEmail} error={errors.email} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" returnKeyType="next" onSubmitEditing={() => passwordRef.current?.focus()} testID="login-email" />
      <Field ref={passwordRef} label={t("auth.field.password")} value={password} onChangeText={setPassword} error={errors.password} secure autoComplete="current-password" returnKeyType="go" onSubmitEditing={submit} testID="login-password" />
      {errors.form ? (
        <T variant="small" tone="err" accessibilityRole="alert" accessibilityLiveRegion="assertive">
          {errors.form}
        </T>
      ) : null}
      <Button label={busy ? t("auth.login.busy") : t("auth.login.submit")} loading={busy} onPress={submit} testID="login-submit" />
      {/* Android only (C1 A2): no Google sign-in is offered on iOS. */}
      {googleOffered() ? <GoogleButton onError={(form) => setErrors({ form })} /> : null}
      <Button label={t("auth.login.forgot")} kind="ghost" onPress={() => navigation.navigate("Forgot", { email })} />
      <Button label={t("auth.login.createAccount")} kind="secondary" onPress={() => navigation.replace("Signup")} />
    </Screen>
  );
}
