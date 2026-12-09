#!/usr/bin/env node
/* E3 — checks mobile/config/ios-admob.json, the one place where the owner puts TITAN's iPhone AdMob identifiers.
   Usage: npm run ios:ads:check            (reports; exit 1 on a malformed, foreign or duplicated value)
          npm run ios:ads:check -- --live  (also exit 1 unless every value a live build needs is present)
   It never guesses and never contacts AdMob: it only tells whether the values typed are usable, and prints the two server variables
   that must match them. Nothing here is a secret: ad identifiers ship inside the app. */
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";

const FILE = new URL("../config/ios-admob.json", import.meta.url);
const NAMES = ["TITAN_iOS_Banner_Dashboard", "TITAN_iOS_Banner_Statistics", "TITAN_iOS_Native_Feed", "TITAN_iOS_Native_Dashboard", "TITAN_iOS_Rewarded_RPG"];
const APP = /^ca-app-pub-(\d{16})~\d{10}$/;
const UNIT = /^ca-app-pub-(\d{16})\/\d{10}$/;
const SKAD = /^[a-z0-9]{6,20}\.skadnetwork$/;
// Never valid on iPhone: Google's sample ids and TITAN's Android identifiers (mobile/src/ads/adIds.ts, app.config.ts).
const GOOGLE_PUBLISHER = "3940256099942544";
const ANDROID = new Set(["ca-app-pub-8126986266950187~1902494129"]);
for (const m of readFileSync(new URL("../src/ads/adIds.ts", import.meta.url), "utf8").matchAll(/ca-app-pub-\d{16}[/~]\d{10}/g)) ANDROID.add(m[0]);

export function checkIosAdmob(config, { live = false } = {}) {
  const errors = [];
  const missing = [];
  const app = String(config?.appId ?? "").trim();
  let publisher = null;
  if (!app) missing.push("appId");
  else {
    const m = APP.exec(app);
    if (!m) errors.push(`appId « ${app} » is not an AdMob app id (ca-app-pub-<16 digits>~<10 digits>).`);
    else if (ANDROID.has(app)) errors.push("appId is the Android app id: create the iOS app in AdMob and use its own id.");
    else if (m[1] === GOOGLE_PUBLISHER) errors.push("appId is Google's sample id, not TITAN's.");
    else publisher = m[1];
  }
  const units = config?.units ?? {};
  const unknown = Object.keys(units).filter((k) => !NAMES.includes(k));
  if (unknown.length) errors.push(`unknown unit name(s): ${unknown.join(", ")} (expected exactly ${NAMES.join(", ")}).`);
  const seen = new Map();
  for (const name of NAMES) {
    const value = String(units[name] ?? "").trim();
    if (!value) { missing.push(name); continue; }
    const m = UNIT.exec(value);
    if (!m) { errors.push(`${name} « ${value} » is not an ad unit id (ca-app-pub-<16 digits>/<10 digits>).`); continue; }
    if (ANDROID.has(value)) errors.push(`${name} is an Android unit: iPhone units are created under the iOS app.`);
    if (m[1] === GOOGLE_PUBLISHER) errors.push(`${name} is one of Google's test units.`);
    if (publisher && m[1] !== publisher) errors.push(`${name} belongs to another AdMob account than appId (pub-${m[1]} ≠ pub-${publisher}).`);
    if (seen.has(value)) errors.push(`${name} repeats ${seen.get(value)}: each placement has its own unit.`);
    seen.set(value, name);
  }
  const skad = Array.isArray(config?.skAdNetworkIds) ? config.skAdNetworkIds : [];
  if (config?.skAdNetworkIds !== undefined && !Array.isArray(config.skAdNetworkIds)) errors.push("skAdNetworkIds must be a list.");
  for (const id of skad) if (!SKAD.test(String(id).trim().toLowerCase())) errors.push(`skAdNetworkIds: « ${id} » is not a SKAdNetwork identifier (xxxx.skadnetwork).`);
  if (live && missing.length) errors.push(`a live build needs: ${missing.join(", ")}.`);
  return { errors, missing, rewarded: String(units.TITAN_iOS_Rewarded_RPG ?? "").trim() || null, skad: skad.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const live = process.argv.includes("--live");
  let config;
  try { config = JSON.parse(readFileSync(FILE, "utf8")); } catch (e) { console.error(`config/ios-admob.json cannot be read: ${e.message}`); process.exit(1); }
  const r = checkIosAdmob(config, { live });
  for (const e of r.errors) console.error(`✗ ${e}`);
  if (r.missing.length) console.log(`… still empty: ${r.missing.join(", ")} (a live build requests nothing for an empty placement).`);
  console.log(`SKAdNetwork identifiers from the file: ${r.skad} (Google's own is always added).`);
  if (r.rewarded) console.log(`Server (Netlify, functions only): ADMOB_IOS_REWARDED_UNIT=${r.rewarded}, then ADMOB_SSV_ENABLED=true when the SSV callback is set in AdMob.`);
  if (r.errors.length) process.exit(1);
  console.log(live ? "✓ ready for a live build (EXPO_PUBLIC_TITAN_IOS_ADS=live)." : "✓ no malformed or foreign value.");
}
