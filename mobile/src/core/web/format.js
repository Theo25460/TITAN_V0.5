/* TITAN 300 — French formatting for sport data. Pure, testable. */
/** @typedef {any} Loose A date-like value as the app stores it (ISO string, timestamp, Date); invalid values are handled by each function. */
(function (root) {
  "use strict";
  const DAY = 86400000;
  const nf = (digits = 0) =>
    new Intl.NumberFormat("fr-FR", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
  const N0 = nf(0), N1 = nf(1), N2 = nf(2);

  /** @param {unknown} v */
  const isNum = (v) => v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v));

  /** @param {unknown} v @param {number} [digits] */
  function number(v, digits = 0) {
    if (!isNum(v)) return "—";
    return (digits === 0 ? N0 : digits === 1 ? N1 : N2).format(Number(v)).replace(/ /g, " ");
  }

  /** 95 → "1 h 35", 45 → "45 min", 0.5 → "30 s". @param {unknown} minutes */
  function duration(minutes) {
    if (!isNum(minutes) || Number(minutes) <= 0) return "—";
    const m = Number(minutes);
    if (m < 1) return `${Math.round(m * 60)} s`;
    const h = Math.floor(m / 60);
    const rest = Math.round(m - h * 60);
    if (h === 0) return `${Math.round(m)} min`;
    if (rest === 0) return `${h} h`;
    if (rest === 60) return `${h + 1} h`;
    return `${h} h ${String(rest).padStart(2, "0")}`;
  }

  /** Hours with one decimal for totals: 13.5 → "13,5 h". @param {unknown} minutes */
  function hours(minutes) {
    if (!isNum(minutes)) return "—";
    const h = Number(minutes) / 60;
    return `${number(h, h < 10 ? 1 : 0)} h`;
  }

  /** @param {unknown} km */
  function distance(km) {
    if (!isNum(km) || Number(km) <= 0) return "—";
    const v = Number(km);
    if (v < 1) return `${number(v * 1000)} m`;
    return `${number(v, v < 100 ? 1 : 0)} km`;
  }

  /** Pace in min/km from distance (km) and duration (min): "5:12 /km". */
  /** @param {unknown} km @param {unknown} minutes */
  function pace(km, minutes) {
    if (!isNum(km) || !isNum(minutes) || Number(km) <= 0 || Number(minutes) <= 0) return "—";
    const secPerKm = Math.round((Number(minutes) * 60) / Number(km));
    if (secPerKm > 3600) return "—";
    return `${Math.floor(secPerKm / 60)}:${String(secPerKm % 60).padStart(2, "0")} /km`;
  }

  /** @param {unknown} km @param {unknown} minutes */
  function speed(km, minutes) {
    if (!isNum(km) || !isNum(minutes) || Number(km) <= 0 || Number(minutes) <= 0) return "—";
    return `${number(Number(km) / (Number(minutes) / 60), 1)} km/h`;
  }

  /** @param {unknown} kg */
  function weight(kg) {
    if (!isNum(kg)) return "—";
    const v = Number(kg);
    return v >= 1000 ? `${number(v / 1000, v >= 10000 ? 0 : 1)} t` : `${number(v, 2)} kg`;
  }

  /** @param {Loose} d */
  const startOfDay = (d) => {
    const t = new Date(d);
    t.setHours(0, 0, 0, 0);
    return t;
  };

  /** "aujourd’hui", "hier", "mardi", "12 sept.", "12 sept. 2024". @param {Loose} date @param {Loose} [now] */
  function relativeDay(date, now = new Date()) {
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return "—";
    const diff = Math.round((startOfDay(now).getTime() - startOfDay(d).getTime()) / DAY);
    if (diff === 0) return "aujourd’hui";
    if (diff === 1) return "hier";
    if (diff > 1 && diff < 7) return d.toLocaleDateString("fr-FR", { weekday: "long" });
    // En janvier, « 28 déc. » se comprend seul : l'année ne se dit que passé six mois.
    const sameYear = d.getFullYear() === new Date(now).getFullYear() || Math.abs(diff) < 183;
    return d.toLocaleDateString("fr-FR", sameYear ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
  }

  /** @param {Loose} date */
  function longDate(date) {
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  }

  /** "mercredi 1 janvier 2020" : l'année se dit dès que ce n'est pas celle-ci (F36). @param {Loose} date @param {Loose} [now] */
  function fullDay(date, now = new Date()) {
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", ...(d.getFullYear() === new Date(now).getFullYear() ? {} : { year: "numeric" }) });
  }

  /** « 7:05 », « 18:40 » : un seul format d'heure partout, sans zéro devant. @param {Loose} date */
  function time(date) {
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }).replace(/^0/, "");
  }

  /** Days since a date, rounded down, never negative. @param {Loose} date @param {Loose} [now] */
  function daysSince(date, now = new Date()) {
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return null;
    return Math.max(0, Math.round((startOfDay(now).getTime() - startOfDay(d).getTime()) / DAY));
  }

  /** @param {unknown} n @param {string} one @param {string} many */
  function plural(n, one, many) {
    return `${number(n)} ${Math.abs(Number(n)) >= 2 ? many : one}`;
  }

  /** Monday 00:00 of the week containing the date (local time). @param {Loose} [date] */
  function weekStart(date = new Date()) {
    const d = startOfDay(date);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d;
  }

  /** @param {Loose} date */
  function dateKey(date) {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  /** Calendar days in local time, preserving the local clock across DST. @param {Loose} date @param {number} days */
  function addDays(date, days) {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    return d;
  }

  /** Chronometer style for timed efforts: 52.5 → "52:30", 65.2 → "1:05:12". Whole minutes keep "52 min". @param {unknown} minutes */
  function clock(minutes) {
    if (!isNum(minutes) || Number(minutes) <= 0) return "—";
    const total = Math.round(Number(minutes) * 60);
    if (total % 60 === 0) return duration(total / 60);
    const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), sec = total % 60;
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
  }

  /** Un temps court garde ses centièmes : 12.6 → « 12,6 s », 62.35 → « 1:02,35 », 450 → « 7:30 ». @param {unknown} seconds */
  function stopwatch(seconds) {
    const cent = Math.round(Number(seconds) * 100), s = cent / 100;
    if (!isNum(seconds)) return "—";
    if (s < 60) return `${number(s, 2)} s`;
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), reste = Math.floor(s % 60), fin = cent % 100;
    return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(reste).padStart(2, "0")}${fin ? `,${String(fin).padStart(2, "0").replace(/0$/, "")}` : ""}`;
  }
  const UNITES = new Set(["coups", "lancers", "points", "cibles", "sauts", "%", "W", "m/min"]);

  /** A record value in its own unit: km, minutes, kg, repetitions or a climbing grade. @param {unknown} unit @param {unknown} value */
  function recordValue(unit, value) {
    if (unit === "km") return distance(value);
    if (unit === "min") {
      // Timed records keep their seconds: 25.5 → "25 min 30 s".
      const v = Number(value);
      const sec = Math.round((v - Math.floor(v)) * 60);
      if (isNum(v) && v < 60 && sec > 0 && sec < 60) return `${Math.floor(v)} min ${String(sec).padStart(2, "0")} s`;
      return duration(value);
    }
    if (unit === "kg") return `${number(value, 2)} kg`;
    if (unit === "reps" || unit === "rép.") return `${number(value)} rép.`;
    if (unit === "s") return `${number(value)} s`;
    if (unit === "m") return `${number(value)} m`;
    if (unit === "metres") return `${number(value, 2)} m`; // F6 : un saut, un lancer
    if (unit === "chrono") return stopwatch(value);
    if (UNITES.has(String(unit))) return `${number(value, 2)} ${Math.abs(Number(value)) < 2 ? String(unit).replace(/s$/, "") : unit}`;
    return String(value ?? "—") + (unit ? ` ${unit}` : "");
  }

  /** « 3 sauts », « 1 saut », « 40 kg » : une unité qui est un mot s'accorde, un symbole jamais. @param {unknown} value @param {unknown} unit */
  function quantity(value, unit) {
    const u = String(unit || ""), n = Number(value);
    return `${number(value)} ${u === "saut" && n >= 2 ? "sauts" : u}`.trim();
  }

  /** La distance d'un temps de référence : « 10 km », « 21,1 km », « 8,42 km » pour une boucle refaite, et « 1 500 m » pour une nage. @param {number} km @param {boolean} [swim] */
  const markDistance = (km, swim = false) => (swim ? `${number(Math.round(km * 1000))} m` : `${number(km, Math.abs(km * 10 - Math.round(km * 10)) < 1e-6 ? 1 : 2)} km`);

  const api = { isNum, number, quantity, markDistance, duration, hours, distance, pace, speed, weight, relativeDay, longDate, fullDay, time, daysSince, plural, weekStart, startOfDay, dateKey, addDays, recordValue, stopwatch, clock, DAY };
  /** @type {any} */ (root).TitanFormat = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
