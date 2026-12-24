/* Climbing, one counter per grade: a success noted without its grade is counted apart. It never disappears when a grade is counted. */
import { blankDraft } from "../src/lib/entry";
import { changeWall, countGrade, countUngraded, countsOf, ungraded } from "../src/lib/grades";

const wall = (climbing: object, grades = "") => {
  const d = blankDraft("bouldering", null);
  return { ...d, climbing: { ...d.climbing, system: "Fontainebleau bloc", ...climbing }, extras: { ...d.extras, grades } };
};

test("a success without a grade stays in the total when a grade is counted", () => {
  const d = wall({ successes: "5", attempts: "6" }, "6A ×1, 6B ×1");
  expect(ungraded(d)).toBe(3);
  const next = countGrade(d, "6A", 2);
  expect(next.climbing).toMatchObject({ successes: "6", best: "6B", attempts: "6" });
  expect(countsOf(next.extras?.grades)).toEqual({ "6A": 2, "6B": 1 });
  expect(ungraded(next)).toBe(3);
  expect(countUngraded(next, 2).climbing).toMatchObject({ successes: "5", best: "6B" });
});

test("a success added by hand is also an attempt", () => {
  expect(countGrade(wall({ successes: "1", attempts: "1" }), "6A", 1).climbing).toMatchObject({ successes: "2", attempts: "2" });
  expect(countGrade(wall({}), "6A", 1).climbing).toMatchObject({ successes: "1", attempts: "" });
});

test("the best grade written without a counter stays, until a harder one is counted", () => {
  expect(countGrade(wall({ best: "7A" }), "6A", 1).climbing.best).toBe("7A");
  expect(countGrade(wall({ best: "6A" }), "6C", 1).climbing.best).toBe("6C");
  expect(countGrade(wall({ successes: "1", best: "6A" }, "6A ×1"), "6A", 0).climbing).toMatchObject({ successes: "", best: "" });
});

test("another grade system starts its counters again and keeps the successes without a grade", () => {
  const next = changeWall(wall({ successes: "3", best: "6B" }, "6A ×1, 6B ×1"), { system: "V-scale bloc" });
  expect(next.climbing).toMatchObject({ successes: "1", best: "" });
  expect(next.extras?.grades).toBe("");
});
