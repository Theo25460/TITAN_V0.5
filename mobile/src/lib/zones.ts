/* F27: how a time zone is said. The French names are the website's (js/core/fuseau.js); a place whose name changes in another language has
   its own key, any other keeps the name of its zone. */
import { Fuseau } from "../core";
import { awayZone, zoneOf, type SessionDraft } from "../core/session";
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

/** Where the hour of the session comes from, when it is not the one of this phone or when nothing says it. */
export function zoneNote(draft: Pick<SessionDraft, "when" | "zone">): string | null {
  const zone = zoneOf(draft);
  if (!zone || zone.source === "chosen" || (!awayZone(draft) && zone.source !== "device")) return null;
  const place = zoneText(zone.name, zone.ms);
  if (zone.source === "device") return t("session.zone.supposed", { place });
  const time = placeOf(zone.name) ? t("session.zone.ofPlace", { place }) : t("session.zone.ofOffset", { offset: place });
  return zone.source === "track" ? t("session.zone.track", { time }) : t("session.zone.file", { time });
}
