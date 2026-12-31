/* N3 : la trace version 2 sur le téléphone. Mêmes cas que le site (tests/fixtures/trace-v2.json), ce qui part vers le serveur, avec ou sans
   la migration et avec ou sans l'accord santé, et ce qui attend sur le téléphone. */
import AsyncStorage from "@react-native-async-storage/async-storage";

type Answer = { data?: unknown; error?: unknown };
const mockAnswers: Record<string, (p: Record<string, unknown>) => Answer> = {};
const mockCalls: [string, Record<string, unknown>][] = [];
const mockUpdate = jest.fn(async ({ data }: { data: unknown }) => ({ data: { user: { user_metadata: data } }, error: null as unknown }));
let mockMeta: Record<string, unknown> = {};
jest.mock("../src/lib/supabase", () => ({ supabase: {
  rpc: (name: string, p: Record<string, unknown>) => { mockCalls.push([name, p]); const a = mockAnswers[name]?.(p) ?? { error: { code: "PGRST202", message: `Could not find the function public.${name}` } }; return { setHeader: () => Promise.resolve({ data: a.data ?? null, error: a.error ?? null }) }; },
  auth: { getSession: async () => ({ data: { session: { user: { id: "a", user_metadata: mockMeta }, access_token: "t" } } }), updateUser: (x: { data: unknown }) => mockUpdate(x) },
} }));
/* eslint-disable @typescript-eslint/no-require-imports */
import { Accords } from "../src/core";
import { answerHealth, holdAccount } from "../src/data/accords";
import { routeSave, routesHealth, _resetRpcMissing } from "../src/data/api";
import { discardDraft, loadDrafts, saveDraft } from "../src/data/drafts";
import { freshDraft } from "../src/core/session";
import { heldTrace, holdTrace, queueTrace } from "../src/lib/fileTrace";
import { decodeTrack, type EncodedTrack, type Track } from "../src/lib/gpsTrack";
import { buildPending, flushRoutes, pendingRoutes, _resetForTests } from "../src/lib/routeSync";
import { trace } from "../src/lib/trace";
import { forgetAccountCache } from "../src/lib/storage";
const cas = require("../../tests/fixtures/trace-v2.json");
/* eslint-enable @typescript-eslint/no-require-imports */

const T0 = Date.UTC(2026, 10, 2, 8, 0, 0);
const segs = [[[4500000, 600000, 0, 1000], [4500010, 600000, 1, 1001]], [[4500020, 600000, 61, null], [4500030, 600000, 62, 1003]]];
const doc: EncodedTrack = { v: 2, t0: T0, segs, hr: [150, 151, null, 153], pw: [240, 241, 242, 243], laps: [{ i: 0, j: 1, src: "manuel" }], pauses: [[1, 61]] };
const route = (track: EncodedTrack) => ({ clientRouteId: "fic-0001", sport: "running", startedAt: new Date(T0).toISOString(), distanceM: 100, durationS: 3, ascentM: null, track });
const sent = () => mockCalls.filter(([n]) => n === "titan_route_save_v2").map(([, p]) => p.p_track as EncodedTrack);
const account = (said: Record<string, unknown>) => { const user_metadata = { age_band: "15+", ...said }; mockMeta = user_metadata; holdAccount({ id: "a", created_at: "2026-01-02T00:00:00Z", user_metadata }); };
const agreed = () => account(Accords.repondreSante(true) as Record<string, unknown>);
beforeEach(async () => { _resetForTests(); _resetRpcMissing(); mockCalls.length = 0; mockUpdate.mockClear(); for (const k of Object.keys(mockAnswers)) delete mockAnswers[k]; await AsyncStorage.clear(); holdAccount(null); account({}); });

test("les mêmes traces sont acceptées et refusées que sur le site et sur le serveur", () => {
  for (const { nom, t } of cas.valides) expect([nom, trace().defaut(t)]).toEqual([nom, ""]);
  for (const { nom, t } of cas.refuses) expect([nom, trace().defaut(t)]).not.toEqual([nom, ""]);
});

test("une trace version 2 se dessine comme avant, et une ancienne trace aussi", () => {
  const v1: EncodedTrack = { v: 1, t0: T0, segs };
  expect(decodeTrack(doc)).toEqual(decodeTrack(v1));
  expect(decodeTrack(doc).segs.map((s) => s.length)).toEqual([2, 2]);
});

test("avec l'accord du compte la fréquence cardiaque part ; sans lui, le tracé part sans elle", async () => {
  mockAnswers.titan_route_save_v2 = () => ({ data: { id: "r1", created: true } });
  agreed();
  await routeSave("a", route(doc));
  account({});
  await routeSave("a", route(doc));
  expect(sent()[0]).toEqual(doc);
  expect(sent()[1]).not.toHaveProperty("hr");
  expect(sent()[1]!.pw).toEqual(doc.pw);
});

test("l'accord donné sans réseau est écrit sur le compte avant le tracé ; s'il ne peut pas l'être, le tracé attend", async () => {
  mockAnswers.titan_route_save_v2 = () => ({ data: { id: "r1", created: true } });
  mockUpdate.mockResolvedValueOnce({ data: { user: { user_metadata: {} } }, error: { message: "Failed to fetch" } });
  await answerHealth(true);
  mockUpdate.mockResolvedValueOnce({ data: { user: { user_metadata: {} } }, error: { message: "Failed to fetch" } });
  await expect(routeSave("a", route(doc))).rejects.toThrow("Network request failed");
  expect(sent()).toEqual([]);
  await routeSave("a", route(doc));
  expect(mockUpdate).toHaveBeenCalledTimes(3);
  expect(sent()[0]!.hr).toEqual(doc.hr);
});

test("un serveur sans la migration reçoit les mêmes positions en version 1 ; un autre refus reste un refus", async () => {
  mockAnswers.titan_route_save_v2 = (p) => ((p.p_track as EncodedTrack).v === 1 ? { data: { id: "r1", created: true } } : { error: { code: "22023", message: "BAD_TRACK" } });
  agreed();
  await routeSave("a", route(doc));
  expect(sent().map((d) => d.v)).toEqual([2, 1]);
  expect(sent()[1]).toEqual({ v: 1, t0: T0, segs });
  mockAnswers.titan_route_save_v2 = () => ({ error: { code: "22023", message: "ROUTE_LIMIT" } });
  await expect(routeSave("a", route(doc))).rejects.toMatchObject({ message: "ROUTE_LIMIT" });
  expect(sent()).toHaveLength(3);
});

test("une sortie GPS garde ses pauses ; une altitude peu fiable n'est pas inventée ; sans pause, la trace reste en version 1", () => {
  const fix = (i: number, altAcc = 5) => ({ lat: 45 + i * 0.00003, lon: 6, alt: 100 + i, altAcc, acc: 5, t: T0 + i * 1000 });
  const track = (altAcc?: number): Track => ({ rejected: 0, segs: [Array.from({ length: 30 }, (_, i) => fix(i, altAcc)), Array.from({ length: 30 }, (_, i) => fix(90 + i, altAcc))] });
  const opts = { sport: "running", startedAt: T0, distanceKm: 0.2, activeSeconds: 60, ascent: null };
  const stretches = [{ s: T0, e: T0 + 30_000, why: "pause" as const }, { s: T0 + 90_000, e: T0 + 120_000, why: "finish" as const }];
  const p = buildPending({ ...opts, track: track(), stretches })!.track;
  expect([p.v, p.pauses, p.segs.map((s) => s.length)]).toEqual([2, [[30, 90]], [30, 30]]);
  expect(p.segs[0]![3]![3]).toBe(1030);
  expect(buildPending({ ...opts, track: track(40), stretches })!.track.segs.flat().every((x) => x[3] === null)).toBe(true);
  expect(buildPending({ ...opts, track: track(), stretches: stretches.slice(0, 1) })!.track.v).toBe(1);
  expect(buildPending({ ...opts, track: track() })!.track).toMatchObject({ v: 1 });
});

test("le tracé d'un fichier attend avec le brouillon et s'efface avec lui", async () => {
  await loadDrafts("a");
  await holdTrace("a", doc);
  await saveDraft("a", { ...freshDraft("running"), keepTrace: true });
  expect(await heldTrace("a")).toEqual(doc);
  await forgetAccountCache("a");
  expect(await heldTrace("a")).toEqual(doc); // comme le brouillon, il n'existe nulle part ailleurs
  await saveDraft("a", freshDraft("running"));
  expect(await heldTrace("a")).toBeNull();
  await holdTrace("a", doc);
  await discardDraft("a");
  expect(await heldTrace("a")).toBeNull();
});

test("le tracé rejoint la file une seule fois, sous un nom que le serveur accepte ; une vieille sortie garde son vrai jour dans son nom", async () => {
  agreed();
  const file = { sport: "running", startedAt: T0, distanceKm: 3.6, minutes: 20, ascent: 24, now: T0 + 86400_000 };
  const id = await queueTrace("a", doc, file);
  expect(id).toMatch(/^fic-[a-z0-9-]{6,58}$/);
  expect(await queueTrace("a", doc, file)).toBe(id);
  const list = await pendingRoutes("a");
  expect(list).toHaveLength(1);
  expect(list[0]).toMatchObject({ clientRouteId: id, sport: "running", startedAt: new Date(T0).toISOString(), distanceM: 3600, durationS: 1200, ascentM: 24, track: doc });
  expect(list[0]).not.toHaveProperty("name");
  await queueTrace("b", doc, { ...file, now: T0 + 500 * 86400_000 });
  expect((await pendingRoutes("b"))[0]!.name).toMatch(/2026/);
});

test("sans l'accord, la fréquence cardiaque n'entre pas dans la file du téléphone", async () => {
  await queueTrace("a", doc, { sport: "running", startedAt: T0, distanceKm: 1, minutes: 5, ascent: null });
  expect((await pendingRoutes("a"))[0]!.track).not.toHaveProperty("hr");
});

test("retirer l'accord : les tracés qui portent la fréquence cardiaque se comptent, puis la perdent, sur le compte et sur le téléphone", async () => {
  mockAnswers.titan_routes_health_v1 = () => ({ data: { count: 2 } });
  agreed();
  await queueTrace("a", doc, { sport: "running", startedAt: T0, distanceKm: 1, minutes: 5, ascent: null });
  expect(await routesHealth("a", false)).toBe(3);
  expect((await pendingRoutes("a"))[0]!.track.hr).toEqual(doc.hr);
  expect(await routesHealth("a", true)).toBe(3);
  expect(mockCalls.map(([, p]) => p)).toEqual([{ p_erase: false }, { p_erase: true }]);
  const [left] = await pendingRoutes("a");
  expect(left!.track).not.toHaveProperty("hr");
  expect(left!.track.pw).toEqual(doc.pw);
  // Un serveur sans la migration n'a aucune fréquence cardiaque dans ses tracés.
  delete mockAnswers.titan_routes_health_v1;
  expect(await routesHealth("a", false)).toBe(0);
});

test("la file envoie le tracé avec son nom", async () => {
  mockAnswers.titan_route_save_v2 = () => ({ data: { id: "r1", created: true } });
  await queueTrace("a", doc, { sport: "running", startedAt: T0, distanceKm: 1, minutes: 5, ascent: null, now: T0 + 500 * 86400_000 });
  expect(await flushRoutes("a", (r) => routeSave("a", r))).toEqual({ sent: 1, left: 0 });
  expect(mockCalls[0]![1].p_name).toMatch(/2026/);
});
