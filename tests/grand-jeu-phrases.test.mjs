// Le grand jeu, préparation : ce que disent les habitants quand on les touche (tools/grand-jeu/phrases). Aucun écran ne le lit encore.
// L'essai qui compte : « chaque phrase dit vrai ». Il relit les séances brutes sans passer par faits.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { BANNIES, phrasesLongues } from "../tools/ecriture.mjs";
import { phrase, possibles, remplir, MEMOIRE } from "../tools/grand-jeu/phrases/choisir.mjs";
import { faits, numero, RECUL } from "../tools/grand-jeu/phrases/faits.mjs";
import { seanceDeTitan } from "../tools/grand-jeu/phrases/depuis-titan.mjs";
import { SITUATIONS, SITUATION } from "../tools/grand-jeu/phrases/situations.mjs";
import { GENRE_DE, genreDe, familleDe } from "../tools/grand-jeu/phrases/sports.mjs";
import { VOIX, COMMUN } from "../tools/grand-jeu/phrases/voix/index.mjs";
import { page, toutes, EXEMPLE } from "../tools/grand-jeu/phrases/lecture.mjs";

const require = createRequire(import.meta.url);
require("../js/core/format.js");
const Training = require("../js/training-store.js");
require("../js/core/effort.js");
require("../js/core/sports-catalog.js");
require("../js/core/sports.js");
require("../js/sport-insights.js");
require("../js/core/progress.js");
const Progression = require("../js/core/progression.js");
globalThis.TitanSports.ensure();

const DOSSIER = new URL("../tools/grand-jeu/phrases/", import.meta.url), HABITANTS = Object.keys(VOIX);
const TOUTES = toutes(), JOUR = "2026-12-30"; // un mercredi
const cle = (n) => new Date(n * 86400000).toISOString().slice(0, 10), ilYA = (n) => cle(numero(JOUR) - n);
let numeroter = 0;
/** Une séance du journal, `n` jours avant JOUR. L'heure est celle de Paris, en hiver. */
const log = (sport, n, { h = 17, ...x } = {}) => {
  const unit = x.unit || (x.metres ? "m" : x.km ? "km" : "min"), { km, metres, minutes, ...details } = x;
  delete details.unit;
  return { id: `s${++numeroter}`, sport, unit, val: km ?? metres ?? minutes ?? 0, date: `${ilYA(n)}T${String(h).padStart(2, "0")}:00:00Z`, details: { timezone: "Europe/Paris", duration: minutes, ...details } };
};
const entree = (logs, x = {}) => { const s = logs.map(seanceDeTitan).filter(Boolean); return { derniere: s[0] || null, historique: s.slice(1), complet: true, jour: JOUR, ...x }; };
const situations = (logs, x) => { const f = faits(entree(logs, x)); return SITUATIONS.filter((s) => s.vraie(f)).map((s) => s.id); };
/** Dix sorties, une par semaine, à partir d'il y a `des` jours. */
const passe = (sport, x, des = 10, combien = 10) => Array.from({ length: combien }, (_, i) => log(sport, des + i * 7, x));

test("les phrases : une ou deux phrases courtes, 90 signes au plus, sans doublon, sans trou inconnu", () => {
  const long = { ...EXEMPLE, km: "142,5", metres: "10 500", denivele: "1 250", minutes: "15", duree: "10 h 45", heure: "21 h 45" }, vues = new Map();
  for (const p of TOUTES) {
    const t = remplir(p.modele, long), ou = `${p.habitant}, ${p.situation} : ${t}`;
    assert.ok([...t].length <= 90, `${[...t].length} signes. ${ou}`);
    assert.doesNotMatch(t, /undefined|NaN|\bnull\b|[{}]/, ou);
    assert.deepEqual(phrasesLongues(t), [], `plus de douze mots. ${ou}`);
    const morceaux = t.replace(/«[^»]*»/g, "X").split(/(?<=[.!?])\s+/).map((m) => m.split(/\s+/).filter((mot) => /[\p{L}\d]/u.test(mot)).length);
    assert.ok(morceaux.length <= 3 && morceaux.filter((n) => n > 2).length <= 2, `plus de deux phrases. ${ou}`);
    assert.match(t, /[.!?»]$/, ou);
    assert.doesNotMatch(t, /['"]|\.\.\.|\s-\s|—|–/, `ponctuation. ${ou}`);
    assert.ok(!vues.has(p.modele), `deux fois : ${ou}`);
    vues.set(p.modele, 1);
  }
});

test("les phrases : rien qui culpabilise, pousse, compare, soigne ou vende, et aucun genre pour la personne qui joue", () => {
  /** Le motif doit commencer un mot : « kilo » sans « kilomètre », « lent » sans « lentement » se règlent dans le motif. */
  const mots = (m) => new RegExp(`(?<!\\p{L})(?:${m.source})`, "iu");
  const INTERDITS = [
    ["pousse", /tu (?:devrais|dois|peux mieux)|il faut que tu|prochaine fois|la prochaine|encore une séance|continue|n’abandonne|allez(?!\p{L})|objectif|demain/i],
    ["reproche", /enfin te|où étais|longtemps|absen|manqu|oubli[ée] de|paresse|flemme|seulement|dommage|tu n’as (?:pas|rien)/i],
    ["mesure en moins bien", /lente?(?!\p{L})|moins (?:bien|vite|loin|bon)|petite séance|mauvais(?:e)? séance/i],
    ["corps, santé", /poids (?:de forme|corporel)|kilos?(?!\p{L})|calori|maigri|gross(?:e|ir)(?!\p{L})|muscl|jambe|mollet|ventre|cœur|souffl|transpir|sueur|fatigu|courbatur|bless|douleur|malade|santé|guéri|en forme(?! de |\p{L})|corps/i],
    ["nourriture à gagner", /mérit|gagn[ée]e? (?:ton|ta|le|la) |récompense|régime/i],
    ["comparaison", /que les autres|que tout le monde|que moi|meilleur que|classement|champion/i],
    ["vente", /abonn|premium|payer|euros?(?!\p{L})|boutique/i],
    ["mot creux ou à double sens", /incroyable|fantastique|exceptionnel|miches?(?!\p{L})|mes noix|inspir|magie|destin/i],
  ];
  // Relus un par un : le nom d'une poutre, la botte de Gil, le nez de Joren, la truite, l'odeur du pain.
  const PERMIS = ["je l’apprends seulement", "mettre plus longtemps à dire non", "La grosse poutre", "ma plus grosse prise c’était une botte", "Je souffle l’odeur"];
  for (const p of TOUTES) {
    const t = remplir(p.modele, EXEMPLE), ou = `${p.habitant}, ${p.situation} : ${t}`;
    for (const [nom, motif] of INTERDITS) assert.ok(!mots(motif).test(t) || PERMIS.some((x) => t.includes(x)), `${nom}. ${ou}`);
    for (const [nom, motif] of BANNIES) { motif.lastIndex = 0; assert.ok(!motif.test(t), `${nom}. ${ou}`); }
    // « tu es allé », « je t'ai vu » : la personne aurait un genre.
    assert.doesNotMatch(t, /tu (?:es|étais|t’es|t’étais) (?:\p{L}+ment )?(?:\p{L}+(?:é|i|u|is|it)e?|prêt|seul|fort|content)(?!\p{L})/iu, `genre. ${ou}`);
    assert.doesNotMatch(t, /(?<!\p{L})t’(?:ai|a|ont|avais|avait|aurais|aurait) (?:pas |bien |déjà )?(?:vu|entendu|reconnu|croisé|remarqué|suivi|attendu)(?!\p{L})/iu, `genre. ${ou}`);
    assert.doesNotMatch(t, /(?<!\p{L})(?:tous|toutes) (?:les )?deux(?!\p{L})|(?<!\p{L})(?:champion|gagnant|coureu[rs]|nageu[rs]|sporti[fv])/iu, `genre. ${ou}`);
    if (p.habitant === "sacha") assert.doesNotMatch(t, /je (?:suis|me suis) \p{L}+(?:é|i|u)e?(?!\p{L})/iu, `Sacha n’a pas de genre. ${ou}`);
    if (p.habitant === "isaure") assert.doesNotMatch(t, /bravo|il faut|!/i, `Isaure. ${ou}`);
    // Un habitant peut ne pas être encore là : aucune phrase n'en nomme un autre.
    for (const v of Object.values(VOIX)) if (t.includes(v.nom)) assert.equal(v.id, p.habitant, ou);
  }
});

test("les situations : au moins cinquante, quatre voix chacune, et tout le monde a plusieurs phrases pour les plus fréquentes", () => {
  assert.ok(SITUATIONS.length >= 50);
  assert.equal(new Set(SITUATIONS.map((s) => s.id)).size, SITUATIONS.length);
  for (const s of SITUATIONS) assert.ok(HABITANTS.filter((h) => VOIX[h].phrases[s.id]?.length).length >= 4, `${s.id} a moins de quatre voix`);
  for (const id of ["course", "marche", "velo", "muscu", "ordinaire", "semaine-2", "calme"]) for (const h of HABITANTS) assert.ok(VOIX[h].phrases[id]?.length >= 2, `${h}, ${id}`);
  for (const id of ["aucune", "absence", "retour", "premiere", "allure-mieux", "lendemain"]) for (const h of HABITANTS) assert.ok(VOIX[h].phrases[id]?.length >= 1, `${h}, ${id}`);
  for (const v of [...Object.values(VOIX), COMMUN]) for (const id of Object.keys(v.phrases)) assert.ok(SITUATION[id], `${v.id} : situation inconnue, ${id}`);
});

test("un habitant s'ajoute par un fichier et une ligne ; sans voix à lui, il parle déjà", () => {
  const fichiers = readdirSync(new URL("voix/", DOSSIER)).filter((f) => f !== "index.mjs").map((f) => f.replace(".mjs", ""));
  assert.deepEqual(fichiers.sort(), [...HABITANTS, "commun"].sort());
  const logs = [log("running", 1, { km: 8, minutes: 45 })];
  assert.match(phrase({ habitant: "guetteur", ...entree(logs) }).id, /^commun\//);
  const guetteur = { id: "guetteur", nom: "Le guetteur", phrases: { course: ["Je guette, et je n’ai que cette phrase."] } }, voix = { ...VOIX, guetteur }, dites = [];
  for (let i = 0; i < 12; i++) { const p = phrase({ habitant: "guetteur", ...entree(logs), voix, dites }); assert.notEqual(p.id, dites.at(-1)); dites.push(p.id); }
  assert.ok(dites.some((id) => id.startsWith("guetteur/")) && dites.some((id) => id.startsWith("commun/")));
});

test("les sports rangés ici existent dans le catalogue, une seule fois", () => {
  const connus = new Set(globalThis.TITAN_SPORTS_SNAPSHOT.map((s) => s[0]));
  assert.deepEqual(Object.keys(GENRE_DE).filter((id) => !connus.has(id)), []);
  for (const p of globalThis.TitanSports.POPULAR) assert.notEqual(genreDe(p), "autre", `${p} est un sport courant`);
});

test("même entrée, même phrase ; l'entrée n'est pas modifiée ; jamais deux fois la même à la suite", () => {
  const geler = (o) => { if (o && typeof o === "object") { Object.values(o).forEach(geler); Object.freeze(o); } return o; };
  const cas = [[], [log("running", 0, { km: 10, minutes: 55 })], [log("chessboxing", 0, { minutes: 30 })], [log("yoga", 1, { minutes: 60 }), log("yoga", 9, { minutes: 60 })], [log("cycling", 40, { km: 30, minutes: 90 })]];
  for (const logs of cas) for (const complet of [true, false]) for (const habitant of [...HABITANTS, "aubergiste"]) {
    const e = geler({ habitant, ...entree(logs, { complet }) });
    assert.deepEqual(phrase(e), phrase(e));
    const dites = [];
    for (let i = 0; i < 60; i++) { const p = phrase({ ...e, dites: [...dites] }); assert.notEqual(p.id, dites.at(-1), `${habitant} se répète`); dites.push(p.id); }
  }
});

test("rien n'est lu ni appelé : ni horloge, ni hasard, ni stockage, ni réseau", () => {
  for (const f of ["choisir.mjs", "faits.mjs", "situations.mjs", "sports.mjs", "depuis-titan.mjs"]) {
    const code = readFileSync(new URL(f, DOSSIER), "utf8").replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*$/gm, "");
    assert.doesNotMatch(code, /Date\.now|new Date\(\)|Math\.random|fetch|localStorage|sessionStorage|indexedDB|XMLHttp|process\.|document|window|import\s*\(|from "(?!\.)/, f);
  }
});

test("l'exemple du propriétaire : on admire l'allure de la semaine dernière, quand c'est vrai", () => {
  const vite = [log("running", 7, { km: 10, minutes: 50 }), ...passe("running", { km: 10, minutes: 56 }, 14)];
  for (const habitant of HABITANTS) {
    const f = faits(entree(vite)), p = possibles(habitant, f).filter((x) => x.situation === "allure-mieux");
    assert.ok(p.length, `${habitant} n'admire pas`);
  }
  const textes = HABITANTS.flatMap((h) => possibles(h, faits(entree(vite))).filter((x) => x.situation === "allure-mieux").map((x) => remplir(x.modele, faits(entree(vite)))));
  assert.ok(textes.some((t) => t.startsWith("Impressionnante, ton allure de la semaine dernière")));
  assert.ok(textes.filter((t) => t.includes("semaine dernière")).length >= 6);
  // La même séance, moins rapide, ou sans durée, ou d'une tout autre distance : plus un mot sur l'allure.
  for (const s of [{ km: 10, minutes: 60 }, { km: 10 }, { km: 4, minutes: 18 }]) assert.ok(!situations([log("running", 7, s), ...passe("running", { km: 10, minutes: 56 }, 14)]).some((id) => /allure-(mieux|record)/.test(id)), JSON.stringify(s));
  // À vélo ou sur tapis, ce n'est pas la même allure.
  assert.ok(!situations([log("treadmill", 7, { km: 10, minutes: 50 }), ...passe("running", { km: 10, minutes: 56 }, 14)]).includes("allure-mieux"));
});

test("« la semaine dernière » : du lundi au dimanche d'avant, rien d'autre", () => {
  const quand = (n, jour = JOUR) => faits({ ...entree([log("running", n, { km: 5, minutes: 30 })]), jour }).quand;
  assert.equal(quand(0), "aujourd’hui"); // mercredi
  assert.equal(quand(1), "hier");
  assert.equal(quand(2), "lundi");
  assert.equal(quand(3), "dimanche"); // moins de sept jours : on dit le jour
  assert.equal(quand(6), "jeudi");
  assert.equal(quand(7), "la semaine dernière");
  assert.equal(quand(9), "la semaine dernière"); // lundi d'avant
  assert.equal(quand(10), null); // encore un dimanche, mais celui d'il y a deux semaines
});

test("l'heure ne se dit que si une montre ou le GPS l'a donnée", () => {
  const nuit = { km: 8, minutes: 45, h: 3 }; // 4 h à Paris
  assert.ok(!situations([log("running", 1, nuit)]).includes("tot"));
  for (const zoneSource of ["device", "chosen"]) assert.ok(!situations([log("running", 1, { ...nuit, zoneSource })]).includes("tot"));
  assert.ok(situations([log("running", 1, { ...nuit, zoneSource: "track" })]).includes("tot"));
  assert.ok(situations([log("running", 1, { ...nuit, h: 21, gps: { client: "web" } })]).includes("tard"));
});

test("« premier », « jamais », « ta plus longue » : tout l'historique, du recul, et aucune mesure qui manque", () => {
  const avant = passe("running", { km: 6, minutes: 36 }), dix = log("running", 1, { km: 10.2, minutes: 60 }), a = (logs, x) => situations(logs, x).filter((id) => /^premier-10$|^longue-course$/.test(id));
  assert.deepEqual(a([dix, ...avant]), ["premier-10", "longue-course"]);
  assert.deepEqual(a([dix, ...avant], { complet: false }), [], "historique coupé");
  assert.deepEqual(a([dix, ...avant.slice(0, RECUL.seances - 1)]), [], "arrivée récente dans TITAN");
  assert.deepEqual(a([dix, ...avant, log("running", 90, { minutes: 80 })]), [], "une course sans distance était peut-être plus longue");
  assert.deepEqual(a([dix, ...avant, log("trail", 90, { km: 18, minutes: 130 })]), [], "un trail est aussi une course");
  assert.deepEqual(a([dix, ...avant, log("triathlon", 90, { km: 50, minutes: 150 })]), [], "on court aussi pendant un triathlon");
  assert.deepEqual(a([dix, ...avant, { ...log("running", 90, { km: 12, minutes: 70 }), status: "pending_review" }]), [], "une séance en vérification compte comme un doute");
  assert.deepEqual(a([dix, ...avant, { ...log("running", 90, { km: 30, minutes: 170 }), archived_at: "2026-10-01" }]), ["premier-10", "longue-course"], "une séance effacée n’existe plus");
  assert.ok(situations([log("swimming", 1, { metres: 800, minutes: 25 }), ...avant]).includes("premier-nage"));
  assert.ok(!situations([log("swimming", 1, { metres: 800, minutes: 25 }), ...avant], { complet: false }).includes("premier-nage"));
});

test("une longue absence reçoit un accueil, et rien d'autre ; une séance refusée n'est pas commentée", () => {
  assert.deepEqual(situations([log("running", 14, { km: 10, minutes: 50 }), ...passe("running", { km: 5, minutes: 30 }, 20)]), ["absence", "calme"]);
  const f = faits(entree([{ ...log("running", 0, { km: 40, minutes: 90 }), is_suspicious: true }, log("yoga", 3, { minutes: 30 })]));
  assert.equal(f.seance.sport, "yoga");
  assert.equal(f.total, null);
  assert.deepEqual(situations([], { complet: false }), ["calme"], "un journal pas encore chargé n’est pas un journal vide");
});

test("le jour d'une séance est celui de TitanTraining, quel que soit le fuseau", () => {
  for (const timezone of ["Europe/Paris", "America/Martinique", "Pacific/Auckland", "Nulle/Part", undefined]) for (let h = 0; h < 24; h++) {
    const l = log("running", 3, { h, km: 5, minutes: 30, timezone });
    assert.equal(seanceDeTitan(l).jour, Training.dayOf(l), `${timezone} ${h} h`);
  }
});

/* ---------- Chaque phrase dit vrai ---------- */
/** Un tirage qui se rejoue. */
function tirage(graine) { let a = graine >>> 0; const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return { r, un: (xs) => xs[Math.floor(r() * xs.length)], entre: (x, y) => x + r() * (y - x), oui: (p) => r() < p }; }
const ALLURE = { running: 5.6, trail: 7.5, treadmill: 5.8, walking: 11.5, hiking: 14, cycling: 2.6, cycling_indoor: 2.2 };
function journal(t) {
  const sports = t.un([["running"], ["running", "trail", "treadmill"], ["cycling", "cycling_indoor", "running"], ["walking", "hiking", "yoga"], ["swimming", "muscu_gym", "running"], ["muscu_gym", "bodyweight", "crossfit"], ["tennis", "yoga", "stretching", "football"], ["triathlon", "running", "cycling", "swimming"], ["climbing_route", "boxing", "alpine_skiing", "autre_sport"]]);
  const combien = t.un([0, 1, 2, 3, 9, 10, 14, 30, 50, 100]), rythme = t.un([1, 2, 3, 5]), base = t.un([4, 5, 9, 10, 12, 20]), logs = [];
  let n = t.un([0, 0, 1, 1, 2, 3, 5, 7, 9, 12, 13, 14, 40]);
  for (let i = 0; i < combien; i++) {
    const sport = t.un(sports), x = { h: Math.floor(t.entre(0, 23)) }, dernier = i === 0;
    if (ALLURE[sport]) {
      const km = Math.round(base * (sport.startsWith("cycling") ? 4 : 1) * (dernier && t.oui(0.4) ? t.entre(1.05, 2.6) : t.entre(0.85, 1.15)) * 10) / 10;
      x.km = t.oui(0.1) ? Math.round(km) : km;
      if (!t.oui(0.04)) x.minutes = Math.round(x.km * ALLURE[sport] * (dernier && t.oui(0.5) ? t.entre(0.85, 0.97) : t.entre(0.95, 1.05)) * 10) / 10;
      if (t.oui(0.7)) x.elevation = Math.round(x.km * t.un([1, 4, 12, 40, 80]));
      if (t.oui(0.15)) x.extras = { surface: t.un(["Route", "Piste", "Chemin"]) };
    } else if (sport === "swimming") Object.assign(x, { metres: Math.round(base * 80 * (dernier ? t.entre(0.8, 1.9) : t.entre(0.9, 1.1)) / 25) * 25 }, { minutes: Math.round(base * 1.9) });
    else if (sport === "triathlon") Object.assign(x, { km: 25, minutes: 95 });
    else x.minutes = t.un([10, 14, 30, 45, 60, 60, 90, 120, 190]);
    if (["muscu_gym", "bodyweight", "crossfit"].includes(sport) && t.oui(0.9)) x.exercises = [{ name: "Squat", setRows: Array.from({ length: 3 }, () => ({ reps: 8, weight: sport === "muscu_gym" ? Math.round(t.entre(40, dernier ? 90 : 60)) : 0 })) }];
    if (t.oui(0.4)) x.zoneSource = t.un(["file", "track", "device"]);
    if (t.oui(0.1)) x.together = "commune";
    const l = log(sport, n, x);
    if (t.oui(0.02)) l.status = "pending_review";
    if (!l.details.duration) delete l.details.duration;
    logs.push(l);
    n += dernier && t.oui(0.15) ? t.un([14, 20, 50]) : t.oui(0.1) ? 0 : Math.ceil(t.r() * rythme);
  }
  return logs;
}

const deja = new WeakMap(); // la sélection de TITAN est lente : une fois par séance
const selection = (l, logs) => deja.get(l) || (deja.set(l, Progression.comparables(l, logs).retained.map((x) => x.log)), deja.get(l));
/** Ce que la phrase affirme, relu dans les séances brutes. Chaque règle : un motif, puis de quoi le démentir. */
function dementir(texte, situation, { logs, donnees = logs, complet, l }) {
  const n = (x) => numero(Training.dayOf(x)), auj = numero(JOUR), lundi = auj - 2, sain = (x) => !x.status, km = (x) => (x.unit === "km" ? x.val : null), min = (x) => x.details.duration || null;
  const avant = logs.filter((x) => x !== l && Date.parse(x.date) <= Date.parse(l?.date)), famille = (x) => familleDe(x.sport), freres = avant.filter((x) => famille(x) === famille(l)), nombre = (t) => Number(t.replace(/\s/g, "").replace(",", "."));
  const faux = [], exige = (vrai, quoi) => { if (!vrai) faux.push(quoi); }, dit = (motif) => texte.match(motif);
  if (dit(/semaine dernière/)) exige(n(l) >= lundi - 7 && n(l) < lundi && auj - n(l) >= 7, "la semaine dernière");
  if (dit(/(?<!\p{L})hier(?!\p{L})/u) && !dit(/farine d’hier/)) exige(n(l) === auj - 1, "hier");
  if (dit(/(?:séance|allure|vitesse|couru|roulé|marché|nagé|courir)[^.!?]* d?’?aujourd’hui/)) exige(n(l) === auj, "aujourd’hui");
  if (dit(/cette semaine|(?:première|deuxième)[^.]* de la semaine|semaine a sa première/i)) {
    const semaine = logs.filter((x) => n(x) >= lundi && n(x) <= auj).length;
    exige(n(l) >= lundi, "cette semaine");
    exige(semaine === ({ "semaine-1": 1, "semaine-2": 2, "semaine-3": 3 }[situation] ?? semaine), `compte de la semaine : ${semaine}`);
  }
  if (situation === "semaine-pleine") exige(logs.filter((x) => n(x) >= lundi).length >= 5, "cinq dans la semaine");
  if (/^cap|^premiere$|^deuxieme$/.test(situation)) exige(complet && logs.length === { premiere: 1, deuxieme: 2, cap10: 10, cap50: 50, cap100: 100 }[situation], "le compte");
  if (/^allure-(?:mieux|record|egale)$|^velo-vite$|^nage-vite$/.test(situation)) {
    // La sélection de TITAN (js/core/progression.js), puis la médiane. « D'habitude » : dans les séances fournies. Aucune comparaison avec un autre sport ou une autre distance.
    const pareil = (x) => (x.details.extras?.surface || "") === (l.details.extras?.surface || "");
    const gardees = selection(l, donnees).filter((x) => pareil(x) && n(l) - n(x) <= 180).slice(0, 12), a = (x) => min(x) / x.val, s = gardees.map(a).sort((x, y) => x - y);
    const milieu = s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
    exige(s.length >= 3 && gardees.every((x) => x.sport === l.sport && Math.abs(x.val - l.val) / Math.max(x.val, l.val) <= 0.25), "comparables");
    if (situation === "allure-egale") exige(Math.abs(1 - a(l) / milieu) < 0.02, "même allure"); else exige(a(l) <= milieu * 0.98 + 1e-9, "plus vite");
    if (situation === "allure-record") exige(complet && freres.filter((x) => Math.abs(x.val - l.val) / Math.max(x.val, l.val) <= 0.25).every((x) => min(x) && a(x) > a(l)), "record d’allure");
  }
  if (/^longue-(?!duree)/.test(situation)) exige(complet && freres.length >= 8 && freres.every((x) => x.val > 0 && x.val < l.val) && !avant.some((x) => x.sport === "triathlon"), "la plus longue");
  if (situation === "longue-duree") exige(complet && avant.filter((x) => x.sport === l.sport).every((x) => min(x) && min(x) < min(l)), "la plus longue séance");
  const lourd = (x) => Math.max(0, ...(x.details.exercises || []).flatMap((e) => e.setRows.map((r) => r.weight)));
  if (situation === "charge-record") exige(complet && avant.every((x) => lourd(x) < lourd(l)) && avant.filter((x) => x.sport === "muscu_gym").every((x) => lourd(x) > 0), "jamais aussi lourd");
  if (situation === "denivele-record") exige(complet && avant.filter((x) => ["running", "trail", "cycling", "walking", "hiking"].includes(x.sport)).every((x) => x.details.elevation < l.details.elevation), "jamais autant de montée");
  const premier = { "premier-5": 5, "premier-10": 10, "premier-semi": 21, "premier-marathon": 42, "velo-50": 50, "velo-100": 100, "nage-1000": 1000 }[situation];
  if (premier) exige(complet && l.val >= premier && freres.length >= 8 && freres.every((x) => x.val < premier), "le premier à cette distance");
  else if (/^premier-/.test(situation)) exige(complet && avant.length > 0 && !freres.length, "un sport nouveau");
  if (dit(/\d\skm(?!\p{L})/u) && !premier) exige(Math.abs(nombre(dit(/(\d[\d\s,]*)\skm/)[1]) - km(l)) < 0.051, "les kilomètres");
  if (dit(/\d\sm de montée/)) exige(nombre(dit(/(\d[\d\s]*)\sm de/)[1]) === l.details.elevation, "la montée");
  if (dit(/^(\d+) minutes/)) exige(Math.abs(nombre(dit(/^(\d+)/)[1]) - min(l)) <= 0.5, "les minutes");
  if (/^(?:longue|tres-longue)$/.test(situation)) {
    const m = dit(/(\d+)\sh(?:\s(\d+))?/);
    exige(Math.round(min(l)) >= (situation === "longue" ? 90 : 180) && (!m || Number(m[1]) * 60 + Number(m[2] || 0) === Math.round(min(l))), "la durée");
  }
  if (/^(?:tot|tard)$/.test(situation)) {
    const h = dit(/(\d+)\sh/)?.[1], vraie = Number(new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }).format(new Date(l.date)).replace(/\D/g, ""));
    exige((h === undefined || Number(h) === vraie) && ["file", "track"].includes(l.details.zoneSource) && (situation === "tot" ? vraie >= 4 && vraie < 7 : vraie >= 21), "l’heure");
  }
  if (dit(/(?:un|le|^) ?(lundi|samedi|dimanche)/i) && ["lundi", "samedi", "dimanche"].includes(situation)) exige(new Date(`${Training.dayOf(l)}T12:00:00Z`).getUTCDay() === { lundi: 1, samedi: 6, dimanche: 0 }[situation], "le jour");
  if (situation === "heure-pile") exige(min(l) === 60, "une heure");
  if (situation === "compte-rond") exige(km(l) % 5 === 0, "tout rond");
  if (situation === "deux-jours") exige(avant.some((x) => n(x) === n(l) - 1), "deux jours de suite");
  if (situation === "deux-fois") exige(avant.some((x) => n(x) === n(l)), "deux dans la journée");
  if (situation === "retour") exige(n(l) - Math.max(...avant.map(n)) >= 14, "une pause");
  if (situation === "regularite") for (let k = 0; k < 4; k++) exige(logs.some((x) => sain(x) && n(x) >= lundi - 7 * k && n(x) < lundi - 7 * k + 7), "semaines de suite");
  if (situation === "plusieurs-sports") exige(new Set(logs.filter((x) => n(x) >= lundi).map((x) => x.sport)).size >= 2, "plusieurs sports");
  if (situation === "ensemble") exige(l.details.together, "à plusieurs");
  if (dit(/(?<!\p{L})(?:couru|cours)(?!\p{L})/u) && !["aucune", "calme"].includes(situation)) exige(["running", "trail", "treadmill"].includes(l.sport), "couru");
  if (dit(/marché|marche !|une marche/i)) exige(["walking", "hiking"].includes(l.sport), "marché");
  if (dit(/tu as roulé|du vélo|à vélo/i)) exige(["cycling", "cycling_indoor"].includes(l.sport), "roulé");
  if (dit(/tu as nagé|tu nages/i)) exige(["swimming", "open_water_swimming"].includes(l.sport), "nagé");
  if (dit(/de la muscu/i)) exige(l.sport === "muscu_gym", "muscu");
  if (dit(/yoga/i)) exige(l.sport === "yoga", "yoga");
  if (dit(/tu soulèves|tu as soulevé|c’était lourd/i)) exige(lourd(l) > 0, "des charges");
  if (situation === "corps") exige(!lourd(l), "sans matériel");
  return faux;
}

const JOURNAUX = Number(process.env.JOURNAUX) || 2000;
test("chaque phrase dit vrai, pour des milliers de journaux tirés au sort et tous les habitants", () => {
  const vues = new Set(), relues = new Set();
  for (let graine = 1; graine <= JOURNAUX; graine++) {
    const t = tirage(graine), logs = journal(t), complet = t.oui(0.8), donnees = complet ? logs : logs.slice(0, Math.ceil(logs.length / 2));
    const e = entree(donnees, { complet }), f = faits(e), l = f.seance && logs.find((x) => x.id === f.seance.id);
    for (const h of [...HABITANTS, "commun"]) for (const p of possibles(h, f, { ...VOIX, commun: COMMUN })) {
      const texte = remplir(p.modele, f), cleP = `${p.id}|${texte}`;
      vues.add(p.id);
      relues.add(p.situation);
      if (p.situation === "aucune") { assert.ok(complet && !logs.length); continue; }
      if (p.situation === "absence") { assert.ok(numero(JOUR) - numero(Training.dayOf(l)) >= 14); assert.doesNotMatch(texte, /\d|(?<!\p{L})(?:jours|semaines?|mois|séances?|depuis)(?!\p{L})/u, `l’accueil ne compte rien : ${texte}`); continue; }
      if (p.situation === "calme") { assert.ok(!l || numero(Training.dayOf(l)) !== numero(JOUR), texte); continue; }
      const faux = dementir(texte, p.situation, { logs, donnees, complet, l }), nomme = /\{(?:quand|deQuand)\}/.test(p.modele) && ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"].indexOf(f.quand);
      if (typeof nomme === "number" && nomme >= 0) { const age = numero(JOUR) - numero(Training.dayOf(l)); assert.ok(age >= 2 && age <= 6 && new Date(`${Training.dayOf(l)}T12:00:00Z`).getUTCDay() === nomme, texte); }
      assert.deepEqual(faux, [], `graine ${graine}, ${cleP}`);
    }
  }
  // Le tirage n'atteint pas tout : les situations de ces listes sont relues plus bas, une par une.
  const absentes = SITUATIONS.map((s) => s.id).filter((id) => !relues.has(id));
  for (const id of absentes) assert.ok(CAS[id], `aucun essai n’atteint « ${id} »`);
  assert.ok(vues.size > 450, `${vues.size} phrases relues`);
});

/** Un cas par situation que le tirage n'atteint pas toujours. */
const CAS = {
  "denivele-record": () => [log("trail", 1, { km: 14, minutes: 110, elevation: 620 }), ...passe("trail", { km: 12, minutes: 90, elevation: 300 })],
  "premier-marathon": () => [log("running", 1, { km: 42.3, minutes: 255 }), ...passe("running", { km: 15, minutes: 90 })],
  "premier-semi": () => [log("running", 1, { km: 21.2, minutes: 125 }), ...passe("running", { km: 12, minutes: 70 })],
  "velo-50": () => [log("cycling", 1, { km: 52, minutes: 130 }), ...passe("cycling", { km: 30, minutes: 78 })],
  "velo-100": () => [log("cycling", 1, { km: 101, minutes: 260 }), ...passe("cycling", { km: 60, minutes: 155 })],
  "nage-1000": () => [log("swimming", 1, { metres: 1000, minutes: 26 }), ...passe("swimming", { metres: 600, minutes: 16 })],
  "nage-vite": () => [log("swimming", 1, { metres: 1000, minutes: 22 }), ...passe("swimming", { metres: 1000, minutes: 25 })],
  "grand-denivele": () => [log("trail", 1, { km: 20, minutes: 170, elevation: 1250 })],
  "premier-grimpe": () => [log("bouldering", 1, { minutes: 70 }), log("running", 9, { km: 5, minutes: 30 })],
  "retour-sport": () => [log("yoga", 1, { minutes: 40 }), ...passe("running", { km: 5, minutes: 30 }, 5, 8), log("yoga", 60, { minutes: 40 })],
  danse: () => [log("salsa", 1, { minutes: 60 })], bateau: () => [log("kayak", 1, { km: 6, minutes: 70 })], rameur: () => [log("rowing_machine", 1, { minutes: 20 })],
  glisse: () => [log("roller", 1, { km: 9, minutes: 50 })], precision: () => [log("petanque", 1, { minutes: 80 })], cheval: () => [log("equestrian", 1, { minutes: 60 })],
  "eau-libre": () => [log("open_water_swimming", 1, { metres: 900, minutes: 25 })], raquette: () => [log("padel", 1, { minutes: 70 })], rando: () => [log("hiking", 1, { km: 9, minutes: 150 })],
  tapis: () => [log("treadmill", 1, { km: 5, minutes: 30 })], "velo-salle": () => [log("cycling_indoor", 1, { km: 20, minutes: 40 })], cardio: () => [log("hiit", 1, { minutes: 25 })],
};
test("les situations rares sont atteintes, et quatre habitants au moins y ont une phrase possible", () => {
  for (const [id, faire] of Object.entries(CAS)) {
    const logs = faire(), f = faits(entree(logs)), dites = HABITANTS.map((h) => possibles(h, f).filter((p) => p.situation === id)).filter((p) => p.length);
    assert.ok(SITUATION[id].vraie(f), `${id} n’est pas atteinte`);
    assert.ok(dites.length >= 4, id);
    for (const p of dites.flat()) assert.deepEqual(dementir(remplir(p.modele, f), id, { logs, complet: true, l: logs[0] }), [], remplir(p.modele, f));
  }
});

test("deux voisins ne commentent pas le même exploit à la suite ; le plus rare passe d'abord", () => {
  const logs = [log("running", 0, { km: 10.2, minutes: 52 }), ...passe("running", { km: 9, minutes: 52 })];
  const un = phrase({ habitant: "joren", ...entree(logs) }), deux = phrase({ habitant: "isaure", ...entree(logs), dites: [un.id] });
  assert.equal(SITUATION[un.situation].rang, 1);
  assert.notEqual(deux.situation, un.situation);
});

test("une seule mémoire pour le village : ni « la semaine dernière », ni le même chiffre, ni la même phrase deux fois de suite", () => {
  const modeles = new Map([...HABITANTS, "commun"].map((h) => [h, 0]));
  let touches = 0, rares = 0, permises = 0;
  for (let graine = 1; graine <= 250; graine++) {
    const t = tirage(graine), logs = journal(t);
    if (!logs.length) continue;
    const e = entree(logs, { complet: t.oui(0.8) }), dites = [], f = faits(e);
    let avant = "", rareIlYA = Infinity;
    for (let i = 0; i < 80; i++) {
      const habitant = t.un([...HABITANTS, "inconnu"]), p = phrase({ habitant, ...e, dites: [...dites] }), ou = `graine ${graine} : ${avant} / ${p.texte}`;
      assert.notEqual(p.id, dites.at(-1), ou);
      assert.ok(!(avant.includes("la semaine dernière") && p.texte.includes("la semaine dernière")), ou);
      const chiffres = (x) => [f.km && `${f.km} km`, f.metres && `${f.metres} m`, f.denivele && `${f.denivele} m de`, f.duree, f.heure].filter(Boolean).filter((c) => new RegExp(`(?<!\\d)${c.replace(/\s/g, "\\s")}(?!\\d)`).test(x));
      assert.deepEqual(chiffres(avant).filter((c) => chiffres(p.texte).includes(c)), [], ou);
      const rare = SITUATION[p.situation].rare;
      if (rare) { assert.ok(rareIlYA >= MEMOIRE, `deux réactions rares trop proches. ${ou}`); rareIlYA = 0; rares++; } else rareIlYA++;
      if (SITUATIONS.some((x) => x.rare && x.vraie(f))) permises++;
      touches++; dites.push(p.id); avant = p.texte;
      modeles.set(p.id.split("/")[0], (modeles.get(p.id.split("/")[0]) || 0) + 1);
    }
  }
  assert.ok(touches > 10000 && rares > 0 && rares / permises < 0.04, `${rares} sur ${permises}`);
  for (const [h, n] of modeles) assert.ok(n > 0, `${h} ne parle jamais`);
});

test("le lendemain, chacun a trois façons d'aimer ne rien faire ; les grosses semaines n'appellent aucune admiration", () => {
  for (const h of HABITANTS) assert.ok(VOIX[h].phrases.lendemain.length >= 3, h);
  for (const p of TOUTES.filter((x) => SITUATION[x.situation].rare)) assert.doesNotMatch(p.modele, /bravo|respect|chapeau !|impressionn|belle|record|solide|encore|vite/i, p.modele);
});

test("PHRASES.md contient toutes les phrases, à jour", () => {
  const texte = readFileSync(new URL("PHRASES.md", DOSSIER), "utf8");
  assert.equal(texte, page(), "node tools/grand-jeu/phrases/lecture.mjs");
  assert.equal(texte.match(/^- \*\*/gm).length, TOUTES.length);
});
