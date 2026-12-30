/* C2 — the website's pure modules (src/core/web, byte-identical copies checked by hash) format in French. The app does
   not fork them: it wraps the two display entry points every screen uses, Format and Sports.label, so that French keeps
   exactly the website's output and English/German get their own words, digits and dates. Stored values (minutes, km,
   kg, sport ids, ISO dates) are never changed — only their display. */
import { formatDate, formatNumber, formatTime, getLocale, getLocaleTag, pluralCategory, type Locale } from "./index";
import { FAMILY_LABELS, FORM_LABELS, SPORT_ALIASES, SPORT_NAMES } from "./sports";

const DAY = 86_400_000;
const isNum = (v: unknown) => v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v));

/** The units of the measures of each sport (F6), one and several. */
const UNITS: Record<Exclude<Locale, "fr">, Record<string, [string, string]>> = {
  en: { coups: ["stroke", "strokes"], lancers: ["throw", "throws"], points: ["point", "points"], cibles: ["hit", "hits"], sauts: ["jump", "jumps"] },
  de: { coups: ["Schlag", "Schläge"], lancers: ["Wurf", "Würfe"], points: ["Punkt", "Punkte"], cibles: ["Treffer", "Treffer"], sauts: ["Sprung", "Sprünge"] },
};
type Words = { h: string; min: string; s: string; hours: string; today: string; yesterday: string; reps: string };
const WORDS: Record<Exclude<Locale, "fr">, Words> = {
  en: { h: "h", min: "min", s: "s", hours: "h", today: "today", yesterday: "yesterday", reps: "reps" },
  de: { h: "Std.", min: "Min.", s: "s", hours: "Std.", today: "heute", yesterday: "gestern", reps: "Wdh." },
};

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyFormat = Record<string, any>;

/** Same functions and signatures as TitanFormat; French goes to the website's own implementation. */
export function localizeFormat<F extends AnyFormat>(core: F): F {
  const w = () => WORDS[getLocale() as Exclude<Locale, "fr">];
  const fr = () => getLocale() === "fr";
  const number = (v: unknown, digits = 0) => (isNum(v) ? formatNumber(Number(v), digits, getLocaleTag()) : "—");
  const duration = (minutes: unknown): string => {
    if (!isNum(minutes) || Number(minutes) <= 0) return "—";
    const m = Number(minutes);
    const W = w();
    if (m < 1) return `${Math.round(m * 60)} ${W.s}`;
    const h = Math.floor(m / 60);
    const rest = Math.round(m - h * 60);
    if (h === 0) return `${Math.round(m)} ${W.min}`;
    if (rest === 0) return `${h} ${W.h}`;
    if (rest === 60) return `${h + 1} ${W.h}`;
    return `${h} ${W.h} ${String(rest).padStart(2, "0")} ${W.min}`;
  };
  const distance = (km: unknown): string => {
    if (!isNum(km) || Number(km) <= 0) return "—";
    const v = Number(km);
    if (v < 1) return `${number(v * 1000)} m`;
    return `${number(v, v < 100 ? 1 : 0)} km`;
  };
  const startOfDay = (d: unknown) => {
    const x = new Date(d as string);
    x.setHours(0, 0, 0, 0);
    return x;
  };
  const wrapped: AnyFormat = {
    ...core,
    number: (v: unknown, digits?: number) => (fr() ? core.number(v, digits) : number(v, digits)),
    duration: (m: unknown) => (fr() ? core.duration(m) : duration(m)),
    hours: (minutes: unknown) => {
      if (fr()) return core.hours(minutes);
      if (!isNum(minutes)) return "—";
      const h = Number(minutes) / 60;
      return `${number(h, h < 10 ? 1 : 0)} ${w().hours}`;
    },
    distance: (km: unknown) => (fr() ? core.distance(km) : distance(km)),
    pace: (km: unknown, minutes: unknown) => core.pace(km, minutes),
    speed: (km: unknown, minutes: unknown) => {
      if (fr()) return core.speed(km, minutes);
      if (!isNum(km) || !isNum(minutes) || Number(km) <= 0 || Number(minutes) <= 0) return "—";
      return `${number(Number(km) / (Number(minutes) / 60), 1)} km/h`;
    },
    weight: (kg: unknown) => {
      if (fr()) return core.weight(kg);
      if (!isNum(kg)) return "—";
      const v = Number(kg);
      return v >= 1000 ? `${number(v / 1000, v >= 10000 ? 0 : 1)} t` : `${number(v, 2)} kg`;
    },
    relativeDay: (date: unknown, now: Date = new Date()) => {
      if (fr()) return core.relativeDay(date, now);
      const d = new Date(date as string);
      if (Number.isNaN(d.getTime())) return "—";
      const diff = Math.round((startOfDay(now).getTime() - startOfDay(d).getTime()) / DAY);
      if (diff === 0) return w().today;
      if (diff === 1) return w().yesterday;
      if (diff > 1 && diff < 7) return formatDate(d, { weekday: "long" }, getLocaleTag());
      const sameYear = d.getFullYear() === new Date(now).getFullYear() || Math.abs(diff) < 183; // js/core/format.js
      return formatDate(d, sameYear ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" }, getLocaleTag());
    },
    longDate: (date: unknown) => (fr() ? core.longDate(date) : formatDate(date as string, { weekday: "long", day: "numeric", month: "long" }, getLocaleTag())),
    fullDay: (date: unknown, now: unknown = new Date()) => (fr() ? core.fullDay(date, now) : formatDate(date as string, { weekday: "long", day: "numeric", month: "long", ...(new Date(date as string).getFullYear() === new Date(now as string).getFullYear() ? {} : { year: "numeric" }) }, getLocaleTag())),
    time: (date: unknown) => (fr() ? core.time(date) : formatTime(date as string, getLocaleTag())),
    plural: (n: unknown, one: string, many: string) => (fr() ? core.plural(n, one, many) : `${number(n)} ${pluralCategory(Number(n)) === "one" ? one : many}`),
    clock: (minutes: unknown) => {
      if (fr()) return core.clock(minutes);
      if (!isNum(minutes) || Number(minutes) <= 0) return "—";
      const total = Math.round(Number(minutes) * 60);
      if (total % 60 === 0) return duration(total / 60);
      const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), sec = total % 60;
      return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
    },
    // English writes the hundredths of a time after a point, French and German after a comma.
    stopwatch: (seconds: unknown) => (getLocale() === "en" ? core.stopwatch(seconds).replace(",", ".") : core.stopwatch(seconds)),
    recordValue: (unit: unknown, value: unknown) => {
      if (fr()) return core.recordValue(unit, value);
      const W = w();
      if (unit === "km") return distance(value);
      if (unit === "min") {
        const v = Number(value);
        const sec = Math.round((v - Math.floor(v)) * 60);
        if (isNum(v) && v < 60 && sec > 0 && sec < 60) return `${Math.floor(v)} ${W.min} ${String(sec).padStart(2, "0")} ${W.s}`;
        return duration(value);
      }
      if (unit === "kg") return `${number(value, 2)} kg`;
      if (unit === "reps" || unit === "rép.") return `${number(value)} ${W.reps}`;
      if (unit === "s") return `${number(value)} s`;
      if (unit === "m") return `${number(value)} m`;
      if (unit === "metres") return `${number(value, 2)} m`;
      if (unit === "chrono") return wrapped.stopwatch(value);
      const own = UNITS[getLocale() as Exclude<Locale, "fr">][String(unit)];
      if (own) return `${number(value, 2)} ${own[Math.abs(Number(value)) === 1 ? 0 : 1]}`;
      if (unit === "%") return `${number(value, 2)}${getLocale() === "en" ? "" : " "}%`;
      if (unit === "W" || unit === "m/min") return `${number(value, 2)} ${unit}`;
      return String(value ?? "—") + (unit ? ` ${unit}` : "");
    },
  };
  return wrapped as F;
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Sports: the display name follows the language; ids, families, forms and units stay those of the catalogue. */
export function localizeSports<S extends AnyFormat>(core: S): S {
  const loc = () => getLocale();
  const name = (id: string): string => {
    const l = loc();
    if (l === "fr") return core.label(id);
    return SPORT_NAMES[l][id] ?? core.label(id);
  };
  const withName = <E extends { id: string; label: string }>(e: E): E => ({ ...e, label: name(e.id) });
  const FORMS = new Proxy(core.FORMS, {
    get(target, prop: string) {
      const base = target[prop];
      const l = loc();
      if (!base || l === "fr") return base;
      return { ...base, label: (FORM_LABELS[l] as Record<string, string>)[prop] ?? base.label };
    },
  });
  const FAMILY_LABEL = new Proxy(core.FAMILY_LABEL, {
    get(target, prop: string) {
      const l = loc();
      if (l === "fr") return target[prop];
      return (FAMILY_LABELS[l] as Record<string, string>)[prop] ?? target[prop];
    },
  });
  const wrapped: AnyFormat = {
    ...core,
    FORMS,
    FAMILY_LABEL,
    label: name,
    all: () => core.all().map(withName),
    search: (query: string, opts?: { limit?: number }) => {
      const l = loc();
      const base = core.search(query, opts).map(withName);
      if (l === "fr") return base;
      // English and German: the player types the name in their language (and the French one still works).
      const q = norm(query);
      if (!q) return base;
      const seen = new Set(base.map((e: { id: string }) => e.id));
      const extra: { id: string; label: string; family: unknown; form: unknown; score: number }[] = [];
      for (const [id, label] of Object.entries(SPORT_NAMES[l])) {
        if (seen.has(id) || id === core.OTHER) continue;
        const words = [label, ...(SPORT_ALIASES[l][id] ?? [])].map(norm);
        const score = words.some((x) => x.startsWith(q)) ? 90 : words.some((x) => x.split(/[\s-]+/).some((p) => p.startsWith(q))) ? 70 : words.some((x) => x.includes(q)) ? 50 : 0;
        if (score) extra.push({ id, label, family: core.familyOf(id), form: core.formOf(id), score });
      }
      // A localized match on the start of the name ranks before French-only matches.
      const merged = [...extra.filter((e) => e.score >= 90), ...base, ...extra.filter((e) => e.score < 90)];
      return opts?.limit ? merged.slice(0, opts.limit) : merged;
    },
  };
  return wrapped as S;
}
/* eslint-enable @typescript-eslint/no-explicit-any */
