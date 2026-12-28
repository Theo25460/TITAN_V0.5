// L3 (PRO-02 à PRO-15, PRO-30, PRO-37, ACS-02) : Progrès sur le site, Statistiques et Records. Comptes de démonstration, réseau coupé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, feuille, ouvrir, plat, pret, releve, rangee } from "./_progres.mjs";
demarrer();

test("PRO-02 et PRO-03 : trois réponses, la première courbe visible sans défiler, sous les plafonds de l'écran", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/stats?sport=running");
  try {
    assert.equal(await page.locator("main figure.gr").count(), 3);
    const courbe = await page.locator("main figure.gr .gr-dessin").first().boundingBox();
    assert.ok(courbe.y + courbe.height < 844 - 60, `la première courbe finit à ${Math.round(courbe.y + courbe.height)} px`);
    const r = await releve(page);
    assert.ok(r.mots <= 80, `${r.mots} mots : ${plat(await page.locator("main").innerText())}`);
    assert.ok(r.ecrans <= 1.5, `${r.ecrans.toFixed(2)} écrans`);
    assert.ok(r.commandes <= 14, `${r.commandes} commandes`);
    assert.deepEqual(r.petites, []);
    assert.equal(r.large, 0);
    const texte = plat(await page.locator("main").innerText());
    assert.doesNotMatch(texte, /écart|à trancher|hors programme|non faite|règle|estimation|Aventure|balise|chapitre|\{|undefined|NaN/i);
    assert.equal(await page.locator("main details, main select").count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("ABO-04 : un abonné voit la période d'avant à l'ouverture, sans demande de plus ; sans TITAN+, rien ne prend sa place", async () => {
  for (const width of [360, 390, 1440]) {
    const { page, context, erreurs } = await ouvrir("abonne", "/stats", { width });
    try {
      const zone = page.locator("[data-avant]");
      await zone.waitFor();
      const attendu = await page.evaluate(() => { const c = window.TitanReponses.comparaison(window.state.history, { periode: "3m" }); return [c.recent.seances, c.avant.seances]; });
      const dit = plat(await zone.innerText());
      assert.match(dit, /^12 semaines entières, contre les 12 d’avant TITAN\+/);
      assert.ok(attendu[0] > 0 && attendu[1] > 0 && dit.includes(`${attendu[0]} séances contre ${attendu[1]}`), dit);
      assert.equal(await page.locator(".pg-totaux").count(), 1, "les totaux ne s'affichent qu'une fois");
      const r = await releve(page);
      // Mesuré : 94 mots, 1,39 écran ; un mot de marge, car la crête porte trois ou quatre mois selon le jour. Sans TITAN+, le plafond reste 80 mots.
      if (width === 390) assert.ok(r.mots <= 95 && r.ecrans <= 1.5, `${r.mots} mots, ${r.ecrans.toFixed(2)} écrans`);
      assert.equal(r.large, 0);
      // Le détail reste à un toucher, et redessiner l'écran ne demande rien au serveur.
      const demandes = await page.evaluate(async () => {
        const vrai = window.titanClient.rpc, noms = [];
        window.titanClient.rpc = function (nom, ...a) { noms.push(nom); return vrai.call(this, nom, ...a); };
        dispatchEvent(new CustomEvent("titan:history-updated"));
        await new Promise((ok) => setTimeout(ok, 300));
        return noms.filter((n) => /compare|report/.test(n));
      });
      assert.deepEqual(demandes, []);
      assert.equal(await page.locator("[data-comparer], [data-bilan]").count(), 2);
      await page.evaluate(() => { window.titanHistoryCoverageOf = () => ({ complete: false, oldest: new Date(Date.now() - 40 * 86400000).toISOString() }); dispatchEvent(new CustomEvent("titan:history-updated")); });
      await zone.waitFor({ state: "detached" });
      assert.equal(await page.locator(".pg-totaux [data-total]").count(), 4, "les totaux restent, sans la période d'avant");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
  // Les totaux choisis par la personne gardent leur place, chacun avec ce qu'il était.
  const choisi = await ouvrir("abonne", "/stats");
  try {
    await choisi.page.locator("[data-choisir-totaux]").click();
    await feuille(choisi.page).waitFor();
    assert.ok(await feuille(choisi.page).locator('[role="switch"], input[type="checkbox"]').count() > 4);
  } finally { await choisi.context.close(); }
  const { page, context } = await ouvrir("regulier", "/stats");
  try {
    assert.ok(await page.evaluate(() => window.TitanReponses.comparaison(window.state.history, { periode: "3m" })), "le carnet permettrait la comparaison");
    assert.equal(await page.locator("[data-avant]").count(), 0);
    assert.equal(await page.locator("[data-comparer] .repere-plus").count(), 0, "comparer 4 semaines est gratuit (F38)");
    assert.equal(await page.locator("[data-bilan] .repere-plus").count(), 1, "le bilan dit d'où il vient");
    // F38 : sur 4 semaines, la période d'avant est gratuite, et ne porte pas « TITAN+ ».
    await page.locator('[data-filtre="periode"]').click();
    await feuille(page).getByRole("radio", { name: "4 semaines" }).click();
    await page.locator("[data-avant]").waitFor();
    assert.match(plat(await page.locator("[data-avant]").innerText()), /^4 semaines entières, contre les 4 d’avant \d/);
  } finally { await context.close(); }
});

test("PRO-12 : le sport et la période se choisissent dans une feuille et valent pour les trois vues", async () => {
  const { page, context, aller } = await ouvrir("regulier", "/stats");
  try {
    assert.equal(plat(await page.locator('[data-filtre="sport"]').innerText()), "Tous les sports");
    assert.match(await page.locator("main figure.gr").first().getAttribute("class"), /gr-crete/);
    await page.locator('[data-filtre="sport"]').click();
    const sports = feuille(page);
    assert.equal(await sports.getByRole("radio").first().innerText(), "Tous les sports");
    await sports.getByRole("radio", { name: "Course à pied" }).click();
    await rangee(page);
    assert.equal(plat(await page.locator('[data-filtre="sport"]').innerText()), "Course");
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.filtre), "sport", "le doigt et le clavier reviennent sur l'étiquette");
    await page.locator('[data-filtre="periode"]').click();
    await feuille(page).getByRole("radio", { name: "Depuis le début" }).click();
    await page.waitForFunction(() => /Depuis/.test(document.querySelector('[data-filtre="periode"]').textContent));
    assert.match(await page.locator("main h2").first().innerText(), /par\smois/);
    assert.equal(await page.evaluate(() => location.search), "", "l'adresse reste simple");
    await aller("/stats");
    assert.equal(plat(await page.locator(".puces").innerText()), "Course Depuis le début");
  } finally { await context.close(); }
});

test("PRO-30 : l'adresse de la Carrière ouvre les Statistiques depuis le début, avec ses grands moments", async () => {
  const { page, context, aller } = await ouvrir("regulier", "/carriere");
  try {
    assert.equal(new URL(page.url()).pathname, "/stats");
    assert.match(plat(await page.locator(".puces").innerText()), /Depuis le début$/);
    await aller("/stats?mesure=moments");
    assert.ok(await page.locator("[data-moment]").count() > 0);
  } finally { await context.close(); }
});

test("ACS-02 : « Voir les valeurs » ouvre le tableau de la courbe, le retour du téléphone le ferme", async () => {
  const { page, context } = await ouvrir("regulier", "/stats?sport=running");
  try {
    const bouton = page.locator('[data-valeurs="volume"]');
    assert.match(await bouton.getAttribute("aria-label"), /^Voir les valeurs\s: /);
    await bouton.click();
    assert.equal(await feuille(page).locator("table.valeurs tbody tr").count(), 12);
    assert.match(plat(await feuille(page).locator("tbody tr").first().innerText()), /^Semaine du \d+ \S+ .*(km|Rien)$/);
    await page.goBack();
    await rangee(page);
    assert.match(page.url(), /\/stats$/);
  } finally { await context.close(); }
});

test("les quatre totaux se choisissent au même endroit, quatre au plus", async () => {
  const { page, context, aller } = await ouvrir("regulier", "/stats?sport=running");
  try {
    assert.equal(await page.locator("[data-total]").count(), 4);
    await page.getByRole("button", { name: "Choisir les chiffres" }).click();
    const f = feuille(page), cases = f.getByRole("switch");
    assert.equal(await f.getByRole("switch", { checked: true }).count(), 4);
    assert.equal(await cases.count(), 9);
    assert.ok(await f.locator("input:disabled").count() > 0, "un cinquième ne se coche pas");
    await f.getByRole("switch", { name: "Jours actifs" }).uncheck();
    await f.getByRole("switch", { name: "Plus longue sortie" }).check();
    await f.getByRole("button", { name: "Fermer" }).click();
    assert.deepEqual(await page.locator("[data-total]").evaluateAll(xs => xs.map(x => x.dataset.total)), ["seances", "temps", "distance", "longue"]);
    await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille") && !history.state?.titanCouche);
    await aller("/stats");
    assert.equal(await page.locator('[data-total="longue"]').count(), 1);
  } finally { await context.close(); }
});

test("PRO-37 : les autres mesures, les pas compris, sont à deux touchers ; chaque mesure a sa page", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/stats?sport=running");
  try {
    await page.getByRole("button", { name: "Autres mesures" }).click();
    // F38 : avec TITAN+, les totaux d'à côté laissent la semaine en cours ; ici elle compte, et c'est écrit.
    assert.equal(plat(await feuille(page).locator("[data-compte]").innerText()), "12 semaines, celle en cours comprise");
    await feuille(page).getByRole("link", { name: /^Pas/ }).click();
    await page.waitForURL(/mesure=pas/); await pret(page);
    assert.equal(await page.locator("h1").innerText(), "Pas");
    assert.equal(await page.locator("main figure.gr").count(), 1);
    assert.match(plat(await page.locator("main").innerText()), /pas par jour/);
    await page.goBack(); await page.waitForURL(/\/stats$/); await pret(page);
    await page.getByRole("button", { name: "Autres mesures" }).click();
    await feuille(page).getByRole("link", { name: /^Temps de sport/ }).click();
    await page.waitForURL(/mesure=temps/); await pret(page);
    assert.equal(await page.locator("main table.valeurs tbody tr").count(), 12);
    assert.equal(plat(await page.locator('[data-filtre="sport"]').innerText()), "Course");
    await page.getByRole("link", { name: "Retour" }).click();
    await page.waitForURL(/\/stats$/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("PRO-15 : une seule entrée pour partager la semaine, le mois ou l'année", async () => {
  const { page, context, aller } = await ouvrir("regulier", "/stats");
  try {
    assert.equal(await page.locator('main [data-partager]').count(), 1);
    await page.getByRole("button", { name: "Partager une période" }).click();
    const f = feuille(page);
    assert.deepEqual(await f.getByRole("tab").allInnerTexts(), ["Semaine", "Mois", "Année"]);
    await f.getByRole("tab", { name: "Mois" }).click();
    const mois = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).toLocaleDateString("fr-FR", { month: "long" });
    await f.getByRole("button", { name: "Période précédente" }).click();
    assert.match(await f.innerText(), new RegExp(mois, "i"));
    assert.match(await f.innerText(), /séances/);
    assert.match(await f.getByRole("link", { name: /^Voir (les \d+ séances|la séance)$/ }).getAttribute("href"), /^\/journal\?du=\d{4}-\d{2}-01&au=\d{4}-\d{2}-\d{2}$/);
    await f.getByRole("button", { name: "Partager l’image" }).click();
    await page.waitForFunction(() => document.querySelector('dialog[open] .cd-preview img')?.naturalWidth > 0);
    // L'ancienne adresse du bilan du mois (Accueil, notification) ouvre la même feuille.
    await aller("/stats?mois=1");
    assert.match(await feuille(page).innerText(), new RegExp(mois, "i"));
  } finally { await context.close(); }
});

test("R3 : la période à partager compte à part les records battus et les premiers repères", async () => {
  // Le même mois : huit charges notées une première fois, dont sept battues ensuite. Un compte d'un seul mois n'a encore rien battu.
  const noms = ["Squat", "Tirage", "Soulevé de terre", "Développé couché", "Rowing", "Fentes", "Développé militaire"];
  const muscu = (id, date, charges) => ({ id, client_event_id: id, sport: "muscu_gym", unit: "kg", val: 1000, xp: 0, date: date.toISOString(), created_at: date.toISOString(), syncStatus: "confirmed", details: { duration: 60, exercises: Object.entries(charges).map(([name, weight]) => ({ name, setRows: [{ weight, reps: 5 }] })) } });
  const a = new Date(), avant = new Date(a.getFullYear(), a.getMonth() - 1, 10, 18), pendant = new Date(a.getFullYear(), a.getMonth() - 1, 20, 18), plusTot = new Date(a.getFullYear(), a.getMonth() - 2, 10, 18);
  const poids = (kg) => Object.fromEntries(noms.map((n) => [n, kg]));
  for (const [histoire, attendu] of [[[muscu("b", pendant, { ...poids(62.5), Mollets: 90 }), muscu("a", plusTot, poids(60))], [/7 records battus/, /1 premier repère/, 5, 1]], [[muscu("d", pendant, poids(60)), muscu("c", avant, poids(60))], [null, /7 premiers repères/, 0, 5]]]) {
    const { page, context } = await ouvrir("regulier", "/stats?mois=1", { changer: (data) => { data.history = histoire; } });
    try {
      const f = feuille(page); await f.locator("[data-records]").first().waitFor();
      const texte = plat(await f.innerText()), [battus, premieres, nBattus, nPremieres] = attendu;
      if (battus) assert.match(texte, battus); else assert.doesNotMatch(texte, /records? battus?/);
      assert.match(texte, premieres);
      assert.equal(await f.locator('[data-record="battus"]').count(), nBattus);
      assert.equal(await f.locator('[data-record="premieres"]').count(), nPremieres);
    } finally { await context.close(); }
  }
});

test("PRO-05 : sans assez de séances, un exemple marqué, une phrase et un bouton, en un écran", async () => {
  const { page, context } = await ouvrir("nouveau", "/stats");
  try {
    const r = await releve(page), texte = plat(await page.locator("#statistiques").innerText());
    assert.ok(r.ecrans <= 1.05, `${r.ecrans.toFixed(2)} écran`);
    assert.match(texte, /Exemple/);
    assert.match(texte, /Encore (une séance|\d séances) pour ta première courbe/);
    assert.equal(await page.locator("#statistiques .vide :is(a, button)").count(), 1);
    assert.equal(await page.locator("[data-total], [data-comparer], [data-bilan]").count(), 0);
  } finally { await context.close(); }
});

test("rien ne défile de côté, de 320 à 1440 px ; sur un ordinateur les deux dernières réponses se tiennent côte à côte", async () => {
  for (const width of [320, 360, 834, 1440]) {
    const { page, context } = await ouvrir("avance", "/stats?sport=running&periode=1a", { width, height: 900 });
    try {
      assert.equal((await releve(page)).large, 0, `${width} px`);
      if (width === 1440) {
        const [a, b, c] = await page.locator("main .reponse").evaluateAll(xs => xs.map(x => x.getBoundingClientRect().toJSON()));
        assert.ok(a.bottom <= b.top && Math.abs(b.top - c.top) < 2 && c.left > b.right, "une large, puis deux de front");
      }
    } finally { await context.close(); }
  }
});

test("« Bilan » garde un blanc avant « TITAN+ », de 320 à 390 px", async () => {
  for (const width of [320, 360, 390]) {
    const { page, context } = await ouvrir("regulier", "/stats?sport=running", { width, height: 900 });
    try {
      for (const nom of ["[data-bilan]"]) {
        await page.locator(nom).waitFor();
        const blanc = await page.locator(nom).evaluate((bouton) => {
          const [mot, plus] = [...bouton.querySelectorAll("span")].map((s) => { const r = document.createRange(); r.selectNodeContents(s); return r.getBoundingClientRect(); });
          return plus.top >= mot.bottom ? Infinity : plus.left - mot.right;
        });
        assert.ok(blanc >= 6, `${width} px, ${nom} : ${blanc} px`);
      }
    } finally { await context.close(); }
  }
});

test("Le nombre annoncé par « Voir les N séances » est celui de la liste ouverte, une séance en attente comprise", async () => {
  const { page, context, aller } = await ouvrir("abonne", "/stats", { changer: (data) => {
    const jour = (recul) => { const d = new Date(); d.setHours(8, 0, 0, 0); d.setDate(d.getDate() - recul); return d.toISOString(); };
    data.history = [8, 9, 10, 11, 12, 13, 14].map((recul, k) => ({ id: `s${k}`, client_event_id: `s${k}`, sport: "yoga", unit: "min", val: 40, xp: 0, date: jour(recul), created_at: jour(recul), syncStatus: "confirmed", details: { duration: 40 } }));
  } });
  const attendre = () => page.evaluate(() => { const l = window.state.history.find((x) => x.id === "s2"); l.syncStatus = "pending"; window.dispatchEvent(new Event("titan:history-updated")); });
  try {
    for (const bouton of ["[data-partager]", "[data-comparer]"]) {
      await attendre();
      await page.locator(bouton).first().click();
      const lien = page.locator('dialog[open] a[href^="/journal?du="]');
      if (bouton === "[data-partager]") await page.locator('dialog[open] [data-recul="1"]').click();
      await lien.waitFor();
      const annonce = Number((await lien.innerText()).match(/\d+/)?.[0] || 1), adresse = await lien.getAttribute("href");
      await aller(adresse);
      await page.evaluate(() => { const l = window.state.history.find((x) => x.id === "s2"); l.syncStatus = "pending"; window.dispatchEvent(new Event("titan:history-updated")); });
      assert.equal(await page.locator("[data-liste] [data-open]").count(), annonce, `${bouton} : ${adresse}`);
      await aller("/stats");
    }
  } finally { await context.close(); }
});

test("Planning : la semaine demandée par l'adresse tient quand le compte arrive, et ne passe pas à un autre compte", async () => {
  const { page, context } = await ouvrir("regulier", "/prevoir?semaine=1");
  try {
    const ajd = page.locator('#prevoir .pl-jour[aria-current="date"]');
    await page.locator("#prevoir .pl-jour").first().waitFor();
    await page.waitForTimeout(600);
    assert.equal(await page.locator("#prevoir .pl-jour").count(), 7);
    assert.equal(await ajd.count(), 0, "la semaine demandée, pas celle d'aujourd'hui");
    const demandee = await page.locator("#pl-titre").innerText();
    // Un autre compte sur le même appareil commence par sa semaine en cours.
    await page.evaluate(() => { window.state.user = { ...window.state.user, id: "00000000-0000-4000-8000-0000000000ff" }; window.dispatchEvent(new Event("titan:account-changing")); window.dispatchEvent(new Event("titan:account-changed")); });
    await ajd.waitFor();
    assert.notEqual(await page.locator("#pl-titre").innerText(), demandee);
    assert.equal(new URL(page.url()).search, "");
  } finally { await context.close(); }
});

/** Le compte change sous la page : d'abord l'annonce, puis l'arrivée du suivant, avec ses séances. */
const quitterCompte = (page) => page.evaluate(() => { const a = window.titanAccountTransition || {}; window.titanAccountTransition = { ...a, active: true, epoch: (a.epoch || 0) + 1 }; window.dispatchEvent(new Event("titan:account-changing")); });
const autreCompte = (page, garder = 4) => page.evaluate((garder) => {
  window.state.user.id = "00000000-0000-4000-8000-000000000872"; window.titanAccountTransition = { ...window.titanAccountTransition, active: false };
  window.dispatchEvent(new Event("titan:account-changed"));
  window.state.history = window.state.history.slice(0, garder); window.dispatchEvent(new Event("titan:history-updated"));
}, garder);

test("Les pas d'un compte ne restent pas à l'écran du suivant", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/stats?mesure=pas");
  try {
    await page.locator("main figure.gr").waitFor();
    const avant = plat(await page.locator("#statistiques").innerText());
    await page.evaluate(() => { const jour = window.TitanFormat.dateKey(new Date()); window.titanClient.rpc = async (nom) => ({ data: nom === "titan_daily_activity_v1" ? [{ day: jour, steps: 1234 }] : null, error: null }); });
    await quitterCompte(page);
    assert.equal(await page.locator("main figure.gr").count(), 0, "plus rien du premier compte pendant le changement");
    await autreCompte(page);
    await page.locator("main figure.gr").waitFor();
    const apres = plat(await page.locator("#statistiques").innerText());
    assert.match(apres, /1 234 pas/); assert.notEqual(apres, avant);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Un changement de compte ferme les feuilles des Statistiques et ne touche pas aux chiffres choisis par l'autre", async () => {
  for (const bouton of ["[data-partager]", "[data-valeurs]", "[data-autres]", "[data-choisir-totaux]", '[data-filtre="periode"]']) {
    const { page, context, erreurs } = await ouvrir("regulier", "/stats");
    try {
      await page.locator(bouton).first().click(); await feuille(page).waitFor();
      await quitterCompte(page);
      assert.equal(await page.locator("dialog[open]").count(), 0, bouton);
      assert.equal(await page.locator("[data-total], main figure.gr").count(), 0, bouton);
      await autreCompte(page);
      assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter((c) => c.includes("000000000872") && /totaux/.test(c))), [], bouton);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("Tant que les séances ne sont pas là, rien ne parle à un débutant ; si elles n'arrivent pas, c'est dit", async () => {
  const { page, context } = await ouvrir("regulier", "/stats");
  try {
    await page.evaluate(() => { window.gardees = window.state.history; window.state.history = []; window.titanCloudHistoryLoadedAt = null; window.dispatchEvent(new Event("titan:history-updated")); });
    await page.locator('#statistiques[aria-busy="true"]').waitFor();
    assert.doesNotMatch(plat(await page.locator("#statistiques").innerText()), /Encore \d|première courbe|Exemple/);
    await page.evaluate(() => window.dispatchEvent(new Event("titan:history-error")));
    await page.getByText("Tes séances ne sont pas arrivées").waitFor();
    assert.equal(await page.locator('#statistiques[aria-busy="false"]').count(), 1);
    await page.evaluate(() => { window.state.history = window.gardees; window.titanCloudHistoryLoadedAt = Date.now(); window.dispatchEvent(new Event("titan:history-updated")); });
    await page.locator("[data-total]").first().waitFor();
    assert.equal(await page.getByText("Tes séances ne sont pas arrivées").count(), 0);
  } finally { await context.close(); }
});

test("Le bilan du mois ouvert par son adresse se remplit quand les séances arrivent, et l'adresse ne le rouvre pas", async () => {
  let gardees;
  const { page, context } = await ouvrir("regulier", "/stats?mois=1", { changer: (data) => { gardees = data.history; data.history = []; } });
  try {
    await page.evaluate((h) => { window.state.history = h; window.dispatchEvent(new Event("titan:history-updated")); }, gardees);
    await feuille(page).getByRole("link", { name: /^Voir (les \d+ séances|la séance)$/ }).waitFor();
    assert.equal(await page.locator("dialog[open]").count(), 1);
    assert.equal(new URL(page.url()).search, "");
  } finally { await context.close(); }
});

test("Une durée estimée se dit : dans les premiers pas, sous les chiffres et dans la période à partager", async () => {
  const jour = (recul) => { const d = new Date(); d.setHours(8, 0, 0, 0); d.setDate(d.getDate() - recul); return d.toISOString(); };
  const sansDuree = (nb) => (data) => { data.history = Array.from({ length: nb }, (_, k) => ({ id: `e${k}`, client_event_id: `e${k}`, sport: "running", unit: "km", val: 10, xp: 0, date: jour(8 + k), created_at: jour(8 + k), syncStatus: "confirmed", details: k === 2 ? { duration: 60 } : {} })); };
  const deux = await ouvrir("regulier", "/stats", { changer: sansDuree(2) });
  try {
    const dit = plat(await deux.page.locator("#statistiques").innerText());
    assert.match(dit, /2 séances, ([\d h]+(?:min)?) \1 estimées, faute de durée notée/);
  } finally { await deux.context.close(); }
  const { page, context } = await ouvrir("regulier", "/stats", { changer: sansDuree(5) });
  try {
    assert.match(plat(await page.locator("#statistiques").innerText()), /estimées, faute de durée notée/);
    await page.locator("[data-partager]").click();
    await feuille(page).getByRole("tab", { name: "Année" }).click();
    assert.match(plat(await feuille(page).innerText()), /estimées, faute de durée notée/);
  } finally { await context.close(); }
  const reel = await ouvrir("regulier", "/stats");
  try { assert.doesNotMatch(plat(await reel.page.locator("#statistiques").innerText()), /estimée/); } finally { await reel.context.close(); }
});

test("Partager une période : les flèches du clavier changent l'onglet et ses chiffres", async () => {
  const { page, context } = await ouvrir("regulier", "/stats");
  try {
    await page.locator("[data-partager]").click();
    const f = feuille(page), titre = f.locator("[data-corps] h3");
    assert.equal(await titre.innerText(), "Cette semaine");
    await f.getByRole("tab", { name: "Semaine" }).focus();
    await page.keyboard.press("ArrowRight");
    const mois = new Date().toLocaleDateString("fr-FR", { month: "long" });
    await page.waitForFunction((m) => document.querySelector("dialog[open] [data-corps] h3").innerText.toLowerCase().includes(m), mois);
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), "Mois");
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction((a) => document.querySelector("dialog[open] [data-corps] h3").innerText.includes(a), String(new Date().getFullYear()));
  } finally { await context.close(); }
});

test("La flèche d'une mesure revient d'une page, elle n'en ajoute pas", async () => {
  const { page, context, aller } = await ouvrir("regulier", "/records");
  try {
    await aller("/stats");
    await page.getByRole("button", { name: "Autres mesures" }).click();
    await feuille(page).getByRole("link", { name: /^Temps de sport/ }).click();
    await page.waitForURL(/mesure=temps/); await pret(page);
    await page.getByRole("link", { name: "Retour" }).click();
    await page.waitForURL(/\/stats$/); await pret(page);
    await page.goBack();
    await page.waitForURL(/\/records$/);
  } finally { await context.close(); }
});

test("Des pas qui n'arrivent pas se redemandent d'un bouton, et tout seuls quand le réseau revient", async () => {
  const { page, context } = await ouvrir("regulier", "/stats?mesure=pas");
  const panne = (oui) => page.evaluate((oui) => { window.vraiRpc ||= window.titanClient.rpc.bind(window.titanClient); window.titanClient.rpc = oui ? async () => ({ data: null, error: { message: "panne" } }) : window.vraiRpc; }, oui);
  const autres = (id) => page.evaluate((id) => { window.state.user.id = id; window.dispatchEvent(new Event("titan:account-changed")); window.dispatchEvent(new Event("titan:history-updated")); }, id);
  try {
    await page.locator("main figure.gr").waitFor();
    await panne(true); await autres("00000000-0000-4000-8000-000000000873");
    await page.getByText("Tes pas ne sont pas arrivés").waitFor();
    await panne(false);
    await page.getByRole("button", { name: "Réessayer" }).click();
    await page.locator("main figure.gr").waitFor();
    await panne(true); await autres("00000000-0000-4000-8000-000000000874");
    await page.getByText("Tes pas ne sont pas arrivés").waitFor();
    await panne(false);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await page.locator("main figure.gr").waitFor();
  } finally { await context.close(); }
});

test("Une séance refusée est dans la liste sans être dans les chiffres : le lien le dit", async () => {
  const { page, context, aller } = await ouvrir("abonne", "/stats", { changer: (data) => {
    const jour = (recul) => { const d = new Date(); d.setHours(8, 0, 0, 0); d.setDate(d.getDate() - recul); return d.toISOString(); };
    data.history = [8, 9, 10, 11, 12, 13, 14].map((recul, k) => ({ id: `s${k}`, client_event_id: `s${k}`, sport: "yoga", unit: "min", val: 40, xp: 0, date: jour(recul), created_at: jour(recul), syncStatus: "confirmed", ...(k === 2 ? { status: "pending_review" } : {}), details: { duration: 40 } }));
  } });
  try {
    await page.locator("[data-partager]").first().click();
    await feuille(page).getByRole("tab", { name: "Année" }).click();
    const lien = feuille(page).locator('a[href^="/journal?du="]');
    const meme = new Date(Date.now() - 14 * 864e5).getFullYear() === new Date().getFullYear();
    assert.equal(plat(await lien.innerText()), meme ? "Voir les 7 séances 1 séance hors de ces chiffres" : plat(await lien.innerText()));
    await aller(await lien.getAttribute("href"));
    if (meme) assert.equal(await page.locator("[data-liste] [data-open]").count(), 7);
  } finally { await context.close(); }
});

test("une nouvelle du carnet qui ne change rien aux statistiques laisse la page en place ; une séance de plus la redessine", async () => {
  const { page, context } = await ouvrir("regulier", "/stats");
  try {
    const bouton = await page.locator("[data-choisir-totaux]").elementHandle();
    await page.evaluate(() => window.dispatchEvent(new Event("titan:history-updated")));
    await page.waitForTimeout(150);
    assert.equal(await bouton.evaluate((e) => e.isConnected), true, "le bouton sous le doigt est resté le même");
    const avant = plat(await page.locator(".pg-totaux").innerText());
    await page.evaluate(() => { const l = window.state.history[0]; window.state.history.push({ ...l, id: "neuve", client_event_id: "neuve", date: new Date().toISOString() }); window.dispatchEvent(new Event("titan:history-updated")); });
    await page.waitForFunction((a) => document.querySelector(".pg-totaux").innerText.replace(/\s+/g, " ").trim() !== a, avant);
  } finally { await context.close(); }
});
