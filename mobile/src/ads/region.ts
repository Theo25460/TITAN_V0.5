/* R7: is this phone in Europe, by its own settings? Google answers from the network address; when it says that no consent is required
   while the phone is set in Europe, one of the two is wrong, and TITAN asks for no advertising (manager.ts).
   Countries: the European Economic Area, its territories, the United Kingdom and Switzerland. Unknown counts as Europe. */
const COUNTRIES = new Set(("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH"
  + " GP MQ GF RE YT MF AX GI IM JE GG").split(" "));
const ZONES = /^(?:Europe\/(?!Moscow|Minsk|Istanbul|Samara|Volgograd|Saratov|Astrakhan|Ulyanovsk|Kirov|Kaliningrad)|Atlantic\/(?:Canary|Madeira|Azores|Reykjavik|Faroe)|Arctic\/Longyearbyen|Asia\/(?:Nicosia|Famagusta)|Africa\/Ceuta|America\/(?:Guadeloupe|Martinique|Cayenne|Marigot)|Indian\/(?:Reunion|Mayotte))/;

export function inEurope(region: string | null | undefined, zone: string | null | undefined): boolean {
  if (!region && !zone) return true;
  return COUNTRIES.has(String(region ?? "").toUpperCase()) || ZONES.test(String(zone ?? ""));
}
export function phoneInEurope(): boolean {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const loc = require("expo-localization") as typeof import("expo-localization");
    return inEurope(loc.getLocales()[0]?.regionCode, loc.getCalendars()[0]?.timeZone);
  } catch {
    return true;
  }
}
