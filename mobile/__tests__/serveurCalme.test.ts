/* F14 — A calm outage on the phone. The rule itself is tested in tests/serveur-calme.test.mjs (same file as the website); here, that the real
   Supabase client goes through it, that React Query does not insist, and that the screens read again when the server answers. */
import type { AppState } from "react-native";
import { focusManager, QueryObserver } from "@tanstack/react-query";

const S = { status: 503, calls: [] as string[] };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
  S.calls.push(`${init?.method ?? "GET"} ${new URL(String(url)).pathname.replace("/rest/v1/", "")}`);
  return S.status >= 400 ? json({ code: "PGRST001", message: "Database connection error" }, S.status) : json([{ id: 1 }]);
}) as unknown as typeof fetch;

/** A phone that has just been started: every module is new, as the memory of the outage is. */
async function phone({ down = true } = {}) {
  jest.resetModules();
  S.status = 503; S.calls = [];
  const heard: ((s: string) => void)[] = [], state = (require("react-native") as { AppState: typeof AppState }).AppState;
  jest.spyOn(state, "addEventListener").mockImplementation(((_: string, f: (s: string) => void) => { heard.push(f); return { remove: () => {} }; }) as never);
  const { supabase } = require("../src/lib/supabase") as typeof import("../src/lib/supabase");
  const { queryClient } = require("../src/data/queryClient") as typeof import("../src/data/queryClient");
  const calme = require("../src/lib/calme") as typeof import("../src/lib/calme");
  const { QueryObserver: Observer, focusManager: focus } = require("@tanstack/react-query") as { QueryObserver: typeof QueryObserver; focusManager: typeof focusManager };
  const read = async (name = "titan_social_overview") => { const { data, error } = await supabase.rpc(name); if (error) throw error; return data; };
  if (down) { for (let i = 0; i < 3; i++) await read().catch(() => {}); S.calls = []; }
  const screen = (key: string) => { const o = new Observer(queryClient, { queryKey: [key, "owner"], queryFn: () => read() }); const stop = o.subscribe(() => {}); return { o, stop }; };
  return { supabase, queryClient, calme, read, screen, focus, comeBack: () => heard.forEach((f) => f("active")) };
}
const settle = () => jest.advanceTimersByTimeAsync(0);
beforeEach(() => { jest.useFakeTimers(); jest.spyOn(Math, "random").mockReturnValue(0.5); });
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

test("after three server errors the readings wait on the phone; a session, a write and the account still go", async () => {
  const { supabase, read } = await phone();
  await expect(read()).rejects.toMatchObject({ code: "TITAN_PAUSE" });
  const { error } = await supabase.from("profiles").select("*");
  expect(error?.code).toBe("TITAN_PAUSE");
  expect(S.calls).toEqual([]);
  await expect(read("titan_submit_training_session")).rejects.toMatchObject({ code: "PGRST001" });
  await supabase.from("sport_goals").insert({ sport: "running" });
  expect(S.calls).toEqual(["POST rpc/titan_submit_training_session", "POST sport_goals"]);
});

test("a screen does not insist during the wait: one refusal, no second try, and the usual sentence", async () => {
  const { screen, queryClient } = await phone();
  const { toAppError } = require("../src/lib/errors") as typeof import("../src/lib/errors");
  const a = screen("social");
  await jest.advanceTimersByTimeAsync(15_000);
  expect(S.calls).toEqual([]);
  expect(a.o.getCurrentResult()).toMatchObject({ status: "error", failureCount: 1, fetchStatus: "idle" });
  expect(toAppError(a.o.getCurrentResult().error)).toMatchObject({ network: false, permanent: false, message: toAppError({ code: "PGRST001", message: "x" }).message });
  a.stop(); queryClient.clear();
});

test("at the end of the wait the open screens in error read again: one tries, the others follow its answer", async () => {
  const { screen, queryClient } = await phone();
  const a = screen("social"), b = screen("ranking");
  await settle();
  await jest.advanceTimersByTimeAsync(20_001);
  expect(S.calls).toHaveLength(1);
  S.status = 200; S.calls = [];
  await jest.advanceTimersByTimeAsync(60_001);
  expect(S.calls).toHaveLength(2);
  expect([a, b].map((x) => x.o.getCurrentResult().status)).toEqual(["success", "success"]);
  // Nothing is read on its own afterwards.
  S.calls = [];
  await jest.advanceTimersByTimeAsync(600_000);
  expect(S.calls).toEqual([]);
  a.stop(); b.stop(); queryClient.clear();
});

test("a touch is worth one try, and the screens refused before it come back with it", async () => {
  const { screen, queryClient, calme, read } = await phone();
  const a = screen("social");
  await settle();
  S.status = 200;
  await expect(read()).rejects.toMatchObject({ code: "TITAN_PAUSE" });
  expect(calme.toucher()).toBe(false); // never takes the touch
  await read();
  await settle();
  expect(a.o.getCurrentResult().status).toBe("success");
  a.stop(); queryClient.clear();
});

test("in the background nothing is asked; coming back to the app is worth a try", async () => {
  const { screen, queryClient, focus, read, comeBack } = await phone();
  const a = screen("social");
  await settle();
  focus.setFocused(false);
  await jest.advanceTimersByTimeAsync(20_001);
  expect(S.calls).toEqual([]);
  await expect(read()).rejects.toMatchObject({ code: "PGRST001" }); // the wait is over: whoever asks first tries
  await expect(read()).rejects.toMatchObject({ code: "TITAN_PAUSE" });
  S.status = 200;
  comeBack();
  await expect(read()).resolves.toBeTruthy();
  focus.setFocused(undefined);
  a.stop(); queryClient.clear();
});

test("the network comes back: one try at once, without waiting for the end", async () => {
  const { read } = await phone();
  const { onlineManager } = require("@tanstack/react-query") as typeof import("@tanstack/react-query");
  onlineManager.setOnline(false);
  S.status = 200;
  await expect(read()).rejects.toMatchObject({ code: "TITAN_PAUSE" });
  onlineManager.setOnline(true);
  await expect(read()).resolves.toBeTruthy();
});
