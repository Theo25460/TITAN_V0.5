import { Progress } from "../src/core";
import { gpsShortcutSport } from "../src/lib/gpsTrack";
import { lastSessionsToRepeat, sessionsToRepeat } from "../src/lib/repeat";
import { logs } from "../test-fixtures/data";

describe("Refaire (V12-13/32) : la feuille Nouvelle séance et l'Accueil", () => {
  test("ignores sessions of a sport the catalogue no longer knows and offers nothing when there is no history", () => {
    expect(lastSessionsToRepeat([])).toEqual([]);
    expect(sessionsToRepeat([], [])).toEqual([]);
    const unknown = { ...logs[0]!, sport: "sport_inexistant_xyz" };
    expect(lastSessionsToRepeat([unknown])).toEqual([]);
    expect(lastSessionsToRepeat([unknown, logs[1]!])).toEqual([logs[1]]);
  });

  test("after a run, the last strength and climbing sessions stay one tap away (AUD-15)", () => {
    const active = Progress.activeLogs(logs);
    expect(lastSessionsToRepeat(active, 3).map((l) => l.sport)).toEqual(["running", "muscu_gym", "bouldering"]);
    expect(lastSessionsToRepeat(active, 10).filter((l) => l.sport === "running")).toHaveLength(1);
  });
});

describe("GPS shortcut (V12-10)", () => {
  test("proposes a GPS sport the player already uses, otherwise running", () => {
    expect(gpsShortcutSport(["muscu_gym", "cycling"], ["running"])).toBe("cycling");
    expect(gpsShortcutSport(["muscu_gym"], ["yoga", "hiking"])).toBe("hiking");
    expect(gpsShortcutSport([], [])).toBe("running");
  });
});
