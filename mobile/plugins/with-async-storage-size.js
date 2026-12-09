// TITAN — E4.1, DATA-03 (E2 Android, P1). On Android, AsyncStorage 2.x keeps every key in one SQLite file whose size is capped at
// 6 MiB unless the Gradle property AsyncStorage_db_size_in_MB says otherwise (node_modules/@react-native-async-storage/async-storage/
// android/config.gradle, getDatabaseSize). A 10 000-session journal copy is about 18 MB of JSON: at 6 MiB the save failed with
// SQLITE_FULL and left no room for drafts or the offline queue (docs/v2/e-final/e2/data/RESULTS.md, quota-check 6 → code 1, 32 → 0).
// 32 MiB holds that journal with room to spare; src/data/logsCache.ts still frees the recoverable copies first if the disk is full.
const { withGradleProperties } = require("expo/config-plugins");

const DB_SIZE_MB = 32;
const KEY = "AsyncStorage_db_size_in_MB";

/** Sets the property once (an older value is replaced). */
function applyGradleProperties(properties) {
  const rest = properties.filter((p) => !(p.type === "property" && p.key === KEY));
  return [...rest, { type: "property", key: KEY, value: String(DB_SIZE_MB) }];
}

module.exports = function withAsyncStorageSize(config) {
  return withGradleProperties(config, (c) => {
    c.modResults = applyGradleProperties(c.modResults);
    return c;
  });
};
module.exports.applyGradleProperties = applyGradleProperties;
module.exports.DB_SIZE_MB = DB_SIZE_MB;
