/* What was read in a GPX file, before the session is saved (SIM-09): the sport it fills, the date, the duration and the distance. */
import { View } from "react-native";
import { Format, Sports } from "../../core";
import type { DraftZone, SessionDraft } from "../../core/session";
import { onClock } from "../../lib/zones";
import { t } from "../../i18n";
import { Block } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";

const pad = (n: number) => String(n).padStart(2, "0");

/** The kind of file is said as on the website (seance.js gpxImportHtml) when the parser gave it. */
export const gpxKindLabel = (gpx: Pick<NonNullable<SessionDraft["gpx"]>, "kind" | "routeType">) =>
  gpx.kind === "recorded" ? t("session.gpx.kindRecorded") : gpx.kind === "route" ? (gpx.routeType === "planned_route" ? t("session.gpx.kindPlanned") : t("session.gpx.kindUntimed")) : gpx.kind === "incomplete" ? t("session.gpx.kindIncomplete") : null;

/** The silences of 5 minutes or more are said before the session is saved: what is not counted, or what is left to type. */
export function gpxGapText(gpx: Pick<NonNullable<SessionDraft["gpx"]>, "movingMinutes" | "longGaps">): string | null {
  const gaps = gpx.longGaps;
  if (!gaps?.count) return null;
  const params = { count: gaps.count, duration: Format.duration(gaps.seconds / 60) };
  if (!gpx.movingMinutes) return t("session.form.gpxGapUnknown", params);
  return [t("session.form.gpxGap", params), gaps.missedKm > 0 ? t("session.form.gpxGapMissed", { distance: Format.distance(gaps.missedKm) }) : ""].filter(Boolean).join(" ");
}

/** What the reading left out or completed is said, like the silences: nothing is corrected in silence. */
export function fileNotes(gpx: NonNullable<SessionDraft["gpx"]>): string[] {
  return [
    gpx.ignoredPoints ? t("session.file.setAside", { count: gpx.ignoredPoints }) : "",
    gpx.filledAltitudes ? t("session.file.altitudes", { count: gpx.filledAltitudes }) : "",
    gpx.skippedSets ? t("session.file.skippedSets", { count: gpx.skippedSets }) : "",
    gpx.damaged ? t("session.file.damaged") : "",
    gpx.truncated ? t("session.file.cutNote") : "",
    gpx.kept ? t("session.file.kept") : "",
  ].filter(Boolean);
}

/** A value the file does not hold is a dash, never a guess: a GPX without times gets no duration.
    B2 C2-10: date, duration and distance are those kept from the file when it was imported (draft.gpx), never the fields the athlete
    may have corrected since. A draft stored before the read distance was kept has only the Distance field: that line then says
    « Distance saisie », not « lu ». */
export function GpxPreview({ sport, gpx, distance, zone = null }: { sport: string; gpx: NonNullable<SessionDraft["gpx"]>; distance: string; /** F27: the clock its date is read on. */ zone?: DraftZone | null }) {
  const start = gpx.start ? onClock(gpx.start, zone?.name) : null;
  const date = start && !Number.isNaN(start.getTime()) ? `${Format.fullDay(start)}, ${pad(start.getHours())}:${pad(start.getMinutes())}` : "—";
  const moving = gpx.movingMinutes && gpx.movingMinutes > 0 ? gpx.movingMinutes : null;
  const total = gpx.elapsedMinutes && gpx.elapsedMinutes > 0 ? gpx.elapsedMinutes : null;
  const duration = moving ? (total ? t("session.gpx.movingTotal", { moving: Format.duration(moving), total: Format.duration(total) }) : t("session.gpx.moving", { moving: Format.duration(moving) })) : "—";
  const read = typeof gpx.fileKm === "number" && Number.isFinite(gpx.fileKm) ? gpx.fileKm : null;
  // A watch file is named by its format; a GPX keeps saying what it holds.
  const kind = gpx.format && gpx.format !== "gpx" ? gpx.format.toUpperCase() : gpxKindLabel(gpx);
  const typed = !("fileKm" in gpx);
  const rows: [string, string, string][] = [
    ["sport", t("session.gpx.sport"), Sports.label(sport)],
    ...(kind ? [["kind", t("session.gpx.file"), kind] as [string, string, string]] : []),
    ["date", t("session.gpx.date"), date],
    ["duration", t("session.gpx.duration"), duration],
    !typed ? ["distance", t("session.gpx.distance"), gpx.meters ? `${Format.number(gpx.meters)} m` : read ? Format.distance(read) : "—"] : ["distance", t("session.gpx.typedDistance"), distance.trim() ? `${distance.trim()} km` : "—"],
  ];
  return (
    <View testID="gpx-preview">
      <Block>
        <Txt as="label">{t("entry.form.fileRead")}</Txt>
        {rows.map(([key, label, value]) => (
          <View key={key} style={{ flexDirection: "row", gap: 12 }} accessible accessibilityLabel={t("session.gpx.a11y", { label, value: value === "—" ? (key === "distance" && typed ? t("session.gpx.notTyped") : t("session.gpx.notInFile")) : value })} testID={`gpx-preview-${key}`}>
            <Txt as="secondary" style={{ minWidth: 72 }}>{label}</Txt>
            <Txt as="secondary" tone="default" style={{ flex: 1 }}>{value}</Txt>
          </View>
        ))}
      </Block>
    </View>
  );
}
