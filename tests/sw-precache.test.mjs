// E4.1 (D1-08, REPO-D1-12) — the service worker built in dist/sw.js: a new generation copies from the previous one every file whose
// content digest did not change and downloads only the others; a first install (no previous generation) downloads everything.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

function worker(source, caches, fetched) {
  const listeners = {};
  class Req { constructor(url) { this.url = String(url); } }
  class Res { constructor(body) { this.body = body; } async json() { return JSON.parse(this.body); } clone() { return this; } }
  const self = { location: { href: "https://titan-app.fr/sw.js", hostname: "titan-app.fr", origin: "https://titan-app.fr" }, addEventListener: (t, fn) => { listeners[t] = fn; }, skipWaiting() {}, clients: { matchAll: async () => [] } };
  const ctx = { self, caches, Request: Req, Response: Res, URL, console, clients: self.clients, fetch: async (r) => { fetched.push(r.url); return new Res(`net:${r.url}`); } };
  vm.createContext(ctx); vm.runInContext(source, ctx);
  return async (type) => { let done; listeners[type]({ waitUntil: (p) => { done = p; } }); await done; };
}

function storage() {
  const stores = new Map();
  const open = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    return {
      match: async (url) => m.get(String(url?.url || url)) || undefined,
      put: async (url, res) => { m.set(String(url?.url || url), res); },
      add: async (req) => { m.set(req.url, { body: `net:${req.url}`, json: async () => ({}) }); fetchedBy.push(req.url); },
    };
  };
  const fetchedBy = [];
  return { caches: { keys: async () => [...stores.keys()], open: async (n) => open(n), delete: async (n) => stores.delete(n) }, stores, fetchedBy };
}

const built = readFileSync(new URL("../dist/sw.js", import.meta.url), "utf8");
const variant = (name, hashes) => built.replace(/const CACHE_NAME = '[^']+';/, `const CACHE_NAME = '${name}';`)
  .replace(/const ASSETS_TO_CACHE = \[[\s\S]*?\];/, `const ASSETS_TO_CACHE = ${JSON.stringify(Object.keys(hashes))};`)
  .replace(/const ASSET_HASHES = \{[\s\S]*?\};/, `const ASSET_HASHES = ${JSON.stringify(hashes)};`);

test("the build stamps a content digest for every precached file", () => {
  const list = JSON.parse(built.match(/const ASSETS_TO_CACHE = (\[[\s\S]*?\]);/)[1]);
  const hashes = JSON.parse(built.match(/const ASSET_HASHES = (\{[\s\S]*?\});/)[1]);
  assert.ok(list.length > 100);
  assert.deepEqual(Object.keys(hashes).sort(), [...list].sort());
  assert.ok(Object.values(hashes).every((h) => /^[0-9a-f]{16}$/.test(h)));
});

test("a new generation downloads only the files whose content changed", async () => {
  const s = storage();
  await worker(variant("titan-os-a", { "/js/a.js": "1111", "/js/b.js": "2222", "/css/c.css": "3333" }), s.caches, [])("install");
  assert.deepEqual(s.fetchedBy.sort(), ["https://titan-app.fr/css/c.css", "https://titan-app.fr/js/a.js", "https://titan-app.fr/js/b.js"], "first install: everything");
  s.fetchedBy.length = 0;
  await worker(variant("titan-os-b", { "/js/a.js": "1111", "/js/b.js": "9999", "/css/c.css": "3333" }), s.caches, [])("install");
  assert.deepEqual(s.fetchedBy, ["https://titan-app.fr/js/b.js"], "only the changed file travels");
  const b = s.stores.get("titan-os-b");
  assert.equal(b.get("https://titan-app.fr/js/a.js").body, "net:https://titan-app.fr/js/a.js", "the unchanged file is copied from the previous generation");
  assert.ok(b.has("https://titan-app.fr/__titan-precache.json"), "the new generation records its digests for the next one");
});
