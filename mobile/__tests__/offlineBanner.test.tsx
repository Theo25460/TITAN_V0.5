import { act, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { OfflineBanner, OfflineVoice } from "../src/components/OfflineBanner";
import * as queue from "../src/data/queue";
import * as network from "../src/lib/network";

/* AID-04 : hors ligne, l'application dit la même phrase que le site, à l'écran et au lecteur d'écran, avec et sans compte. */
let online = true;
let file = { owner: "owner-a" as string | null, items: [] as unknown[] };
beforeEach(() => {
  online = true;
  file = { owner: "owner-a", items: [] };
  jest.spyOn(network, "useOnline").mockImplementation(() => online);
  jest.spyOn(queue, "useQueue").mockImplementation(() => file as never);
});
afterEach(() => jest.restoreAllMocks());

test("one line: what will be sent, what waits, or what stays here without an account", () => {
  const said = () => {
    const view = render(<OfflineBanner />), text = screen.queryByTestId("offline-banner") ? screen.getByText(/Hors ligne/).props.children : null;
    view.unmount();
    return text;
  };
  expect(said()).toBeNull();
  online = false;
  expect(said()).toBe("Hors ligne, tes séances seront envoyées plus tard.");
  file = { owner: "owner-a", items: [{}, {}] };
  expect(said()).toBe("Hors ligne, 2 séances en attente");
  file = { owner: null, items: [] };
  expect(said()).toBe("Hors ligne, tes séances restent sur ce téléphone.");
});

test("the screen reader hears the network go and come back, once each, and nothing when the app opens", () => {
  const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
  const view = render(<OfflineVoice />), again = () => act(() => view.rerender(<OfflineVoice />));
  again();
  expect(announce).not.toHaveBeenCalled();
  online = false; again(); again();
  file = { owner: "owner-a", items: [{}] }; again();
  online = true; again(); again();
  expect(announce.mock.calls.map(([d]) => d)).toEqual(["Hors ligne, tes séances seront envoyées plus tard.", "De nouveau en ligne."]);
});
