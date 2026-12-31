// F5 : ce que voit un nouveau compte. Des formes grises dès l'ouverture, un écran vide qui annonce son contenu, une montagne par personne, et
// un message qui ne cache ni la carte de l'Aventure ni sa mission. Serveur simulé, réseau coupé.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { carte as carteAtlas, demarrer as demarrerAtlas, ouvrir as ouvrirAtlas, partie, plein } from "./_atlas.mjs";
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
  const debut = new Set(["avance", "icons", "sport-icons", "crest", "cime", "shell-nav", "passage", "profil-adresses", "theme"].map((n) => `${n}.js`));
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

for (const width of [390, 1440]) test(`un nouveau compte à ${width} px : Séances et Records montrent la forme de leur contenu, après le bouton ; la Communauté, un exemple nommé au-dessus du sien`, async (t) => {
  const f = await ouvrir("nouveau", "/journal", { width, height: 844, changer: scout });
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  // Une action se propose une fois : quand la page porte « Nouvelle séance », la colonne de l'ordinateur ne la répète pas.
  for (const chemin of ["/aujourdhui", "/journal", "/records"]) {
    await f.aller(chemin);
    await f.page.locator('main a.bt[href="/training"]').first().waitFor();
    assert.equal(await f.page.locator('a[href="/training"].bt:visible, .coq-nouvelle:visible').count(), 1, chemin);
  }
  for (const chemin of ["/journal", "/records"]) {
    await f.aller(chemin);
    const formes = f.page.locator("main .a-venir").first();
    await formes.waitFor();
    assert.equal(await formes.evaluate((e) => e.inert && e.getAttribute("aria-hidden") === "true" && !e.querySelector("a, button, input")), true, chemin);
    const bouton = await f.page.locator("main .bt").first().boundingBox(), boite = await formes.boundingBox();
    // Changé exprès : sur un ordinateur, le bouton est à gauche et l'exemple à sa droite ; la moitié de la page restait vide.
    assert.ok(bouton.y + bouton.height <= boite.y || bouton.x >= boite.x + boite.width || bouton.x + bouton.width <= boite.x, `${chemin} : le bouton d'abord`);
    assert.equal(await f.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  }
  // F39 (changé exprès, avis du 28/12) : un partage d'exemple à la place des trois chemins, puis l'invitation ; les deux se voient sans défiler.
  await f.aller("/social");
  const dessin = f.page.locator("[data-exemple-partage]");
  await dessin.waitFor();
  assert.match(await dessin.innerText(), /^Exemple/); assert.equal(await dessin.evaluate((e) => e.inert), true);
  const inviter = await f.page.getByRole("button", { name: "Inviter quelqu’un" }).boundingBox(), image = await dessin.boundingBox();
  assert.ok(image.height >= 150 && image.y + image.height <= inviter.y && inviter.y + inviter.height < 700, JSON.stringify({ image, inviter }));
  assert.equal(await f.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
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
  assert.equal(await f.page.locator('[data-objets] [data-choix]').count(), 1, "les anciens portraits peints ne sont plus proposés");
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

/** Les textes de l'Atlas en allemand, tels que l'application les affiche, rangés par leur texte français. Le site connecté n'existe qu'en
    français : ils servent ici à essayer des mots plus longs, comme ceux d'une page traduite par le navigateur. */
const ALLEMAND = (() => {
  const lire = (nom) => [...readFileSync(new URL(`../../mobile/src/i18n/messages/${nom}.ts`, import.meta.url), "utf8").matchAll(/^\s*"([\w.-]+)": "(.*)",?$/gm)].map(([, cle, texte]) => [cle, texte]);
  const parCle = new Map(), fil = {};
  for (const [cle, texte] of [...lire("atlas"), ...lire("adventure")]) parCle.set(cle, [...(parCle.get(cle) || []), texte]); // français, anglais, allemand
  for (const [fr, , de] of parCle.values()) if (de) fil[fr] ??= de;
  return { fil, quete: parCle.get("adventure.week.kept")[2] };
})();
const traduire = (page) => page.evaluate((fil) => {
  const net = (t) => t.replace(/[\u00a0\u202f]/g, " ").trim(), table = new Map(Object.entries(fil).map(([fr, de]) => [net(fr), de])), w = document.createTreeWalker(document.querySelector("dialog[open]"), NodeFilter.SHOW_TEXT);
  let n = 0;
  while (w.nextNode()) { const de = table.get(net(w.currentNode.data)); if (de) { w.currentNode.data = de; n++; } }
  return n;
}, ALLEMAND.fil);
/** Les boutons de la fenêtre que le message couvre, en haut puis en bas du défilement ; et si le bouton du pied se voit en entier. */
const couverts = (page) => page.evaluate(() => {
  const d = document.querySelector("dialog[open]"), m = d.querySelector(".messages > *").getBoundingClientRect(), cadre = d.getBoundingClientRect(), sous = new Set();
  const zones = [...d.querySelectorAll("*")].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowY));
  for (const part of [0, 0.5, 1]) {
    for (const z of zones) z.scrollTop = part * z.scrollHeight;
    for (const b of d.querySelectorAll("button, [role=radio], input, a[href]")) {
      if (b.closest(".messages")) continue;
      const z = zones.find((x) => x.contains(b))?.getBoundingClientRect() || cadre, r = b.getBoundingClientRect(), haut = Math.max(r.top, z.top), bas = Math.min(r.bottom, z.bottom);
      if (bas - haut > 1 && haut < m.bottom - 1 && bas > m.top + 1 && r.left < m.right - 1 && r.right > m.left + 1) sous.add(b.textContent.trim());
    }
  }
  const fin = [...d.querySelectorAll("button")].at(-1).getBoundingClientRect();
  return { sous: [...sous], fin: fin.top >= cadre.top - 1 && fin.bottom <= cadre.bottom + 1, dedans: m.top >= cadre.top - 1 && m.bottom <= cadre.bottom + 1 && m.left >= cadre.left && m.right <= cadre.right, large: d.scrollWidth <= d.clientWidth };
});
for (const [width, height] of [[360, 640], [390, 844], [834, 1100], [1440, 900]]) test(`première ouverture de l'Atlas à ${width} px : « Quête gagnée » ne couvre aucun bouton, en français, en allemand, et à 200 %`, async (t) => {
  const f = await ouvrirAtlas("regulier", "/adventure", { width, height }), { page } = f;
  t.after(() => f.context.close());
  const essayer = async (fenetre) => {
    for (const langue of ["fr", "de"]) {
      if (langue === "de") assert.ok(await traduire(page) >= 1, `${fenetre} : rien de traduit`);
      for (const taille of [100, 200]) {
        await page.evaluate(([taille, texte]) => { document.documentElement.style.setProperty("font-size", `${taille}%`, "important"); window.TitanUI.message({ texte, duree: 60000 }); }, [taille, langue === "fr" ? "Quête gagnée : Garder ton rythme" : ALLEMAND.quete.replace(/\{\w+\}/, "Deinen Rhythmus halten")]);
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        assert.deepEqual(await couverts(page), { sous: [], fin: true, dedans: true, large: true }, `${fenetre}, ${langue}, ${taille} %`);
      }
    }
    await page.evaluate(() => document.documentElement.style.removeProperty("font-size"));
  };
  const creation = plein(page, "creation");
  await creation.waitFor();
  assert.equal(await creation.evaluate((d) => d.querySelector(".at-portrait").getBoundingClientRect().bottom <= d.querySelector("h2").getBoundingClientRect().top), true, "l'image ne coupe pas le titre");
  await essayer("Qui porte l'Atlas ?");
  await creation.locator("[data-fin]").click();
  await plein(page, "scene").waitFor();
  await essayer("la première scène");
});

test("le paquet : les pages construites ne nomment aucune image retirée", () => {
  for (const nom of PAGES) assert.doesNotMatch(readFileSync(new URL(`../../dist/${nom}.html`, import.meta.url), "utf8"), /image\/(?:boss|mob|avatar)\//);
});
