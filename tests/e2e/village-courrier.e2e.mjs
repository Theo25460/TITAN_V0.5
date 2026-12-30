// Le courrier du village : la boîte aux lettres, une réponse, la fiche d'un habitant, l'album depuis l'arbre, et les annonces dans la cloche.
import assert from "node:assert/strict";
import { test } from "node:test";
import { axe, demarrer, feuille, ouvrir, partie, plat, refermee } from "./_village.mjs";
demarrer();

const vieux = (o = {}) => partie({ il_y_a: 40, actifs: Array.from({ length: 20 }, (_, i) => i * 2), ...o });
const annonce = (o = {}) => ({ id: "00000000-0000-4000-8000-00000000c001", title: "Le village est ouvert", message: "Il t’attend dans l’Aventure.\nBonne visite.", type: "info", placement: "mailbox", priority: 0, starts_at: new Date(Date.now() - 36e5).toISOString(), ends_at: null, is_active: true, ...o });
async function village(t, { annonces = [], ...options } = {}) {
  const f = await ouvrir({ liste: true, reglesDuSite: false, depart: await vieux(), changerAussi: (d) => { d.announcements = annonces; }, ...options });
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  return f;
}
const boite = (page) => page.locator('[data-rang="boite"]'), courriers = (page) => feuille(page).locator('[data-vi="courrier"]'), texte = async (l) => plat(await l.innerText());

test("la boîte annonce ce qui est neuf ; un courrier ouvert ne l'est plus, même après un rechargement", async (t) => {
  const vieille = annonce({ id: "00000000-0000-4000-8000-00000000c002", title: "Une vieille nouvelle", starts_at: new Date(Date.now() - 20 * 86400000).toISOString() });
  const { page, serveur } = await village(t, { annonces: [annonce(), vieille], depart: await partie({ il_y_a: 10, actifs: [0, 2, 4, 6, 8] }) });
  await boite(page).getByText(/^\d+ courriers? à lire$/).waitFor();
  const n = Number((await texte(boite(page))).match(/(\d+) courrier/)[1]);
  await boite(page).click();
  await courriers(page).first().waitFor();
  assert.equal(await courriers(page).count(), n, "le courrier de plus de deux semaines est rangé");
  await feuille(page).getByRole("button", { name: "Plus anciens" }).click();
  assert.equal(await courriers(page).count(), n + 1);
  assert.match(await texte(courriers(page).last()), /^Une vieille nouvelle/);
  assert.equal(await courriers(page).last().evaluate((e) => e === document.activeElement), true, "le clavier est sur le premier ancien");
  assert.equal(await feuille(page).getByRole("button", { name: "Plus anciens" }).count(), 0);
  assert.ok(n > 2);
  assert.match(await texte(courriers(page).first()), /^Le village est ouvert/, "le plus récent d'abord");
  assert.match(await texte(courriers(page).nth(1)), /^Un mot de /);
  await axe(page);
  await courriers(page).first().click();
  await feuille(page).getByText("Bonne visite.").waitFor();
  await feuille(page).getByRole("button", { name: "Tout le courrier" }).click();
  await courriers(page).first().waitFor();
  assert.equal(await courriers(page).locator("[data-alerte]").count(), n - 1);
  await page.reload();
  await boite(page).getByText(`${n - 1} courriers à lire`).waitFor();
  // Sans TITAN+, aucune lettre et aucun bilan ne part au compte.
  assert.ok((await serveur()).memoire.every((x) => !x.lettres && !x.bilans && !x.pages));
});

test("TITAN+ : une lettre pose une question ; la réponse se donne une fois et suit le compte", async (t) => {
  const depart = await vieux(), jour = depart.V.plus(depart.etat.ouvert, 12);
  const { page, serveur } = await village(t, { depart, plus: true, recu: { lettres: [{ id: "joren/matin-ou-soir", jour }] } });
  await boite(page).click();
  await feuille(page).getByRole("button", { name: "Plus anciens" }).click();
  await courriers(page).filter({ hasText: "Une lettre de Joren" }).click();
  await feuille(page).getByRole("button", { name: "Le soir" }).click();
  await feuille(page).getByText(/^Ta réponse\s*: Le soir$/).waitFor();
  assert.equal(await feuille(page).locator('[data-vi="repondre"]').count(), 0);
  await axe(page);
  await page.waitForFunction(() => window.villageSrv.tout.recu.lettres.find((x) => x.id === "joren/matin-ou-soir").choix === "soir");
  const { recu } = await serveur();
  assert.ok(recu.bilans.length >= 1, "le bilan du mois fini est arrivé seul");
  await page.reload();
  await boite(page).click();
  await feuille(page).getByRole("button", { name: "Plus anciens" }).click();
  await courriers(page).filter({ hasText: "Une lettre de Joren" }).click();
  await feuille(page).getByText(/^Ta réponse\s*: Le soir$/).waitFor();
});

test("la fiche d'un habitant : ce qu'il dit, qui il est, depuis quand ; ceux qui ne sont pas là restent une surprise", async (t) => {
  const { page } = await village(t);
  await page.waitForFunction(() => window.TitanVillageLettres && window.TitanVillageEtat.dossier()?.complet); // les textes et le journal sont là
  await page.locator('[data-rang="gens"]').click();
  const nombre = await feuille(page).locator('[data-vi="parler"]').count();
  assert.ok(nombre >= 2 && nombre < 12);
  await feuille(page).locator('[data-vi="parler"][data-id="joren"]').click();
  assert.match(await texte(feuille(page).locator("[data-registre]")), /^Joren arrive toujours un peu en retard\. Au village depuis le \d+(er)? \S+/);
  const evenements = await feuille(page).locator(".lig").count();
  assert.ok(evenements >= 1 && evenements <= 3, String(evenements));
  await axe(page);
});

test("un bâtiment : combien de temps à ton rythme, en petit, sous son niveau", async (t) => {
  const depart = await partie({ il_y_a: 60, actifs: Array.from({ length: 30 }, (_, i) => i * 2), pieces: 5000, fin: (e) => ({ ...e, paye: e.ouvert, progres: { ...e.progres, etapes: 60 } }) });
  const { page } = await village(t, { depart });
  await page.waitForFunction(() => window.TitanVillageLettres && window.TitanVillageEtat.dossier()?.complet);
  assert.match(await page.locator("header").first().innerText(), /\d\s\d{3} pièces/, "les milliers sont séparés, comme dans l'application");
  await page.locator('[data-rang="batir"]').click();
  await feuille(page).locator('[data-id="forge"]').click();
  const delai = feuille(page).locator("[data-delai]");
  assert.match(await texte(feuille(page)), /À construire 160 pièces\. Possible après \S.* Environ/, "pas construit, le prix, ce qui manque, puis le temps");
  assert.match(await texte(delai), /^Environ .+ à ton rythme$/);
  assert.ok(await delai.evaluate((e) => parseFloat(getComputedStyle(e).fontSize)) <= 16);
  await axe(page);
});

test("l'album s'ouvre depuis l'arbre ; sans TITAN+, la première page entière, puis une seule invitation", async (t) => {
  const { page } = await village(t);
  await page.locator('[data-rang="souvenirs"]').click();
  await page.locator(".vi-cadre[data-pret]").waitFor();
  const premier = await page.evaluate(() => window.TitanVillageEtat.album()[0].jour);
  // Le geste vient du cadre : le bouton « Page de l'album » d'une bulle dit seulement le jour.
  await page.frames().find((f) => f.url().includes("/village/")).evaluate((jour) => parent.postMessage({ titan: "titan-village", version: 1, type: "page", jour }, "*"), premier);
  await feuille(page).getByRole("heading", { name: "Le premier jour" }).waitFor();
  assert.equal(await feuille(page).getByRole("button", { name: "Page d’avant" }).count(), 0);
  await axe(page);
  await feuille(page).getByRole("button", { name: "Page d’après" }).click();
  await feuille(page).getByText("Avec TITAN+, les grands jours de ton village ont leur page.").waitFor();
  assert.equal(await feuille(page).getByRole("link", { name: "Voir TITAN+" }).getAttribute("href"), "/profile#titan-plus");
  assert.equal(await feuille(page).getByRole("button", { name: "Page d’après" }).count(), 0, "l'invitation ne se répète pas");
  await axe(page);
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector("dialog.feuille"));
  assert.equal(await page.locator(".vi-cadre[data-pret]").count(), 1, "l'arbre est resté ouvert derrière");
  await page.goBack();
  await page.locator('[data-rang="souvenirs"]').waitFor();
  await refermee(page);
});

test("une panne : la boîte garde ce que l'on sait, sans message d'erreur à la place", async (t) => {
  const { page } = await village(t, { depart: await partie({ actifs: [0] }) });
  await boite(page).getByText(/à lire/).waitFor();
  await page.evaluate(() => { window.villageSrv.mode = "echec"; });
  await boite(page).click();
  await courriers(page).first().waitFor();
});

test("la cloche : une maintenance en tête et une ligne sous l'en-tête le jour même ; ce qui est au village n'y est pas", async (t) => {
  const annonces = [annonce(), annonce({ id: "00000000-0000-4000-8000-00000000c002", title: "TITAN s’arrête ce soir", message: "Dix minutes, vers 23 h.", type: "maintenance", ends_at: new Date(Date.now() + 6e4).toISOString() })];
  const { page, aller } = await village(t, { annonces });
  const ligne = page.locator("[data-annonce]");
  await ligne.getByText("TITAN s’arrête ce soir").waitFor();
  await ligne.getByRole("link", { name: "Voir" }).click();
  await page.waitForURL(/\/notifications$/);
  const premiere = page.locator("[data-notification]").first();
  await premiere.getByText("Dix minutes, vers 23 h.").waitFor();
  assert.equal(await page.locator("[data-notification]").filter({ hasText: "Le village est ouvert" }).count(), 0);
  await axe(page);
  await aller("/aujourdhui");
  await page.locator("[data-annonce]").getByText("TITAN s’arrête ce soir").waitFor();
});

test("drapeau fermé : aucune annonce n'est demandée ni montrée", async (t) => {
  const { page } = await village(t, { drapeau: false, annonces: [annonce({ type: "maintenance", ends_at: new Date(Date.now() + 6e4).toISOString() })] });
  await page.locator(".cr-main").waitFor();
  await page.evaluate(() => window.dispatchEvent(new Event("titan:history-updated")));
  assert.equal(await page.locator("[data-annonce]").count(), 0);
  assert.equal(await page.evaluate(() => Boolean(window.TitanAnnonces)), false);
});
