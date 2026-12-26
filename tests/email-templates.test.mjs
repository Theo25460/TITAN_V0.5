// E1 — the account e-mails (supabase/templates) stay one system, keep the variables the sign-in service needs, and link where the site answers.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build, TEMPLATES, C, PAIRS, SITE, SUPPORT } from "../tools/build-email-templates.mjs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const files = build();
// Variables the sign-in service fills in, per template (Supabase "Email Templates" documentation, read on 08/12/2026).
const ALLOWED = {
  confirmation: ["ConfirmationURL", "Token", "TokenHash", "SiteURL", "Email", "Data", "RedirectTo"],
  recovery: ["ConfirmationURL", "Token", "TokenHash", "SiteURL", "Email", "Data", "RedirectTo"],
  email_change: ["ConfirmationURL", "Token", "TokenHash", "SiteURL", "Email", "NewEmail", "Data", "RedirectTo"],
  password_changed_notification: ["Email", "Data"],
  email_changed_notification: ["Email", "OldEmail", "Data"],
};
const variablesOf = (html) => [...new Set([...html.matchAll(/\{\{\s*\.(\w+)[^}]*\}\}/g)].map((m) => m[1]))].sort();

test("the files on disk are what the generator builds", () => {
  for (const [name, text] of files) assert.equal(read("supabase/templates/" + name), text, `${name}: run node tools/build-email-templates.mjs`);
  assert.deepEqual(Object.keys(ALLOWED).sort(), TEMPLATES.map((t) => t.key).sort());
});

test("each e-mail uses only the variables its template receives, and the ones it declares", () => {
  for (const t of TEMPLATES) {
    const html = files.get(`${t.key}.html`), used = variablesOf(html);
    for (const v of used) assert.ok(ALLOWED[t.key].includes(v), `${t.key}: {{ .${v} }} is not filled in for this template`);
    assert.deepEqual(used, [...t.variables].sort(), `${t.key}: declared variables`);
    assert.equal((html.match(/\{\{/g) || []).length, (html.match(/\}\}/g) || []).length, `${t.key}: balanced braces`);
    assert.doesNotMatch(html, /\{\{[^.}]*\}\}|\{\{\s*\.\w+\s*\|/, `${t.key}: plain variables only`);
  }
});

test("links: the change-of-address link is untouched, the confirmation and new-password links open a page that waits for a press", () => {
  for (const key of ["email_change"]) {
    const html = files.get(`${key}.html`);
    assert.match(html, /<a href="\{\{ \.ConfirmationURL \}\}" class="email-button"/, key);
    assert.match(html, />\{\{ \.ConfirmationURL \}\}<\/a>/, `${key}: the address is printed under the button`);
  }
  // R8 : le lien de confirmation marche sur tout appareil, et n'est consommé qu'au toucher.
  const confirmation = files.get("confirmation.html"), confirm = `${SITE}/onboarding?token_hash={{ .TokenHash }}&amp;type=email`;
  assert.ok(confirmation.includes(`<a href="${confirm}" class="email-button"`));
  assert.ok(confirmation.includes(`>${confirm}</a>`), "the address is printed under the button");
  assert.doesNotMatch(confirmation, /ConfirmationURL/, "a link that only works in the browser of the sign-up loses the person");
  const arrivee = read("js/app/onboarding.js");
  assert.match(arrivee, /q\.get\("token_hash"\)/);
  assert.match(arrivee, /\["email", "signup", "email_change"\]\.includes\(type\)/);
  assert.match(arrivee, /verifyOtp\(\{ token_hash: jeton\.token, type: jeton\.type \}\)/);
  const recovery = files.get("recovery.html");
  const link = `${SITE}/update-password?token_hash={{ .TokenHash }}&amp;type=recovery`;
  assert.ok(recovery.includes(`<a href="${link}" class="email-button"`));
  assert.ok(recovery.includes(`>${link}</a>`), "the address is printed under the button");
  assert.doesNotMatch(recovery, /ConfirmationURL/, "a link that signs in on arrival is used up by mail scanners");
  // The page and the request agree with the link: same path, same parameter names, and a real token passes the page's own check.
  const page = read("js/app/update-password.js"), request = read("js/app/auth.js");
  assert.match(page, /q\.get\("token_hash"\)/);
  assert.match(page, /q\.get\("type"\) === "recovery"/);
  assert.match(page, /verifyOtp\(\{ token_hash: pending, type: "recovery" \}\)/);
  const pattern = new RegExp(page.match(/\/(\^\[\\w-\]\{16,256\}\$)\//)[1]);
  assert.ok(pattern.test("4c1eadb03ab77a45229fbe5d017caa0d97ae3c91032cc5011b356474".replace(/./g, "a")), "56 hexadecimal characters, the length of the tokens received on 08/12/2026");
  assert.match(request, /resetPasswordForEmail\(email, \{ redirectTo: `\$\{SITE\}\/update-password` \}\)/);
  for (const key of ["password_changed_notification", "email_changed_notification"]) assert.doesNotMatch(files.get(`${key}.html`), /email-button"/, `${key} is a notice`);
});

test("content: French, one shared layout, a way to reach support, nothing that tracks or runs", () => {
  const shells = new Set();
  for (const t of TEMPLATES) {
    const html = files.get(`${t.key}.html`);
    assert.match(html, /^<!DOCTYPE html>\n<html lang="fr"/, t.key);
    assert.ok(Buffer.byteLength(html) < 100_000, `${t.key}: Gmail cuts an e-mail above 102 KB`);
    assert.doesNotMatch(html, /<script|<link|<iframe|<form|@import|url\(|javascript:|\son\w+="/i, `${t.key}: no script, external style or form`);
    const images = [...html.matchAll(/<img[^>]*>/g)].map((m) => m[0]);
    assert.equal(images.length, 1, `${t.key}: the logo is the only image (no tracking pixel)`);
    assert.match(images[0], /src="https:\/\/titan-app\.fr\/[^"]+"[^>]* alt="TITAN" width="66" height="66"/, `${t.key}: logo with a text alternative and a size`);
    for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
      assert.ok(href.startsWith(SITE + "/") || href === `mailto:${SUPPORT}` || href === "{{ .ConfirmationURL }}", `${t.key}: link ${href}`);
    }
    assert.ok(html.includes(`mailto:${SUPPORT}`), `${t.key}: support address`);
    assert.match(html, /<div style="display:none;[^"]*">[^<]{30,140}<\/div>/, `${t.key}: preheader`);
    assert.match(html, /<title>[^<]+ · TITAN<\/title>/, t.key);
    assert.equal((html.match(/<h1 /g) || []).length, 1, `${t.key}: one title`);
    assert.doesNotMatch(html.replaceAll("/update-password", ""), /TITAN OS|Agent,|Protocole|Reset|password|Your |click here/i, `${t.key}: no role-play, no English default text`);
    assert.doesNotMatch(html, /utm_|[?&]ref=|pixel|track/i, `${t.key}: no advertising tracking in a security e-mail`);
    assert.match(t.subject, /TITAN/, `${t.key}: the subject names TITAN`);
    assert.doesNotMatch(t.subject, /Reset|Password|Confirm your/i, `${t.key}: French subject`);
    assert.ok(t.subject.length <= 60, `${t.key}: subject short enough for a phone`);
    shells.add(html.replace(/<title>[\s\S]*?<\/title>/, "").replace(/<div style="display:none[\s\S]*?<\/div>/, "").replace(/<tr>\s*<td style="height:3px[\s\S]*<td class="email-pad" style="padding:25px 36px 0;">\s*<p[^>]*>[\s\S]*?<\/p>/, ""));
  }
  assert.equal(shells.size, 1, "header and footer are identical in every e-mail");
  const manifest = JSON.parse(files.get("manifest.json"));
  assert.deepEqual(manifest.templates.map((t) => [t.subjectField, t.contentField]), TEMPLATES.map((t) => [`mailer_subjects_${t.key}`, `mailer_templates_${t.key}_content`]));
  assert.equal(new Set(manifest.templates.map((t) => t.subject)).size, TEMPLATES.length);
  assert.equal(manifest.sender.address, read("js/config.js").match(/authSenderEmail: "([^"]+)"/)[1], "the sender shown on the sign-in page is the sender of the e-mails");
});

test("every text colour has enough contrast on the background it sits on", () => {
  const lum = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const [text, background] of PAIRS) {
    const [a, b] = [lum(C[text]), lum(C[background])].sort((x, y) => y - x);
    const ratio = (a + 0.05) / (b + 0.05);
    assert.ok(ratio >= 4.5, `${text} on ${background}: ${ratio.toFixed(2)}`);
  }
  // Every colour written in an e-mail belongs to the shared palette.
  const palette = new Set(Object.values(C));
  for (const t of TEMPLATES) for (const [, hex] of files.get(`${t.key}.html`).matchAll(/(#[0-9a-f]{6})\b/gi)) assert.ok(palette.has(hex.toLowerCase()), `${t.key}: ${hex}`);
});

test("the files kept for going back hold what production sent on 08/12/2026", () => {
  const before = read("supabase/templates/before/recovery.html");
  assert.match(before, /<a href="\{\{ \.ConfirmationURL \}\}" class="btn">/);
  assert.deepEqual(variablesOf(before), ["ConfirmationURL"]);
  assert.deepEqual(variablesOf(read("supabase/templates/before/password_changed_notification.html")), ["Email"]);
});
