// E4.1 (REPO-TODO-02): text written by other members (names, messages, descriptions, notes, titles of Moments and challenges) never
// reaches an HTML template unescaped. Static guard over js/ (vendored code excluded): inside a template literal that builds markup,
// an interpolation that reads one of these fields directly must go through esc()/escapeHtml(). The CSP (script-src 'self', no
// 'unsafe-inline') is the second line of defence; this test keeps the first one.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const ROOT = new URL("..", import.meta.url).pathname;
const files = execFileSync("git", ["ls-files", "js"], { cwd: ROOT, encoding: "utf8" }).split("\n").filter((f) => f.endsWith(".js") && !f.includes("/vendor/"));
// Fields that hold free text typed by a member (the account itself or another one).
const FIELD = /\.(username|display_name|full_name|sender_name|author_name|athlete_name|coach_name|partner_name|member_name|guild_name|club_name|content|message_body|bio|description|comment)\b/;
const SAFE = /^(esc|escape|escHtml|escapeHtml|E|attr|text)\(/;

test("member-written text is escaped wherever markup is built", () => {
  const bad = [];
  for (const f of files) {
    readFileSync(`${ROOT}${f}`, "utf8").split("\n").forEach((line, i) => {
      if (!line.includes("`") || !/<[a-z]/i.test(line)) return;
      for (const m of line.matchAll(/\$\{([^{}]+)\}/g)) {
        const e = m[1].trim();
        if (FIELD.test(e) && !SAFE.test(e) && /^[\w$.?[\]]+$/.test(e)) bad.push(`${f}:${i + 1}: \${${e}}`);
      }
    });
  }
  assert.deepEqual(bad, []);
});

test("the content security policy forbids inline scripts", () => {
  const csp = readFileSync(`${ROOT}netlify.toml`, "utf8").match(/Content-Security-Policy = "([^"]+)"/)[1];
  const script = csp.split(";").map((s) => s.trim()).find((s) => s.startsWith("script-src"));
  assert.ok(script && !/unsafe-inline|unsafe-eval|unsafe-hashes/.test(script), script);
});
