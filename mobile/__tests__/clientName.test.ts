/* E3 (C3-P2-5): the app names its own platform in the x-titan-client header (server request logs). */
import { Platform } from "react-native";

test("an iPhone says ios-native, an Android phone android-native", () => {
  const load = (os: "ios" | "android") => {
    let name = "";
    jest.isolateModules(() => {
      Platform.OS = os;
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      name = require("../src/lib/supabase").CLIENT_NAME;
    });
    return name;
  };
  expect(load("ios")).toBe("ios-native");
  expect(load("android")).toBe("android-native");
  Platform.OS = "ios";
});
