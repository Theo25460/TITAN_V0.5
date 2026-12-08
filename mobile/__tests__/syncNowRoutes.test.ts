/* D1 — syncNow re-reads the route lists only when the route outbox could have changed them. Before D1 every start, resume,
   reconnect and saved session invalidated ["routes", owner] (library pages and any open route detail with its full trace). */
import { QueryClient } from "@tanstack/react-query";
import { queueRoute } from "../src/lib/routeSync";

jest.mock("../src/data/api", () => ({
  ...jest.requireActual("../src/data/api"),
  routeSave: jest.fn(async () => ({ ok: true })),
  routeLink: jest.fn(async () => true),
  routeSaveV2: jest.fn(async () => ({ ok: true })),
}));

/* eslint-disable @typescript-eslint/no-require-imports */
const { syncNow } = require("../src/data/hooks") as typeof import("../src/data/hooks");
/* eslint-enable @typescript-eslint/no-require-imports */

const flush = () => new Promise((r) => setTimeout(r, 20));
const routeKeysInvalidated = (spy: jest.SpyInstance) => spy.mock.calls.filter(([f]) => JSON.stringify(f?.queryKey).startsWith('["routes')).length;

test("an empty route outbox leaves the route lists alone", async () => {
  const qc = new QueryClient();
  const spy = jest.spyOn(qc, "invalidateQueries");
  await syncNow(qc, "owner-empty");
  await flush();
  expect(routeKeysInvalidated(spy)).toBe(0);
});

test("a route waiting on the phone is sent and the lists are read again", async () => {
  const qc = new QueryClient();
  const spy = jest.spyOn(qc, "invalidateQueries");
  await queueRoute("owner-r", { clientRouteId: "c1", sport: "running", startedAt: 1, track: { segs: [[{ lat: 45, lon: 6, t: 1, alt: null, altAcc: null, acc: 5 }, { lat: 45.001, lon: 6, t: 2001, alt: null, altAcc: null, acc: 5 }]], rejected: 0 } } as never);
  await syncNow(qc, "owner-r");
  await flush();
  expect(routeKeysInvalidated(spy)).toBe(2);
});
