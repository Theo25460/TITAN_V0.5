// L3 : Séances (PRO-01, PRO-12, PRO-33 à PRO-36, ACS-01). La liste par mois, un seul filtre, la recherche, le calendrier, les archives,
// ce qui attend un envoi, un lien qui ne mène nulle part. Les protections des anciens parcours du Journal (B2 : recherche dans
// l'adresse, place gardée, envoi unique, lien mort, période d'un lien) sont rejouées ici sur le nouvel écran.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, feuille, ouvrir, plat, releve } from "./_progres.mjs";
demarrer();

const rangs = (page) => page.locator("[data-liste] [data-open]");
const fiche = (page) => page.locator("[data-fiche]");
/** Le jour même, une heure déjà passée : une séance à venir ne compte pas encore. */
const jour = (recul, heure = 12) => { const d = new Date(); if (!recul) return new Date(d.getTime() - (24 - heure) * 6e4).toISOString(); d.setHours(heure, 0, 0, 0); d.setDate(d.getDate() - recul); return d.toISOString(); };
const ligne = (id, sport, recul, plus = {}) => ({ id, client_event_id: id, sport, unit: "min", val: 40, xp: 0, date: jour(recul), created_at: jour(recul, 13), syncStatus: "confirmed", ...plus, details: { duration: 40, ...plus.details } });
/** Une séance de chaque genre, du jour même à la semaine passée. */
const genres = (data) => {
  data.history = [
    ligne("course", "running", 0, { unit: "km", val: 8.2, details: { duration: 45, note: "Fractionné en côte" } }),
    ligne("force", "muscu_gym", 1, { unit: "kg", val: 3000, details: { duration: 65, exercises: [{ name: "Squat", sets: 3, volume: 3000, totalReps: 30, setRows: [{ weight: 100, reps: 10 }, { weight: 100, reps: 10 }, { weight: 100, reps: 10 }] }] } }),
    ligne("bloc", "bouldering", 2, { details: { duration: 90, extras: { max_done: "6C", successful_routes: 11, attempts: 20, location: "Fontainebleau", grade_system: "Fontainebleau bloc" } } }),
    ligne("velo", "cycling", 3, { unit: "km", val: 42, details: { duration: 101 } }),
    ligne("yoga", "yoga", 4),
  ];
};

test("PRO-01 : la 40e séance s'ouvre sur sa page, le retour rend la même liste au pixel près", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/journal");
  try {
    const rang = rangs(page).nth(39), id = await rang.getAttribute("data-open");
    const place = () => page.locator(`[data-liste] [data-open="${id}"]`).evaluate((e) => [Math.round(e.getBoundingClientRect().top * 10) / 10, Math.round(scrollY)]);
    await rang.scrollIntoViewIfNeeded();
    await page.evaluate(() => scrollBy(0, 137));
    const avant = await place(), entrees = await page.evaluate(() => history.length);
    assert.ok(avant[1] > 1500, `loin dans la liste (${avant[1]} px)`);
    const retours = { navigateur: () => page.goBack(), ecran: () => page.locator("[data-retour]").click() };
    for (const [nom, revenir] of Object.entries(retours)) {
      await page.locator(`[data-liste] [data-open="${id}"]`).click();
      await fiche(page).waitFor();
      assert.equal(new URL(page.url()).search, `?session=${id}`, "une adresse à elle");
      assert.equal(await page.evaluate(() => scrollY), 0, "la page s'ouvre en haut");
      assert.equal(await page.locator("[data-liste]").isVisible(), false);
      assert.equal(await page.evaluate(() => history.length), entrees + 1, "une étape d'historique");
      await page.evaluate(() => scrollTo(0, 300));
      await revenir();
      await page.waitForFunction(() => !location.search);
      await page.waitForTimeout(80);
      assert.deepEqual(await place(), avant, `retour par ${nom}`);
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.open), id, "la séance garde le curseur du clavier");
    }
    // Rechargée sur le détail, la page n'a plus la liste : le retour la refait à la même place.
    await page.locator(`[data-liste] [data-open="${id}"]`).click();
    await fiche(page).waitFor();
    await page.reload();
    await fiche(page).waitFor();
    await page.goBack();
    await page.locator(`[data-liste] [data-open="${id}"]`).waitFor();
    await page.waitForTimeout(80);
    assert.deepEqual(await place(), avant, "après un rechargement");
    // Une séance arrivée d'un autre appareil pendant la lecture pousse la liste : celle qu'on lisait reste à sa place.
    await page.locator(`[data-liste] [data-open="${id}"]`).click();
    await fiche(page).waitFor();
    await page.evaluate(() => { window.state.history.push({ ...window.state.history[0], id: "nouvelle", client_event_id: "nouvelle", date: new Date().toISOString() }); window.dispatchEvent(new Event("titan:history-updated")); });
    await page.goBack();
    await page.waitForFunction(() => !location.search);
    await page.waitForTimeout(80);
    const apres = await place();
    assert.equal(apres[0], avant[0], "même hauteur dans l'écran"); assert.ok(apres[1] > avant[1]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("PRO-01 : revenir d'une autre page rend la recherche, les mois chargés et la place", async () => {
  const { page, context } = await ouvrir("regulier", "/journal?q=course");
  try {
    const n = await rangs(page).count();
    assert.ok(n >= 30, `${n} courses`);
    await rangs(page).last().scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    const cible = rangs(page).nth(n - 3), id = await cible.getAttribute("data-open");
    await cible.scrollIntoViewIfNeeded();
    // La hauteur vue au moment de l'appui : l'outil d'essai peut encore faire glisser la page pour atteindre la rangée.
    await cible.evaluate((e) => e.addEventListener("click", () => sessionStorage.setItem("vue-a", String(e.getBoundingClientRect().top)), { capture: true, once: true }));
    await cible.click();
    const haut = await page.evaluate(() => Number(sessionStorage.getItem("vue-a")));
    await fiche(page).locator("[data-refaire]").click();
    await page.waitForURL(/\/training/);
    await page.goBack();
    await fiche(page).waitFor();
    await page.goBack();
    await page.locator(`[data-liste] [data-open="${id}"]`).waitFor();
    await page.waitForTimeout(80);
    assert.equal(await page.locator('main input[type="search"]').inputValue(), "course");
    const ici = await page.locator(`[data-liste] [data-open="${id}"]`).evaluate((e) => e.getBoundingClientRect().top);
    assert.ok(Math.abs(ici - haut) <= 1, `la place est rendue à ${Math.round(ici - haut)} px près`);
  } finally { await context.close(); }
});

test("PRO-01 : la place tient quand le compte finit de se charger juste après le retour", async () => {
  const { page, context } = await ouvrir("regulier", "/journal");
  try {
    const cible = rangs(page).nth(24), id = await cible.getAttribute("data-open");
    await cible.evaluate((e) => { e.scrollIntoView({ block: "center" }); e.addEventListener("click", () => sessionStorage.setItem("vue-a", String(e.getBoundingClientRect().top)), { capture: true, once: true }); });
    await cible.click();
    const haut = await page.evaluate(() => Number(sessionStorage.getItem("vue-a")));
    await fiche(page).waitFor();
    await page.reload();
    await fiche(page).waitFor();
    const ecart = await page.evaluate(async ({ id, haut }) => {
      history.back();
      await new Promise((ok) => addEventListener("popstate", ok, { once: true }));
      window.dispatchEvent(new Event("titan:account-changed"));
      await new Promise((ok) => setTimeout(ok, 60));
      window.dispatchEvent(new Event("titan:history-updated"));
      await new Promise((ok) => setTimeout(ok, 60));
      return Math.round(document.querySelector(`[data-liste] [data-open="${id}"]`).getBoundingClientRect().top - haut);
    }, { id, haut });
    assert.ok(Math.abs(ecart) <= 1, `${ecart} px à côté`);
  } finally { await context.close(); }
});

test("L'en-tête : le titre d'un seul tenant, à côté de ses outils ; le trophée sur la ligne du nom", async () => {
  for (const [width, height] of [[360, 740], [390, 844], [834, 1112], [1440, 900]]) {
    const { page, context } = await ouvrir("regulier", "/journal", { width, height });
    try {
      const m = await page.evaluate(() => {
        const r = (e) => { const b = document.createRange(); b.selectNodeContents(e); return b.getBoundingClientRect(); };
        const h1 = r(document.querySelector("h1")), outils = [...document.querySelectorAll("[data-outil]")].map((e) => e.getBoundingClientRect()), cloche = document.querySelector(".coq-cloche")?.getBoundingClientRect();
        const signe = document.querySelector("[data-liste] .signe .i"), nom = r(signe.closest(".t-ligne").firstChild), s = signe.getBoundingClientRect();
        return { titre: h1.height, meme: outils.every((o) => o.top < h1.bottom && o.bottom > h1.top), libre: outils[0].left >= h1.right, cote: !cloche || outils.at(-1).right <= cloche.left + 1 || outils.at(-1).bottom <= cloche.top || outils.at(-1).top >= cloche.bottom, surLaLigne: s.top < nom.bottom && s.bottom > nom.top && s.left >= nom.right };
      });
      assert.ok(m.titre < 45, `${width} px : « Progrès » tient sur une ligne (${m.titre} px)`);
      assert.deepEqual([m.meme, m.libre, m.cote, m.surLaLigne], [true, true, true, true], `${width} px`);
    } finally { await context.close(); }
  }
});

test("La liste : un mois après l'autre, son total discret, une rangée par séance avec sa mesure (ACS-01, PRO-34)", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/journal", { changer: genres });
  try {
    const lues = Object.fromEntries((await rangs(page).evaluateAll((xs) => xs.map((x) => [x.dataset.open, x.innerText]))).map(([id, t]) => [id, plat(t).replace(" , record", "")]));
    assert.match(lues.course, /^Course à pied Aujourd’hui, 45 min 8,2\s?km 5:29 \/km$/);
    assert.match(lues.force, /^Musculation en salle Hier, 1 h 05 3\s?t 3 séries$/);
    assert.match(lues.bloc, /^Escalade bloc \p{Lu}\p{L}+ \d{1,2}, 1 h 30 6C 11 réussies$/u);
    assert.match(lues.velo, /^(Cyclisme|Vélo)( (de |sur )?route)? \p{Lu}\p{L}+ \d{1,2}, 1 h 41 42\s?km 25 km\/h$/u);
    assert.match(lues.yoga, /^Yoga \p{Lu}\p{L}+ \d{1,2} 40\s?min$/u, "la durée est la mesure : elle ne se dit qu'une fois");
    const total = await page.locator("[data-mois]").first().locator("header").innerText();
    assert.match(plat(total), /^\p{Lu}\p{L}+ \d+ séances?(, .+)?$/u);
    // Lisible sans la couleur : chaque rangée a l'icône de son sport.
    assert.equal(await page.locator("[data-liste] [data-open] .sp svg, [data-liste] [data-open] .sp .i").count(), 5);
    const dit = plat(await page.locator("main").innerText());
    assert.doesNotMatch(dit, /export|csv|astuce|conseil|synchronis|serveur|officiel/i);
    assert.equal(await page.locator(".asc-hint, [data-hint], [data-export], [data-export-all]").count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("PRO-35, PRO-36 : une seule rangée de filtres, aucune cible sous 44 px, rien ne déborde", async () => {
  for (const [width, height] of [[320, 640], [360, 780], [390, 844], [834, 1112], [1440, 900]]) {
    const { page, context } = await ouvrir("regulier", "/journal", { width, height });
    try {
      assert.equal(await page.locator("main [data-filtre]").count(), 1, "un filtre");
      assert.equal(await page.locator("main select, main details").count(), 0);
      const r = await releve(page);
      assert.deepEqual(r.petites, [], `${width} px`); assert.equal(r.large, 0, `${width} px`);
      assert.ok((await rangs(page).first().boundingBox()).y < height * 0.5, "la première séance est dans la première moitié de l'écran");
    } finally { await context.close(); }
  }
});

test("Un mois à une seule séance s'écrit au singulier ; un record porte son signe, dit au lecteur d'écran", async () => {
  const { page, context } = await ouvrir("regulier", "/journal", { changer: (d) => { d.history = [ligne("ancienne", "running", 400, { unit: "km", val: 5, details: { duration: 30 } }), ligne("longue", "running", 200, { unit: "km", val: 12, details: { duration: 70 } })]; } });
  try {
    for (const m of await page.locator("[data-mois] header").allInnerTexts()) assert.match(plat(m), / 1 séance, /);
    const l = page.locator('[data-open="longue"]');
    assert.equal(await l.locator("[data-signe]").count(), 1);
    assert.match(await l.evaluate((e) => e.textContent), /record/);
  } finally { await context.close(); }
});

test("PRO-12 : le sport choisi ici est celui des Statistiques et des Records, et il reste au retour", async () => {
  const { page, context, aller } = await ouvrir("regulier", "/journal", { changer: genres });
  try {
    const puce = page.locator('[data-filtre="sport"]');
    assert.match(plat(await puce.innerText()), /^Tous les sports/);
    await puce.click();
    assert.equal(plat(await feuille(page).locator("h2").first().innerText()), "Quel sport ?");
    await feuille(page).getByRole("radio", { name: "Course à pied" }).click();
    await page.waitForFunction(() => document.querySelectorAll("[data-liste] [data-open]").length === 1);
    assert.match(plat(await puce.innerText()), /^Course/);
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.filtre), "sport");
    await aller("/stats");
    assert.match(plat(await page.locator('[data-filtre="sport"]').innerText()), /^Course/);
    await aller("/journal?sport=yoga");
    assert.equal(await rangs(page).count(), 1);
    assert.equal(new URL(page.url()).search, "", "le choix est gardé, l'adresse redevient simple");
    assert.match(plat(await page.locator('[data-filtre="sport"]').innerText()), /^Yoga/);
    await aller("/records");
    assert.match(plat(await page.locator('[data-filtre="sport"]').innerText()), /^Yoga/);
  } finally { await context.close(); }
});

test("Un sport sans séance le dit et rend tous les sports en un toucher", async () => {
  const { page, context } = await ouvrir("regulier", "/journal?sport=trail", { changer: genres });
  try {
    assert.match(plat(await page.locator("[data-liste]").innerText()), /Aucune séance de trail pour l’instant\./);
    await page.locator("[data-tous-sports]").click();
    assert.equal(await rangs(page).count(), 5);
  } finally { await context.close(); }
});

test("Une recherche que le filtre du sport rend vide le dit, et cherche dans tous les sports en un toucher", async () => {
  const { page, context } = await ouvrir("regulier", "/journal?sport=muscu_gym", { changer: genres });
  try {
    await page.locator('[data-outil="chercher"]').click();
    await page.locator("[data-champ]").fill("fractionne");
    await page.locator("[data-vide]").waitFor();
    assert.equal(plat(await page.locator("[data-vide] p").innerText()), "Aucune séance de muscu ne correspond.");
    await page.locator("[data-tous-sports]").click();
    assert.deepEqual(await rangs(page).evaluateAll((xs) => xs.map((x) => x.dataset.open)), ["course"], "les mots cherchés restent");
    assert.equal(await page.locator("[data-champ]").inputValue(), "fractionne");
  } finally { await context.close(); }
});

test("La recherche s'ouvre d'un toucher ou avec « / », sans accent ni majuscule, et vit dans l'adresse", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/journal", { changer: genres });
  try {
    const champ = page.locator('main input[type="search"]');
    assert.equal(await champ.count(), 0);
    await page.locator('[data-outil="chercher"]').click();
    assert.equal(await page.evaluate(() => document.activeElement?.type), "search", "on peut taper tout de suite");
    assert.equal(await champ.getAttribute("aria-label"), "Chercher une séance");
    for (const [mot, id] of [["fractionne", "course"], ["SQUAT", "force"], ["fontainebleau", "bloc"], ["6c", "bloc"], ["velo", "velo"], ["cote fractionne", "course"]]) {
      await champ.fill(mot);
      await page.waitForFunction((q) => new URLSearchParams(location.search).get("q") === q, mot);
      assert.deepEqual(await rangs(page).evaluateAll((xs) => xs.map((x) => x.dataset.open)), [id], mot);
    }
    await champ.fill("natation");
    await page.locator("[data-vide]").waitFor();
    assert.equal(plat(await page.locator("[data-vide]").innerText()), "Aucune séance ne correspond.");
    await page.locator('[data-outil="fermer-recherche"]').click();
    assert.equal(await champ.count(), 0); assert.equal(await rangs(page).count(), 5);
    assert.equal(new URL(page.url()).search, "");
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.outil), "chercher");
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press("/");
    await champ.waitFor();
    assert.equal(await champ.inputValue(), "", "le raccourci n'écrit pas sa touche");
    await page.keyboard.press("Escape");
    assert.equal(await champ.count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Une période venue d'un lien a sa page : toutes ses séances, sans toucher au filtre gardé", async () => {
  const { page, context, aller } = await ouvrir("regulier", "/journal?sport=yoga", { changer: genres });
  try {
    const cle = (recul) => { const d = new Date(jour(recul)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
    await aller(`/journal?du=${cle(3)}&au=${cle(1)}`);
    assert.deepEqual(await rangs(page).evaluateAll((xs) => xs.map((x) => x.dataset.open)), ["force", "bloc", "velo"], "les deux jours compris, tous les sports");
    assert.match(plat(await page.locator("h1").innerText()), /^Du \d+(er)?( \p{L}+)? au \d+(er)? \p{L}+/u);
    await page.locator("[data-toutes]").click();
    await page.waitForFunction(() => !location.search);
    assert.equal(plat(await page.locator("h1").innerText()), "Progrès");
    assert.deepEqual(await rangs(page).evaluateAll((xs) => xs.map((x) => x.dataset.open)), ["yoga"], "le filtre de la personne n'a pas bougé");
    await aller(`/journal?du=${cle(3)}&au=${cle(1)}&sport=cycling`);
    assert.deepEqual(await rangs(page).evaluateAll((xs) => xs.map((x) => x.dataset.open)), ["velo"]);
    // Une période impossible est ignorée, jamais devinée.
    for (const mauvaise of [`?du=${cle(1)}&au=${cle(3)}`, "?du=hier&au=demain", `?du=${cle(3)}`, "?du=2026-02-31&au=2026-03-02"]) {
      await aller(`/journal${mauvaise}`);
      assert.equal(plat(await page.locator("h1").innerText()), "Progrès", mauvaise);
    }
  } finally { await context.close(); }
});

test("Le calendrier : un mois, le sport dans la case, un jour ouvre sa séance, un jour chargé les montre", async () => {
  for (const width of [360, 390]) {
    const { page, context, erreurs } = await ouvrir("regulier", "/journal", { width, changer: (d) => { genres(d); d.history.push(ligne("soir", "yoga", 0, { date: jour(0, 13) })); } });
    try {
      await page.locator('[data-outil="calendrier"]').click();
      const cal = feuille(page);
      assert.equal(plat(await cal.locator("h2").first().innerText()), "Calendrier");
      const cases = await cal.locator("[data-jour]").evaluateAll((xs) => xs.map((x) => { const r = x.getBoundingClientRect(); return [Math.round(r.left), r.width, r.height, x.tagName]; }));
      assert.equal(new Set(cases.map((c) => c[0])).size, 7, "sept colonnes");
      assert.ok(cases.every(([, w, h]) => w >= 44 && h >= 48), `des cases de ${cases[0][1]} × ${cases[0][2]} px`);
      const auj = cal.locator(`[data-jour="${await page.evaluate(() => window.TitanFormat.dateKey(new Date()))}"]`);
      assert.match(plat(await auj.innerText()), /\(2\)$/);
      assert.match(await auj.getAttribute("aria-label"), /Yoga, Course à pied|Course à pied, Yoga/);
      await auj.click();
      assert.equal(await cal.locator("[data-du-jour] [data-open]").count(), 2);
      await cal.locator('[data-du-jour] [data-open="soir"]').click();
      await fiche(page).waitFor();
      assert.equal(new URL(page.url()).search, "?session=soir");
      await page.goBack();
      await page.waitForFunction(() => !location.search);
      assert.equal(await page.locator("dialog[open]").count(), 0);
      // Les mois sans rien de plus ancien, ou à venir, ne s'ouvrent pas.
      await page.locator('[data-outil="calendrier"]').click();
      assert.equal(await feuille(page).locator('[data-mois-vers="1"]').isDisabled(), true);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("Le calendrier suit le filtre, la recherche et les mois", async () => {
  const { page, context } = await ouvrir("regulier", "/journal?sport=running");
  try {
    await page.locator('[data-outil="calendrier"]').click();
    const cal = feuille(page), noms = () => cal.locator("button[data-jour]").evaluateAll((xs) => xs.map((x) => x.getAttribute("aria-label")));
    const titre = async () => plat(await cal.locator("[data-mois-nom]").innerText());
    const ici = await titre();
    await cal.locator('[data-mois-vers="-1"]').click();
    assert.notEqual(await titre(), ici);
    const pleins = await noms();
    assert.ok(pleins.length >= 2); assert.ok(pleins.every((n) => /Course à pied/.test(n) && !/Musculation|Yoga/.test(n)));
    const seul = cal.locator("button[data-jour]").first(), attendu = await seul.getAttribute("data-jour");
    await seul.click();
    await fiche(page).waitFor();
    assert.equal(await page.evaluate(() => window.TitanFormat.dateKey(window.TitanSessions.find(new URLSearchParams(location.search).get("session")).date)), attendu);
  } finally { await context.close(); }
});

test("Le calendrier suit la recherche et les archives, comme la liste ; la recherche effacée rend tous les jours", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/journal", { changer: (d) => { genres(d); d.history.push(ligne("cotes", "running", 4, { details: { note: "Fractionné court" } })); } });
  const dates = async () => { await page.locator('[data-outil="calendrier"]').click(); const cal = feuille(page), lus = [], avant = cal.locator('[data-mois-vers="-1"]'); for (let k = 0; k < 4; k++) { lus.push(...await cal.locator("button[data-jour]").evaluateAll((xs) => xs.map((x) => x.dataset.jour))); if (await avant.isDisabled()) break; await avant.click(); } await cal.locator("[data-fermer]").click(); return new Set(lus); };
  const attendues = (ids) => page.evaluate((ids) => { const l = [...window.state.history, ...(window.state.archivedHistory || [])]; return ids.map((id) => window.TitanFormat.dateKey(new Date(l.find((x) => x.id === id).date))); }, ids);
  try {
    // Le mois d'avant existe toujours : une séance d'il y a quarante jours, d'un autre mot.
    await page.evaluate((l) => { window.state.history.push(l); window.state.archivedHistory = [{ ...l, id: "rangee", client_event_id: "rangee", date: new Date(Date.now() - 2 * 864e5).toISOString(), archived_at: new Date().toISOString() }]; window.dispatchEvent(new Event("titan:history-updated")); }, ligne("ancienne", "yoga", 40));
    const toutes = await dates();
    await page.locator('[data-outil="chercher"]').click();
    await page.locator("[data-champ]").fill("fractionne");
    await page.waitForFunction(() => new URLSearchParams(location.search).get("q") === "fractionne");
    assert.deepEqual([...await dates()].sort(), [...new Set(await attendues(["course", "cotes"]))].sort());
    await page.locator('[data-outil="fermer-recherche"]').click();
    await page.waitForFunction(() => !location.search);
    assert.deepEqual([...await dates()].sort(), [...toutes].sort());
    await page.locator('[data-outil="menu"]').click();
    await feuille(page).locator('[data-menu="archives"]').click();
    await page.waitForURL(/archives=1/);
    assert.deepEqual([...await dates()], await attendues(["rangee"]), "seulement les séances archivées");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Les archives : une page à elles, depuis le menu de l'écran ; Mes parcours seulement si son drapeau est ouvert", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/journal", { changer: genres });
  try {
    await page.evaluate(() => { window.state.archivedHistory = [{ ...window.state.history[0], id: "archivee", client_event_id: "archivee", archived_at: new Date().toISOString() }]; window.dispatchEvent(new Event("titan:history-updated")); });
    await page.locator('[data-outil="menu"]').click();
    const menu = (await feuille(page).locator(".lig").allInnerTexts()).map(plat);
    assert.deepEqual(menu, ["Archives 1 séance", "Mes parcours"]);
    await feuille(page).locator('[data-menu="archives"]').click();
    await page.waitForURL(/archives=1/);
    assert.equal(plat(await page.locator("h1").innerText()), "Archives");
    assert.deepEqual(await rangs(page).evaluateAll((xs) => xs.map((x) => x.dataset.open)), ["archivee"]);
    await rangs(page).first().click();
    await fiche(page).waitFor();
    assert.match(plat(await fiche(page).innerText()), /Archivée/);
    await page.goBack(); await page.waitForURL(/archives=1/);
    await page.goBack(); await page.waitForFunction(() => !location.search);
    assert.equal(await rangs(page).count(), 5);
    await page.evaluate(() => { window.titanFlags = { enabled: () => false }; });
    await page.locator('[data-outil="menu"]').click();
    assert.deepEqual((await feuille(page).locator(".lig").allInnerTexts()).map(plat), ["Archives 1 séance"]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

const enFile = (page, items) => page.evaluate((items) => {
  window.TitanQueue.list = () => items.map((i) => ({ ownerId: window.state.user.id, attempts: 1, ...i }));
  window.appels = 0;
  window.flushPendingTrainingLogs = () => { window.appels++; return new Promise((ok, non) => { window.finir = ok; window.rater = non; }); };
  window.dispatchEvent(new Event("titan:pending-changed"));
}, items);
const attente = { key: "q1", status: "pending", payload: { details: { client_event_id: "en-file" } } };

test("Ce qui attend un envoi : une ligne, un seul envoi à la fois, la suite dite en clair", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/journal#attente", { changer: genres });
  try {
    await enFile(page, [attente]);
    const bloc = page.locator("#attente"), envoyer = bloc.locator("[data-retry]");
    await envoyer.waitFor();
    assert.equal(await page.evaluate(() => document.activeElement?.id), "attente", "le lien des Réglages y mène");
    assert.match(plat(await bloc.innerText()), /^1 séance attend son envoi Envoyer$/);
    await envoyer.click();
    await page.waitForFunction(() => window.appels === 1);
    // La file redessine l'écran pendant l'envoi : le bouton reste pris.
    await page.evaluate(() => { window.dispatchEvent(new Event("titan:pending-changed")); window.dispatchEvent(new Event("titan:history-updated")); });
    await page.waitForTimeout(80);
    assert.equal(await envoyer.isDisabled(), true);
    await envoyer.click({ force: true }).catch(() => {});
    await page.evaluate(() => { const b = document.querySelector("[data-retry]"); b.disabled = false; b.click(); });
    await page.waitForTimeout(50);
    assert.equal(await page.evaluate(() => window.appels), 1);
    await page.evaluate(() => window.finir({ sent: 0, remaining: 1 }));
    await page.locator(".toast", { hasText: "Envoi incomplet" }).waitFor();
    await page.waitForFunction(() => !document.querySelector("[data-retry]").disabled);
    // Un autre compte prend la page pendant l'envoi du premier : son bouton est libre, et rien ne lui est dit.
    await envoyer.click(); await page.waitForFunction(() => window.appels === 2);
    await page.evaluate(() => { window.state.user.id = "autre-compte"; window.dispatchEvent(new Event("titan:history-updated")); });
    await page.waitForFunction(() => document.querySelector("[data-retry]") && !document.querySelector("[data-retry]").disabled);
    await page.locator(".toast").waitFor({ state: "detached" }).catch(() => {});
    await page.evaluate(() => window.finir({ sent: 1, remaining: 0 }));
    await page.waitForTimeout(100);
    assert.equal(await page.locator(".toast", { hasText: "envoyées" }).count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Une séance refusée le dit avec son motif ; la retirer se confirme", async () => {
  const { page, context } = await ouvrir("regulier", "/journal", { changer: genres });
  try {
    await enFile(page, [attente, { key: "q2", status: "error", reason: "Distance impossible", payload: { details: { client_event_id: "refusee" } } }]);
    const bloc = page.locator("#attente");
    await bloc.waitFor();
    assert.match(plat(await bloc.innerText()), /1 séance refusée : Distance impossible/);
    await page.evaluate(() => { window.titanDiscardRefusedSessions = async () => { window.retirees = (window.retirees || 0) + 1; }; });
    await bloc.locator("[data-discard-refused]").click();
    assert.match(plat(await feuille(page).innerText()), /Retirer la séance refusée/);
    await feuille(page).getByRole("button", { name: "Garder" }).click();
    assert.equal(await page.evaluate(() => window.retirees), undefined);
    await bloc.locator("[data-discard-refused]").click();
    await feuille(page).getByRole("button", { name: "Retirer", exact: true }).click();
    await page.waitForFunction(() => window.retirees === 1);
  } finally { await context.close(); }
});

const INCONNUE = "00000000-0000-4000-8000-0000000c2049";
test("Un lien vers une séance absente : cherchée d'abord, puis introuvable, et le chemin des archives", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", `/journal?session=${INCONNUE}`);
  try {
    const m = page.locator("[data-absente]");
    await m.waitFor({ timeout: 9000 });
    assert.equal(await m.getAttribute("data-absente"), "introuvable");
    assert.match(plat(await m.innerText()), /Séance introuvable/);
    assert.equal(await page.evaluate(() => document.activeElement?.matches("[data-absente] h2")), true, "le lecteur d'écran l'annonce");
    await page.locator("[data-voir-archives]").click();
    await page.waitForURL(/archives=1/);
    assert.equal(plat(await page.locator("h1").innerText()), "Archives");
    // Le compte n'est nommé que s'il a répondu ; sinon l'écran ne parle que de cet appareil.
    for (const [checked, dite] of [["account", /^Séance introuvable Elle n’est pas dans ton compte\./], ["device", /^Séance introuvable Elle n’est pas sur cet appareil\./]]) {
      await page.evaluate(([id, checked]) => { window.TitanSessions.lookup = async () => ({ log: null, checked }); history.pushState({}, "", `/journal?session=${id}`); dispatchEvent(new PopStateEvent("popstate")); }, [INCONNUE.replace("c2049", checked === "account" ? "c2050" : "c2051"), checked]);
      await page.locator('[data-absente="introuvable"]').waitFor({ timeout: 9000 });
      assert.match(plat(await m.innerText()), dite);
    }
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Hors ligne, une séance absente n'est pas dite introuvable ; le réseau revenu, « Réessayer » la trouve", async () => {
  const { page, context } = await ouvrir("regulier", "/journal", { changer: genres });
  try {
    await page.evaluate(() => { window.reseau = false; Object.defineProperty(Navigator.prototype, "onLine", { configurable: true, get: () => window.reseau }); });
    await page.evaluate((id) => { history.pushState({}, "", `/journal?session=${id}`); dispatchEvent(new PopStateEvent("popstate")); }, INCONNUE);
    const m = page.locator('[data-absente="indisponible"]');
    await m.waitFor({ timeout: 9000 });
    assert.doesNotMatch(plat(await m.innerText()), /introuvable|supprimée/i);
    await page.evaluate((id) => { window.reseau = true; window.TitanSessions.lookup = async () => ({ log: { ...window.state.history[0], id, client_event_id: id }, checked: "account" }); }, INCONNUE);
    await m.locator("[data-reessayer]").click();
    await fiche(page).waitFor();
  } finally { await context.close(); }
});

test("Un lien lu avant l'arrivée des séances attend, puis ouvre la bonne, nommée par son identifiant d'envoi", async () => {
  const { page, context } = await ouvrir(null, "/journal?log=tardive");
  try {
    await page.locator('[data-absente="recherche"]').waitFor();
    await page.evaluate((l) => { window.state.history = [{ ...l, user_id: window.state.user.id }]; window.dispatchEvent(new Event("titan:history-updated")); }, ligne("rang-serveur", "yoga", 1, { client_event_id: "tardive" }));
    await fiche(page).waitFor();
    assert.equal(await page.locator("[data-absente]").count(), 0);
  } finally { await context.close(); }
});

test("Sur un ordinateur : la liste à gauche, la séance à droite, les flèches, un seul retour", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/journal", { width: 1440, height: 900 });
  try {
    const ids = await rangs(page).evaluateAll((xs) => xs.slice(0, 4).map((x) => x.dataset.open)), entrees = await page.evaluate(() => history.length);
    assert.equal(await fiche(page).getAttribute("data-fiche"), ids[0], "la plus récente est ouverte");
    assert.equal(new URL(page.url()).search, "", "sans changer l'adresse");
    const [gauche, droite] = [await page.locator("[data-liste]").boundingBox(), await fiche(page).boundingBox()];
    assert.ok(gauche.x + gauche.width <= droite.x);
    await rangs(page).nth(1).click();
    assert.equal(await fiche(page).getAttribute("data-fiche"), ids[1]);
    assert.equal(await page.locator('[data-liste] [aria-current="true"]').getAttribute("data-open"), ids[1]);
    await page.keyboard.press("ArrowDown");
    await page.waitForFunction((id) => document.querySelector("[data-fiche]")?.dataset.fiche === id, ids[2]);
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.open), ids[2], "le curseur suit");
    await page.keyboard.press("ArrowDown"); await page.keyboard.press("ArrowUp");
    await page.waitForFunction((id) => document.querySelector("[data-fiche]")?.dataset.fiche === id, ids[2]);
    assert.equal(await page.evaluate(() => history.length), entrees + 1, "lire dix séances ne fait pas dix retours");
    await page.goBack();
    await page.waitForFunction(() => !location.search);
    assert.equal(await fiche(page).getAttribute("data-fiche"), ids[0]);
    // La fenêtre se rétrécit sur une séance ouverte : elle devient une page.
    await rangs(page).nth(1).click();
    await page.setViewportSize({ width: 800, height: 900 });
    await page.waitForFunction(() => !document.querySelector("[data-liste]")?.getClientRects().length);
    assert.equal(await fiche(page).isVisible(), true);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Sans séance : une phrase et un bouton ; tout est archivé : le chemin des archives", async () => {
  const vide = await ouvrir("nouveau", "/journal");
  try {
    assert.match(plat(await vide.page.locator("[data-vide]").innerText()), /^Ta première séance s’écrira ici\. Noter une séance$/);
    assert.equal(await vide.page.locator("main .bt").count(), 1);
    assert.equal(await vide.page.locator("main [data-filtre], main [data-outil]").count(), 0, "rien à filtrer ni à chercher");
    assert.ok((await releve(vide.page)).ecrans <= 1);
    await vide.page.evaluate((l) => { window.state.archivedHistory = [{ ...l, archived_at: l.date }]; window.dispatchEvent(new Event("titan:history-updated")); }, ligne("a", "yoga", 3));
    await vide.page.locator("[data-voir-archives]").click();
    assert.equal(await rangs(vide.page).count(), 1);
  } finally { await vide.context.close(); }
});

test("Un autre compte ne voit jamais les séances du premier", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/journal");
  try {
    await rangs(page).nth(2).click();
    await fiche(page).waitFor();
    assert.deepEqual(await page.evaluate(() => { window.dispatchEvent(new Event("titan:account-changing")); return [document.querySelectorAll("[data-open]").length, document.querySelectorAll("[data-fiche] *").length]; }), [0, 0]);
    await page.evaluate((l) => { window.state.user.id = "autre-compte"; window.state.history = [l]; window.dispatchEvent(new Event("titan:history-updated")); }, ligne("sienne", "yoga", 1));
    await page.waitForFunction(() => document.querySelector('[data-open="sienne"]'));
    assert.equal(await page.locator("[data-fiche]").count(), 0, "la séance du premier compte ne revient pas par l'adresse");
    assert.equal(new URL(page.url()).searchParams.get("session"), null);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Mille séances et plus : les mois se chargent en descendant, chacune reste joignable au clavier", async () => {
  const { page, context } = await ouvrir("avance", "/journal");
  try {
    const premier = await rangs(page).count();
    assert.ok(premier >= 40 && premier < 200, `${premier} au départ`);
    await page.locator("[data-more]").focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction((n) => document.querySelectorAll("[data-liste] [data-open]").length > n, premier);
    assert.equal(await page.evaluate(() => document.activeElement?.matches("[data-open]")), true, "le curseur passe à la première séance chargée");
    for (let i = 0; i < 30 && await page.locator("[data-more]").count(); i++) { await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(60); }
    assert.equal(await rangs(page).count(), 600);
  } finally { await context.close(); }
});

test("Ce qui attend un envoi ne se dit qu'une fois : la ligne qui agit remplace celle de l'en-tête", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/journal", { changer: genres });
  try {
    await enFile(page, [attente]);
    await page.locator("#attente [data-retry]").waitFor();
    assert.equal(await page.locator(".coq-bandeau").filter({ visible: true }).count(), 0);
    // Hors ligne, l'en-tête reste : c'est lui qui le dit.
    await context.setOffline(true);
    await page.locator('.coq-bandeau[data-etat="offline"]').waitFor();
    await context.setOffline(false);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Le trophée va au jour où la marque est tombée, comme dans Records, pas à la séance qui l'égale", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/journal", { changer: (data) => {
    const course = (id, recul, km, minutes) => ({ ...ligne(id, "running", recul), unit: "km", val: km, details: { duration: minutes } });
    data.history = [course("egale", 1, 12, 70), course("battue", 8, 12, 71), course("avant", 20, 9, 55)];
  } });
  try {
    await page.locator('[data-open="egale"]').waitFor();
    assert.deepEqual(await page.locator("[data-liste] [data-open]").evaluateAll((xs) => xs.filter((x) => x.querySelector("[data-signe], .signe")).map((x) => x.dataset.open)), ["battue"]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
