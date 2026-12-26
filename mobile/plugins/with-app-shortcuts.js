// TITAN — static Android app shortcuts (AUD-14): a long press on the launcher icon offers « Nouvelle séance », « Séances » and
// « Progrès ». Each opens an existing titan:// route handled by src/navigation/linking.ts; nothing new is exposed.
const fs = require("fs");
const path = require("path");
const { withAndroidManifest, withDangerousMod } = require("expo/config-plugins");

const SHORTCUTS = [
  { id: "seance", labels: { fr: ["Séance", "Nouvelle séance"], en: ["Session", "New session"], de: ["Einheit", "Neue Einheit"] }, url: "titan://seance" },
  { id: "journal", labels: { fr: ["Séances", "Mes séances"], en: ["Sessions", "My sessions"], de: ["Einheiten", "Meine Einheiten"] }, url: "titan://journal" },
  { id: "progres", labels: { fr: ["Progrès", "Mes progrès"], en: ["Progress", "My progress"], de: ["Fortschritt", "Mein Fortschritt"] }, url: "titan://progres" },
];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;").replace(/'/g, "\\'");

function shortcutsXml(pkg) {
  const items = SHORTCUTS.map((s) => `  <shortcut android:shortcutId="${s.id}" android:enabled="true" android:icon="@mipmap/ic_launcher" android:shortcutShortLabel="@string/titan_shortcut_${s.id}_short" android:shortcutLongLabel="@string/titan_shortcut_${s.id}_long">
    <intent android:action="android.intent.action.VIEW" android:data="${s.url}" android:targetPackage="${pkg}" android:targetClass="${pkg}.MainActivity" />
  </shortcut>`).join("\n");
  return `<?xml version="1.0" encoding="utf-8"?>\n<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">\n${items}\n</shortcuts>\n`;
}

function stringsXml(language = "fr") {
  const rows = SHORTCUTS.flatMap(({ id, labels }) => {
    const [short, long] = labels[language];
    return [
      `  <string name="titan_shortcut_${id}_short">${esc(short)}</string>`,
      `  <string name="titan_shortcut_${id}_long">${esc(long)}</string>`,
    ];
  });
  return `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n${rows.join("\n")}\n</resources>\n`;
}

/** Adds <meta-data android.app.shortcuts> to the launcher activity, once. */
function applyManifest(manifest) {
  const app = manifest.manifest.application?.[0];
  const activity = (app?.activity || []).find((a) => (a["intent-filter"] || []).some((f) => (f.category || []).some((c) => c.$["android:name"] === "android.intent.category.LAUNCHER")));
  if (!activity) throw new Error("with-app-shortcuts: launcher activity not found");
  activity["meta-data"] = activity["meta-data"] || [];
  if (!activity["meta-data"].some((m) => m.$["android:name"] === "android.app.shortcuts"))
    activity["meta-data"].push({ $: { "android:name": "android.app.shortcuts", "android:resource": "@xml/shortcuts" } });
  return manifest;
}

module.exports = function withAppShortcuts(config) {
  const pkg = config.android?.package;
  if (!pkg) throw new Error("with-app-shortcuts: android.package is required");
  config = withAndroidManifest(config, (c) => {
    c.modResults = applyManifest(c.modResults);
    return c;
  });
  return withDangerousMod(config, ["android", (c) => {
    const res = path.join(c.modRequest.platformProjectRoot, "app", "src", "main", "res");
    fs.mkdirSync(path.join(res, "xml"), { recursive: true });
    fs.writeFileSync(path.join(res, "xml", "shortcuts.xml"), shortcutsXml(pkg));
    for (const [language, directory] of Object.entries({ en: "values", fr: "values-fr", de: "values-de" })) {
      fs.mkdirSync(path.join(res, directory), { recursive: true });
      fs.writeFileSync(path.join(res, directory, "titan_shortcuts.xml"), stringsXml(language));
    }
    return c;
  }]);
};
module.exports.SHORTCUTS = SHORTCUTS;
module.exports.shortcutsXml = shortcutsXml;
module.exports.stringsXml = stringsXml;
module.exports.applyManifest = applyManifest;
