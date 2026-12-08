import { useState } from "react";
import { View } from "react-native";
import { useAuth } from "../data/auth";
import { googleEnabled } from "../lib/googleAuth";
import { t } from "../i18n";
import { useOnline } from "../lib/network";
import { Button } from "./Button";
import { T } from "./Text";

/** "Continuer avec Google": shown only when the build says the provider is ready (the sign-in screens add the iOS guard, googleOffered); the sign-in itself happens in the phone's browser. */
export function GoogleButton({ onError }: { onError: (message: string) => void }) {
  const { signInWithGoogle } = useAuth();
  const online = useOnline();
  const [busy, setBusy] = useState(false);
  if (!googleEnabled()) return null;
  async function go() {
    if (busy) return;
    if (!online) return onError(t("auth.login.offline"));
    setBusy(true);
    try { await signInWithGoogle(); } catch (e) { onError((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <View style={{ gap: 8 }}>
      <Button label={t("auth.google.continue")} kind="secondary" loading={busy} onPress={go} testID="google-signin" accessibilityHint={t("auth.google.hint")} />
      <T variant="caption" tone="faint">{t("auth.google.disclosure")}</T>
    </View>
  );
}
