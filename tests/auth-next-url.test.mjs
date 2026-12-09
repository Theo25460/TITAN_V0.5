// E4.1 (REPO-B3-32): the « next » target after signing in stays on the site and never points back to the sign-in page.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../js/app/auth.js", import.meta.url), "utf8");
const body = src.match(/function nextUrl\(fallback = "\/aujourdhui"\) \{[\s\S]*?\n  \}\n/)[0];
const nextUrl = (search) => new Function("location", "URLSearchParams", "URL", `${body}; return nextUrl();`)({ search, origin: "https://titan-app.fr" }, URLSearchParams, URL);

test("next: same-site paths are kept, the sign-in page and other sites are refused", () => {
  assert.equal(nextUrl("?next=%2Ftraining%3Fsport%3Drunning"), "/training?sport=running");
  for (const bad of ["%2Flogin", "%2Flogin%3Fnext%3D%252Flogin", "%2Flogin.html", "%2FLogin%2F", "https%3A%2F%2Fevil.example%2F", "%2F%2Fevil.example"]) assert.equal(nextUrl(`?next=${bad}`), "/aujourdhui", bad);
  assert.equal(nextUrl(""), "/aujourdhui");
});
