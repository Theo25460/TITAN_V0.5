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
