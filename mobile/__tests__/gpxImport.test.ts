import { Gpx } from "../src/core";
import { applyGpxImport, buildSession, freshDraft, removeGpxImport, sanitizeDetails } from "../src/core/session";

const now = new Date("2026-11-09T12:00:00Z");
function analyse(timed: boolean) {
  const points = Array.from({ length: 11 }, (_, index) => {
    const stamp = timed ? `<time>${new Date(now.getTime() - (20 - index) * 30000).toISOString()}</time>` : "";
    return `<trkpt lat="${45 + index * .001}" lon="6">${stamp}</trkpt>`;
  });
  const result = Gpx.analyse(`<gpx><trk><trkseg>${points.join("")}</trkseg></trk></gpx>`);
  if (!result.ok) throw Error(result.error);
  return result;
}

test("replacing a timed GPX with an untimed route clears its derived time", () => {
  const timed = applyGpxImport(freshDraft("running", now), analyse(true), now);
  expect(timed.durM).toBe("5");
  expect(buildSession(timed, now).errors).toEqual([]);
  const route = applyGpxImport(timed, analyse(false), now);
  expect(route.durM).toBe("");
  expect(route.when).toBe("now");
  expect(route.gpx).toMatchObject({ movingMinutes: null, elapsedMinutes: null, ascent: null, timing: "missing" });
  expect(buildSession(route, now).errors).toContainEqual(expect.objectContaining({ field: "duration" }));
});

test("an untimed GPX preserves manually entered duration and needs explicit manual entry to save", () => {
  const manual = { ...freshDraft("running", now), durM: "45", gpxDurationEdited: true };
  const route = applyGpxImport(manual, analyse(false), now);
  expect(route.durM).toBe("45");
  expect(buildSession(route, now).errors).toContainEqual(expect.objectContaining({ field: "duration" }));
  const session = buildSession(removeGpxImport(route), now);
  expect(session.errors).toEqual([]);
  expect(session.details.duration).toBe(45);
  expect(session.details.gpxStats).toBeUndefined();
});

test("GPX sanitization distinguishes unavailable measures from a measured zero", () => {
  const result = sanitizeDetails({ duration: 45, gpxStats: { movingMinutes: null, elapsedMinutes: null, ascent: null, descent: 0, points: 11 } }, "running");
  expect(result.gpxStats).toEqual({ movingMinutes: null, elapsedMinutes: null, ascent: null, descent: 0, points: 11 });
  expect(result.duration).toBe(45);
});

/* R3: a long pause is a pause, a file that cannot tell the moving time leaves it to be typed. */
/** Two halves of `points` fixes, 30 s apart, with `gap` seconds and `jump` degrees of latitude between them. */
function halves(gap: number, jump = 0, points = [21, 21]) {
  let at = now.getTime() - 86400_000, lat = 45, body = "";
  points.forEach((count, k) => {
    if (k) { at += gap * 1000; lat += jump; }
    for (let i = 0; i < count; i++) { if (i) { at += 30_000; lat += 0.001; } body += `<trkpt lat="${lat.toFixed(6)}" lon="6"><time>${new Date(at).toISOString()}</time></trkpt>`; }
  });
  const result = Gpx.analyse(`<gpx><trk><trkseg>${body}</trkseg></trk></gpx>`);
  if (!result.ok) throw Error(result.error);
  return result;
}

test.each([300, 1800, 7200])("R3: a stop of %i s in one segment saves at once, with the time spent moving", (gap) => {
  const draft = applyGpxImport(freshDraft("running", now), halves(gap, 0.00003), now);
  expect([draft.durH, draft.durM]).toEqual(["", "20"]);
  expect(draft.gpx?.longGaps).toEqual({ count: 1, seconds: gap, missedCount: 0, missedKm: 0 });
  const session = buildSession(draft, now);
  expect(session.errors).toEqual([]);
  expect(Math.abs(session.details.duration! - 20)).toBeLessThanOrEqual(1);
  expect(session.details.gpxStats).not.toHaveProperty("durationSource");
});

test("R3: a timed file that cannot tell the moving time asks for the duration, then keeps it as declared", () => {
  const draft = applyGpxImport(freshDraft("running", now), halves(3600, 0.2, [3, 3]), now);
  expect(draft.gpx?.movingMinutes).toBeNull();
  expect(buildSession(draft, now).errors).toEqual([{ field: "duration", message: "Écris la durée : ce fichier ne la donne pas." }]);
  const typed = buildSession({ ...draft, durH: "1", durM: "45", gpxDurationEdited: true }, now);
  expect(typed.errors).toEqual([]);
  expect(typed.details.duration).toBe(105);
  expect(typed.details.gpxStats).toMatchObject({ movingMinutes: null, durationSource: "declared" });
  expect(sanitizeDetails(typed.details, "running").gpxStats).toMatchObject({ movingMinutes: null, durationSource: "declared" });
});

test("R3: a file with some missing times, and a draft from before the kind was kept, accept a typed duration", () => {
  const incomplete = { ...analyse(true), kind: "incomplete" as const, timing: "partial" as const, movingMinutes: null, elapsedMinutes: null, start: null };
  const draft = { ...applyGpxImport(freshDraft("running", now), incomplete, now), durM: "12", gpxDurationEdited: true };
  expect(buildSession(draft, now).errors).toEqual([]);
  expect(buildSession({ ...draft, gpx: { ...draft.gpx!, kind: undefined, timing: undefined } }, now).errors).toEqual([]);
  // No time at all: still a route, not an activity.
  expect(buildSession({ ...draft, gpx: { ...draft.gpx!, kind: undefined, timing: "missing" } }, now).errors).toContainEqual(expect.objectContaining({ field: "duration" }));
});

test("R3: correcting the duration of the file marks it as declared; leaving it does not", () => {
  const draft = applyGpxImport(freshDraft("running", now), analyse(true), now);
  expect(buildSession(draft, now).details.gpxStats).not.toHaveProperty("durationSource");
  expect(buildSession({ ...draft, durM: "7", gpxDurationEdited: true }, now).details.gpxStats).toMatchObject({ movingMinutes: 5, durationSource: "declared" });
  expect(sanitizeDetails({ duration: 7, gpxStats: { movingMinutes: 5, points: 11, durationSource: "server" as never } }, "running").gpxStats).not.toHaveProperty("durationSource");
});
