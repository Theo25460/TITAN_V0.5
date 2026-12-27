// NAV-24 : la cloche a un point quand quelque chose attend une réponse. Le nombre vient de ce que la page a déjà lu (la Communauté, la
// Cordée, le Duo), ou de ce que ce compte a vu en dernier sur cet appareil : la cloche ne déclenche jamais une lecture.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

const ROOT = new URL("..", import.meta.url).pathname;
const require = createRequire(import.meta.url);
const cime = readFileSync(ROOT + "js/core/cime.js", "utf8");
const source = readFileSync(ROOT + "js/app/shell-nav.js", "utf8");

function boot({ extra = {}, memoire = {}, compte = "u1" } = {}) {
  const store = new Map([["titan_shell_nav_v1", JSON.stringify({ id: compte, guest: false, name: "Camille", avatar: "scout" })], ...Object.entries(memoire)]);
  const made = [], listeners = {}, found = {};
  const el = () => { const node = { className: "", attrs: {}, innerHTML: "", dataset: {}, setAttribute(k, v) { this.attrs[k] = v; } }; made.push(node); return node; };
  const body = { classList: { contains: (c) => c === "asc" }, dataset: { territory: "qg" }, prepend() {}, append() {} };
  const { titanIcon, titanMark } = require("../js/app/icons.js");
  const window = { titanIcon, titanMark, location: { pathname: "/aujourdhui", search: "" }, addEventListener: (name, fn) => { (listeners[name] ||= []).push(fn); }, ...extra };
  const document = { body, title: "Accueil — TITAN", documentElement: { setAttribute() {} }, createElement: el, querySelector: (s) => found[s] || null };
  vm.runInNewContext(`${cime}\n${source}`, { window, document, URLSearchParams, localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) } });
  [found[".asc-rail"], found[".asc-topbar"], found[".asc-tabbar"]] = made;
  return { nav: window.titanShellNav, window, store, cloche: () => made[1].innerHTML, barre: () => made[2].innerHTML, fire: (name) => (listeners[name] || []).forEach((fn) => fn()) };
}
const nom = (html) => /href="\/notifications"[^>]*aria-label="([^"]+)"/.exec(html)?.[1];
const point = (html) => /class="pt"/.test(html);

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

test("sur la Communauté : un point sur la cloche, le nombre dit en mots ; la barre du bas ne porte aucun chiffre", () => {
  const { cloche, barre } = boot({ extra: { TitanCommunityPending: () => 3 } });
  assert.ok(point(cloche()));
  assert.equal(nom(cloche()), "Notifications, 3 en attente");
  assert.doesNotMatch(barre(), /badge|en attente|class="pt"/);
});

test("rien n'attend, ou rien n'est connu : la cloche est nue", () => {
  for (const b of [boot(), boot({ extra: { TitanCommunityPending: () => 0 } })]) { assert.ok(!point(b.cloche())); assert.equal(nom(b.cloche()), "Notifications"); }
});

test("sur l'Accueil : la Cordée et le Duo déjà chargés comptent, et la cloche suit leurs mises à jour", () => {
  const state = { cordee: { on: true, cordees: [] }, buddy: null };
  const { cloche, fire } = boot({ extra: { TitanCordeeView: { state: () => state.cordee }, TitanBuddy: { state: () => state.buddy } } });
  assert.ok(!point(cloche()));
  state.cordee = { on: true, cordees: [{ status: "active", myStatus: "invited" }] };
  state.buddy = { status: "pending", role: "invitee" };
  fire("titan:cordee-updated");
  assert.equal(nom(cloche()), "Notifications, 2 en attente");
  state.cordee = { on: false, cordees: [{ status: "active", myStatus: "invited" }] };
  fire("titan:buddy-updated");
  assert.equal(nom(cloche()), "Notifications, 1 en attente", "a Cordée the server keeps closed does not count");
});

test("ce que la Communauté a vu reste sur la cloche des autres pages, pour ce compte seulement, jusqu'à la réponse", () => {
  const communaute = boot({ extra: { TitanCommunityPending: () => 2 } });
  const memoire = Object.fromEntries([...communaute.store].filter(([k]) => k.startsWith("titan_avis_v1:")));
  assert.equal(nom(boot({ memoire }).cloche()), "Notifications, 2 en attente");
  assert.ok(!point(boot({ memoire, compte: "u2" }).cloche()), "another account never sees it");
  const apres = boot({ memoire, extra: { TitanCommunityPending: () => 0 } });
  assert.ok(!point(apres.cloche()));
  assert.ok(!point(boot({ memoire: Object.fromEntries(apres.store) }).cloche()), "answered: the memory follows");
});

test("une séance proposée par le coach s'ajoute ; une mémoire abîmée ne compte pas", () => {
  const { nav, cloche } = boot({ extra: { TitanCommunityPending: () => 1 } });
  nav.avis("u1", { coach: 2 });
  assert.equal(nom(cloche()), "Notifications, 3 en attente");
  nav.avis("u2", { communaute: 9, coach: 9 });
  assert.equal(nom(cloche()), "Notifications, 3 en attente", "ce qu'un autre compte a lu reste chez lui");
  for (const v of ["{abîmé", JSON.stringify({ communaute: "9", coach: -4 }), JSON.stringify([5])]) assert.ok(!point(boot({ memoire: { "titan_avis_v1:u1": v } }).cloche()));
});

test("la lecture de l'Accueil ajoute à la cloche ce qu'elle voit, sans effacer ce qu'elle ne voit pas", () => {
  const { nav, cloche } = boot({ memoire: { "titan_avis_v1:u1": JSON.stringify({ communaute: 1, coach: 1 }) } });
  nav.auMoins("u1", 3);
  assert.equal(nom(cloche()), "Notifications, 4 en attente");
  nav.auMoins("u1", 0);
  assert.equal(nom(cloche()), "Notifications, 4 en attente", "une cordée ou un duo peut encore attendre");
  for (const [id, n] of [["u2", 9], ["u1", "9"], [null, 9]]) nav.auMoins(id, n);
  assert.equal(nom(cloche()), "Notifications, 4 en attente");
});

test("F3 : les messages du coaching s'ajoutent à la cloche, et une lecture plus récente les corrige, zéro compris", () => {
  const { nav, cloche, store } = boot({ memoire: { "titan_avis_v1:u1": JSON.stringify({ communaute: 1, coach: 1 }) } });
  nav.avis("u1", { messages: 3 });
  assert.equal(nom(cloche()), "Notifications, 5 en attente");
  nav.conversationLue("u1");
  assert.equal(nom(cloche()), "Notifications, 4 en attente", "une conversation lue sur une page qui ne connaît pas les autres");
  nav.avis("u1", { messages: 0 }); nav.conversationLue("u1"); nav.conversationLue(null);
  assert.equal(nom(cloche()), "Notifications, 2 en attente");
  assert.deepEqual(JSON.parse(store.get("titan_avis_v1:u1")), { communaute: 1, coach: 1 });
});
