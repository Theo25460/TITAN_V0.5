// Les pages de calcul qui ont leur propre mise en page : chaque tableau dit la même chose que le calcul, et chaque calcul se vérifie à la main.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { lane, own as pages } from "../tools/lib/tool-pages.mjs";
import { tools } from "../tools/lib/sports-catalogue.mjs";
import { joursParChapitre } from "../tools/lib/aventure-public.mjs";
import { sheets, pdfPath } from "../tools/lib/training-templates.mjs";

const { formulas, parseField, colons, time, own } = createRequire(import.meta.url)("../js/public-sports-tools.js");
const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const plat = (s) => s.replace(/<[^>]+>/g, "").replace(/[\s\u00a0\u202f]+/g, " ").trim();
/** Les lignes d'un tableau : [valeur comparée par le script, cellules]. */
const lignes = (html, id) => {
  const bloc = html.slice(html.indexOf(`id="${id}"`)), table = bloc.slice(bloc.indexOf("<tbody>"), bloc.indexOf("</tbody>"));
  return [...table.matchAll(/<tr(?: data-v="([^"]+)")?>([\s\S]*?)<\/tr>/g)].map(([, v, tr]) => [v && Number(v), [...tr.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map(([, c]) => plat(c))]);
};
const page = (id) => lire(`${tools.find((t) => t.id === id).path.slice(1)}.html`);
const secondes = (s) => s.split(":").reduce((a, b) => a * 60 + Number(b), 0);
const nombre = (s) => Number(s.replace(/[^\d,]/g, "").replace(",", "."));

test("calculs dans les deux sens : aller puis retour redonne le départ", () => {
  assert.equal(formulas.piste_allure([300, 400])[0], "02:00 /tour");
  assert.equal(formulas.piste_tour([120, 400])[0], "05:00 /km");
  assert.equal(formulas.tapis_kmh([12])[0], "05:00 /km");
  assert.equal(formulas.tapis_allure([300])[0], "12 km/h");
  assert.equal(formulas.natation_temps([120, 1500])[0], "30:00");
  assert.equal(formulas.natation([1500, 1800])[0], "02:00 /100 m");
  assert.equal(plat(formulas.longueurs([40, 25])[0]), "1 000 m");
  assert.equal(plat(formulas.longueurs([30, 33.33])[0]), "1 000 m");
  assert.equal(formulas.passages_allure([10, 300, 5])[0], "50:00");
  assert.equal(formulas.braquet_cadence([12.24, 34, 28, 2100])[0], "80 tr/min");
  assert.equal(formulas.braquet_duel([34, 28, 34, 34, 2105, 70])[0], "17,6 % de moins");
  assert.equal(formulas.braquet_duel([50, 25, 34, 17, 2105, 70])[0], "La même distance");
});

test("1RM : Brzycki et Epley donnent la même chose à dix répétitions, et une répétition rend la charge", () => {
  const epley = (r) => r.find(([k]) => /Epley/.test(k))[1];
  assert.equal(formulas.force([60, 6])[0], "69,7 kg");
  assert.equal(epley(formulas.force([60, 6]).slice(1)), "72 kg");
  assert.equal(epley(formulas.force([100, 1]).slice(1)), "100 kg");
  assert.ok(Math.abs(nombre(formulas.force([90, 10])[0]) - nombre(epley(formulas.force([90, 10]).slice(1)))) < 0.2);
  assert.equal(formulas.force_charge([100, 5])[0], "88,9 kg");
});

test("barrières : la marge compte la montée et les arrêts déjà faits, et chaque erreur se dit", () => {
  // Km 21, 1 100 m : 32 km-effort à 7:30, soit 4 h, plus un arrêt de 5 minutes. Barrière à 4 h 30.
  const plan = formulas.barriere_plan([450, 5, 10, 500, 8100, 21, 1100, 16200]);
  assert.equal(plan[0], "22 min d’avance");
  assert.deepEqual(plan.at(-1), ["Km 21, vers 4 h 05", "25 min d’avance"]);
  // L'allure annoncée comme limite passe partout ; une seconde de plus ne passe plus.
  const limite = secondes(plan.find(([k]) => /plus lente/.test(k))[1].replace(" /km", "")), a = (p) => formulas.barriere_plan([p, 5, 10, 500, 8100, 21, 1100, 16200])[0];
  assert.match(a(limite), /avance|tout juste/); assert.match(a(limite + 5), /retard/);
  assert.throws(() => formulas.barriere_plan([450, 5, 10, null, 8100]), /Complète le poste 1/);
  assert.throws(() => formulas.barriere_plan([450, 5, 10, 500, 8100, 9, 600, 9000]), /depuis le départ/);
  assert.throws(() => formulas.barriere_plan([450, 5, null, null, null]), /au moins un poste/);
});

test("saisie au doigt : les deux-points se posent seuls, et une durée écrite avec « h » se lit", () => {
  assert.deepEqual(["5", "53", "530", "2230", "14500"].map((d) => colons(d)), ["5", "53", "5:30", "22:30", "1:45:00"]);
  assert.equal(colons("1030", 2), "10:30");
  assert.equal(parseField("1h45", "time", 1, 99999), 6300);
  assert.equal(parseField("2 h", "hm", 60, 99999), 7200);
  assert.equal(parseField("2:75", "hm", 60, 999999).toString(), "NaN");
  assert.equal(parseField("120:00", "time", 1, 99999), 7200);
});

test("chaque tableau dit la même chose que le calcul de sa page", () => {
  for (const [p, [allure, vitesse, , tour, , , mille]] of lignes(page("piste"), "tableau")) {
    assert.equal(secondes(allure), p); assert.equal(secondes(mille), p); assert.equal(secondes(tour), Math.round(p * 0.4));
    assert.ok(Math.abs(nombre(vitesse) - 3600 / p) < 0.051);
  }
  for (const [d, [, vingtcinq, tiers, cinquante, retours]] of lignes(page("bassin"), "tableau")) {
    assert.equal(`${vingtcinq.split(" (")[0]} longueurs`, plat(formulas.bassin([d, 25])[0]));
    assert.equal(`${tiers.split(" (")[0]} longueurs`, plat(formulas.bassin([d, 33.33])[0]));
    assert.equal(`${cinquante.split(" (")[0]} longueurs`, plat(formulas.bassin([d, 50])[0]));
    assert.equal(nombre(retours) * 50, d);
  }
  for (const [p, cells] of lignes(page("natation"), "tableau")) [100, 50, 200, 400, 750, 1500, 1900, 3800].forEach((d, i) => assert.equal(secondes(cells[i]), secondes(time(p * d / 100)), `${p} s sur ${d} m`));
  for (const [v, [, allure, , , dix]] of lignes(page("tapis"), "tableau")) { assert.equal(secondes(allure), Math.round(3600 / v)); assert.equal(secondes(dix), Math.round(36000 / v)); }
  for (const [m, [, ...pct]] of lignes(page("force"), "tableau")) [95, 90, 85, 80, 75, 70, 65, 60, 50].forEach((p, i) => assert.ok(Math.abs(nombre(pct[i]) - m * p / 100) < 0.051));
  for (const [id, km, bornes] of [["marathon", 42.195, 7], ["semi", 21.0975, 4], ["dix", 10, 6]]) {
    const l = lignes(page("passages"), `${id}-tableau`);
    assert.ok(l.length > 20);
    for (const [t, cells] of l) { assert.equal(secondes(cells[0]), t); assert.equal(secondes(cells[1]), Math.round(t / km)); assert.equal(cells.length, bornes + 2); }
  }
  assert.equal(lignes(page("passages"), "marathon-tableau").find(([t]) => t === 14400)[1].join(" "), "4:00:00 5:41 28:26 56:53 1:25:19 2:00:00 2:50:38 3:19:05 3:47:31");
  assert.deepEqual(lignes(page("braquet"), "tableau").find(([, [pignon]]) => pignon === "25")[1].slice(0, 2), ["25", "4,21"]);
});

test("piste : le couloir 1 fait 400 m et le couloir 8 environ 453 m, comme le plan de World Athletics", () => {
  assert.ok(Math.abs(lane(1) - 400) < 0.05); assert.ok(Math.abs(lane(2) - 407.04) < 0.01); assert.ok(Math.abs(lane(8) - 453.03) < 0.01);
});

test("la ligne du lecteur existe dans le tableau de la page", () => {
  for (const [id, entree] of [["piste_allure", [300, 400]], ["natation_temps", [120, 1500]], ["tapis_kmh", [10]], ["bassin", [1000, 25]], ["force", [60, 6]], ["passages", [42.195, 14400, 5]], ["passages", [21.0975, 6300, 5]], ["passages", [10, 3000, 1]]]) {
    const [nom] = own[id](entree), html = page(id.split("_")[0]);
    assert.ok(html.includes(`data-table="${nom}"`), `${id} : ${nom}`);
  }
});

test("ces pages ont chacune leur plan : aucun titre de partie en commun", () => {
  const vus = new Map();
  for (const id of Object.keys(pages)) for (const [, h] of page(id).split("</main>")[0].matchAll(/<h2(?! id="metric)[^>]*>([\s\S]*?)<\/h2>/g)) {
    assert.ok(!vus.has(plat(h)), `« ${plat(h)} » sur ${id} et ${vus.get(plat(h))}`); vus.set(plat(h), id);
  }
});

test("la page du jeu compte les jours comme le serveur, et n'annonce pas le village tant qu'il est fermé", () => {
  const sql = lire("supabase/migrations/20261019062757_adventure_personal_targets_v4.sql");
  assert.match(sql, /array\[1,2,2,2,3,2,3,3,3\]/); assert.match(sql, /new\.chapter=9 then greatest\(2,/);
  assert.match(lire("js/core/campaign-quests.js"), /daysTarget=days<=4\?1:days<=12\?2:3/);
  assert.deepEqual([1, 2, 3, 4, 5].map((n) => joursParChapitre(n).reduce((a, b) => a + b)), [10, 17, 17, 21, 21]);
  const html = lire("aventures-sportives.html").split("</main>")[0];
  assert.doesNotMatch(plat(html.slice(html.indexOf("<main"))), /village/i);
});

test("les trois feuilles existent en PDF d'une page", () => {
  for (const { id } of sheets) {
    const f = new URL(`..${pdfPath(id)}`, import.meta.url);
    assert.ok(existsSync(f), id);
    const pdf = readFileSync(f, "latin1");
    assert.match(pdf, /^%PDF-/); assert.equal(pdf.match(/\/Type\s*\/Page\b/g).length, 1); assert.ok(pdf.length < 120000);
  }
});
