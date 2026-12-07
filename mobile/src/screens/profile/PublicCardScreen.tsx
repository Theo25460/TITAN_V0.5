import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Share, View } from "react-native";
import { Alert } from "../../components/Dialog";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Group } from "../../components/ListRow";
import { Screen } from "../../components/Screen";
import { ErrorState, LoadingCards } from "../../components/States";
import { T } from "../../components/Text";
import { ToggleRow } from "../../components/Toggle";
import { useToast } from "../../components/Toast";
import { saveCard, type CardSettings } from "../../data/api";
import { useOwner } from "../../data/auth";
import { keys, useCardSettings } from "../../data/hooks";
import { SITE_URL } from "../../lib/config";
import { errorMessage } from "../../lib/errors";
import { useOnline } from "../../lib/network";
import { space } from "../../theme/tokens";
import { t, useLocale } from "../../i18n";

/** The keys are the server's field ids (never translated); the label and hint follow the app language. */
const FIELDS = (): [string, string, string][] => [
  ["name", t("progress.card.nameLabel"), t("progress.card.nameHint")],
  ["level", t("progress.card.levelLabel"), t("progress.card.levelHint")],
  ["totals", t("progress.card.totalsLabel"), t("progress.card.totalsHint")],
  ["sports", t("progress.card.sportsLabel"), t("progress.card.sportsHint")],
  ["titles", t("progress.card.titlesLabel"), t("progress.card.titlesHint")],
];

/** Optional public card (/u/<link> on titan-app.fr): off by default, every field chosen by the user, link renewable. */
export function PublicCardScreen() {
  useLocale();
  const fields = FIELDS();
  const owner = useOwner();
  const qc = useQueryClient();
  const q = useCardSettings();
  const toast = useToast();
  const online = useOnline();
  const [busy, setBusy] = useState(false);
  const c = q.data;

  async function update(enabled: boolean, show: Record<string, boolean>, newLink = false) {
    setBusy(true);
    try {
      const next = await saveCard(owner, enabled, show, newLink);
      qc.setQueryData<CardSettings>(keys.card(owner), next);
    } catch (e) {
      toast({ kind: "err", title: t("progress.card.notUpdated"), message: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  if (q.isLoading && !c) return <Screen><LoadingCards count={1} /></Screen>;
  if (!c) return <Screen><ErrorState error={q.error} onRetry={() => q.refetch()} /></Screen>;
  const url = c.slug ? `${SITE_URL}/u/${c.slug}` : null;

  return (
    <Screen>
      <T tone="muted">{t("progress.card.intro")}</T>
      <Group>
        <ToggleRow label={t("progress.card.enable")} hint={c.enabled ? t("progress.card.enabledHint") : t("progress.card.disabledHint")} value={c.enabled} disabled={busy || !online} onChange={(v) => update(v, c.show)} last />
      </Group>
      {c.enabled ? (
        <>
          <Group title={t("progress.card.visible")}>
            {fields.map(([key, label, hint], i) => (
              <ToggleRow key={key} label={label} hint={hint} value={c.show[key] !== false} disabled={busy || !online} onChange={(v) => update(true, { ...c.show, [key]: v })} last={i === fields.length - 1} />
            ))}
          </Group>
          {url ? (
            <Card style={{ gap: space.s3 }}>
              <T variant="small" selectable>
                {url}
              </T>
              <View style={{ flexDirection: "row", gap: space.s2 }}>
                <Button small label={t("progress.card.share")} icon="share" onPress={() => Share.share({ message: t("progress.card.shareMessage", { url }) }).catch(() => {})} style={{ flex: 1 }} />
                <Button
                  small
                  kind="secondary"
                  label={t("progress.card.newLink")}
                  disabled={!online || busy}
                  onPress={() => Alert.alert(t("progress.card.newLinkTitle"), t("progress.card.newLinkText"), [{ text: t("common.cancel"), style: "cancel" }, { text: t("progress.card.newLink"), onPress: () => update(true, c.show, true) }])}
                  style={{ flex: 1 }}
                />
              </View>
            </Card>
          ) : null}
        </>
      ) : null}
      {!online ? <T variant="caption" tone="warn">{t("progress.card.offline")}</T> : null}
    </Screen>
  );
}
