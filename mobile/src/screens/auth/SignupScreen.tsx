import { SHOWS_ADS } from "../../ads/iosAdIds";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useRef, useState } from "react";
import { Linking, type TextInput, View } from "react-native";
import { Button } from "../../components/Button";
import { GoogleButton } from "../../components/GoogleButton";
import { Checkbox } from "../../components/Checkbox";
import { Field } from "../../components/Field";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import { useAuth } from "../../data/auth";
import { rich, t } from "../../i18n";
import { SITE_URL } from "../../lib/config";
import { googleOffered } from "../../lib/googleAuth";
import { useOnline } from "../../lib/network";
import type { RootParams } from "../../navigation/types";
import { colors, space } from "../../theme/tokens";
import { EMAIL_RE } from "./LoginScreen";

export function SignupScreen({ navigation }: NativeStackScreenProps<RootParams, "Signup">) {
  const { signUp, resendConfirmation } = useAuth();
  const online = useOnline();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const nameRef = useRef<TextInput>(null);
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  async function submit() {
    if (busy) return;
    const clean = name.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);
    const next: Record<string, string> = {};
    if (clean.length < 2) next.name = t("auth.signup.nameError");
    if (!EMAIL_RE.test(email.trim())) next.email = t("auth.field.emailInvalid");
    if (password.length < 8) next.password = t("auth.signup.passwordError");
    if (!terms) next.terms = t("auth.signup.termsError");
    setErrors(next);
    if (Object.keys(next).length) {
      const invalid = next.name ? nameRef : next.email ? emailRef : next.password ? passwordRef : null;
      invalid?.current?.focus();
      return;
    }
    if (!online) return setErrors({ form: t("auth.signup.offline") });
    setBusy(true);
    try {
      const { needsConfirmation } = await signUp(clean, email, password);
      if (needsConfirmation) setSent(email.trim().toLowerCase());
    } catch (e) {
      setErrors({ form: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  if (sent)
    return (
      <Screen>
        <T variant="h1">{t("auth.signup.checkTitle")}</T>
        <T>
          {rich("auth.signup.checkBody", { email: <T variant="bodyStrong">{sent}</T> })}
        </T>
        <T variant="small">{t("auth.signup.spam")}</T>
        <Button label={t("auth.signup.confirmed")} onPress={() => navigation.replace("Login", { email: sent })} />
        <Button
          label={resent ? t("auth.signup.resent") : t("auth.signup.resend")}
          kind="secondary"
          disabled={resent}
          onPress={async () => {
            try {
              await resendConfirmation(sent);
              setResent(true);
            } catch (e) {
              setErrors({ form: (e as Error).message });
            }
          }}
        />
        {errors.form ? <T tone="err" variant="small">{errors.form}</T> : null}
      </Screen>
    );

  return (
    <Screen keyboard>
      <View style={{ gap: space.s2 }}>
        <T variant="h1">{t("auth.signup.title")}</T>
        <T tone="muted">{SHOWS_ADS ? t("auth.signup.pitchAds") : t("auth.signup.pitchNoAds")}</T>
      </View>
      <Field ref={nameRef} label={t("auth.signup.name")} value={name} onChangeText={setName} error={errors.name} maxLength={24} autoComplete="name" returnKeyType="next" onSubmitEditing={() => emailRef.current?.focus()} testID="signup-name" />
      <Field ref={emailRef} label={t("auth.field.email")} value={email} onChangeText={setEmail} error={errors.email} autoCapitalize="none" keyboardType="email-address" autoComplete="email" returnKeyType="next" onSubmitEditing={() => passwordRef.current?.focus()} testID="signup-email" />
      <Field ref={passwordRef} label={t("auth.field.password")} value={password} onChangeText={setPassword} error={errors.password} hint={t("auth.signup.passwordHint")} secure autoComplete="new-password" testID="signup-password" />
      <Checkbox checked={terms} onChange={setTerms} accessibilityLabel={t("auth.signup.termsA11y")} error={!!errors.terms}>
        <T variant="small" tone="default">
          {rich("auth.signup.terms", {
            terms: (
              <T variant="small" color={colors.cy} onPress={() => Linking.openURL(`${SITE_URL}/legal_cgu`)} accessibilityRole="link">
                {t("auth.signup.termsLink")}
              </T>
            ),
            privacy: (
              <T variant="small" color={colors.cy} onPress={() => Linking.openURL(`${SITE_URL}/legal_privacy`)} accessibilityRole="link">
                {t("auth.signup.privacyLink")}
              </T>
            ),
          })}
        </T>
      </Checkbox>
      {errors.terms ? <T variant="caption" tone="err">{errors.terms}</T> : null}
      {errors.form ? (
        <T variant="small" tone="err" accessibilityRole="alert">
          {errors.form}
        </T>
      ) : null}
      <Button label={busy ? t("auth.signup.busy") : t("auth.action.createMyAccount")} loading={busy} onPress={submit} testID="signup-submit" />
      {/* Android only (C1 A2): no Google sign-in is offered on iOS. */}
      {googleOffered() ? <GoogleButton onError={(form) => setErrors({ form })} /> : null}
      <Button label={t("auth.action.haveAccount")} kind="ghost" onPress={() => navigation.replace("Login")} />
    </Screen>
  );
}
