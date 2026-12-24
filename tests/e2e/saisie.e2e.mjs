// L2 — la saisie d'une séance : les touchers comptés, « Dernière fois », le repos, les compteurs de cotation, le clavier ouvert,
// les erreurs sous le champ, le brouillon jamais perdu. Un compte de démonstration répond à la place du serveur ; aucun hôte externe n'est joint.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { connectedScript } from "../../tools/visual/fixture-connected.mjs";
import { profil } from "../../tools/visual/profils.mjs";
const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise(resolve => { const probe = createServer(); probe.listen(0, () => { const p = probe.address().port; probe.close(() => resolve(p)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(BASE + "/")).ok; } catch {} if (!ready) await new Promise(r => setTimeout(r, 100)); }
  assert.ok(ready);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

/** Un compte de démonstration. `touchers` compte les vrais appuis ; les frappes au clavier ne sont pas des touchers. */
async function ouvrir({ nom = "regulier", width = 390, height = 844, drapeaux = {} } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce", hasTouch: width < 700, isMobile: width < 700 });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  await context.addInitScript(() => { try { localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch {} });
  const data = profil(nom, { flags: "production" });
  // Une séance de démonstration du jour même déclencherait, à raison, « Une séance ressemble à celle-ci ».
  const jour = new Date().toDateString();
  data.history = data.history.filter(l => new Date(l.performed_at || l.created_at || l.date).toDateString() !== jour);
  Object.assign(data.flags, drapeaux);
  const script = connectedScript(data);
  await context.route(url => url.pathname === "/js/config.js", async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + script }); });
  const page = await context.newPage();
  const erreurs = [];
  page.on("pageerror", e => erreurs.push(e.message));
  const aller = async chemin => {
    await page.goto(BASE + chemin, { waitUntil: "load" });
    await page.waitForFunction(() => window.state?.user && window.titanShell);
    await page.waitForFunction(() => window.titanCloudHistoryLoadedAt, null, { timeout: 8000 });
  };
  let touchers = 0;
  const toucher = async cible => { touchers++; const l = typeof cible === "string" ? page.locator(cible).first() : cible; await (width < 700 ? l.tap() : l.click()); };
  return { page, context, aller, erreurs, toucher, combien: () => touchers };
}
const enregistrees = page => page.evaluate(() => window.state.history.length);
const derniere = page => page.evaluate(() => [...window.state.history].sort((a, b) => Date.parse(b.created_at || b.performed_at) - Date.parse(a.created_at || a.performed_at))[0]);
const attendre = (page, n) => page.waitForFunction(x => window.state.history.length > x, n, { timeout: 8000 });

test("SEA-02 : refaire une séance identique, de l'Accueil à « enregistrée », en trois touchers", async () => {
  const { page, context, aller, toucher, combien, erreurs } = await ouvrir();
  try {
    await aller("/aujourdhui");
    const avant = await enregistrees(page);
    await toucher('.asc-tabbar a[href="/training"]');
    const tuile = page.locator("dialog.feuille [data-refaire]").first();
    await tuile.waitFor();
    const source = await tuile.getAttribute("data-refaire");
    await toucher(tuile);
    await page.locator(".saisie").waitFor();
    await toucher('[data-act="save"]');
    await attendre(page, avant);
    assert.equal(combien(), 3);
    const [nouvelle, modele] = await page.evaluate(id => { const h = [...window.state.history]; const m = h.find(l => [l.client_event_id, l.id].map(String).includes(id)); return [h.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0], m]; }, source);
    assert.equal(nouvelle.sport, modele.sport);
    assert.equal(Number(nouvelle.duration_minutes ?? nouvelle.duration), Number(modele.duration_minutes ?? modele.duration));
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("L10 : chaque champ et chaque puce de la saisie se touche sur 44 px, « 1 h » compris", async () => {
  const { page, context, aller } = await ouvrir({ width: 360, height: 780 });
  try {
    for (const sport of ["running", "muscu_gym", "swimming", "bouldering", "cycling"]) {
      await aller(`/training?sport=${sport}`);
      await page.locator(".saisie .duree input").first().waitFor();
      const petites = await page.evaluate(() => [...document.querySelectorAll("main :is(a[href], button, input:not([type=hidden]), select, textarea)")].filter((e) => e.checkVisibility({ visibilityProperty: true })).flatMap((e) => {
        e.scrollIntoView({ block: "center" });
        const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
        // La zone qui répond au doigt : l'élément, ce qu'il déborde, et l'étiquette qui l'entoure.
        const mien = (a, b) => { const t = document.elementFromPoint(a, b); return Boolean(t) && (e.contains(t) || t.closest("label")?.control === e); };
        const long = (dx, dy) => { let n = 0; while (n < 60 && mien(x + dx * (n + 0.5), y + dy * (n + 0.5))) n += 0.5; return n; };
        const l = long(1, 0) + long(-1, 0), h = long(0, 1) + long(0, -1);
        return l >= 43.5 && h >= 43.5 ? [] : [`${e.getAttribute("aria-label") || e.innerText || e.id} : ${l} × ${h}`];
      }));
      assert.deepEqual(petites, [], sport);
    }
  } finally { await context.close(); }
});

test("la première séance : cinq touchers, clavier compris", async () => {
  const { page, context, aller, toucher, combien, erreurs } = await ouvrir({ nom: "nouveau" });
  try {
    await aller("/aujourdhui");
    const avant = await enregistrees(page);
    await toucher('.asc-tabbar a[href="/training"]');
    await toucher('dialog.feuille a[href="/training?sport=running"]');
    await page.locator(".saisie").waitFor();
    await toucher('[data-k="distance"]');
    await page.keyboard.type("5,2");
    await toucher('[data-k="durM"]');
    await page.keyboard.type("31");
    assert.match(await page.locator("#derived").innerText(), /5:58/);
    await toucher('[data-act="save"]');
    await attendre(page, avant);
    assert.equal(combien(), 5);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("SEA-03 et le drapeau : « En direct » n'existe pas quand il est fermé ; ouvert, la sélection se lit sans la couleur", async () => {
  for (const ouvert of [false, true]) {
    const { page, context, aller } = await ouvrir({ drapeaux: { "screens.live": ouvert } });
    try {
      await aller("/training?sport=running");
      await page.locator(".saisie").waitFor();
      const onglets = page.locator('main [role="tab"]');
      assert.equal(await onglets.count(), ouvert ? 2 : 0);
      if (ouvert) assert.deepEqual(await onglets.evaluateAll(l => l.map(b => [b.textContent.trim(), b.getAttribute("aria-selected"), getComputedStyle(b).backgroundColor !== "rgba(0, 0, 0, 0)"])), [["Déjà faite", "true", true], ["En direct", "false", false]]);
    } finally { await context.close(); }
  }
});

test("SEA-04 : à 360 × 640, clavier ouvert, aucun champ ne passe sous le bouton d'enregistrement", async () => {
  for (const sport of ["running", "muscu_gym", "bouldering", "tennis", "swimming"]) {
    const { page, context, aller } = await ouvrir({ width: 360, height: 640 });
    try {
      await aller(`/training?sport=${sport}`);
      await page.locator(".saisie").waitFor();
      if (sport === "muscu_gym") { await page.locator('[data-act="add-ex"]').tap(); await page.locator("dialog [data-exercice]").first().tap(); }
      await page.setViewportSize({ width: 360, height: 360 }); // le clavier d'un téléphone Android : « interactive-widget=resizes-content »
      const champs = page.locator(".saisie input, .saisie textarea, .saisie [data-cote]");
      for (let i = 0; i < await champs.count(); i++) {
        const c = champs.nth(i);
        if (!(await c.isVisible())) continue;
        await c.focus();
        await page.waitForTimeout(30);
        const cache = await c.evaluate(e => { const r = e.getBoundingClientRect(), p = document.querySelector(".saisie-pied").getBoundingClientRect(); return { bas: r.bottom, pied: p.top, haut: r.top, vu: r.top >= 0 && r.bottom <= p.top + 1 }; });
        assert.ok(cache.vu, `${sport}, champ ${i} : ${JSON.stringify(cache)}`);
      }
    } finally { await context.close(); }
  }
});

test("SEA-07 et SEA-09 : cocher une série vide recopie la dernière fois et lance le repos ; les séries non cochées se retirent sur demande", async () => {
  const { page, context, aller, erreurs } = await ouvrir();
  try {
    await aller("/training?sport=muscu_gym");
    const avant = await enregistrees(page);
    await page.locator('[data-act="add-ex"]').tap();
    await page.locator("dialog [data-exercice]").first().tap();
    const lignes = page.locator('[role="row"][data-j]');
    const passe = (await lignes.first().locator('[data-serie="copier"]').innerText()).trim().split(/\s*×\s*/);
    await lignes.first().locator('[data-serie="coche"]').tap();
    assert.deepEqual([await lignes.first().locator('[data-serie="charge"]').inputValue(), await lignes.first().locator('[data-serie="repetitions"]').inputValue()], passe);
    const repos = page.locator('.repos [role="timer"]');
    assert.match(await repos.innerText(), /1:(30|29)/);
    await page.locator('[data-repos-pas="15"]').tap();
    assert.match(await repos.innerText(), /1:4\d/);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    assert.ok(await repos.evaluate(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), "le repos reste à l'écran");
    await lignes.nth(1).locator('[data-serie="copier"]').tap();
    assert.equal(await lignes.nth(1).locator('[data-serie="repetitions"]').inputValue(), passe[1]);
    assert.equal(await lignes.nth(1).locator('[data-serie="coche"]').getAttribute("aria-pressed"), "false");
    await page.locator('[data-act="save"]').tap();
    await page.getByRole("button", { name: "Retirer les non cochées" }).tap();
    await attendre(page, avant);
    const ex = (await derniere(page)).details.exercises[0];
    assert.equal((ex.setRows || []).length, 1, "une seule série cochée, une seule gardée");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("« Retirer les non cochées » puis « Ne rien ajouter » : les séries tapées restent, et la question n'est posée qu'une fois", async () => {
  const { page, context, aller, erreurs } = await ouvrir();
  try {
    await aller("/training?sport=muscu_gym");
    const avant = await enregistrees(page);
    await page.locator('[data-act="add-ex"]').tap();
    await page.locator("dialog [data-exercice]").first().tap();
    const lignes = page.locator('[role="row"][data-j]');
    await lignes.first().locator('[data-serie="coche"]').tap();
    await lignes.nth(1).locator('[data-serie="copier"]').tap();
    const nombre = await lignes.count(), reps = await lignes.nth(1).locator('[data-serie="repetitions"]').inputValue();
    // La séance ressemble à une autre : TITAN demande avant d'ajouter.
    await page.evaluate(() => { window.TitanSessionMatch.classify = (a, logs) => ({ b: { raw: logs[0] }, rule: "", divergences: [] }); });
    await page.locator('[data-act="save"]').tap();
    await page.getByRole("button", { name: "Retirer les non cochées" }).tap();
    await page.locator('dialog[open] [data-reponse="non"]').tap();
    await page.locator("dialog").waitFor({ state: "detached" });
    assert.equal(await lignes.count(), nombre);
    await lignes.nth(1).locator('[data-serie="repetitions"]').fill("9");
    assert.notEqual(reps, "9");
    await page.locator('[data-act="save"]').tap();
    await page.getByRole("button", { name: "Tout garder" }).tap();
    await page.locator('dialog[open] [data-reponse="oui"]').tap();
    await attendre(page, avant);
    assert.deepEqual((await derniere(page)).details.exercises[0].setRows.map(s => Number(s.reps)).slice(1, 2), [9]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("« Annuler » après « Changer » ne rend rien à un autre compte", async () => {
  const { page, context, aller } = await ouvrir();
  try {
    await aller("/training?sport=running");
    await page.locator('[data-k="distance"]').fill("12,3");
    await page.locator('[data-act="changer"]').tap();
    await page.locator('dialog input[type="search"]').fill("tennis");
    await page.locator("dialog [data-resultats] a, dialog [data-resultats] button").first().tap();
    await page.locator(".toast button").first().waitFor();
    await page.evaluate(() => { window.state.user = { ...window.state.user, id: "00000000-0000-4000-8000-0000000000ff" }; });
    await page.locator(".toast button").first().tap();
    assert.equal(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("titan_seance_draft_v3:") && k.endsWith("ff")).length), 0);
  } finally { await context.close(); }
});

test("SEA-08 et ACS-04 : cases de 48 px, valeur choisie à l'ouverture, en-têtes de colonnes, Entrée passe à la case suivante", async () => {
  const { page, context, aller } = await ouvrir();
  try {
    await aller("/training?sport=muscu_gym");
    await page.locator('[data-act="add-ex"]').tap();
    await page.locator("dialog [data-exercice]").first().tap();
    assert.equal(await page.getByRole("table").count(), 1);
    assert.equal(await page.getByRole("columnheader").count(), 5);
    const charge = page.locator('[data-j="0"] [data-serie="charge"]');
    assert.ok((await charge.boundingBox()).height >= 48);
    await charge.tap();
    await page.keyboard.type("42,5");
    await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(() => document.activeElement.dataset.serie), "repetitions");
    await charge.tap();
    await page.keyboard.type("45");
    assert.equal(await charge.inputValue(), "45", "taper remplace la valeur");
  } finally { await context.close(); }
});

test("SEA-11 : dix blocs de trois cotations en moins de douze touchers", async () => {
  const { page, context, aller, toucher, combien } = await ouvrir();
  try {
    await aller("/training?sport=bouldering");
    await page.locator(".cotations").waitFor();
    const avant = await enregistrees(page), debut = combien();
    const cotes = await page.locator(".cotations li").evaluateAll(l => l.map(li => li.firstElementChild.textContent.trim()));
    for (const [i, n] of [[0, 5], [1, 3], [2, 2]]) for (let k = 0; k < n; k++) await toucher(page.locator(`[data-cote="${cotes[i]}"][data-pas="1"]`));
    assert.match(await page.locator(".cotations-pied").innerText(), /10/);
    assert.ok(combien() - debut < 12);
    await page.locator('[data-k="durH"]').fill("1");
    await page.locator('[data-act="save"]').tap();
    await attendre(page, avant);
    const { extras } = (await derniere(page)).details;
    assert.deepEqual([extras.grades, extras.successful_routes, extras.max_done], [`${cotes[0]} ×5, ${cotes[1]} ×3, ${cotes[2]} ×2`, 10, cotes[2]]);
    // Le détail par cotation est un texte : il ne change ni l'XP ni la charge.
    const [avec, sans] = await page.evaluate(x => { const l = grades => window.titanComputeSessionRewards("bouldering", { val2: 60, extras: { ...x, ...(grades ? { grades } : {}) }, exercises: [] }, 60); return [l(x.grades), l(undefined)].map(v => JSON.stringify(v)); }, extras);
    assert.ok(JSON.parse(avec));
    assert.equal(avec, sans);
    assert.equal(await page.evaluate(() => window.titanSanitizeSessionDetails({ extras: { grades: "<b>6A</b> ×4, 6B ×2" } }, window.state.user, "bouldering").extras.grades), "6B ×2");
  } finally { await context.close(); }
});

test("SEA-12 : sur un ordinateur, le bouton termine la colonne du formulaire et Entrée enregistre", async () => {
  const { page, context, aller } = await ouvrir({ width: 1440, height: 900 });
  try {
    await aller("/training?sport=running");
    const avant = await enregistrees(page);
    // Les deux se mesurent au même instant : la page peut se redessiner entre deux mesures.
    const [bouton, curseur] = await page.waitForFunction(() => {
      const boites = ['[data-act="save"]', "[data-rpe]"].map(s => document.querySelector(s)?.getBoundingClientRect().toJSON());
      return boites.every(b => b?.width) && boites;
    }).then(h => h.jsonValue());
    assert.ok(Math.abs(bouton.x - curseur.x) <= 1 && Math.abs(bouton.width - curseur.width) <= 1, JSON.stringify({ bouton, curseur }));
    await page.locator('[data-k="distance"]').fill("8,2");
    await page.locator('[data-k="durM"]').fill("45");
    await page.keyboard.press("Enter");
    await attendre(page, avant);
  } finally { await context.close(); }
});

test("SEA-06 : l'erreur se dit sous le champ, au moment d'enregistrer, et s'efface dès qu'on corrige", async () => {
  const { page, context, aller } = await ouvrir();
  try {
    await aller("/training?sport=running");
    await page.locator('[data-k="distance"]').fill("8200");
    await page.locator('[data-k="durM"]').fill("45");
    assert.equal(await page.locator('[aria-invalid="true"]').count(), 0, "rien pendant la frappe");
    await page.locator('[data-act="save"]').tap();
    const champ = page.locator('[data-k="distance"]');
    assert.equal(await champ.getAttribute("aria-invalid"), "true");
    assert.equal(await page.evaluate(() => document.activeElement.dataset.k), "distance");
    const dit = await page.locator(`#${(await champ.getAttribute("aria-describedby")).split(" ").at(-1)}`).innerText();
    assert.match(dit, /1\s000/);
    assert.ok((await page.locator(".erreur-saisie").first().boundingBox()).y > (await champ.boundingBox()).y);
    await champ.fill("8,2");
    assert.equal(await page.locator('[aria-invalid="true"]').count(), 0);
  } finally { await context.close(); }
});

test("SEA-06 : sur un ordinateur, l'erreur reste sous les champs et la durée ne bouge pas", async () => {
  const { page, context, aller } = await ouvrir({ width: 1440, height: 900 });
  try {
    await aller("/training?sport=running");
    await page.locator('[data-k="distance"]').fill("8200");
    const duree = page.locator('[data-k="durM"]'), avant = await duree.boundingBox(), champ = await page.locator('[data-k="distance"]').boundingBox();
    await page.locator('[data-act="save"]').click();
    const erreur = await page.locator(".erreur-saisie").boundingBox();
    assert.ok(erreur.y >= champ.y + champ.height, "sous le champ");
    assert.ok(Math.abs(erreur.x - champ.x) < 2, "aligné avec lui");
    assert.deepEqual([Math.round((await duree.boundingBox()).x), Math.round((await duree.boundingBox()).y)], [Math.round(avant.x), Math.round(avant.y)]);
  } finally { await context.close(); }
});

test("le brouillon : ce qui est tapé revient après une page fermée, et un autre sport ne l'efface jamais sans le demander", async () => {
  const { page, context, aller, erreurs } = await ouvrir();
  try {
    await aller("/training?sport=running");
    await page.locator('[data-k="distance"]').fill("12,3");
    await aller("/training?sport=running");
    assert.equal(await page.locator('[data-k="distance"]').inputValue(), "12,3");
    // Un autre sport : la question nomme la séance en attente.
    await aller("/training?sport=tennis");
    const question = page.locator("dialog.feuille[open]");
    await question.waitFor();
    assert.match(await question.innerText(), /course/i);
    await question.getByRole("button", { name: /Reprendre/ }).tap();
    assert.equal(await page.locator('[data-k="distance"]').inputValue(), "12,3");
    await aller("/training?sport=tennis");
    await question.getByRole("button", { name: /nouvelle/i }).tap();
    await page.locator('[data-k="durM"]').waitFor();
    assert.match(await page.locator("h1").first().innerText(), /Tennis/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("« Changer » garde la durée et la distance d'un sport de distance à l'autre ; ce qui se perd se reprend d'un toucher", async () => {
  const { page, context, aller } = await ouvrir();
  try {
    await aller("/training?sport=running");
    await page.locator('[data-k="distance"]').fill("12,3");
    await page.locator('[data-k="durH"]').fill("1");
    const vers = async mot => { await page.locator('[data-act="changer"]').tap(); await page.locator('dialog input[type="search"]').fill(mot); await page.locator("dialog [data-resultats] a, dialog [data-resultats] button").first().tap(); await page.locator("dialog.feuille[open]").waitFor({ state: "detached" }); };
    await vers("trail");
    assert.match(await page.locator("h1").first().innerText(), /Trail/);
    assert.deepEqual([await page.locator('[data-k="distance"]').inputValue(), await page.locator('[data-k="durH"]').inputValue()], ["12,3", "1"]);
    await vers("tennis");
    assert.equal(await page.locator('[data-k="durH"]').inputValue(), "1");
    await page.locator(".toast button").first().tap();
    assert.match(await page.locator("h1").first().innerText(), /Trail/);
    assert.equal(await page.locator('[data-k="distance"]').inputValue(), "12,3");
  } finally { await context.close(); }
});

const GPX = `<?xml version="1.0"?><gpx version="1.1" creator="essai" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Boucle</name><type>running</type><trkseg>${Array.from({ length: 240 }, (_, i) => `<trkpt lat="${(45 + i * 0.00025).toFixed(6)}" lon="${(5 + Math.sin(i / 20) * 0.002).toFixed(6)}"><ele>${200 + Math.round(Math.sin(i / 30) * 20)}</ele><time>${new Date(Date.UTC(2026, 10, 20, 8, 0, i * 9)).toISOString()}</time></trkpt>`).join("")}</trkseg></trk></gpx>`;
test("SEA-26 et SEA-27 : un GPX s'importe en trois touchers ; un autre format se refuse par son nom, seulement quand on l'essaie", async () => {
  const { page, context, aller, toucher, combien, erreurs } = await ouvrir();
  try {
    await aller("/training");
    const page0 = await page.locator("main").innerText();
    assert.doesNotMatch(page0, /\.fit|\.tcx|FIT|TCX/);
    const avant = await enregistrees(page), debut = combien();
    const fichier = page.locator('input[type="file"]').first();
    await fichier.setInputFiles({ name: "sortie.fit", mimeType: "application/octet-stream", buffer: Buffer.from("x") });
    await page.waitForFunction(() => /FIT|\.fit/i.test(document.querySelector("main").innerText));
    const [choix] = await Promise.all([page.waitForEvent("filechooser"), toucher(page.locator("main label", { has: page.locator('input[type="file"]') }).first())]);
    await choix.setFiles({ name: "boucle.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(GPX) }); // le deuxième toucher : le fichier, dans l'écran du téléphone
    await page.locator(".saisie .fichier").waitFor();
    assert.match(await page.locator("h1").first().innerText(), /Course/);
    assert.equal(await page.locator(".fichier .trace svg").count(), 1);
    await toucher('[data-act="save"]');
    await attendre(page, avant);
    assert.ok(combien() - debut + 1 <= 3);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
