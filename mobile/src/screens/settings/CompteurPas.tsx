/* Le compteur de pas du téléphone, dans Réglages › Sources : l'allumer, l'éteindre, effacer ce qu'il a compté (PRO-37). */
import { Platform } from "react-native";
import { Alert, ask } from "../../components/Dialog";
import { ListRow } from "../../components/ListRow";
import { useToast } from "../../components/Toast";
import { ToggleRow } from "../../components/Toggle";
import type { useSteps } from "../../data/steps";
import { t } from "../../i18n";
import { PERMISSION_COPY } from "../../lib/permissionCopy";
import { ownCounterStatus } from "../../lib/sources";

export function CompteurPas({ s, last = false }: { s: ReturnType<typeof useSteps>; last?: boolean }) {
  const toast = useToast();
  const basculer = async (on: boolean) => {
    if (!on) return void (await s.own.disable());
    const r = await s.own.enable(() => ask(PERMISSION_COPY.steps.title, PERMISSION_COPY.steps.message, { confirmLabel: PERMISSION_COPY.steps.confirmLabel }));
    if (r === "cancelled") return;
    if (r === "unsupported") toast({ kind: "warn", title: t("settings.steps.noSensorTitle"), message: t("settings.steps.noSensorText") });
    else if (r === "blocked") toast({ kind: "warn", title: t("settings.steps.blockedTitle"), message: t(Platform.OS === "ios" ? "settings.steps.blockedTextIos" : "settings.steps.blockedText") });
    else if (r === "denied") toast({ kind: "warn", title: t("settings.steps.deniedTitle"), message: t("settings.steps.deniedText") });
    else toast({ kind: "ok", title: t("settings.steps.enabledTitle"), message: t("settings.steps.enabledText") });
  };
  const effacer = () => Alert.alert(t("settings.steps.clearTitle"), t("settings.steps.clearText"), [
    { text: t("common.cancel"), style: "cancel" },
    { text: t("settings.steps.clearConfirm"), style: "destructive", onPress: () => s.own.clear() },
  ]);
  const compte = s.own.startedAt !== null;
  return (
    <>
      <ToggleRow label={t("settings.sources.ownCounter")} hint={s.own.supported ? ownCounterStatus(s.own).detail : t("settings.steps.noSensorHint")} value={s.own.enabled} disabled={!s.own.supported} onChange={basculer} last={last && !compte} testID="steps-own-toggle" />
      {compte ? <ListRow title={t("settings.steps.clear")} danger onPress={effacer} last={last} testID="steps-clear" /> : null}
    </>
  );
}
