/* N8 — se déconnecter coupe les avis de ce compte sur ce téléphone : la personne suivante n'en reçoit aucun, et un réseau lent ne retient personne. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, render, screen, waitFor } from "@testing-library/react-native";
import { Text } from "react-native";

const mockSession = { user: { id: "a" }, access_token: "token-a" }, mockOrdre: string[] = [];
const mockRpc = jest.fn(async (..._a: unknown[]): Promise<unknown> => true);
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: {
  getSession: async () => ({ data: { session: mockSession } }),
  signOut: async () => { mockOrdre.push("session"); return { error: null }; },
  onAuthStateChange: (cb: (e: string, s: unknown) => void) => { cb("INITIAL_SESSION", mockSession); return { data: { subscription: { unsubscribe: jest.fn() } } }; },
} } }));
jest.mock("../src/lib/googleAuth", () => ({ googleEnabled: () => false, googleOffered: () => false, createReturnWatch: () => ({ start: jest.fn(), foreground: jest.fn(), received: jest.fn(), pending: () => false }), watchAppState: () => () => undefined, watchReturns: () => () => undefined }));
jest.mock("../src/lib/network", () => ({ isOnline: () => true }));
jest.mock("../src/data/api", () => ({ fetchProfile: async (owner: string) => ({ id: owner }), createProfile: jest.fn(), ownerRpc: (...a: unknown[]) => { mockOrdre.push(String(a[1])); return mockRpc(...a); } }));
jest.mock("../src/data/queue", () => ({ loadQueue: async () => undefined }));
jest.mock("../src/data/logsCache", () => ({ readLogsCache: jest.fn(async () => null) }));
import { AuthProvider, useAuth } from "../src/data/auth";

let sortir: ReturnType<typeof useAuth>["signOut"];
function Sonde() { const a = useAuth(); sortir = a.signOut; return <Text testID="qui">{a.owner ?? a.status}</Text>; }
const inscrit = () => AsyncStorage.setItem("titan.avis-telephone.v1:a", JSON.stringify({ jeton: "ExponentPushToken[abc]", langue: "fr" }));
async function entrer() {
  render(<AuthProvider><Sonde /></AuthProvider>);
  await waitFor(() => expect(screen.getByTestId("qui").props.children).toBe("a"));
}
beforeEach(async () => { await AsyncStorage.clear(); mockOrdre.length = 0; mockRpc.mockClear(); });

test("le serveur oublie ce téléphone avant que la session se ferme", async () => {
  await inscrit(); await entrer();
  await act(async () => { await sortir(); });
  expect(mockRpc).toHaveBeenCalledWith("a", "titan_device_v1", { p_token: "ExponentPushToken[abc]", p_platform: null, p_lang: "fr" });
  expect(mockOrdre).toEqual(["titan_device_v1", "session"]);
  expect((await AsyncStorage.getAllKeys()).filter((k) => /avis-telephone/.test(k))).toEqual([]);
});
test("un serveur qui ne répond pas ne retient personne ; sans avis allumé, rien n'est demandé", async () => {
  await inscrit(); await entrer();
  mockRpc.mockImplementationOnce(() => new Promise(() => undefined));
  await act(async () => { await sortir(); });
  expect(mockOrdre).toEqual(["titan_device_v1", "session"]);
  mockOrdre.length = 0;
  await act(async () => { await sortir(); });
  expect(mockOrdre).toEqual(["session"]);
});
