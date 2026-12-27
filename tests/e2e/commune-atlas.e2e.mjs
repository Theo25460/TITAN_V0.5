// N8 dans l'Atlas : les cairns des relations et leur mot, ce que la Cordée a bâti, une épreuve passée pour un défi, un serment de cinq jours
// au plus. Le serveur simulé applique les vraies règles de l'Atlas ; aucun hôte externe n'est joint.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ouvrir, partie, carte, lieu, plein, demarrer, axe, feuille, refermee, Atlas, AUBE } from "./_atlas.mjs";
import { region, STYLES } from "../../tools/atlas/robot.mjs";
demarrer();
const bref = (f) => { f.page.setDefaultTimeout(10000); return f; };

const DEFI = "66666666-6666-4666-8666-666666666666";
const TOUT = region(AUBE, { jours: () => 4 }, { ...STYLES.COMPLET, choix: 1 }).actions;
const DEBUT = [{ v: "parler", scene: "debut", choix: "commencer" }, { v: "allumer" }];
const LINA = { id: "22222222-2222-4222-8222-222222222222", name: "Lina" };
const four = { id: "w0", work: "four", region: "aube", goal: 16, weeks: 2, stones: 16, inscription: "Le premier pain était brûlé", decor: "fanions", fire: true, finishedAt: "2026-11-02T10:00:00Z", closedAt: "2026-11-02T10:00:00Z", mine: null, others: 0,
  names: [{ id: "me", name: "Camille", me: true }, { id: LINA.id, name: "Lina", me: false }] };
/** La plus courte suite de gestes gagnante, sans outil : les règles du jeu la trouvent, l'essai ne la récite pas. */
function gagnants(ep) {
  const vus = new Set(), file = [{ e: Atlas.epreuveDebut(ep, null), g: [] }];
  for (const { e, g } of file) for (const c of ["avancer", "tenir", "souffler"]) {
    if (!Atlas.permis(ep, e, c)) continue;
    const n = Atlas.epreuveTour(ep, e, c), fin = Atlas.issue(ep, n), cle = JSON.stringify(n);
    if (fin === "franchi" || fin === "reconnu") return [...g, c];
    if (!fin && !vus.has(cle)) { vus.add(cle); file.push({ e: n, g: [...g, c] }); }
  }
  throw new Error("épreuve sans issue");
}
const signes = (page, quoi) => page.locator(`.at-lueurs [data-signe="${quoi}"]`);
const appels = (page, nom) => page.evaluate((n) => window.__connected.rpcCalls.filter(([x]) => x === n).map(([, p]) => p), nom);
const adresse = (page) => page.evaluate(() => location.pathname + location.search);
/** Bâtir librement demande le troisième rang du savoir Ouvrage. */
const savant = (depart, ouvrage) => ({ ...depart, etat: { ...depart.etat, savoirs: { ...depart.etat.savoirs, ouvrage: ouvrage || depart.etat.savoirs.ouvrage } } });
/** depart : les actions de l'Atlas déjà jouées. rpc : ce que le serveur sait de la Cordée ; « absente » : il n'a pas la migration. */
const jouer = (chemin, { actions = DEBUT, elan = 14, rpc = {}, drapeau = true, changer = null, ouvrage = 0, ...reste } = {}) => ouvrir("regulier", null, { ...reste, depart: savant(partie(actions, { elan }), ouvrage), changer: (d) => {
  if (drapeau) d.flags["screens.cordee_commune"] = d.rpc.titan_feature_flags_v1.flags["screens.cordee_commune"] = true;
  if (rpc !== "absente") Object.assign(d.rpc, { titan_crew_v1: { crew: null, built: [], invites: [], duo: null, monday: "2026-12-21" }, titan_friend_cairns_v1: [], titan_cairn_word_v1: { ok: true }, titan_defi_result_v1: [], ...rpc });
  changer?.(d);
} }).then(async (f) => { bref(f); await f.aller(chemin); return f; });

test("le cairn d'une relation et le four de la Cordée se voient sur la carte, et la feuille du lieu dit qui et quoi", async () => {
  const f = await jouer("/adventure", { rpc: { titan_friend_cairns_v1: [{ place: "hameau", kind: "cairn", word: "courage", who: LINA }, { place: "hameau", kind: "banc", word: null, who: LINA }], titan_crew_v1: { crew: null, built: [four], invites: [] } } }), { page } = f;
  try {
    await carte(page);
    await signes(page, "cairn").waitFor(); await signes(page, "ouvrage").waitFor();
    assert.equal(await signes(page, "cairn").count(), 1, "un banc n'est pas un cairn");
    assert.match(await page.locator("[data-at-feuille] [data-cairn]").innerText(), /Lina.*Courage/);
    await axe(page, "carte de la Cordée");
    // La vignette mène au lieu, comme le nom du lieu : elle se touche au doigt, et le clavier passe par le nom.
    await signes(page, "ouvrage").click();
    await page.locator('[data-at="cordee-ouvrage"]').click();
    const bati = page.locator("[data-ouvrage-bati]");
    await bati.waitFor();
    assert.match(await bati.innerText(), /Le premier pain était brûlé/);
    assert.match(await bati.innerText(), /Toi et Lina/);
    assert.ok(await bati.locator("img").evaluate((i) => i.decode().then(() => i.naturalWidth > 0)), "l'image de l'ouvrage s'affiche");
    await axe(page, "ouvrage bâti");
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("bâtir son cairn propose un mot de la liste ; il se change et se retire", async () => {
  const f = await jouer("/adventure", { ouvrage: 3 }), { page } = f;
  try {
    await carte(page);
    await page.locator('[data-at-feuille] [data-at="libre"]').click();
    await feuille(page).getByRole("button", { name: /Un cairn/ }).click();
    const mots = page.getByRole("dialog", { name: "Laisser un mot sur ton cairn" });
    await mots.waitFor();
    assert.equal(await mots.locator("input[type=text], textarea").count(), 0, "aucun mot libre : personne ne peut blesser");
    await mots.getByText("Bravo", { exact: true }).click();
    await page.waitForFunction(() => window.__connected.rpcCalls.some(([n]) => n === "titan_cairn_word_v1"));
    assert.deepEqual(await appels(page, "titan_cairn_word_v1"), [{ p_region: "aube", p_place: "hameau", p_word: "bravo" }]);
    await signes(page, "cairn").waitFor();
    await refermee(page);
    await page.locator('[data-at="cordee-mot"]').click();
    await mots.waitFor();
    await mots.getByText("Aucun mot", { exact: true }).click();
    await page.waitForFunction(() => window.__connected.rpcCalls.filter(([n]) => n === "titan_cairn_word_v1").length === 2);
    assert.equal((await appels(page, "titan_cairn_word_v1"))[1].p_word, "");
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("une épreuve pour un défi s'ouvre depuis son lien, ne bouge ni le personnage ni son Élan, et se renvoie si le réseau manque", async () => {
  const f = await jouer(`/adventure?defi=${DEFI}&epreuve=renard`, { rpc: { titan_defi_result_v1: { __error: { message: "Failed to fetch" } } } }), { page } = f;
  try {
    const duel = plein(page, "epreuve");
    await duel.locator("[data-coup]").first().waitFor();
    assert.equal(await adresse(page), "/adventure", "rouvrir la page ne rejoue pas l'épreuve");
    const gestes = gagnants(AUBE.epreuves.renard);
    for (const g of gestes) await duel.locator(`[data-coup="${g}"]`).click();
    await duel.locator("[data-renvoyer]").waitFor();
    await page.evaluate(() => { window.__connected.fx.rpc.titan_defi_result_v1 = []; });
    await duel.locator("[data-renvoyer]").click();
    await duel.getByRole("link", { name: "Voir le défi" }).waitFor();
    const envois = await appels(page, "titan_defi_result_v1");
    assert.deepEqual(envois.at(-1), { p_challenge: DEFI, p: { moves: gestes, tool: "" } });
    assert.equal(envois.length, 2);
    await axe(page, "fin d'une épreuve pour un défi");
    await duel.locator("[data-fin]").click();
    await refermee(page);
    const s = await page.evaluate(() => window.atlasSrv.tout);
    assert.ok(!s.appels.includes("tenter"), "l'histoire n'a pas bougé"); assert.equal(s.etat.elan, 14);
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("une épreuve réussie dans l'histoire se laisse en défi : la Communauté l'ouvre toute prête", async () => {
  const i = TOUT.findIndex((a) => a.v === "tenter"), { gestes } = TOUT[i];
  const f = await jouer("/adventure", { actions: TOUT.slice(0, i) }), { page } = f;
  try {
    await carte(page);
    await page.locator('[data-at-feuille] [data-at="epreuve"]').click();
    const duel = plein(page, "epreuve");
    await duel.locator("[data-coup]").first().waitFor();
    for (const g of gestes) await duel.locator(`[data-coup="${g}"]`).click();
    const lien = duel.getByRole("link", { name: "Laisser en défi" });
    await lien.waitFor();
    assert.match(await lien.getAttribute("href"), /^\/social\?vue=defis&epreuve=(renard|cerf|pierres|veilleur)$/);
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("sans la migration, sans le drapeau, ou avec un drapeau en retard : l'histoire reste entière", async () => {
  for (const cas of [{ rpc: "absente" }, { drapeau: false }]) {
    const f = await jouer("/adventure", { ouvrage: 3, ...cas }), { page } = f;
    try {
      await carte(page);
      assert.equal(await page.locator(".at-signe, [data-cairn], [data-at^='cordee']").count(), 0);
      if (cas.drapeau === false) assert.deepEqual([await appels(page, "titan_crew_v1"), await appels(page, "titan_friend_cairns_v1"), await page.evaluate(() => Boolean(window.TitanAtlasCommune))], [[], [], false]);
      await page.locator('[data-at-feuille] [data-at="libre"]').click();
      await feuille(page).getByRole("button", { name: /Un cairn/ }).waitFor();
      assert.deepEqual(f.erreurs, []);
    } finally { await f.context.close(); }
  }
  const f = await jouer("/adventure", { drapeau: false, rpc: { titan_friend_cairns_v1: [{ place: "hameau", kind: "cairn", word: null, who: LINA }] } }), { page } = f;
  try {
    await carte(page);
    await page.evaluate(() => { const vrai = window.titanFlags.enabled; window.titanFlags.enabled = (n, d) => n === "screens.cordee_commune" || vrai.call(window.titanFlags, n, d); window.dispatchEvent(new CustomEvent("titan:flags-updated")); });
    await signes(page, "cairn").waitFor();
    assert.match(await page.locator("[data-cairn]").innerText(), /Le cairn de Lina/);
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("un serment tient en cinq jours par semaine au plus : un objectif de sept jours ne se grave pas, et l'écran dit pourquoi", async () => {
  const but = (id, title, target) => ({ id, title, metric: "days", target, start_date: "2026-12-21", end_date: "2026-12-27", archived_at: null, created_at: "2026-12-20T10:00:00Z" });
  const f = await jouer("/adventure", { actions: TOUT, drapeau: false, changer: (d) => { d.goals = [but("11111111-1111-4111-8111-111111111111", "Bouger trois jours", 3), but("11111111-1111-4111-8111-111111111112", "Bouger tous les jours", 7)]; } }), { page } = f;
  try {
    await carte(page);
    await page.locator('[data-at-feuille] [data-at="serment"]').click();
    const choix = feuille(page);
    await choix.getByRole("button", { name: "Bouger trois jours" }).waitFor();
    assert.equal(await choix.getByRole("button", { name: "Bouger tous les jours" }).count(), 0);
    assert.match(await choix.innerText(), /Un serment tient en cinq jours par semaine au plus\./);
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});
