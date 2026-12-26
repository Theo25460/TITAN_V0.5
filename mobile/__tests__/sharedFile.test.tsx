/* Mission R9: a watch file shared with TITAN from another application opens the session form, once, with its name and its size. */
import { act, render, waitFor } from "@testing-library/react-native";
import { NavigationContainerRefContext } from "@react-navigation/native";
import { AppState, Linking, Platform } from "react-native";
import config from "../app.config";
import { linking } from "../src/navigation/linking";

const mockShared = { list: [] as object[], resolved: [] as object[], cleared: 0 };
jest.mock("expo-sharing", () => ({
  getSharedPayloads: () => mockShared.list,
  getResolvedSharedPayloadsAsync: async () => mockShared.resolved,
  clearSharedPayloads: () => { mockShared.cleared += 1; mockShared.list = []; mockShared.resolved = []; },
}));
const mockMoves: { from: string; to: string }[] = [];
jest.mock("expo-file-system/legacy", () => ({
  cacheDirectory: "file:///cache/",
  makeDirectoryAsync: jest.fn(async () => undefined),
  moveAsync: jest.fn(async (m: { from: string; to: string }) => { mockMoves.push(m); }),
  getInfoAsync: jest.fn(async () => ({ exists: true, size: 4321 })),
}));
let mockLogs: { sport: string }[] = [];
jest.mock("../src/data/hooks", () => ({ useLogs: () => ({ active: mockLogs }), usePrefs: () => ({ favoriteSports: [] }) }));
const mockToast = jest.fn();
jest.mock("../src/components/Toast", () => ({ useToast: () => mockToast }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SharedFileGate } = require("../src/components/SharedFileGate");
/* eslint-enable @typescript-eslint/no-require-imports */

const share = (name = "sortie.fit") => { mockShared.list = [{ value: "content://x" }]; mockShared.resolved = [{ contentUri: "file:/cache/expo-sharing/1/" + name, originalName: name }]; };
let route: { name: string; params?: object } | undefined = { name: "QG" };
let onState: (() => void) | undefined;
const container = { isReady: () => true, getCurrentRoute: () => route, navigate: jest.fn(), addListener: (_: string, f: () => void) => { onState = f; return () => { onState = undefined; }; } };
const gate = () => render(<NavigationContainerRefContext.Provider value={container as never}><SharedFileGate /></NavigationContainerRefContext.Provider>);
const original = Platform.OS;
beforeEach(() => { Platform.OS = "android"; route = { name: "QG" }; mockLogs = []; mockMoves.length = 0; Object.assign(mockShared, { list: [], resolved: [], cleared: 0 }); container.navigate.mockClear(); mockToast.mockClear(); });
afterEach(() => { Platform.OS = original; });

test("a shared file opens the form with a copy TITAN deletes itself, and is given once", async () => {
  share();
  gate();
  await waitFor(() => expect(container.navigate).toHaveBeenCalledTimes(1));
  const [screen, params] = container.navigate.mock.calls[0];
  expect(screen).toBe("SessionForm");
  expect(params).toEqual({ sport: "running", importGpx: true, file: { uri: expect.stringMatching(/^file:\/\/\/cache\/DocumentPicker\/partage-/), name: "sortie.fit", size: 4321 } });
  expect(mockMoves[0].from).toBe("file:///cache/expo-sharing/1/sortie.fit");
  expect(mockShared.cleared).toBe(1);
  await act(async () => { onState?.(); });
  expect(container.navigate).toHaveBeenCalledTimes(1);
});

test("shared while a form is open: its sport and its settings stay", async () => {
  route = { name: "SessionForm", params: { sport: "trail", mode: "done" } };
  share("sortie.gpx");
  gate();
  await waitFor(() => expect(container.navigate).toHaveBeenCalledWith("SessionForm", expect.objectContaining({ sport: "trail", mode: "done", importGpx: true, file: expect.objectContaining({ name: "sortie.gpx" }) })));
});

test("shared while TITAN is open or in the background: it is read when TITAN comes back, or at once", async () => {
  // The listeners React Native's own test set-up keeps.
  const last = (f: unknown) => (f as jest.Mock).mock.calls.at(-1)![1] as (x: unknown) => void;
  const links = jest.spyOn(Linking, "addEventListener").mockImplementation((() => ({ remove: () => undefined })) as never);
  gate();
  linking.subscribe!(() => { throw new Error("un partage n'est pas une adresse"); });
  await act(async () => { last(AppState.addEventListener)("active"); });
  expect(container.navigate).not.toHaveBeenCalled();
  share();
  await act(async () => { last(AppState.addEventListener)("active"); });
  await waitFor(() => expect(container.navigate).toHaveBeenCalledTimes(1));
  share("autre.tcx");
  await act(async () => { last(links)({ url: "titan://expo-sharing" }); });
  await waitFor(() => expect(container.navigate).toHaveBeenCalledTimes(2));
});

test("during the first visit the file waits; nothing readable is said; an iPhone looks at nothing", async () => {
  route = { name: "Onboarding" };
  share();
  const first = gate();
  await act(async () => { await Promise.resolve(); });
  expect(container.navigate).not.toHaveBeenCalled();
  route = { name: "QG" };
  await act(async () => { onState?.(); });
  await waitFor(() => expect(container.navigate).toHaveBeenCalledTimes(1));
  mockShared.list = [{ value: "texte" }];
  await act(async () => { onState?.(); });
  await waitFor(() => expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ kind: "warn" })));
  expect(mockShared.cleared).toBe(2);
  first.unmount();
  container.navigate.mockClear();
  Platform.OS = "ios";
  share();
  gate();
  await act(async () => { await Promise.resolve(); });
  expect(container.navigate).not.toHaveBeenCalled();
});

test("the address of a share is not a screen", async () => {
  jest.spyOn(Linking, "getInitialURL").mockResolvedValueOnce("titan://expo-sharing");
  expect(await linking.getInitialURL!()).toBeNull();
});

test("Android offers TITAN for the types watch files travel under, one file at a time; an iPhone build declares nothing", () => {
  const plugin = config.plugins!.find((p) => Array.isArray(p) && p[0] === "expo-sharing") as [string, { ios: { enabled: boolean }; android: { enabled: boolean; singleShareMimeTypes: string[]; multipleShareMimeTypes?: string[] } }];
  expect(plugin[1].ios.enabled).toBe(false);
  expect(plugin[1].android).toEqual({ enabled: true, singleShareMimeTypes: expect.arrayContaining(["application/gpx+xml", "application/octet-stream"]) });
  expect(plugin[1].android.singleShareMimeTypes).not.toContain("*/*");
});
