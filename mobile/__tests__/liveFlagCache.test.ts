/* D1 — the LIVE flag reads the shared server-flags cache: a return to TITAN within 10 minutes sends no titan_feature_flags_v1 call. */
const mockRpc = jest.fn(async () => ({ flags: { "screens.live": true } }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), ownerRpc: (...a: unknown[]) => (mockRpc as (...x: unknown[]) => unknown)(...a) }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { refreshLiveFlag } = require("../src/data/live") as typeof import("../src/data/live");
const { queryClient } = require("../src/data/queryClient") as typeof import("../src/data/queryClient");
const { flagsKey } = require("../src/data/flags") as typeof import("../src/data/flags");
/* eslint-enable @typescript-eslint/no-require-imports */

afterAll(() => queryClient.clear());

test("ten returns to the app within the freshness window cost one read, shared with the other screens", async () => {
  for (let i = 0; i < 10; i++) expect(await refreshLiveFlag("owner-a")).toBe(true);
  expect(mockRpc).toHaveBeenCalledTimes(1);
  expect(queryClient.getQueryData(flagsKey("owner-a"))).toEqual({ flags: { "screens.live": true } });
});

test("a stale copy is read again, and the owner closing the flag is seen", async () => {
  mockRpc.mockResolvedValueOnce({ flags: { "screens.live": false } });
  queryClient.invalidateQueries({ queryKey: flagsKey("owner-a") });
  expect(await refreshLiveFlag("owner-a")).toBe(false);
  expect(mockRpc).toHaveBeenCalledTimes(2);
});

test("unreadable (offline): the flag reads as closed for a new account", async () => {
  mockRpc.mockRejectedValueOnce(new Error("OFFLINE"));
  expect(await refreshLiveFlag("owner-b")).toBe(false);
});
