// Playwright: the project's own copy if installed, otherwise the copy pre-installed on the machine.
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
let pw;
try { pw = await import("playwright"); } catch {
  const root = execSync("npm root -g").toString().trim();
  pw = createRequire(root + "/")("playwright");
}
export const chromium = pw.chromium;
export const executablePath = existsSync("/opt/pw-browsers/chromium") ? undefined : undefined;
