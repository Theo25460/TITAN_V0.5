// R10, point 1 : l'adresse demandée avant une inscription par e-mail, gardée sept jours sur l'appareil (js/app/invitation.js). Une invitation se
// reconnaît à sa forme exacte ; une adresse d'un autre site n'est jamais gardée ni rendue.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const SOURCE = readFileSync(new URL("../js/app/invitation.js", import.meta.url), "utf8");
const JETON = "a".repeat(64), JOUR = 86400000;
function appareil(garde = null, refuse = false, page = "/onboarding") {
  const memoire = new Map(garde === null ? [] : [["titan_signup_next_v1", typeof garde === "string" ? garde : JSON.stringify(garde)]]);
  const dire = () => { if (refuse) throw new Error("mémoire refusée"); };
  const window = { localStorage: { getItem: (k) => { dire(); return memoire.get(k) ?? null; }, setItem: (k, v) => { dire(); memoire.set(k, String(v)); }, removeItem: (k) => { dire(); memoire.delete(k); } } };
  vm.runInNewContext(SOURCE, { window, localStorage: window.localStorage, location: { origin: "https://titan-app.fr", pathname: page.split("?")[0], search: page.includes("?") ? "?" + page.split("?")[1] : "", hash: "" }, URL, Date, JSON });
  return { S: window.TitanSuite, memoire };
}
const LIENS = [`/defi?t=${JETON}`, "/social?ami=TN-AB12CD", "/social?guilde=G-K7P2Q", `/social?invitation=${JETON}`];

test("les quatre liens d'invitation se gardent et se reconnaissent, sans ce qui les accompagne", () => {
  for (const lien of LIENS) {
    const { S } = appareil();
    S.garder(lien);
    assert.equal(S.lire(), lien);
    assert.equal(S.invitation(), lien);
  }
  const { S } = appareil();
  S.garder(`/defi?utm_source=club&t=${JETON}#haut`);
  assert.equal(S.invitation(), `/defi?t=${JETON}`);
  S.garder("/social?ami=tn-ab12cd");
  assert.equal(S.invitation(), "/social?ami=TN-AB12CD");
});

test("une autre page du site se garde aussi (R8), mais ce n'est pas une invitation", () => {
  for (const page of ["/training?sport=cycling", "/social", "/social?vue=defis", "/defi", "/defi?t=court", `/defi?t=${JETON}0`, "/social?ami=<script>", "/social?guilde=TN-AB12CD"]) {
    const { S } = appareil();
    S.garder(page);
    assert.equal(S.invitation(), "", page);
  }
  const { S } = appareil();
  S.garder("/training?sport=cycling");
  assert.equal(S.lire(), "/training?sport=cycling");
});

test("une adresse d'un autre site, la connexion et le premier écran ne se gardent pas et ne se rendent pas", () => {
  for (const mauvaise of [`https://evil.example/defi?t=${JETON}`, `//evil.example/defi?t=${JETON}`, `/\\evil.example/defi?t=${JETON}`, `https://titan-app.fr.evil.example/social?ami=TN-AB12CD`, `https://titan-app.fr//evil.example/defi?t=${JETON}`, "javascript:alert(1)", "/login?next=/defi", "/onboarding", "", null]) {
    const garde = appareil();
    garde.S.garder(mauvaise);
    assert.equal(garde.memoire.size, 0, String(mauvaise));
    const lu = appareil({ next: mauvaise, at: Date.now() });
    assert.equal(lu.S.lire(), "", String(mauvaise));
    assert.equal(lu.S.invitation(), "", String(mauvaise));
  }
});

test("sept jours, puis plus rien ; une mémoire abîmée ou refusée ne casse pas la page", () => {
  assert.equal(appareil({ next: LIENS[0], at: Date.now() - 6.9 * JOUR }).S.invitation(), LIENS[0]);
  for (const garde of [{ next: LIENS[0], at: Date.now() - 7.1 * JOUR }, { next: LIENS[0] }, "{", "null", "[]", "3"]) assert.equal(appareil(garde).S.lire(), "", JSON.stringify(garde));
  const { S } = appareil(null, true);
  S.garder(LIENS[0]); S.partir();
  assert.equal(S.lire(), "");
});

test("garder une nouvelle adresse remplace l'ancienne ; sans adresse, l'ancienne s'efface", () => {
  const { S, memoire } = appareil({ next: LIENS[0], at: Date.now() });
  S.garder(LIENS[1]);
  assert.equal(S.lire(), LIENS[1]);
  S.garder("");
  assert.equal(memoire.size, 0);
});

test("une invitation qui part reste gardée jusqu'à son arrivée ; sa page, une fois ouverte, l'efface", () => {
  for (const lien of LIENS) {
    const depart = appareil({ next: lien, at: Date.now() });
    assert.equal(depart.S.partir(), lien);
    const garde = depart.memoire.get("titan_signup_next_v1");
    assert.equal(appareil(garde).S.invitation(), lien, "la page n'est pas arrivée : elle attend toujours");
    assert.equal(appareil(garde, false, "/social").S.invitation(), lien, "une autre page n'est pas la sienne");
    assert.equal(appareil(garde, false, lien).memoire.size, 0, "arrivée : elle a servi");
  }
});

test("un lien d'invitation ouvert avant d'avoir un compte n'efface pas celui qui attend", () => {
  assert.equal(appareil({ next: LIENS[0], at: Date.now() }, false, LIENS[0]).S.invitation(), LIENS[0]);
});

test("une autre page gardée sert dès qu'elle part ; sans rien de gardé, on ne part nulle part", () => {
  const { S, memoire } = appareil({ next: "/training?sport=cycling", at: Date.now() });
  assert.equal(S.partir(), "/training?sport=cycling");
  assert.equal(memoire.size, 0);
  assert.equal(S.partir(), "");
  // Partir ne rallonge pas les sept jours.
  const vieille = appareil({ next: LIENS[0], at: Date.now() - 6.9 * JOUR });
  vieille.S.partir();
  assert.ok(Date.now() - JSON.parse(vieille.memoire.get("titan_signup_next_v1")).at > 6.8 * JOUR);
});
