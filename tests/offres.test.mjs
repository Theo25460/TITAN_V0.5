// N10 : une seule matrice des offres (js/core/offres.js). Ses nombres sont ceux que le serveur fait respecter, et chaque endroit qui parle
// d'une offre dit la même chose. L'exemple montré à la personne suit la règle de « Comparer » (public.titan_compare_periods) : les valeurs
// attendues sont écrites ici à la main.
process.env.TZ = "Europe/Paris";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
for (const f of ["core/format", "training-store", "core/effort", "core/sports-catalog", "core/sports", "core/sport-contracts", "core/progress"]) require(`../js/${f}.js`);
globalThis.TitanSports.ensure();
const O = require("../js/core/offres.js");
const lire = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const sql = readdirSync(new URL("../supabase/migrations/", import.meta.url)).filter((f) => f.endsWith(".sql")).sort().map((f) => lire(`supabase/migrations/${f}`));

/* ---------- La matrice ---------- */
test("les nombres de la matrice sont ceux du serveur", () => {
  const tout = sql.join("\n"), routines = [...tout.matchAll(/then (\d+) else (\d+) end;/g)].filter((m) => m[1] === "20");
  assert.deepEqual([O.nombre("routines", "titan_plus"), O.nombre("routines", "gratuit")], routines.length ? [Number(routines.at(-1)[1]), Number(routines.at(-1)[2])] : null);
  const semaines = [...tout.matchAll(/p_weeks not in \(([\d,]+)\)/g)].at(-1)[1].split(",").map(Number);
  assert.deepEqual([...O.SEMAINES], semaines);
  assert.deepEqual(O.IDS.map((id) => O.nombre("sportifs", id)), [0, 0, 5, 15], "décision du propriétaire du 25/12/2026");
});
test("F38 : comparer 4 semaines est gratuit, 12 et 26 sont dans TITAN+ ; l'appareil calcule la même durée", () => {
  globalThis.window = globalThis;
  require("../js/core/reports.js");
  assert.deepEqual(O.IDS.map((id) => O.nombre("semaines", id)), [4, 26, 26, 26], "décision du propriétaire du 28/12/2026");
  assert.equal(globalThis.TitanReports.FREE_WEEKS, O.nombre("semaines", "gratuit"));
  assert.ok(O.donne("comparer", "gratuit"));
  // Une phrase qui vend la comparaison sans dire que 4 semaines sont gratuites ne revient pas.
  const lieux = ["index.html", "titan-plus.html", "progression-sportive.html", "en/index.html", "de/index.html", "js/textes/fr.js", "mobile/src/i18n/messages/profil.ts", "mobile/src/i18n/messages/analyses.ts", "mobile/src/lib/playBilling.ts"];
  for (const f of lieux) assert.doesNotMatch(lire(f).replace(/<[^>]+>/g, " "), /(comparaisons?|comparisons?|vergleiche?) (de|sur|over|of|über|von) 4, 12/i, f);
});
test("être suivi, la Communauté et l'XP sont les mêmes pour tous", () => {
  for (const l of O.lignes("identique")) assert.ok(O.IDS.every((id) => l.acces[id] === true), l.id);
  for (const id of ["etreSuivi", "communaute", "xp", "journal"]) assert.ok(O.lignes("identique").some((l) => l.id === id), id);
});
test("drapeau fermé, en retard ou inconnu : la ligne n'est pas promise", () => {
  const attente = O.LIGNES.filter((l) => l.drapeau).map((l) => l.id);
  assert.deepEqual(attente, ["laboratoire", "piecesDuJour", "series", "rapports"]);
  assert.deepEqual(O.lignes().filter((l) => attente.includes(l.id)), []);
  assert.deepEqual(O.lignes(null, () => undefined).length, O.lignes().length);
  assert.equal(O.donne("laboratoire", "titan_plus"), false);
  assert.equal(O.donne("laboratoire", "titan_plus", (d) => d === "screens.laboratoire"), true);
  assert.equal(O.donne("series", "coach", () => true), false);
  assert.equal(O.donne("series", "coach_pro", () => true), true);
});

test("site, conditions et pages publiques disent la matrice", () => {
  const plat = (x) => x.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\u00a0/g, " ").replace(/\s+/g, " "), page = lire("titan-plus.html"), table = page.slice(page.indexOf('id="comparer"'), page.indexOf("</table>", page.indexOf('id="comparer"')));
  const rangs = [...table.matchAll(/<tr role="row"[^>]*>(?!<th role="columnheader")(.*?)<\/tr>/gs)].map((m) => [...m[1].matchAll(/<t[hd][^>]*>(.*?)<\/t[hd]>/gs)].map((c) => plat(c[1]).trim()));
  assert.equal(rangs.length, O.lignes().length, "une ligne par ligne ouverte de la matrice");
  O.lignes().forEach((l, k) => ["gratuit", "titan_plus", "coach"].forEach((offre, c) => {
    const dit = rangs[k][c + 1], acces = l.acces[offre];
    if (typeof acces === "number" && acces > 0) assert.match(dit, new RegExp(`(?<!\\d)${acces}(?!\\d)`), `${l.id}, ${offre} : ${dit}`);
    else if (acces === true) assert.notEqual(dit, "—", `${l.id}, ${offre}`);
    else if (!["vues", "pieces", "sansPub"].includes(l.id)) assert.equal(dit, "—", `${l.id}, ${offre} : ${dit}`);
  }));
  for (const [nom, texte] of [["conditions", plat(lire("legal_cgu.html"))], ["accueil", plat(lire("index.html"))]]) for (const offre of ["coach", "coach_pro"]) assert.ok(texte.includes(`${O.nombre("sportifs", offre)} sportifs`), `${nom}, ${offre}`);
  // Le journal des versions et la politique de confidentialité nomment le laboratoire en disant qu'il n'est pas ouvert. Une page qui vend se tait.
  for (const f of ["index.html", "titan-plus.html", "pour-les-coachs.html", "service.html"]) assert.doesNotMatch(plat(lire(f)), /laboratoire/i, `${f} promet une fonction fermée`);
});
test("aucun faux compte à rebours, faux avis, prix barré ni case déjà cochée dans l'offre", () => {
  const offre = lire("js/app/titan-plus.js") + lire("titan-plus.html").replace(/<script[\s\S]*?<\/script>/g, "") + lire("mobile/src/screens/settings/Offre.tsx");
  assert.doesNotMatch(offre, /<s>|<del>|line-through|setInterval|countdown|type="checkbox"[^>]*checked|plus que \d|offre limitée|★/i);
});

/* ---------- Changer d'offre ---------- */
test("changer d'offre dit combien de suivis passent en pause, ou qu'on ne le sait pas", () => {
  assert.deepEqual(O.changement("coach_pro", "coach", 12), { de: "coach_pro", vers: "coach", avant: 15, apres: 5, sens: "descend", suivis: 12, enPause: 7 });
  assert.equal(O.changement("coach_pro", "coach", 4).enPause, 0);
  assert.equal(O.changement("coach", "titan_plus", 3).enPause, 3);
  assert.equal(O.changement("coach_pro", "coach").enPause, null);
  assert.deepEqual([O.changement("coach", "coach_pro", 5).sens, O.changement("coach", "coach_pro", 5).enPause], ["monte", 0]);
  assert.equal(O.changement("coach", "coach"), null);
  assert.equal(O.changement("coach", "inconnue"), null);
});

test("l'application lit la même matrice, et ne propose que ce que la matrice donne", () => {
  assert.equal(lire("mobile/src/core/web/offres.js"), lire("js/core/offres.js"));
  const offre = lire("mobile/src/screens/settings/Offre.tsx"), feuille = lire("mobile/src/screens/settings/Changement.tsx"), textes = lire("mobile/src/i18n/messages/profil.ts");
  // Aucun nombre d'une offre écrit à la main dans les trois langues : ils viennent de la matrice.
  for (const [ligne, cle] of textes.matchAll(/"(profil\.offre\.avantages\.[\w]+)": .*/g)) assert.doesNotMatch(ligne.replace("TITAN+", ""), /\d/, cle);
  // Les pièces prêtées ne se comprennent pas hors du jeu : elles sont dans le tableau de /titan-plus et dans ce qui s'arrête, pas ici.
  assert.doesNotMatch(offre, /\bpieces\b/); // les pièces d'apparence prêtées, pas celles du jour
  for (const id of ["routines", "vues"]) assert.match(offre, new RegExp(`Offres\\.nombre\\("${id}", "titan_plus"\\)`), id);
  assert.match(offre, /useServerFlag\("screens\.laboratoire"\)/);
  assert.match(feuille, /Offres\.changement\(/);
  // Chaque ligne derrière un drapeau et propre à une offre Coach a sa phrase, dans les deux sens et les trois langues.
  const reglages = lire("mobile/src/i18n/messages/settings.ts");
  for (const l of O.LIGNES.filter((x) => x.drapeau && x.acces.coach !== x.acces.coach_pro)) for (const sens of ["plus", "moins"]) assert.equal(reglages.split(`"settings.plus.change.${sens}_${l.id}"`).length - 1, 3, `${sens}_${l.id}`);
});

/* ---------- L'exemple ---------- */
// Jeudi 24 décembre 2026. La semaine en cours commence le lundi 21 ; la dernière semaine finie va du 14 au 20.
const NOW = new Date("2026-12-24T12:00:00+01:00");
let suite = 0;
const seance = (jour, { sport = "running", duree = 60, heure = "08:00", zone = "Europe/Paris", decalage = "+01:00", ...reste } = {}) => {
  const id = `s${++suite}`;
  return { id, client_event_id: id, date: new Date(`${jour}T${heure}:00${decalage}`).toISOString(), sport, val: 10, unit: "km", status: "confirmed", details: { timezone: zone, duration: duree }, ...reste };
};
/** Une séance par semaine finie, de la plus récente à la plus ancienne. */
const hebdo = (semaines, options = {}, depart = 0) => Array.from({ length: semaines }, (_, k) => { const d = new Date("2026-12-15T12:00:00Z"); d.setUTCDate(d.getUTCDate() - 7 * (k + depart)); return seance(d.toISOString().slice(0, 10), options); });

test("les deux périodes sont faites de semaines finies : celle en cours n'est pas comptée", () => {
  const e = O.exemple([...hebdo(4, { duree: 45 }), ...hebdo(4, { duree: 30 }, 4), seance("2026-12-22", { duree: 500 })], NOW);
  assert.equal(e.semaines, 4);
  assert.equal(e.sport, "running");
  assert.deepEqual([e.recent.du, e.recent.au, e.recent.seances, e.recent.minutes], ["2026-11-23", "2026-12-21", 4, 180]);
  assert.deepEqual([e.avant.du, e.avant.au, e.avant.seances, e.avant.minutes], ["2026-10-26", "2026-11-23", 4, 120]);
  assert.deepEqual(e.recent.semaines, [45, 45, 45, 45]);
});
test("la plus longue période remplie des deux côtés", () => {
  for (const [n, attendu] of [[52, 26], [40, 26], [24, 12], [8, 4]]) assert.equal(O.exemple(hebdo(n), NOW)?.semaines, attendu, `${n} semaines`);
});
test("pas assez de séances : rien, jamais un dessin inventé", () => {
  assert.equal(O.exemple([], NOW), null);
  assert.equal(O.exemple(hebdo(4), NOW), null, "rien avant");
  assert.equal(O.exemple(hebdo(5), NOW), null, "une seule semaine avant");
  assert.equal(O.exemple(hebdo(6, {}, 30), NOW), null, "rien depuis longtemps");
  // L'écran annonce ce minimum : il suffit, et une semaine de moins d'un côté ne suffit pas.
  const { semaines, actives } = O.minimum; assert.deepEqual([semaines, actives], [4, 2]);
  const juste = (avant, recent) => O.exemple([...hebdo(recent), ...hebdo(avant, {}, semaines)], NOW);
  assert.equal(juste(actives, actives)?.semaines, semaines); assert.equal(juste(actives - 1, actives), null); assert.equal(juste(actives, actives - 1), null);
  assert.equal(O.exemple([seance("2026-12-22")], NOW), null, "la semaine en cours seule");
});
test("un sport qui ne suffit pas seul : tous les sports, et l'exemple le dit", () => {
  const e = O.exemple([...hebdo(4, { sport: "running" }), ...hebdo(4, { sport: "cycling" }, 4)], NOW);
  assert.equal(e.sport, null);
  assert.deepEqual([e.recent.seances, e.avant.seances], [4, 4]);
  const deux = O.exemple([...hebdo(8), ...hebdo(8), ...hebdo(8, { sport: "cycling" })], NOW);
  assert.deepEqual([deux.sport, deux.recent.seances], ["running", 8], "le sport le plus pratiqué, sans les autres");
});
test("les séances écartées par le journal ne comptent pas", () => {
  const base = hebdo(8), e = O.exemple([...base, seance("2026-12-16", { archived_at: "2026-12-17T00:00:00Z" }), seance("2026-12-16", { status: "rejected" }), seance("2026-12-16", { is_suspicious: true })], NOW);
  assert.equal(e.recent.seances, 4);
});
test("une séance reste au jour où elle a été faite, dans son fuseau", () => {
  // Dimanche 20 décembre à 20 h à New York : déjà lundi à Paris, et pourtant de la semaine finie.
  const e = O.exemple([...hebdo(8), seance("2026-12-20", { heure: "20:00", zone: "America/New_York", decalage: "-05:00" })], NOW);
  assert.equal(e.recent.seances, 5);
});
test("le changement d'heure ne déplace pas une semaine", () => {
  const e = O.exemple(hebdo(24), new Date("2026-12-24T12:00:00+01:00"));
  assert.deepEqual([e.avant.du, e.avant.au, e.recent.au], ["2026-07-06", "2026-09-28", "2026-12-21"]);
  assert.ok([...e.avant.semaines, ...e.recent.semaines].every((m) => m === 60));
});
test("un journal incomplet n'est comparé que sur ce qu'il couvre", () => {
  const depuis = new Date("2026-10-01T00:00:00+02:00");
  assert.equal(O.exemple(hebdo(52), NOW, { couvre: (d) => d >= depuis }).semaines, 4);
  assert.equal(O.exemple(hebdo(52), NOW, { couvre: () => false }), null);
  assert.equal(O.exemple(hebdo(52), NOW, { couvre: () => null }), null);
});
test("une durée estimée est comptée comme telle", () => {
  const e = O.exemple([...hebdo(7), seance("2026-10-27", { duree: null })], NOW);
  assert.equal(e.avant.estimees, 1);
  assert.equal(e.recent.estimees, 0);
});

/* ---------- L'essai ---------- */
test("un essai par compte, un jour, pris seulement quand un résultat est apparu", () => {
  const E = O.essai, t = 1_800_000_000_000;
  let v = E.commencer(null, "muscles");
  assert.ok(E.ouvre(v, "muscles", t)); assert.ok(!E.ouvre(v, "jours", t)); assert.ok(E.possible(v), "sans résultat, l'essai reste entier");
  v = E.commencer(v, "jours"); assert.ok(E.ouvre(v, "jours", t));
  v = E.constater(v, "jours", t); assert.deepEqual(v, { id: "jours", a: t }); assert.deepEqual(E.constater(v, "jours", t + 5), v);
  assert.ok(E.ouvre(v, "jours", t + E.DUREE - 1)); assert.ok(!E.ouvre(v, "jours", t + E.DUREE)); assert.ok(!E.ouvre(v, "jours", t - 1), "horloge reculée");
  assert.ok(!E.possible(v)); assert.deepEqual(E.commencer(v, "muscles"), v);
  for (const faux of [undefined, "x", {}, { id: "", a: 1 }, { id: "a", a: "1" }]) { assert.equal(E.lire(faux), null); assert.equal(E.ouvre(faux, "a", t), false); }
});
