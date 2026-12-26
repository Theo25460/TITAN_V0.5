/* AUD-20: a discovery account (Supabase anonymous sign-in) becomes a regular account without losing anything: same id, same sessions,
   same progress. Supabase sends a confirmation e-mail; the account stays usable meanwhile. */
import { useState } from "react";
import { AgeChoice } from "../../components/AgeChoice";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Field } from "../../components/Field";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import type { AgeBand } from "../../core";
import { useAccords } from "../../data/accords";
import { useAuth } from "../../data/auth";
import { t, useLocale } from "../../i18n";
import { useOnline } from "../../lib/network";
import { EMAIL_RE } from "../auth/LoginScreen";

export function SaveAccountScreen() {
  useLocale();
  const { saveDiscovery, isDiscovery } = useAuth();
  const online = useOnline();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const said = useAccords().age;
  const [chosen, setAge] = useState<AgeBand | null>(null), age = chosen ?? said;
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string; age?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  async function submit() {
    const next: typeof errors = {};
    if (name.trim().length < 2) next.name = t("settings.save.nameShort");
    if (!EMAIL_RE.test(email.trim())) next.email = t("settings.save.emailInvalid");
    if (password.length < 8) next.password = t("settings.save.passwordShort");
    if (!age) next.age = t("accords.age.missing");
    setErrors(next);
    if (Object.keys(next).length || !age) return;
    setBusy(true);
    try {
      const r = await saveDiscovery(name, email, password, age);
      setSent(r.needsConfirmation ? email.trim().toLowerCase() : "");
    } catch (e) {
      setErrors({ form: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  }

  if (sent !== null)
    return (
      <Screen>
        <Card tone="accent" style={{ gap: 8 }}>
          <T variant="h3">{t("settings.save.almostTitle")}</T>
          <T>{sent ? t("settings.save.confirmEmail", { email: sent }) : t("settings.save.saved")}</T>
        </Card>
      </Screen>
    );
  if (!isDiscovery)
    return (
      <Screen>
        <T>{t("settings.save.already")}</T>
      </Screen>
    );
  return (
    <Screen>
      <T tone="muted">{t("settings.save.intro")}</T>
      <Field label={t("settings.save.name")} value={name} onChangeText={setName} error={errors.name} maxLength={24} autoComplete="name" testID="save-name" />
      <Field label={t("settings.save.email")} value={email} onChangeText={setEmail} error={errors.email} autoCapitalize="none" keyboardType="email-address" autoComplete="email" testID="save-email" />
      <Field label={t("settings.save.password")} value={password} onChangeText={setPassword} error={errors.password} hint={t("settings.save.passwordHint")} secure autoComplete="new-password" testID="save-password" />
      <AgeChoice value={age} onChange={setAge} error={errors.age} />
      {errors.form ? <T variant="small" tone="err" accessibilityRole="alert">{errors.form}</T> : null}
      <Button label={t("settings.save.submit")} loading={busy} disabled={!online} onPress={submit} testID="save-submit" />
    </Screen>
  );
}

/** Reminder shown to a discovery account at the places where losing it would hurt: the QG and after a session. */
export function DiscoveryBanner({ onPress }: { onPress: () => void }) {
  const { isDiscovery } = useAuth();
  if (!isDiscovery) return null;
  return (
    <Card tone="amber" onPress={onPress} accessibilityLabel={t("settings.save.bannerLabel")} testID="discovery-banner">
      <T variant="bodyStrong">{t("settings.save.bannerTitle")}</T>
      <T variant="small">{t("settings.save.bannerBody")}</T>
    </Card>
  );
}
