/* F27: how a time zone is said. The French names are the website's (js/core/fuseau.js); a place whose name changes in another language has
   its own key, any other keeps the name of its zone. */
import { Fuseau, Training } from "../core";
import { zoneOf, type DraftZone, type SessionDraft } from "../core/session";
import { getLocale, hasMessage, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";

// i18n-dynamic: "session.zone.place."
const nameOf = (zone: string) => {
  const key = `session.zone.place.${zone.replace(/\//g, "_")}`;
  if (hasMessage(key)) return t(key as MessageKey);
  return getLocale() === "fr" ? undefined : zone.split("/").pop()!.replace(/_/g, " ");
};
/** « Martinique »; empty when the zone is only an offset. */
export const placeOf = (zone: string) => Fuseau.lieu(zone, nameOf);
/** « Martinique (UTC−4) », with the offset of that day. */
export const zoneText = (zone: string, ms: number) => Fuseau.libelle(zone, ms, nameOf);
/** The zones an athlete can choose: the one in use, this phone's, then the usual places. */
export const zoneChoices = (current: string) => [...new Set([current, Fuseau.appareil(), ...Fuseau.LIEUX.map(([zone]) => zone)])];

/** The hour of a session as its place showed it, to be read with the usual formats. Without a zone: this phone's. */
export const onClock = (iso: string, zone?: string | null): Date => (zone ? Training.at({ date: iso, details: { timezone: zone } }) : new Date(iso));

/** Nothing says the zone: the one of this phone is supposed, and that is said. Known or chosen, it needs no line. `short`: inside a row that says other things. */
export function zoneNote(draft: Pick<SessionDraft, "when" | "zone">, short = false): string | null {
  const zone = zoneOf(draft);
  if (zone?.source !== "device") return null;
  const place = getLocale() === "fr" ? Fuseau.duLieu(zone.name) : placeOf(zone.name);
  if (short) return place ? t("session.zone.supposedShort", { place }) : t("session.zone.supposedShortHere");
  return place ? t("session.zone.supposed", { place }) : t("session.zone.supposedHere");
}

/** The zone of a session offered by Santé Connect: the offset its source wrote, otherwise this phone's. */
export const sourceZone = (c: { startedAt: string; offset?: number }): DraftZone => {
  const ms = Date.parse(c.startedAt), { zone, source } = Fuseau.choisir({ ms, decalage: c.offset, appareil: Fuseau.appareil() });
  return { name: zone, source, ms };
};
