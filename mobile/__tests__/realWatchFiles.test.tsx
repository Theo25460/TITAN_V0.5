/* Mission F13: real watch files, stripped of their place and owner (tests/fixtures/montres), give on the phone the figures the watch wrote,
   or the gap already explained for the website. This does not replace a try with a real watch. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { applyGpxImport, freshDraft } from "../src/core/session";

/* eslint-disable @typescript-eslint/no-require-imports */
const files = require("expo-file-system/legacy");
files.cacheDirectory = "file:///cache/"; // before the reader needs it
const { readActivityFile, activityFields } = require("../src/lib/activityFile");
/* eslint-enable @typescript-eslint/no-require-imports */

type Totals = { km: number; secondes: number; montee: number | null; fc: number | null; fcMax: number | null };
type Expected = { appareil: string; parties: { sport: string; montre: Totals; ecarts?: Partial<Record<keyof Totals, string>> }[] };
const folder = join(__dirname, "../../tests/fixtures/montres");
const expected: Record<string, Expected> = JSON.parse(readFileSync(join(folder, "attendu.json"), "utf8")).fichiers;
const near: Record<keyof Totals, number> = { km: 0.0051, secondes: 1, montee: 0.5, fc: 0.5, fcMax: 0 };

/** The phone's file system: base64 on demand, from a position when asked. */
const read = async (name: string) => {
  const bytes = gunzipSync(readFileSync(join(folder, `${name}.gz`)));
  const spy = jest.spyOn(files, "readAsStringAsync").mockImplementation(async (_uri: unknown, o?: unknown) => {
    const { encoding, position = 0, length = bytes.length } = (o ?? {}) as { encoding?: string; position?: number; length?: number };
    return encoding === "base64" ? bytes.subarray(position, position + length).toString("base64") : bytes.toString("utf8");
  });
  try { return await readActivityFile(`file:///${name}`); } finally { spy.mockRestore(); }
};

test.each(Object.keys(expected))("%s: the phone and the watch agree, or the gap is explained", async (name) => {
  const result = await read(name), { parties } = expected[name];
  expect([result.ok, result.damaged, result.parties.map((p: { sport: string }) => p.sport)]).toEqual([true, false, parties.map((p) => p.sport)]);
  parties.forEach(({ montre, ecarts = {} }, i) => {
    const p = result.parties[i], got: Totals = { km: p.distanceKm, secondes: p.movingMinutes * 60, montee: p.ascent, fc: p.mesures.hr ?? null, fcMax: p.mesures.hrMax ?? null };
    const gaps = (Object.keys(near) as (keyof Totals)[]).filter((k) => montre[k] !== null && (got[k] === null || Math.abs((got[k] as number) - (montre[k] as number)) > near[k]));
    expect(gaps).toEqual(Object.keys(ecarts));
  });
});

test("a real ride fills the form, and a distance typed by the person stays", async () => {
  const now = new Date(Date.UTC(2020, 0, 2)), part = (await read("fr935-velo.fit")).parties[0], fields = activityFields("cycling", part);
  const empty = applyGpxImport(freshDraft("cycling", now), part, now, fields);
  expect([empty.distance, empty.durH, empty.durM, empty.durS, empty.extras?.avg_hr]).toEqual(["36,32", "1", "25", "59", "130"]);
  const typed = applyGpxImport({ ...freshDraft("cycling", now), distance: "37" }, part, now, fields);
  expect([typed.distance, typed.durH, typed.gpx?.kept]).toEqual(["37", "1", true]);
});
