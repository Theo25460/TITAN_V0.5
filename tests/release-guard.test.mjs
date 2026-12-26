import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const guard = (env = {}) => spawnSync(process.execPath, ["tools/check-release-guard.mjs"], { cwd: root, encoding: "utf8", env: { ...process.env, ...env } });

// GitHub's answer about the tests of a commit, given to the guard without any network: a preloaded module replaces fetch.
const github = (...answers) => ({ NODE_OPTIONS: `--import=data:text/javascript,${encodeURIComponent(`let n = 0; const a = ${JSON.stringify(answers)};
  globalThis.fetch = async (url) => { console.log("asked " + url); const [status, body] = a[Math.min(n++, a.length - 1)]; return new Response(JSON.stringify(body), { status }); };`)}` });
const run = (conclusion, created_at = "2026-12-26T10:00:00Z", status = "completed") => ({ status, conclusion, created_at });
const runs = (...workflow_runs) => [200, { workflow_runs }];

function sandbox(mutate) {
  const dir = mkdtempSync(join(tmpdir(), "titan-guard-"));
  for (const p of ["tools/check-release-guard.mjs", "netlify", "functions", "netlify.toml", "js/app/auth.js", "js/vendor/supabase-2.111.0.js", "login.html", "index.html", "profile.html"]) {
    cpSync(join(root, p), join(dir, p), { recursive: true });
  }
  mutate(dir);
  const r = spawnSync(process.execPath, ["tools/check-release-guard.mjs"], { cwd: dir, encoding: "utf8" });
  rmSync(dir, { recursive: true, force: true });
  return r;
}

test("the repository passes its own release guard", () => {
  const r = guard();
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /6 fonctions/);
});

test("the Netlify build runs the guard before anything else, so an incomplete branch can never replace the live site", () => {
  const toml = readFileSync(join(root, "netlify.toml"), "utf8");
  assert.match(toml, /command = "node tools\/check-release-guard\.mjs && node tools\/build-public\.mjs && node tools\/seo-guard\.mjs check --dist dist --context \\"\$CONTEXT\\" --fail-on p0"/);
});

test("a production build cannot follow a merge unless the exact commit was approved", () => {
  const commit = "a".repeat(40);
  const env = { NETLIFY: "true", CONTEXT: "production", COMMIT_REF: commit, ...github(runs(run("success"))) };
  for (const approval of ["", "b".repeat(40), "a".repeat(7)]) {
    const result = guard({ ...env, TITAN_APPROVED_RELEASE_SHA: approval });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /SHA de production non autorisé/);
  }
  assert.equal(guard({ ...env, TITAN_APPROVED_RELEASE_SHA: commit }).status, 0);
  assert.equal(guard({ ...env, COMMIT_REF: "", TITAN_APPROVED_RELEASE_SHA: "" }).status, 1);
  assert.equal(guard({ ...env, CONTEXT: "deploy-preview", TITAN_APPROVED_RELEASE_SHA: "" }).status, 0);
});

test("a production build is refused while the tests of that very commit are red, missing or unfinished (17b2a2f, 23/12/2026)", () => {
  const commit = "c".repeat(40);
  const env = { NETLIFY: "true", CONTEXT: "production", COMMIT_REF: commit, TITAN_APPROVED_RELEASE_SHA: commit, TITAN_GUARD_RETRY_MS: "1" };
  const cases = [
    [runs(run("failure")), /tests sont rouges/],
    [runs(run("success", "2026-12-26T09:00:00Z"), run("failure", "2026-12-26T10:00:00Z")), /tests sont rouges/],
    [runs(run("timed_out")), /tests sont rouges/],
    [runs(run(null, undefined, "in_progress")), /pas encore terminés/],
    [runs(run("cancelled")), /pas encore terminés/],
    [runs(), /pas encore terminés/],
    [[403, { message: "rate limit" }], /GitHub ne répond pas/],
    [[200, { message: "odd" }], /GitHub ne répond pas/],
  ];
  for (const [answer, message] of cases) {
    const r = guard({ ...env, ...github(answer) });
    assert.equal(r.status, 1, JSON.stringify(answer));
    assert.match(r.stderr, message);
  }
  // Green once, and the push to main starts the same tests again: the finished run counts. A new green run after a red one too.
  for (const answer of [runs(run("success"), run(null, "2026-12-26T11:00:00Z", "queued")), runs(run("failure", "2026-12-26T09:00:00Z"), run("success"), run("cancelled", "2026-12-26T12:00:00Z"))]) {
    const r = guard({ ...env, ...github(answer) });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, new RegExp(`asked https://api\\.github\\.com/repos/theo25460/titan_v0\\.5/actions/workflows/ci\\.yml/runs\\?head_sha=${commit}`));
  }
  assert.equal(guard({ ...env, ...github([500, {}], runs(run("success"))) }).status, 0, "a passing trouble is tried again");
});

test("when GitHub stays silent, only a written, exact approval replaces the reading; it never covers red tests", () => {
  const commit = "d".repeat(40);
  const env = { NETLIFY: "true", CONTEXT: "production", COMMIT_REF: commit, TITAN_APPROVED_RELEASE_SHA: commit, TITAN_GUARD_RETRY_MS: "1" };
  assert.equal(guard({ ...env, ...github([503, {}]), TITAN_TESTS_SEEN_GREEN_SHA: commit }).status, 0);
  assert.equal(guard({ ...env, ...github([503, {}]), TITAN_TESTS_SEEN_GREEN_SHA: "e".repeat(40) }).status, 1);
  assert.equal(guard({ ...env, ...github(runs(run("failure"))), TITAN_TESTS_SEEN_GREEN_SHA: commit }).status, 1);
});

test("previews and the test suite never ask GitHub", () => {
  for (const env of [{ NETLIFY: "true", CONTEXT: "deploy-preview", COMMIT_REF: "a".repeat(40) }, {}]) {
    const r = guard({ ...env, ...github([500, {}]) });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stdout, /asked/);
  }
});

test("the guard refuses a build where the Google button disappears", () => {
  const r = sandbox((d) => writeFileSync(join(d, "js/app/auth.js"), readFileSync(join(d, "js/app/auth.js"), "utf8").replaceAll("Continuer avec Google", "")));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /bouton « Continuer avec Google » a disparu/);
});

test("the guard refuses a build where the auth.google flag or the OAuth call disappears", () => {
  const r = sandbox((d) => writeFileSync(join(d, "js/app/auth.js"), readFileSync(join(d, "js/app/auth.js"), "utf8").replaceAll('"auth.google"', '"x"').replace(/signInWithOAuth/g, "signInX")));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /drapeau auth\.google/);
  assert.match(r.stderr, /appel OAuth Google/);
});

test("the guard refuses a build that ships a single function, like the 4 November deploy", () => {
  const r = sandbox((d) => { for (const n of ["assistance", "garmin", "play-billing", "play-notifications", "play-reconcile"]) rmSync(join(d, `netlify/functions/${n}.mts`)); });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /fonction manquante : netlify\/functions\/garmin\.mts/);
  assert.match(r.stderr, /play-billing\.mts/);
});

test("the guard refuses a missing implementation behind a function entry", () => {
  const r = sandbox((d) => rmSync(join(d, "functions/garmin.mjs")));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /implémentation de garmin est introuvable/);
});

test("the guard refuses a content page that loads config.js before the Supabase SDK, or no SDK at all", () => {
  const swapped = sandbox((d) => {
    const html = readFileSync(join(d, "profile.html"), "utf8");
    writeFileSync(join(d, "profile.html"), html.replace('    <script src="/js/vendor/supabase-2.111.0.js"></script>\n', "").replace("</body>", '    <script src="/js/vendor/supabase-2.111.0.js"></script>\n  </body>'));
  });
  assert.equal(swapped.status, 1);
  assert.match(swapped.stderr, /profile\.html : le SDK Supabase doit être chargé avant js\/config\.js/);
  const missing = sandbox((d) => rmSync(join(d, "js/vendor/supabase-2.111.0.js")));
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /SDK Supabase .* est absent/);
});

test("the sign-in page keeps its measured order (form first, SDK last) and the guard accepts it, but refuses it without the client wait or without the SDK", () => {
  const login = readFileSync(join(root, "login.html"), "utf8");
  assert.ok(login.indexOf("/js/vendor/supabase-") > login.indexOf("/js/app/auth.js"), "SDK after auth.js on /login");
  assert.equal(guard().status, 0);
  const noWait = sandbox((d) => writeFileSync(join(d, "js/app/auth.js"), readFileSync(join(d, "js/app/auth.js"), "utf8").replaceAll("waitForTitanSupabase", "x")));
  assert.equal(noWait.status, 1);
  assert.match(noWait.stderr, /n'attend plus le client Supabase/);
  const noSdk = sandbox((d) => writeFileSync(join(d, "login.html"), readFileSync(join(d, "login.html"), "utf8").replace(/<script src="\/js\/vendor\/supabase-[^"]*"><\/script>\n/, "")));
  assert.equal(noSdk.status, 1);
  assert.match(noSdk.stderr, /login\.html : le SDK Supabase n'est plus chargé/);
});
