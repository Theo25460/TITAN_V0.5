// L5 : l'Aventure sur le site. Une carte plein écran, une mission, un bouton (AVE-01, 04, 05, 06, 08, 14, 17, 18) ; ses feuilles, ses
// adresses et ses états. Le Carnet et les Rencontres sont dans aventure-carnet.e2e.mjs, le départ dans aventure-depart.e2e.mjs.
import assert from "node:assert/strict";
import { test } from "node:test";
import { axe, changerDeCompte, demarrer, etat, feuille, ouvrir, plat, posee, refermee, releve } from "./_aventure.mjs";
demarrer();

const carte = (page) => page.locator("[data-carte]");
const mission = (page) => page.locator("[data-mission]");
const boite = (page, sel) => page.locator(sel).first().evaluate((e) => e.getBoundingClientRect().toJSON());
const large = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const monde = (data, id) => data.rpc.titan_adventure_snapshot.campaigns.find((c) => c.id === id);

test("un écran : la carte, une mission, un bouton, sous les plafonds de l'audit (AVE-01, AVE-04, AVE-15)", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/adventure");
  try {
    await posee(page);
    const r = await releve(page);
    assert.ok(r.mots <= 45, `${r.mots} mots`);
    assert.ok(r.commandes <= 11, `${r.commandes} commandes`);
    assert.ok(r.ecrans <= 1.01, `${r.ecrans} écran`);
    const c = await boite(page, "[data-carte]");
    assert.ok(c.height / 844 >= 0.6, `carte : ${Math.round((c.height / 844) * 100)} % de l'écran`);
    assert.equal(Math.round(c.width), 390, "la carte va d'un bord à l'autre");
    assert.equal(await page.locator("main h1").innerText(), "L’archipel des Marées");
    assert.equal(plat(await page.locator("[data-compte]").innerText()), "3 balises sur 9");
    assert.equal(await mission(page).getByRole("link", { name: "Nouvelle séance" }).count(), 1);
    assert.equal(await page.locator("main .bt.j").count(), 1, "un seul bouton plein");
    // Les mots de la progression : cinq au plus, jamais un mot de l'ancien écran.
    const texte = plat(await page.locator("main").innerText());
    assert.doesNotMatch(texte, /XP|crédit|chapitre|preuve|éclat|sceau|région|campagne|voie|piste|rencontre|XP officiel|admissible|QG/i, texte);
    assert.equal(await large(page), true);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("un seul compteur, en jours de sport ou en minutes d'effort, jamais en séances (AVE-05)", async () => {
  const essai = async (changer, phrase, segments, barre) => {
    const { page, context } = await ouvrir("regulier", "/adventure", { changer });
    try {
      await posee(page);
      const texte = plat(await mission(page).innerText());
      assert.match(texte, phrase);
      assert.doesNotMatch(texte, /\d+ séances?|séances? restant/i);
      assert.equal(await mission(page).locator(".cr-segments").count(), segments);
      assert.equal(await mission(page).getByRole("progressbar").count(), barre);
    } finally { await context.close(); }
  };
  const avec = (id, plus) => (data) => { data.rpc.titan_adventure_snapshot.selected_world = id; Object.assign(monde(data, id), plus); };
  await essai(avec("marees", { fige: true, chapter: 4, route: "rhythm", target: 3, evidence: { days: 1, effort: 0, source_ids: [] } }), /Encore 2 jours de sport/, 1, 0);
  // Le gardien demande des jours et de l'effort : la carte ne montre que ce qui est le plus en retard.
  await essai(avec("marees", { fige: true, chapter: 9, route: "rhythm", target: 4, effort_target: 150, evidence: { days: 4, effort: 60, source_ids: [] } }), /Encore 90 min d’effort/, 0, 1);
  await essai(avec("marees", { fige: true, chapter: 9, route: "rhythm", target: 4, effort_target: 150, evidence: { days: 1, effort: 140, source_ids: [] } }), /Encore 3 jours de sport/, 1, 0);
});

test("le gardien prend la place de la mission avec son nom, sans image ; sa feuille dit les deux conditions", async () => {
  const { page, context } = await ouvrir("regulier", "/adventure", { changer: (d) => { d.rpc.titan_adventure_snapshot.selected_world = "marees"; Object.assign(monde(d, "marees"), { fige: true, chapter: 9, target: 4, effort_target: 150, evidence: { days: 2, effort: 140, source_ids: [] } }); } });
  try {
    await posee(page);
    assert.match(plat(await mission(page).innerText()), /^La Gardienne des courants/);
    assert.equal(await mission(page).locator("img").count(), 0);
    const [carte, titre] = [await boite(page, "[data-mission]"), await boite(page, "[data-mission] h2")];
    assert.ok(titre.left - carte.left < 40, "le nom commence au bord de la carte : aucune place vide");
    await page.locator('[data-balise="9"]').click();
    assert.equal(await feuille(page).locator("img").count(), 0);
    const texte = plat(await feuille(page).innerText());
    assert.match(texte, /Balise 9/);
    assert.match(texte, /2 .*4/);
    assert.match(texte, /140 .*150/);
  } finally { await context.close(); }
});

test("chaque balise se touche sans hésiter : 44 px, aucune zone sur une autre, de 320 à 390 px (AVE-18)", async () => {
  for (const [width, height] of [[320, 568], [360, 640], [390, 844]]) {
    // Les deux phrases de la mission, au départ puis en cours : aucune ne grandit la feuille jusqu'à couvrir la balise.
    for (const [ch, days] of [[1, 1], [4, 1], [9, 1], [9, 0]]) {
      const { page, context } = await ouvrir("regulier", "/adventure", { width, height, changer: (d) => { d.rpc.titan_adventure_snapshot.selected_world = "marees"; Object.assign(monde(d, "marees"), { fige: true, chapter: ch, target: 3, evidence: { days, effort: 0, source_ids: [] } }); } });
      try {
        await posee(page);
        const zones = await page.locator("button.cr-balise, button.cr-lieu").evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return { nom: e.dataset.balise || "lieu", x: r.x, y: r.y, r: r.right, b: r.bottom, w: r.width, h: r.height }; }));
        assert.ok(zones.length >= Math.min(9, ch));
        for (const z of zones) assert.ok(z.w >= 44 && z.h >= 44, `${width} px, balise ${z.nom} : ${z.w} × ${z.h}`);
        for (const [i, a] of zones.entries()) for (const b of zones.slice(i + 1)) assert.ok(a.r <= b.x || b.r <= a.x || a.b <= b.y || b.b <= a.y, `${width} px : ${a.nom} et ${b.nom} se recouvrent`);
        // La balise en cours est plus grande que les autres, et la première chose que l'on voit : ni sous le titre, ni sous la mission.
        const ici = await boite(page, '[data-etat="ici"]'), haut = await boite(page, "main > header"), bas = await boite(page, "[data-mission]");
        assert.ok(ici.top >= haut.top && ici.bottom <= bas.top + 1, `${width} px, balise ${ch}, ${days} jour : ${Math.round(ici.top)} à ${Math.round(ici.bottom)}, mission à ${Math.round(bas.top)}`);
        assert.ok(ici.left >= 0 && ici.right <= width, `${width} px, balise ${ch} dans la largeur`);
        // Où que soit la carte, les icônes du titre restent au-dessus de ses balises : ce que l'on voit et ce que l'on touche là, c'est l'icône.
        const dessous = await page.evaluate(() => {
          const c = document.querySelector("[data-carte]"), fautes = [];
          for (let y = 0; y <= c.scrollHeight - c.clientHeight; y += 12) {
            c.scrollTop = y;
            for (const e of document.querySelectorAll("[data-outils] a, [data-outils] button")) {
              const r = e.getBoundingClientRect();
              for (const [dx, dy] of [[.5, .5], [.2, .5], [.8, .5]]) if (r.width && !e.contains(document.elementFromPoint(r.x + r.width * dx, r.y + r.height * dy))) fautes.push(`${e.getAttribute("aria-label")} à ${y}`);
            }
          }
          return fautes;
        });
        assert.deepEqual(dessous, [], `${width} px, balise ${ch}`);
        assert.equal(await large(page), true);
      } finally { await context.close(); }
    }
  }
});

test("les balises à venir se lisent mais ne se touchent pas ; l'ordre reste celui du chemin", async () => {
  const { page, context } = await ouvrir("regulier", "/adventure");
  try {
    await posee(page);
    assert.equal(await page.getByRole("list", { name: "Les neuf balises" }).getByRole("listitem").count(), 9);
    assert.deepEqual(await page.locator(".cr-balises [data-etat]").evaluateAll((l) => l.map((e) => `${e.tagName} ${e.dataset.etat}`)), [...Array(3).fill("BUTTON allumee"), "BUTTON ici", ...Array(5).fill("SPAN suite")]);
    assert.equal(await page.getByRole("img", { name: "Balise 7, à venir" }).count(), 1);
    assert.equal(await page.locator(".cr-balises").innerText().then((t) => /\p{L}/u.test(t)), false, "aucun nom de lieu sur la carte");
  } finally { await context.close(); }
});

test("la carte se déplace au doigt, à la souris et au clavier ; un déplacement n'ouvre rien", async () => {
  const { page, context } = await ouvrir("regulier", "/adventure", { width: 1440, height: 900 });
  try {
    await posee(page);
    const place = () => carte(page).evaluate((e) => [e.scrollLeft, e.scrollTop]);
    const depart = await place(), b = await boite(page, '[data-balise="3"]');
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x - 120, b.y + 60, { steps: 6 });
    await page.mouse.up();
    const apres = await place();
    assert.notDeepEqual(apres, depart);
    assert.equal(await page.locator("dialog[open]").count(), 0, "le déplacement n'ouvre pas la balise");
    await page.locator('[data-balise="3"]').click();
    await feuille(page).waitFor();
    await page.keyboard.press("Escape");
    await refermee(page);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.balise), "3", "le focus revient sur la balise");
    assert.ok(await carte(page).evaluate((e) => e.scrollWidth > e.clientWidth), "il reste du monde à voir");
  } finally { await context.close(); }
});

test("une balise allumée raconte : numéro, nom, date, séance et histoire, sans condition (AVE-12)", async () => {
  const { page, context } = await ouvrir("regulier", "/adventure");
  try {
    await posee(page);
    await page.locator('[data-balise="2"]').click();
    const d = feuille(page);
    await d.getByRole("heading", { name: "Balise 2" }).waitFor();
    const texte = plat(await d.innerText());
    assert.match(texte, /Allumée le \d+ \p{L}+/u);
    assert.doesNotMatch(texte, /encore \d|il faut|au moins|\d+ sur \d+/i);
    assert.ok(await d.locator('a[href^="/journal?session="]').count() >= 1, "la séance qui l'a allumée s'ouvre");
    await page.goBack();
    await refermee(page);
    assert.equal(new URL(page.url()).pathname, "/adventure");
  } finally { await context.close(); }
});

test("changer de monde : les mondes ouverts d'abord, les autres en silhouette, et le choix suit partout (AVE-17)", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/adventure");
  try {
    await posee(page);
    await page.getByRole("button", { name: "Changer de monde" }).click();
    const d = feuille(page);
    assert.deepEqual(await d.locator(".cr-monde .t-section").allInnerTexts(), ["La vallée de l’Aube", "L’archipel des Marées", "Les forges d’Obsidienne", "La citadelle des Aurores"]);
    assert.equal(await d.locator('[data-monde="marees"]').getAttribute("aria-current"), "true");
    const ombre = await d.locator('.cr-monde[data-etat="avenir"] img, .cr-monde[data-etat="ferme"] img').first().evaluate((e) => getComputedStyle(e).filter);
    assert.notEqual(ombre, "none", "un monde à venir reste une silhouette");
    await page.evaluate(() => window.srv.oublier());
    await d.locator('[data-monde="aube"]').click();
    await refermee(page);
    await page.waitForFunction(() => document.querySelector("main h1").textContent === "La vallée de l’Aube");
    assert.equal(plat(await page.locator("[data-compte]").innerText()), "9 balises sur 9");
    assert.equal(await page.evaluate(() => document.activeElement.tagName), "H1");
    await page.waitForFunction(() => window.srv.etat.snapshot.selected_world === "aube");
    assert.equal(new URL(page.url()).searchParams.get("world"), "aube");
    await page.reload({ waitUntil: "load" });
    await posee(page);
    assert.equal(await page.locator("main h1").innerText(), "La vallée de l’Aube");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("monde suivant : une question, deux réponses, pas de règle ; la réponse part au serveur une fois", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/adventure?world=forge", { changer: (d) => { Object.assign(monde(d, "forge"), { chapter: 0, route: null, started_at: null }); } });
  try {
    await posee(page);
    assert.equal(await mission(page).getAttribute("data-mission"), "choix");
    const choix = mission(page).locator("[data-depart]");
    assert.deepEqual(await choix.locator(".t-ligne").allInnerTexts(), ["Régularité", "Observation"]);
    assert.ok((await mission(page).innerText()).split(/\s+/).length <= 30);
    await page.evaluate(() => window.srv.oublier());
    await choix.first().click();
    await page.waitForFunction(() => document.querySelector("[data-mission]").dataset.mission === "encours");
    assert.match(plat(await mission(page).innerText()), /Bouge 1 jour pour la balise 1/);
    assert.deepEqual(await page.evaluate(() => [window.srv.appels.filter((a) => a === "start").length, window.srv.etat.snapshot.campaigns.find((c) => c.id === "forge").route]), [1, "rhythm"]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("trois quêtes au plus, le gain à droite, une quête finie se prend toute seule (AVE-06)", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/adventure", { changer: (d) => { const q = d.rpc.titan_periodic_quests_v1; Object.assign(q.week, { complete: true, claimed: false }); Object.assign(q.month, { complete: false, claimed: false }); } });
  const prises = () => page.evaluate(() => window.srv.appels.filter((a) => a.startsWith("prise")));
  try {
    await posee(page);
    await page.waitForFunction(() => window.srv.etat.quetes.week.claimed);
    await mission(page).locator('[data-ouvrir="quetes"]').click();
    const d = feuille(page), lignes = d.locator("[data-quete]");
    assert.ok(await lignes.count() <= 3 && await lignes.count() >= 1);
    const gagnee = d.locator('[data-quete="semaine"]');
    assert.equal(await gagnee.getAttribute("data-etat"), "gagnee");
    for (const i of [0, 1]) {
      const [l, g] = await Promise.all([lignes.nth(i).evaluate((e) => e.getBoundingClientRect().right), lignes.nth(i).locator(".cr-gain").evaluate((e) => e.getBoundingClientRect().right)]);
      assert.ok(l - g < 24, "le gain est à droite de sa ligne");
    }
    assert.equal(await d.getByRole("button", { name: /récup|collecter|prendre/i }).count(), 0, "rien à récupérer à la main");
    await page.waitForTimeout(300);
    assert.deepEqual(await prises(), ["prise week"]);
    await page.keyboard.press("Escape");
    await refermee(page);
    // Le message d'une quête gagnée ne couvre jamais le bouton de la mission, ni la carte (F5) : il passe sur le titre de la mission.
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("titan:periodic-quests-updated", { detail: { gagnee: "week" } })));
    const [mot, m, bouton] = [await boite(page, ".messages .toast"), await boite(page, "[data-mission]"), await boite(page, "[data-mission] .bt")];
    assert.ok(mot.top >= m.top - 1, `message depuis ${mot.top}, mission à ${m.top}`);
    assert.ok(mot.bottom <= bouton.top + 1, `message jusqu'à ${mot.bottom}, bouton à ${bouton.top}`);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("les Sentiers sont sur la même carte : des points, puis une feuille qui n'annonce que le lieu suivant (AVE-08)", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/adventure");
  try {
    await posee(page);
    await page.waitForFunction(() => document.querySelectorAll(".cr-lieu").length > 0);
    assert.equal(await page.locator("[data-carte]").count(), 1, "une seule carte");
    await page.locator("button.cr-lieu").click();
    const d = feuille(page);
    await d.getByRole("heading", { name: "Lieux découverts" }).waitFor();
    assert.equal(await d.locator("[data-lieu-prochain]").count(), 1);
    assert.match(plat(await d.locator("[data-lieu-prochain]").innerText()), /Encore [\d\s]+ pas/);
    assert.equal(await d.getByRole("progressbar").count(), 1);
    assert.ok(await d.locator("[data-lieu]").count() >= 1);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("les adresses : #quetes, #sentiers et ?world= ouvrent le bon endroit, le retour ferme la feuille puis quitte la page", async () => {
  const { page, context, aller, erreurs } = await ouvrir("regulier", "/journal");
  try {
    await aller("/adventure#quetes");
    await posee(page);
    await feuille(page).getByRole("heading", { name: "Quêtes de la semaine" }).waitFor();
    await page.goBack();
    await refermee(page);
    assert.equal(new URL(page.url()).pathname + new URL(page.url()).hash, "/adventure");
    await page.goBack();
    await page.waitForURL("**/journal");
    await aller("/adventure#sentiers");
    await feuille(page).getByRole("heading", { name: "Lieux découverts" }).waitFor();
    await aller("/adventure?world=aube");
    await posee(page);
    assert.equal(await page.locator("main h1").innerText(), "La vallée de l’Aube");
    await aller("/adventure?world=inconnu#inconnu");
    await posee(page);
    assert.equal(await page.locator("main h1").innerText(), "L’archipel des Marées");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("le serveur ne répond pas : rien d'un débutant, une phrase et un bouton ; la carte revient avec lui", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", null, { modes: { snapshot: "echec" } });
  try {
    await page.goto(`${etat.base}/adventure`, { waitUntil: "load" });
    await page.waitForFunction(() => document.querySelector("[data-mission]")?.dataset.mission === "erreur", null, { timeout: 20000 });
    assert.equal(await page.locator("[data-balise], [data-depart]").count(), 0);
    assert.doesNotMatch(await page.locator("main").innerText(), /0 balise|Nouvelle séance/);
    await page.evaluate(() => { window.srv.mode("snapshot", ""); window.srv.oublier(); });
    await page.getByRole("button", { name: "Réessayer" }).click();
    await page.locator('[data-balise="1"]').waitFor();
    assert.equal(await page.locator("main h1").innerText(), "L’archipel des Marées");
    assert.equal(await page.evaluate(() => window.srv.appels.includes("start")), false, "une lecture en échec ne démarre rien");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("hors ligne : la dernière carte reste lisible, ses feuilles aussi, et rien n'est demandé", async () => {
  const { page, context, aller, erreurs } = await ouvrir("regulier", "/adventure");
  try {
    await posee(page);
    await page.waitForTimeout(600);
    await context.setOffline(true);
    await page.evaluate(() => { window.srv.oublier(); window.dispatchEvent(new Event("offline")); });
    assert.equal(await page.locator("main h1").innerText(), "L’archipel des Marées");
    await page.locator('[data-balise="1"]').click();
    await feuille(page).getByRole("heading", { name: "Balise 1" }).waitFor();
    await page.keyboard.press("Escape");
    await refermee(page);
    assert.deepEqual(await page.evaluate(() => window.srv.appels), []);
    await context.setOffline(false);
    // Une page ouverte quand le serveur est muet montre la dernière carte connue, et le dit.
    await page.evaluate(() => window.srv.mode("snapshot", "echec"));
    await aller("/adventure");
    await posee(page);
    assert.equal(await page.locator("main h1").innerText(), "L’archipel des Marées");
    assert.equal(await page.locator("[data-ancienne]").count(), 1);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("changement de compte : la feuille se ferme, la carte se vide, une réponse tardive ne revient pas", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/adventure");
  try {
    await posee(page);
    await page.locator('[data-balise="2"]').click();
    await feuille(page).waitFor();
    await changerDeCompte(page, "22222222-2222-4222-8222-222222222222");
    await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille"));
    assert.equal(await page.locator("[data-balise]").count(), 0);
    assert.doesNotMatch(await page.locator("main").innerText(), /Marées|balise/);
    await page.evaluate(() => window.dispatchEvent(new Event("titan:adventure-updated")));
    await page.waitForTimeout(200);
    assert.equal(await page.locator("[data-balise]").count(), 0, "la carte du premier compte ne revient pas");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("sans compte : l'aventure démarre sur l'appareil, sans question ni appel", async () => {
  const { page, context, erreurs } = await ouvrir(null, "/adventure");
  try {
    await posee(page);
    await page.waitForFunction(() => document.querySelector("[data-mission]").dataset.mission === "depart");
    assert.equal(await page.locator("main h1").innerText(), "La vallée de l’Aube");
    assert.match(plat(await mission(page).innerText()), /Ta prochaine séance compte pour la première balise/);
    const r = await releve(page);
    assert.ok(r.mots <= 45 && r.commandes <= 11, JSON.stringify(r));
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("ordinateur et tablette : le monde à gauche sur toute la hauteur, la mission à droite, sans vide ni défilement (AVE-14)", async () => {
  for (const [width, height] of [[1440, 900], [1280, 720], [1100, 800]]) {
    const { page, context, erreurs } = await ouvrir("regulier", "/adventure", { width, height });
    try {
      await posee(page);
      const [c, m, t] = [await boite(page, "[data-carte]"), await boite(page, "[data-mission]"), await boite(page, "main > header")];
      const doc = await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight]);
      assert.ok(doc[0] <= doc[1] + 1, `${width} px : la page défile (${doc})`);
      assert.equal(Math.round(c.height), height, `${width} px : la carte prend toute la hauteur`);
      const rail = await boite(page, ".asc-rail"), milieu = (c.left + c.right) / 2;
      assert.ok(Math.abs(c.left - rail.right) <= 1 && Math.abs(c.right - width) <= 1, `${width} px : la carte va du menu au bord, il ne reste pas de vide`);
      assert.ok(m.left > milieu && m.right <= width && m.bottom <= height, `${width} px : la mission est à droite`);
      assert.ok(t.top < 80 && t.left < milieu);
      assert.equal(await large(page), true);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
  const { page, context } = await ouvrir("regulier", "/adventure", { width: 834, height: 1112 });
  try {
    await posee(page);
    assert.ok((await boite(page, "[data-carte]")).height / 1112 >= 0.6);
    assert.ok((await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)) <= 1);
  } finally { await context.close(); }
});

test("accessibilité : la carte et ses feuilles sans défaut grave, le texte à 200 % reste lisible, tout passe au clavier", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/adventure");
  try {
    await posee(page);
    await axe(page, "carte");
    for (const [bouton, nom] of [['[data-ouvrir="mondes"]', "mondes"], ['[data-balise="2"]', "balise"], ['[data-mission] [data-ouvrir="quetes"]', "quetes"], ["button.cr-lieu", "sentiers"]]) {
      await page.locator(bouton).focus();
      await page.keyboard.press("Enter");
      await page.locator(`dialog[open][data-feuille="${nom}"]`).waitFor();
      await axe(page, nom);
      await page.keyboard.press("Escape");
      await refermee(page);
    }
    await page.addStyleTag({ content: "html{font-size:200% !important}" });
    await page.evaluate(() => { document.documentElement.style.setProperty("-webkit-text-size-adjust", "200%"); });
    await page.waitForTimeout(200);
    assert.equal(await large(page), true);
    const coupes = await mission(page).evaluate((m) => [...m.querySelectorAll("h2, p, .bt")].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
    assert.deepEqual(coupes, []);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
