// E3 — the check of mobile/config/ios-admob.json (npm run ios:ads:check in mobile/): what tomorrow's identifiers must satisfy.
import assert from 'node:assert/strict';
import test from 'node:test';
import { checkIosAdmob } from '../mobile/scripts/ios-admob-check.mjs';

const UNITS = ['TITAN_iOS_Banner_Dashboard', 'TITAN_iOS_Banner_Statistics', 'TITAN_iOS_Native_Feed', 'TITAN_iOS_Native_Dashboard', 'TITAN_iOS_Rewarded_RPG'];
const valid = () => ({ appId: 'ca-app-pub-1234567890123456~1111111111', units: Object.fromEntries(UNITS.map((n, i) => [n, `ca-app-pub-1234567890123456/22222222${10 + i}`])), skAdNetworkIds: ['cstr6suwn9.skadnetwork'] });
const errors = c => checkIosAdmob(c).errors.join(' ');

test('a complete set of one publisher is accepted for a live build', () => {
    assert.deepEqual(checkIosAdmob(valid(), { live: true }).errors, []);
});
test('the Android app id, an Android unit and Google test ids are refused', () => {
    const a = valid(); a.appId = 'ca-app-pub-8126986266950187~1902494129';
    assert.match(errors(a), /Android app id/);
    const b = valid(); b.units.TITAN_iOS_Banner_Dashboard = 'ca-app-pub-8126986266950187/7318104775';
    assert.match(errors(b), /Android unit/);
    const c = valid(); c.units.TITAN_iOS_Native_Feed = 'ca-app-pub-3940256099942544/3986624511';
    assert.match(errors(c), /test units/);
});
test('a unit of another publisher, a repeated unit and malformed values are refused', () => {
    const a = valid(); a.units.TITAN_iOS_Rewarded_RPG = 'ca-app-pub-9999999999999999/3333333333';
    assert.match(errors(a), /another AdMob account/);
    const b = valid(); b.units.TITAN_iOS_Banner_Statistics = b.units.TITAN_iOS_Banner_Dashboard;
    assert.match(errors(b), /repeats/);
    const c = valid(); c.units.TITAN_iOS_Native_Dashboard = 'pub-123'; c.skAdNetworkIds = ['nope'];
    assert.match(errors(c), /not an ad unit id/);
    assert.match(errors(c), /SKAdNetwork/);
    const d = valid(); d.units.TITAN_iOS_Extra = 'ca-app-pub-1234567890123456/4444444444';
    assert.match(errors(d), /unknown unit name/);
});
test('an empty file is fine until a live build is asked for', () => {
    assert.deepEqual(checkIosAdmob({ appId: '', units: {} }).errors, []);
    assert.match(checkIosAdmob({ appId: '', units: {} }, { live: true }).errors.join(), /a live build needs/);
});
