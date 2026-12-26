/* AUD-12: a verified https invitation link lands on the Communauté tab with its code; other paths are untouched. */
import { linking } from "../src/navigation/linking";

const stateOf = (path: string) => linking.getStateFromPath!(path, linking.config as never);
const leaf = (state: ReturnType<typeof stateOf>) => {
  let s: unknown = state;
  let route: { name: string; params?: Record<string, unknown> } | undefined;
  while (s && typeof s === "object" && "routes" in (s as object)) {
    const r = (s as { routes: { name: string; params?: Record<string, unknown>; state?: unknown }[] }).routes.at(-1)!;
    route = r;
    s = r.state;
  }
  return route;
};

test("https://titan-app.fr is a prefix, so invitation links reach the app", () => {
  expect(linking.prefixes).toContain("https://titan-app.fr");
});

test.each([
  ["/social?ami=TN-AB12", { ami: "TN-AB12" }],
  ["/social?guilde=G-K7P2Q#guilde", { guilde: "G-K7P2Q" }],
  ["social.html?ami=TN-AB12", { ami: "TN-AB12" }],
])("%s opens Community with the code", (path, params) => {
  const route = leaf(stateOf(path));
  expect(route?.name).toBe("Community");
  expect(route?.params).toEqual(params);
});

test("existing titan:// routes keep working", () => {
  expect(leaf(stateOf("/journal"))).toMatchObject({ name: "Progress", params: { tab: "sessions" } });
  expect(leaf(stateOf("/aventure#sentiers"))?.name).toBe("Sentiers");
});

test("the live session notification opens the live session of its sport (B2: no longer a dead link)", () => {
  const { liveUrl } = require("../src/lib/liveCompanion"); // eslint-disable-line @typescript-eslint/no-require-imports
  const path = liveUrl("running").replace("titan://", "");
  const route = leaf(stateOf(path));
  expect(route?.name).toBe("LiveSession");
  expect(route?.params).toEqual({ sport: "running" });
  // The url an older version already posted lands on the record tab, never on an unknown path.
  expect(leaf(stateOf("seance-live"))?.name).toBe("Record");
});
