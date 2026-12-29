// F36 : les défauts trouvés en rejouant le produit le 28/12/2026, avec un compte. Comptes de démonstration, réseau coupé, serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { carte as carteAtlas, demarrer as demarrerAtlas, ouvrir as ouvrirAtlas, partie } from "./_atlas.mjs";
import { chezLeCoach, feuilleAvec, trente } from "./_coaching.mjs";
import { demarrer, etat, ouvrir, plat } from "./_progres.mjs";
demarrer();
demarrerAtlas();
const tient = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

/** Un lundi à 11 h : toute la semaine est à venir. */
const LUNDI = new Date("2026-12-28T10:00:00Z");
function duCoach(d, ...lignes) {
  const lien = d.rpc.titan_coach_portal.cases.snapshot.links.find((l) => l.athlete_id === d.owner);
  const rows = lignes.map(([status, sport, title, planned_date], i) => ({ id: `00000000-0000-4000-8000-00000000f36${i}`, status, sport, title, planned_date, created_at: LUNDI.toISOString(), revision: 1, instructions: "" }));
  d.rpc.titan_coach_portal.cases.assignments.cases[lien.id] = { revision: lien.revision, total: rows.length, rows };
  return lien;
}

test("1. l'Accueil montre la séance acceptée d'un coach, le jour même et dans la semaine, comme le Planning", async () => {
  // Une autre séance est déjà faite ce jour-là : plus rien à démarrer, une rangée dit celle du coach.
  for (const [width, libre] of [[360, true], [1280, true], [390, false]]) {
    let nom = "";
    const { page, context, erreurs } = await ouvrir("regulier", "/aujourdhui", { width, now: LUNDI, changer: (d) => {
      if (libre) { d.profile.game_state.user.schedule = {}; d.history = d.history.filter((l) => new Date(l.date) < new Date("2026-12-27T23:00:00Z")); }
      nom = duCoach(d, ["accepted", "rowing", "Rameur du coach", "2026-12-28"], ["accepted", "yoga", "Souplesse", "2026-12-30"], ["proposed", "boxing", "Boxe", "2027-01-01"]).coach_name;
    } });
    try {
      page.setDefaultTimeout(8000);
      const bloc = page.locator(libre ? ".ac-bloc" : "[data-coach]").filter({ hasText: "Rameur du coach" });
      await bloc.waitFor();
      assert.match(plat(await bloc.innerText()), new RegExp(`Prévue aujourd’hui par ${plat(nom)}${libre ? ", " : "$"}`));
      const jour = (n) => page.locator("#qg ol.jours a").filter({ hasText: n });
      const dit = async (n) => plat(await jour(n).textContent());
      if (libre) assert.match(await dit("mercredi 30"), /prévu.* : .*Yoga/i);
      assert.doesNotMatch(await dit("vendredi 1"), /Boxe/i, "une séance proposée n'est pas encore prévue");
      assert.equal(await tient(page), true);
      assert.equal(await page.locator("#qg .bt.s").count(), libre ? 1 : 0, "un seul bouton citron");
      if (libre) { await bloc.locator("[data-deja]").click(); await page.waitForURL(/\/training\?sport=rowing/); }
      else { await bloc.click(); await page.waitForURL(/\/prevoir/); }
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("6. une séance du coach dont le jour est passé n'est plus « Prévue » : le coach et le sportif lisent la même chose, et le sportif peut dire qu'il l'a faite", async () => {
  for (const width of [360, 1280]) {
    let ines;
    const { page, context, erreurs } = await ouvrir("coach", chezLeCoach(), { width, now: LUNDI, changer: (d) => { ines = trente(d, LUNDI).find((l) => l.athlete_name === "Inès"); } });
    try {
      page.setDefaultTimeout(8000);
      await page.evaluate((u) => history.replaceState(null, "", u), chezLeCoach(ines.id));
      await page.reload(); await page.waitForFunction(() => window.titanCloudHistoryLoadedAt);
      const rangee = page.locator("[data-propositions] [data-tache]").filter({ hasText: "Sortie longue" });
      await rangee.waitFor();
      assert.match(plat(await rangee.innerText()), /Pas encore notée, samedi 26 décembre/);
      assert.match(plat(await page.locator("[data-propositions] [data-tache]").filter({ hasText: "Fractionné" }).innerText()), /Prévue, /, "une séance à venir reste « Prévue »");
      await rangee.click();
      const feuille = feuilleAvec(page, "[data-feuille-tache]").or(page.locator("dialog[data-feuille-tache][open]")).first();
      await feuille.waitFor();
      const dit = plat(await feuille.innerText());
      assert.match(dit, /Pas encore notée Son jour est passé\. Inès peut encore dire qu’elle a été faite\./);
      assert.doesNotMatch(dit, /Prévue|manqu|retard|oubli/i);
      assert.equal(await tient(page), true);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
    const s = await ouvrir("regulier", "/coaching", { width, now: LUNDI, changer: (d) => duCoach(d, ["accepted", "running", "Sortie longue", "2026-12-26"]) });
    try {
      s.page.setDefaultTimeout(8000);
      const rangee = s.page.locator("[data-seances] [data-tache]").filter({ hasText: "Sortie longue" });
      await rangee.waitFor();
      assert.match(plat(await rangee.innerText()), /Pas encore notée, samedi 26 décembre/);
      await rangee.click();
      const feuille = s.page.locator("dialog[open]").last();
      await feuille.locator("[data-passee]").waitFor();
      assert.match(plat(await feuille.innerText()), /Son jour est passé\. Si tu l’as faite, dis-le ici\./);
      await feuille.getByRole("button", { name: "Je l’ai faite" }).click();
      await s.page.locator("dialog[open]").filter({ hasText: /C’est elle/ }).waitFor();
      assert.deepEqual(s.erreurs, []);
    } finally { await s.context.close(); }
  }
});

const DEPART = () => partie([{ v: "parler", scene: "debut", choix: "commencer" }], { elan: 14 });
for (const width of [320, 390, 1280]) test(`5. « Quête gagnée » à ${width} px : le titre, la consigne et le bouton de la mission se lisent sous le message, dans l'Aventure et dans l'Atlas`, async () => {
  for (const atlas of [false, true]) {
    const f = atlas ? await ouvrirAtlas("regulier", "/adventure", { width, height: 844, depart: DEPART() }) : await ouvrir("regulier", "/adventure", { width, height: 844 });
    try {
      if (atlas) await carteAtlas(f.page);
      await f.page.locator(".cr-mission .bt").first().waitFor();
      await f.page.evaluate(() => { window.TitanUI.message({ texte: "Quête gagnée : Garder ton rythme", duree: 60000 }); });
      await f.page.locator(".messages > .toast").filter({ hasText: "Garder ton rythme" }).waitFor();
      const { message, feuille, titre, consigne, bouton } = await f.page.evaluate(() => {
        const mission = document.querySelector(".cr-mission:not([hidden])"), cadre = (e) => { const { y, height } = e.getBoundingClientRect(); return { y, height }; };
        return { message: cadre(document.querySelector(".messages > .toast")), feuille: cadre(mission), titre: cadre(mission.querySelector("h2")), consigne: cadre(mission.querySelector("p:not(.hors-ecran)")), bouton: cadre(mission.querySelector(".bt")) };
      });
      const lieu = `${atlas ? "Atlas" : "Aventure"} : ${JSON.stringify({ message, feuille, titre, consigne, bouton })}`;
      assert.ok(message.y >= feuille.y - 1 && message.y + message.height <= titre.y, lieu);
      assert.ok(consigne.y >= titre.y && bouton.y >= consigne.y + consigne.height - 1 && bouton.y + bouton.height <= feuille.y + feuille.height + 1, lieu);
      // Le message parti, la feuille reprend sa taille.
      await f.page.evaluate(() => { document.querySelector(".messages > .toast").remove(); });
      await f.page.waitForFunction((h) => document.querySelector(".cr-mission:not([hidden])").offsetHeight < h, Math.round(feuille.height));
    } finally { await f.context.close(); }
  }
});

for (const width of [320, 360, 390]) test(`8. l'Atlas et le hameau ouverts ensemble à ${width} px : le nom tient sur une ligne, sa phrase aussi, et la carte garde sa place`, async () => {
  const f = await ouvrirAtlas("regulier", "/adventure", { width, height: 844, hameau: true, depart: DEPART(), changer: (d) => { d.flags["screens.hameau"] = d.rpc.titan_feature_flags_v1.flags["screens.hameau"] = true; } });
  try {
    await carteAtlas(f.page);
    await f.page.locator('.cr-outils [data-vers="hameau"]').waitFor();
    const m = await f.page.evaluate(() => {
      const tete = document.querySelector(".asc-page-head"), lignes = (e) => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight));
      return { tete: tete.offsetHeight, titre: lignes(tete.querySelector("h1")), phrase: lignes(tete.querySelector(".cr-nom > p")), deborde: document.documentElement.scrollWidth - innerWidth };
    });
    assert.ok(m.tete <= 140 && m.titre === 1 && m.phrase === 1 && m.deborde === 0, JSON.stringify(m));
    assert.deepEqual(f.erreurs ?? [], []);
  } finally { await f.context.close(); }
});

test("9. /titan-plus : une personne connectée ouvre TITAN et son offre ; seule une personne sans compte lit « Se connecter » et « Commencer »", async () => {
  const visibles = (page) => page.evaluate(() => [...document.querySelectorAll("body > header a, main a, summary")].filter((e) => e.checkVisibility()).map((e) => [e.textContent.replace(/\s+/g, " ").trim(), e.getAttribute("href")]));
  const INCONNU = /Se connecter|Commencer|J’ai un compte|Google Play/;
  for (const nom of ["abonne", "regulier"]) for (const width of [390, 1280]) {
    const { page, context, erreurs } = await ouvrir(nom, "/aujourdhui", { width });
    try {
      await page.goto(`${etat.base}/titan-plus`);
      const liens = await visibles(page);
      assert.deepEqual(liens.filter(([t]) => INCONNU.test(t)), [], `${nom}, ${width}`);
      assert.ok(liens.some(([t, h]) => t === "Ouvrir TITAN" && h === "/aujourdhui"));
      assert.doesNotMatch(plat(await page.locator("main").innerText()), /Essaie sans compte|Connecte-toi/);
      if (width < 700) { await page.locator(".pub-menu summary").click(); assert.deepEqual((await visibles(page)).filter(([t]) => INCONNU.test(t)), [], "le menu aussi"); await page.keyboard.press("Escape"); await page.reload(); }
      await page.getByRole("link", { name: "Voir mon offre" }).click();
      await page.waitForURL("**/profile#titan-plus");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
  // Le compte est parti de cet appareil : la page redevient celle de tous.
  const { page, context } = await ouvrir("regulier", "/aujourdhui", { width: 1280 });
  try {
    // Effacé depuis /titan-plus : l'Accueil encore ouvert pourrait réécrire ce qu'il sait du compte.
    await page.goto(`${etat.base}/titan-plus`);
    await page.evaluate(() => localStorage.removeItem("titan_shell_nav_v1"));
    await page.reload();
    const liens = await visibles(page);
    for (const t of ["Se connecter", "Commencer", "Commencer gratuitement", "J’ai un compte"]) assert.ok(liens.some(([x]) => x === t), t);
    assert.equal(liens.some(([t]) => /Ouvrir TITAN|Voir mon offre/.test(t)), false);
  } finally { await context.close(); }
});
