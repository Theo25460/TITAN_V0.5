// E3: the signed iOS build is a deliberate act. These checks read the workflow file: they prove how it is wired, not that Apple accepts
// the build (no Apple Developer account existed when it was written; the first real run is that proof).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const text = fs.readFileSync(new URL('../.github/workflows/ios-testflight.yml', import.meta.url), 'utf8');
const code = text.split('\n').filter(line => !line.trim().startsWith('#')).join('\n');
const triggers = code.slice(code.indexOf('\non:'), code.indexOf('\nconcurrency:'));

test('the TestFlight workflow only starts by hand, with a typed confirmation, inside a protected environment', () => {
    assert.match(triggers, /workflow_dispatch:/);
    for (const automatic of ['push:', 'pull_request', 'schedule:', 'workflow_run', 'workflow_call', 'release:']) assert.ok(!triggers.includes(automatic), `no ${automatic} trigger`);
    assert.match(code, /confirmation:[\s\S]*required: true/);
    assert.match(code, /if \[ "\$CONFIRMATION" != "ENVOYER A TESTFLIGHT" \]; then[^\n]*exit 1/);
    assert.ok(code.indexOf('Confirmation explicite') < code.indexOf('actions/checkout'), 'the confirmation is checked before anything else');
    assert.match(code, /\n {4}environment: testflight\n/);
    assert.match(code, /cancel-in-progress: false/);
    assert.match(code, /permissions:\n {2}contents: read\n/);
});

test('build numbers only grow, and the version is checked', () => {
    assert.match(code, /AUTO=\$\(\(1000 \+ GITHUB_RUN_NUMBER\)\)/);
    assert.match(code, /\[ "\$TYPED_BUILD" -ge "\$AUTO" \] \|\| \{[^\n]*exit 1/);
    assert.match(code, /TITAN_IOS_BUILD_NUMBER=\$BUILD" >> "\$GITHUB_ENV"/);
    assert.match(code, /CFBundleVersion raw "\$APP\/Info\.plist"\)" = "\$TITAN_IOS_BUILD_NUMBER"/);
});

test('signing material only comes from secrets, is never echoed and is removed whatever happens', () => {
    for (const secret of ['IOS_DIST_P12_BASE64', 'IOS_DIST_P12_PASSWORD', 'IOS_PROFILE_BASE64', 'ASC_KEY_ID', 'ASC_ISSUER_ID', 'ASC_KEY_P8_BASE64']) {
        assert.match(code, new RegExp(`\\$\\{\\{ secrets\\.${secret} \\}\\}`), `${secret} is read from the environment's secrets`);
    }
    // Inputs and secrets reach the shell through env, never by interpolation inside a script (no injection, nothing in the logs).
    for (const block of code.split('\n      - ').filter(step => step.includes('run: |'))) {
        const script = block.slice(block.indexOf('run: |'));
        assert.ok(!/\$\{\{\s*(secrets|inputs)\./.test(script), 'no ${{ secrets.* }} or ${{ inputs.* }} inside a script');
    }
    assert.ok(!/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text) && !/ca-app-pub-\d{16}/.test(text), 'no key and no real identifier in the file');
    // A secret is only ever piped into a decoder that writes a file; it is never printed, and the shell is never traced.
    assert.ok(!/set -x/.test(code), 'no shell tracing');
    assert.ok(!/echo "\$(P12_BASE64|P12_PASSWORD|PROFILE_BASE64|ASC_KEY_P8_BASE64|KEYCHAIN_PASSWORD)"(?! \| base64 --decode > )/.test(code), 'no secret is echoed to the log');
    assert.match(code, /name: Effacer les secrets du runner\n\s+if: always\(\)/);
    assert.match(code, /security delete-keychain/);
});

test('it checks before it signs, uploads to TestFlight only, and never submits to review', () => {
    const order = ['npx tsc --noEmit', 'npx jest --ci', 'ios:preflight', 'binary-secrets.mjs "$RUNNER_TEMP/plain', 'security create-keychain', 'archive >', 'binary-secrets.mjs "$APP"', '-exportArchive', 'altool --upload-app'];
    let last = -1;
    for (const step of order) { const at = code.indexOf(step); assert.ok(at > last, `${step} comes in order`); last = at; }
    assert.match(code, /<key>method<\/key><string>app-store-connect<\/string>/);
    assert.match(code, /<key>destination<\/key><string>export<\/string>/);
    for (const forbidden of ['submit', 'appStoreVersions', 'fastlane deliver', 'eas submit', 'phased', 'releaseType']) assert.ok(!code.toLowerCase().includes(forbidden.toLowerCase()), `no ${forbidden}`);
});

test('the unsigned build workflow still signs and uploads nothing', () => {
    const native = fs.readFileSync(new URL('../.github/workflows/ios-native.yml', import.meta.url), 'utf8');
    assert.ok(!/altool|\$\{\{\s*secrets\.|exportArchive|\barchive >/.test(native));
});

test('the JavaScript is scanned for server secrets in clear text before it is compiled and signed (C3-P2-1)', () => {
  const plain = code.indexOf('Aucun secret serveur dans le JavaScript en clair');
  const sign = code.indexOf('Certificat et profil dans un trousseau temporaire');
  assert.ok(plain > 0 && sign > plain, 'the clear-text scan runs before any signing material is read');
  assert.match(code.slice(plain, sign), /expo export:embed --platform ios --dev false --minify false/);
  assert.match(code.slice(plain, sign), /node scripts\/binary-secrets\.mjs "\$RUNNER_TEMP\/plain\/main\.jsbundle"/);
});
