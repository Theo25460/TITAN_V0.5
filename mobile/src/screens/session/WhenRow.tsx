/* When: one row, and a sheet for the rest (now, yesterday, another day, the time). */
import { useState } from "react";
import { View } from "react-native";
import { DateSheet, TimeSheet } from "../../components/Picker";
import { awayZone, dated, localDateKey, performedAt, zoneOf, type SessionDraft } from "../../core/session";
import { formatDate, getLocale, getLocaleTag, t } from "../../i18n";
import { placeOf, zoneChoices, zoneNote, zoneText } from "../../lib/zones";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";

type When = Pick<SessionDraft, "when" | "date" | "time" | "zone">;
const pad = (n: number) => String(n).padStart(2, "0");
/** An old day says its year (F36): an imported file can be of any year. */
const dayOf = (date: string) => formatDate(new Date(`${date}T12:00:00`), { weekday: "short", day: "numeric", month: "short", ...(date.slice(0, 4) === localDateKey(new Date()).slice(0, 4) ? {} : { year: "numeric" }) }, getLocale() === "fr" ? "fr-FR" : getLocaleTag());

export function whenText({ when, date, time, zone }: When): string {
  if (when === "now") return t("session.form.now");
  const away = awayZone({ when, zone }), said = `${when === "yesterday" ? t("session.form.yesterday") : dayOf(date)}, ${time || (when === "yesterday" ? "18:00" : "12:00")}`;
  return away ? `${said} (${placeOf(away.name) || zoneText(away.name, away.ms)})` : said;
}

export function WhenRow({ draft, onChange, error, note }: { draft: When; onChange: (patch: Partial<When>) => void; error?: string; /** What the chosen day changes. */ note?: string | null }) {
  const [open, setOpen] = useState(false);
  const [picker, setPicker] = useState<"date" | "time" | null>(null);
  const [places, setPlaces] = useState(false);
  const { when, date, time } = draft, zone = zoneOf(draft), supposed = zoneNote(draft);
  const at = new Date(`${date}T${time || "12:00"}:00`);
  const value = Number.isNaN(at.getTime()) ? new Date() : at;
  const choose = (next: When["when"]) => {
    // An hour typed here is this phone's: only « another day » keeps the place read in the file.
    onChange(next === "other" ? { when: next } : { when: next, zone: null });
    if (next === "now") setOpen(false);
    if (next === "other") setPicker("date");
  };
  const close = () => { setOpen(false); setPlaces(false); };
  /** The same instant, on the clock of the chosen place. */
  const move = (name: string) => {
    setPlaces(false);
    if (zone && name !== zone.name) onChange(dated(performedAt(draft as SessionDraft)?.getTime() ?? zone.ms, name, "chosen"));
  };
  return (
    <View>
      <ListRow title={t("session.form.when")} note={whenText(draft)} detail={supposed ?? undefined} last onPress={() => setOpen(true)} testID="when"
        accessibilityLabel={supposed ? `${t("session.form.when")}, ${whenText(draft)}. ${supposed}` : undefined} />
      {error ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite">{error}</Txt> : null}
      {note ? <Txt as="secondary" tone="attention">{note}</Txt> : null}
      <LocalSheet visible={open} onClose={close} title={places && zone ? t("session.zone.title") : t("session.form.when")}>
        {places && zone ? zoneChoices(zone.name).map((name, i, all) => <ListRow key={name} testID={`zone-${name}`} title={zoneText(name, zone.ms)} selected={name === zone.name} last={i === all.length - 1} onPress={() => move(name)} />) : <>
        <ListRow testID="when-now" title={t("session.form.now")} selected={when === "now"} onPress={() => choose("now")} />
        <ListRow testID="when-yesterday" title={t("session.form.yesterday")} selected={when === "yesterday"} onPress={() => choose("yesterday")} />
        <ListRow testID="when-other" title={t("session.form.otherDay")} note={when === "other" ? dayOf(date) : undefined} selected={when === "other"} last={when === "now"} onPress={() => choose("other")} />
        {when === "now" ? null : <ListRow testID="when-time" title={t("entry.when.time")} note={time || "12:00"} last={!zone} onPress={() => setPicker("time")} />}
        {zone ? <ListRow testID="when-zone" title={t("session.zone.title")} note={zoneText(zone.name, zone.ms)} last onPress={() => setPlaces(true)} /> : null}
        {picker === "date" ? <DateSheet req={{ value, mode: "date", maximumDate: new Date(), onChange: () => {} }} onDone={(d) => { setPicker(null); if (d) onChange({ date: localDateKey(d) }); }} /> : null}
        {picker === "time" ? <TimeSheet req={{ value, mode: "time", is24Hour: true, onChange: () => {} }} onDone={(d) => { setPicker(null); if (d) onChange({ time: `${pad(d.getHours())}:${pad(d.getMinutes())}` }); }} /> : null}
        </>}
      </LocalSheet>
    </View>
  );
}
