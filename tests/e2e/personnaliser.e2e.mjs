// L7 : Personnaliser (PRF-08, PRF-09, AVE-16). Reprend, sur le nouvel écran, les essais de l'Atelier (one-profil-atelier) et ceux du
// choix du portrait (« profile radios : avatars » de smoke). Le catalogue et ses reprises sont dans atelier-retry.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, feuille, ouvrir, plat, releve } from "./_progres.mjs";
demarrer();
const objet = (page, id) => page.locator(`[data-objets] [data-choix="${id}"]`);
const categorie = (page, nom) => page.getByRole("radio", { name: nom, exact: true }).click();
const geste = (page) => page.locator('[data-zone="geste"]');
const ferme = (page) => page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille") && !history.state?.titanCouche);
const essai = (page) => page.locator(".pf-scene").getAttribute("data-essai");
async function atelier(t, nom = "regulier", options = {}) {
  const f = await ouvrir(nom, "/boutique", options);
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  await f.page.locator("[data-objets]").waitFor();
  if (nom) await f.page.locator("[data-solde]").waitFor();
  await f.page.waitForFunction(() => window.TitanAdventure?.snapshot);
  return f;
}
/** Le serveur simulé garde ce qu'on lui envoie, comme le vrai, ou refuse (srv.erreur). */
const tenir = (page) => page.evaluate(() => {
  const vrai = window.titanClient.rpc.bind(window.titanClient), srv = window.srv = { appels: [], erreur: null, credits: 1260 }, porte = { ...window.state.user.appearance };
  const prix = { cos_frame_crimson: 700, cos_card_ember: 800 }, style = (id) => id.replace(/^cos_(\w+)_/, "$1-");
  const faire = { titan_set_appearance: (p) => ({ ...Object.assign(porte, { [p.p_slot]: style(p.p_item) }) }), titan_purchase_shop_item: (p) => [{ credits_after: srv.credits -= prix[p.p_item_id] }] };
  window.titanClient.rpc = (n, p) => {
    if (!faire[n]) return vrai(n, p);
    srv.appels.push([n, structuredClone(p)]);
    const r = Promise.resolve(srv.erreur ? { data: null, error: srv.erreur } : { data: faire[n](p), error: null });
    r.setHeader = () => r;
    return r;
  };
});
const appels = (page) => page.evaluate(() => window.srv.appels);

for (const width of [320, 360, 390, 834, 1440]) test(`Personnaliser à ${width} px : l'aperçu reste en haut, une mention par objet, tout se touche`, async (t) => {
  const { page } = await atelier(t, "regulier", { width, height: width === 390 ? 844 : 900 });
  // Portrait de 160 px au moins, quatre catégories sur une seule ligne.
  const portrait = await page.locator(".pf-scene .pf-portrait img").boundingBox();
  assert.ok(portrait.width >= 160 && portrait.height >= 160, JSON.stringify(portrait));
  const lignes = await page.locator("[data-categories] [role=radio]").evaluateAll((els) => els.map((e) => [e.textContent, Math.round(e.getBoundingClientRect().y)]));
  assert.deepEqual(lignes.map((l) => l[0]), ["Portrait", "Cadre", "Ambiance", "Carte"]);
  assert.equal(new Set(lignes.map((l) => l[1])).size, 1);
  await categorie(page, "Cadre");
  const cadres = page.locator("[data-objets] [role=radio]");
  assert.equal(await cadres.count(), 12, "tout le catalogue, rien d'ajouté, rien de caché");
  // Une seule ligne sous le nom : une coche, « À toi », un prix, un niveau ou TITAN+.
  for (const m of await cadres.evaluateAll((els) => els.map((e) => e.lastElementChild.textContent.replace(/\s+/g, " ").trim()))) assert.match(m, /^(Choisi|À toi|[\d ]+ crédits|Niveau \d+|TITAN\+)$/);
  assert.equal(await page.locator('[data-objets] [data-etat="porte"] svg').count(), 1, "une coche, sur ce qui est porté");
  // Deux ou trois colonnes sur un téléphone, et au moins une rangée entière visible sans défiler.
  const rang = await cadres.evaluateAll((els) => { const y = els[0].getBoundingClientRect().y; return els.filter((e) => Math.abs(e.getBoundingClientRect().y - y) < 2).map((e) => e.getBoundingClientRect().bottom); });
  if (width < 700) assert.ok(rang.length >= 2 && rang.length <= 3, `${rang.length} colonnes`);
  assert.ok(Math.max(...rang) <= (width < 700 ? 844 - 64 : 900), "une rangée entière");
  // Le dernier objet choisi, l'aperçu est toujours à l'écran.
  await cadres.last().click();
  const vue = await page.locator(".pf-scene").boundingBox();
  assert.ok(vue.y >= 0 && vue.y + 160 <= 900, JSON.stringify(vue));
  assert.equal(await essai(page), await cadres.last().getAttribute("data-choix"));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual((await releve(page)).petites, []);
  assert.equal(await page.locator("main :is(details, select)").count(), 0);
  // PRF-10 : aucune liste de ce que l'écran ne fait pas.
  assert.doesNotMatch(await page.locator("main").innerText(), /jamais|pas de |pas d’|ne s’achète/i);
});

test("Essayer ne garde rien : l'aperçu change, « Choisir » apparaît, rien ne part", async (t) => {
  const { page } = await atelier(t);
  await tenir(page);
  assert.equal(plat(await geste(page).innerText()), "", "rien à choisir au départ");
  await categorie(page, "Cadre");
  await objet(page, "cos_frame_tide").click();
  assert.equal(await page.locator('.pf-scene .pf-portrait[data-frame="frame-tide"]').count(), 1);
  assert.equal(plat(await geste(page).innerText()), "Marée Choisir");
  await categorie(page, "Ambiance");
  assert.equal(plat(await geste(page).innerText()), "", "un essai s'oublie en changeant de catégorie");
  assert.equal(await page.locator('.pf-scene .pf-portrait[data-frame="frame-guardian"]').count(), 1);
  await objet(page, "cos_map_night").click();
  assert.equal(await page.locator('.pf-scene[data-ambiance="map-night"]').count(), 1);
  // La carte est la vraie image du partage, dessinée avec mon dernier record.
  await categorie(page, "Carte");
  await objet(page, "cos_card_ember").click();
  await page.locator('[data-tirage="card-ember"] canvas').waitFor();
  // Revenir à ce qui est porté retire le bouton.
  await objet(page, "cos_card_default").click();
  assert.equal(plat(await geste(page).innerText()), "");
  assert.deepEqual(await appels(page), []);
  assert.deepEqual(await page.evaluate(() => window.state.user.appearance), { frame: "frame-guardian", map: "map-mist", card: "card-default" });
});

test("Choisir : l'objet est porté, l'écran le montre, un refus ne change rien et le même bouton recommence", async (t) => {
  const { page } = await atelier(t);
  await tenir(page);
  await categorie(page, "Cadre");
  await objet(page, "cos_frame_tide").click();
  await page.evaluate(() => { window.srv.erreur = { message: "UNAVAILABLE" }; });
  const choisir = page.getByRole("button", { name: "Choisir", exact: true });
  await choisir.click();
  await page.getByText("Les objets ne sont pas arrivés. Tes crédits restent intacts.").waitFor();
  assert.equal(await objet(page, "cos_frame_guardian").getAttribute("data-etat"), "porte");
  assert.equal(await essai(page), "cos_frame_tide", "l'essai reste à l'écran");
  await page.evaluate(() => { window.srv.erreur = null; });
  await choisir.focus(); await page.keyboard.press("Enter");
  await page.locator('[data-choix="cos_frame_tide"][data-etat="porte"]').waitFor();
  assert.deepEqual((await appels(page)).at(-1), ["titan_set_appearance", { p_slot: "frame", p_item: "cos_frame_tide" }]);
  assert.equal(await page.evaluate(() => window.state.user.appearance.frame), "frame-tide");
  assert.equal(await page.evaluate(() => document.activeElement.dataset.choix), "cos_frame_tide", "le curseur va sur l'objet choisi");
  // Le cadre se retire en choisissant le portrait nu.
  await objet(page, "cos_frame_standard").click(); await choisir.click();
  await page.locator('[data-choix="cos_frame_standard"][data-etat="porte"]').waitFor();
  assert.equal(await objet(page, "cos_frame_tide").getAttribute("data-etat"), "acquis", "l'objet reste à moi");
});

test("Débloquer : une question avec le prix et ce qu'il reste, un seul achat, puis l'objet est porté", async (t) => {
  const { page } = await atelier(t);
  await tenir(page);
  await categorie(page, "Carte");
  await objet(page, "cos_card_ember").click();
  assert.equal(plat(await geste(page).innerText()), "Braise 800 crédits. Il t’en restera 460. Débloquer");
  // Deux appuis de suite n'ouvrent qu'une question ; annuler ne débite rien.
  await page.evaluate(() => { const b = document.querySelector('[data-geste="debloquer"]'); b.click(); b.click(); });
  assert.equal(await page.locator("dialog[open]").count(), 1);
  assert.match(plat(await feuille(page).innerText()), /Débloquer « Braise » \? .*800 crédits\. Il t’en restera 460\./);
  await feuille(page).locator('[data-reponse="non"]').click(); await ferme(page);
  assert.deepEqual(await appels(page), []);
  // Un refus se lit et ne débite rien ; le même bouton recommence.
  await page.evaluate(() => { window.srv.erreur = { message: "NO_FUNDS" }; });
  const acheter = async () => { await page.locator('[data-geste="debloquer"]').click(); await feuille(page).locator('[data-reponse="oui"]').click(); await ferme(page); };
  await acheter();
  await page.getByText("Il te manque des crédits. Ils viennent de tes séances.").waitFor();
  assert.equal(plat(await page.locator("[data-solde]").innerText()), "1 260");
  await page.evaluate(() => { window.srv.erreur = null; window.srv.appels.length = 0; });
  await acheter();
  await page.locator('[data-choix="cos_card_ember"][data-etat="porte"]').waitFor();
  assert.deepEqual(await appels(page), [["titan_purchase_shop_item", { p_item_id: "cos_card_ember" }], ["titan_set_appearance", { p_slot: "card", p_item: "cos_card_ember" }]]);
  assert.equal(plat(await page.locator("[data-solde]").innerText()), "460");
  await page.waitForFunction(() => document.activeElement?.dataset?.choix === "cos_card_ember");
});

test("Hors ligne : rien ne s'ouvre, rien n'est débité, on peut encore essayer", async (t) => {
  const { page, context } = await atelier(t);
  await tenir(page);
  await categorie(page, "Cadre");
  await context.setOffline(true);
  await objet(page, "cos_frame_crimson").click();
  assert.equal(await essai(page), "cos_frame_crimson");
  await page.locator('[data-geste="debloquer"]').click();
  await page.getByText("Il faut le réseau pour débloquer. Tes crédits restent intacts.").waitFor();
  assert.equal(await page.locator("dialog[open]").count(), 0);
  await objet(page, "cos_frame_tide").click();
  await page.getByRole("button", { name: "Choisir", exact: true }).click();
  await page.getByText("Il faut le réseau pour changer cela.").waitFor();
  assert.deepEqual(await appels(page), []);
});

test("Hors de portée : l'écran dit ce qu'il manque, sans bouton d'achat ; TITAN+ prête, les crédits gardent", async (t) => {
  const { page } = await atelier(t);
  await categorie(page, "Cadre");
  await objet(page, "cos_frame_summit").click();
  assert.match(plat(await geste(page).innerText()), /^Cime Il manque 140 crédits, soit environ \d+ séances?\.$/);
  await objet(page, "cos_frame_champion").click();
  assert.equal(plat(await geste(page).innerText()), "Champion Encore 1 niveau à gagner.");
  await objet(page, "cos_frame_frost").click();
  assert.equal(await geste(page).getByRole("link", { name: "Voir TITAN+" }).getAttribute("href"), "/profile#titan-plus");
  const { page: p } = await atelier(t, "abonne", { changer: (d) => { const i = d.rpc.titan_atelier.items.find((x) => x.id === "cos_frame_frost"); Object.assign(i, { unlock: "credits", price: 900, owned: true, permanent: false, plus_access: true }); d.rpc.titan_atelier.credits = 1260; } });
  await categorie(p, "Cadre");
  assert.equal(plat(await objet(p, "cos_frame_frost").innerText()), "Givre TITAN+");
  await objet(p, "cos_frame_frost").click();
  assert.match(plat(await geste(p).innerText()), /^Givre Prêté par TITAN\+\. À toi pour 900 crédits\. Choisir Garder$/);
});

test("Solde : toucher les crédits dit d'où ils viennent et le plafond de la semaine", async (t) => {
  // La semaine compte ses séances jusqu'à aujourd'hui : un jeudi, elle en a trois.
  const { page } = await atelier(t, "regulier", { now: new Date("2026-12-24T12:00:00") });
  assert.equal(await page.locator("[data-solde]").getAttribute("aria-label"), "1 260 crédits, voir d’où ils viennent".replace("1 260", (await page.locator("[data-solde]").innerText()).trim()));
  await page.locator("[data-solde]").click();
  const f = feuille(page);
  assert.match(plat(await f.innerText()), /Mes crédits 1 260 ?crédits 184 sur 960 cette semaine\. Même plafond pour tous\. Chaque séance 10 % de son XP Une semaine tenue 50 crédits, dans l’application/);
  assert.equal(await f.getByRole("progressbar").getAttribute("aria-valuemax"), "960");
});

/* ---------- Le portrait ---------- */
test("Portrait : sans compte aussi, les flèches essaient, « Choisir » garde, un niveau manquant se dit", async (t) => {
  const { page } = await atelier(t, null, { village: true });
  const groupe = page.locator('[data-objets="portrait"]');
  assert.equal(await groupe.locator('[tabindex="0"]').count(), 1);
  assert.ok(await page.evaluate(() => { const y = (s) => document.querySelector(s).getBoundingClientRect(); return y("[data-choix]").top - y('[data-zone="scene"]').bottom >= 8; }), "la première tuile ne touche pas le décor");
  const avant = await page.evaluate(() => ({ xp: window.TitanAdventure.snapshot.xp, level: window.TitanAdventure.snapshot.level }));
  await objet(page, "scout").focus();
  for (const [touche, qui] of [["ArrowRight", "fox"], ["ArrowLeft", "scout"], ["ArrowDown", "fox"]]) {
    await page.keyboard.press(touche);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.choix), qui, touche);
    assert.equal(await essai(page), qui);
    assert.equal(await groupe.locator('[tabindex="0"]').count(), 1);
  }
  assert.equal(await page.evaluate(() => window.TitanAdventure.snapshot.avatar), "scout", "essayer ne garde rien");
  await page.keyboard.press("Tab"); await page.keyboard.press("Tab");
  await page.getByRole("button", { name: "Choisir", exact: true }).focus(); await page.keyboard.press("Enter");
  await page.locator('[data-choix="fox"][data-etat="porte"]').waitFor();
  assert.equal(await page.evaluate(() => document.activeElement.dataset.choix), "fox");
  await page.reload();
  await page.locator('[data-choix="fox"][data-etat="porte"]').waitFor();
  await page.waitForFunction(() => window.TitanAdventure?.snapshot);
  assert.deepEqual(await page.evaluate(() => ({ xp: window.TitanAdventure.snapshot.xp, level: window.TitanAdventure.snapshot.level })), avant);
  await objet(page, "campfire").click();
  assert.match(plat(await geste(page).innerText()), /^Le feu de camp Encore \d+ niveaux? à gagner\.$/);
  assert.equal(await geste(page).locator("button").count(), 0);
});

test("Portrait : un appareil sans place le dit et garde l'ancien", async (t) => {
  const { page } = await atelier(t, null, { village: true });
  await page.evaluate(() => { const ecrire = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k.startsWith("titan_adventure_v1:")) throw new DOMException("plein", "QuotaExceededError"); return ecrire.call(this, k, v); }; });
  await objet(page, "fox").click();
  await page.getByRole("button", { name: "Choisir", exact: true }).click();
  await page.locator(".messages").filter({ hasText: "enregistr" }).waitFor();
  assert.equal(await objet(page, "scout").getAttribute("data-etat"), "porte");
  assert.equal(await essai(page), "fox", "l'essai reste, le bouton recommence");
  assert.equal(await page.getByRole("button", { name: "Choisir", exact: true }).isEnabled(), true);
});

test("Portrait : un seul envoi à la fois ; pendant l'attente l'aperçu reste libre et garde le curseur", async (t) => {
  const { page } = await atelier(t, null, { village: true });
  await page.evaluate(() => { const action = window.TitanAdventure.action; window.envois = []; window.TitanAdventure.action = async (...a) => { window.envois.push(a[1].avatar); await new Promise((r) => { window.lacher = r; }); return action(...a); }; });
  await objet(page, "fox").click();
  await page.evaluate(() => { const b = document.querySelector('[data-geste="choisir"]'); b.click(); b.click(); });
  assert.deepEqual(await page.evaluate(() => window.envois), ["fox"]);
  assert.equal(await page.locator('[data-geste="choisir"]').isDisabled(), true);
  await objet(page, "campfire").click();
  assert.equal(await essai(page), "campfire");
  await page.evaluate(() => window.lacher());
  await page.locator('[data-choix="fox"][data-etat="porte"]').waitFor();
  assert.equal(await essai(page), "campfire", "l'essai suivant n'est pas perdu");
  assert.equal(await page.evaluate(() => document.activeElement.dataset.choix), "campfire");
  await objet(page, "scout").click();
  assert.equal(await page.locator('[data-geste="choisir"]').isEnabled(), true);
});

/** Le vrai serveur garde le portrait choisi, puis renvoie la même vue : ici, en mémoire. */
const garderPortrait = (page) => page.evaluate(() => { const a = window.TitanAdventure; window.envois = []; a.action = async (_, p) => { window.envois.push(p.avatar); a.snapshot = { ...a.snapshot, avatar: p.avatar }; localStorage.setItem(`titan_adventure_v1:${a.snapshot.owner}`, JSON.stringify(a.snapshot)); dispatchEvent(new CustomEvent("titan:adventure-updated")); return a.snapshot; }; });
const proposes = (page) => page.locator('[data-objets="portrait"] [data-choix]').evaluateAll((l) => l.map((x) => x.dataset.choix));

test("Portrait : un ancien portrait peint se garde ; le quitter se dit avant, puis il n'est plus proposé", async (t) => {
  const { page } = await atelier(t); // ce compte porte « La Gardienne », et son serveur ne connaît pas encore les images du village
  assert.deepEqual(await proposes(page), ["scout", "keeper"]);
  assert.equal(await objet(page, "keeper").getAttribute("data-etat"), "porte");
  for (const img of [".pf-scene .pf-portrait img", ".asc-avatar img"]) assert.match(await page.locator(img).first().getAttribute("src"), /^\/assets\/renaissance\/keeper-s\.webp/);
  await garderPortrait(page);
  await objet(page, "scout").click();
  assert.equal(plat(await geste(page).innerText()), "Ma montagne Si tu changes, ton portrait actuel ne reviendra pas. Choisir");
  await objet(page, "keeper").click();
  assert.equal(plat(await geste(page).innerText()), "", "revenir sur le sien ne demande rien");
  await objet(page, "scout").click();
  await page.getByRole("button", { name: "Choisir", exact: true }).click();
  await page.locator('[data-choix="scout"][data-etat="porte"]').waitFor();
  assert.deepEqual(await proposes(page), ["scout"]);
  assert.deepEqual(await page.evaluate(() => window.envois), ["scout"]);
});

test("Portrait : les images du village se montrent quand le serveur les accepte, chacune à son niveau", async (t) => {
  const { page } = await atelier(t, "regulier", { village: true, changer: (d) => { Object.assign(d.rpc.titan_adventure_snapshot, { avatar: "scout", portraits: { fox: 1, campfire: 3, mill: 6, watchtower: 10, golden_tree: 15 } }); } });
  assert.deepEqual(await proposes(page), ["scout", "fox", "campfire", "mill", "watchtower", "golden_tree"]);
  await garderPortrait(page);
  await objet(page, "mill").click();
  assert.equal(plat(await geste(page).innerText()), "Le moulin Choisir");
  await page.getByRole("button", { name: "Choisir", exact: true }).click();
  await page.locator('[data-choix="mill"][data-etat="porte"]').waitFor();
  for (const img of [".pf-scene .pf-portrait img", ".asc-avatar img"]) await page.locator(`${img}[src="/assets/portraits/mill-s.webp"]`).first().waitFor({ state: "attached" });
  assert.equal(await page.locator("[data-objets]").evaluate((e) => e.scrollWidth <= e.clientWidth), true, "les noms tiennent dans leur tuile");
});

for (const [nom, changer] of [
  ["un autre compte", () => { window.titanAccountTransition = { ...window.titanAccountTransition, active: true, epoch: window.titanAccountTransition.epoch + 1 }; dispatchEvent(new CustomEvent("titan:account-changing")); }],
  ["la même personne reconnectée", () => { window.titanAccountTransition = { ...window.titanAccountTransition, epoch: window.titanAccountTransition.epoch + 1 }; }],
  ["un autre client", () => { window.titanClient = { ...window.titanClient }; }],
]) test(`Compte changé pendant un achat (${nom}) : rien ne part, rien ne s'affiche de l'ancien`, async (t) => {
  const { page } = await atelier(t);
  await tenir(page);
  await categorie(page, "Cadre");
  await objet(page, "cos_frame_crimson").click();
  await page.locator('[data-geste="debloquer"]').click();
  await feuille(page).waitFor();
  await page.evaluate(changer);
  // La feuille se ferme d'elle-même quand le compte change ; sinon la réponse arrive trop tard.
  await page.locator('dialog[open] [data-reponse="oui"]').click({ timeout: 1000 }).catch(() => {});
  await ferme(page);
  await page.waitForTimeout(150);
  assert.deepEqual(await appels(page), []);
});

// Repris de smoke (« pending avatar intent is discarded after… ») : l'ancienne connexion ne choisit rien pour la suivante, et ne la bloque pas.
for (const quoi of ["aller-retour de compte", "même compte, autre session", "autre client", "aller-retour de client"]) test(`Portrait envoyé, puis ${quoi} : l'ancienne réponse ne touche à rien et le choix reste possible`, async (t) => {
  const { page } = await atelier(t, null, { village: true });
  await page.evaluate(() => {
    const action = window.TitanAdventure.action;
    window.envois = []; window.TitanAdventure.refresh = async () => window.TitanAdventure.snapshot;
    window.TitanAdventure.action = async (...a) => { window.envois.push(a[1].avatar); if (window.envois.length > 1) return action(...a); await new Promise((r) => { window.lacher = r; }); return window.TitanAdventure.snapshot; };
  });
  await objet(page, "fox").click();
  await page.locator('[data-geste="choisir"]').click();
  await page.waitForFunction(() => window.envois.length === 1);
  await page.evaluate(async (quoi) => {
    const moi = window.state.user.id, client = window.titanClient;
    const vu = async () => { dispatchEvent(new CustomEvent("titan:history-updated")); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); };
    const compte = async (id) => { window.titanInvalidateAccountSession(moi); window.state.user.id = id; window.titanAccountTransition.active = false; dispatchEvent(new CustomEvent("titan:account-changed")); await vu(); };
    if (quoi === "aller-retour de compte") { await compte("guest_autre_personne"); await compte(moi); }
    else if (quoi === "même compte, autre session") await compte(moi);
    else { window.titanClient = {}; await vu(); if (quoi === "aller-retour de client") { window.titanClient = client; await vu(); } }
    window.lacher();
  }, quoi);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  assert.deepEqual(await page.evaluate(() => window.envois), ["fox"], "rien ne repart tout seul");
  assert.equal(await objet(page, "scout").getAttribute("data-etat"), "porte", "le portrait d'avant l'envoi reste");
  await objet(page, "fox").click();
  await page.locator('[data-geste="choisir"]').click();
  await page.locator('[data-choix="fox"][data-etat="porte"]').waitFor();
  assert.deepEqual(await page.evaluate(() => window.envois), ["fox", "fox"]);
});

test("L'ancienne adresse de l'offre conduit au Profil, avec sa provenance", async (t) => {
  const f = await ouvrir("regulier", "/boutique?source=twa#plus");
  t.after(() => f.context.close());
  await f.page.waitForURL("**/profile?source=twa#titan-plus");
  await f.page.locator('[data-plus="offre"]').waitFor();
});
