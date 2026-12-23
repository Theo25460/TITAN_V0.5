/* The demonstration screen (demo/) must never reach a published application: one door, index.ts, closed by a flag that only the test
   builds of the emulator and simulator workflows set. The two workflows also look inside the compiled bundles. */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.join(__dirname, "..");
const read = (f: string) => readFileSync(path.join(root, f), "utf8");
const files = (dir: string): string[] => readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));

it("only index.ts opens the demonstration, and only behind its flag", () => {
  expect(files("src").filter((f) => /\.tsx?$/.test(f) && /["'/]demo\//.test(read(f)))).toEqual([]);
  expect(read("index.ts")).toContain('process.env.EXPO_PUBLIC_TITAN_DEMO === "1" ? require("./demo/Gate").default : App');
  expect(read("index.ts").match(/demo\/Gate/g)).toHaveLength(1);
});

it("the flag is set only by the emulator and simulator test builds, never by a release", () => {
  const workflows = path.join(root, "../.github/workflows");
  const setting = readdirSync(workflows).filter((f) => /EXPO_PUBLIC_TITAN_DEMO/.test(readFileSync(path.join(workflows, f), "utf8")));
  expect(setting.sort()).toEqual(["android-native.yml", "ios-native.yml"]);
  const android = readFileSync(path.join(workflows, "android-native.yml"), "utf8");
  expect(android.indexOf("EXPO_PUBLIC_TITAN_DEMO")).toBeGreaterThan(android.indexOf('TITAN_E2E: "1"'));
  expect(android.match(/EXPO_PUBLIC_TITAN_DEMO/g)).toHaveLength(1);
  const ios = readFileSync(path.join(workflows, "ios-native.yml"), "utf8");
  expect(ios).toContain("EXPO_PUBLIC_TITAN_DEMO: ${{ matrix.target == 'simulator' && '1' || '' }}");
  expect(existing("eas.json") + read("app.config.ts")).not.toContain("TITAN_DEMO");
});
const existing = (f: string) => { try { return read(f); } catch { return ""; } };
