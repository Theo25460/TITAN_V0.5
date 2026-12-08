/* B2 (B1 § 6.1, navigation A): the sheet of a sport, with its three intentions. Saisir ; en direct (the GPS for a GPS sport, and
   LIVE — Séance en direct when screens.live is open, otherwise the form's stopwatch, for a GPS sport too: C2-11) ; import a GPX
   file, which opens the file chooser at once (R-5). The GPS is never imposed. Every direct start is refused, with its reason, while
   a GPS outing waits on this phone (B1 § 6.1); typing the session stays possible. */
import { View } from "react-native";
import { Button } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { Sheet } from "../../components/Sheet";
import { T } from "../../components/Text";
import { GpsEngine, Sports } from "../../core";
import { t } from "../../i18n";
import { colors, space } from "../../theme/tokens";

export type SheetIntent =
  | { screen: "SessionForm"; params: { sport: string; importGpx?: boolean; chrono?: boolean } }
  | { screen: "GpsRecord"; params: { sport: string } }
  | { screen: "LiveSession"; params: { sport: string } };

/** Why a direct start is not offered now, in the product's words; null when nothing stands in the way. */
export function directBlocked(outing: { status: "recording" | "paused" | "ended" } | null): string | null {
  if (!outing) return null;
  if (outing.status === "ended") return t("session.sheet.blockedEnded");
  return outing.status === "paused" ? t("session.sheet.blockedPaused") : t("session.sheet.blockedRunning");
}

export function SportSheet({ sport, onClose, onPick, liveEnabled, outing, liveOpen }: {
  sport: string | null;
  onClose: () => void;
  onPick: (intent: SheetIntent) => void;
  liveEnabled: boolean;
  outing: { status: "recording" | "paused" | "ended" } | null;
  /** A LIVE session is already kept on this phone (not finished): it is resumed from the Séance tab, a second one is not started. */
  liveOpen: boolean;
}) {
  if (!sport) return null;
  const gps = GpsEngine.isGpsSport(sport);
  const distance = Sports.formOf(sport) === "distance";
  const blocked = directBlocked(outing);
  // B1 § 6.1: every direct start waits for the outing kept on this phone; an open LIVE session is resumed, not started twice.
  const liveBlocked = liveEnabled ? (blocked ?? (liveOpen ? t("session.sheet.liveOpen") : null)) : null;
  const reason = liveBlocked ?? blocked;
  const pick = (intent: SheetIntent) => {
    onClose();
    onPick(intent);
  };
  return (
    <Sheet visible onClose={onClose} title={Sports.label(sport)}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.s2 }}>
        <Icon name={Sports.iconOf(sport)} size={22} color={colors.cy} />
        <T variant="small" tone="muted" style={{ flex: 1 }}>
          {gps ? t("session.sheet.familyGps", { family: Sports.FAMILY_LABEL[Sports.familyOf(sport)] }) : Sports.FAMILY_LABEL[Sports.familyOf(sport)]}
        </T>
      </View>
      <View style={{ gap: space.s2 }} testID="sport-sheet">
        <Button label={t("session.sheet.log")} icon="edit" onPress={() => pick({ screen: "SessionForm", params: { sport } })} testID="sheet-log" />
        {gps ? (
          <Button kind="secondary" label={t("session.sheet.gps")} icon="route" disabled={!!blocked} accessibilityHint={blocked ?? undefined} onPress={() => pick({ screen: "GpsRecord", params: { sport } })} testID="sheet-gps" />
        ) : null}
        {liveEnabled ? (
          <Button kind="secondary" label={t("session.sheet.live")} icon="play" disabled={!!liveBlocked} accessibilityHint={liveBlocked ?? undefined} onPress={() => pick({ screen: "LiveSession", params: { sport } })} testID="sheet-live" />
        ) : (
          // B2 C2-11: with LIVE closed the form's stopwatch is offered for every sport, a GPS one too (the website's « Chrono sans GPS »).
          <Button kind="secondary" label={t("session.sheet.chrono")} icon="timer" disabled={!!blocked} accessibilityHint={blocked ?? undefined} onPress={() => pick({ screen: "SessionForm", params: { sport, chrono: true } })} testID="sheet-chrono" />
        )}
        {distance ? (
          <Button kind="secondary" label={t("session.sheet.gpx")} icon="upload" onPress={() => pick({ screen: "SessionForm", params: { sport, importGpx: true } })} testID="sheet-gpx" />
        ) : null}
      </View>
      {reason ? <T variant="small" tone="warn" testID="sheet-direct-blocked">{reason}</T> : null}
      <T variant="caption" tone="faint">
        {gps ? t("session.sheet.gpsOptional") : t("session.sheet.allMeasures")}
      </T>
    </Sheet>
  );
}
