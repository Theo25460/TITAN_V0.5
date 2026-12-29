// L'administration écrit une annonce : la boîte aux lettres du village, trois langues, et l'aperçu avant l'envoi. Rien de réel n'est joint.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise((ok) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + "/")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

/** L'administration avec un client qui retient ce qui part. */
function client({ lignes }) {
  window.__envois = [];
  const suite = (data) => { const q = new Proxy({}, { get: (_, k) => (k === "then" ? (ok) => ok({ data: structuredClone(data), error: null, count: data.length }) : () => q) }); return q; };
  const faux = {
    auth: {
      getUser: async () => ({ data: { user: { id: "adm", email: "admin@example.test" } }, error: null }), signOut: async () => ({ error: null }),
      getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    from: (t) => suite(t === "announcements" ? lignes : []),
    rpc: async (nom, p = {}) => {
      if (nom === "titan_admin_get_context_v1") return { data: { isAdmin: true, role: "admin" }, error: null };
      if (nom === "titan_admin_upsert_row_v1") { window.__envois.push(p); return { data: p.p_payload, error: null }; }
      return { data: null, error: { message: `inattendu : ${nom}` } };
    },
  };
  Object.defineProperty(window, "waitForTitanSupabase", { configurable: true, get: () => async () => faux, set() {} });
}
async function annonces(t, lignes = []) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" }), erreurs = [];
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  const page = await context.newPage();
  page.on("pageerror", (e) => erreurs.push(e.message));
  t.after(async () => { await context.close(); assert.deepEqual(erreurs, []); });
  await page.addInitScript(client, { lignes });
  await page.goto(BASE + "/admin#announcements", { waitUntil: "load" });
  const champ = (nom) => page.locator(`#admin-edit-form [data-field="${nom}"]`), apercu = page.locator("[data-form-preview]");
  const envoyer = async () => { await page.locator("[data-reason]").fill("essai"); await page.locator("[data-modal-save]").click(); };
  return { page, champ, apercu, envoyer, envois: () => page.evaluate(() => window.__envois) };
}

test("une annonce pour la boîte aux lettres : l'aperçu dit où et dans quelle langue elle se lira, puis elle part", async (t) => {
  const { page, champ, apercu, envoyer, envois } = await annonces(t);
  await page.locator('[data-row-action="create"]').first().click();
  await apercu.getByText("Écris un titre et un message.").waitFor();
  await champ("title").fill("Le village <b>ouvre</b>");
  await champ("message").fill("Bonne visite.");
  await champ("placement").selectOption("mailbox");
  await champ("is_active").check();
  await apercu.getByText("Se lit dans la boîte aux lettres du village. Dès maintenant.").waitFor();
  assert.equal(await apercu.locator("strong").first().innerText(), "Le village <b>ouvre</b>", "le texte reste du texte");
  assert.equal(await apercu.getByText("pas traduit, se lit en français").count(), 2);
  await champ("translations.en.title").fill("The village opens");
  // Une langue à moitié faite ne part pas.
  await envoyer();
  await page.getByText("Anglais : écris le titre et le message, ou vide les trois champs.").waitFor();
  assert.deepEqual(await envois(), []);
  await champ("translations.en.message").fill("Enjoy.");
  await apercu.locator('[data-preview-langue="en"]').getByText("The village opens").waitFor();
  await champ("cta_label").fill("Voir");
  await champ("cta_url").fill("https://ailleurs.example");
  await apercu.getByText(/Le bouton ne se montrera pas/).waitFor();
  await champ("cta_url").fill("/adventure");
  await apercu.getByText("Voir → /adventure").first().waitFor();
  await envoyer();
  await page.waitForFunction(() => window.__envois.length === 1);
  const [{ p_table, p_payload: p }] = await envois();
  assert.equal(p_table, "announcements");
  assert.deepEqual([p.placement, p.is_active, p.translations], ["mailbox", true, { en: { title: "The village opens", message: "Enjoy." } }]);
  assert.ok(Object.keys(p).every((k) => !k.includes(".")));
});

test("sans traduction, l'envoi reste celui d'avant ; une traduction vidée s'efface ; une maintenance prévient qu'elle aura sa ligne", async (t) => {
  const ligne = { id: "00000000-0000-4000-8000-00000000c001", title: "Coupure", message: "Dix minutes.", type: "maintenance", placement: "all", priority: 0, is_active: true, starts_at: "2026-12-01T08:00:00Z", ends_at: null, translations: { de: { title: "Pause", message: "Zehn Minuten." } } };
  const { page, champ, apercu, envoyer, envois } = await annonces(t, [ligne]);
  await page.locator('[data-row-action="edit"]').first().click();
  await apercu.getByText(/Se lit dans la cloche, en une ligne en haut de l’écran/).waitFor();
  assert.equal(await champ("translations.de.title").inputValue(), "Pause");
  for (const c of ["title", "message"]) await champ(`translations.de.${c}`).fill("");
  await envoyer();
  await page.waitForFunction(() => window.__envois.length === 1);
  assert.deepEqual((await envois())[0].p_payload.translations, {});
  await page.locator('[data-row-action="create"]').first().click();
  await champ("title").fill("Bonjour");
  await champ("message").fill("Texte.");
  await envoyer();
  await page.waitForFunction(() => window.__envois.length === 2);
  assert.equal("translations" in (await envois())[1].p_payload, false);
});
