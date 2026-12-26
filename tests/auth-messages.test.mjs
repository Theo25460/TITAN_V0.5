// Sign-up when the e-mails no longer leave (audit 05, F2): « Patiente une minute » was false, the wait can last an hour.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../js/app/auth.js", import.meta.url), "utf8");
const block = src.slice(src.indexOf("  const MESSAGES = ["), src.indexOf("  /* ENT-07"));
const human = (googleOn) => new Function("googleOn", `${block}; return human;`)(googleOn);
const LIMIT = { message: "email rate limit exceeded", status: 429, code: "over_email_send_rate_limit" };
const REFUSED = { message: "Error sending confirmation email", status: 500 };

test("sign-up: both refusals lead to Google and to trying without an account", () => {
  for (const error of [LIMIT, REFUSED, { message: "", code: "over_email_send_rate_limit" }]) {
    assert.equal(human(true)(error, "signup"), "Beaucoup d’inscriptions en ce moment : l’e-mail de confirmation n’est pas parti. Continue avec Google, ou touche « Essayer sans compte ».");
    for (const off of [false, null]) assert.equal(human(off)(error, "signup"), "Beaucoup d’inscriptions en ce moment : l’e-mail de confirmation n’est pas parti. Touche « Essayer sans compte », ou reviens dans une heure.");
  }
});

test("a link asked again: the real wait, without a way out the screen does not show", () => {
  for (const error of [LIMIT, REFUSED, { message: "Error sending recovery email" }]) {
    const text = human(true)(error);
    assert.match(text, /dans une heure/);
    assert.doesNotMatch(text, /minute|Essayer sans compte/);
  }
});

test("the other messages do not move", () => {
  assert.equal(human(true)({ message: "Too many requests" }), "Trop de tentatives. Patiente une minute avant de réessayer.");
  assert.equal(human(true)({ message: "Request rate limit reached", code: "over_request_rate_limit" }, "signup"), "Trop de tentatives. Patiente une minute avant de réessayer.");
  assert.equal(human(true)({ message: "User already registered" }, "signup"), "Un compte existe déjà avec cet e-mail. Connecte-toi ou réinitialise ton mot de passe.");
  assert.equal(human(true)({ message: "Failed to fetch" }, "signup"), "Connexion impossible. Vérifie ton réseau puis réessaie.");
});
