// F39 : Séances, Statistiques et Profil annoncent le même temps, écrit de la même façon. Une musculation sans durée notée manquait au total du
// mois et comptait dans les deux autres : 2 h 50, 3 h 05 et 3,1 h pour le même mois. Serveur simulé, réseau coupé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, ouvrir, plat } from "./_progres.mjs";
demarrer();

const JOUR = 86400000, MAINTENANT = new Date("2026-12-20T18:00:00+01:00");
/** Cinq séances de décembre, et rien d'autre : le mois, les trois mois et l'année couvrent alors les mêmes. */
const decembre = (d) => {
  const course = d.history.find((l) => l.sport === "running"), muscu = d.history.find((l) => l.sport === "muscu_gym");
  const seance = (modele, n, recul, plus, details) => {
    const date = new Date(MAINTENANT.getTime() - recul * JOUR - 3600000).toISOString(), id = `00000000-0000-4000-8000-00000000090${n}`;
    return { ...structuredClone(modele), id, client_event_id: id, date, created_at: date, performed_at: date, ...plus, details };
  };
  const { duration: _duree, val2: _val2, gpxStats: _gps, ...sansDuree } = muscu.details;
  d.history = [[0, 27.5], [5, 28.2], [9, 41.7], [12, 72]].map(([recul, duration], n) => seance(course, n, recul, { val: 5 + n, unit: "km" }, { duration })).concat(seance(muscu, 9, 3, { val: 0, unit: "kg" }, sansDuree));
};

test("Séances, Statistiques et Profil : le même temps, écrit de la même façon, même quand une durée manque", async (t) => {
  const f = await ouvrir("regulier", "/journal", { now: MAINTENANT, changer: decembre });
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  const total = await f.page.evaluate(() => { const P = window.TitanProgress, l = P.activeLogs(window.state.history); return { n: l.length, sansDuree: l.filter((x) => !window.TitanTraining.duration(x)).length, dit: window.TitanFormat.duration(l.reduce((n, x) => n + P.minutesOf(x).minutes, 0)) }; });
  assert.deepEqual([total.n, total.sansDuree], [5, 1], "la séance sans durée est dans l'essai");
  const dit = plat(total.dit);
  assert.match(dit, /^\d h \d\d$/);
  assert.match(plat(await f.page.locator("[data-liste]").innerText()), new RegExp(`Décembre 5 séances, ${dit} `));
  await f.aller("/stats");
  assert.match(plat(await f.page.locator("main").innerText()), new RegExp(`${dit} de sport`));
  await f.aller("/profile");
  assert.equal(plat(await f.page.locator('[data-chiffre="temps"]').innerText()), `${dit} de sport`);
});
