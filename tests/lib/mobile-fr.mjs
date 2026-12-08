// C2 — the mobile app's texts moved into typed catalogues (mobile/src/i18n/messages/*.ts). Tests that check what the
// French app says read a mobile source through this helper: each t("key", …) / rich("key", …) call is replaced, in place,
// by the French catalogue value as a string literal ({placeholders} kept; plurals: the "other" form). No TypeScript
// toolchain needed: the catalogues are plain object literals.
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const msgDir = join(root, "mobile/src/i18n/messages");
let frCache;

/** Every French catalogue value, by key. */
export function frenchCatalogue() {
  if (frCache) return frCache;
  frCache = {};
  for (const f of readdirSync(msgDir).filter((n) => n.endsWith(".ts") && n !== "index.ts")) {
    const src = readFileSync(join(msgDir, f), "utf8").replace(/^import .*$/gm, "").replace(/export default/, "module.exports =");
    const module = { exports: {} };
    vm.runInNewContext(src, { module, defineMessages: (d) => d });
    Object.assign(frCache, module.exports.fr);
  }
  return frCache;
}

const text = (v) => (typeof v === "string" ? v : v?.other ?? "");

/** The source of a mobile file with each catalogue call replaced by its French text (a JSON string literal). */
export function readMobileFr(path) {
  const fr = frenchCatalogue();
  const src = readFileSync(join(root, path), "utf8");
  let out = "";
  let i = 0;
  const call = /\b(?:t|rich)\(\s*"([a-z][\w.-]*)"/g;
  for (let m; (m = call.exec(src)); ) {
    if (!(m[1] in fr)) continue;
    // Find the closing parenthesis of the call (strings and template literals skipped).
    let depth = 0, j = m.index + m[0].indexOf("(");
    for (; j < src.length; j++) {
      const c = src[j];
      if (c === '"' || c === "'" || c === "`") {
        for (j++; j < src.length && src[j] !== c; j++) if (src[j] === "\\") j++;
        continue;
      }
      if (c === "(") depth++;
      else if (c === ")" && --depth === 0) break;
    }
    out += src.slice(i, m.index) + JSON.stringify(text(fr[m[1]]));
    i = j + 1;
    call.lastIndex = i;
  }
  return out + src.slice(i);
}
