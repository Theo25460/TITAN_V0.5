// N9, les outils du coach : les rapports PDF à son nom, le tableau du mois, l'invitation par lien et la liste. Comptes et sportifs inventés
// (tools/visual/tournee-demo.mjs), réseau coupé, serveur simulé. Le jour est fixé : jeudi 14 janvier 2027.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { demarrer, ouvrir as ouvrirPage } from "./_progres.mjs";
import { audit, choisir, feuilleAvec, fermees, lu, tient } from "./_coaching.mjs";
import { tournee } from "../../tools/visual/tournee-demo.mjs";
demarrer();
const JEUDI = new Date("2027-01-14T10:00:00Z"), TAILLES = [[390, 844], [1440, 900]], OUTILS = { "screens.coach_reports": true, "screens.coach_invites": true, "screens.coachtools": true, "screens.coachanalysis": true, "screens.coachexport": true };
const ouvrir = async (n, { width = 1440, height = 900, drapeaux = {}, changer = null, chemin = "/coaching?vue=coach", offre = "coach_pro", places = 60, ...suite } = {}) => {
  const o = await ouvrirPage("coach", chemin, { width, height, now: JEUDI, ...suite, changer: (d) => { tournee(d, JEUDI, n, { drapeaux: { ...OUTILS, ...drapeaux }, offre, places }); changer?.(d); } });
  o.page.setDefaultTimeout(10000);
  return o;
};
const appels = (page, nom) => page.evaluate((nom) => window.__connected.rpcCalls.filter(([x]) => x === nom).map(([, a]) => a), nom);
const fichier = async (page, geste) => { const [f] = await Promise.all([page.waitForEvent("download"), geste()]); return { nom: f.suggestedFilename(), octets: readFileSync(await f.path()) }; };
const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

for (const [width, height] of TAILLES) test(`trois rapports au nom du coach : lus un à un, puis dans un seul fichier, à ${width} px`, async () => {
  const { page, context, erreurs } = await ouvrir(5, { width, height });
  try {
    await page.locator("[data-rapports-ouvrir]").click();
    await page.locator('dialog[open] [data-choix="pdf"]').click();
    const f = page.locator("[data-rapports]");
    await f.locator("[data-rapport-tous]").waitFor();
    assert.equal(await f.locator("[data-rapport-preparer]").isDisabled(), true, "personne n'est choisi d'avance");
    // L'en-tête : un nom, un logo, gardés sur l'appareil.
    await f.locator("[data-rapport-entete]").click();
    const g = feuilleAvec(page, "[data-logo]");
    await g.locator('[name="nom"]').fill("Studio des Cimes");
    await g.locator("[data-logo-fichier]").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PIXEL });
    await g.locator(".co-logo").waitFor();
    await audit(page, "dialog[open]");
    await g.locator("[type=submit]").click();
    await f.locator("[data-rapport-entete]").filter({ hasText: "Studio des Cimes" }).waitFor();
    for (const nom of ["Aya Morel", "Basile Suzuki", "Chloé Novak"]) await f.locator("label").filter({ hasText: nom }).locator("input").check();
    assert.equal(await tient(page), true);
    await audit(page, "dialog[open]");
    await f.locator("[data-rapport-preparer]").click();
    // Aucun fichier tant que chaque texte n'a pas été relu.
    for (const [k, nom] of ["Aya Morel", "Basile Suzuki", "Chloé Novak"].entries()) {
      await f.locator("[data-rapport-de]").filter({ hasText: nom }).waitFor();
      assert.match(await lu(f), new RegExp(`Rapport ${k + 1} sur 3, du 1er au 14 janvier 2027`));
      assert.equal(await f.locator("[data-rapport-fichiers]").count(), 0);
      const z = f.locator("textarea"), dit = (await z.inputValue()).replace(/[\u00a0\u202f]/g, " ");
      assert.match(dit, new RegExp(`^Bonjour ${nom.split(" ")[0]},\\n\\nDu 1er au 14 janvier 2027, tu as noté \\d+ séances?, pour .+\\.\\n`));
      assert.doesNotMatch(dit, /effort|fatigue|douleur|blessure/i);
      if (!k) { await z.fill(`${dit}\nBelle régularité.`); assert.equal(await tient(page), true); await audit(page, "dialog[open]"); }
      await f.locator(k === 1 ? "[data-rapport-passer]" : "[data-rapport-relu]").click();
    }
    await f.locator("[data-rapport-fin]").waitFor();
    assert.match(await lu(f), /2 rapports relus[\s\S]*Basile Suzuki\s+Laissé de côté/);
    const z = await fichier(page, () => f.locator("[data-rapport-fichiers]").click());
    assert.equal(z.nom, "Rapports 2027-01.zip");
    const t = z.octets.toString("latin1");
    assert.equal((t.match(/%PDF-1\.4/g) || []).length, 2);
    for (const dit of ["(Studio des Cimes)", "/DCTDecode", "Belle r\\351gularit\\351.", "(Du 1er au 14 janvier 2027)", "(1er au 3 janv.)", "(4 au 10 janv.)", "(11 au 14 janv.)"]) assert.ok(t.includes(dit), dit);
    await fermees(page);
    // L'en-tête reste, pour ce compte et sur cet appareil.
    assert.equal(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("titan_coach_entete_v1:")).length), 1);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("depuis le bilan d'un sportif : un PDF ; le partage retiré entre-temps, rien ne sort", async () => {
  const { page, context, erreurs } = await ouvrir(5);
  try {
    await page.locator("[data-tour] [data-sportif] a").first().click();
    await page.locator("[data-bilan-ouvrir]").first().click();
    await page.locator("[data-rapport-pour]").click();
    const f = page.locator("[data-rapports]");
    await choisir(page, f, "periode", "quatre");
    await f.locator("[data-rapport-preparer]").click();
    await f.locator("[data-rapport-relu]").click();
    await f.locator("[data-rapport-fin]").waitFor();
    await page.evaluate(() => { window.__connected.fx.rpc.titan_coach_portal.cases.snapshot.links[0].revision = 99; });
    await f.locator("[data-rapport-fichiers]").click();
    await page.waitForFunction(() => /Le partage a changé pour/.test(document.querySelector("[data-rapports] [data-erreur]")?.textContent.replace(/\s/g, " ") || ""));
    assert.equal(await f.locator("[data-rapport-fichiers]").isDisabled(), true);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("l'effort partagé avec le coach n'entre ni dans le rapport, ni dans le tableau", async () => {
  const { page, context } = await ouvrir(5, { changer: (d) => { for (const c of Object.values(d.rpc.titan_coach_portal.cases.sessions.cases)) for (const s of c.rows) s.details = { ...s.details, bio: { rpe: 9 }, note: "SECRET" }; } });
  try {
    await page.locator("[data-rapports-ouvrir]").click();
    await page.locator('dialog[open] [data-choix="pdf"]').click();
    const f = page.locator("[data-rapports]");
    await f.locator("label").filter({ hasText: "Aya Morel" }).locator("input").check();
    await f.locator("[data-rapport-preparer]").click();
    await f.locator("textarea").waitFor();
    assert.doesNotMatch(await lu(f), /effort|SECRET|9 sur 10/i);
    await f.locator("[data-rapport-relu]").click();
    const p = await fichier(page, () => f.locator("[data-rapport-fichiers]").click());
    assert.equal(p.nom, "Rapport Aya Morel 2027-01.pdf");
    assert.doesNotMatch(p.octets.toString("latin1"), /effort|SECRET|ressenti/i);
    await fermees(page);
    await page.locator("[data-rapports-ouvrir]").click();
    await page.locator('dialog[open] [data-choix="mois"]').click();
    const c = await fichier(page, () => page.locator('dialog[open] [data-choix="2026-12"]').click()), lignes = c.octets.toString("utf8").replace("\uFEFF", "").trim().split("\r\n");
    assert.equal(c.nom, "Tableau du mois 2026-12.csv");
    assert.equal(lignes.length, 6);
    assert.match(lignes[0], /^"Sportif";"Séances";"Temps \(min\)";"Séances sans durée";"Jours actifs";"Prévues acceptées";"Prévues faites";"Refusées"$/);
    assert.match(lignes.find((l) => l.startsWith('"Aya Morel"')), /^"Aya Morel";"[1-9]\d*";"\d+"/);
    const b = (await appels(page, "titan_coach_board_v1")).at(-1).p_data;
    assert.deepEqual([b.days.length, b.planned_from], [32, "2026-12-01"], "une lecture pour tout le monde");
  } finally { await context.close(); }
});

for (const [width, height] of TAILLES) test(`une liste collée : un lien par personne, aucun nom ne quitte l'appareil, à ${width} px`, async () => {
  const { page, context, erreurs } = await ouvrir(5, { width, height, places: 8 });
  try {
    await page.locator("[data-inviter-plusieurs]").click();
    const f = page.locator("[data-plusieurs]");
    await f.locator("[data-plusieurs-fichier]").setInputFiles({ name: "club.csv", mimeType: "text/csv", buffer: Buffer.from("Nom;E-mail\r\nZoé Martin;zoe@exemple.fr\r\nLéo Petit;\r\nGrimpeur38;\r\nTom Blanc;\r\n", "latin1") });
    await f.getByText("4 personnes dans la liste").waitFor();
    // Trois places, quatre personnes : l'écran le dit avant d'essayer.
    assert.equal(await f.locator("[data-plusieurs-creer]").isDisabled(), true);
    assert.match(await lu(f.locator("[data-erreur]")), /4 personnes choisies pour 3 places libres/);
    await f.locator("label").filter({ hasText: "Tom Blanc" }).locator("input").uncheck();
    assert.equal(await tient(page), true);
    await audit(page, "dialog[open]");
    await f.locator("[data-plusieurs-creer]").click();
    await f.locator("[data-plusieurs-faits]").waitFor();
    assert.equal(await lu(f.locator("[data-plusieurs-faits]")), "3 invitations prêtes");
    assert.deepEqual(await appels(page, "titan_coach_invites_v1"), [{ p_count: 3 }]);
    assert.doesNotMatch(await page.evaluate(() => JSON.stringify(window.__connected.rpcCalls)), /Zoé|zoe@|Léo|Tom Blanc/);
    await audit(page, "dialog[open]");
    // Le message préparé dit le prénom quand il est sûr ; sinon « Bonjour, », sans rien deviner. Un lien par personne.
    await page.evaluate(() => { window.partages = []; Object.defineProperty(navigator, "share", { configurable: true, value: async (x) => { window.partages.push(x.text); } }); });
    for (const k of [1, 2]) { await f.locator(`[data-plusieurs-envoyer="${k}"]`).click(); await page.waitForFunction((n) => window.partages.length === n, k); }
    const mots = await page.evaluate(() => window.partages);
    assert.match(mots[0], /^Bonjour Léo,\n\n.+#invitation=[0-9a-f]{48}$/);
    assert.match(mots[1], /^Bonjour,\n\n.+#invitation=[0-9a-f]{48}$/);
    assert.notEqual(mots[0].split("#")[1], mots[1].split("#")[1]);
    const c = await fichier(page, () => f.locator("[data-plusieurs-liste]").click()), lignes = c.octets.toString("utf8").trim().split("\r\n");
    assert.equal(lignes.length, 4);
    assert.match(lignes[1], /^"Zoé Martin";"zoe@exemple\.fr";"http:\/\/127\.0\.0\.1:\d+\/coaching#invitation=[0-9a-f]{48}";/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("le lien ouvre l'accord chez le sportif, une fois, et disparaît de l'adresse ; sans compte, il attend", async () => {
  const code = "a1b2c3".repeat(8), chemin = `/coaching#invitation=${code}`;
  const { page, context, erreurs } = await ouvrirPage("coach", chemin, { width: 390, height: 844, now: JEUDI, changer: (d) => { tournee(d, JEUDI, 0, { drapeaux: OUTILS }); d.rpc.titan_coach_portal.cases.preview = { coach_name: "Camille Roy" }; } });
  try {
    const f = feuilleAvec(page, "[data-accord]");
    await f.waitFor();
    assert.match(await lu(f), /Partager avec Camille Roy/);
    assert.equal(await page.evaluate(() => location.pathname + location.search + location.hash), "/coaching");
    assert.deepEqual((await appels(page, "titan_coach_portal")).filter((a) => a.p_action === "preview").map((a) => a.p_data.token), [code]);
    assert.equal(await page.evaluate(() => sessionStorage.getItem("titan_invitation_coach_v1")), null);
    assert.deepEqual((await appels(page, "titan_coach_portal")).filter((a) => a.p_action === "accept"), [], "rien n'est accepté à sa place");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
  const v = await ouvrirPage(null, chemin, { width: 390, height: 844 });
  try {
    await v.page.getByText("Un coach t’invite").waitFor();
    assert.doesNotMatch(await v.page.evaluate(() => document.documentElement.outerHTML + location.href), new RegExp(code), "le code ne passe dans aucune adresse");
    assert.equal(await v.page.evaluate(() => sessionStorage.getItem("titan_invitation_coach_v1")), code);
  } finally { await v.context.close(); }
});

test("sans Coach Ultra ou drapeaux fermés : ni rapport ni liste ; le code d'avant marche toujours, et le lien suit son drapeau", async () => {
  for (const [cas, o, lien] of [["Coach", { offre: "coach" }, 1], ["fermé", { drapeaux: { "screens.coach_reports": false, "screens.coach_invites": false } }, 0]]) {
    const { page, context, erreurs } = await ouvrir(5, o);
    try {
      await page.locator("[data-signaux]").waitFor();
      assert.equal(await page.locator("[data-rapports-ouvrir], [data-inviter-plusieurs]").count(), 0, cas);
      await page.locator("[data-invite]").first().click();
      const f = feuilleAvec(page, "#co-token");
      await f.waitFor();
      assert.equal(await f.locator("#co-lien").count(), lien, cas);
      assert.match(await f.locator("#co-token").inputValue(), /^[0-9a-f]{48}$/);
      if (lien) assert.match(await f.locator("#co-lien").inputValue(), /\/coaching#invitation=[0-9a-f]{48}$/);
      await audit(page, "dialog[open]");
      assert.deepEqual(erreurs, [], cas);
    } finally { await context.close(); }
  }
});
