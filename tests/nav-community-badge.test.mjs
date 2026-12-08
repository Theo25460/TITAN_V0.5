// B2 (B1 § 10.3): the Communauté entry of navigation A wears the number of answers awaited, counted only from what the page already
// holds (the Communauté page's own count, else the Cordée and Duo modules); the closed flag draws exactly the former navigation.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

const ROOT = new URL("..", import.meta.url).pathname;
const require = createRequire(import.meta.url);
const source = readFileSync(ROOT + "js/app/shell-nav.js", "utf8");

function boot({ flag = true, extra = {} } = {}) {
  const store = new Map([["titan_flags_v1:anon", JSON.stringify({ at: Date.now(), flags: { "screens.nav_b1": flag } })]]);
  const made = [];
  const listeners = {};
  const el = () => { const node = { className: "", attrs: {}, innerHTML: "", dataset: {}, setAttribute(k, v) { this.attrs[k] = v; } }; made.push(node); return node; };
  const body = { classList: { contains: (c) => c === "asc" }, dataset: { territory: "qg", title: "QG" }, prepend() {}, append() {} };
  const { titanIcon, titanMark } = require("../js/app/icons.js");
  const window = { titanIcon, titanMark, TitanCrest: { BADGES: [] }, addEventListener: (name, fn) => { (listeners[name] ||= []).push(fn); }, ...extra };
  const found = {};
  const document = { body, title: "QG — TITAN", documentElement: { setAttribute() {} }, createElement: (tag) => el(tag),
    querySelector: (s) => found[s] || null };
  const context = { window, document, localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) } };
  vm.runInNewContext(source, context);
  // The first mount created the rail, top row and tab bar; later mounts find them again (like the real document).
  [found[".asc-rail"], found[".asc-topbar"], found[".asc-tabbar"]] = made;
  const fire = (name) => (listeners[name] || []).forEach((fn) => fn());
  return { nav: window.titanShellNav, window, rail: made[0], tabs: made[2], fire };
}

test("pendingCount counts what waits for an answer, and nothing else", () => {
  const { nav } = boot();
  assert.equal(nav.pendingCount({}), 0);
  assert.equal(nav.pendingCount(null), 0);
  assert.equal(nav.pendingCount({
    requestsIn: 2,
    invitation: true,
    challenges: [{ my_status: "invited", status: "active" }, { my_status: "invited", status: "ended" }, { my_status: "joined", status: "active" }],
    cordees: [{ status: "active", myStatus: "invited" }, { status: "summited", myStatus: "invited" }, { status: "active", myStatus: "joined" }],
    buddy: { status: "pending", role: "invitee" },
  }), 6);
  assert.equal(nav.pendingCount({ buddy: { status: "pending", role: "inviter" } }), 0, "an invitation I sent waits for someone else");
  assert.equal(nav.pendingCount({ requestsIn: -3 }), 0, "a malformed count is not shown");
});

test("flag on: the Communauté tab and rail entry wear the count of the Communauté page, said in words", () => {
  const { tabs, rail } = boot({ extra: { TitanCommunityPending: () => 3 } });
  assert.match(tabs.innerHTML, /href="\/social" aria-label="Communauté, 3 actions en attente">[\s\S]*<span class="asc-tab-badge" aria-hidden="true">3<\/span><span>Communauté<\/span>/);
  assert.match(rail.innerHTML, /href="\/social" aria-label="Communauté, 3 actions en attente">[\s\S]*<span class="asc-nav-badge" aria-hidden="true">3<\/span>/);
  assert.equal((tabs.innerHTML.match(/asc-tab-badge/g) || []).length, 1, "only the Communauté wears it");
});

test("flag on, nothing awaited or nothing known: no badge; more than nine reads 9+", () => {
  assert.doesNotMatch(boot({ extra: { TitanCommunityPending: () => 0 } }).tabs.innerHTML, /badge/);
  assert.doesNotMatch(boot().tabs.innerHTML, /badge/, "a page that holds no community data shows nothing");
  assert.match(boot({ extra: { TitanCommunityPending: () => 12 } }).tabs.innerHTML, /aria-hidden="true">9\+<\/span>/);
});

test("elsewhere (the QG): the Cordée and Duo modules already loaded give the count, and the badge follows their updates", () => {
  const state = { cordee: { on: true, cordees: [] }, buddy: null };
  const { tabs, fire } = boot({ extra: { TitanCordeeView: { state: () => state.cordee }, TitanBuddy: { state: () => state.buddy } } });
  assert.doesNotMatch(tabs.innerHTML, /badge/);
  state.cordee = { on: true, cordees: [{ status: "active", myStatus: "invited" }] };
  state.buddy = { status: "pending", role: "invitee" };
  fire("titan:cordee-updated");
  assert.match(tabs.innerHTML, /aria-label="Communauté, 2 actions en attente"/);
  state.cordee = { on: false, cordees: [{ status: "active", myStatus: "invited" }] };
  fire("titan:buddy-updated");
  assert.match(tabs.innerHTML, /aria-label="Communauté, 1 action en attente"/, "a Cordée the server keeps closed does not count");
});

test("flag off: the former navigation, without any badge even when something waits", () => {
  const { tabs, rail } = boot({ flag: false, extra: { TitanCommunityPending: () => 4 } });
  assert.doesNotMatch(tabs.innerHTML, /badge|en attente/);
  assert.doesNotMatch(rail.innerHTML, /badge|en attente/);
  assert.doesNotMatch(tabs.innerHTML, /href="\/social"/, "the Communauté is not a tab of the former navigation");
});
