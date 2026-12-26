import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useRef, useState } from "react";
import { Linking, type TextInput } from "react-native";
import { AgeChoice } from "../../components/AgeChoice";
import { Button } from "../../components/Button";
import { GoogleButton } from "../../components/GoogleButton";
import { Checkbox } from "../../components/Checkbox";
import { Field } from "../../components/Field";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import type { AgeBand } from "../../core";
import { fetchPublicFlags } from "../../data/api";
import { useAuth } from "../../data/auth";
import { rich, t } from "../../i18n";
import { SITE_URL } from "../../lib/config";
import { googleOffered } from "../../lib/googleAuth";
import { useOnline } from "../../lib/network";
import type { RootParams } from "../../navigation/types";
import { colors } from "../../theme/tokens";
import { EMAIL_RE } from "./LoginScreen";

export function SignupScreen({ navigation }: NativeStackScreenProps<RootParams, "Signup">) {
  const { signUp, resendConfirmation, startDiscovery } = useAuth();
  const online = useOnline();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [age, setAge] = useState<AgeBand | null>(null);
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  // Audit 05, F2: the confirmation e-mails no longer leave; trying without an account needs none, so it is offered here too.
  const [crowded, setCrowded] = useState(false);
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
    if (!age) next.age = t("accords.age.missing");
    if (!terms) next.terms = t("auth.signup.termsError");
    setErrors(next);
    if (Object.keys(next).length || !age) {
      const invalid = next.name ? nameRef : next.email ? emailRef : next.password ? passwordRef : null;
      invalid?.current?.focus();
      return;
    }
    if (!online) return setErrors({ form: t("auth.signup.offline") });
    setBusy(true);
    try {
      const { needsConfirmation } = await signUp(clean, email, password, age);
      if (needsConfirmation) setSent(email.trim().toLowerCase());
    } catch (e) {
      let form = (e as Error).message;
      if ((e as { code?: string }).code === "EMAIL_UNAVAILABLE") {
        // Only the doors that are really open are named: discovery accounts have a flag, like on the welcome screen.
        const open = (await fetchPublicFlags())["auth.anonymous"] === true, google = googleOffered();
        setCrowded(open);
        form = t(google && open ? "auth.signup.crowdedBoth" : google ? "auth.signup.crowdedGoogle" : open ? "auth.signup.crowded" : "auth.signup.crowdedNone");
      } else setCrowded(false);
      setErrors({ form });
    } finally {
      setBusy(false);
    }
  }

  async function tryWithout() {
    if (busy) return;
    setBusy(true);
    try {
      await startDiscovery();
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
      <Field ref={nameRef} label={t("auth.signup.name")} value={name} onChangeText={setName} error={errors.name} maxLength={24} autoComplete="name" returnKeyType="next" onSubmitEditing={() => emailRef.current?.focus()} testID="signup-name" />
      <Field ref={emailRef} label={t("auth.field.email")} value={email} onChangeText={setEmail} error={errors.email} autoCapitalize="none" keyboardType="email-address" autoComplete="email" returnKeyType="next" onSubmitEditing={() => passwordRef.current?.focus()} testID="signup-email" />
      <Field ref={passwordRef} label={t("auth.field.password")} value={password} onChangeText={setPassword} error={errors.password} hint={t("auth.signup.passwordHint")} secure autoComplete="new-password" testID="signup-password" />
      <AgeChoice value={age} onChange={setAge} error={errors.age} />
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
      {errors.terms ? <T variant="small" tone="err">{errors.terms}</T> : null}
      {errors.form ? (
        <T variant="small" tone="err" accessibilityRole="alert">
          {errors.form}
        </T>
      ) : null}
      <Button label={busy ? t("auth.signup.busy") : t("auth.action.createMyAccount")} loading={busy} onPress={submit} testID="signup-submit" />
      {/* Android only (C1 A2): no Google sign-in is offered on iOS. */}
      {googleOffered() ? <GoogleButton onError={(form) => setErrors({ form })} /> : null}
      {crowded ? <Button label={t("auth.welcome.discovery")} kind="secondary" disabled={busy} onPress={tryWithout} testID="signup-discovery" /> : null}
      <Button label={t("auth.action.haveAccount")} kind="ghost" onPress={() => navigation.replace("Login")} />
    </Screen>
  );
}
