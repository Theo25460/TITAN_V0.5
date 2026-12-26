// AND03: the Android build is least-privilege, uses a fixed toolchain and keeps real secrets out of what a pull request runs. These checks were
// written for the old shell (a web page in a Chrome tab, removed on 25 December 2026); they now read the workflow of the native application.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const root = new URL("..", import.meta.url).pathname;
const dir = `${root}.github/workflows/`;
const native = readFileSync(`${dir}android-native.yml`, "utf8");
const [head, body] = native.split(/^jobs:\s*$/m);
const job = (name) => { const start = body.indexOf(`\n  ${name}:\n`), rest = body.slice(start + 1), next = rest.slice(1).search(/\n  [a-z][\w-]*:\n/); assert.ok(start >= 0, name); return next < 0 ? rest : rest.slice(0, next + 1); };

test("one workflow builds the Android application, and the old shell is gone", () => {
  for (const file of readdirSync(dir)) assert.doesNotMatch(readFileSync(dir + file, "utf8"), /bubblewrap|twa-manifest/i, file);
});

test("it runs on pull requests that touch the application, or by hand; it only reads, with a time limit", () => {
  assert.match(head, /^  workflow_dispatch:/m, "manual trigger");
  assert.match(head, /^  pull_request:\s*\n\s+paths:\s*\n\s+- "mobile\/\*\*"/m, "limited to the application");
  assert.doesNotMatch(head, /^\s+(push|schedule|pull_request_target):/m, "no push, schedule or privileged pull-request trigger");
  assert.match(head, /^permissions:\s*\n(?:\s+[a-z-]+: (?:read|none)\n)*\s+contents: read/m, "read-only token");
  assert.doesNotMatch(native, /^\s+[a-z-]+: write\s*$/m, "no write permission");
  assert.equal(body.match(/^    runs-on:/gm).length, body.match(/^    timeout-minutes: \d+/gm).length, "every job has a timeout");
});

test("the same toolchain builds, signs and drives the application", () => {
  const pins = (re) => new Set([...native.matchAll(re)].map((m) => m[1]));
  assert.deepEqual([...pins(/java-version:\s*(\S+)/g)], ["17"]);
  assert.equal(pins(/node-version:\s*(\S+)/g).size, 1);
});

test("the build uses no signing secret: its key is drawn at random for each run and masked", () => {
  const build = job("build");
  assert.doesNotMatch(build, /\$\{\{\s*secrets\./, "no repository secret");
  for (const secret of ["ANDROID_KEYSTORE_BASE64", "ANDROID_KEYSTORE_PASSWORD", "ANDROID_KEY_PASSWORD"]) assert.match(job("publish"), new RegExp(`secrets\\.${secret}`), `publish uses ${secret}`);
  assert.match(build, /NE-PAS-PUBLIER/, "the trial artifact says it must not be published");
  assert.match(build, /keytool -genkeypair/, "the trial key is generated on the runner");
  assert.match(build, /openssl rand -hex/, "its password is drawn at random for each run, not written in the file");
  assert.match(build, /::add-mask::/, "and masked in the logs");
});

test("Play Billing is verified in the package before the file is offered for download (issue #112, decision 21/10/2026)", () => {
  const build = job("build"), offered = build.indexOf("actions/upload-artifact");
  for (const check of ['grep -q "com.android.vending.BILLING" permissions.txt', "com.android.billingclient:billing"]) {
    const at = build.indexOf(check);
    assert.ok(at > 0 && at < offered, check);
  }
  // Purchases themselves stay off on the website until the validation of issue #112.
  assert.match(readFileSync(`${root}js/config.js`, "utf8"), /window\.TITAN_PLAY_BILLING = \{\s*enabled: false/);
});
