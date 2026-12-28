/* F38: « Déjà dans ton journal ? » says the day and the hour of the place of the session, as the journal does, not those of the phone. */
import { duplicateText, twinOf } from "../src/lib/duplicate";
import type { BuildResult } from "../src/core/session";
import type { TrainingLog } from "../src/core/types";
import { setLocaleForTests } from "../src/i18n";

afterEach(() => setLocaleForTests("fr"));
const twin = { id: "a", client_event_id: "a", sport: "running", category: "cardio", unit: "km", val: 10, xp: 0, date: "2026-10-19T00:30:00.000Z", details: { duration: 60, timezone: "America/Martinique" } } as unknown as TrainingLog;
const typed = (details: object) => ({ unit: "km", val: 10, errors: [], details: { performedAt: "2026-10-19T00:40:00.000Z", duration: 60, ...details } }) as unknown as BuildResult;

it.each([
  ["fr", /dimanche 18 octobre à 20:30/, /Début : dim\. 18 oct\. à 20:30 dans le journal, dim\. 18 oct\. à 20:40 ici/],
  ["en", /Sunday.*18.*(20:30|8:30)/, /(20:30|8:30).*(20:40|8:40)/],
  ["de", /Sonntag, 18\. Oktober.*20:30/, /20:30.*20:40/],
] as const)("in %s, for a run in Martinique", (locale, head, start) => {
  setLocaleForTests(locale);
  for (const details of [{ timezone: "America/Martinique" }, {}]) {
    const found = twinOf("running", typed(details), [twin])!;
    const lines = duplicateText(found.match, found.twin).message.replace(/[\u00a0\u202f]/g, " ").split("\n");
    expect(lines[0]).toMatch(head);
    expect(lines.slice(1).some((l) => start.test(l))).toBe(true);
  }
});
