/* Only the file codec and parsers run. The native share sheet is never opened. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { registerHooks, createRequire } from "node:module";
const stubs = new Map([
  ["expo-file-system/legacy", ""], ["expo-sharing", ""], ["expo-crypto", "export function randomUUID(){}"],
  ["../i18n", "export const t = key => key;"]
]);
registerHooks({ resolve(s, c, next) {
  if (stubs.has(s)) return { url: "data:text/javascript," + encodeURIComponent(stubs.get(s)), shortCircuit: true };
  return next(s, c);
} });
const { toCsv } = await import("../../../../../mobile/src/lib/exportFile.ts");
const migration = createRequire(import.meta.url)("../../../../../mobile/src/core/web/history-migration.js");
for (const [label, note] of [["punctuation", 'sortie; "douce"'], ["line feed", "sortie\ndouce"], ["carriage return", "sortie\rdouce"]]) {
  test("native CSV writer and TITAN reader preserve " + label, () => {
    const rows = [["Sport", "Note"], ["cyclisme", note]];
    assert.deepEqual(migration.parseCsv(toCsv(rows)).rows, rows);
  });
}
test("FR, EN and DE decimal/thousands separators", () => {
  for (const value of ["1 234,5","1,234.5","1.234,5"]) assert.equal(migration.parseNumber(value), 1234.5);
});
test("Paris spring gap, autumn repeated hour, valid leap date", () => {
  assert.equal(migration.parseDate("2025-03-30","02:30",{tz:"Europe/Paris"}).dst, "gap");
  const repeated = migration.parseDate("2025-10-26","02:30",{tz:"Europe/Paris"});
  assert.equal(repeated.dst, "repeated");
  assert.equal(new Date(repeated.ms).toISOString(), "2025-10-26T00:30:00.000Z");
  assert.equal(migration.parseDate("2024-02-29T12:00:00Z").ms, Date.UTC(2024,1,29,12));
});
test("invalid leap date in ISO is refused like the same local date", () => {
  assert.equal(migration.parseDate("2025-02-29","12:00",{tz:"UTC"}).error, "invalid_date");
  assert.equal(migration.parseDate("2025-02-29T12:00:00Z").error, "invalid_date");
});
