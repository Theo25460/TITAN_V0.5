// V2.1 / C1 (docs/IOS_ARCHITECTURE_C1.md) — iOS-only clean-up of what libraries declare by default but TITAN does not use.
// Android is never touched (only Info.plist and the entitlements file are modified). An App Store build must not request:
//   - `aps-environment` (push notifications): TITAN only schedules LOCAL notifications (reminders, rest timer, live session),
//     which need no push capability, no APNs key and no push entitlement in the provisioning profile;
//   - the `fetch` background mode added by expo-task-manager: no background fetch task exists (the only task is the GPS one,
//     and background location stays off until the owner decides it, see arbitration A3).
// Every other background mode (e.g. `location`, if it is switched on later) is kept.
const { withEntitlementsPlist, withInfoPlist } = require("expo/config-plugins");

function cleanInfoPlist(plist) {
  if (Array.isArray(plist.UIBackgroundModes)) {
    const modes = plist.UIBackgroundModes.filter((m) => m !== "fetch");
    if (modes.length) plist.UIBackgroundModes = modes;
    else delete plist.UIBackgroundModes;
  }
  return plist;
}

function cleanEntitlements(entitlements) {
  delete entitlements["aps-environment"];
  return entitlements;
}

module.exports = function withIosHygiene(config) {
  config = withInfoPlist(config, (c) => ((c.modResults = cleanInfoPlist(c.modResults)), c));
  return withEntitlementsPlist(config, (c) => ((c.modResults = cleanEntitlements(c.modResults)), c));
};
module.exports.cleanInfoPlist = cleanInfoPlist;
module.exports.cleanEntitlements = cleanEntitlements;
