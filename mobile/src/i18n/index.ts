/* C2 (V2.1) — languages of the app: French (reference), English, German.
   - The language follows the phone (iOS per-app language and Android 13 per-app language included), unless the player
     picked one in Réglages › Langue. A phone in another language gets English, the widest of the three (explicit choice,
     documented in docs/C2_PORTAGE_LANGUES.md).
   - t(key, params) returns the sentence; a key missing in English or German falls back to French — never to the key —
     and is recorded so the test suite and the debug build can see it (missingKeys()).
   - Business identifiers (sport ids, units stored in the data, flags, quest ids) are never translated: only their display. */
import { Fragment, createElement, useSyncExternalStore, type ReactNode } from "react";
import { CATALOGS, type MessageKey, type PluralKey } from "./messages";
import type { Message, Plural } from "./define";

export type Locale = "fr" | "en" | "de";
export type LocalePreference = Locale | "system";
export const LOCALES: readonly Locale[] = ["fr", "en", "de"];
export const REFERENCE_LOCALE: Locale = "fr";
/** A phone whose language TITAN does not speak gets English. */
export const UNSUPPORTED_FALLBACK: Locale = "en";
const DEFAULT_TAG: Record<Locale, string> = { fr: "fr-FR", en: "en-GB", de: "de-DE" };
const PREF_KEY = "titan.locale.v1";

type DeviceLocale = { languageCode: string | null; languageTag: string };

function deviceLocales(): DeviceLocale[] {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const loc = require("expo-localization") as { getLocales?: () => DeviceLocale[] };
    return loc.getLocales?.() ?? [];
  } catch {
    return [];
  }
}

/** The first phone language TITAN speaks, with its regional tag for dates and numbers (en-US keeps its month/day order). */
export function resolveDeviceLocale(list: DeviceLocale[] = deviceLocales()): { locale: Locale; tag: string } {
  for (const l of list) {
    const code = (l.languageCode ?? l.languageTag.split("-")[0] ?? "").toLowerCase();
    if ((LOCALES as readonly string[]).includes(code)) return { locale: code as Locale, tag: l.languageTag || DEFAULT_TAG[code as Locale] };
  }
  return { locale: UNSUPPORTED_FALLBACK, tag: DEFAULT_TAG[UNSUPPORTED_FALLBACK] };
}

let preference: LocalePreference = "system";
let device = resolveDeviceLocale();
let current: Locale = device.locale;
let currentTag: string = device.tag;
const listeners = new Set<() => void>();
const missing = new Set<string>();

function apply() {
  const next = preference === "system" ? device.locale : preference;
  const tag = next === device.locale ? device.tag : DEFAULT_TAG[next];
  if (next === current && tag === currentTag) return;
  current = next;
  currentTag = tag;
  listeners.forEach((f) => f());
}

export const getLocale = (): Locale => current;
/** BCP-47 tag used by Intl for dates and numbers (e.g. fr-FR, en-US, de-AT). */
export const getLocaleTag = (): string => currentTag;
export const getLocalePreference = (): LocalePreference => preference;
/** The phone's own language, as TITAN would use it with « Langue du téléphone ». */
export const getDeviceLocale = (): Locale => device.locale;

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Re-reads the phone languages (the app comes back to the foreground after the player changed them). */
export function refreshDeviceLocale(list?: DeviceLocale[]) {
  device = resolveDeviceLocale(list);
  apply();
}

export async function loadLocalePreference(): Promise<LocalePreference> {
  try {
    const { readJSON } = await import("../lib/storage");
    const p = await readJSON<LocalePreference>(PREF_KEY, "system");
    preference = p === "system" || (LOCALES as readonly string[]).includes(p) ? p : "system";
  } catch {
    preference = "system";
  }
  apply();
  return preference;
}

export async function setLocalePreference(p: LocalePreference): Promise<void> {
  preference = p;
  apply();
  const { writeJSON } = await import("../lib/storage");
  await writeJSON(PREF_KEY, p);
}

/** Tests and previews: force a language without touching storage. */
export function setLocaleForTests(locale: Locale, tag: string = DEFAULT_TAG[locale]) {
  preference = locale;
  device = { locale, tag };
  current = locale;
  currentTag = tag;
  listeners.forEach((f) => f());
}

/** React components that must re-render on a language change read it through this hook. */
export function useLocale(): Locale {
  return useSyncExternalStore(subscribeLocale, getLocale, getLocale);
}

/* ---------------------------------------------------------------- plurals */

/** CLDR cardinal categories for the three languages (Hermes has no Intl.PluralRules). French: 0 and 1 are singular
    ("0 séance", "1,5 km" too: i = 0 or 1); English and German: only exactly 1. */
export function pluralCategory(n: number, locale: Locale = current): "one" | "other" {
  const abs = Math.abs(n);
  if (locale === "fr") return abs < 2 ? "one" : "other";
  return abs === 1 ? "one" : "other";
}

/* ---------------------------------------------------------------- lookup */

type Params = Record<string, string | number | null | undefined>;

function lookup(key: string, locale: Locale): Message | undefined {
  const own = CATALOGS[locale][key];
  if (own !== undefined && own !== "") return own;
  if (locale !== REFERENCE_LOCALE) missing.add(`${locale}:${key}`);
  return CATALOGS[REFERENCE_LOCALE][key];
}

function pick(msg: Message, params: Params | undefined, locale: Locale): string {
  if (typeof msg === "string") return msg;
  const count = Number(params?.count ?? 0);
  const p = msg as Plural;
  if (count === 0 && p.zero !== undefined) return p.zero;
  return p[pluralCategory(count, locale)] ?? p.other;
}

function fill(text: string, params: Params | undefined): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (all, name: string) => {
    const v = params[name];
    if (v === undefined || v === null) return all;
    if (name === "count" && typeof v === "number") return formatNumber(v);
    return String(v);
  });
}

/** The sentence for `key` in the app language, with {placeholders} filled. {count} is written with local digits. */
export function t(key: PluralKey, params: Params & { count: number }): string;
export function t(key: MessageKey, params?: Params): string;
export function t(key: MessageKey, params?: Params): string {
  const msg = lookup(key, current);
  if (msg === undefined) {
    missing.add(`${current}:${key}`);
    return key;
  }
  return fill(pick(msg, params, current), params);
}

/** Same as t() but placeholders may be React nodes (bold e-mail, a link…): returns a fragment for a <T> parent. */
export function rich(key: MessageKey, params: Record<string, ReactNode>): ReactNode {
  const msg = lookup(key, current);
  if (msg === undefined) return key;
  const text = pick(msg, params as Params, current);
  const parts: ReactNode[] = [];
  let last = 0;
  text.replace(/\{(\w+)\}/g, (all, name: string, offset: number) => {
    if (offset > last) parts.push(text.slice(last, offset));
    const v = params[name];
    parts.push(v === undefined || v === null ? all : v);
    last = offset + all.length;
    return all;
  });
  if (last < text.length) parts.push(text.slice(last));
  return createElement(Fragment, null, ...parts.map((p, i) => createElement(Fragment, { key: i }, p)));
}

/** Whether a key exists (dynamic keys built from data ids: sports, worlds…). */
export function hasMessage(key: string, locale: Locale = current): boolean {
  const v = CATALOGS[locale][key];
  return v !== undefined && v !== "";
}

/** Keys that fell back to French since start (or the last reset): the release check and the debug build read them. */
export function missingKeys(): string[] {
  return [...missing].sort();
}
export function resetMissingKeys() {
  missing.clear();
}

/* ---------------------------------------------------------------- numbers and dates */

const nfCache = new Map<string, Intl.NumberFormat>();
/** 1234.5 → "1 234,5" (fr), "1,234.5" (en), "1.234,5" (de). Non-breaking spaces as on the website. */
export function formatNumber(v: number, digits = 0, locale: string = currentTag): string {
  if (!Number.isFinite(v)) return "—";
  const k = `${locale}|${digits}`;
  let nf = nfCache.get(k);
  if (!nf) {
    nf = new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: 0 });
    nfCache.set(k, nf);
  }
  return nf.format(v).replace(/[\u202f\u00a0]/g, "\u00a0");
}

export function formatDate(date: Date | string | number, options: Intl.DateTimeFormatOptions, locale: string = currentTag): string {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "—";
  // American English turns a weekday and its number around (« 25 Friday »): the weekday comes first, as in every other English.
  if (locale.startsWith("en") && options.weekday && options.day && !options.month && !options.year) return `${d.toLocaleDateString(locale, { weekday: options.weekday, timeZone: options.timeZone })} ${d.toLocaleDateString(locale, { day: options.day, timeZone: options.timeZone })}`;
  return d.toLocaleDateString(locale, options);
}

export function formatTime(date: Date | string | number, locale: string = currentTag): string {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

/** Language of the voice coach and of other system services (expo-speech). */
export function speechLanguage(): string {
  return DEFAULT_TAG[current];
}
