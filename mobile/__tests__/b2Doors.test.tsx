/* B2 lot Android — doors to the website (FF-06, FF-11, FF-12) and the functions one platform alone has (FF-14). */
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { DialogHost } from "../src/components/Dialog";
import { ToastProvider } from "../src/components/Toast";
import { FriendsScreen } from "../src/screens/community/FriendsScreen";
import { PrivacyScreen } from "../src/screens/settings/PrivacyScreen";
import { readFileSync } from "fs";
import { join } from "path";
import { COMMUNITY_RULES_URL, RECOURS_URL, siteUrl, WEB_FEATURES, webUrl } from "../src/lib/webHub";
import { LegalScreen } from "../src/screens/settings/LegalScreen";
import { WebHubScreen } from "../src/screens/settings/WebHubScreen";
import { Alone } from "../test-fixtures/stack";

const metrics = { frame: { x: 0, y: 0, width: 360, height: 740 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
/** The website paths the app claims (its intent filter): a door to the website must never use one, or Android sends it back here. */
const claimed = [...readFileSync(join(__dirname, "../app.config.ts"), "utf8").matchAll(/host: "titan-app\.fr", pathPrefix: "([^"]+)"/g)].map((m) => m[1]);
const isClaimed = (url: string) => { const u = new URL(url); return u.host === "titan-app.fr" && claimed.some((p) => u.pathname.startsWith(p)); };

jest.setTimeout(20000);
const mockRpc = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: jest.fn() }) }));
jest.mock("../src/data/hooks", () => {
  const { profile, social } = jest.requireActual("../test-fixtures/data");
  return {
    keys: { social: (o: string) => ["social", o], profile: (o: string) => ["profile", o] },
    useSocial: () => ({ data: social, refetch: jest.fn() }),
    useLogs: () => ({ active: [] }),
    useProfile: () => ({ data: profile, isLoading: false, error: null, refetch: jest.fn() }),
    useSavePrefs: () => ({ mutateAsync: jest.fn(), isPending: false }),
  };
});
mockRpc.mockImplementation(() => {
  const result = { data: null, error: null };
  return { setHeader: () => Promise.resolve(result), then: (yes: (v: unknown) => unknown, no?: (e: unknown) => unknown) => Promise.resolve(result).then(yes, no) };
});

function show(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  render(<QueryClientProvider client={client}><SafeAreaProvider initialMetrics={metrics}><ToastProvider>{ui}<DialogHost /></ToastProvider></SafeAreaProvider></QueryClientProvider>);
}

let open: jest.SpyInstance;
beforeEach(() => { open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined); });
afterEach(() => open.mockRestore());

test("FF-11: the export and analysis doors land on the section they name", () => {
  render(<SafeAreaProvider initialMetrics={metrics}><WebHubScreen /></SafeAreaProvider>);
  fireEvent.press(screen.getByTestId("web-export"));
  expect(open).toHaveBeenLastCalledWith("https://titan-app.fr/profile#compte");
  fireEvent.press(screen.getByTestId("web-stats"));
  expect(open).toHaveBeenLastCalledWith("https://titan-app.fr/stats#analyses");
});

test("FF-06: « Communauté sur le site » opens the website's Communauté by an address the app does not claim", () => {
  expect(claimed).toEqual(expect.arrayContaining(["/social", "/defi"]));
  render(<SafeAreaProvider initialMetrics={metrics}><WebHubScreen /></SafeAreaProvider>);
  // The votes and the ideas moved to the Help centre (L7): aide.test.tsx opens them from the Aide.
  expect(screen.getByText(/Créer un club, proposer un rendez-vous, résultats des défis par lien/)).toBeTruthy();
  fireEvent.press(screen.getByTestId("web-communaute"));
  const url = open.mock.calls.at(-1)![0] as string;
  expect(url).toBe("https://titan-app.fr/chat");
  expect(isClaimed(url)).toBe(false);
  // The factions and the distinctions moved to the notebook of the Aventure (L5): their door follows them.
  expect(screen.getByText("Factions et Distinctions")).toBeTruthy();
  fireEvent.press(screen.getByTestId("web-aventure"));
  expect(open).toHaveBeenLastCalledWith("https://titan-app.fr/adventure#carnet");
  // Every door of the hub stays on the website.
  for (const f of WEB_FEATURES) expect(isClaimed(webUrl(f.path))).toBe(false);
  // The same rule for any website page opened from the app: /social is opened by its other address, the anchor kept.
  expect(siteUrl("/social#factions")).toBe("https://titan-app.fr/chat#factions");
  expect(siteUrl("/social.html?x=1")).toBe("https://titan-app.fr/chat?x=1");
  expect(siteUrl("/recours")).toBe("https://titan-app.fr/recours");
  expect(siteUrl("/socialisation")).toBe("https://titan-app.fr/socialisation");
  expect(isClaimed(RECOURS_URL)).toBe(false);
  expect(isClaimed(COMMUNITY_RULES_URL)).toBe(false);
});

test("FF-12: the community rules are one tap from the legal screen", () => {
  render(<SafeAreaProvider initialMetrics={metrics}><LegalScreen /></SafeAreaProvider>);
  fireEvent.press(screen.getByTestId("legal-community-rules"));
  expect(open).toHaveBeenLastCalledWith("https://titan-app.fr/regles-communaute");
});

test("FF-12: the community rules are one tap from the privacy settings and from the options of Amis", async () => {
  show(<PrivacyScreen />);
  fireEvent.press(screen.getByTestId("privacy-community-rules"));
  expect(open).toHaveBeenLastCalledWith("https://titan-app.fr/regles-communaute");
  screen.unmount();
  show(<Alone screen={FriendsScreen} />);
  fireEvent.press(screen.getByTestId("friends-options"));
  fireEvent.press(await screen.findByTestId("community-rules"));
  expect(open).toHaveBeenLastCalledWith("https://titan-app.fr/regles-communaute");
});
