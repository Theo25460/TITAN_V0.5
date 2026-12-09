import { Gpx } from "../../../../../mobile/src/core";
import { applyGpxImport, buildSession, freshDraft } from "../../../../../mobile/src/core/session";

// Oracle: correcting the displayed distance cannot change which input file was picked.
test("a distance correction preserves the fingerprint of the original GPX", () => {
  const cutoff = new Date("2026-01-02T12:00:00Z");
  const points = Array.from({ length: 11 }, (_, i) =>
    `<trkpt lat="${45 + i * 0.001}" lon="6"><time>${new Date(cutoff.getTime() - (20 - i) * 30000).toISOString()}</time></trkpt>`
  );
  const result = Gpx.analyse(`<gpx><trk><trkseg>${points.join("")}</trkseg></trk></gpx>`);
  if (!result.ok) throw new Error(result.error);
  const draft = applyGpxImport(freshDraft("running", cutoff), result, cutoff);
  const original = buildSession(draft, cutoff);
  const corrected = buildSession({ ...draft, distance: "1,20" }, cutoff);
  expect(original.errors).toEqual([]);
  expect(corrected.errors).toEqual([]);
  expect(original.details.gpxFingerprint).toBeTruthy();
  expect(corrected.details.gpxFingerprint).toBe(original.details.gpxFingerprint);
});
