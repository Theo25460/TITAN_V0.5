/* F14 — le téléphone pose la même question que le site : quand l'empreinte du carnet est la même, rien d'autre n'est lu. Le calcul passe par
   expo-crypto ; ici, celui de Node le remplace avec le même nom d'algorithme et la même écriture. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { TrainingLog } from "../src/core/types";

const mockCalls: string[] = [];
let mockStamp: () => unknown = () => null;
let mockRows: TrainingLog[] = [];
jest.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "SHA-256" },
  digestStringAsync: async (algorithm: string, text: string) => require("node:crypto").createHash(algorithm.replace("-", "").toLowerCase()).update(text).digest("hex"),
  randomUUID: () => require("node:crypto").randomUUID(),
}));
jest.mock("../src/lib/supabase", () => {
  const from = () => {
    let cols = "*", ids: string[] | null = null;
    const b = {
      select: (c: string) => { cols = c; return b; },
      eq: () => b, gt: () => b, or: () => b, order: () => b, limit: () => b,
      in: (_: string, v: string[]) => { ids = v; return b; },
      then: (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) => {
        mockCalls.push(cols === "*" ? "rows" : "manifest");
        return Promise.resolve({ data: ids ? mockRows.filter((r) => ids!.includes(String(r.id))) : mockRows, error: null, count: mockRows.length }).then(ok, ko);
      },
    };
    return b;
  };
  return { supabase: { from, rpc: async (name: string) => { mockCalls.push(name); const r = mockStamp() as { error?: unknown }; return r?.error ? { data: null, error: r.error } : { data: r, error: null }; } } };
});

import { refreshLogs, toClientLog } from "../src/data/api";
import { HistoryWindow } from "../src/core";

const OWNER = "00000000-0000-4000-8000-00000000000a";
const row = (i: number, o: Partial<TrainingLog> = {}) => ({ id: `0000000${i}-0000-4000-8000-000000000000`, user_id: OWNER, sport: "running", category: "cardio", val: 5, xp: 1, revision: 1, archived_at: null, status: "validated", is_suspicious: false, date: `2026-12-0${i}T07:00:00+00:00`, details: {}, ...o }) as unknown as TrainingLog;
const stampOf = (rows: TrainingLog[], owner = OWNER) => ({
  owner, count: rows.length,
  stamp: require("node:crypto").createHash("sha256").update([...rows].sort((a, b) => (a.id < b.id ? -1 : 1)).map((r) => `${r.id}|${r.revision}|${r.archived_at ?? ""}|validated|0`).join("\n")).digest("hex"),
});
const cached = () => { const rows = [row(3), row(2), row(1)].map(toClientLog); return { rows, coverage: HistoryWindow.coverageOf(rows, { complete: true, total: 3 }) }; };

beforeEach(async () => { await AsyncStorage.clear(); mockCalls.length = 0; mockRows = [row(3), row(2), row(1)]; });

test("nothing changed: one request, and the copy of the phone stays whole", async () => {
  mockStamp = () => stampOf(mockRows);
  const r = await refreshLogs(OWNER, cached());
  expect(mockCalls).toEqual(["titan_journal_stamp_v1"]);
  expect(r.stats).toEqual({ mode: "stamp", requests: 1, read: 0, removed: 0, kept: 3 });
  expect(r.rows.map((l) => [l.id, l.syncStatus])).toEqual(cached().rows.map((l) => [l.id, "confirmed"]));
  expect(r.coverage).toMatchObject({ complete: true, count: 3, total: 3 });
});

test("a session added or corrected on another device arrives", async () => {
  mockRows = [row(4), row(3), row(2, { revision: 2, val: 9 }), row(1)];
  mockStamp = () => stampOf(mockRows);
  const r = await refreshLogs(OWNER, cached());
  expect(mockCalls).toEqual(["titan_journal_stamp_v1", "manifest", "rows"]);
  expect(r.rows.map((l) => [l.id.slice(0, 8), l.val])).toEqual([["00000004", 5], ["00000003", 5], ["00000002", 9], ["00000001", 5]]);
});

test("the answer of another account is worth nothing", async () => {
  mockStamp = () => stampOf(mockRows, "00000000-0000-4000-8000-00000000000b");
  await refreshLogs(OWNER, cached());
  expect(mockCalls).toEqual(["titan_journal_stamp_v1", "manifest"]);
});

test("a server without the function: read as before, and asked again the next day only", async () => {
  mockStamp = () => ({ error: { code: "PGRST202", message: "Could not find the function" } });
  await refreshLogs(OWNER, cached());
  await refreshLogs(OWNER, cached());
  expect(mockCalls).toEqual(["titan_journal_stamp_v1", "manifest", "manifest"]);
  expect(Number(await AsyncStorage.getItem("titan.journal-stamp-absent.v1"))).toBeGreaterThan(Date.now() - 60000);
});
