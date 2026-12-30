/* eslint-disable no-undef */
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@react-native-community/netinfo", () => require("@react-native-community/netinfo/jest/netinfo-mock.js"));
/* C2: the reference language is French; the suite runs on a French phone unless a test picks another language
   (setLocaleForTests from src/i18n). jest-expo's own mock would report an American phone. */
jest.mock("expo-localization", () => {
  const actual = jest.requireActual("expo-localization");
  const fr = { languageTag: "fr-FR", languageCode: "fr", languageScriptCode: "Latn", regionCode: "FR", languageRegionCode: "FR", currencyCode: "EUR", currencySymbol: "€", languageCurrencyCode: "EUR", languageCurrencySymbol: "€", decimalSeparator: ",", digitGroupingSeparator: " ", textDirection: "ltr", measurementSystem: "metric", temperatureUnit: "celsius" };
  return { ...actual, getLocales: () => [fr], getCalendars: () => [{ calendar: "gregory", timeZone: "Europe/Paris", uses24hourClock: true, firstWeekday: 2 }] };
});
/* E4.1 (V155-07): Jest needed --forceExit because React Query keeps a garbage-collection timer per query and mutation (gcTime,
   5 minutes by default, @tanstack/query-core removable.ts scheduleGc): the suite was over but those real timers held the process
   for up to 5 minutes. They are left unreferenced here, in tests only: they still fire if the process lives, they no longer keep it
   alive. The global setTimeout is read at each call, so a test's fake timers still drive them. */
{
  const { timeoutManager } = require("@tanstack/react-query");
  const unref = (t) => { if (t && typeof t.unref === "function") t.unref(); return t; };
  timeoutManager.setTimeoutProvider({
    setTimeout: (cb, ms) => unref(globalThis.setTimeout(cb, ms)),
    clearTimeout: (t) => globalThis.clearTimeout(t),
    setInterval: (cb, ms) => unref(globalThis.setInterval(cb, ms)),
    clearInterval: (t) => globalThis.clearInterval(t),
  });
}
/* L2: on an iPhone a sheet waits for the end of the one before it (src/ui/modalTurn.ts). The mocked Modal has no closing animation and
   announces nothing: nothing waits in the suite. __tests__/sheetTurn.test.tsx puts the real time back and proves the wait. */
require("./src/ui/modalTurn").timing.closingMs = 0;
/* The web view of the village (the only one, src/screens/village/Jeu.tsx) is native: here, an empty view that keeps its properties and what is
   injected into it, so that a test can answer in the place of the game. */
jest.mock("react-native-webview", () => {
  const { createElement, forwardRef, useImperativeHandle } = require("react"), { View } = require("react-native");
  const injecte = [];
  return { injecte, WebView: forwardRef(function WebView(props, ref) { useImperativeHandle(ref, () => ({ injectJavaScript: (code) => { injecte.push(code); } })); return createElement(View, props); }) };
});
