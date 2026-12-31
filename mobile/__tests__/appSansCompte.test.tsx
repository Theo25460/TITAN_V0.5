/* The whole application, as a person without an account opens it: everything App.tsx mounts beside the navigator is outside its error boundary,
   so one piece that needs an account closes the application at once. Only the account service answers here: nobody is signed in. */
import { render, screen } from "@testing-library/react-native";
import "react-native-gesture-handler/jestSetup";

jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
jest.mock("../src/navigation/linking", () => ({ linking: undefined }));
jest.mock("../src/lib/supabase", () => ({ supabase: {
  auth: {
    onAuthStateChange: (cb: (event: string, session: null) => void) => { cb("INITIAL_SESSION", null); return { data: { subscription: { unsubscribe: () => {} } } }; },
    getSession: async () => ({ data: { session: null }, error: null }),
  },
} }));
import App from "../src/App";

test("without an account, the application opens and stays open", async () => {
  render(<App />);
  expect(await screen.findByTestId("welcome-title", undefined, { timeout: 4000 })).toBeTruthy();
  expect(screen.getByTestId("welcome-login")).toBeTruthy();
});
