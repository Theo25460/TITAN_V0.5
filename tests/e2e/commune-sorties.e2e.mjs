// N8 : les sorties et les séances proposées. Réseau coupé, serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, envoye, fautes, feuille, lit, plat, releve } from "./_communaute.mjs";
import { DETAIL, LINA, NOE, commune, jour, sortie } from "./_commune.mjs";
demarrer();

const finir = async (f) => { assert.deepEqual(f.erreurs, []); await f.context.close(); };
const texte = async (page) => plat(await page.locator("#communaute").innerText());
const clic = (page, nom, role = "button") => page.getByRole(role, { name: nom, exact: typeof nom === "string" }).first().click();
const la = (page) => page.waitForFunction(() => window.TitanProfilSportif && window.TitanCommune && document.querySelector("#communaute")?.getAttribute("aria-busy") === "false");
const ouvrir = async (...a) => { const f = await commune(...a); await la(f.page); return f; };
const PAGE = `/social?vue=sortie&id=${sortie().id}`;

test("une sortie : le secteur pour les invités, le lieu exact et le parcours seulement pour qui vient", async () => {
  const f = await ouvrir(PAGE), { page } = f;
  const avant = await texte(page);
  assert.match(avant, /Tour du lac\. 2 h, tranquille\./);
  assert.match(avant, /Lina Moreau, propose la sortie Noé Petit Encore 4 places/);
  assert.doesNotMatch(avant, new RegExp(DETAIL.place));
  assert.equal(await page.locator(".cv-parcours").count(), 0);
  await clic(page, "J’y vais");
  assert.deepEqual(await envoye(page, "titan_outing_act_v1"), { p_outing: sortie().id, p_action: "going", p_log: null });
  await lit(page, "#communaute", /Devant le ponton des pédalos/);
  await page.locator(".cv-parcours").waitFor();
  assert.match(await texte(page), /38 km/);
  assert.match(await texte(page), /Encore 3 places/);
  assert.deepEqual(await fautes(page), []);
  assert.ok((await releve(page)).large <= 0);
  await clic(page, "Je ne peux plus venir");
  await page.waitForFunction(() => location.search === "?vue=clubs");
  await finir(f);
});

test("une sortie complète, annulée ou disparue se dit simplement", async () => {
  for (const [changer, dit] of [[{ left: 0 }, /Toutes les places sont prises/], [{ me: "going", cancelled: true }, /annulée/], [null, /Cette sortie n’existe plus/]]) {
    const f = await ouvrir(PAGE, { modele: { outings: changer ? [sortie(changer)] : [] } });
    await lit(f.page, "#communaute", dit);
    assert.equal(await f.page.getByRole("button", { name: "J’y vais" }).count(), 0);
    await finir(f);
  }
});

test("un changement d'heure ou de lieu se voit ; après la sortie, chacun peut relier sa séance", async () => {
  const f = await ouvrir(PAGE, { modele: { outings: [sortie({ me: "going", changed: ["heure", "lieu"], changedAt: jour(-0.1) })] } });
  await lit(f.page, "#communaute", /L’heure et le lieu|heure et le lieu/);
  await finir(f);
  const hier = new Date(Date.now() - 3 * 3600000).toISOString();
  const g = await ouvrir(PAGE, { modele: { outings: [sortie({ me: "going", startsAt: hier, started: true })] } }), { page } = g;
  await page.evaluate((date) => { window.state.history.unshift({ id: "77777777-0000-4000-8000-000000000001", sport: "cycling", date, duration: 100, syncStatus: "confirmed" }); window.TitanCommunaute.dessiner(); }, new Date(Date.now() - 2 * 3600000).toISOString());
  await page.locator('[data-geste="so-associer"]').first().click();
  assert.equal((await envoye(page, "titan_outing_act_v1")).p_log, "77777777-0000-4000-8000-000000000001");
  await finir(g);
});

test("proposer une sortie : ce qui est écrit reste quand on touche une puce, et chaque oubli a sa phrase", async () => {
  const f = await ouvrir("/social?vue=clubs", { modele: { outings: [] } }), { page } = f, dit = (motif) => lit(page, "dialog[open] [data-erreur]", motif);
  await clic(page, "Proposer une sortie");
  await clic(page, "Envoyer l’invitation");
  await dit(/secteur/i);
  await page.locator("#so-lieu").fill("Col des Aravis");
  await feuille(page).getByRole("button", { name: "1 h 30", exact: true }).click();
  await feuille(page).getByRole("button", { name: "Soutenue", exact: true }).click();
  assert.equal(await page.locator("#so-lieu").inputValue(), "Col des Aravis", "le secteur écrit reste");
  await clic(page, "Envoyer l’invitation");
  await dit(/rendez-vous|lieu/i);
  await page.locator("#so-precis").fill("Parking du bas");
  await clic(page, "Envoyer l’invitation");
  await dit(/Choisis au moins une relation/);
  await feuille(page).getByRole("button", { name: /^Lina/ }).click();
  await clic(page, "Envoyer l’invitation");
  const { p } = await envoye(page, "titan_outing_save_v1");
  assert.deepEqual({ area: p.area, place: p.place, minutes: p.minutes, pace: p.pace, guests: p.guests, crew: p.crew, seats: p.seats }, { area: "Col des Aravis", place: "Parking du bas", minutes: 90, pace: "soutenue", guests: [LINA], crew: false, seats: 4 });
  assert.ok(Date.parse(p.startsAt) > Date.now());
  await page.waitForFunction(() => /vue=sortie/.test(location.search));
  await lit(page, "#communaute", /Parking du bas/);
  await finir(f);
});

test("accepter une séance proposée l'écrit au planning ; la refuser ne dit rien", async () => {
  const proposition = { id: "q1", mine: false, who: { id: NOE, name: "Noé Petit", me: false }, sport: "running", day: jour(2).slice(0, 10), minutes: 45, status: "pending" };
  const f = await ouvrir("/social", { modele: { proposals: [proposition] } }), { page } = f;
  await lit(page, "[data-proposition]", /Noé te propose une séance/);
  await page.evaluate(() => { window.gardes = []; const v = window.TitanData.saveSettings; window.TitanData.saveSettings = (...a) => { window.gardes.push(a[0]); return v.apply(window.TitanData, a); }; });
  await clic(page, /^Accepter/);
  assert.deepEqual(await envoye(page, "titan_proposal_v1"), { p_action: "accepted", p: { id: "q1" } });
  await page.waitForFunction(() => window.gardes.length === 1);
  assert.match(JSON.stringify(await page.evaluate(() => window.gardes[0].schedule)), /running/);
  await page.locator("[data-proposition]").waitFor({ state: "detached" });
  await finir(f);
});
