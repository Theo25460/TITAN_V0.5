// R1: what the GitHub workflows run is pinned, and the Play upload key is only read by a job that waits for the owner.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const root = new URL("..", import.meta.url).pathname;
const dir = `${root}.github/workflows/`;
const workflows = Object.fromEntries(readdirSync(dir).filter((f) => /\.ya?ml$/.test(f)).map((f) => [f, readFileSync(dir + f, "utf8")]));
const code = (text) => text.split("\n").filter((line) => !/^\s*#/.test(line)).join("\n");
// The jobs of a workflow: { name: text }, comments removed.
function jobs(text) {
  const body = code(text).split(/^jobs:\s*$/m)[1] ?? "";
  const out = {};
  let name = null;
  for (const line of body.split("\n")) {
    const m = /^  ([a-zA-Z_][\w-]*):\s*$/.exec(line);
    if (m) { name = m[1]; out[name] = ""; } else if (name) out[name] += line + "\n";
  }
  return out;
}
const SIGNING = /secrets\.(ANDROID_KEYSTORE_BASE64|ANDROID_KEYSTORE_PASSWORD|ANDROID_KEY_PASSWORD)\b/;

test("every third-party action is pinned to a commit, with its version written beside it, the same one everywhere", () => {
  const seen = new Map();
  let count = 0;
  for (const [file, text] of Object.entries(workflows)) {
    for (const line of text.split("\n")) {
      const uses = /^\s*(?:-\s+)?uses:\s*(.+?)\s*$/.exec(line)?.[1];
      if (!uses || uses.startsWith("./")) continue;
      count++;
      const m = /^([\w.-]+\/[\w./-]+)@([0-9a-f]{40}) # v(\d+\.\d+\.\d+)$/.exec(uses);
      assert.ok(m, `${file}: « ${uses} » must read owner/action@<40-character commit> # vX.Y.Z`);
      const pin = `${m[2]} v${m[3]}`;
      assert.equal(seen.get(m[1]) ?? pin, pin, `${file}: ${m[1]} is pinned to two different versions`);
      seen.set(m[1], pin);
    }
  }
  assert.ok(count >= 40, `only ${count} actions found: the reading of the workflows is broken`);
});

test("no tool is fetched in whatever version happens to be published, and nothing downloaded goes straight to a shell", () => {
  for (const [file, text] of Object.entries(workflows)) {
    assert.doesNotMatch(code(text), /@latest\b/, `${file}: write an exact version`);
    assert.doesNotMatch(code(text), /\b(?:curl|wget)\b[^\n]*\|\s*(?:sudo\s+)?(?:ba|z|da)?sh\b/, `${file}: download, check the checksum, then run`);
    for (const [, spec] of code(text).matchAll(/\b(?:npx (?:-y|--yes)|npm (?:install|i) (?:-g|--global)) (\S+)/g)) {
      assert.match(spec, /@\d+\.\d+\.\d+$/, `${file}: ${spec} needs an exact version`);
    }
  }
  assert.match(workflows["deploy-netlify.yml"], /npx -y @netlify\/mcp@\d+\.\d+\.\d+ /);
});

test("Maestro is downloaded in a fixed version and its checksum is verified before it is unpacked", () => {
  const e2e = jobs(workflows["android-native.yml"]).e2e;
  assert.match(e2e, /MAESTRO_VERSION: "\d+\.\d+\.\d+"/);
  assert.match(e2e, /MAESTRO_SHA256: [0-9a-f]{64}\b/);
  const steps = ["releases/download/cli-$MAESTRO_VERSION/maestro.zip", "sha256sum -c", "unzip"].map((s) => e2e.indexOf(s));
  assert.ok(steps.every((i) => i >= 0) && steps[0] < steps[1] && steps[1] < steps[2], `download, check, unpack, in that order: ${steps}`);
});

test("the Play upload key is read only by a job of the play-upload environment, which runs nothing it did not check", () => {
  const readers = [];
  for (const [file, text] of Object.entries(workflows)) {
    assert.doesNotMatch(code(text).split(/^jobs:\s*$/m)[0], SIGNING, `${file}: no signing secret at workflow level`);
    for (const [name, body] of Object.entries(jobs(text))) {
      if (!SIGNING.test(body)) continue;
      readers.push(`${file}/${name}`);
      assert.match(body, /^    environment: play-upload$/m, `${file}/${name}: the secrets live behind the owner's approval`);
      assert.doesNotMatch(body.split(/^    steps:$/m)[0], SIGNING, `${file}/${name}: a secret belongs to one step, not to the whole job`);
      assert.doesNotMatch(body, /\b(?:npm|npx|pnpm|yarn|gradlew|bubblewrap|pip)\b/, `${file}/${name}: no dependency code runs where the key is`);
      assert.match(body, /persist-credentials: false/, `${file}/${name}: the job does not keep the repository token`);
    }
    assert.doesNotMatch(text, /^\s+(?:pull_request_target|workflow_run):/m, `${file}: no privileged trigger`);
  }
  assert.deepEqual(readers.sort(), ["android-native.yml/publish", "android-twa.yml/sign"]);
});

test("the upload signature happens only when a person asks for it, after the emulator journey", () => {
  const publish = jobs(workflows["android-native.yml"]).publish;
  const condition = /^    if: (.+)$/m.exec(publish)?.[1] ?? "";
  for (const part of ["github.event_name == 'workflow_dispatch'", "inputs.signing == 'upload'", "needs.build.result == 'success'", "(needs.e2e.result == 'success' || !inputs.e2e)"]) {
    assert.ok(condition.includes(part), `publish needs ${part}`);
  }
  assert.doesNotMatch(condition.replace("(needs.e2e.result == 'success' || !inputs.e2e)", ""), /\|\|/, "and nothing else opens it");
  assert.match(code(workflows["android-twa.yml"]).split(/^jobs:\s*$/m)[0], /^on:\n  workflow_dispatch:/m);
  assert.match(jobs(workflows["android-twa.yml"]).sign, /^    needs: bundle$/m, "the bundle is checked before it is signed");
});

test("the signing script checks the registered key, and each build rehearses it with a throwaway key", () => {
  const script = readFileSync(`${root}mobile/scripts/sign-release.sh`, "utf8");
  const registered = "8e359edea72e48f0760d1b7ff66494439bba4b5f7385de44c7cfa5929dec205c";
  assert.match(script, /^set -euo pipefail$/m);
  assert.doesNotMatch(code(script), /set -x|\becho\b[^\n]*PASSWORD/, "a password never reaches the log");
  const build = jobs(workflows["android-native.yml"]).build;
  assert.match(build, /scripts\/sign-release\.sh/, "the path is proven on every build, without any secret");
  assert.match(build, /if [^\n]*scripts\/sign-release\.sh[^\n]*; then[^\n]*exit 1/, "including the refusal of another key");
  for (const [file, name] of [["android-native.yml", "publish"], ["android-twa.yml", "sign"]]) {
    const body = jobs(workflows[file])[name];
    assert.match(body, /mobile\/scripts\/sign-release\.sh/, `${file}: same script`);
    assert.ok(body.includes(`EXPECTED_SHA256: ${registered}`), `${file}: the key Google Play knows`);
  }
});

test("a pull request never sends the read-only production probes to the published site", () => {
  for (const file of ["probe-prod.yml", "audit-live.yml"]) {
    assert.doesNotMatch(code(workflows[file]), /^\s+(?:pull_request|push):/m, `${file}: scheduled and manual only`);
    assert.match(code(workflows[file]), /^  schedule:/m, `${file}: still scheduled`);
  }
});
