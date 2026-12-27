// V2.1 / C1 (docs/IOS_ARCHITECTURE_C1.md) — iOS-only clean-up of what libraries declare by default but TITAN does not use.
// Android is never touched (only Info.plist and the entitlements file are modified). An App Store build must not request:
//   - `aps-environment` (push notifications): TITAN only schedules LOCAL notifications (reminders, rest timer, live session),
//     which need no push capability, no APNs key and no push entitlement in the provisioning profile. The one exception (N8): a build made
//     with TITAN_EXPO_PROJECT_ID, which receives the notices of the Cordée, keeps it, in production mode;
//   - the `fetch` background mode added by expo-task-manager: no background fetch task exists (the only task is the GPS one,
//     which uses the `location` mode decided by the owner, arbitration A3).
// Every other background mode (`location` included) is kept.
const { withEntitlementsPlist, withInfoPlist, withXcodeProject } = require("expo/config-plugins");

function cleanInfoPlist(plist) {
  if (Array.isArray(plist.UIBackgroundModes)) {
    const modes = plist.UIBackgroundModes.filter((m) => m !== "fetch");
    if (modes.length) plist.UIBackgroundModes = modes;
    else delete plist.UIBackgroundModes;
  }
  return plist;
}

const receivesPush = () => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(process.env.TITAN_EXPO_PROJECT_ID ?? "");
function cleanEntitlements(entitlements) {
  if (receivesPush()) entitlements["aps-environment"] = "production";
  else delete entitlements["aps-environment"];
  return entitlements;
}

/** C2: the Xcode project lists the app's three languages (Expo writes the .lproj files but leaves knownRegions at en/Base). */
function addKnownRegions(project, regions = ["fr", "en", "de"]) {
  const objects = project.hash.project.objects.PBXProject;
  for (const key of Object.keys(objects)) {
    const p = objects[key];
    if (!p || typeof p !== "object" || !Array.isArray(p.knownRegions)) continue;
    for (const r of regions) if (!p.knownRegions.includes(r)) p.knownRegions.push(r);
  }
  return project;
}

module.exports = function withIosHygiene(config) {
  config = withXcodeProject(config, (c) => ((c.modResults = addKnownRegions(c.modResults)), c));
  config = withInfoPlist(config, (c) => ((c.modResults = cleanInfoPlist(c.modResults)), c));
  return withEntitlementsPlist(config, (c) => ((c.modResults = cleanEntitlements(c.modResults)), c));
};
module.exports.cleanInfoPlist = cleanInfoPlist;
module.exports.cleanEntitlements = cleanEntitlements;
module.exports.addKnownRegions = addKnownRegions;
