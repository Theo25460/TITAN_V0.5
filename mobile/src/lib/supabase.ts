import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";
import { serveurCalme } from "./calme";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config";
import { secureSessionStorage } from "./secureStorage";

/** How the app names itself to the server (request logs only: no server rule reads it). E3: the iPhone app no longer says "android". */
export const CLIENT_NAME = Platform.OS === "ios" ? "ios-native" : "android-native";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: secureSessionStorage,
    storageKey: "titan-auth",
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  global: { headers: { "x-titan-client": CLIENT_NAME }, fetch: serveurCalme.fetch },
});

// Refresh tokens only while the app is in the foreground (recommended for mobile clients).
AppState.addEventListener("change", (state) => {
  if (state === "active") supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
