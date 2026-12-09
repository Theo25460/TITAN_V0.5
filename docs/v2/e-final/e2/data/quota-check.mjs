/* Uses the native module's SQLite table shape and Android's configured quota on
   desktop SQLite. This is a capacity check; no emulator or phone is involved. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { generate, OWNER, sizeOf } from "../../../../../tools/journal-profile/dataset.mjs";

const quotaMiB = Number(process.argv[2] ?? 6);
assert.ok(Number.isInteger(quotaMiB) && quotaMiB > 0, "positive quota in MiB required");
const dir = mkdtempSync(join(tmpdir(), "titan-sqlite-"));
const db = new DatabaseSync(join(dir, "RKStorage"));
try {
  const pageSize = db.prepare("PRAGMA page_size").get().page_size;
  const pages = quotaMiB * 1024 * 1024 / pageSize;
  assert.equal(db.prepare("PRAGMA max_page_count = " + pages).get().max_page_count, pages);
  db.exec("CREATE TABLE catalystLocalStorage (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
  const set = db.prepare("INSERT OR REPLACE INTO catalystLocalStorage VALUES (?, ?)");
  const get = db.prepare("SELECT value FROM catalystLocalStorage WHERE key = ?");
  const del = db.prepare("DELETE FROM catalystLocalStorage WHERE key = ?");
  globalThis.__storageForCapacity = {
    getItem: async key => get.get(key)?.value ?? null,
    setItem: async (key, value) => { set.run(key, value); },
    multiSet: async pairs => {
      db.exec("BEGIN");
      try {
        for (const [k,v] of pairs) set.run(k,v);
        db.exec("COMMIT");
      } catch (e) {
        if (db.isTransaction) db.exec("ROLLBACK");
        throw e;
      }
    },
    multiRemove: async keys => { for (const k of keys) del.run(k); },
    multiGet: async keys => keys.map(k => [k, get.get(k)?.value ?? null])
  };
  globalThis.__quotaUuid = randomUUID;
  registerHooks({ resolve(s, c, next) {
    if (s === "@react-native-async-storage/async-storage" || s === "expo-crypto") {
      const body = s === "expo-crypto" ? "export const randomUUID = globalThis.__quotaUuid;" : "export default globalThis.__storageForCapacity;";
      return { url: "data:text/javascript," + encodeURIComponent(body), shortCircuit: true };
    }
    return next(s, c);
  } });
  const { saveLogsCache, readLogsCache } = await import("../../../../../mobile/src/data/logsCache.ts");
  const { logs } = generate();
  console.log(JSON.stringify({ rows: logs.length, payloadBytes: sizeOf(logs), quotaMiB, pageSize }));
  await saveLogsCache(OWNER, logs, { complete: true, count: logs.length });
  const copy = await readLogsCache(OWNER);
  assert.equal(copy?.logs?.length, logs.length);
  assert.equal(new Set(copy.logs.map(r => r.id)).size, logs.length);
  console.log("complete history read back");
} finally {
  db.close();
  rmSync(dir, { recursive: true, force: true });
}
