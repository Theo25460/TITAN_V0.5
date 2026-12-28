// Les fonctions ouvertes à un compte se lisent dès que la page sait qui est là, et n'attendent pas son journal : sur un réseau lent, il peut mettre
// longtemps. Un compte de démonstration répond à la place du serveur ; aucun hôte externe.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, ouvrir } from "./_progres.mjs";
import { JOURNAL, vider } from "./_appareil-neuf.mjs";
demarrer();

const CLE = "screens.personnage";
/** Ce que l'appareil a gardé en s'ouvrant sur le Profil (compte, visiteur : ouvert, fermé, ou rien), et comment le serveur répond aux drapeaux.
    window.demandes : pour qui chaque demande est partie. « tarde » : la réponse n'arrive qu'une fois le compte connu. « panne » : la première échoue ; « absent » : toutes.
    « sans session » : le service de connexion est en panne, la base répond ; le client demanderait alors comme un visiteur. vieille : la copie date. */
const APPAREIL = (o) => `;(() => { if (location.pathname !== "/profile") return;
  const o = ${JSON.stringify(o)}, c = window.titanClient, rpc = c.rpc.bind(c), compte = window.__connected.fx.owner, connu = () => window.state?.user?.id === compte;
  for (const [qui, v] of [[compte, o.compte], ["anon", o.visiteur]]) { if (v === undefined) localStorage.removeItem("titan_flags_v1:" + qui); else localStorage.setItem("titan_flags_v1:" + qui, JSON.stringify({ at: o.vieille ? 1 : Date.now(), flags: { "${CLE}": v } })); }
  if (o.serveur === "sans session") c.auth.getSession = async () => ({ data: { session: null }, error: { name: "AuthRetryableFetchError", status: 503, message: "indisponible" } });
  window.demandes = [];
  c.rpc = (nom, a) => { if (nom !== "titan_feature_flags_v1") return rpc(nom, a); window.demandes.push(connu() ? "compte" : "visiteur");
    if (o.serveur === "absent" || (o.serveur === "panne" && window.demandes.length === 1)) return Promise.resolve({ data: null, error: { message: "TypeError: Failed to fetch" } });
    return new Promise((ok) => { const voir = () => (connu() ? ok(rpc(nom, a)) : setTimeout(voir, 5)); voir(); }); }; })();`;
async function profil(t, appareil) {
  const f = await ouvrir("regulier", "/adventure", { ajout: JOURNAL + APPAREIL(appareil), changer: (d) => { for (const o of [d.flags, d.rpc.titan_feature_flags_v1.flags]) o[CLE] = true; } });
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  await vider(f, "attend", "/profile");
  return f.page;
}
const attend = (page) => page.locator('.pn-profil [data-journal="encore"]');

test("le journal est en route : la page suit ce que l'appareil sait du compte, pas ce qu'il sait d'un visiteur", async (t) => {
  const page = await profil(t, { compte: true, visiteur: false });
  await attend(page).waitFor({ timeout: 8000 });
  assert.deepEqual(await page.evaluate(() => window.demandes), [], "la copie du compte est fraîche : rien n'est demandé, ni pour lui, ni pour un visiteur");
});

test("un appareil qui ne sait rien demande pour le compte, une fois, sans attendre le journal", async (t) => {
  const page = await profil(t, { serveur: "tarde" });
  await attend(page).waitFor({ timeout: 8000 });
  assert.deepEqual(await page.evaluate(() => window.demandes), ["compte"]);
});

test("la première demande échoue : l'arrivée du journal la refait une fois, sans attendre une minute", async (t) => {
  const page = await profil(t, { serveur: "panne" });
  await page.waitForFunction(() => window.demandes.length === 1 && window.journal.suites.length > 0);
  await page.evaluate(() => window.journal.mettre(""));
  await page.locator(".pn-profil .pn-figure").first().waitFor({ timeout: 8000 });
  assert.deepEqual(await page.evaluate(() => window.demandes), ["compte", "compte"]);
});

test("un serveur qui échoue toujours n'est demandé que deux fois : à l'ouverture, puis à l'arrivée du journal", async (t) => {
  const page = await profil(t, { serveur: "absent" });
  await page.waitForFunction(() => window.demandes.length === 1 && window.journal.suites.length > 0);
  await page.evaluate(() => window.journal.mettre(""));
  await page.waitForFunction(() => window.titanCloudHistoryLoadedAt && window.demandes.length === 2);
  await page.evaluate(async () => { for (let i = 0; i < 4; i++) { window.dispatchEvent(new Event("titan:history-updated")); await new Promise((f) => setTimeout(f, 20)); } });
  assert.deepEqual(await page.evaluate(() => window.demandes), ["compte", "compte"]);
});

test("le service de connexion est en panne : rien n'est demandé comme un visiteur, et la copie du compte reste", async (t) => {
  const page = await profil(t, { compte: true, vieille: true, serveur: "sans session" });
  await attend(page).waitFor({ timeout: 8000 });
  await page.evaluate(() => window.titanFlags.refresh());
  assert.deepEqual(await page.evaluate(() => window.demandes), []);
  assert.deepEqual(await page.evaluate((cle) => [window.titanFlags.enabled(cle, false), JSON.parse(localStorage.getItem("titan_flags_v1:" + window.__connected.fx.owner))], CLE), [true, { at: 1, flags: { [CLE]: true } }]);
});
