/* F38 : comparer 4 semaines est gratuit. Le serveur ne répond qu'à un abonné (public.titan_compare_periods) ; pour les autres, l'appareil calcule
   la même réponse. La table de cas est celle de sql/tests/300_free_comparison.sql, que le serveur rejoue en SQL. */
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
for (const f of ["core/format", "training-store", "core/effort", "core/sports-catalog", "core/sports", "core/sport-contracts", "core/progress", "core/reports"]) require(`../js/${f}.js`);
globalThis.TitanSports.ensure();
const R = globalThis.TitanReports, T = globalThis.TitanTraining;
const { sessions, answers } = JSON.parse(readFileSync(new URL("../sql/tests/300_free_comparison.sql", import.meta.url), "utf8").split("$cases$")[1]);
const MOI = "00000000-0000-4000-8000-000000000001", PARIS = "Europe/Paris";

/** L'instant d'une heure écrite dans un fuseau. */
const instant = (jour, heure, zone) => {
  const mur = Date.parse(`${jour}T${heure}:00Z`);
  for (let h = -14; h <= 14; h++) { const t = mur - h * 3600000, d = T.at({ date: new Date(t).toISOString(), details: { timezone: zone } }); if (`${T.dayOf({ date: new Date(t).toISOString(), details: { timezone: zone } })} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` === `${jour} ${heure}`) return new Date(t).toISOString(); }
  throw new Error(`${jour} ${heure} ${zone}`);
};
const plus = (jour, n) => { const d = new Date(`${jour}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const carnet = (lundi) => sessions.map((s, k) => ({ id: `s${k}`, sport: s.sport, unit: s.unit, val: s.val, details: s.details, date: instant(plus(lundi, -7 * s.week + s.day), s.at, s.zone),
  status: s.status || "valid", is_suspicious: s.suspicious === true, archived_at: s.archived ? "2026-01-01T00:00:00Z" : null }));

// Un mercredi d'hiver, puis deux dont les huit semaines traversent un changement d'heure.
for (const [lundi, maintenant] of [["2026-12-21", "2026-12-23T18:00:00Z"], ["2026-11-02", "2026-11-04T18:00:00Z"], ["2026-04-20", "2026-04-22T18:00:00Z"]]) {
  test(`l'appareil répond comme le serveur, semaine du ${lundi}`, () => {
    for (const a of answers) {
      const demande = { p_weeks: 4, p_sport: a.sport, p_timezone: PARIS }, j = R.comparison(carnet(lundi), demande, MOI, new Date(maintenant));
      assert.equal(R.validComparison(j, demande, MOI), true, "la réponse passe le contrôle de celles du serveur");
      for (const cote of ["recent", "previous"]) {
        const { series, from, to, ...totaux } = j[cote], { series: attendues, ...attendus } = a[cote];
        assert.deepEqual(totaux, attendus, `${a.sport}, ${cote}`);
        assert.deepEqual(series.map((s) => [s.sessions, s.active_days, s.minutes]), attendues, `${a.sport}, ${cote}, semaine par semaine`);
        assert.ok(from < to);
      }
      assert.deepEqual([j.previous.from, j.recent.from, j.recent.to], [plus(lundi, -56), plus(lundi, -28), lundi]);
    }
  });
}

test("la semaine en cours est celle du fuseau demandé", () => {
  // Lundi 3 h à Paris : encore dimanche en Martinique.
  const la = (zone) => R.comparison([], { p_weeks: 4, p_sport: null, p_timezone: zone }, MOI, new Date("2026-12-21T02:00:00Z")).recent.to;
  assert.deepEqual([la(PARIS), la("America/Martinique")], ["2026-12-21", "2026-12-14"]);
});

test("12 et 26 semaines ne se calculent pas ici : elles restent dans TITAN+", () => {
  for (const p_weeks of [12, 26, 5, null]) assert.equal(R.comparison([], { p_weeks, p_sport: null, p_timezone: PARIS }, MOI, new Date()), null);
});
