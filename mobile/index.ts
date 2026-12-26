import "react-native-gesture-handler";
import { registerRootComponent } from "expo";

import "./src/lib/gpsNative";
import App from "./src/App";

// The demonstration screen of the components exists only in the test builds of the emulator and simulator workflows: in every
// other build this condition is false when the bundle is made, and demo/ is not in it (checked by __tests__/demoGate.test.ts).
registerRootComponent(process.env.EXPO_PUBLIC_TITAN_DEMO === "1" ? require("./demo/Gate").default : App);
