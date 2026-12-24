/* « Toutes les fonctions » on Android and iOS: the directory of every function, found with the player's own words. Its screen and its link
   stay until the last lot; no tab and no row of Accueil opens it any more (L1). */
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

const mockNavigate = jest.fn();
jest.mock("../src/data/auth", () => ({ useOwner: () => "a", useAuth: () => ({ owner: "a", status: "signedIn" }) }));
jest.mock("../src/data/flags", () => ({ ...jest.requireActual("../src/data/flags"), useServerFlag: () => false, useServerFlags: () => () => false }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: mockNavigate }) }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { FonctionsScreen } = require("../src/screens/settings/FonctionsScreen");
/* eslint-enable @typescript-eslint/no-require-imports */
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };

test("Toutes les fonctions: a synonym finds the function and opens its native screen; an unknown word says so", () => {
  const view = render(<SafeAreaProvider initialMetrics={metrics}><FonctionsScreen /></SafeAreaProvider>);
  fireEvent.changeText(screen.getByTestId("fonctions-search"), "boutique");
  fireEvent.press(screen.getByTestId("fonction-atelier"));
  expect(mockNavigate).toHaveBeenLastCalledWith("Atelier", undefined);
  fireEvent.changeText(screen.getByTestId("fonctions-search"), "stats");
  fireEvent.press(screen.getByTestId("fonction-progres"));
  expect(mockNavigate).toHaveBeenLastCalledWith("Tabs", { screen: "Progress", params: { tab: "stats" } });
  fireEvent.changeText(screen.getByTestId("fonctions-search"), "xyzzy");
  expect(screen.getByTestId("fonctions-empty")).toBeTruthy();
  // The website-only page is not offered on the phone; a function behind a closed flag is not listed.
  fireEvent.changeText(screen.getByTestId("fonctions-search"), "");
  expect(screen.queryByTestId("fonction-recours")).toBeNull();
  expect(screen.queryByTestId("fonction-live")).toBeNull();
  expect(screen.getByTestId("fonction-sortie")).toBeTruthy();
  view.unmount();
});
