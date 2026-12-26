// F5 : ce que voit un nouveau compte. Des formes grises dès l'ouverture, un écran vide qui annonce son contenu, une montagne par personne, et
// un message qui ne cache ni la carte de l'Aventure ni sa mission. Serveur simulé, réseau coupé.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { carte as carteAtlas, demarrer as demarrerAtlas, ouvrir as ouvrirAtlas, partie } from "./_atlas.mjs";
import { demarrer, etat, ouvrir } from "./_progres.mjs";
demarrer();
demarrerAtlas();
const MONTAGNE = /^data:image\/svg\+xml,/;
const scout = (d) => { d.rpc.titan_adventure_snapshot.avatar = "scout"; };
const cassees = (page) => page.evaluate(async () => {
  const vues = [...document.querySelectorAll("main img, .asc-avatar img")].filter((i) => i.getClientRects().length && i.loading !== "lazy");
  await Promise.all(vues.map((i) => i.decode().catch(() => {})));
  return vues.filter((i) => !i.naturalWidth).map((i) => i.getAttribute("src").slice(0, 80));
});

const PAGES = ["aujourdhui", "training", "journal", "stats", "records", "objectifs", "prevoir", "adventure", "profile", "reglages", "notifications", "social", "coaching", "boutique", "recours"];
for (const width of [390, 1440]) test(`avant les scripts, à ${width} px : chaque page montre ses formes grises, sans défilement de côté`, async (t) => {
  const f = await ouvrir("nouveau", "/aujourdhui", { width, height: 844 });
  t.after(() => f.context.close());
  // Les scripts du bas de page n'arrivent jamais : seuls ceux de l'en-tête sont servis.
  const debut = new Set(["icons", "sport-icons", "crest", "cime", "shell-nav", "passage", "profil-adresses", "theme"].map((n) => `${n}.js`));
  await f.context.route((u) => u.pathname.startsWith("/js/") && !debut.has(u.pathname.split("/").pop()), () => {});
  for (const nom of PAGES) {
    const page = await f.context.newPage();
    void page.goto(`${etat.base}/${nom}`, { waitUntil: "commit" }).catch(() => {});
    const formes = page.locator("[data-ouverture] .sq-page");
    await formes.waitFor();
    const vu = await formes.evaluate((e) => {
      const r = e.getBoundingClientRect(), traits = [...e.querySelectorAll("i, path, circle")].filter((x) => { const b = x.getBoundingClientRect(); return b.width > 3 && b.height > 3; });
      return { opacite: getComputedStyle(e.parentElement).opacity, haut: r.top, traits: traits.length, large: document.documentElement.scrollWidth <= innerWidth };
    });
    assert.equal(vu.opacite, "1", nom);
    assert.ok(vu.traits >= 4 && vu.haut < 400, `${nom} : ${JSON.stringify(vu)}`);
    assert.ok(vu.large, `${nom} déborde`);
    await page.close();
  }
});

test("une fois l'écran prêt, plus aucune forme d'attente ; aucune image cassée", async (t) => {
  const f = await ouvrir("nouveau", "/aujourdhui", { changer: scout });
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  for (const nom of ["aujourdhui", "journal", "stats", "records", "profile", "social", "notifications", "boutique"]) {
    await f.aller(`/${nom}`);
    await f.page.waitForFunction(() => !document.querySelector(".sq.la"));
    assert.deepEqual(await cassees(f.page), [], nom);
  }
});

for (const width of [390, 1440]) test(`un nouveau compte à ${width} px : Séances, Records et Communauté montrent la forme de leur contenu, après le bouton`, async (t) => {
  const f = await ouvrir("nouveau", "/journal", { width, height: 844, changer: scout });
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  for (const chemin of ["/journal", "/records", "/social"]) {
    await f.aller(chemin);
    const formes = f.page.locator("main .a-venir").first();
    await formes.waitFor();
    assert.equal(await formes.evaluate((e) => e.inert && e.getAttribute("aria-hidden") === "true" && !e.querySelector("a, button, input")), true, chemin);
    const bouton = await f.page.locator("main .bt").first().boundingBox(), boite = await formes.boundingBox();
    assert.ok(bouton.y + bouton.height <= boite.y || bouton.x >= boite.x + boite.width, `${chemin} : le bouton d'abord`);
    assert.equal(await f.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  }
});

test("sans portrait choisi : la même montagne dans la barre, le profil et Personnaliser ; un portrait choisi la remplace", async (t) => {
  const f = await ouvrir("nouveau", "/profile", { changer: scout });
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  const grand = f.page.locator(".pf-portrait img").first();
  await grand.waitFor();
  const adresse = await grand.getAttribute("src");
  assert.match(adresse, MONTAGNE);
  assert.equal(decodeURIComponent(adresse).includes(await f.page.evaluate(() => window.state.user.id)), false, "l'identifiant ne se lit pas dans l'image");
  await f.aller("/boutique");
  await f.page.locator('[data-choix="scout"] img').waitFor();
  assert.equal(await f.page.locator('[data-choix="scout"] img').getAttribute("src"), adresse);
  assert.equal(await f.page.locator(".asc-avatar img").first().getAttribute("src"), adresse);
  assert.match(await f.page.locator('[data-choix="scout"]').innerText(), /Ma montagne/);
  assert.match(await f.page.locator('[data-choix="ranger"] img').getAttribute("src"), /^\/assets\/renaissance\/ranger/);
});

for (const [width, height] of [[360, 640], [390, 844], [1440, 900]]) test(`« Quête gagnée » à ${width} px laisse voir la carte, le personnage et le bouton de la mission`, async (t) => {
  const f = await ouvrir("regulier", "/adventure", { width, height });
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  await f.page.locator(".cr-mission .bt").first().waitFor();
  await f.page.evaluate(() => { window.TitanUI.message({ texte: "Quête gagnée : Garder ton rythme", duree: 60000 }); });
  await f.page.locator(".messages > *").first().waitFor();
  const [message, mission, bouton] = await Promise.all([".messages > *", ".cr-mission", ".cr-mission .bt"].map((s) => f.page.locator(s).first().boundingBox()));
  assert.ok(message.y >= mission.y - 1, `le message reste dans la feuille : ${message.y} / ${mission.y}`);
  assert.ok(message.y + message.height <= bouton.y + 1, `le bouton reste libre : ${message.y + message.height} / ${bouton.y}`);
});

for (const [width, height] of [[390, 844], [834, 1100], [1440, 900]]) test(`« Quête gagnée » sur la carte de l'Atlas à ${width} px : le message reste dans la feuille, au-dessus de son bouton`, async (t) => {
  const f = await ouvrirAtlas("regulier", "/adventure", { width, height, depart: partie([{ v: "parler", scene: "debut", choix: "commencer" }], { elan: 14 }) });
  t.after(() => f.context.close());
  await carteAtlas(f.page);
  await f.page.evaluate(() => { window.TitanUI.message({ texte: "Quête gagnée : Garder ton rythme", duree: 60000 }); });
  await f.page.locator(".messages > *").first().waitFor();
  const [message, mission, bouton] = await Promise.all([".messages > *", "[data-at-feuille]", "[data-at-feuille] .bt"].map((s) => f.page.locator(s).first().boundingBox()));
  assert.ok(message.y >= mission.y - 1 && message.x >= mission.x - 1 && message.x + message.width <= mission.x + mission.width + 1, JSON.stringify({ message, mission }));
  assert.ok(message.y + message.height <= bouton.y + 1, JSON.stringify({ message, bouton }));
});

test("le paquet : les pages construites ne nomment aucune image retirée", () => {
  for (const nom of PAGES) assert.doesNotMatch(readFileSync(new URL(`../../dist/${nom}.html`, import.meta.url), "utf8"), /image\/(?:boss|mob|avatar)\//);
});
