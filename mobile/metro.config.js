// Default Expo Metro config. With TITAN_PREVIEW=1 (web preview only, never the Android build),
// the data, auth and Supabase layers are swapped for local fixtures so screens can be inspected visually.
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
// The data of the village game (assets/village/donnees.bin).
config.resolver.assetExts = [...config.resolver.assetExts, "bin"];

if (process.env.TITAN_PREVIEW === "1") {
  // The invented journals shared with the tests of the site (preview/fixtures.ts).
  config.watchFolders = [...(config.watchFolders || []), path.resolve(__dirname, "../tests/fixtures")];
  const swaps = {
    "src/App": "preview/PreviewApp.tsx",
    "src/data/hooks": "preview/mocks/hooks.ts",
    "src/data/auth": "preview/mocks/auth.tsx",
    "src/data/journey": "preview/mocks/journey.ts",
    "src/lib/supabase": "preview/mocks/supabase.ts",
    "src/lib/exportFile": "preview/mocks/exportFile.ts",
    "src/lib/gpsNative": "preview/mocks/gpsNative.ts",
    "src/screens/village/fichiers": "preview/mocks/village-fichiers.ts",
  };
  // Native-only SDKs cannot be bundled for the browser: the preview gets an inert stub instead.
  const nativeOnly = new Set(["react-native-google-mobile-ads", "expo-iap", "react-native-health-connect", "@maplibre/maplibre-react-native"]);
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    // The phone's files (F21): « Importer » reads the invented carnet of preview/carnet.ts.
    if (["expo-file-system/legacy", "expo-document-picker"].includes(moduleName) && context.originModulePath.endsWith("HistoryImportScreen.tsx")) return { type: "sourceFile", filePath: path.join(__dirname, "preview/mocks/fichiers.ts") };
    if (moduleName === "react-native-webview") return { type: "sourceFile", filePath: path.join(__dirname, "preview/mocks/webview.tsx") };
    if (nativeOnly.has(moduleName)) return { type: "sourceFile", filePath: path.join(__dirname, "preview/mocks/native-stub.js") };
    const resolved = context.resolveRequest(context, moduleName, platform);
    if (resolved.type !== "sourceFile") return resolved;
    const rel = path.relative(__dirname, resolved.filePath).split(path.sep).join("/").replace(/\.(tsx?|jsx?)$/, "");
    const swap = swaps[rel];
    const fromPreview = path.relative(__dirname, context.originModulePath).startsWith("preview");
    return swap && !fromPreview ? { type: "sourceFile", filePath: path.join(__dirname, swap) } : resolved;
  };
}

module.exports = config;
