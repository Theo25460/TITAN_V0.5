// F20 : la crête du plan, sur la page d'un objectif, dans le site construit. Un serveur simulé répond ; aucun hôte externe.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DOUZE, PAGE, preparer } from "./_crete.mjs";
import { audit } from "./_coaching.mjs";
import { demarrer, ouvrir, plat, tenirServeur } from "./_progres.mjs";
demarrer();

async function page0(t, { largeur = 390, options = {}, ...o } = {}) {
  const f = await ouvrir("regulier", o.chemin || PAGE, { width: largeur, now: new Date(options.now || DOUZE.now), changer: (d) => preparer(d, { ...DOUZE, ...options }), ...o });
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  return f;
}
const zone = (page) => page.locator("#objectifs"), crete = (page) => page.locator(".oj-crete"), courbe = (page) => page.locator(".oj-courbe"), dit = async (l) => plat(await l.innerText());

test("la semaine en cours, ce qui est fait et ce qui reste avec Léa ; la courbe et le « comme d'habitude » s'effacent", async (t) => {
  const { page } = await page0(t);
  await crete(page).waitFor();
  assert.match(await dit(crete(page)), /^Semaine 7 sur 12 2 séances faites, encore 3 avec Léa/);
  assert.match(await dit(crete(page)), /23 nov\. Semaine 7 14 févr\./);
  assert.equal(await courbe(page).count(), 0);
  assert.match(await dit(page.locator(".oj-page > .t-texte")), /^Encore \d+ km en 40 jours\.$/);
  assert.equal(await page.locator(".oj-comptees").count(), 1, "les séances comptées restent");
});

test("drapeau fermé : la page d'avant, et rien de la crête n'est chargé ni demandé", async (t) => {
  const { page } = await page0(t, { options: { crete: false } });
  await courbe(page).waitFor();
  assert.equal(await crete(page).count(), 0);
  assert.deepEqual(await page.evaluate(() => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => /crete|chaine/.test(n))), []);
  assert.match(await dit(zone(page)), /comme d’habitude/);
});

test("le drapeau arrive tard : la courbe d'abord, puis la crête, sans recharger", async (t) => {
  const { page } = await page0(t, { drapeauxTardifs: true });
  await courbe(page).waitFor();
  await page.evaluate(() => window.laisserPasser());
  await crete(page).waitFor();
  assert.equal(await courbe(page).count(), 0);
});

test("sur un ordinateur, les séances comptées sont à droite de la crête, qui remplit sa colonne, aussi depuis la liste", async (t) => {
  for (const chemin of [PAGE, "/objectifs"]) {
    const { page } = await page0(t, { largeur: 1440, chemin });
    if (chemin !== PAGE) await page.locator(`a[href="${PAGE}"]`).click();
    await crete(page).waitFor();
    const [c, l, z, dessin] = await page.evaluate(() => {
      const r = (s) => { const x = document.querySelector(s).getBoundingClientRect(); return [x.left, x.right, x.top]; };
      return [r(".oj-crete"), r(".oj-comptees"), r("#objectifs"), document.querySelector(".oj-crete svg").viewBox.baseVal.width];
    });
    assert.ok(l[0] >= c[1] + 24, `${chemin} : à côté, pas dessous`);
    assert.ok(l[2] < c[2], `${chemin} : la liste commence en haut`);
    assert.ok(z[1] - l[1] < 2 && z[1] > 1300, `${chemin} : aucun vide à droite, ${z[1]}`);
    assert.ok(Math.abs(dessin - (c[1] - c[0])) <= 1, `${chemin} : dessinée à la taille de sa colonne, ${dessin} ${c[1] - c[0]}`);
  }
});

test("chaque semaine se lit au doigt et au clavier, sans sortir de l'écran", async (t) => {
  for (const largeur of [320, 390]) {
    const { page } = await page0(t, { largeur });
    const curseur = crete(page).locator(".gr-lecture"), bulle = crete(page).locator(".gr-bulle");
    await curseur.focus();
    await page.keyboard.press("ArrowLeft");
    assert.equal(plat(await curseur.getAttribute("aria-valuetext")), "Semaine 6, du 28 déc. au 3 janv., 5 séances faites, semaine complète");
    for (const touche of ["Home", "End"]) {
      await page.keyboard.press(touche);
      const r = await bulle.boundingBox();
      assert.ok(r.x >= 0 && r.x + r.width <= largeur, `${largeur} ${touche} ${JSON.stringify(r)}`);
    }
    const cadre = await crete(page).locator(".gr-dessin").boundingBox();
    await page.mouse.click(cadre.x + cadre.width * 0.36, cadre.y + 60);
    assert.match(plat(await curseur.getAttribute("aria-valuetext")), /^Semaine 5, .*4 séances faites, semaine complète$/);
  }
});

test("le coach s'en va, suivi fermé : la page d'avant, avec toutes les séances comptées et le même total", async (t) => {
  const avant = await page0(t), total = await dit(avant.page.locator(".oj-chiffre"));
  const { page } = await page0(t, { options: { lien: { revoked_at: "2027-01-05T10:00:00Z" } } });
  await courbe(page).waitFor();
  assert.equal(await crete(page).count(), 0);
  assert.equal(await dit(page.locator(".oj-chiffre")), total);
  assert.equal(await page.locator(".oj-comptees .lig").count(), 5);
  assert.doesNotMatch(await dit(zone(page)), /perdu|effacé|Léa/i);
});

test("le coach s'en va, suivi ouvert : ce qui a été fait reste dessiné, plus rien n'est prévu", async (t) => {
  const { page } = await page0(t, { options: { suivi: true, lien: { revoked_at: "2027-01-05T10:00:00Z" } } });
  await crete(page).waitFor();
  assert.match(await dit(crete(page)), /^Semaine 7 sur 12 2 séances faites 23 nov\./);
  assert.equal(await crete(page).locator(".ch-prevu.ch-pale").count(), 0, "les semaines à venir sont un sol bas");
});

test("le suivi s'ouvre pendant que la page est là : elle relit ce qui reste lisible", async (t) => {
  const { page } = await page0(t, { options: { lien: { revoked_at: "2027-01-05T10:00:00Z" } } });
  await courbe(page).waitFor();
  await page.evaluate(() => { const v = window.titanFlags, lire = v.enabled.bind(v); v.enabled = (cle, d) => cle === "screens.coach_followup" || lire(cle, d); dispatchEvent(new CustomEvent("titan:flags-updated")); });
  await crete(page).waitFor();
  assert.match(await dit(crete(page)), /^Semaine 7 sur 12 2 séances faites 23 nov\./);
});

test("le dernier jour : où on en est, sans réclamer les kilomètres qui manquent", async (t) => {
  for (const ouvert of [true, false]) {
    const { page } = await page0(t, { options: { crete: ouvert, faits: [3, 4, 3, 2, 4, 5, 4, 2, 5, 5, 3, 2], now: "2027-02-14T20:00:00.000Z" } });
    await (ouvert ? crete(page) : courbe(page)).waitFor();
    assert.match(await dit(page.locator(".oj-page > .t-texte")), /^Dernier jour\.$/);
  }
});

test("un plan sans coach et sans programme : la courbe, et le coach n'est demandé qu'une fois", async (t) => {
  const { page } = await page0(t, { options: { coach: false }, ajout: `;(() => { const c = window.titanClient, rpc = c.rpc.bind(c); window.demandes = []; c.rpc = (nom, a) => { if (/coach/.test(nom)) window.demandes.push(a.p_action); return rpc(nom, a); }; })();` });
  await courbe(page).waitFor();
  assert.equal(await crete(page).count(), 0);
  assert.deepEqual((await page.evaluate(() => window.demandes)).filter((a) => a === "assignments"), []);
});

test("le serveur ne répond pas : la courbe revient, puis la crête avec le réseau", async (t) => {
  const { page } = await page0(t, { ajout: `;(() => { const c = window.titanClient, rpc = c.rpc.bind(c); window.coupe = true; c.rpc = (nom, a) => (nom === "titan_coach_portal" && window.coupe ? Promise.resolve({ data: null, error: new TypeError("Failed to fetch") }) : rpc(nom, a)); })();` });
  await courbe(page).waitFor();
  assert.equal(await crete(page).count(), 0);
  await page.evaluate(() => { window.coupe = false; window.dispatchEvent(new Event("online")); });
  await crete(page).waitFor();
});

/** La table des objectifs garde ce qu'on y écrit : le serveur simulé répond sinon toujours la même ligne. */
const OBJECTIFS_ECRITS = `;(() => { const c = window.titanClient, vrai = c.from.bind(c); let ecrit = {};
  c.from = (table) => { const b = vrai(table); if (table !== "sport_goals") return b;
    const lire = b.then, dire = (r) => ({ ...r, data: Array.isArray(r.data) ? r.data.map((x) => ({ ...x, ...ecrit })) : r.data && { ...r.data, ...ecrit } });
    b.update = (v) => { ecrit = v; return b; }; b.then = (ok, non) => lire((r) => dire(r)).then(ok, non); return b; }; })();`;
test("la date de l'objectif recule : la crête suit, sans relire le coach", async (t) => {
  const { page } = await page0(t, { ajout: OBJECTIFS_ECRITS });
  await crete(page).waitFor();
  await tenirServeur(page, "titan_coach_portal");
  await page.locator("[data-menu]").click();
  await page.locator('dialog[open] [data-choix="modifier"]').click();
  await page.locator("dialog[open] #oj-end_date").fill("2027-02-28");
  await page.locator("dialog[open] [data-enregistrer]").click();
  await page.waitForFunction(() => /sur 14/.test(document.querySelector(".oj-crete h2")?.textContent || ""));
  assert.deepEqual(await page.evaluate(() => window.srv.appels.length), 0);
});

test("une semaine sans séance : elle le dit, sans plus", async (t) => {
  const { page } = await page0(t, { options: { faits: [3, 4, 3, 2, 0, 3, 2] } });
  await crete(page).waitFor();
  const rangs = await crete(page).locator("tbody tr").allTextContents();
  assert.match(plat(rangs[4]), /Aucune séance$/);
  assert.doesNotMatch(plat(await zone(page).textContent()), /manqu|raté|retard|rattrap/i);
});

for (const [nom, options] of [["4 semaines", { prevus: [3, 4, 4, 2], faits: [3, 2], now: "2026-12-02T19:00:00.000Z" }], ["24 semaines", { prevus: [3, 3, 4, 2, 4, 4, 5, 3, 4, 5, 5, 3, 5, 5, 6, 3, 5, 6, 6, 4, 6, 5, 3, 2], faits: [3, 3, 4, 2, 4, 3, 5, 3, 0, 5, 5, 3, 5, 2], now: "2027-02-24T19:00:00.000Z" }], ["premier jour", { faits: [0], now: "2026-11-23T07:00:00.000Z" }], ["dernier jour", { faits: [3, 4, 3, 2, 4, 5, 4, 2, 5, 5, 3, 2], now: "2027-02-14T20:00:00.000Z" }]])
  test(`${nom} : rien ne dépasse, à 320, 390 et 1440 px, texte agrandi compris`, async (t) => {
    for (const largeur of [320, 390, 1440]) {
      const { page } = await page0(t, { largeur, options });
      await crete(page).waitFor();
      for (const taille of ["100%", "200%"]) {
        await page.evaluate((x) => { document.documentElement.style.fontSize = x; }, taille);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${largeur} ${taille}`);
        const reperes = await crete(page).locator(".gr-x > span").evaluateAll((l) => l.map((e) => e.getBoundingClientRect()).map((r) => [r.left, r.right]));
        reperes.forEach(([g, d], i) => assert.ok(g >= 0 && d <= largeur && (!i || g >= reperes[i - 1][1] - 0.5), `${largeur} ${taille} ${JSON.stringify(reperes)}`));
      }
    }
  });

test("accessibilité de la page avec sa crête", async (t) => {
  const { page } = await page0(t);
  await crete(page).waitFor();
  await audit(page, "main");
});
