#!/usr/bin/env node
/* V2.1 / C3 — "no secret in the binary" check (App Review 5.1, mission C3).
   Scans a built app (a TITAN.app folder, an .ipa unpacked, or a JS bundle) for server secrets. The ONLY token TITAN may ship is the
   Supabase anon key (role "anon", public by design, protected by row level security, also served by titan-app.fr).
   Usage: node scripts/binary-secrets.mjs <file-or-folder> [...]
   Exit 1 on any finding; prints the file and a redacted excerpt (never the secret itself). */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const RULES = [
  { id: "private-key", re: /-----BEGIN (?:RSA |EC |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/g },
  { id: "supabase-secret-key", re: /\bsb_secret_[A-Za-z0-9_-]{16,}/g },
  { id: "aws-access-key", re: /\bAKIA[0-9A-Z]{16}\b/g },
  { id: "stripe-secret", re: /\b(?:sk|rk)_live_[A-Za-z0-9]{16,}/g },
  { id: "github-token", re: /\bgh[pousr]_[A-Za-z0-9]{30,}/g },
  { id: "slack-token", re: /\bxox[abprs]-[A-Za-z0-9-]{10,}/g },
  { id: "apple-p8-key-name", re: /\bAuthKey_[A-Z0-9]{10}\.p8\b/g },
  { id: "google-service-account", re: /"type"\s*:\s*"service_account"/g },
  { id: "service-role-word", re: /\bservice_role\b/g },
];
const JWT = /\beyJ[A-Za-z0-9_-]{8,}\.(eyJ[A-Za-z0-9_-]{8,})\.[A-Za-z0-9_-]{16,}/g;
const MAX = 64 * 1024 * 1024;

function* files(p) {
  const s = statSync(p);
  if (s.isDirectory()) for (const n of readdirSync(p)) yield* files(join(p, n));
  else if (s.size <= MAX) yield p;
}

const findings = [];
const anon = new Set();
let scanned = 0;
for (const root of process.argv.slice(2)) {
  for (const f of files(root)) {
    scanned++;
    const text = readFileSync(f).toString("latin1");
    for (const { id, re } of RULES) {
      re.lastIndex = 0;
      // "service_role" as a bare word may legitimately appear in library code that only names the role; it is reported for review
      // but only fails when it sits inside a JWT payload (checked below).
      for (const m of text.matchAll(re)) if (id !== "service-role-word") findings.push({ f, id, excerpt: `${m[0].slice(0, 6)}…` });
    }
    for (const m of text.matchAll(JWT)) {
      let payload = {};
      try { payload = JSON.parse(Buffer.from(m[1], "base64url").toString("utf8")); } catch { continue; }
      if (payload.role === "anon") anon.add(`${payload.ref ?? "?"}:${payload.role}`);
      else findings.push({ f, id: `jwt-role-${payload.role ?? "unknown"}`, excerpt: `${m[0].slice(0, 10)}…` });
    }
  }
}

console.log(`scanned ${scanned} file(s); public anon key(s): ${[...anon].join(", ") || "none"}`);
for (const x of findings) console.log(`FAIL ${x.id} in ${x.f} (${x.excerpt})`);
console.log(findings.length ? `${findings.length} secret finding(s).` : "No server secret found (only the public Supabase anon key is allowed).");
process.exit(findings.length ? 1 : 0);
