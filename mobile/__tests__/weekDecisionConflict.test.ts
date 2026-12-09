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

// E4.2 (RO-E42-08): merge() takes the typical week's seven days from the server copy, so a day changed on this phone was dropped while
// the toast said « les deux sont gardés, ce choix compris ». The day this edit changed is this device's choice and is kept.
test("a typical-week edit that meets a conflict is kept, with the other device's decision and its own day change", async () => {
  /* eslint-disable-next-line @typescript-eslint/no-require-imports */
  const { WeekPlan } = require("../src/core");
  const today = "2026-12-09", current = WeekPlan.weekOf(today), next = WeekPlan.addDays(current, 7);
  const base = { monday: { sport: "running", minutes: 45, note: "" }, tuesday: { sport: "running", minutes: 30, note: "" }, friday: { sport: "running", minutes: 20, note: "" } };
  const mine = WeekPlan.editType(base, "tuesday", { sport: "cycling", minutes: 60, note: "" }, { today, at: "2026-12-09T10:00:00.000Z" }).schedule;
  // The other device skipped Monday's session and freed Friday, from the same base.
  const theirs = WeekPlan.editType(WeekPlan.decide(base, `${current}/0`, { kind: "skip" }, { today, at: "2026-12-09T09:00:00.000Z" }), "friday", null, { today, at: "2026-12-09T09:30:00.000Z" }).schedule;
  const save = jest.fn().mockRejectedValueOnce(conflict).mockResolvedValueOnce({});
  await expect(saveScheduleMerging(mine as never, deps(save, theirs), base as never)).resolves.toEqual({ merged: true });
  const merged = save.mock.calls[1][0];
  const days = WeekPlan.reference(merged, next, { current }).days;
  expect(days[1]).toMatchObject({ sport: "cycling", minutes: 60 }); // this phone's change
  expect(days[4]).toBeNull(); // the other device's change to a day this phone did not touch
  expect(days[0]).toMatchObject({ sport: "running", minutes: 45 }); // untouched by both
  expect(merged.weeks[current].occ[`${current}/0`]).toMatchObject({ kind: "skip" });
  // A day freed on this phone stays freed.
  const freed = WeekPlan.editType(base, "monday", null, { today, at: "2026-12-09T10:00:00.000Z" }).schedule;
  const again = jest.fn().mockRejectedValueOnce(conflict).mockResolvedValueOnce({});
  await saveScheduleMerging(freed as never, deps(again, theirs), base as never);
  expect(WeekPlan.reference(again.mock.calls[1][0], next, { current }).days[0]).toBeNull();
  // A decision (no day changed here) leaves the other device's typical week alone.
  const decided = WeekPlan.decide(base, `${current}/1`, { kind: "skip" }, { today, at: "2026-12-09T10:00:00.000Z" });
  const third = jest.fn().mockRejectedValueOnce(conflict).mockResolvedValueOnce({});
  await saveScheduleMerging(decided as never, deps(third, theirs), base as never);
  expect(WeekPlan.reference(third.mock.calls[1][0], next, { current }).days[4]).toBeNull();
  expect(WeekPlan.reference(third.mock.calls[1][0], next, { current }).days[1]).toMatchObject({ sport: "running", minutes: 30 });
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
  // E4.2 (RO-E42-08): the hook hands over the planning the edit started from, so a day changed here survives the merge.
  const typed = { id: "u", state_version: 4, game_state: { user: { schedule: { tuesday: { sport: "running", minutes: 30, note: "" } } } } };
  const typedFresh = { id: "u", state_version: 5, game_state: { user: { schedule: { tuesday: { sport: "running", minutes: 30, note: "" }, ...week({ "thu-bike": { kind: "skip", at: "2026-11-24T07:00:00Z" } }) } } } };
  qc.setQueryData(keys.profile("u"), typed);
  mockApi.savePreferences.mockReset().mockRejectedValueOnce(conflict).mockImplementationOnce(async (base: object) => base);
  mockApi.fetchProfile.mockReset().mockResolvedValue(typedFresh);
  await act(async () => { await result.current.mutateAsync({ prefs: { schedule: { tuesday: { sport: "cycling", minutes: 60, note: "" } } as never } }); });
  expect(mockApi.savePreferences.mock.calls[1][1].schedule.tuesday).toMatchObject({ sport: "cycling", minutes: 60 });
  expect(mockApi.savePreferences.mock.calls[1][1].schedule.weeks[W].occ["thu-bike"]).toMatchObject({ kind: "skip" });
  qc.setQueryData(keys.profile("u"), stale);
  expect((qc.getQueryData(keys.profile("u")) as { scheduleMerged?: boolean }).scheduleMerged).toBeUndefined();
  // A write that is not the planning alone is never merged: the conflict is reported as before.
  mockApi.savePreferences.mockReset().mockRejectedValue(conflict);
  await act(async () => { await expect(result.current.mutateAsync({ prefs: { schedule: week({}), cadencePauses: {} } })).rejects.toThrow(/CONFLICT/); });
  expect(mockApi.savePreferences).toHaveBeenCalledTimes(1);
});
