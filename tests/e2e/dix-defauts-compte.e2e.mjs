// F36 : les défauts trouvés en rejouant le produit le 28/12/2026, avec un compte. Comptes de démonstration, réseau coupé, serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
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
