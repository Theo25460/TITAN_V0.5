// F14 — Profil pendant une panne : chaque lecture ratée se terminait par une annonce, l'annonce redessinait l'écran, et l'écran relisait
// aussitôt. Mesuré avant : 777 appels à l'ouverture du Profil. Ici, le vrai module du site et un écran qui relit à chaque annonce, comme profil.js.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const SOURCE = readFileSync(new URL("../js/app/profil-serveur.js", import.meta.url), "utf8");
const JWT = "jeton-de-test";
function page() {
  const cible = new EventTarget(), s = { panne: true, appels: [] };
  const reponse = (nom) => (s.panne ? { data: null, error: { code: "PGRST001", message: "Database connection error" } }
    : { data: { titan_public_card_settings: { enabled: false }, titan_expedition_titles: [], titan_displayed_title: { key: null }, titan_showcase_v1: [], titan_pioneer_v1: { granted: false } }[nom], error: null });
  const root = {
    addEventListener: cible.addEventListener.bind(cible), dispatchEvent: cible.dispatchEvent.bind(cible), state: { user: { id: "a" } },
    TitanData: { isGuest: () => false }, titanAccountTransition: { active: false, epoch: 1 },
    titanClient: { auth: { getSession: async () => ({ data: { session: { access_token: JWT, user: { id: root.state.user.id } } } }) }, // Au-delà de 200 appels, plus de réponse : une boucle doit faire échouer l'essai, pas le bloquer.
      rpc: (nom) => ({ setHeader: async () => { s.appels.push(nom); return s.appels.length > 200 ? new Promise(() => {}) : reponse(nom); } }) },
  };
  vm.runInNewContext(SOURCE, { window: root, navigator: { onLine: true }, CustomEvent, setTimeout, clearTimeout, console });
  const P = root.TitanProfilServeur;
  root.addEventListener("titan:profil-serveur", () => setTimeout(() => void P.lire(), 0));
  root.addEventListener("online", () => setTimeout(() => void P.lire(), 0));
  return { s, root, P, calme: () => new Promise((r) => setTimeout(r, 60)) };
}

test("serveur en panne : cinq lectures, puis plus rien ; l'écran le dit", async () => {
  const { s, P, calme } = page();
  await P.lire();
  await calme();
  assert.equal(s.appels.length, 5);
  assert.deepEqual([P.etat().lu, P.etat().carteEnPanne, P.etat().vitrineEnPanne], [true, true, true]);
});

test("« Réessayer » relit une fois, et le serveur revenu remet la carte et la vitrine", async () => {
  const { s, P, calme } = page();
  await P.lire(); await calme();
  await P.relire(); await calme();
  assert.equal(s.appels.length, 10, "un geste, une lecture");
  s.panne = false;
  await P.relire(); await calme();
  assert.deepEqual([P.etat().carteEnPanne, P.etat().vitrineEnPanne, P.etat().carte?.enabled, P.etat().vitrine?.length], [false, false, false, 0]);
  assert.equal(s.appels.length, 15);
});

test("le réseau revient, ou le compte change : l'écran relit de lui-même, une fois", async () => {
  const { s, root, P, calme } = page();
  await P.lire(); await calme();
  s.panne = false;
  root.dispatchEvent(new Event("online"));
  await calme();
  assert.equal(P.etat().carteEnPanne, false);
  assert.equal(s.appels.length, 10);
  root.dispatchEvent(new Event("online"));
  await calme();
  assert.equal(s.appels.length, 10, "tout est là : rien à relire");
  root.state.user.id = "b"; root.titanAccountTransition = { active: false, epoch: 2 };
  root.dispatchEvent(new Event("titan:account-changing"));
  await P.lire(); await calme();
  assert.equal(s.appels.length, 15);
});
