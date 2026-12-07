/* C2 — the QG's main action (Progress.nextAction, website module, French) in English and German, rebuilt from its id. */
import { Progress } from "../src/core";
import type { TrainingLog } from "../src/core/types";
import { setLocaleForTests } from "../src/i18n";
import { localAction, localInsights } from "../src/lib/actionText";

afterEach(() => setLocaleForTests("fr"));

const now = new Date("2026-12-07T10:00:00");
const log = (date: string, sport = "running"): TrainingLog =>
  ({ id: date, user_id: "u", sport, date, duration_min: 30, distance_km: 5, details: {} }) as unknown as TrainingLog;

test("plan of the day: French unchanged, English and German rebuilt with the localised sport and duration", () => {
  const ctx = { logs: [log("2026-12-01T09:00:00")], plan: { sport: "running", minutes: 45 }, now, online: true };
  const fr = Progress.nextAction(ctx);
  expect(fr.id).toBe("plan-today");
  setLocaleForTests("fr");
  expect(localAction(fr, ctx)).toBe(fr);
  setLocaleForTests("en");
  const en = localAction(fr, ctx);
  expect(en).toMatchObject({ eyebrow: "Planned today", title: "Running", text: "45 min planned." });
  expect(en.cta).toEqual({ label: "Save this session", href: fr.cta.href });
  setLocaleForTests("de");
  expect(localAction(fr, ctx)).toMatchObject({ eyebrow: "Heute geplant", text: "45 Min. geplant." });
});

test("waiting sessions and the first session are rebuilt; the href (navigation) never changes", () => {
  const pending = [{ status: "pending" }, { status: "pending" }];
  const ctx = { logs: [log("2026-12-06T09:00:00")], pending, now, online: false };
  const fr = Progress.nextAction(ctx);
  expect(fr.id).toBe("sync-pending");
  setLocaleForTests("en");
  expect(localAction(fr, ctx)).toMatchObject({ title: "2 sessions waiting to be sent", text: "Your sessions stay on this device and will be sent when you’re back online." });
  const first = Progress.nextAction({ logs: [], now, historyAvailable: true });
  setLocaleForTests("de");
  const de = localAction(first, { logs: [], now });
  expect(de.title).toBe("Deine erste Einheit");
  expect(de.cta.href).toBe(first.cta.href);
});

test("an unknown id keeps the module's text for the main action and is left out of the markers", () => {
  const odd = { id: "something-new", tone: "cy", title: "Phrase du module", text: "Texte du module", cta: { label: "Voir", href: "/stats" } };
  setLocaleForTests("en");
  expect(localAction(odd, {})).toBe(odd);
  expect(localInsights([odd], {})).toEqual([]);
});
