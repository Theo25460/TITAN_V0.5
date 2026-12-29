// Le grand jeu, préparation : la mémoire du village (tools/grand-jeu/memoire). Aucun écran ne la lit encore.
// L'essai qui compte : « chaque lettre dit vrai ». Il recompte tout sur les séances brutes, sans passer par situations.mjs ni chronique.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { BANNIES } from "../tools/ecriture.mjs";
import { faits } from "../tools/grand-jeu/phrases/faits.mjs";
import { familleDe, genreDe } from "../tools/grand-jeu/phrases/sports.mjs";
import * as R from "../tools/grand-jeu/economie/regles.mjs";
import { HABITANTS } from "../tools/grand-jeu/progression/habitants.mjs";
import { CADENCE, LANTERNES, PAR_MOIS } from "../tools/grand-jeu/memoire/regles.mjs";
import { SEUILS, chronique } from "../tools/grand-jeu/memoire/chronique.mjs";
import { lireJournal, villageAu } from "../tools/grand-jeu/memoire/journal.mjs";
import { dateDe, enChiffres, enLettres, moisDe, nomDuJour, trous } from "../tools/grand-jeu/memoire/mots.mjs";
import { SITUATIONS } from "../tools/grand-jeu/memoire/situations.mjs";
import { CONDITIONS, LETTRE, LETTRES, MOTS, reponse } from "../tools/grand-jeu/memoire/lettres/index.mjs";
import { encoreVraie, lettreDuJour, motsDuJour, possibles } from "../tools/grand-jeu/memoire/choisir.mjs";
import { souvenirs } from "../tools/grand-jeu/memoire/souvenirs.mjs";
import * as TS from "../tools/grand-jeu/memoire/textes-souvenirs.mjs";
import { MOTS_AU_PLUS, bilan, duree } from "../tools/grand-jeu/memoire/bilan.mjs";
import * as TB from "../tools/grand-jeu/memoire/textes-bilan.mjs";
import { VOIX, souvenirLong } from "../tools/grand-jeu/memoire/longs.mjs";
import { lanternes } from "../tools/grand-jeu/memoire/arbre.mjs";
import { ACCES, acces, accesPage, recoitDesLettres } from "../tools/grand-jeu/memoire/acces.mjs";
import { registre } from "../tools/grand-jeu/memoire/registre.mjs";
import { DEBUT, PROFILS, courrier, tableaux, vivreTroisAns } from "../tools/grand-jeu/memoire/simulation.mjs";
import { page, valeurs } from "../tools/grand-jeu/memoire/lecture.mjs";

const DOSSIER = new URL("../tools/grand-jeu/memoire/", import.meta.url), n = R.nombre, plus = R.plus;
const VIES = PROFILS.map((p) => courrier(p)), VIE = Object.fromEntries(VIES.map((v) => [v.profil.id, v]));
const entree = (v, jour = v.fin) => ({ village: v.village, seances: v.seances, complet: true, jour });
const mots = (t) => t.split(/\s+/).filter((m) => /[\p{L}\d{]/u.test(m)).length;
const milieu = (xs) => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
let graine = 7;
const hasard = () => R.tirage(20270104, graine++);
const parmi = (l) => l[Math.floor(hasard() * l.length)];
const S = (sport, jour, o = {}) => ({ id: `${sport}-${jour}-${graine++}`, sport, debut: n(jour) * 864e5 + (o.minute ?? 1080) * 6e4, jour, minute: 1080, minutes: 45, km: null, metres: null, denivele: null, terrain: "|", series: 0, charge: null, ensemble: false, dehors: false, plusieurs: false, valable: true, ...o });

/* ---------------------------------------------------------------- pur */
test("fonctions pures : ni horloge, ni hasard, ni réseau, ni stockage, et l'entrée ne change pas", () => {
  const cli = new Set(["lecture.mjs", "simulation.mjs"]);
  for (const d of ["", "lettres/"]) for (const f of readdirSync(new URL(d, DOSSIER)).filter((x) => x.endsWith(".mjs"))) {
    const code = readFileSync(new URL(d + f, DOSSIER), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    assert.doesNotMatch(code, /Date\.now|new Date\(\)|Math\.random|fetch\(|localStorage|sessionStorage|indexedDB|performance\.|setTimeout|globalThis|window\./, f);
    if (!cli.has(f)) assert.doesNotMatch(code, /process\.|console\.|node:fs/, f);
  }
  const geler = (x) => { if (x && typeof x === "object" && !Object.isFrozen(x)) { Object.freeze(x); Object.values(x).forEach(geler); } return x; };
  const v = VIE.trois, e = geler(structuredClone({ ...entree(v, "2027-10-04"), recues: v.recues.filter((r) => r.jour < "2027-09-01").map(({ id, jour }) => ({ id, jour })) }));
  for (const f of [lettreDuJour, souvenirs, possibles, (x) => bilan({ ...x, mois: "2027-09" }), (x) => souvenirLong({ ...x, habitant: "joren" }), (x) => registre(x.village, x.jour)]) assert.deepEqual(f(e), f(e));
});

/* ---------------------------------------------------------------- les faits */
test("la chronique dit la même chose que faits(), sur des journaux tirés au sort", () => {
  const SPORTS = ["running", "trail", "treadmill", "walking", "hiking", "cycling_road", "cycling_indoor", "swimming", "open_water_swimming", "muscu_gym", "crossfit", "yoga", "dance", "tennis", "triathlon"], vus = {};
  for (let k = 0; k < Number(process.env.JOURNAUX || 250); k++) {
    const la = SPORTS.filter(() => hasard() < 0.25), haute = hasard() < 0.5, seances = [];
    if (!la.length) la.push("running");
    let jour = "2026-01-05";
    for (let i = 0; i < 60; i++) {
      jour = plus(jour, hasard() < 0.06 ? 20 + Math.floor(hasard() * 60) : Math.floor(hasard() * 6));
      const sport = parmi(la), f = familleDe(sport), mesure = hasard() < 0.97, haut = 1 + i / 30;
      seances.push(S(sport, jour, { minute: 400 + Math.floor(hasard() * 800), minutes: hasard() < 0.95 ? 15 + Math.floor(hasard() * 70 * haut) : null, km: mesure && ["course", "marche"].includes(f) ? Math.round((3 + hasard() * 7 * haut) * 10) / 10 : mesure && f === "velo" ? Math.round(15 + hasard() * 40 * haut) : null, metres: mesure && f === "natation" ? 25 * Math.round(20 + hasard() * 40 * haut) : null, denivele: ["course", "trail", "marche", "rando", "velo"].includes(genreDe(sport)) && (haute || hasard() < 0.3) ? Math.round(80 + hasard() * 400 * haut) : null, charge: genreDe(sport) === "muscu" && hasard() < 0.9 ? Math.round(30 + hasard() * 30 * haut) : null, plusieurs: hasard() < 0.003, valable: hasard() < 0.98 }));
    }
    seances.sort((a, b) => a.debut - b.debut || (a.id < b.id ? -1 : 1));
    const { jalons } = chronique([...seances].reverse(), { jour, complet: true });
    let total = 0;
    seances.forEach((s, i) => {
      if (!s.valable) return;
      total++;
      const f = faits({ derniere: s, historique: seances.slice(0, i).reverse(), complet: true, jour: s.jour }), ici = jalons.filter((j) => j.seance.id === s.id), a = (type) => ici.some((j) => j.type === type), ou = `journal ${k}, séance ${i} (${s.sport})`;
      const seuil = (SEUILS[f.famille] || []).find(([x, y]) => f.premiereDe(x, y));
      for (const [type, attendu] of [["premiere", i === 0], ["retour", f.retour], ["nouveau-sport", f.premierDuSport], ["sport-retrouve", f.retourSport], ["seuil", Boolean(seuil)], ["plus-loin", f.plusLoin], ["plus-long", f.plusLong], ["plus-lourd", f.plusLourd], ["plus-haut", f.plusHaut], ["compte", [10, 25, 50].includes(total)]]) {
        assert.equal(a(type), Boolean(attendu), `${type}, ${ou}`);
        if (attendu) vus[type] = (vus[type] || 0) + 1;
      }
      if (seuil) assert.equal(ici.find((j) => j.type === "seuil").seuil, seuil[0], ou);
    });
  }
  for (const t of ["premiere", "retour", "nouveau-sport", "sport-retrouve", "seuil", "plus-loin", "plus-long", "plus-lourd", "plus-haut", "compte"]) assert.ok(vus[t] > 5, `${t} : trop peu d'exemples (${vus[t]})`);
});

/* Recompter une lettre à la main. Chaque fonction reçoit les séances d'avant (depuis l'ouverture), le jour, le texte, et rend vrai ou faux. */
const fam = (f) => (s) => familleDe(s.sport) === f, gen = (...g) => (s) => g.includes(genreDe(s.sport)), dist = (s) => s.km ?? s.metres;
const lettres = (x) => new RegExp(`(?<!\\p{L}|-)${enLettres(x)}(?!\\p{L}|-| et )`, "iu"), chiffre = (x, d = 1) => new RegExp(`(?<!\\d|,)${enChiffres(x, d).replaceAll(" ", "\\s")}(?!\\d|,\\d)`, "u");
const recent = (c, s, j) => Boolean(s) && c.n - n(s.jour) <= (c.relire ? 60 : j); // relue après une suppression, une lettre n'a plus à être fraîche, seulement vraie
const compte = (k) => (c) => recent(c, c.l[k - 1], LETTRE[c.id].apres ? 10 + CADENCE.reponse : 10); // une réponse arrive plus tard
const nombreDe = (test, min) => (c) => { const x = c.l.filter(test).length; return x >= min && lettres(x).test(c.t); };
const plusLoin = (f) => (c) => { const l = c.l.filter(fam(f)), r = l.reduce((a, s) => (dist(s) > dist(a) ? s : a)); return recent(c, r, 10) && chiffre(dist(r)).test(c.t) && (f === "natation" || c.a(r.jour)); };
const total = (test, mesure, unite = 1) => (c) => { const x = Number(/plus de ([\d\s]+)/iu.exec(c.t)[1].replace(/\s/gu, "")) * unite, somme = c.l.filter(test).reduce((t, s) => t + (mesure(s) || 0), 0), avant = c.l.filter((s) => c.n - n(s.jour) > 14 && test(s)).reduce((t, s) => t + (mesure(s) || 0), 0); return somme > x && (c.relire || avant <= x) && c.t.includes(moisDe(DEBUT)); };
const memeMois = (f, pas = 1) => (c) => { const de = (m) => milieu(c.l.filter((s) => s.jour.startsWith(m) && fam(f)(s)).map(dist)), m = c.jour.slice(0, 7), a = Math.round(de(`${Number(m.slice(0, 4)) - 1}${m.slice(4)}`) / pas) * pas, b = Math.round(de(m) / pas) * pas; return b > a && chiffre(a, 0).test(c.t) && chiffre(b, 0).test(c.t) && c.t.includes(moisDe(c.jour)); };
/** La première fois qu'une distance est atteinte, lue dans la lettre, puis combien de fois depuis. */
const depuisPremiere = (f, de, a, chiffrer) => (c) => { const l = c.l.filter(fam(f)), x = SEUILS[f].map(([k]) => k).find((k) => new RegExp(`(?<!\\d)${k}\\s(?:km|m)`, "u").test(c.t)), i = l.findIndex((s) => dist(s) >= x), age = c.n - n(l[i].jour); return age >= de && age <= a && c.a(l[i].jour) && (!chiffrer || lettres(l.slice(i + 1).filter((s) => dist(s) >= x).length).test(c.t)); };
const jours60 = (c) => c.l.filter((s) => c.n - n(s.jour) <= 60), semaines = (c, k) => { const l = n(R.lundi(c.jour)); return Array.from({ length: k }, (_, i) => new Set(c.l.filter((s) => n(s.jour) >= l - 7 * (i + 1) && n(s.jour) < l - 7 * i).map((s) => s.jour))); };
const pause = (c, min, test = () => true) => { const l = c.l.filter(test), r = l.findLast((s, i) => i > 0 && n(s.jour) - n(l[i - 1].jour) >= min); return recent(c, r, 6) && c.t.toLowerCase().includes(nomDuJour(r.jour)); };
const JUGES = {
  debut: (c) => c.l.length >= 2 && c.t.includes("depuis que le puits marche") && lettres(c.l.length).test(c.t), "compte-25": compte(25), "compte-50": compte(50), "compte-75": compte(75), "compte-100": compte(100), "compte-150": compte(150), "compte-200": compte(200),
  retour: (c) => pause(c, 21), "velo-retrouve": (c) => pause(c, 90, fam("velo")), "nage-retrouvee": (c) => pause(c, 90, fam("natation")),
  "nouveau-sport": (c) => c.l.some((s, i) => i && recent(c, s, 12) && c.a(s.jour) && !c.l.slice(0, i).some(fam(familleDe(s.sport)))),
  "longue-marche": plusLoin("marche"), "longue-course": plusLoin("course"), "longue-velo": plusLoin("velo"), "longue-nage": plusLoin("natation"),
  "cumul-pied": total((s) => fam("marche")(s) || fam("course")(s), (s) => s.km), "cumul-velo": total(fam("velo"), (s) => s.km), "cumul-nage": total(fam("natation"), (s) => s.metres, 1000), "cumul-heures": total(() => true, (s) => s.minutes, 60), "cumul-montee": total(() => true, (s) => s.denivele),
  "premiere-six-mois": (c) => c.n - n(c.l[0].jour) >= 178 && c.n - n(c.l[0].jour) <= 200 && c.a(c.l[0].jour), "premiere-un-an": (c) => c.n - n(c.l[0].jour) >= 365 && c.n - n(c.l[0].jour) <= 395 && c.a(c.l[0].jour),
  "premiere-deux-ans": (c) => c.n - n(c.l[0].jour) >= 730 && c.n - n(c.l[0].jour) <= 760 && c.a(c.l[0].jour),
  "seuil-six-mois": depuisPremiere("course", 178, 200, false), "seuil-un-an": depuisPremiere("course", 365, 395, true), "habitude-course": depuisPremiere("course", 60, 330, true), "habitude-marche": depuisPremiere("marche", 60, 330, true), "habitude-velo": depuisPremiere("velo", 60, 330, true),
  "mois-course": memeMois("course"), "mois-marche": memeMois("marche"), "mois-velo": memeMois("velo"), "mois-nage": memeMois("natation", 50),
  "fois-muscu": nombreDe(gen("muscu"), 10), "fois-yoga": nombreDe((s) => s.sport === "yoga", 8), "fois-marche": nombreDe(fam("marche"), 12), "fois-course": nombreDe(fam("course"), 15), "fois-nage": nombreDe(fam("natation"), 8), "fois-danse": nombreDe(gen("danse"), 6), "fois-grimpe": nombreDe(gen("grimpe"), 6), "fois-equipe": nombreDe(gen("equipe"), 6), "fois-raquette": nombreDe(gen("raquette"), 6), "fois-combat": nombreDe(gen("combat"), 6),
  "fois-velo": nombreDe(fam("velo"), 10), "fois-rando": nombreDe(gen("rando"), 5), "fois-tapis": nombreDe(gen("tapis"), 6), "fois-corps": nombreDe(gen("corps"), 8), "fois-etire": nombreDe((s) => ["pilates", "stretching", "taichi", "qigong"].includes(s.sport), 6),
  "fois-neige": nombreDe(gen("neige"), 3), "fois-glisse": nombreDe(gen("glisse"), 5), "fois-bateau": nombreDe(gen("bateau"), 5), "fois-rameur": nombreDe(gen("rameur"), 6), "fois-cardio": nombreDe(gen("cardio"), 8), "fois-precision": nombreDe(gen("precision"), 5), "fois-cheval": nombreDe(gen("cheval"), 5), "fois-badminton": nombreDe((s) => s.sport === "badminton", 6), "fois-multi": nombreDe(gen("multi"), 3),
  midi: (c) => { const m = milieu(jours60(c).map((s) => s.minute)); return m >= 690 && m < 840; }, weekend: (c) => { const l = jours60(c), k = l.filter((s) => /^(?:samedi|dimanche)$/.test(nomDuJour(s.jour))).length; return l.length >= 6 && k * 10 >= l.length * 7; }, dehors: (c) => { const l = jours60(c), k = l.filter((s) => s.dehors).length; return k >= 8 && k * 10 >= l.length * 6; },
  semaines: (c) => { const x = new Set(c.l.map((s) => R.lundi(s.jour))).size; return x >= 10 && lettres(x).test(c.t); },
  "depuis-moi": (c) => lettres(c.l.filter((s) => s.jour >= c.v.arrivees[c.qui]).length).test(c.t),
  "une-par-semaine": (c) => { const l = semaines(c, 8); return l.filter((x) => x.size).length >= 7 && l.reduce((t, x) => t + x.size, 0) <= 11; },
  "jour-fixe": (c) => { const [d] = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"].filter((x) => c.t.includes(`Le ${x}`)); return semaines(c, 12).filter((x) => [...x].some((j) => nomDuJour(j) === d)).length >= 9; },
  matin: (c) => milieu(jours60(c).map((s) => s.minute)) < 480, soir: (c) => milieu(jours60(c).map((s) => s.minute)) >= 1200,
  ensemble: (c) => lettres(jours60(c).filter((s) => s.ensemble).length).test(c.t), courtes: (c) => lettres(jours60(c).filter((s) => s.minutes <= 20).length).test(c.t), sports: (c) => lettres(new Set(c.l.map((s) => s.sport)).size).test(c.t),
  allure: (c) => { const l = c.l.filter((s) => s.sport === "running"), a = (x) => milieu(x.map((s) => (s.minutes * 60) / s.km)), gain = a(l.filter((s) => c.n - n(s.jour) >= 120 && c.n - n(s.jour) <= 240)) - a(l.filter((s) => c.n - n(s.jour) <= 45)), dit = Array.from({ length: 11 }, (_, i) => 10 + i * 5).find((x) => lettres(x).test(c.t)); return dit <= gain + 5; },
  charge: (c) => { const l = c.l.filter((s) => s.charge), k = (x) => Math.round(milieu(x.map((s) => s.charge))), a = k(l.filter((s) => c.n - n(s.jour) >= 90 && c.n - n(s.jour) <= 210)), b = k(l.filter((s) => c.n - n(s.jour) <= 45)); return b > a && chiffre(a, 0).test(c.t) && chiffre(b, 0).test(c.t); },
  repos: (c) => { const j = c.n - n(c.l.at(-1).jour); return j >= 2 && j <= 5; },
};
/** Les faits du village, relus dans les événements. */
function jugeDuVillage(l, c) {
  const { evenements: e, changes } = c.village, avant = e.filter((x) => x.jour <= c.jour), id = l.situation, dansVu = (motif) => Object.entries(changes).find(([k, le]) => motif.test(k) && le <= c.jour && c.n - n(le) <= 400);
  if (id.startsWith("bati-")) return avant.some((x) => x.type === "batir" && x.fini && x.niveau === 1 && x.id === id.slice(5) && c.a(x.jour));
  if (id === "moulin-tourne") return avant.some((x) => x.type === "batir" && x.fini && x.id === "moulin") && avant.some((x) => x.type === "habitant" && x.id === "maia");
  if (id === "rempart-pierre") return avant.some((x) => x.type === "batir" && x.fini && x.niveau === 2 && x.id === "remparts" && c.a(x.jour));
  if (["vague-tenue", "vague-casse", "grande-ombre"].includes(id)) return avant.some((x) => x.type === "regarder" && (x.geant ? "grande-ombre" : x.crans ? "vague-casse" : "vague-tenue") === id && c.n - n(x.jour) <= 12 && (l.qui === "nine" || c.a(x.jour)));
  if (id === "complet") return avant.filter((x) => x.type === "batir" && x.fini).length === 27 && c.a(avant.filter((x) => x.type === "batir" && x.fini).at(-1).jour);
  if (id === "seize") return avant.filter((x) => x.type === "habitant").length === 16;
  if (id === "an-village") return c.n - n(c.village.ouvert) >= 365;
  if (id.startsWith("an-")) { const x = avant.find((y) => y.type === "habitant" && y.id === id.slice(3)); return c.n - n(x.jour) >= 365 && c.a(x.jour); }
  if (id === "arbre") return Boolean(changes["arbre-1"] <= c.jour);
  return Boolean(dansVu(new RegExp(`^(?:${id}|saison-${id})-`)));
}
const juger = (r, v, seances = v.seances, relire = false) => {
  const l = LETTRE[r.id], c = { id: r.id, relire, jour: r.jour, n: n(r.jour), t: r.texte.replaceAll("\u00a0", " "), qui: r.qui, l: seances.filter((s) => s.jour <= r.jour && s.jour >= v.village.ouvert && s.valable), village: v.village, v: villageAu(v.village, r.jour), a: (d) => !l.texte.includes("{date}") || r.texte.replaceAll("\u00a0", " ").includes(dateDe(d)) };
  return SITUATIONS[l.situation].sport ? JUGES[l.situation](c) : jugeDuVillage(l, c);
};

/** Quatre vies de plus, pour les sports que les six profils n'ont pas. */
const AUTRES = [
  { id: "a", nom: "", passe: 0.6, heure: 1080, jours: () => [1, 3, 5], seance: (k) => [{ sport: "football", minutes: 80, ensemble: true }, { sport: "judo", minutes: 60, ensemble: true }, { sport: "bouldering", minutes: 70 }][k % 3] },
  { id: "b", nom: "", passe: 0.6, heure: 1080, jours: () => [2, 6], seance: (k, t, h, jour) => (/-(05|06|07|08|09)-/.test(jour) ? { sport: "cycling_road", km: 40 + Math.round(h * 20), denivele: 500 } : { sport: "hiking", km: 8 + Math.round(h * 5), denivele: 400 }) },
  { id: "c", nom: "", passe: 0.6, heure: 1080, jours: () => [0, 2, 4], seance: (k, t) => ({ sport: "running", km: 6 + (k % 3) / 10, minutes: Math.round((6 + (k % 3) / 10) * (7 - 1.8 * t) * 10) / 10 }) },
  { id: "d", nom: "", passe: 0.6, heure: 1080, absent: [40, 45], jours: (s) => (s >= 40 && s < 45 ? [] : [0, 2]), seance: (k) => [{ sport: "swimming", metres: 1000 }, { sport: "running", km: 5 }, { sport: "bodyweight", minutes: 15 }, { sport: "dance", minutes: 40 }, { sport: "climbing", minutes: 60 }, { sport: "tennis", minutes: 60 }][k < 30 ? 1 : k > 150 && k % 9 === 0 ? 5 : k % 5] },
  // Tous les sports qui n'ont pas de distance, à l'heure du déjeuner.
  { id: "e", nom: "", passe: 0.6, heure: 750, jours: () => [0, 1, 2, 3, 4], seance: (k) => ({ sport: ["treadmill", "pompes", "snowboard", "roller", "kayak", "rowing_machine", "hiit", "petanque", "equestrian", "badminton", "pilates", "triathlon"][k % 12], minutes: 45 }) },
];
/** Des personnes au même rythme que la première, avec une autre graine : ce ne sont pas les mêmes lettres. */

test("chaque lettre dit vrai : tout est recompté sur les séances brutes, et chacune peut partir un jour", () => {
  const jamais = new Set(LETTRES.filter((l) => !l.apres).map((l) => l.id));
  let relues = 0;
  for (const v of VIES) for (const r of v.recues) { assert.ok(juger(r, v), `${v.profil.id}, ${r.jour}, ${r.id} : ${r.texte}`); relues++; }
  for (const p of [...PROFILS, ...AUTRES]) {
    vivreTroisAns(p, { graine: 5, pas: (jour, { village, seances }) => {
      if (n(jour) % 5) return; // un jour sur cinq suffit : la plus courte fenêtre d'une lettre est de quatre jours, sur trois ans et dix vies
      for (const r of possibles({ village, seances, complet: true, jour })) {
        assert.ok(juger(r, { village, seances }), `${p.id}, ${jour}, ${r.id} : ${r.texte}`);
        jamais.delete(r.id); relues++;
      }
    } });
  }
  assert.deepEqual([...jamais], [], "des lettres ne partent jamais");
  assert.ok(relues > 4000, `${relues} lettres relues`);
});

test("celui qui écrit était là, et ceux qu'il nomme aussi", () => {
  const noms = Object.fromEntries(Object.entries(HABITANTS).map(([id, h]) => [id, h.nom]));
  for (const l of LETTRES) for (const [id, nom] of Object.entries(noms)) {
    if (!new RegExp(`(?<!\\p{L})${nom}(?!\\p{L})`, "u").test(l.texte) || id === l.qui) continue;
    // Isaure, Joren, Marthe et Lison sont là avant toute première lettre ; Ruben et Nine arrivent ensemble ; les fêtes et les chantiers ont leur propre condition.
    const sur = ["isaure", "joren"].includes(id) || l.avec.includes(id) || (["ruben", "nine"].includes(id) && ["ruben", "nine"].includes(l.qui)) || ordre(id) < ordre(l.qui);
    assert.ok(sur, `${l.id} nomme ${nom}, qui n'est peut-être pas arrivé`);
  }
  function ordre(id) { return ["isaure", "joren", "marthe", "lison", "tomaz", "ruben", "nine", "thais", "odile", "solene", "cyprien", "sacha", "basile", "gil", "maia", "anselme"].indexOf(id); }
  for (const v of VIES) for (const r of v.recues) { const la = villageAu(v.village, r.jour), l = LETTRE[r.id]; for (const q of [r.qui, ...l.avec]) assert.ok(la.arrivees[q] <= r.jour, `${r.id} ${r.jour}`); if (l.si) assert.ok(CONDITIONS[l.si](la), r.id); }
});

/* ---------------------------------------------------------------- les lettres */
test("les lettres : longueur, ponctuation, part du sport et des chutes drôles", () => {
  assert.ok(LETTRES.length >= 130 && LETTRES.length <= 155, String(LETTRES.length));
  assert.equal(new Set(LETTRES.map((l) => l.id)).size, LETTRES.length);
  assert.equal(new Set(LETTRES.map((l) => l.texte)).size, LETTRES.length);
  assert.ok(LETTRES.filter((l) => l.chute).length * 2 <= LETTRES.length, "la moitié des chutes au plus");
  assert.ok(LETTRES.filter((l) => SITUATIONS[l.situation].sport).length * 2 >= LETTRES.length, "la moitié du sport au moins");
  assert.ok(LETTRES.filter((l) => mots(l.texte) < 40).length <= LETTRES.length / 5, "quelques courtes seulement");
  for (const id of Object.keys(HABITANTS)) assert.ok(LETTRES.filter((l) => l.qui === id).length >= 5, id);
  for (const t of ["drole", "tendre", "fier", "inquiet", "question", "recette", "desaccord", "court"]) assert.ok(LETTRES.some((l) => l.ton === t), t);
  for (const l of LETTRES) {
    assert.ok(SITUATIONS[l.situation], l.id);
    assert.ok(mots(l.texte) <= 85, `${l.id} : ${mots(l.texte)} mots`);
    assert.ok(trous(l.texte).length <= 4 && trous(l.texte).filter((x) => !["date", "jour", "Jour", "mois"].includes(x)).length <= 2, `${l.id} : une ou deux données au plus`);
    assert.ok(l.texte.trim() === l.texte && !/\n(?!\n)(?<!\n\n)|\n{3}/.test(l.texte), l.id);
    if (l.apres) assert.ok(LETTRE[l.apres], l.id);
    for (const x of trous(l.texte)) assert.ok(valeurs(l.situation)[x], `${l.id} : ${x}`);
  }
  // Une question a deux réponses courtes, sans pièces, et l'habitant s'en souvient. Sans réponse possible, une lettre ne demande rien.
  const poses = LETTRES.filter((l) => l.choix.length);
  assert.ok(poses.length >= 6 && poses.length <= 8, `${poses.length} questions`);
  for (const l of LETTRES) {
    const fin = l.texte.split("\n\n").at(-1);
    assert.equal(l.ton === "question", Boolean(l.choix.length) && l.ton === "question", l.id);
    if (!l.choix.length) assert.doesNotMatch(`${fin}\n${l.texte.replace(/«[^»]*»/gu, "")}`, /\?\s*(?:\n|$)|dis-moi|réponds|dis-lui/iu, `${l.id} attend une réponse`);
    for (const c of l.choix) {
      assert.equal(l.choix.length, 2, l.id);
      assert.match(c.id, /^[a-z]+$/); assert.ok(c.reponse.length <= 24, c.reponse); assert.ok([...c.souvenir].length <= 100, `${[...c.souvenir].length} : ${c.souvenir}`);
      assert.doesNotMatch(c.reponse + c.souvenir, /pièce|gagn|[{}]/iu);
      assert.equal(reponse(l.id, c.id), c);
    }
  }
  assert.equal(reponse("joren/matin-ou-soir", "jamais"), null);
  // Un désaccord a deux côtés, et l'autre répond.
  for (const l of LETTRES.filter((x) => x.apres)) { const a = LETTRE[l.apres]; assert.ok(a.ton === "desaccord" && l.ton === "desaccord" && a.situation === l.situation && a.qui !== l.qui, l.id); }
});

/** Tous les textes du dossier, avec leur endroit. */
function tous() {
  const out = [], dire = (ou, x) => {
    if (typeof x === "string") out.push([ou, x]);
    else if (typeof x === "function") for (let k = 0; k < 8; k++) dire(ou, x({ k, nombre: "Cent", date: "4 janvier", famille: "velo", jour: "mardi", valeur: "30 km", seuil: "30", quoi: "à pied", mois: "janvier", an: "2028" }));
    else if (x) for (const [k, v] of Object.entries(x)) dire(`${ou}/${k}`, v);
  };
  for (const l of LETTRES) { out.push([l.id, l.texte]); for (const c of l.choix) out.push([l.id, c.reponse], [l.id, c.souvenir]); }
  dire("mot", MOTS); dire("long", VOIX); dire("bilan", { ...TB }); dire("souvenir", { ...TS });
  return out.filter(([, t]) => /\s/.test(t));
}
test("le ton : tutoiement sans genre, rien qui pousse, reproche, soigne, vende ou compare", () => {
  const PERMIS = ["tu dois passer trop vite pour qu’ils"];
  for (const [ou, t] of tous()) {
    const dit = `${ou} : ${t}`;
    for (const [nom, motif] of BANNIES) { motif.lastIndex = 0; assert.ok(!motif.test(t), `${nom}. ${dit}`); }
    assert.doesNotMatch(t, /['"]|\.\.\.|\s-\s|—|–/, `ponctuation. ${dit}`);
    assert.doesNotMatch(t, /tu (?:es|étais|t’es|t’étais) (?:\p{L}+ment )?(?:\p{L}+(?:é|i|u|is|it)e?|prêt|seul|fort|content)(?!\p{L})/iu, `genre. ${dit}`);
    assert.doesNotMatch(t, /(?<!\p{L})t’(?:ai|a|ont|avais|avait) (?:pas |bien |déjà )?(?:vu|entendu|reconnu|croisé|remarqué|suivi|attendu)(?!\p{L})/iu, `genre. ${dit}`);
    assert.doesNotMatch(t, /champion|gagnant|coureu[rs]|nageu[rs]|sporti[fv]/iu, `genre. ${dit}`);
    if (!PERMIS.some((x) => t.includes(x))) assert.doesNotMatch(t, /tu (?:devrais|dois|peux mieux)|il faut que tu|encore une séance|objectif|n’abandonne|bravo/iu, `pousse. ${dit}`);
    assert.doesNotMatch(t, /mérit|calori|maigri|(?<!\p{L})santé|malade|douleur|fatigu|courbatur|bless|moins (?:bien|vite|loin|que)|baiss[ée] de|meilleur que les|que les autres|abonn|premium|TITAN|magie|destin|alcool|bière|(?<!\p{L})vin(?!\p{L})/iu, dit);
  }
  for (const [ou, t] of [...LETTRES.filter((l) => l.qui === "isaure").map((l) => [l.id, l.texte]), ["mot", MOTS.isaure], ...tous().filter(([o]) => o.startsWith("bilan") || o.startsWith("long/isaure"))]) assert.doesNotMatch(t, /!|il faut(?!\p{L})/iu, `Isaure ne s'exclame pas. ${ou} : ${t}`);
  for (const l of LETTRES.filter((x) => x.qui === "sacha")) assert.doesNotMatch(l.texte, /je (?:suis|étais) (?!au(?!\p{L}))(?:\p{L}+(?:é|i|u)e?|prêt|seul|content)(?!\p{L})/iu, `Sacha n'a pas de genre. ${l.texte}`);
  for (const [ou, t] of tous()) assert.doesNotMatch(t, /Sacha[^.!?]{0,20}(?:est|était) \p{L}+(?:é|ée|i|ie|u|ue)(?!\p{L})/u, `Sacha n'a pas de genre. ${ou} : ${t}`);
});

test("le rythme : une à deux par mois, jamais deux chutes de suite, aucune relue, une voix qui change", () => {
  for (const v of VIES) {
    const l = v.recues.map((r) => ({ ...LETTRE[r.id], ...r })), ou = v.profil.id;
    assert.equal(new Set(l.map((x) => x.id)).size, l.length, `${ou} : une lettre relue`);
    assert.ok(n(l[0].jour) - n(v.ouvert) >= CADENCE.debut, ou);
    l.forEach((x, i) => {
      if (!i) return;
      assert.ok(n(x.jour) - n(l[i - 1].jour) >= CADENCE.ecart, `${ou} ${x.jour}`);
      assert.ok(!(x.chute && l[i - 1].chute), `${ou} : deux chutes de suite, ${x.jour}`);
      if (!x.apres) assert.ok(!l.slice(Math.max(0, i - CADENCE.auteur), i).some((y) => y.qui === x.qui), `${ou} : la même voix trop tôt, ${x.jour}`);
      if (!x.apres) assert.ok(!l.slice(0, i).some((y) => y.situation === x.situation && n(x.jour) - n(y.jour) < CADENCE.situation), `${ou} : le même sujet, ${x.jour}`);
    });
    const parMois = {};
    for (const d of v.visites) parMois[d.slice(0, 7)] ??= 0;
    for (const x of l) parMois[x.jour.slice(0, 7)]++;
    assert.ok(Object.values(parMois).every((k) => k <= CADENCE.parMois), ou);
    const deuxAns = Object.entries(parMois).filter(([m]) => m < "2029-01");
    assert.ok(deuxAns.filter(([, k]) => !k).length <= 1, `${ou} : mois vides les deux premières années ${JSON.stringify(parMois)}`);
    assert.ok(l.slice(0, 12).filter((x) => SITUATIONS[x.situation].sport).length >= 5, `${ou} : le sport dans les douze premières`);
  }
});

test("la première lettre accueille, et le repos attend la quatrième, même pour qui avait déjà un journal ou s'abonne plus tard", () => {
  for (const v of VIES) {
    assert.equal(v.recues[0].situation, "debut", v.profil.id);
    assert.ok(n(v.recues[0].jour) - n(v.ouvert) <= 21, `${v.profil.id} : ${v.recues[0].jour}`);
    assert.ok(!v.recues.slice(0, 3).some((r) => r.situation === "repos"), v.profil.id);
  }
  // Deux ans de journal avant le village : le compte part du village, et l'accueil arrive quand même.
  const v = VIE.trois, vieilles = Array.from({ length: 200 }, (_, i) => S("running", plus("2024-06-01", i * 4), { km: 8 }));
  let premiere = null;
  for (let i = 10; i < 30 && !premiere; i++) premiere = lettreDuJour({ village: v.village, seances: [...vieilles, ...v.seances], complet: true, jour: plus(DEBUT, i) });
  assert.equal(premiere.situation, "debut"); assert.ok(juger(premiere, v, [...vieilles, ...v.seances]), premiere.texte);
  // La première lettre d'un abonnement pris bien après : la même place, avec le vrai compte.
  for (const jour of ["2027-07-06", "2028-02-02"]) { const l = lettreDuJour({ ...entree(v, jour) }); assert.equal(l.situation, "debut"); assert.notEqual(l.id, "nine/un-chapeau"); assert.ok(juger(l, v), l.texte); assert.deepEqual(encoreVraie(l, entree(v)), l); }
});

test("sansRepos : aucune lettre sur des jours sans séance, et aucun texte ne parle de blessure", () => {
  let evitees = 0;
  for (const v of VIES) for (const [i, r] of v.recues.entries()) {
    if (r.situation !== "repos") continue;
    const e = { ...entree(v, r.jour), recues: v.recues.slice(0, i) };
    assert.equal(lettreDuJour(e).situation, "repos");
    const l = lettreDuJour({ ...e, sansRepos: true });
    assert.notEqual(l?.situation, "repos", `${v.profil.id} ${r.jour}`);
    if (l) assert.ok(juger(l, v), l.texte);
    evitees++;
  }
  assert.ok(evitees >= 5, String(evitees));
  for (const [ou, t] of tous()) assert.doesNotMatch(t, /bless|plâtr|béquille|guéri|convalesc|entorse|fractur/iu, ou);
});

test("deux personnes au rythme proche ne lisent pas les mêmes lettres", () => {
  const commun = (a, b) => { const la = new Set(a.recues.slice(0, 12).map((r) => r.id)); return b.recues.slice(0, 12).filter((r) => la.has(r.id)).length; };
  assert.ok(commun(VIE.une, VIE.debutant) <= 4, `${commun(VIE.une, VIE.debutant)} sur douze`);
  assert.ok(commun(VIE.pause, VIE.trois) <= 5);
  // La même vie, une autre graine : les faits sont les mêmes, les voix changent.
  const autre = courrier(PROFILS[1], { graine: 77 });
  assert.ok(commun(VIE.trois, autre) <= 8, `${commun(VIE.trois, autre)} sur douze`);
});

test("une réponse à une lettre : l'habitant s'en souvient une fois, plus tard, et seulement si la lettre tient encore", () => {
  let entendues = 0;
  for (const v of VIES) for (const r of v.recues.filter((x) => x.choix.length)) for (const c of LETTRE[r.id].choix) {
    const recues = [{ id: r.id, jour: r.jour, choix: c.id }], dire = (jours, o = {}) => souvenirLong({ ...entree(v, plus(r.jour, jours)), habitant: r.qui, recues, ...o }), dit = dire(20);
    assert.deepEqual(dit, { id: `choix/${r.id}`, situation: "choix", texte: dit.texte });
    assert.equal(dit.texte.replaceAll("\u00a0", " "), c.souvenir.replaceAll("\u00a0", " "));
    assert.notEqual(dire(3)?.situation, "choix", "pas tout de suite");
    assert.notEqual(dire(40, { dits: [{ id: dit.id, jour: plus(r.jour, 20) }] })?.situation, "choix", "une seule fois");
    assert.notEqual(dire(20, { habitant: "isaure" })?.situation, "choix", "seulement celui qui a demandé");
    assert.notEqual(dire(20, { recues: [{ id: r.id, jour: r.jour }] })?.situation, "choix", "sans réponse, rien ne se dit");
    if (SITUATIONS[r.situation].sport) assert.equal(dire(20, { seances: [] }), null, "la lettre s'est retirée");
    entendues++;
  }
  assert.ok(entendues >= 12, String(entendues));
});

test("une séance supprimée corrige la lettre ou la retire ; une séance ancienne ajoutée ne retire rien", () => {
  let retirees = 0, corrigees = 0;
  for (const v of VIES) for (const r of v.recues) {
    assert.deepEqual(encoreVraie(r, entree(v)), r, "rien n'a changé");
    const sport = SITUATIONS[r.situation].sport;
    // Plus aucune séance : plus un mot de sport. Le village, lui, reste.
    if (sport) assert.equal(encoreVraie(r, { ...entree(v), seances: [] }), null, r.id); else assert.deepEqual(encoreVraie(r, { ...entree(v), seances: [] }), r, r.id);
    if (!sport) continue;
    assert.deepEqual(encoreVraie(r, { ...entree(v), seances: [], complet: false }), r, "une liste incomplète ne retire rien");
    const avant = v.seances.filter((s) => s.jour <= r.jour), sans = new Set([avant.at(-1).id, avant[Math.floor(avant.length / 2)].id]), seances = v.seances.filter((s) => !sans.has(s.id)), apres = encoreVraie(r, { ...entree(v), seances });
    if (!apres) retirees++; else { assert.ok(juger(apres, v, seances, true), `${r.id} après suppression : ${apres.texte}`); corrigees += Number(apres.texte !== r.texte); }
  }
  assert.ok(retirees > 5 && corrigees > 20, `${retirees} retirées, ${corrigees} corrigées`);
  const v = VIE.trois, r = possibles(entree(v, v.seances[49].jour)).find((x) => x.situation === "compte-50"), vieilles = Array.from({ length: 30 }, (_, i) => S("yoga", plus("2026-06-01", i * 3)));
  assert.ok(encoreVraie(r, { ...entree(v), seances: [...vieilles, ...v.seances] }), "la cinquantième a bien eu lieu");
});

test("dans le doute, aucune lettre ne parle de sport", () => {
  for (const v of VIES) for (const jour of ["2027-03-10", "2027-09-20", "2028-05-12"]) for (const r of possibles({ ...entree(v, jour), complet: false })) assert.ok(!SITUATIONS[r.situation].sport, r.id);
});

test("le mot d'arrivée : un par habitant, le jour même, différent du texte déjà montré", () => {
  assert.deepEqual(Object.keys(MOTS).sort(), Object.keys(HABITANTS).sort());
  for (const [id, t] of Object.entries(MOTS)) { assert.ok(mots(t) <= 40, id); assert.notEqual(t, HABITANTS[id].arrive); assert.deepEqual(trous(t), []); }
  const v = VIE.trois, recus = v.visites.flatMap((d) => motsDuJour(v.village, d));
  assert.equal(recus.length, 16);
  assert.deepEqual(motsDuJour(v.village, DEBUT).map((m) => m.qui), ["isaure", "joren"]);
});

/* ---------------------------------------------------------------- le journal et les souvenirs */
test("le journal du village se replie sans rejouer les règles, et une annulation s'efface", () => {
  const v = VIE.cinq, la = villageAu(v.village, v.fin);
  assert.deepEqual(la.batiments, Object.fromEntries(Object.keys(la.batiments).map((id) => [id, v.etat.batiments[id]])));
  assert.deepEqual(la.arrivees, v.etat.progres.habitants);
  const e = lireJournal([{ day: "2027-01-04", told: [{ type: "batir", id: "tour", niveau: 1, etape: 1, sur: 1, fini: true }] }, { day: "2027-01-04", told: [{ type: "annuler" }] }, { day: "2027-01-05", told: [{ type: "habitant", id: "marthe" }] }]);
  assert.deepEqual(e, [{ type: "habitant", id: "marthe", jour: "2027-01-05" }]);
});

test("une vague d'ombres par semaine : seules les marquantes se racontent", () => {
  for (const v of VIES) {
    const l = villageAu(v.village, v.fin).attaques, m = l.filter((x) => x.marquante), ou = `${v.profil.id} : ${m.length} sur ${l.length}`;
    assert.ok(l.length > 40 && m.length >= 4 && m.length <= 14, ou);
    assert.ok(l[0].marquante && l.find((x) => x.geant).marquante && (!l.some((x) => x.crans && !x.geant) || l.find((x) => x.crans && !x.geant).marquante), ou);
    assert.ok(souvenirs(entree(v)).filter((s) => /vague|grande-ombre/.test(s.sujet)).length <= 2, ou);
    assert.ok(v.recues.filter((r) => /^(?:vague|grande)/.test(r.situation)).length <= 7, ou);
    let dits = 0;
    for (let i = 0; i < 36; i++) { const mois = `${2027 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`; if (/ombres? (?:est|sont|a mené)/.test(bilan({ ...entree(v), mois }).texte)) { dits++; assert.ok(m.some((x) => x.jour.startsWith(mois)), `${ou}, ${mois}`); } }
    assert.ok(dits <= m.length, ou);
  }
  for (const [ou, t] of tous()) assert.doesNotMatch(t, /Effacé|géant/u, ou);
});

test("les souvenirs : deux à six par mois, le premier jour déjà, et une page ne disparaît pas quand le temps passe", () => {
  for (const v of VIES) {
    const l = souvenirs(entree(v)), ou = v.profil.id, parMois = {};
    assert.equal(l[0].jour, v.ouvert);
    assert.match(l[0].titre, /premier jour/i);
    assert.equal(new Set(l.map((s) => s.jour)).size, l.length, "un par jour au plus");
    for (const d of v.visites) (parMois[d.slice(0, 7)] ??= new Set()).add(d);
    for (const [m, visites] of Object.entries(parMois)) {
      const k = l.filter((s) => s.jour.startsWith(m)).length;
      assert.ok(k <= PAR_MOIS && (k >= 2 || visites.size < 12 || m === v.fin.slice(0, 7)), `${ou} ${m} : ${k}`);
    }
    assert.ok(l.length < v.seances.length || v.seances.length < 200, "jamais un par séance");
    for (const jour of ["2027-01-04", "2027-02-11", "2027-06-30", "2028-03-17"]) assert.deepEqual(souvenirs(entree(v, jour)), l.filter((s) => s.jour <= jour), `${ou}, relu le ${jour}`);
    const phrases = new Map();
    for (const s of l) {
      assert.ok(s.titre && s.phrase && !/[{}]|undefined|null|NaN/.test(s.titre + s.phrase), `${ou} ${s.jour}`);
      assert.deepEqual(s.regles, { village: 1, memoire: 1 });
      assert.ok(mots(s.phrase) <= 32, s.phrase);
      const la = v.seances.filter((x) => x.jour === s.jour).map((x) => x.id);
      assert.ok(s.seance ? la.includes(s.seance) : !la.length, `la séance liée, ${ou} ${s.jour}`);
      assert.ok(!phrases.has(s.phrase) || n(s.jour) - n(phrases.get(s.phrase)) > 300, `${ou} : une phrase revient trop tôt, ${s.jour} : ${s.phrase}`);
      phrases.set(s.phrase, s.jour);
    }
    assert.equal(new Set(l.map((s) => s.titre + s.phrase)).size, l.length, `${ou} : deux pages pareilles`);
  }
});

test("les souvenirs disent vrai : distances, comptes, records", () => {
  for (const v of VIES) for (const s of souvenirs(entree(v))) {
    const jusque = v.seances.filter((x) => x.jour <= s.jour), la = jusque.filter((x) => x.jour === s.jour), dit = `${s.titre}. ${s.phrase}`, ou = `${v.profil.id} ${s.jour} : ${dit}`;
    for (const [, x, u] of dit.matchAll(/(?<![\d\s])([\d\s]+(?:,\d+)?)\s(km|kg|m)(?!\p{L})/gu)) {
      const k = Number(x.replace(/\s/gu, "").replace(",", "."));
      const total = (t) => jusque.filter(t).reduce((a, y) => a + (y.km || 0), 0);
      assert.ok(la.some((y) => (u === "km" ? y.km >= k : u === "m" ? y.metres >= k : y.charge === k)) || (/à pied/.test(dit) && total((y) => ["walking", "running"].includes(y.sport)) >= k) || (/à vélo/.test(dit) && total((y) => y.sport === "cycling_road") >= k), ou);
    }
    if (s.sujet === "compte") { const [k] = [10, 25, 50, 100, 200, 300, 400, 500, 750].filter((c) => s.titre.toLowerCase().startsWith(`${enLettres(c)} s`)); assert.equal(jusque.length, k, ou); }
    if (s.sujet === "plus-loin") { const y = la.find((q) => q.id === s.seance); assert.ok(jusque.every((q) => q === y || familleDe(q.sport) !== familleDe(y.sport) || dist(q) < dist(y)), ou); }
    if (s.sujet === "semaines") { const k = new Set(jusque.map((x) => R.lundi(x.jour))).size; assert.ok(s.titre.toLowerCase().startsWith(enLettres(k)), ou); }
  }
});

test("supprimer une séance retire ce qui en parle ; une page ouverte reste si le village en a quelque chose à dire", () => {
  const v = VIE.trois, l = souvenirs(entree(v)), seuil = l.find((s) => s.sujet === "seuil"), sans = souvenirs({ ...entree(v), seances: v.seances.filter((s) => s.id !== seuil.seance), gardes: l.map((s) => s.jour) });
  assert.ok(!sans.some((s) => s.jour === seuil.jour && s.titre === seuil.titre));
  const vide = souvenirs({ ...entree(v), seances: [] });
  assert.ok(vide.length > 40 && vide.every((s) => s.seance === null && !/séance|(?<!\p{L})km(?!\p{L})|ton premier|ta plus/iu.test(`${s.titre} ${s.phrase}`)));
  const jours = l.filter((s) => s.partage).map((s) => s.jour).slice(3, 9), garde = souvenirs({ ...entree(v), gardes: jours });
  for (const j of jours) assert.ok(garde.some((s) => s.jour === j), j);
});

test("un souvenir partagé ne dit ni pause, ni santé, ni lieu", () => {
  for (const v of VIES) for (const s of souvenirs(entree(v))) {
    if (s.sujet === "retour") assert.ok(!s.partage || !/revoilà|repren|place/i.test(`${s.partage.titre} ${s.partage.phrase}`), s.titre);
    if (s.partage) { assert.deepEqual(Object.keys(s.partage), ["titre", "phrase"]); assert.doesNotMatch(`${s.partage.titre} ${s.partage.phrase}`, /tu reprenais|te revoilà|fréquence|cardia|(?<!\p{L})bpm/iu); }
  }
  // Rien de tel n'entre : les séances n'ont que des champs sans lieu ni santé.
  const s = VIE.trois.seances[0];
  for (const k of ["note", "notes", "lieu", "gps", "hr", "rpe", "title"]) assert.ok(!(k in s), k);
});

/* ---------------------------------------------------------------- le bilan */
const nette = (t) => t.replaceAll("\u00a0", " ");
const UNITE = /(?<![\d\s])([\d\s]+(?:,\d+)?)\s(km|kg|m)(?!\p{L})/gu;
test("le bilan : une lettre en deux paragraphes, le bon compte, rien sur une absence ni une baisse", () => {
  for (const v of VIES) {
    let hier = null, plus1 = false;
    for (let i = 0; i < 36; i++) {
      const cle = (q) => `${2027 + Math.floor(q / 12)}-${String((q % 12) + 1).padStart(2, "0")}`, mois = cle(i), b = bilan({ ...entree(v), mois }), k = v.seances.filter((s) => s.jour.startsWith(mois)), avant = i ? v.seances.filter((s) => s.jour.startsWith(cle(i - 1))) : [], ou = `${v.profil.id} ${mois} : ${b.texte}`;
      assert.equal(b.texte, b.paragraphes.join("\n\n")); assert.equal(b.paragraphes.length, 2);
      assert.ok(mots(b.texte) >= 25 && mots(b.texte) <= MOTS_AU_PLUS, `${mots(b.texte)} mots. ${ou}`);
      for (const p of b.paragraphes) assert.match(p, /^\p{Lu}[^\n{}]+[.»]$/u, ou);
      assert.doesNotMatch(b.texte, /undefined|null|NaN|(?:^|\s)[-•]\s|\s{2,}(?<!\n\n)|\.\.|,,/, ou);
      assert.doesNotMatch(b.texte, /moins que|de moins|absen|manqu|(?<!j’ai )baiss/i, ou);
      assert.doesNotMatch(b.paragraphes[0], /seulement|quand même|que \p{L}+ séances?/iu, ou);
      const [sport, village] = b.paragraphes.map(nette);
      // Le compte est là, et il est juste ; un mois sans séance ne compte rien et ne dit pas « tu as fait ».
      if (k.length === 1) assert.match(sport, /une (?:séance|marche|course|nage|sortie)/u, ou);
      else if (k.length) assert.match(sport.replace(/[^.,]*de plus[^.,]*/gu, ""), new RegExp(`(?<![\\p{L}-]|(?:vingt|ante) et )${enLettres(k.length)} (?:séances|fois)`, "iu"), ou);
      else assert.doesNotMatch(b.texte, /séance|(?<!\p{L})km(?!\p{L})|tu as|ta plus|\d+ minutes/iu, ou);
      // Deux mois de suite ne commencent jamais pareil.
      const debut = sport.split(" ").slice(0, 2).join(" ").replace(new RegExp(moisDe(`${mois}-01`), "iu"), "{mois}"); assert.notEqual(debut, hier, ou); hier = debut;
      for (const q of Object.keys(HABITANTS)) if (new RegExp(`(?<!\\p{L})${HABITANTS[q].nom}(?!\\p{L})`, "u").test(b.texte)) assert.ok(villageAu(v.village, `${mois}-31`).arrivees[q], `${q} n'est pas là. ${ou}`);
      // Une date du premier paragraphe est un jour de séance ; du second, un jour où le village a changé.
      const dates = (t) => [...t.matchAll(/(?<!\p{L})le (1er|\d+)(?!\d)/giu)].map(([, d]) => `${mois}-${String(d === "1er" ? 1 : d).padStart(2, "0")}`);
      for (const d of dates(sport)) assert.ok(k.some((s) => s.jour === d), `${d}. ${ou}`);
      for (const d of dates(village)) assert.ok(v.village.evenements.some((e) => e.jour === d) || Object.values(v.changes).includes(d), `${d}. ${ou}`);
      // Une distance ou une charge : celle d'une séance, le total d'un sport, ou ce qu'il a de plus que le mois d'avant.
      const somme = (l, f) => l.filter((s) => familleDe(s.sport) === f).reduce((t, s) => t + (dist(s) || 0), 0), dit = [...sport.matchAll(UNITE)];
      for (const [, x, u] of dit) {
        const y = Number(x.replace(/\s/gu, "").replace(",", ".")), pres = (z) => Math.abs(z - y) <= (y < 20 ? 0.051 : 1);
        assert.ok(k.some((s) => (u === "km" ? s.km >= y || (y >= 20 && Math.round(s.km) === y) || s.metres / 1000 >= y : u === "m" ? s.metres >= y || s.denivele >= y : s.charge === y)) || ["course", "marche", "velo"].some((f) => u === "km" && (pres(somme(k, f)) || y === Math.round(somme(k, f)) - Math.round(somme(avant, f)))) || pres(somme(k, "natation") / (u === "km" ? 1000 : 1)) || pres((somme(k, "natation") - somme(avant, "natation")) / (u === "km" ? 1000 : 1)), `${y} ${u}. ${ou}`);
      }
      const plusDe = /de plus/.test(sport); assert.ok(!(plusDe && plus1), `deux hausses de suite. ${ou}`); plus1 = plusDe;
      const h = /(?:et ça fait|pour|en tout,?|,) (.{3,60}? (?:heures?|minutes)(?: et demie)?)/u.exec(sport); if (h && k.length > 1 && !/plus longue|de plus/.test(h[1])) assert.ok(sport.includes(duree(k.reduce((t, s) => t + s.minutes, 0))) || k.some((s) => sport.includes(duree(s.minutes))), ou);
    }
  }
  // 12 km le 5, 12,1 km le 20 : le premier n'est plus « ta plus longue ».
  const suite = [...Array.from({ length: 12 }, (_, i) => S("running", plus("2027-01-04", i * 7), { km: 11 })), S("running", "2027-04-05", { km: 12 }), S("running", "2027-04-20", { km: 12.1 })];
  assert.doesNotMatch(bilan({ village: VIE.trois.village, seances: suite, complet: true, mois: "2027-04" }).texte, /ta plus longue/iu);
  assert.match(bilan({ village: VIE.trois.village, seances: [...suite.slice(0, 13), S("yoga", "2027-04-08")], complet: true, mois: "2027-04" }).texte, /ta plus longue/iu);
  assert.equal(bilan({ ...entree(VIE.trois), mois: "2026-12" }), null);
  const sans = bilan({ ...entree(VIE.trois), complet: false, mois: "2027-04" });
  assert.doesNotMatch(sans.texte, /séance/, "sans tout le journal, aucun compte");
});

test("une durée se dit juste, sans air de chronomètre", () => {
  for (const [m, d] of [[20, "20 minutes"], [60, "une heure"], [84, "un peu plus d’une heure"], [90, "une heure et demie"], [118, "deux heures"], [500, "un peu plus de huit heures"], [670, "un peu plus de onze heures"]]) assert.equal(duree(m), d);
});

test("les petites choses d'un mois calme ne reviennent pas avant trois ans", () => {
  const vide = { village: { ...VIE.trois.village, evenements: VIE.trois.village.evenements.filter((e) => e.type === "habitant" && e.jour < "2027-01-10"), changes: {} }, seances: [], complet: true }, vus = new Map();
  for (let i = 0; i < 36; i++) { const mois = `${2027 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`; for (const x of bilan({ ...vide, mois }).paragraphes.flatMap((p) => p.split(/(?<=[.»]) (?=\p{Lu})/u)).map((x) => x.replace(/^(?:Et puis|Sinon|Et ici), /u, "").toLowerCase()).filter((x) => mots(x) >= 7 && !TB.DOUX.concat(TB.CALME).some((d) => mots(d) > 4 && x.startsWith(d.split("{")[0].toLowerCase().trim() || "\u0000")))) { assert.ok(!vus.has(x), `${x} : ${vus.get(x)}, ${mois}`); vus.set(x, mois); } }
});

/* ---------------------------------------------------------------- les souvenirs longs */
test("les souvenirs longs : un par semaine au plus, courts, exacts, et jamais une baisse", () => {
  const LONG = { quoi: "ta première sortie de 100 km à vélo", mois: "septembre", a: "1 200 m à la nage", b: "1 600 m", km: "30 km à vélo" };
  assert.deepEqual(Object.keys(VOIX).sort(), Object.keys(HABITANTS).sort());
  for (const [q, v] of Object.entries(VOIX)) for (const [s, t] of Object.entries(v)) { const x = t.replace(/\{(\w+)\}/g, (_, k) => LONG[k]); assert.ok(!/undefined/.test(x) && [...x].length <= 100, `${q} ${s} : ${[...x].length} signes. ${x}`); }
  const vus = {};
  for (const p of PROFILS) {
    const dits = [];
    vivreTroisAns(p, { pas: (jour, { village, seances, etat }) => {
      const la = Object.keys(etat.progres.habitants), habitant = la[n(jour) % la.length]; // on touche une personne par visite, à tour de rôle
      const l = souvenirLong({ habitant, village, seances, complet: true, jour, dits });
      if (!l) return;
      assert.ok(!dits.length || n(jour) - n(dits.at(-1).jour) >= 7);
      if (l.situation === "mois") { const [a, b] = [...l.texte.matchAll(/([\d\s]+)\s(?:km|m)(?!\p{L})/gu)].map((m) => Number(m[1].replace(/\s/gu, ""))); assert.ok(b > a, l.texte); assert.ok(etat.progres.habitants[habitant] <= `${Number(jour.slice(0, 4)) - 1}${jour.slice(4, 7)}-01`, l.id); }
      dits.push({ ...l, jour }); vus[l.situation] = 1;
    } });
    assert.equal(new Set(dits.map((d) => d.id)).size, dits.length, `${p.id} : une phrase redite`);
  }
  assert.deepEqual(Object.keys(vus).sort(), ["habitude", "mois", "repris", "six-mois"]);
  // Quelqu'un qui court de moins en moins loin : personne ne le relève, ni en lettre, ni en phrase.
  const v = VIE.trois, seances = Array.from({ length: 180 }, (_, i) => S("running", plus(DEBUT, i * 4), { km: 14 - i / 18 }));
  for (let j = 370; j < 700; j += 3) { const e = { village: v.village, seances, complet: true, jour: plus(DEBUT, j) }; assert.notEqual(souvenirLong({ ...e, habitant: "joren" })?.situation, "mois"); assert.ok(!possibles(e).some((r) => r.situation.startsWith("mois-") || r.situation === "longue-course")); }
});

/* ---------------------------------------------------------------- l'arbre, le registre, l'accès */
test("l'arbre : douze lanternes au plus, le premier jour toujours, dans l'ordre", () => {
  for (const v of VIES) for (const jour of ["2027-01-04", "2027-02-20", "2027-12-01", v.fin]) {
    const l = souvenirs(entree(v, jour)), t = lanternes(l);
    assert.ok(t.length === Math.min(LANTERNES, l.length));
    assert.equal(t[0].jour, v.ouvert);
    assert.deepEqual(t.map((x) => x.jour), t.map((x) => x.jour).sort());
    assert.deepEqual(Object.keys(t[0]), ["jour", "titre", "branche"], "la phrase reste dans l'album");
  }
});
test("le registre : seize pages, trois événements au plus, la date d'arrivée", () => {
  const v = VIE.trois, r = registre(v.village, v.fin);
  assert.equal(r.length, 16);
  for (const h of r) { assert.ok(h.evenements.length >= 1 && h.evenements.length <= 3 && h.nom && h.metier && h.caractere, h.id); assert.match(h.depuis, /^Au village depuis le (?:1er|\d+) \p{L}+(?: \d{4})?$/u); }
  assert.equal(registre(v.village, "2027-01-20").find((h) => h.id === "tomaz").depuis, "Au village depuis le 15 janvier");
});
test("l'accès : la table de la proposition, et rien de reçu n'est repris à la résiliation", () => {
  assert.deepEqual(Object.keys(ACCES).filter((k) => ACCES[k].pour === "gratuit").sort(), ["arbre", "boite", "mot", "premierePage", "registre", "souvenirLong", "temps"]);
  assert.deepEqual(Object.keys(ACCES).filter((k) => ACCES[k].pour === "titan+").sort(), ["bilan", "film", "lettre", "page"]);
  for (const k of ["lettre", "bilan", "page"]) { assert.equal(acces(k).oui, false); assert.deepEqual(acces(k, { plus: true }), { oui: true, partage: true }); assert.deepEqual(acces(k, { garde: true }), { oui: true, partage: true }, `${k} : reste après la résiliation`); }
  assert.equal(acces("film", { garde: true }).oui, false);
  assert.throws(() => acces("vitesse"), TypeError);
  assert.equal(recoitDesLettres(), false);
  const l = souvenirs(entree(VIE.trois));
  assert.equal(accesPage(l, l[0].jour).oui, true);
  assert.equal(accesPage(l, l[5].jour).oui, false);
  // Le calcul ne connaît pas l'abonnement : la mémoire est la même pour tous.
  for (const f of ["souvenirs.mjs", "chronique.mjs", "journal.mjs", "bilan.mjs", "temps.mjs", "arbre.mjs", "longs.mjs", "choisir.mjs", "registre.mjs"]) assert.doesNotMatch(readFileSync(new URL(f, DOSSIER), "utf8"), /from "\.\/acces\.mjs"/, f);
});

test("les autres langues : la même lettre, les mêmes données, les mêmes réponses", async () => {
  for (const langue of ["en", "de"]) {
    const { default: L } = await import(`../tools/grand-jeu/memoire/langues/${langue}.mjs`);
    assert.ok(Object.keys(L.lettres).length >= 10);
    for (const [id, x] of Object.entries(L.lettres)) {
      const l = LETTRE[id], [texte, choix = {}] = [x].flat(), ou = `${langue} ${id}`, mots = (t) => t.split(/\s+/).length;
      assert.ok(l, ou);
      assert.deepEqual(trous(texte).sort(), trous(l.texte).sort(), ou);
      assert.deepEqual(Object.keys(choix), l.choix.map((c) => c.id), ou);
      for (const [reponse, souvenir] of Object.values(choix)) assert.ok(reponse.length <= 26 && souvenir.length <= 100, `${ou} : ${souvenir.length}`);
      assert.ok(mots(texte) <= mots(l.texte) * 1.3 + 4 && mots(texte) >= mots(l.texte) * 0.65, `${ou} : ${mots(texte)} mots contre ${mots(l.texte)}`);
      assert.doesNotMatch([texte, ...Object.values(choix).flat()].join(" "), /['"–—]|\.\.\./u, ou);
    }
  }
});

test("la page de lecture et les tableaux sont à jour", () => {
  assert.equal(readFileSync(new URL("resultats.md", DOSSIER), "utf8"), tableaux(VIES), "node tools/grand-jeu/memoire/simulation.mjs --ecrire");
  assert.equal(readFileSync(new URL("LETTRES.md", DOSSIER), "utf8"), page(), "node tools/grand-jeu/memoire/lecture.mjs");
});
