// F36 : les défauts trouvés en rejouant le produit le 28/12/2026, avec un compte. Comptes de démonstration, réseau coupé, serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { chezLeCoach, feuilleAvec, trente } from "./_coaching.mjs";
import { demarrer, ouvrir, plat } from "./_progres.mjs";
demarrer();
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
