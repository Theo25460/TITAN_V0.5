// Le grand jeu, préparation : la mémoire du village (tools/grand-jeu/memoire), en anglais et en allemand.
// La langue change la phrase, jamais ce qui est dit : mêmes lettres, mêmes jours, mêmes nombres, mêmes réponses qu'en français.
import test from "node:test";
import assert from "node:assert/strict";
import { langue } from "../tools/grand-jeu/memoire/langues/index.mjs";
import { trous } from "../tools/grand-jeu/memoire/mots.mjs";
import { encoreVraie, lettreDuJour, motsDuJour, possibles } from "../tools/grand-jeu/memoire/choisir.mjs";
import { souvenirs } from "../tools/grand-jeu/memoire/souvenirs.mjs";
import { bilan, duree } from "../tools/grand-jeu/memoire/bilan.mjs";
import { souvenirLong } from "../tools/grand-jeu/memoire/longs.mjs";
import { registre } from "../tools/grand-jeu/memoire/registre.mjs";
import { tempsDeConstruction } from "../tools/grand-jeu/memoire/temps.mjs";
import { choix } from "../tools/grand-jeu/progression/partie.mjs";
import { HABITANTS } from "../tools/grand-jeu/progression/habitants.mjs";
import { PROFILS, courrier, vivreTroisAns } from "../tools/grand-jeu/memoire/simulation.mjs";

const FR = langue("fr"), AUTRES = ["en", "de"].map(langue), VIES = PROFILS.map((p) => courrier(p));
const entree = (v, o = {}) => ({ village: v.village, seances: v.seances, complet: true, jour: v.fin, ...o });
const mots = (t) => t.split(/\s+/).length;
const TABLES = "SEUL SEUL_NOM SURTOUT PARTAGE SIMPLE UNE ECART ECART_LOIN FORT DOUX CALME OUVRE OUVRE_DOUX BATI COMPLET ARRIVE ENSEMBLE FETE TIENT CASSE GRANDE DETAILS APRES RANG".split(" ");
const SOUVENIRS = "PREMIER_JOUR ARRIVE BATI HUITIEME RANGS COMPLET ATTAQUE AN SAISON SAISONS TEMPS TEMPS_TEXTE MOMENT MOMENT_TEXTE FETES AUSSI ORDINAIRE CAP".split(" ");
/** Le plan d'un paquet : les clés et les longueurs, sans les textes. Dans DETAILS, « [texte, habitant] » compte pour un texte : la condition reste celle du français. */
const plan = (x) => (typeof x === "string" ? "" : typeof x === "function" ? "f" : Array.isArray(x) ? (Object.hasOwn(HABITANTS, x[1] ?? "") ? "" : x.map(plan)) : Object.fromEntries(Object.keys(x).sort().map((k) => [k, plan(x[k])])));
/** Tous les textes d'un paquet, avec leur endroit. */
function tous(L) {
  const out = [], dire = (ou, x) => {
    if (typeof x === "string") out.push([ou, x]);
    else if (typeof x === "function") for (let k = 0; k < 13; k++) dire(ou, x({ k, nombre: "A", date: "B", famille: "velo", jour: "C", valeur: "30 km", seuil: "30", quoi: "D", mois: "E", an: "2028" }));
    else if (x) for (const [k, v] of Object.entries(x)) dire(`${ou}/${k}`, v);
  };
  dire("lettre", Object.fromEntries(Object.entries(L.lettres).map(([id, l]) => [id, [l.texte, ...l.choix.flatMap((c) => [c.reponse, c.souvenir])]])));
  dire("mot", L.arrivee); dire("long", L.longs.VOIX); dire("registre", { m: L.registre.metier, c: L.registre.caractere }); dire("acces", L.acces);
  for (const t of TABLES) dire(`bilan/${t}`, L.bilan[t]);
  for (const t of [...SOUVENIRS, "SPORT"]) dire(`souvenir/${t}`, L.souvenirs[t]);
  return out;
}

test("rien ne manque : le même paquet, les mêmes listes au même rang", () => {
  for (const L of AUTRES) {
    assert.deepEqual(Object.keys(L).sort(), Object.keys(FR).sort());
    for (const t of TABLES) assert.deepEqual(plan(L.bilan[t]), plan(FR.bilan[t]), `${L.code} bilan ${t}`);
    for (const t of [...SOUVENIRS, "SPORT"]) assert.deepEqual(plan(L.souvenirs[t]), plan(FR.souvenirs[t]), `${L.code} souvenirs ${t}`);
    for (const t of ["longs", "registre", "acces", "arrivee"]) assert.deepEqual(plan(L[t]), plan(FR[t]), `${L.code} ${t}`);
    assert.deepEqual(Object.keys(L.lettres).sort(), Object.keys(FR.lettres).sort());
    // Chaque sport nommé en français l'est aussi ici.
    for (const id of [...Object.keys(FR.bilan.SPORT), ...Object.keys(FR.bilan.GENRE)]) assert.match(L.bilan.sport(id, 2).nom, /^\p{L}/u, `${L.code} ${id}`);
  }
  assert.throws(() => langue("es"), TypeError);
  assert.throws(() => langue("constructor"), TypeError);
});

test("les lettres : les mêmes données, les mêmes réponses, la même longueur", () => {
  for (const L of AUTRES) for (const [id, l] of Object.entries(FR.lettres)) {
    const x = L.lettres[id], ou = `${L.code} ${id}`, noms = (t) => trous(t).map((k) => k.toLowerCase()).sort();
    assert.deepEqual([...new Set(noms(x.texte))], [...new Set(noms(l.texte))], ou);
    assert.deepEqual(x.choix.map((c) => c.id), l.choix.map((c) => c.id), ou);
    for (const { reponse, souvenir } of x.choix) assert.ok(reponse.length <= 26 && souvenir.length <= 100, `${ou} : ${reponse.length}, ${souvenir.length}`);
    assert.ok(mots(x.texte) <= mots(l.texte) * 1.3 + 4 && mots(x.texte) >= mots(l.texte) * 0.65, `${ou} : ${mots(x.texte)} mots contre ${mots(l.texte)}`);
    assert.equal(x.texte.split("\n").filter(Boolean).length, l.texte.split("\n").filter(Boolean).length, `${ou} : les paragraphes`);
  }
});

test("le ton : le même qu'en français, et rien d'oublié en route", () => {
  const PERMIS = ["You must go by too fast", "but you have to run faster than me"]; // une supposition, et une blague : les mêmes qu'en français
  for (const L of AUTRES) {
    const vus = new Map();
    for (const [ou, t] of tous(L)) {
      const dit = `${L.code} ${ou} : ${t}`;
      assert.doesNotMatch(t, /['"–—]|\.\.\.|\s-\s| {2}| [.,!?;:]/u, `ponctuation. ${dit}`);
      assert.doesNotMatch(t, /(?<!\p{L})(?:séances?|vous|tu|avec|dans|c’est|janvier|février|août)(?!\p{L})/iu, `du français. ${dit}`);
      assert.doesNotMatch(t, /injur|wound|sick|(?<!\p{L})(?:hurt|pain|health|fitness|calori\p{L}*|premium|subscri\p{L}*|TITAN)(?!\p{L})|tired of|verletz|schmerz|krank(?!enstube)|Gesundheit|Kalorie|Abo(?!\p{L})/iu, dit);
      assert.doesNotMatch(t, /grey beast|graues? Tier|[Ww]orkout|(?<!\p{L})Training(?!\p{L})/u, `un seul mot par chose. ${dit}`);
      if (!PERMIS.some((x) => t.includes(x))) assert.doesNotMatch(t, /you (?:should|must|need to|have to) (?:run|train|do|go|come|move)|keep it up|well done|one more session|don’t give up|du (?:musst|solltest) (?:mehr|öfter|wieder)|weiter so|gut gemacht|gib nicht auf/iu, `pousse. ${dit}`);
      if (L.code === "de" && !t.includes("Dreihundert Läufer habe ich verkauft")) assert.doesNotMatch(t, /(?<!\p{L})(?:Ihnen|Läufer|Sportler|Schwimmer|Radfahrer)(?!\p{L})/u, `tutoiement sans genre. ${dit}`);
      if (/^(?:bilan|long\/isaure|mot\/isaure|lettre\/isaure)/.test(ou)) assert.doesNotMatch(t, /!/, `Isaure ne s'exclame pas. ${dit}`);
      if (/^(?:mot|long)\/sacha|SPORT\/|ORDINAIRE|DETAILS|APRES|MOMENT_TEXTE|\/ARRIVE/.test(ou) && mots(t) > 5) { assert.ok(!vus.has(t) || /SPORT/.test(ou), `deux fois. ${dit}`); vus.set(t, ou); }
    }
  }
});

test("les lettres d'une vie : la langue ne change ni la lettre, ni le jour, ni le nombre", () => {
  const sans = (l) => l.map(({ id, jour, situation }) => [id, jour, situation]);
  for (const v of VIES) for (let i = 0; i < 36; i += 3) {
    const jour = `${2027 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}-24`, recues = v.recues.filter((r) => r.jour < jour).map(({ id, jour: j }) => ({ id, jour: j }));
    const fr = possibles(entree(v, { jour })), seule = lettreDuJour({ ...entree(v, { jour }), recues });
    assert.deepEqual(possibles(entree(v, { jour, langue: "fr" })), fr);
    for (const L of AUTRES) {
      const la = possibles(entree(v, { jour, langue: L.code }));
      assert.deepEqual(sans(la), sans(fr));
      for (const [k, x] of la.entries()) {
        assert.doesNotMatch(x.texte, /[{}]|undefined|NaN/, x.id);
        // Les nombres écrits en chiffres sont les mêmes : 1 200 m, 1,200 m, 1.200 m.
        const f = L.lettres[x.id].texte, chiffres = (t, c) => [...t.matchAll(/(?<![\d.,])\d[\d.,\s]*(?=\s(?:km|kg|m)(?!\p{L}))/gu)].map(([z]) => Number(c === "en" ? z.replace(/[,\s]/g, "") : z.replace(/[.\s]/g, "").replace(",", "."))).sort();
        if (/\{(?:km|a|b)\}/.test(f)) assert.deepEqual(new Set(chiffres(x.texte, L.code)), new Set(chiffres(fr[k].texte, "fr")), `${x.texte}\n${fr[k].texte}`);
      }
      const x = lettreDuJour({ ...entree(v, { jour, langue: L.code }), recues });
      assert.equal(x?.id, seule?.id);
      if (x) assert.equal(encoreVraie({ id: x.id, jour }, entree(v, { langue: L.code })).texte.length > 0, true);
    }
  }
});

test("le bilan : les mêmes faits que le français, et une grammaire qui tient", () => {
  const JOUR = { en: /(?<!\p{L})the (\d+)(st|nd|rd|th)(?!\p{L})/gu, de: /(?:am|der) (\d+)\.(?!\d)/giu };
  for (const v of VIES) for (let i = 0; i < 36; i++) {
    const mois = `${2027 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`, fr = bilan({ ...entree(v), mois }), k = v.seances.filter((s) => s.jour.startsWith(mois));
    for (const L of AUTRES) {
      const b = bilan({ ...entree(v), mois, langue: L.code }), ou = `${v.profil.id} ${L.code} ${mois} : ${b.texte}`;
      assert.equal(b.id, fr.id); assert.equal(b.paragraphes.length, 2);
      assert.ok(mots(b.texte) <= 115, `${mots(b.texte)} mots. ${ou}`);
      for (const p of b.paragraphes) assert.match(p, /^\p{Lu}[^\n{}]+[.]$/u, ou);
      assert.doesNotMatch(b.texte, /undefined|null|NaN|\s{2,}(?<!\n\n)|\.\.|,,|[?:] \p{Ll}(?=.{0,40}\p{Lu}\p{L}+ (?:kam|hat) )/u, ou);
      assert.doesNotMatch(b.texte, /less than|fewer|weniger|missed|verpasst/iu, ou);
      // Le même compte, en lettres ; les mêmes jours ; et les mêmes personnes.
      const n = L.mots.enLettres(k.length), [sport, village] = b.paragraphes;
      if (k.length > 2) assert.match(sport.replace(/[^.,]*(?:more sessions|Einheiten mehr)[^.,]*/gu, ""), new RegExp(`(?<![\\p{L}-])${n}(?: (?:sessions|times|Einheiten)|mal)(?!\\p{L})`, "iu"), ou);
      if (!k.length) assert.doesNotMatch(b.texte, /sessions?|Einheit|(?<!\p{L})km(?!\p{L})/iu, ou);
      const jours = (t, motif) => [...new Set([...t.matchAll(motif)].map((m) => Number(m[1] === "1er" ? 1 : m[1])))].sort((x, y) => x - y);
      [sport, village].forEach((t, j) => assert.deepEqual(jours(t, JOUR[L.code]), jours(fr.paragraphes[j], /(?<!\p{L})le (1er|\d+)(?!\d)/giu), ou));
      for (const h of Object.values(HABITANTS)) if (["Marthe", "Tomaz", "Odile", "Basile", "Anselme", "Sacha", "Gil"].includes(h.nom)) assert.ok(!b.texte.includes(h.nom) || fr.texte.includes(h.nom), `${h.nom}. ${ou}`);
      if (L.code === "en") for (const [, x, s] of b.texte.matchAll(JOUR.en)) assert.equal(s, x > 10 && x < 14 ? "th" : { 1: "st", 2: "nd", 3: "rd" }[x % 10] || "th", ou);
    }
  }
});

test("les souvenirs, les phrases longues, le registre, le temps : mêmes jours, mêmes sujets, tout est écrit", () => {
  for (const v of VIES) for (const L of AUTRES) {
    const nus = (l) => l.map(({ jour, sujet, taille, poids, seance, partage }) => ({ jour, sujet, taille, poids, seance, partage: Boolean(partage) })), l = souvenirs({ ...entree(v), langue: L.code });
    assert.deepEqual(nus(l), nus(souvenirs(entree(v))));
    for (const s of l) { assert.match(`${s.titre}. ${s.phrase}`, /^[\p{Lu}\d“„][^{}]+[.!?”“]$/u, s.phrase); assert.doesNotMatch(`${s.titre} ${s.phrase} ${s.partage?.phrase}`, /NaN|undefined(?!$)|: : /, s.phrase); }
    const r = registre(v.village, v.fin, L.code);
    assert.deepEqual(r.map((h) => h.evenements.map((e) => e.jour)), registre(v.village, v.fin).map((h) => h.evenements.map((e) => e.jour)));
    assert.ok(r.every((h) => h.metier && h.caractere && h.evenements.every((e) => e.titre && e.phrase)));
    assert.match(r[0].depuis, L.code === "en" ? /^In the village since \d+ \p{L}+(?: \d{4})?$/u : /^Im Dorf seit dem \d+\. \p{L}+(?: \d{4})?$/u);
    assert.equal(v.visites.flatMap((d) => motsDuJour(v.village, d, L.code)).length, 16);
    for (let i = 6; i < 36; i += 2) for (const habitant of Object.keys(HABITANTS)) {
      const e = entree(v, { jour: `${2027 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}-17`, habitant }), x = souvenirLong({ ...e, langue: L.code });
      assert.equal(x?.id, souvenirLong(e)?.id);
      if (x) assert.ok([...x.texte].length <= 112 && /^[\p{Lu}\d]/u.test(x.texte) && !/[{}]|undefined/.test(x.texte), `${[...x.texte].length} : ${x.texte}`);
    }
  }
  const motif = { en: /^(?:About [\p{L}-]+|[\p{L}-]+ to [\p{L}-]+) (?:weeks?|months?) at your pace$/u, de: /^(?:Etwa \p{L}+|\p{L}+ bis \p{L}+) (?:Wochen?|Monate?n?) bei deinem Tempo$/u };
  vivreTroisAns(PROFILS.find((p) => p.id === "une"), { jours: 300, pas: (jour, { seances, etat }) => { for (const id of choix(etat)) for (const L of AUTRES) { const t = tempsDeConstruction(etat, id, seances, L.code); assert.equal(Boolean(t), Boolean(tempsDeConstruction(etat, id, seances))); if (t) assert.match(t, motif[L.code]); } } });
});

test("les nombres, les dates et les durées de chaque langue", () => {
  const [{ mots: en, temps: ten }, { mots: de, temps: tde }] = AUTRES;
  assert.deepEqual([1, 13, 21, 40, 99, 100, 250].map(en.enLettres), ["one", "thirteen", "twenty-one", "forty", "ninety-nine", "a hundred", "250"]);
  assert.deepEqual([1, 13, 21, 30, 77, 100, 250].map(de.enLettres), ["eine", "dreizehn", "einundzwanzig", "dreißig", "siebenundsiebzig", "hundert", "250"]);
  assert.deepEqual([1200, 12.44, 0.5, 1234567].map((n) => en.enChiffres(n)), ["1,200", "12.4", "0.5", "1,234,567"]);
  assert.deepEqual([1200, 12.44, 0.5, 1234567].map((n) => de.enChiffres(n)), ["1.200", "12,4", "0,5", "1.234.567"]);
  assert.deepEqual([en, de].map((m) => [m.dateDe("2027-03-01"), m.moisDe("2027-05-09"), m.nomDuJour("2027-01-04"), m.depuisMois("2027-01-04", "2028-02-01")]), [["1 March", "May", "Monday", "January 2027"], ["1. März", "Mai", "Montag", "Januar 2027"]]);
  for (const [m, a, b] of [[20, "20 minutes", "20 Minuten"], [60, "an hour", "eine Stunde"], [84, "a little over an hour", "etwas mehr als eine Stunde"], [90, "an hour and a half", "anderthalb Stunden"], [118, "two hours", "zwei Stunden"], [150, "two and a half hours", "zweieinhalb Stunden"], [500, "a little over eight hours", "etwas mehr als acht Stunden"], [530, "almost nine hours", "fast neun Stunden"]]) assert.deepEqual([duree(m, "en"), duree(m, "de")], [a, b]);
  assert.deepEqual([ten({ a: 1, b: 1, mois: false }), ten({ a: 1, b: 2, mois: true })], ["About one week at your pace", "One to two months at your pace"]);
  assert.deepEqual([tde({ a: 1, b: 1, mois: false }), tde({ a: 1, b: 2, mois: false }), tde({ a: 1, b: 1, mois: true }), tde({ a: 1, b: 2, mois: true })], ["Etwa eine Woche bei deinem Tempo", "Eine bis zwei Wochen bei deinem Tempo", "Etwa einen Monat bei deinem Tempo", "Ein bis zwei Monate bei deinem Tempo"]);
});
