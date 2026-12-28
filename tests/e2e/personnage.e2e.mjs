// F23 : le personnage qui grandit, de « Enregistrer » au Profil. Un compte de démonstration répond à la place du serveur ; aucun hôte externe.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, feuille, ouvrir, plat, releve } from "./_progres.mjs";
import { JOURNAL, pendantUneRelecture, vider } from "./_appareil-neuf.mjs";
demarrer();

const LOG = "00000000-0000-4000-8000-00000000a001", CLE = "screens.personnage";
const RECU = { log_id: LOG, xp: 312, credits: 31, requested_xp: 312, level_after: 14, xp_after: 4797, leveled_up: 0 };
/** jours : le nombre de jours actifs d'avant, un jour sur deux, le dernier avant-hier. */
async function compte(t, { jours, chemin = "/training?sport=running", drapeau = true, sports = ["running"], reponse = RECU, ...options }) {
  const f = await ouvrir("regulier", chemin, {
    ...options, changer: (d) => {
      const modele = d.history[0];
      if (jours !== undefined) d.history = Array.from({ length: jours }, (_, i) => {
        const quand = new Date(Date.now() - (i + 1) * 2 * 864e5).toISOString(), id = `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`;
        return { ...structuredClone(modele), id, client_event_id: id, sport: sports[i % sports.length], unit: "min", val: 40, created_at: quand, date: quand, performed_at: quand, details: { duration: 40, client_event_id: id } };
      });
      if (reponse) d.rpc.titan_submit_training_session = reponse;
      for (const o of [d.flags, d.rpc.titan_feature_flags_v1.flags]) o[CLE] = drapeau;
    },
  });
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  return f;
}
const ecran = (page) => page.locator('[data-test="resultat"][open]'), scene = (page) => page.locator('[data-test="personnage"][open]');
const bloc = (page, genre) => ecran(page).locator(`[data-personnage="${genre}"]`);
async function noter(page) {
  await page.locator(".saisie").waitFor();
  await page.locator('[data-k="distance"]').fill("8,2");
  await page.locator('[data-k="durM"]').fill("44");
  await page.locator('[data-act="save"]').click();
  await ecran(page).waitFor({ timeout: 8000 });
}
const terminer = (page) => ecran(page).locator('[data-resultat="terminer"]').click();
const memoire = (page) => page.evaluate(() => JSON.parse(localStorage.getItem(`titan_personnage_v1:${window.state.user.id}`)).memoire);

test("la séance du dixième jour : la pièce est nommée, la scène se joue une fois, et le nombre suivant est exact", async (t) => {
  const { page } = await compte(t, { jours: 9 });
  await noter(page);
  await bloc(page, "gagne").waitFor();
  assert.match(plat(await bloc(page, "gagne").innerText()), /^Nouvelle pièce : un sac à dos Encore 5 jours actifs Prochaine pièce : une couverture$/);
  await terminer(page);
  await scene(page).waitFor();
  assert.match(plat(await scene(page).innerText()), /^Nouvelle pièce : un sac à dos 10 jours actifs Encore 5 jours actifs/);
  assert.equal(await scene(page).getByRole("img", { name: /Il porte : un chaperon, des bottes, une sacoche, un sac à dos/ }).count(), 1, "dit au lecteur d'écran");
  assert.equal((await memoire(page)).vu, 10);
  await scene(page).locator("[data-continuer]").click();
  await page.waitForURL(/aujourdhui/);
  await page.locator('[data-personnage="ligne"]').waitFor();
  assert.match(plat(await page.locator('[data-personnage="ligne"]').innerText()), /Ton personnage Encore \d+ jours actifs/);
});

test("un jour sans nouvelle pièce : ce qui s'est rapproché, et aucune scène", async (t) => {
  const { page } = await compte(t, { jours: 10 });
  await noter(page);
  await bloc(page, "rapproche").waitFor();
  assert.match(plat(await bloc(page, "rapproche").innerText()), /^Ce jour actif compte\. Encore 4 jours actifs Prochaine pièce : une couverture$/);
  await terminer(page);
  await page.waitForURL(/aujourdhui/);
});

test("une séance en attente n'annonce rien de gagné ; elle ne crée aucune étape", async (t) => {
  const { page } = await compte(t, { jours: 9, reponse: null });
  await page.evaluate(() => { const rpc = window.titanClient.rpc.bind(window.titanClient); window.titanClient.rpc = (n, p) => (n === "titan_submit_training_session" ? Promise.resolve({ data: null, error: { message: "TypeError: Failed to fetch" } }) : rpc(n, p)); });
  await noter(page);
  await bloc(page, "attente").waitFor();
  assert.equal(plat(await bloc(page, "attente").innerText()), "Ton jour actif compte dès que la séance est confirmée.");
  await terminer(page);
  await page.waitForURL(/aujourdhui/);
});

test("un ancien joueur a tout d'un coup : cent jours, aucune scène rejouée ; le Profil compare deux dates", async (t) => {
  const { page } = await compte(t, { jours: 100, chemin: "/profile", sports: ["running", "bouldering"] });
  const p = page.locator('#profil [data-personnage="profil"]');
  await p.waitFor();
  assert.equal(await p.locator(".pn-figure").getAttribute("data-rang"), "11");
  assert.match(plat(await p.innerText()), /^Encore 50 jours actifs Prochaine pièce : un fanion Avant \/ maintenant/);
  assert.equal(await page.locator('[data-test="personnage"]').count(), 0);
  assert.equal(await p.evaluate((e) => e === e.parentElement.firstElementChild), true, "en haut du Profil");
  await p.getByRole("radio", { name: "Premier jour" }).click();
  await p.locator(".pn-deux").waitFor();
  assert.match(plat(await p.locator(".pn-deux").innerText()), /^Avant 1 jour actif Maintenant 100 jours actifs$/);
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("data-choix")), "premier", "le curseur reste");
  await p.locator('[data-pn="partager"]').click();
  await feuille(page).locator("canvas[aria-label]").waitFor();
  const [image] = await Promise.all([page.waitForEvent("download"), feuille(page).locator("[data-pn-envoyer]").click()]);
  assert.equal(image.suggestedFilename(), "titan-personnage.png");
});

test("le Profil au téléphone, à 320 px et sur un ordinateur : rien ne déborde, tout se touche", async (t) => {
  for (const [width, height] of [[390, 844], [320, 640], [1280, 900]]) {
    const { page } = await compte(t, { jours: 31, chemin: "/profile", width, height });
    await page.locator('#profil [data-personnage="profil"]').waitFor();
    const r = await releve(page);
    assert.deepEqual(r.petites, [], `${width}`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${width}`);
  }
});

test("son apparence : la cape et chacune des cinq aides se choisissent, et restent", async (t) => {
  const { page, aller } = await compte(t, { jours: 31, chemin: "/profile" });
  await page.locator('[data-pn="pieces"]').click();
  for (const aide of ["baton", "bequilles", "fauteuil", "lame"]) {
    await feuille(page).locator(`[data-pn-aides] [data-choix="${aide}"]`).click();
    await page.waitForFunction((a) => document.querySelector("#profil .pn-figure i[data-forme]")?.getAttribute("data-forme").includes(a), aide);
  }
  await feuille(page).locator('[data-pn-cape="garance"]').click();
  assert.equal(await feuille(page).locator('[data-pn-cape="garance"]').getAttribute("aria-checked"), "true");
  await aller("/profile");
  const figure = page.locator("#profil .pn-figure").first();
  await figure.waitFor();
  assert.equal(await figure.evaluate((f) => f.style.getPropertyValue("--cape") === window.TitanPersonnageCalques.TEINTES.garance), true, "la cape garance, dans la lumière du soir");
  assert.match(await figure.locator("i").first().getAttribute("data-forme"), /lame/);
});

test("drapeau fermé : rien n'est demandé, rien ne se voit ; en retard : tout arrive sans recharger", async (t) => {
  const ferme = await compte(t, { jours: 9, drapeau: false }), demandes = [];
  ferme.page.on("request", (r) => demandes.push(r.url()));
  await noter(ferme.page);
  await terminer(ferme.page);
  await ferme.page.waitForURL(/aujourdhui/);
  await ferme.page.locator("#qg[aria-busy=false]").waitFor();
  assert.deepEqual(demandes.filter((u) => /personnage|grande-scene/.test(u)), []);
  assert.equal(await ferme.page.locator("[data-personnage]").count(), 0);
  const tard = await compte(t, { jours: 9, drapeauxTardifs: true });
  await noter(tard.page);
  assert.equal(await tard.page.locator("[data-personnage]").count(), 0);
  await tard.page.evaluate(() => window.laisserPasser());
  await bloc(tard.page, "gagne").waitFor();
});

test("sans compte : le personnage suit les séances de l'appareil", async (t) => {
  const f = await ouvrir(null, "/training?sport=running", { ajout: "" });
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  await f.context.addInitScript((cle) => localStorage.setItem("titan_flags_v1:anon", JSON.stringify({ at: Date.now(), flags: { [cle]: true } })), CLE);
  await f.aller("/training?sport=running");
  await noter(f.page);
  await bloc(f.page, "gagne").waitFor();
  assert.match(plat(await bloc(f.page, "gagne").innerText()), /^Nouvelle pièce : un chaperon Encore 2 jours actifs Prochaine pièce : des bottes$/);
});

test("les calques restent à leur place, quelle que soit la forme du cadre : la toile le couvre, au même endroit pour tous", async (t) => {
  const { page, aller } = await compte(t, { jours: 12, chemin: "/profile" });
  for (const [width, height, chemin] of [[390, 844, "/profile"], [1280, 800, "/profile"], [390, 844, "/aujourdhui"]]) {
    await page.setViewportSize({ width, height });
    await aller(chemin);
    // Le Profil se redessine quand ses lectures arrivent : la figure se trouve et se mesure d'un même coup, jamais une figure déjà retirée.
    const lue = await page.waitForFunction(() => {
      const f = document.querySelector(".pn-figure:not([data-attend])");
      if (!f?.getBoundingClientRect().width) return null;
      const c = f.getBoundingClientRect(), t = f.querySelector(".pn-toile").getBoundingClientRect(), C = window.TitanPersonnageCalques, k = t.width / C.TOILE[0];
      const attendus = C.calques(Number(f.dataset.rang), "aucune", ["endurance"]).map((q) => q.place);
      return { couvre: t.left <= c.left + 1 && t.top <= c.top + 1 && t.right >= c.right - 1 && t.bottom >= c.bottom - 1, forme: t.width / t.height,
        ecarts: [...f.querySelectorAll(".pn-toile > *")].map((e, i) => { const b = e.getBoundingClientRect(), [x, y, l, h] = attendus[i]; return Math.max(...[b.left - t.left - x * k, b.top - t.top - y * k, b.width - l * k, b.height - h * k].map(Math.abs)); }) };
    });
    const r = await lue.jsonValue();
    assert.ok(r.couvre, `${chemin} ${width}`);
    assert.ok(Math.abs(r.forme - .75) < .01, `${r.forme}`);
    assert.ok(r.ecarts.length === 4 && Math.max(...r.ecarts) < 1.5, `${chemin} ${width} : ${r.ecarts}`);
  }
});

test("la figure paraît d'un coup, tous ses calques ensemble ; une image qui manque ne la cache pas pour toujours", async (t) => {
  const { page } = await compte(t, { jours: 12, chemin: "/profile" });
  // Le Profil se redessine quand ses lectures arrivent : la figure et ses images se lisent d'un même coup.
  const lue = await page.waitForFunction(() => { const f = document.querySelector("#profil .pn-figure:not([data-attend])"); return f && { images: [...f.querySelectorAll("img")].map((i) => i.naturalWidth) }; });
  const { images } = await lue.jsonValue();
  assert.ok(images.length >= 3 && images.every((n) => n > 0), `${images}`);
  await page.route(/personnage\/aucune-\d+\.webp/, (r) => r.abort());
  // La copie se pose hors du Profil : posée dedans, un redessin l'effaçait, et l'essai attendait une figure qui n'existait plus.
  await page.evaluate(() => {
    const c = document.querySelector("#profil .pn-figure").cloneNode(true);
    c.setAttribute("data-attend", ""); c.id = "seconde"; c.style.cssText += ";position:fixed;top:0;left:0;width:150px;z-index:99";
    c.querySelectorAll("img").forEach((i) => { i.src += "?bis"; });
    document.body.append(c);
  });
  await page.locator("#seconde:not([data-attend])").waitFor();
});

test("un réseau qui ne répond jamais, sans une erreur : la figure paraît quand même, sans cape seule, puis se complète", async (t) => {
  const { page } = await compte(t, { jours: 12, chemin: "/profile" }), retenues = [];
  // La cape seule arrive ; toutes les autres images attendent une réponse qui ne vient pas.
  await page.route(/atlas\/personnage\//, (r) => (/-cape\.webp/.test(r.request().url()) ? r.continue() : void retenues.push(r)));
  await page.reload({ waitUntil: "domcontentloaded" });
  const figure = page.locator("#profil .pn-figure").first(), cape = figure.locator("[data-forme]");
  await page.locator("#profil .pn-figure[data-attend]").first().waitFor({ state: "attached" });
  await page.locator("#profil .pn-figure:not([data-attend])").first().waitFor({ timeout: 10000 });
  assert.equal(await cape.evaluate((c) => getComputedStyle(c).visibility), "hidden", "la cape seule serait un aplat");
  for (const r of retenues) await r.continue().catch(() => {});
  await page.waitForFunction(() => { const c = document.querySelector("#profil .pn-figure [data-forme]"); return c && getComputedStyle(c).visibility === "visible" && c.previousElementSibling.naturalWidth > 0; });
});

test("le mouvement : deux secondes, un geste la pose, et le mouvement réduit la montre posée", async (t) => {
  const { page } = await compte(t, { jours: 2 });
  await noter(page);
  await bloc(page, "gagne").waitFor();
  await terminer(page);
  await scene(page).waitFor();
  assert.equal(await scene(page).evaluate((d) => d.getAnimations({ subtree: true }).filter((a) => a.animationName?.startsWith("pn-")).length), 0, "mouvement réduit");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const fins = await scene(page).evaluate((d) => d.getAnimations({ subtree: true }).filter((a) => a.animationName?.startsWith("pn-")).map((a) => Number(a.effect.getComputedTiming().endTime)));
  assert.equal(fins.length, 3);
  assert.ok(Math.max(...fins) <= 3000, `${fins}`);
  await scene(page).locator("h2").dispatchEvent("pointerdown");
  assert.equal(await scene(page).evaluate((d) => d.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length), 0);
});

test("sur le plus petit téléphone, la grande scène tient d'un seul tenant : le bouton se voit en entier", async (t) => {
  const { page } = await compte(t, { jours: 29, width: 320, height: 568 });
  await noter(page);
  await bloc(page, "gagne").waitFor();
  await terminer(page);
  await scene(page).waitFor();
  const bas = await scene(page).locator("[data-continuer]").evaluate((b) => b.getBoundingClientRect().bottom);
  assert.ok(bas <= 568 - 8, `bas du bouton : ${bas}`);
});

/** F24 se branche ici : une source facultative, qui dit ce que la séance a changé au hameau et le montre. Un faux hameau suffit à tenir le contrat. */
const poserHameau = (page) => page.evaluate(() => {
  window.__hameau = { lus: [], montres: 0 };
  const vue = {
    moment(log, logs, compte) { window.__hameau.lus.push([Boolean(log.id), logs.length, compte === window.state.user.id, log.syncStatus]); return { ligne: "Le moulin tourne", detail: "Encore 4 jours actifs", stade: 3 }; },
    montrer({ moment, compte, suite }) {
      window.__hameau.montres++;
      const d = document.createElement("dialog");
      d.dataset.test = "hameau"; d.innerHTML = `<p>${moment.stade}</p><button data-continuer>Continuer</button>`;
      if (compte !== window.state.user.id) throw new Error("compte");
      d.addEventListener("click", (e) => { if (e.target.closest("[data-continuer]")) { d.close(); suite(); } });
      document.body.append(d); d.showModal();
    },
  };
  window.titanHameau = () => Promise.resolve(vue);
});
const village = (page) => page.locator('[data-test="hameau"][open]'), ligneHameau = (page) => ecran(page).locator('[data-moment="hameau"]');

test("le hameau seul, personnage fermé : sa ligne, puis sa scène ; rien du personnage n'est demandé", async (t) => {
  const { page } = await compte(t, { jours: 9, drapeau: false }), demandes = [];
  page.on("request", (r) => demandes.push(new URL(r.url()).pathname));
  await poserHameau(page);
  await noter(page);
  await ligneHameau(page).waitFor();
  assert.equal(plat(await ligneHameau(page).innerText()), "Le moulin tourne Encore 4 jours actifs");
  await terminer(page);
  await village(page).waitFor();
  assert.deepEqual(await page.evaluate(() => window.__hameau.lus.at(-1)), [true, 10, true, "confirmed"], "lu une fois la séance confirmée");
  await village(page).locator("[data-continuer]").click();
  await page.waitForURL(/aujourdhui/);
  assert.ok(demandes.includes("/js/core/grande-scene.js"));
  assert.deepEqual(demandes.filter((u) => /personnage/.test(u)), []);
});

test("le personnage et le hameau ensemble : le personnage en grand, le hameau en une ligne", async (t) => {
  const { page } = await compte(t, { jours: 9 });
  await poserHameau(page);
  await noter(page);
  await bloc(page, "gagne").waitFor();
  await ligneHameau(page).waitFor();
  await terminer(page);
  await scene(page).waitFor();
  assert.equal(await page.evaluate(() => window.__hameau.montres), 0);
  await scene(page).locator("[data-continuer]").click();
  await page.waitForURL(/aujourdhui/);
});

test("les deux ouverts, un jour sans pièce : le hameau prend la grande scène ; en attente du serveur, il ne dit rien", async (t) => {
  const jour = await compte(t, { jours: 10 });
  await poserHameau(jour.page);
  await noter(jour.page);
  await bloc(jour.page, "rapproche").waitFor();
  await ligneHameau(jour.page).waitFor();
  await terminer(jour.page);
  await village(jour.page).waitFor();
  const attente = await compte(t, { jours: 9, reponse: null });
  await attente.page.evaluate(() => { const rpc = window.titanClient.rpc.bind(window.titanClient); window.titanClient.rpc = (n, p) => (n === "titan_submit_training_session" ? Promise.resolve({ data: null, error: { message: "TypeError: Failed to fetch" } }) : rpc(n, p)); });
  await poserHameau(attente.page);
  await noter(attente.page);
  await bloc(attente.page, "attente").waitFor();
  assert.equal(await ligneHameau(attente.page).count(), 0);
  await terminer(attente.page);
  await attente.page.waitForURL(/aujourdhui/);
});

/* Un appareil neuf : quelqu'un qui a marché des mois ne voit jamais son personnage presque nu. 62 jours actifs : la neuvième pièce. */
const appareilNeuf = async (t, journal, chemin, { jours = 62, ...options } = {}) => vider(await compte(t, { jours, chemin: "/adventure", ajout: JOURNAL, ...options }), journal, chemin);
const attend = (page, raison) => page.locator(`.pn-profil [data-journal="${raison}"]`);
/** Lue d'un même coup : le Profil se redessine quand ses lectures arrivent, un élément tenu entre-temps n'est plus dans la page. */
const place = async (page, quoi = ".pn-figure") => (await page.waitForFunction((q) => { const r = document.querySelector(`#personnage ${q}`)?.getBoundingClientRect(); return r?.width ? [r.left, r.top + scrollY, r.width, r.height].map(Math.round) : null; }, quoi)).jsonValue();
const vus = (page) => page.evaluate(() => window.etatsVus);

for (const width of [390, 1280]) test(`appareil neuf, processeur lent, ${width} px : le Profil garde la place de la figure, puis la montre en une fois`, async (t) => {
  const { page } = await appareilNeuf(t, "attend", "/profile", { width });
  await attend(page, "encore").waitFor();
  assert.equal(plat(await page.locator("#personnage").innerText()), "Ton journal arrive encore. Ton personnage t’attend tel quel.");
  assert.equal(await page.locator("#personnage img, #personnage [data-forme], #personnage button").count(), 0, "ni pièce, ni ombre, ni bouton");
  const avant = await place(page);
  assert.ok(avant[3] > 300, `${avant}`);
  await page.evaluate(() => window.journal.mettre(""));
  await page.locator('#personnage .pn-figure[data-rang="9"]:not([data-attend])').waitFor();
  assert.deepEqual(await place(page), avant, "sans saut");
  assert.deepEqual(await vus(page), ["9"], "jamais une figure moins équipée");
  assert.equal(await page.locator(".pn-neuve").count(), 0, "rien n'est annoncé comme neuf");
});

test("appareil neuf, Profil : lecture en échec puis « Réessayer » ; hors ligne, la figure vient seule avec le réseau", async (t) => {
  const { page, context } = await appareilNeuf(t, "panne", "/profile");
  await attend(page, "panne").waitFor();
  assert.equal(plat(await page.locator("#personnage").innerText()), "Ton journal n’a pas pu être lu. Ton personnage t’attend tel quel. Réessayer");
  await page.locator("#personnage").getByRole("button", { name: "Réessayer" }).click();
  await attend(page, "panne").waitFor();
  await context.setOffline(true);
  await attend(page, "horsLigne").waitFor();
  assert.equal(plat(await page.locator("#personnage").innerText()), "Hors ligne. Ton journal n’est pas encore sur cet appareil. Ton personnage t’attend tel quel.");
  await page.evaluate(() => window.journal.mettre(""));
  await context.setOffline(false);
  await page.locator('#personnage .pn-figure[data-rang="9"]').waitFor();
  assert.deepEqual(await vus(page), ["9"]);
});

test("un compte vraiment neuf voit son personnage sans pièce, une fois son journal lu ; un appareil qui se souvient n'attend pas", async (t) => {
  const { page } = await appareilNeuf(t, "attend", "/profile", { jours: 0 });
  await attend(page, "encore").waitFor();
  await page.evaluate(() => window.journal.mettre(""));
  await page.locator('#personnage .pn-figure[data-rang="0"]').waitFor();
  const { page: autre } = await appareilNeuf(t, "attend", "/profile");
  await attend(autre, "encore").waitFor();
  await autre.evaluate(() => localStorage.setItem(`titan_personnage_v1:${window.state.user.id}`, JSON.stringify({ memoire: { acquis: 60, vu: 60, objets: [], vus: [] } })));
  await autre.reload();
  await autre.locator('#personnage .pn-figure[data-rang="9"]').waitFor();
  assert.equal(await attend(autre, "encore").count(), 0);
});

test("appareil neuf, Accueil : la ligne garde sa place et dit que le journal arrive", async (t) => {
  const { page } = await compte(t, { jours: 62, chemin: "/aujourdhui" });
  const ligne = page.locator("[data-personnage]");
  await ligne.waitFor();
  const haut = await ligne.evaluate((e) => e.getBoundingClientRect().height);
  await page.evaluate(() => { localStorage.removeItem(`titan_personnage_v1:${window.state.user.id}`); window.titanHistoryCoverageOf = () => ({ complete: false }); window.state.history = window.state.history.slice(0, 1); window.dispatchEvent(new CustomEvent("titan:history-updated")); });
  await page.locator('[data-personnage="journal"]').waitFor();
  assert.equal(plat(await ligne.innerText()), "Ton personnage Ton journal arrive encore.");
  assert.equal(await ligne.locator("img").count(), 0);
  assert.equal(await ligne.evaluate((e) => e.getBoundingClientRect().height), haut);
});

test("appareil neuf, fin de séance : la place de la figure attend, puis la vraie paraît", async (t) => {
  const { page } = await appareilNeuf(t, "attend", "/training?sport=running");
  await noter(page);
  await bloc(page, "journal").waitFor();
  assert.equal(plat(await bloc(page, "journal").innerText()), "Ton journal arrive encore. Ton personnage t’attend tel quel.");
  assert.equal(await bloc(page, "journal").locator("img, [data-forme]").count(), 0);
  const taille = () => ecran(page).locator("[data-personnage] .pn-figure").evaluate((e) => { const r = e.getBoundingClientRect(); return [r.width, r.height].map(Math.round); }), avant = await taille();
  await page.evaluate(() => window.journal.mettre(""));
  await ecran(page).locator('[data-personnage] .pn-figure[data-rang="9"]').waitFor();
  assert.deepEqual(await taille(), avant);
  assert.deepEqual(await vus(page), ["9"]);
});

test("appareil neuf, fin de séance : une lecture en échec se dit sans fermer l'écran, et « Réessayer » montre la figure", async (t) => {
  const { page } = await appareilNeuf(t, "attend", "/training?sport=running");
  await noter(page);
  await bloc(page, "journal").locator('[data-journal="encore"]').waitFor();
  await page.evaluate(() => window.journal.mettre("panne"));
  await bloc(page, "journal").locator('[data-journal="panne"]').waitFor();
  assert.equal(plat(await bloc(page, "journal").innerText()), "Ton journal n’a pas pu être lu. Ton personnage t’attend tel quel. Réessayer");
  // Le bouton répond à l'instant du clic, et un second échec se redit.
  await page.evaluate(() => { window.journal.mettre("attend"); window.addEventListener("titan:history-error", () => { window.secondEchec = true; }); });
  const surPlace = await page.evaluate(() => { const zone = document.querySelector('[data-zone="personnage"]'), bouton = zone.querySelector("button"); window.dispatchEvent(new CustomEvent("titan:journal-attente")); const garde = bouton.isConnected; bouton.click(); return [garde, zone.querySelector("[data-journal]").dataset.journal]; });
  assert.deepEqual(surPlace, [true, "encore"], "même raison : le bouton reste le même ; au clic, la réponse est immédiate");
  await page.waitForFunction(() => window.journal.suites.length && !window.state.history.length);
  // Le journal en mémoire est vide pendant la relecture : le bloc reste, au même endroit.
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("titan:adventure-updated")));
  assert.equal(plat(await bloc(page, "journal").innerText({ timeout: 2000 })), "Ton journal arrive encore. Ton personnage t’attend tel quel.");
  await page.evaluate(() => window.journal.mettre("panne"));
  await page.waitForFunction(() => window.secondEchec);
  await bloc(page, "journal").locator('[data-journal="panne"]').waitFor({ timeout: 5000 });
  // Le serveur simulé n'ajoute pas seul la séance notée à son journal : sans elle, la relecture la croirait supprimée.
  await page.evaluate(() => { { const S = window.__connected.logs; S.unshift(...structuredClone(window.state.history.filter((l) => !S.some((x) => x.id === l.id)))); } window.journal.mettre(""); });
  await bloc(page, "journal").getByRole("button", { name: "Réessayer" }).click();
  await ecran(page).locator('[data-personnage] .pn-figure[data-rang="9"]').waitFor();
  assert.deepEqual(await vus(page), ["9"]);
});

test("fin de séance : pendant une relecture du journal, la figure et ce qui vient restent en place", async (t) => {
  const { page } = await compte(t, { jours: 62, ajout: JOURNAL });
  await noter(page);
  await ecran(page).locator('[data-personnage] .pn-figure[data-rang="9"]:not([data-attend])').waitFor();
  const [avant, pendant, apres] = await pendantUneRelecture(page, () => { const b = document.querySelector('[data-zone="personnage"] .pn-bloc'), r = b?.getBoundingClientRect(); return b && [b.dataset.personnage, b.innerText, r.top, r.height]; });
  assert.ok(avant);
  assert.deepEqual(pendant, avant);
  assert.deepEqual(apres, avant);
});
