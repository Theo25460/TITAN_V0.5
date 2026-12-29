/* Ce qui est vrai, calculé une fois. Une phrase ne peut dire que ce qui est écrit ici.
   Trois précautions :
   - « jamais », « premier », « ta plus longue » demandent tout l'historique, et assez de recul (RECUL) : quelqu'un qui arrive dans TITAN
     avec dix ans de course derrière lui n'entendra pas « ton premier 10 km » à sa troisième séance ;
   - une séance dont la mesure manque empêche de dire « jamais » : elle était peut-être plus longue ;
   - l'allure se compare comme dans js/core/progression.js : même sport, distance à 25 % près, dénivelé proche, même terrain, durée saisie. */
import { genreDe, familleDe, PRECISIONS } from "./sports.mjs";

export const RECUL = { seances: 8, jours: 56 };
export const COMPARER = { taille: 0.25, deniveleParKm: 20, habitude: 3, record: 5, jours: 180, dernieres: 12, mieux: 0.02 };
export const RECENTE = 13; // une séance de la semaine dernière a treize jours au plus
const JOUR = 86400000, JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

export const numero = (jour) => Math.round(Date.parse(`${jour}T00:00:00Z`) / JOUR);
const rang = (n) => (((n + 3) % 7) + 7) % 7; // lundi : 0
const lundiDe = (n) => n - rang(n);
const milieu = (xs) => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const taille = (s) => s.km ?? s.metres;
const allure = (s) => (s.minutes && taille(s) ? s.minutes / taille(s) : null);
const voisines = (a, b) => Math.abs(taille(a) - taille(b)) / Math.max(taille(a), taille(b)) <= COMPARER.taille;
const pente = (s) => (s.km && s.denivele ? s.denivele / s.km : null);

function comparables(s, avant) {
  if (!allure(s)) return [];
  return avant.filter((a) => a.valable && a.sport === s.sport && allure(a) && (a.km === null) === (s.km === null) && voisines(s, a) && a.terrain === s.terrain
    && s.n - a.n <= COMPARER.jours && (pente(s) === null || pente(a) === null || Math.abs(pente(s) - pente(a)) <= COMPARER.deniveleParKm)).slice(0, COMPARER.dernieres);
}

/** @param {{derniere?: object|null, historique?: object[], complet?: boolean, jour: string}} entree Séances au format de depuis-titan.mjs. */
export function faits({ derniere = null, historique = [], complet = false, jour }) {
  const auj = numero(jour);
  if (!Number.isFinite(auj)) throw new TypeError("jour attendu : AAAA-MM-JJ");
  const vues = new Set(), toutes = [];
  for (const s of [derniere, ...historique]) {
    if (!s || vues.has(s.id)) continue;
    vues.add(s.id);
    toutes.push({ ...s, n: numero(s.jour), genre: genreDe(s.sport), famille: s.plusieurs ? "multi" : familleDe(s.sport) });
  }
  // Un jour d'avance : la personne a voyagé. Plus loin, la date est fausse, et l'on ne sait plus rien de sûr sur l'ensemble.
  const passees = toutes.filter((s) => s.n <= auj + 1).sort((a, b) => b.debut - a.debut || (a.id < b.id ? 1 : -1));
  const sur = complet && passees.length === toutes.length, bonnes = passees.filter((s) => s.valable), s = bonnes[0] || null;
  if (!s) return { aucune: sur && !passees.length, jour, calme: true };

  const age = Math.max(0, auj - s.n), avant = passees.filter((a) => a !== s && a.debut <= s.debut), bonnesAvant = avant.filter((a) => a.valable), nette = bonnes.length === passees.length;
  const f = { aucune: false, jour, seance: s, age, absence: age > RECENTE, recente: age <= RECENTE, calme: age > 0, hier: age === 1 };
  if (f.absence) return f;

  /* Quand */
  const lundi = lundiDe(auj), cetteSemaine = s.n >= lundi, semaineDerniere = !cetteSemaine && s.n >= lundi - 7, nomDuJour = JOURS[rang(s.n)];
  // Mardi, on dit « dimanche », pas « la semaine dernière » : ces mots-là attendent sept jours.
  f.quand = age === 0 ? "aujourd’hui" : age === 1 ? "hier" : age < 7 ? nomDuJour : semaineDerniere ? "la semaine dernière" : null;
  f.deQuand = f.quand && (/^[ah]/.test(f.quand) ? `d’${f.quand}` : `de ${f.quand}`);
  Object.assign(f, { cetteSemaine, semaineDerniere, nomDuJour, samediPasse: nomDuJour === "samedi" && age >= 2 && age <= 7 });

  /* Le compte. Celui de la semaine demande de la connaître en entier. */
  const total = sur && nette ? bonnes.length : null, connue = sur || passees.some((a) => a.n < lundiDe(s.n));
  const semaine = passees.filter((a) => a.n >= lundiDe(s.n)), dansLaSemaine = connue && semaine.every((a) => a.valable) ? semaine.length : null;
  const familles = new Set(semaine.filter((a) => a.valable).map((a) => a.famille));
  let suite = 1;
  for (let l = lundiDe(s.n) - 7; bonnes.some((a) => a.n >= l && a.n < l + 7); l -= 7) suite++;
  const precedente = avant[0] || null, memeSport = avant.find((a) => a.famille === s.famille) || null;
  Object.assign(f, {
    total, dansLaSemaine, sportsDeLaSemaine: familles.size, semainesDeSuite: suite,
    retour: Boolean(precedente) && s.n - precedente.n > RECENTE, deuxJours: bonnesAvant.some((a) => a.n === s.n - 1), deuxFois: bonnesAvant.some((a) => a.n === s.n),
    retourSport: Boolean(memeSport) && precedente !== memeSport && s.n - memeSport.n >= 45,
  });

  /* La séance elle-même */
  const u = (v, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const m = s.minutes ? Math.round(s.minutes) : null;
  Object.assign(f, {
    genre: s.plusieurs ? "multi" : s.genre, famille: s.famille, ensemble: s.ensemble, charges: Boolean(s.charge), series: s.series > 0, enMinutes: m, enKm: s.km, enMetres: s.metres, monte: s.denivele, debut: s.minute,
    dehors: s.dehors || ["trail", "rando", "eau-libre"].includes(s.genre),
    km: s.km ? u(s.km) : null, metres: s.metres ? u(s.metres, 0) : null, denivele: s.denivele ? u(s.denivele, 0) : null, minutes: m ? String(m) : null,
    duree: m ? (m < 60 ? `${m} minutes` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}`) : null,
    heure: s.minute === null ? null : `${Math.floor(s.minute / 60)} h${s.minute % 60 ? ` ${String(s.minute % 60).padStart(2, "0")}` : ""}`,
    pente: pente(s),
  });
  for (const [nom, essai] of Object.entries(PRECISIONS)) f[nom] = essai(s.sport);

  /* « Plus vite que d'habitude » */
  const pareilles = comparables(s, avant);
  f.comparees = pareilles.length;
  if (pareilles.length >= COMPARER.habitude) {
    const change = 1 - allure(s) / milieu(pareilles.map(allure));
    f.plusVite = change >= COMPARER.mieux;
    f.memeAllure = Math.abs(change) < COMPARER.mieux;
  }

  /* « Jamais », « premier », « ta plus longue » */
  const melange = avant.some((a) => a.plusieurs || a.genre === "multi"), melangee = melange && ["course", "velo", "natation", "marche"].includes(s.famille);
  const freres = avant.filter((a) => a.famille === s.famille), premier = sur && avant.length > 0 && !freres.length && !melangee;
  const recul = (liste) => sur && !melangee && liste.length >= RECUL.seances && s.n - Math.min(...liste.map((a) => a.n)) >= RECUL.jours;
  const plusQueJamais = (liste, mesure, marge = 1) => recul(liste) && Boolean(mesure(s)) && liste.every((a) => mesure(a) && mesure(a) * marge < mesure(s));
  const distance = (a) => (s.famille === "natation" ? a.metres : a.km), memes = avant.filter((a) => a.sport === s.sport);
  const premiereDe = (seuil, plafond) => { const v = distance(s); return Boolean(v) && v >= seuil && v < plafond && recul(freres) && freres.every((a) => distance(a) && distance(a) < seuil); };
  const grimpants = avant.filter((a) => ["course", "marche", "velo"].includes(a.famille) && !["tapis", "velo-salle"].includes(a.genre));
  const deMemeTaille = freres.filter((a) => taille(a) && voisines(s, a));
  Object.assign(f, {
    premierDuSport: premier, premiereDe,
    plusLoin: ["course", "marche", "velo", "natation"].includes(s.famille) && plusQueJamais(freres, distance, 1.02),
    plusLong: s.minutes >= 20 && !s.km && !s.metres && plusQueJamais(memes, (a) => a.minutes, 1.05),
    // Un cours de CrossFit note rarement ses charges : on ne sait pas ce qui y a été soulevé.
    plusLourd: s.genre === "muscu" && plusQueJamais(freres.filter((a) => a.genre === "muscu"), (a) => a.charge) && avant.every((a) => a.genre !== "cardio" && !(a.charge >= s.charge)),
    plusHaut: s.denivele >= 100 && plusQueJamais(grimpants, (a) => a.denivele, 1.02),
    recordAllure: Boolean(allure(s)) && recul(freres) && pareilles.length >= COMPARER.record && f.plusVite === true
      && freres.every((a) => taille(a)) && deMemeTaille.every((a) => allure(a) && allure(a) > allure(s)),
  });
  return f;
}
