// E4.1 — V172-04: a week decision refused because another device saved the profile is merged occurrence by occurrence (the
// website's week-plan.js merge()) and saved again, instead of « Non enregistré ».
import { act, renderHook } from "@testing-library/react-native";
import { createElement, type ReactNode } from "react";
import { saveScheduleMerging, isVersionConflict } from "../src/lib/weekDecisionSave";

const mockApi = { savePreferences: jest.fn(), fetchProfile: jest.fn() };
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "u", useAuth: () => ({ owner: "u", status: "signedIn" }) }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), assertOwner: async () => ({}),
  savePreferences: (...a: unknown[]) => mockApi.savePreferences(...a), fetchProfile: (...a: unknown[]) => mockApi.fetchProfile(...a) }));

const W = "2026-11-23";
const week = (occ: Record<string, object>) => ({ weeks: { [W]: { v: 1, ref: { at: "2026-11-23T06:00:00Z" }, occ } } });
const conflict = Object.assign(new Error("PROFILE_VERSION_CONFLICT"), { code: "40001" });
const copy = (key: string, prefs: object) => ({ key, owner: "u", at: "2026-11-24T08:00:00Z", base: null, edit: { prefs } });
const deps = (save: jest.Mock, remote: object, copies: jest.Mock = jest.fn(async () => [])) => ({
  save, fetchProfile: jest.fn(async () => ({ id: "u", game_state: { user: { schedule: remote } } }) as never),
  useProfile: jest.fn(), listCopies: copies, removeCopy: jest.fn(async () => undefined),
});

test("a conflict is merged: the other device's decision and this one are both saved", async () => {
  const mine = week({ "tue-run": { kind: "done", at: "2026-11-24T08:00:00Z" } });
  const theirs = week({ "thu-bike": { kind: "skip", at: "2026-11-24T07:00:00Z" }, "tue-run": { kind: "moved", at: "2026-11-24T07:30:00Z" } });
  const save = jest.fn().mockRejectedValueOnce(conflict).mockResolvedValueOnce({});
  const copies = jest.fn().mockResolvedValueOnce([copy("old", { schedule: {} })]).mockResolvedValueOnce([copy("old", { schedule: {} }), copy("refused", { schedule: mine }), copy("other", { theme: "x" })]);
  const d = deps(save, theirs, copies);
  await expect(saveScheduleMerging(mine as never, d)).resolves.toEqual({ merged: true });
  expect(save).toHaveBeenCalledTimes(2);
  const merged = save.mock.calls[1][0];
  expect(merged.weeks[W].occ["thu-bike"]).toMatchObject({ kind: "skip" });
  expect(merged.weeks[W].occ["tue-run"]).toMatchObject({ kind: "done" }); // the most recent decision on the occurrence wins
  expect(d.useProfile).toHaveBeenCalledTimes(1);
  expect(d.removeCopy.mock.calls).toEqual([["refused"]]); // the refused write's copy only: older or unrelated copies stay
});

test("the other device's more recent decision on the same occurrence is kept", async () => {
  const mine = week({ "tue-run": { kind: "done", at: "2026-11-24T08:00:00Z" } });
  const theirs = week({ "tue-run": { kind: "skip", at: "2026-11-24T09:00:00Z" } });
  const save = jest.fn().mockRejectedValueOnce(conflict).mockResolvedValueOnce({});
  await saveScheduleMerging(mine as never, deps(save, theirs));
  expect(save.mock.calls[1][0].weeks[W].occ["tue-run"]).toMatchObject({ kind: "skip" });
});

test("no conflict: one save; another error or a second conflict is reported", async () => {
  const ok = jest.fn().mockResolvedValue({});
  await expect(saveScheduleMerging(week({}) as never, deps(ok, {}))).resolves.toEqual({ merged: false });
  expect(ok).toHaveBeenCalledTimes(1);
  const offline = jest.fn().mockRejectedValue(new Error("Network offline; preferences preserved"));
  await expect(saveScheduleMerging(week({}) as never, deps(offline, {}))).rejects.toThrow(/offline/);
  expect(offline).toHaveBeenCalledTimes(1);
  const twice = jest.fn().mockRejectedValue(conflict);
  await expect(saveScheduleMerging(week({}) as never, deps(twice, {}))).rejects.toThrow(/PROFILE_VERSION_CONFLICT/);
  expect(twice).toHaveBeenCalledTimes(2);
  expect(isVersionConflict({ message: "x", code: "40001" })).toBe(true);
  expect(isVersionConflict(new Error("PROFILE_READ_REQUIRED"))).toBe(false);
});

test("useSavePrefs: a planning write that meets a conflict is merged against the fresh profile and says so", async () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { QueryClient, QueryClientProvider } = require("@tanstack/react-query");
  const { keys, useSavePrefs } = require("../src/data/hooks");
  /* eslint-enable @typescript-eslint/no-require-imports */
  const qc = new QueryClient();
  const stale = { id: "u", state_version: 4, game_state: { user: { schedule: week({}) } } };
  const fresh = { id: "u", state_version: 5, game_state: { user: { schedule: week({ "thu-bike": { kind: "skip", at: "2026-11-24T07:00:00Z" } }) } } };
  qc.setQueryData(keys.profile("u"), stale);
  mockApi.savePreferences.mockReset().mockRejectedValueOnce(conflict).mockImplementationOnce(async (base: { state_version: number }) => ({ ...fresh, state_version: base.state_version + 1 }));
  mockApi.fetchProfile.mockReset().mockResolvedValue(fresh);
  const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client: qc }, children);
  const { result } = renderHook(() => useSavePrefs(), { wrapper });
  let receipt: { scheduleMerged?: boolean; state_version: number } | undefined;
  await act(async () => { receipt = await result.current.mutateAsync({ prefs: { schedule: week({ "tue-run": { kind: "done", at: "2026-11-24T08:00:00Z" } }) } }); });
  expect(receipt).toMatchObject({ scheduleMerged: true, state_version: 6 });
  expect(mockApi.savePreferences).toHaveBeenCalledTimes(2);
  expect(mockApi.savePreferences.mock.calls[1][0]).toBe(fresh); // sent against the version just read
  expect(Object.keys(mockApi.savePreferences.mock.calls[1][1].schedule.weeks[W].occ).sort()).toEqual(["thu-bike", "tue-run"]);
  expect((qc.getQueryData(keys.profile("u")) as { scheduleMerged?: boolean }).scheduleMerged).toBeUndefined();
  // A write that is not the planning alone is never merged: the conflict is reported as before.
  mockApi.savePreferences.mockReset().mockRejectedValue(conflict);
  await act(async () => { await expect(result.current.mutateAsync({ prefs: { schedule: week({}), cadencePauses: {} } })).rejects.toThrow(/CONFLICT/); });
  expect(mockApi.savePreferences).toHaveBeenCalledTimes(1);
});
