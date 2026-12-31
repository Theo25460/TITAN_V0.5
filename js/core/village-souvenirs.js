/* TITAN · Le village : les souvenirs que montre l'arbre, et leurs mots français. PRODUIT par tools/build-village.mjs depuis tools/grand-jeu/ : ne pas modifier ici.
   Pur : ni page, ni réseau, ni horloge, ni hasard. Sert au site et à l'application (copie dans mobile/src/core/web/). */
(function (root) {
  "use strict";
  const M = root.TitanVillageVie.M;
  M["phrases/sports.mjs"] = (() => {
/* De quel genre est un sport, pour savoir ce qu'on peut en dire. Un sport absent d'ici reste un sport : on en parle sans le nommer.
   Les identifiants sont ceux de js/core/sports-catalog.js ; tests/grand-jeu-phrases.test.mjs refuse un identifiant qui n'y est pas. */
const GENRES = {
  course: "running orienteering sprint hurdles",
  trail: "trail fell_running",
  tapis: "treadmill",
  marche: "walking nordic_walk race_walking",
  rando: "hiking trekking rucking rogaining snowshoeing",
  velo: "cycling cycling_road velotaf gravel mountain_bike cyclocross para_cycling cycling_track bmx bmx_racing",
  "velo-salle": "cycling_indoor spinning",
  natation: "swimming para_swimming finswimming",
  "eau-libre": "open_water_swimming",
  muscu: "muscu_gym muscu_builder muscu_home kettlebell weightlifting powerlifting para_powerlifting",
  corps: "bodyweight pompes squat tractions dips plank abs_session street_workout",
  yoga: "yoga yoga_mobility pilates stretching taichi qigong",
  danse: "dance ballet hiphop salsa breakdance zumba",
  grimpe: "climbing bouldering climbing_route sport_climbing ice_climbing",
  equipe: "football futsal beach_soccer blind_football american_football flag_football rugby rugby_sevens wheelchair_rugby basketball basketball_3x3 wheelchair_basketball handball beach_handball volleyball beach_volleyball sitting_volleyball field_hockey ice_hockey inline_hockey floorball water_polo netball korfball lacrosse lacrosse_sixes ultimate baseball softball cricket camogie hurling gaelic_football australian_rules_football goalball",
  raquette: "tennis padel badminton squash table_tennis pickleball beach_tennis platform_tennis racketlon racquetball real_tennis wheelchair_tennis",
  combat: "boxing kickboxing thaiboxing savate karate judo taekwondo aikido bjj mma krav_maga kung_fu wrestling freestyle_wrestling greco_roman_wrestling grappling sambo sumo wushu hapkido arnis_eskrima capoeira kendo fencing",
  neige: "alpine_skiing cross_country_skiing ski_touring ski_mountaineering ski_orienteering telemark_skiing freestyle_skiing snowboard",
  glisse: "roller inline_speed_skating roller_ski skateboarding ice_skating figure_skating speed_skating short_track_speed_skating",
  bateau: "kayak paddle canoe_sprint canoe_slalom rowing coastal_rowing dragon_boat outrigger_canoe rafting surfski sailing surfing windsurf kitesurf",
  rameur: "rowing_machine",
  cardio: "hiit crossfit fitness_class hyrox",
  precision: "archery golf shooting curling bowling darts billiards_pool bocce boccia croquet disc_golf petanque snooker",
  cheval: "equestrian dressage eventing horse_racing show_jumping polo",
  multi: "triathlon duathlon aquathlon swimrun modern_pentathlon adventure_racing",
};
/** « Tu n'avais jamais couru aussi loin » regarde aussi le trail et le tapis : c'est toujours courir. */
const FAMILLES = {
  course: "course", trail: "course", tapis: "course", marche: "marche", rando: "marche", velo: "velo", "velo-salle": "velo",
  natation: "natation", "eau-libre": "natation", muscu: "muscu", corps: "muscu", yoga: "yoga", danse: "danse", grimpe: "grimpe",
};
/** Un trail est aussi une course, une randonnée aussi une marche : ce qui se dit de l'une se dit de l'autre. */
const AUSSI = { trail: "course", rando: "marche", "eau-libre": "natation" };

const mots = (t) => t.split(" ");
const GENRE_DE = Object.fromEntries(Object.entries(GENRES).flatMap(([g, ids]) => mots(ids).map((id) => [id, g])));
const genreDe = (sport) => GENRE_DE[sport] || "autre";
const familleDe = (sport) => FAMILLES[genreDe(sport)] || sport;

const parmi = (ids) => { const s = new Set(mots(ids)); return (sport) => s.has(sport); };
/** Ce qu'une phrase peut demander au sport lui-même : le mot « yoga », un tapis au sol, des skis, le compte du tennis, les trois épreuves. */
const PRECISIONS = {
  yoga: parmi("yoga yoga_mobility"),
  etire: parmi("yoga yoga_mobility stretching"),
  auSol: parmi("yoga yoga_mobility pilates stretching"),
  ski: (sport) => genreDe(sport) === "neige" && sport !== "snowboard",
  tennis: parmi("tennis padel beach_tennis wheelchair_tennis"),
  tri: parmi("triathlon"),
};
return { AUSSI, GENRE_DE, genreDe, familleDe, PRECISIONS };
  })();
  M["phrases/faits.mjs"] = (() => {
/* Ce qui est vrai, calculé une fois. Une phrase ne peut dire que ce qui est écrit ici.
   Trois précautions :
   - « jamais », « premier », « ta plus longue » demandent tout l'historique, et assez de recul (RECUL) : quelqu'un qui arrive dans TITAN
     avec dix ans de course derrière lui n'entendra pas « ton premier 10 km » à sa troisième séance ;
   - une séance dont la mesure manque empêche de dire « jamais » : elle était peut-être plus longue ;
   - l'allure se compare comme dans js/core/progression.js : même sport, distance à 25 % près, dénivelé proche, même terrain, durée saisie. */
const { genreDe, familleDe, PRECISIONS } = M["phrases/sports.mjs"];

const RECUL = { seances: 8, jours: 56 };
const COMPARER = { taille: 0.25, deniveleParKm: 20, habitude: 3, record: 5, jours: 180, dernieres: 12, mieux: 0.02 };
const RECENTE = 13; // une séance de la semaine dernière a treize jours au plus
const JOUR = 86400000, JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

const numero = (jour) => Math.round(Date.parse(`${jour}T00:00:00Z`) / JOUR);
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
function faits({ derniere = null, historique = [], complet = false, jour }) {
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
return { RECUL, COMPARER, RECENTE, numero, faits };
  })();
  M["memoire/chronique.mjs"] = (() => {
/* Ce que le sport a de datable : la première séance, le premier 10 km, la plus longue marche, un retour. Une seule lecture du journal, du plus ancien
   au plus récent. Les règles sont celles de ../phrases/faits.mjs (RECUL) : tests/grand-jeu-memoire.test.mjs refait chaque calcul avec faits() et compare.
   Pur. Ni note, ni ressenti, ni fréquence cardiaque, ni lieu : ../phrases/depuis-titan.mjs ne les laisse pas passer. */
const { RECENTE, RECUL, numero } = M["phrases/faits.mjs"];
const { familleDe, genreDe } = M["phrases/sports.mjs"];

/** Les distances dont on fête la première, par famille : [seuil, plafond]. Kilomètres, sauf la nage, en mètres. */
const SEUILS = Object.freeze({
  course: [[5, 7.5], [10, 15], [21, 25], [42, 45]], velo: [[30, 45], [50, 75], [100, 130]], marche: [[8, 12], [15, 22]], natation: [[1000, 1500], [2000, 3000]],
});
const COMPTES = [10, 25, 50, 75, 100, 150, 200, 300, 400, 500, 750, 1000];
/** Entre deux grands comptes : une lettre peut en parler, l'album et le bilan n'en font pas une page. */
const ENTRE_DEUX = [75, 150];
const MELANGE = Object.keys(SEUILS);
const distance = (s) => (s.famille === "natation" ? s.metres : s.km);

/** Un cumul : combien, depuis quand, le plus grand, et si une mesure manque. */
const cumul = () => ({ n: 0, de: null, max: 0, manque: false });
const ajouter = (c, s, valeur) => { c.n++; c.de ??= s.n; if (valeur) c.max = Math.max(c.max, valeur); else c.manque = true; };
const assez = (c, s) => c.n >= RECUL.seances && s.n - c.de >= RECUL.jours;
const jamais = (c, s, valeur, marge = 1) => assez(c, s) && Boolean(valeur) && !c.manque && c.max * marge < valeur;

/**
 * @param {object[]} seances Lues par depuis-titan.mjs, dans n'importe quel ordre.
 * @param {{ jour: string, complet: boolean }} o  complet : la liste contient tout le journal. Sinon, aucun jalon : on ne sait pas ce qui manque.
 * @returns {{ sur: boolean, seances: object[], jalons: object[] }}  séances valables, de la plus ancienne à la plus récente.
 */
function chronique(seances, { jour, complet }) {
  const auj = numero(jour), vues = new Set(), toutes = [];
  for (const s of seances) {
    if (!s || vues.has(s.id)) continue;
    vues.add(s.id);
    const x = { ...s, n: numero(s.jour), genre: genreDe(s.sport), famille: s.plusieurs ? "multi" : familleDe(s.sport) };
    if (x.n <= auj) toutes.push(x);
  }
  toutes.sort((a, b) => a.debut - b.debut || (a.id < b.id ? -1 : 1));
  const bonnes = toutes.filter((s) => s.valable), jalons = [];
  if (!complet) return { sur: false, seances: bonnes, jalons };

  const familles = {}, sports = {}, montee = cumul(), fonte = cumul();
  let melange = false, cardio = false, charge = 0, avant = null, total = 0;
  for (const s of toutes) {
    const f = (familles[s.famille] ??= { ...cumul(), dernier: null }), sp = (sports[s.sport] ??= cumul()), brouille = melange && MELANGE.includes(s.famille), d = distance(s);
    const grimpe = ["course", "marche", "velo"].includes(s.famille) && !["tapis", "velo-salle"].includes(s.genre);
    if (s.valable) {
      const dire = (type, o = {}) => jalons.push({ type, jour: s.jour, n: s.n, seance: s, ...o });
      total++;
      if (total === 1 && !avant) dire("premiere");
      if (COMPTES.includes(total)) dire("compte", { combien: total });
      if (avant && s.n - avant.n > RECENTE) dire("retour", { pause: s.n - avant.n });
      if (avant && !f.n && !brouille) dire("nouveau-sport", { famille: s.famille });
      if (avant && f.dernier !== null && avant.famille !== s.famille && s.n - f.dernier >= 45) dire("sport-retrouve", { famille: s.famille, pause: s.n - f.dernier });
      const seuil = brouille || !d || !assez(f, s) || f.manque ? null : (SEUILS[s.famille] || []).find(([a, b]) => d >= a && d < b && f.max < a);
      if (seuil) dire("seuil", { famille: s.famille, seuil: seuil[0] });
      if (!brouille && MELANGE.includes(s.famille) && jamais(f, s, d, 1.02)) dire("plus-loin", { famille: s.famille, distance: d });
      if (s.minutes >= 20 && !s.km && !s.metres && !brouille && jamais(sp, s, s.minutes, 1.05)) dire("plus-long", { sport: s.sport });
      if (s.genre === "muscu" && !s.plusieurs && jamais(fonte, s, s.charge) && !cardio && !(charge >= s.charge)) dire("plus-lourd", { charge: s.charge });
      if (s.denivele >= 100 && !s.plusieurs && ["course", "trail", "marche", "rando", "velo"].includes(s.genre) && !brouille && jamais(montee, s, s.denivele, 1.02)) dire("plus-haut", { denivele: s.denivele });
    }
    ajouter(f, s, d);
    f.dernier = s.n;
    ajouter(sp, s, s.minutes);
    if (grimpe) ajouter(montee, s, s.denivele);
    if (s.genre === "muscu" && !s.plusieurs) ajouter(fonte, s, s.charge);
    if (s.genre === "cardio") cardio = true;
    if (s.charge) charge = Math.max(charge, s.charge);
    if (s.plusieurs || s.genre === "multi") melange = true;
    avant = s;
  }
  return { sur: true, seances: bonnes, jalons };
}
return { SEUILS, COMPTES, ENTRE_DEUX, distance, chronique };
  })();
  M["memoire/regles.mjs"] = (() => {
/* LA MÉMOIRE DU VILLAGE : tous les nombres, au même endroit. Pur : ni page, ni réseau, ni horloge, ni hasard. Voir README.md. */
const { REGLES } = M["partage/partie.mjs"];
const REGLES_DU_VILLAGE = REGLES;
/** Gardé avec chaque souvenir et chaque lettre. À augmenter quand une règle ou un texte change de sens. */
const VERSION = 1;

/* ---------------------------------------------------------------- les souvenirs */
const PAR_MOIS = 6; // six par mois au plus
const ESPACE = { grand: 0, moyen: 4, petit: 9 }; // jours au moins depuis le souvenir d'avant, selon l'importance
const MOYENS = 3; // plus de grands souvenirs que cela dans le mois : les moyens attendent
const VAGUES_ECART = 120; // jours au moins avant qu'un grand monstre de plus soit raconté
const RECORD_ECART = 60; // jours au moins entre deux « plus longues » du même genre
const GARDER = [12, 22]; // un mois sans rien de marquant garde quand même un jour : à partir du 12 s’il n’y a rien, du 22 s’il n’y en a qu’un

/* ---------------------------------------------------------------- les lettres */
const CADENCE = {
  debut: 10, // jours après l'ouverture : la première semaine a déjà ses mots d'arrivée. La première lettre est toujours un accueil : la situation « debut »
  repos: 3, // lettres déjà reçues avant qu'une autre parle de repos : au début, cela ressemblerait à un reproche
  installe: 3, // jours au village avant d'écrire
  ecart: 17, // jours au moins entre deux
  ecartOrdinaire: 28, // quand rien ne vient d'arriver : ce qui dure peut attendre
  ecartSport: 21, // le même fait, quand il parle de sport et que la lettre d'avant parlait du village
  ecartVillage: 28, // après une lettre sur le village, avant une autre sur le village : le sport de la personne passe d'abord
  ensuite: 7, mois: 31, // après un an, chaque écart s'allonge d'une semaine, sans dépasser un mois : il reste de quoi lire la troisième année
  attendre: 1, // une lettre ne part jamais le jour même de ce qu'elle raconte ; certaines attendent plus : voir « attendre » dans lettres/
  parMois: 2,
  auteur: 3, // la même personne n'écrit pas dans les trois lettres suivantes
  situation: 150, // jours avant de reparler de la même chose
  recette: 90, // jours entre deux recettes
  relire: 1460, // quatre ans avant de relire la même
  reponse: 60, // jours pendant lesquels une lettre qui répond à une autre peut arriver
};
/* ---------------------------------------------------------------- les souvenirs longs, dits quand on touche un habitant */
const LONGS_ECART = 7; // une par semaine au plus, pour tout le village
const CHOIX_ATTENDRE = 14; // jours avant qu'un habitant reparle de la réponse qu'on lui a donnée
/* ---------------------------------------------------------------- l'arbre */
const LANTERNES = 12;
/* ---------------------------------------------------------------- le temps de construction */
const TEMPS = { semaines: 8, historique: 4, vides: 2, irregulier: 0.6, visites: [1.1, 1.8], loin: 26 };
return { REGLES_DU_VILLAGE, VERSION, PAR_MOIS, ESPACE, MOYENS, VAGUES_ECART, RECORD_ECART, GARDER, CADENCE, LONGS_ECART, CHOIX_ATTENDRE, LANTERNES, TEMPS };
  })();
  M["memoire/journal.mjs"] = (() => {
/* Du journal du village à ce qui s'y est passé, jour par jour. Le journal n'est jamais réécrit : on le lit, on ne rejoue aucune règle.
   Un ancien jour se redessine donc pareil après un changement de prix ou de calendrier. Pur. */
const { NIVEAUX_TOTAL, niveaux } = M["progression/regles.mjs"];
const { nombre } = M["economie/regles.mjs"];
const { REGLES_DU_VILLAGE, VAGUES_ECART } = M["memoire/regles.mjs"];

/**
 * Les lignes de private.village_events ({ kind, told, day }), dans l'ordre où elles ont été écrites, deviennent une seule liste d'événements datés.
 * @param {{ kind?: string, told?: object[], day: string }[]} lignes
 */
function lireJournal(lignes) {
  const out = [];
  for (const l of lignes) for (const e of l.told || []) {
    if (e.type === "annuler") {
      // Seul le tout dernier chantier s'annule, et le jour même.
      const i = out.findLastIndex((x) => x.type === "batir");
      if (i >= 0) out.splice(i, 1);
    } else out.push({ ...e, jour: l.day });
  }
  return out;
}

/** Une vague de monstres vient chaque semaine : on ne raconte que la première, le premier grand monstre, la première casse, la première fois que tout tient ensuite,
    puis un grand monstre de temps en temps. avant : les vagues déjà passées. */
function marquante(avant, a) {
  const casse = (x) => x.crans > 0 && !x.grande, derniere = avant.findLast((x) => x.marquante);
  if (!avant.length) return true;
  if (a.grande) return !avant.some((x) => x.grande) || nombre(a.jour) - nombre(derniere.jour) >= VAGUES_ECART;
  return casse(a) ? !avant.some(casse) : avant.some(casse) && !avant.slice(avant.findIndex(casse)).some((x) => !x.grande && !casse(x));
}
/**
 * Le village à la fin d'un jour.
 * @param {{ ouvert: string, evenements: object[], changes?: Record<string, string> }} village  changes : { id: jour où on l'a vu }, gardé avec « seen ».
 */
function villageAu({ ouvert, evenements, changes = {} }, jour) {
  const v = { ouvert, jour, regles: REGLES_DU_VILLAGE, arrivees: {}, batiments: {}, poses: {}, finis: [], attaques: [], moments: [], changes: {}, complet: null };
  for (const e of evenements) {
    if (e.jour > jour) continue;
    if (e.type === "habitant") v.arrivees[e.id] = e.jour;
    if (e.type === "vivre") v.moments.push({ id: e.id, jour: e.jour });
    if (e.type === "regarder") { const a = { grande: Boolean(e.grande ?? e.geant), choses: e.choses || [], crans: e.crans, jour: e.jour }; v.attaques.push({ ...a, marquante: marquante(v.attaques, a) }); }
    if (e.type === "batir") {
      if (!e.fini) { v.poses[e.id] = e.etape; continue; }
      delete v.poses[e.id];
      v.batiments[e.id] = e.niveau;
      v.finis.push({ id: e.id, niveau: e.niveau, jour: e.jour });
      if (!v.complet && niveaux(v.batiments) >= NIVEAUX_TOTAL) v.complet = e.jour;
    }
  }
  for (const [id, le] of Object.entries(changes)) if (le <= jour) v.changes[id] = le;
  return v;
}
return { lireJournal, villageAu };
  })();
  M["phrases/remplir.mjs"] = (() => {
/* Poser des valeurs dans un texte, avec les espaces qui ne se coupent pas. Sans dépendance : la mémoire du village s'en sert sans charger les phrases. Pur. */
const TROUS = /\{(\w+)\}/g;
/** L'espace qui ne se coupe pas : « 12 km », « 5 h 40 », « Impressionnante ! ». */
const insecable = (t) => t.replace(/(\d) (?=[\dhkm]|minutes)/g, "$1\u00a0").replace(/(h) (?=\d)/g, "$1\u00a0").replace(/ (?=[!?:»])/g, "\u00a0").replace(/« /g, "«\u00a0");
const remplir = (modele, f) => insecable(modele.replace(TROUS, (_, nom) => f[nom]));
return { TROUS, remplir };
  })();
  M["memoire/mots.mjs"] = (() => {
/* Les nombres, les dates et les espaces, en français. Pur. */
const { nombre } = M["economie/regles.mjs"];
const { remplir: poser } = M["phrases/remplir.mjs"];

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const UNITES = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize"];
const DIZAINES = { 2: "vingt", 3: "trente", 4: "quarante", 5: "cinquante", 6: "soixante" };
/** « vingt et une » : tout ce qui se compte ici en lettres est féminin (séances, semaines, fois, sorties). Au-delà de cent, en chiffres. */
function enLettres(n) {
  if (!Number.isInteger(n) || n < 0) throw new TypeError("un entier attendu");
  if (n === 1) return "une";
  if (n <= 16) return UNITES[n];
  if (n < 20) return `dix-${UNITES[n - 10]}`;
  if (n < 70) { const d = DIZAINES[Math.floor(n / 10)], u = n % 10; return u === 0 ? d : u === 1 ? `${d} et une` : `${d}-${UNITES[u]}`; }
  if (n < 80) return n === 71 ? "soixante et onze" : `soixante-${enLettres(n - 60)}`;
  if (n === 80) return "quatre-vingts";
  if (n < 100) return `quatre-vingt-${enLettres(n - 80)}`;
  return n === 100 ? "cent" : n === 200 ? "deux cents" : enChiffres(n);
}
const enChiffres = (n, d = 1) => String(Math.round(n * 10 ** d) / 10 ** d).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const grand = (t) => t[0].toUpperCase() + t.slice(1);
const moisDe = (jour) => MOIS[Number(jour.slice(5, 7)) - 1];
/** « 1er mars ». */
const dateDe = (jour) => `${jour.endsWith("-01") ? "1er" : Number(jour.slice(8))} ${moisDe(jour)}`;
/** « janvier », ou « janvier 2027 » quand on peut hésiter. */
const depuisMois = (de, jour) => (nombre(jour) - nombre(de) > 300 ? `${moisDe(de)} ${de.slice(0, 4)}` : moisDe(de));
/** « de mars », « d’avril ». */
const deMois = (m) => (/^[aeiouéâ]/.test(m) ? `d’${m}` : `de ${m}`);
const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const nomDuJour = (jour) => JOURS[(nombre(jour) + 3) % 7];
/** Remplit un texte et pose les espaces qui ne se coupent pas. Une valeur qui manque est une erreur, jamais un trou. */
function remplir(modele, v) {
  for (const [, nom] of modele.matchAll(/\{(\w+)\}/g)) if (v[nom] === undefined || v[nom] === null) throw new Error(`valeur manquante : ${nom}`);
  return poser(modele, v).replace(/(\d) (?=(?:kg|m|km|h|°C|g)(?!\p{L}))/gu, "$1\u00a0");
}
const trous = (modele) => [...new Set([...modele.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))];
/** Un tirage rejouable : même texte, même nombre. */
const empreinte = (t) => { let h = 2166136261; for (const c of String(t)) h = Math.imul(h ^ c.codePointAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };
return { MOIS, enLettres, enChiffres, grand, moisDe, dateDe, depuisMois, deMois, JOURS, nomDuJour, remplir, trous, empreinte };
  })();
  M["memoire/vie-du-village.mjs"] = (() => {
/* Ce que le village a vécu, jour par jour, avec ses titres et ses phrases. Lu par l'album (souvenirs.mjs) et par les bulles de l'arbre (bulles.mjs). Pur. */
const { FETES, TEMPS_QUI_PASSE } = M["progression/annee.mjs"];
const { MOMENTS } = M["progression/habitants.mjs"];
const { villageAu } = M["memoire/journal.mjs"];
const { remplir } = M["memoire/mots.mjs"];

/** Ce qui s'est passé au village, jour par jour. */
function duVillage(village, jour, { souvenirs: T }) {
  const v = villageAu(village, jour), out = [], premiere = Number(village.ouvert.slice(0, 4)), dire = (le, taille, type, [titre, phrase], o = {}) => out.push({ jour: le, taille, type, titre, phrase, ...o });
  dire(village.ouvert, 3, "ouverture", T.PREMIER_JOUR);
  for (const [id, le] of Object.entries(v.arrivees)) if (le !== village.ouvert && !(id === "nine" && v.arrivees.ruben === le)) dire(le, 2, `arrive-${id}`, T.ARRIVE[id], { qui: id });
  let premiers = 0;
  for (const b of v.finis) {
    if (b.niveau === 1) premiers++;
    const [titre, phrase] = T.BATI[b.id][b.niveau - 1];
    dire(b.jour, b.niveau === 1 ? 2 : b.niveau === 3 ? 1 : 0, `bati-${b.id}-${b.niveau}`, [titre, b.id === "marche" && b.niveau === 1 && T.RANGS[premiers] ? remplir(T.HUITIEME, { rang: T.RANGS[premiers] }) : phrase]);
  }
  if (v.complet) dire(v.complet, 3, "complet", T.COMPLET);
  const [a] = v.attaques, g = v.attaques.find((x) => x.grande);
  if (a && !a.grande) dire(a.jour, 2, "vague", a.crans ? T.ATTAQUE.casse : v.finis.some((b) => b.id === "remparts" && b.jour <= a.jour) ? T.ATTAQUE.tient : T.ATTAQUE.tientSans);
  if (g) dire(g.jour, 1, "grande-ombre", T.ATTAQUE.geant);
  for (const m of v.moments) { const x = MOMENTS.find((k) => k.id === m.id); if (x) dire(m.jour, 0, `moment-${m.id}`, [T.MOMENT[x.qui[0]][x.rang], T.MOMENT_TEXTE[x.id]], { fort: x.reste ? 1 : 0 }); }
  for (const [id, le] of Object.entries(v.changes)) {
    const [genre, nom, an] = id.split("-"), rang = (Number(an) - premiere) % 3, fete = genre === "fete" && FETES.find((f) => f.id === nom), t = TEMPS_QUI_PASSE.find((x) => x.id === id);
    if (fete) dire(le, 1, id, [T.FETES[nom][0], T.FETES[nom][1][(Number(an) - premiere) % fete.ans.length]]);
    else if (genre === "saison" && T.SAISONS[nom]) dire(le, 0, id, [T.SAISON[nom], T.SAISONS[nom][rang]]);
    else if (t && T.TEMPS[id]) dire(le, 0, id, [T.TEMPS[id], T.TEMPS_TEXTE[id]]);
  }
  return { v, out };
}
return { duVillage };
  })();
  M["phrases/depuis-titan.mjs"] = (() => {
/* D'une séance de TITAN (js/training-store.js, mobile/src/core/types.ts) aux seules choses dont une phrase a besoin.
   Pur : aucune horloge, aucun stockage, aucun appel. Ce qui n'a pas été mesuré vaut null, et n'est jamais deviné.
   Ni note, ni ressenti, ni fréquence cardiaque, ni lieu, ni tracé ne passent d'ici aux phrases. */
const nombre = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const positif = (v) => { const n = nombre(v); return n !== null && n > 0 ? n : null; };
const horloges = new Map();
function horloge(fuseau) {
  if (!horloges.has(fuseau)) {
    let h = null;
    try { h = new Intl.DateTimeFormat("en-US", { timeZone: fuseau, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }); } catch { /* fuseau inconnu */ }
    horloges.set(fuseau, h);
  }
  return horloges.get(fuseau);
}
/** Le jour et la minute du jour, à l'horloge de la séance ; Paris quand son fuseau manque, comme TitanTraining.dayOf. */
function moment(ms, fuseau) {
  const p = {};
  for (const { type, value } of ((fuseau && horloge(fuseau)) || horloge("Europe/Paris")).formatToParts(new Date(ms))) p[type] = value;
  return { jour: `${p.year}-${p.month}-${p.day}`, minute: (Number(p.hour) % 24) * 60 + Number(p.minute) };
}
const lignes = (ex) => (Array.isArray(ex?.setRows) ? ex.setRows : []).filter((r) => ex.kind !== "hold" && positif(r?.reps));
const sansAccent = (v) => String(v ?? "").trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** @param {any} log Une ligne du journal. @returns {object|null} null : effacée, illisible, ou partie d'une séance déjà comptée. */
function seanceDeTitan(log) {
  const debut = Date.parse(log?.date), d = log?.details || {};
  if (!log || !log.sport || log.archived_at || log.partieDe || !Number.isFinite(debut)) return null;
  const { jour, minute } = moment(debut, d.timezone);
  const minutes = positif(d.duration) ?? positif(d.val2) ?? positif(d.gpxStats?.movingMinutes) ?? (log.unit === "min" ? positif(log.val) : log.unit === "h" ? positif(log.val) && log.val * 60 : null);
  const km = log.unit === "km" && !d.extras?.distance_unknown ? positif(log.val) : null, metres = log.unit === "m" ? positif(log.val) : null;
  const series = (Array.isArray(d.exercises) ? d.exercises : []).flatMap(lignes), charge = Math.max(0, ...series.map((r) => nombre(r.weight) || 0));
  const sports = new Set((Array.isArray(d.structure?.parts) ? d.structure.parts : []).map((p) => p?.sport).filter((s) => s && s !== "transition"));
  const refusee = Boolean(log.is_suspicious) || ["rejected", "flagged", "pending_review"].includes(String(log.status || "")) || log.syncStatus === "error";
  const vite = km && minutes ? km / (minutes / 60) > 120 : false;
  return {
    id: String(log.client_event_id || d.client_event_id || log.id || log.date), sport: String(log.sport), debut, jour,
    /* « Maintenant » compte l'heure depuis la saisie, et une date sans heure devient midi : seule l'heure d'une montre ou du GPS est sûre. */
    minute: ["file", "track"].includes(d.zoneSource) || (d.gps && typeof d.gps === "object") ? minute : null,
    minutes, km, metres, denivele: positif(d.elevation) ?? positif(d.gpxStats?.ascent),
    terrain: `${sansAccent(d.extras?.surface)}|${sansAccent(d.extras?.terrain)}`,
    series: series.length, charge: charge > 0 ? charge : null,
    ensemble: Boolean(d.together), dehors: Boolean(d.hasGpx || d.gps), plusieurs: sports.size > 1,
    /** Une séance refusée, en vérification ou impossible ne se commente pas. Elle empêche seulement de dire « jamais ». */
    valable: !refusee && !vite && !(minutes > 1440),
  };
}
return { seanceDeTitan };
  })();
  M["memoire/mesures.mjs"] = (() => {
/* Un temps sur une distance, seulement quand la séance le prouve. Rien n'est estimé : ni allure moyenne prolongée, ni règle de trois.
   Deux preuves, et pas une de plus. « En 29 min au plus » veut dire : cette distance a vraiment été couverte dans ce temps, arrêts compris.
     1. La séance entière : 5,2 km en 29 min contiennent forcément 5 km en moins de 29 min.
     2. Les kilomètres d'une montre (details.gpxStats.splits) : cinq kilomètres entiers qui se suivent. Une montre en pause n'y compte pas le temps
        d'arrêt : on ajoute donc toute la pause de la séance. Sans la durée totale, on ne sait pas : rien.
   Une sortie enregistrée par le GPS de TITAN ne garde pas ses kilomètres avec la séance (js/app/sortie-model.js) : seule la première preuve lui sert.
   Pur : aucune horloge, aucun stockage, aucun appel. */
const { seanceDeTitan } = M["phrases/depuis-titan.mjs"];
const { genreDe } = M["phrases/sports.mjs"];

const positif = (v) => (v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : null);
/** Un GPS qui affiche 5,00 km a pu mesurer 4,996 : l'arrondi de l'écran, rien de plus. */
const ARRONDI = 0.005;

/** @param {any} log Une ligne du journal. @returns {(km: number) => number|null} Des minutes, arrêts compris, ou null quand rien ne le prouve. */
function tempsSur(log) {
  const d = log?.details || {}, g = d.gpxStats || {}, note = positif(d.duration) ?? positif(d.val2), ecoule = positif(g.elapsedMinutes), bouge = positif(g.movingMinutes);
  const km = log?.unit === "km" && !d.extras?.distance_unknown ? positif(log.val) : log?.unit === "m" ? positif(log.val) && log.val / 1000 : null;
  // Arrêts compris : la montre d'abord. Une durée notée à la main n'est jamais raccourcie par le fichier, ni l'inverse : la plus longue des deux.
  const total = ecoule || note ? Math.max(ecoule || 0, note || 0) : null;
  const pause = ecoule && bouge ? Math.max(0, ecoule - bouge) : null;
  const entiers = (Array.isArray(g.splits) ? g.splits : []).map((s) => ({ i: Number(s?.index), km: Number(s?.distanceKm), s: positif(s?.durationSeconds) }));
  return (sur) => {
    const preuves = [];
    if (km && total && km + ARRONDI >= sur) preuves.push(total);
    if (pause !== null) {
      const n = Math.ceil(sur);
      for (let k = 0; k + n <= entiers.length; k++) {
        const suite = entiers.slice(k, k + n);
        if (suite.every((x, j) => x.s && x.km >= 0.999 && x.km <= 1.001 && x.i === suite[0].i + j)) preuves.push(suite.reduce((a, x) => a + x.s, 0) / 60 + pause);
      }
    }
    return preuves.length ? Math.min(...preuves) : null;
  };
}

/** Les distances dont on garde un temps, et les paliers, en minutes. Le tapis n'en a pas : la machine ne mesure pas la personne. */
const PALIERS = Object.freeze({
  course: { 5: [40, 35, 30, 25, 22, 20, 18, 16], 10: [80, 70, 60, 55, 50, 45, 40, 36, 33], 21.1: [150, 135, 120, 105, 90, 80, 72], 42.2: [300, 270, 240, 210, 180, 160] },
  natation: { 1: [35, 30, 25, 20, 17, 15] },
});
const VRAIE = { 21.1: 21.0975, 42.2: 42.195 };
/** Plus vite que les meilleurs du monde : une erreur de montre, on n'en parle pas. */
const PLANCHER = { course: 2.4, natation: 8 }; // minutes par kilomètre

/** Une séance telle que la mémoire la lit : celle des phrases, avec les temps prouvés. { "5": 28.7, … } */
function seanceDeSouvenir(log) {
  const s = seanceDeTitan(log);
  if (!s) return null;
  const f = { course: "course", trail: "course", natation: "natation", "eau-libre": "natation" }[genreDe(s.sport)], temps = {};
  if (f && !s.plusieurs) {
    const lire = tempsSur(log);
    for (const sur of Object.keys(PALIERS[f])) { const km = VRAIE[sur] || Number(sur), t = lire(km); if (t && t / km >= PLANCHER[f]) temps[sur] = Math.round(t * 100) / 100; }
  }
  return { ...s, temps };
}
return { tempsSur, PALIERS, seanceDeSouvenir };
  })();
  M["memoire/textes-bulles.mjs"] = (() => {
/* Ce qui s'écrit sur une bulle de l'arbre, quand on l'ouvre, et autour. En français d'abord ; langues/en/bulles.mjs et langues/de/bulles.mjs ont les mêmes clés.
   Un nom court : deux lignes au plus sur un téléphone.
   Clair, chaleureux, sans morale ; ni genre pour la personne, ni baisse, ni absence, ni santé, ni lieu. */
const { enChiffres } = M["memoire/mots.mjs"];

const PREMIER = {
  course: ["Première course à pied", "La toute première course de ton journal."],
  trail: ["Premier trail", "La première fois que tu quittes la route."],
  tapis: ["Première course sur tapis", "La première fois que tu cours sans bouger d’ici."],
  marche: ["Première marche", "La première marche de ton journal."],
  rando: ["Première randonnée", "La première fois que tu pars marcher pour de bon."],
  velo: ["Première sortie à vélo", "Les premiers tours de roue de ton journal."],
  "velo-salle": ["Premier vélo en salle", "Beaucoup de tours de roue, zéro virage."],
  natation: ["Première nage", "Les premières longueurs de ton journal."],
  "eau-libre": ["Première nage en eau libre", "La première fois sans ligne au fond."],
  muscu: ["Première séance de muscu", "Les premières séries de ton journal."],
  corps: ["Première séance sans matériel", "Toi, le sol, et rien d’autre."],
  danse: ["Première danse", "La première danse de ton journal."],
  grimpe: ["Première grimpe", "La première fois que tu regardes en l’air avant de partir."],
  cardio: ["Première séance de cardio", "Courte, et on s’en souvient."],
  rameur: ["Premier rameur", "Les premiers coups de rame de ton journal."],
  autre: ["Première séance {desport}", "Un sport tout neuf dans ton journal."],
};
const ARTICLE_YOGA = ["Premier yoga", "Le premier yoga de ton journal."];
const TOUTE_PREMIERE = "C’est là que tout commence.";
const DISTANCE = {
  course: { 5: ["Premier 5 km", "La première fois que tu cours 5 km dans ton journal."], 10: ["Premier 10 km", "Dix kilomètres en courant, pour la première fois."], 21.1: ["Premier semi-marathon", "21,1 km. La première fois."], 42.2: ["Premier marathon", "42,195 km. Il n’y a rien à ajouter."] },
  marche: { 10: ["Premiers 10 km à pied", "Dix kilomètres en marchant, pour la première fois."], 20: ["Premiers 20 km à pied", "Vingt kilomètres en marchant, pour la première fois."], 30: ["Premiers 30 km à pied", "Trente kilomètres en marchant, pour la première fois."] },
  velo: { 30: ["Premiers 30 km à vélo", "Trente kilomètres d’une seule sortie, pour la première fois."], 50: ["Premiers 50 km à vélo", "Cinquante kilomètres d’une seule sortie, pour la première fois."], 100: ["Premiers 100 km à vélo", "Cent kilomètres d’une seule sortie. Le compteur a pris un chiffre."], 200: ["Premiers 200 km à vélo", "Deux cents kilomètres d’une seule sortie."] },
  natation: { 0.5: ["Premiers 500 m à la nage", "Cinq cents mètres, pour la première fois."], 1: ["Premier kilomètre à la nage", "Mille mètres dans l’eau, pour la première fois."], 2: ["Premiers 2 km à la nage", "Deux kilomètres dans l’eau, pour la première fois."], 3: ["Premiers 3 km à la nage", "Trois kilomètres dans l’eau, pour la première fois."] },
};
const QUOI = { course: { 5: "5 km", 10: "10 km", 21.1: "Semi-marathon", 42.2: "Marathon" }, natation: { 1: "1 km à la nage" } };
const SOUS = "{quoi} sous {temps}";
const SOUS_PHRASE = "La première fois que tu passes sous {temps}, arrêts compris.";
const SOUS_DEDANS = "Mesuré par ta montre à l’intérieur d’une sortie de {km}. Arrêts compris.";
const RECORD = {
  "plus-loin": { course: ["{valeur} en courant", "Ta plus longue course jusque-là."], marche: ["{valeur} en marchant", "Ta plus longue marche jusque-là."], velo: ["{valeur} à vélo", "Ta plus longue sortie à vélo jusque-là."], natation: ["{valeur} à la nage", "Ta plus longue nage jusque-là."] },
  "plus-haut": ["{valeur} de montée", "Ta plus grande montée jusque-là."],
  "plus-lourd": ["{valeur} soulevés", "Ta plus grosse charge jusque-là."],
};
const COMPTE = ["{n} séance", "Il y en a eu {avant} avant celle-ci."];
/** La plus longue sortie à ce jour, et elle seule. */
const TON_RECORD = "{nom}, ton record";
const CUMUL = { pied: ["{valeur} à pied en tout", "En courant et en marchant, tout mis bout à bout."], velo: ["{valeur} à vélo en tout", "Toutes tes sorties, mises bout à bout."], natation: ["{valeur} nagés en tout", "Toutes tes longueurs, mises bout à bout."] };
const AUSSI = "Ce jour-là aussi : {liste}.";

/* ---------- ce qui s'accorde ---------- */
const ORDINAL = (n) => `${enChiffres(n)}e`;
const duree = (min) => { const s = Math.round(min * 60), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60; return h ? `${h} h ${String(m).padStart(2, "0")}` : r ? `${m} min ${String(r).padStart(2, "0")} s` : `${m} min`; };
const palier = (m) => (m < 60 ? `${m} minutes` : m % 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : m === 60 ? "une heure" : `${m / 60} heures`);
const montee = (m) => `${enChiffres(m, 0)} m de montée`;
const series = (n) => `${n} ${n > 1 ? "séries" : "série"}`;
/** Le nom d'une bulle au milieu d'une phrase. */
const petit = (t) => t[0].toLowerCase() + t.slice(1);
/** « de tennis », « d’aviron », « de BMX ». */
const sport = (nom) => { const n = /^.[a-zà-ÿ]/.test(nom) ? petit(nom) : nom; return { sport: n, desport: /^(?:[aeiouéèêâîôœ]|halt|hipp)/i.test(n) ? `d’${n}` : `de ${n}` }; };

/* ---------- l'écran ---------- */
const ECRAN = {
  titre: "Tes souvenirs", sortir: "Sortir de l’arbre", enListe: "Voir en liste", enBulles: "Voir les bulles", bulles: "Souvenirs, du plus récent au plus ancien", trier: "Trier les souvenirs",
  tris: { tout: "Tout", premieres: "Premières fois", records: "Records", sports: "Sports", village: "Village" },
  fermer: "Fermer le souvenir", seance: "Voir la séance", page: "Page de l’album", masquer: "Masquer", masque: "Souvenir masqué.", annuler: "Annuler",
  remettre: "Remettre le souvenir masqué", remettreTous: "Remettre les {n} souvenirs masqués",
  zero: "Ton premier souvenir viendra se poser ici.", seul: "Le prochain souvenir viendra se poser ici.", attend: "Tes séances arrivent encore. Tes souvenirs les suivent.",
  vide: { records: "Ton premier record viendra se poser ici.", village: "Le village se souviendra aussi.", autre: "Rien ici pour l’instant." },
};
const GROUPES = { course: "Course", velo: "Vélo", natation: "Natation", marche: "Marche", muscu: "Musculation", yoga: "Yoga", grimpe: "Grimpe", danse: "Danse", multi: "Plusieurs sports", village: "Village" };
return { PREMIER, ARTICLE_YOGA, TOUTE_PREMIERE, DISTANCE, QUOI, SOUS, SOUS_PHRASE, SOUS_DEDANS, RECORD, COMPTE, TON_RECORD, CUMUL, AUSSI, ORDINAL, duree, palier, montee, series, petit, sport, ECRAN, GROUPES };
  })();
  M["memoire/textes-souvenirs.mjs"] = (() => {
/* Les titres et les phrases des souvenirs. Une page doit rester belle relue seule, sans connaître personne : on y voit une scène, jamais une explication.
   Rien ici ne parle du corps, de la santé ni d'un lieu réel. Aucun nombre n'est écrit à la main : ceux qui changent sont entre accolades. */
const PREMIER_JOUR = ["Le premier jour", "Un feu, un puits. Isaure fait de la place sur le banc."];
/** L'arrivée de chacun : le titre, la phrase. Joren est là dès le premier jour, avec Isaure. */
const ARRIVE = {
  isaure: PREMIER_JOUR, joren: ["Joren pose ses seaux", "Il venait dire bonjour. Il n’est pas reparti."],
  marthe: ["Marthe sort ses graines", "Elle a regardé la terre avant de regarder les gens."],
  lison: ["Lison arrive", "Elle a demandé si on pouvait cuire sur le feu. On pouvait."],
  tomaz: ["Tomaz arrive", "Il a dit bonjour, puis il a posé une poutre. C’était tout son bagage."],
  ruben: ["Ruben et Nine arrivent", "Il a choisi le point le plus haut. Elle a choisi un caillou."], nine: ["Nine arrive", "Elle a choisi un caillou."],
  thais: ["Thaïs arrive", "On l’a entendue de loin : elle traînait une enclume."],
  odile: ["Odile arrive", "Elle ne faisait que passer. Elle a demandé s’il restait de la soupe."],
  solene: ["Solène arrive", "Elle suivait une odeur de menthe."],
  cyprien: ["Cyprien arrive", "Une charrette qui grince, et quelqu’un dessus qui salue tout le monde."],
  sacha: ["Sacha arrive", "On a vu une lanterne avancer toute seule dans le noir."],
  basile: ["Basile arrive", "Il a demandé combien on était. Il a sorti une marmite plus grande."],
  gil: ["Gil arrive", "Un matin, une barque était au bord de l’eau. Quelqu’un dormait dedans."],
  maia: ["Maïa arrive", "On a d’abord entendu l’air. Elle est venue après."],
  anselme: ["Anselme arrive", "Il a demandé qui avait réparé le puits. Puis il a ouvert un cahier."],
};
/** Un bâtiment fini : premier, deuxième, troisième niveau. */
const BATI = {
  tour: [["La tour est debout", "On monte y voir la route. On redescend pour la soupe."], ["La tour prend un étage", "De là-haut, on compte les cheminées."], ["La tour est finie", "On voit venir la pluie, et aussi les amis."]],
  remparts: [["Le premier rempart", "Des pieux bien droits et une porte de planches. C’est chez nous, de ce côté-là."], ["Le rempart passe à la pierre", "Aux deux angles, on a gardé les vieux pieux. La pierre avait manqué."], ["Le rempart est fini", "Quelqu’un a déjà posé un pot de fleurs dessus."]],
  auberge: [["L’auberge ouvre", "Un toit de chaume, deux tables dehors. Déjà, quelqu’un demande ce qu’on mange."], ["L’auberge s’agrandit", "On a poussé le mur. Les histoires aussi ont pris de la place."], ["L’auberge est finie", "Il y a de la lumière jusque tard."]],
  ecurie: [["L’écurie est debout", "L’âne a regardé la porte longtemps avant d’entrer."], ["L’écurie s’agrandit", "Il y a de la place pour qui viendrait."], ["L’écurie est finie", "Le matin, ça sent la paille et le pain."]],
  renard: [["Une tanière pour le renard", "Il a fait semblant de ne pas la voir. Le lendemain, il dormait dedans."], ["La tanière a grandi", "Le renard en a fait le tour, comme si c’était normal."], ["La tanière est finie", "Certains soirs, on voit deux oreilles dépasser tout en haut."]],
  forge: [["La forge est debout", "Thaïs a déjà donné un prénom à l’enclume."], ["La forge s’agrandit", "On l’entend jusqu’au bout du pré."], ["La forge est finie", "Le soir, elle reste rouge longtemps."]],
  infirmerie: [["L’infirmerie ouvre", "Trois lits, des bocaux, et de la menthe partout."], ["L’infirmerie s’agrandit", "Il y a maintenant plus de tasses que de bocaux."], ["L’infirmerie est finie", "On y vient surtout pour parler."]],
  marche: [["Le marché ouvre", "Le sel est resté introuvable jusqu’au soir."], ["Le marché s’agrandit", "Il y a une allée de plus, et on s’y perd volontiers."], ["Le marché est fini", "On vient acheter du fil. On repart deux heures après."]],
  four: [["Le four est prêt", "Six pains, dorés de tous les côtés."]],
  moulin: [["Le moulin tourne", "Il tourne même quand personne ne regarde."]],
  scene: [["La scène est montée", "Personne n’osait monter dessus le premier."]],
};
const HUITIEME = "C’est le {rang} bâtiment. On commence à pouvoir s’y perdre.";
const RANGS = { 6: "sixième", 7: "septième", 8: "huitième", 9: "neuvième", 10: "dixième", 11: "onzième" };
const COMPLET = ["Tout est bâti", "Quelqu’un balayait des copeaux. Quelqu’un d’autre demandait ce qu’on mangeait."];
/** Les vagues de monstres : la première, puis la première avec un grand monstre. */
const ATTAQUE = {
  tient: ["La première vague de monstres", "Elle est sortie du brouillard. On a attendu au refuge, et le rempart a tenu."], tientSans: ["La première vague de monstres", "Elle est sortie du brouillard. On a attendu au refuge, et rien n’a cassé."],
  casse: ["La première vague de monstres", "Elle est sortie du brouillard. On a attendu au refuge. Puis tout le monde a pris un marteau."],
  geant: ["Le grand monstre", "Il est venu le dernier, après tous les autres. Au refuge, on s’est comptés trois fois. On était tous là."],
};
/** Une année de plus. {n} : combien de personnes vivent ici. */
const AN = [["Un an", "Il y a un an, il n’y avait ici qu’un puits cassé. Aujourd’hui, {n} personnes viennent y boire."], ["Deux ans", "Personne ne se souvient du silence."], ["Trois ans", "Les enfants des premières graines font de l’ombre."], ["Quatre ans", "On ne dit plus « le village ». On dit « chez nous »."]];
const SAISON = { hiver: "C’est l’hiver", printemps: "C’est le printemps", ete: "C’est l’été", automne: "C’est l’automne" };
/** Ce que le temps a fait tout seul (../progression/annee.mjs). Le texte vient de là ; ici, le titre. */
const TEMPS = {
  sentier: "Un sentier", mousse: "De la mousse sur le puits", "arbre-1": "Une branche de plus", nid: "Un nid", lierre: "Du lierre", "arbre-2": "De l’ombre", volets: "La couleur des portes", "taille-1": "Il manque un doigt", verger: "Un petit verger",
  banc: "Deux creux dans le banc", abeilles: "Des abeilles", "arbre-3": "Les premiers fruits", "taille-2": "Nine touche la corde", "famille-renard": "D’autres renards", "chemin-lac": "Une vraie route",
};
/** Le titre des six moments de vie de chacun ; la phrase est celle du moment (../progression/habitants.mjs). */
const MOMENT = {
  isaure: ["Deux bols", "La route", "Le deuxième bol", "Une lettre", "La porte ouverte", "Garder le feu"], joren: ["Les seaux", "Le mauvais rang", "Le pain de Lison", "Une nouvelle toute fraîche", "Le seau perdu", "La bonne date"],
  marthe: ["Le rouge-gorge", "Des pommes contre du pain", "Une rangée de plus", "La menthe partagée", "Le rang de Nine", "Un banc au potager"], lison: ["Le premier pain", "Un pain gardé au chaud", "Un vrai four", "Le pain en forme de village", "Vingt pains", "Le pain de Nine"],
  tomaz: ["Une bonne poutre", "Une marque", "Le clou tordu", "Les bras ouverts", "« Merci. »", "Son bois, son fer"], thais: ["L’enclume", "Le seau au poisson", "Sans un mot", "La louche", "La clé", "En mesure"],
  odile: ["Le fond des poches", "Des graines d’ailleurs", "Bon voyage, à midi", "Une chambre", "Après la pluie", "Le sac d’Odile"], solene: ["L’odeur de la menthe", "Par politesse", "Se taire à deux", "Les grimaces de Sacha", "De l’eau chaude", "Le fil rouge"],
  cyprien: ["Le plus beau", "Le prix du pain", "Un pari perdu", "La fausse carte", "L’enclume de poche", "Contre des cailloux"], sacha: ["De travers", "La lanterne", "Un jeu sans règles", "Pour rien", "Presque une minute", "Laisser gagner"],
  basile: ["Une chaise de plus", "Deux soupes", "L’assiette", "Une histoire d’étoiles", "Le torchon", "Les premiers menus"], ruben: ["La barque au loin", "Le nuage", "Endormi debout", "Un caillou là-haut", "La pluie", "Descendre pour la soupe"],
  nine: ["Des cailloux", "Le caillou planté", "La taille de Nine", "Un marteau de poche", "Écrire son nom", "Une marque plus haute"], gil: ["À demain", "Parler d’eau", "Écouter le lac", "Le poisson de demain", "Des algues", "Deux places dans la barque"],
  maia: ["La note du seau", "Danser lentement", "Pour le lac", "D’en haut et d’en bas", "Un air ancien", "L’air du village"], anselme: ["Les lunettes", "Deux souvenirs", "Dans la farine", "Un nom sur le mur", "Le secret de Tomaz", "Depuis le puits"],
};

/** La même arrivée, quand la page a déjà le titre d'un grand jour de sport. */
const AUSSI = {
  marthe: "Marthe est arrivée. Elle a regardé la terre avant de regarder les gens.", lison: "Lison est arrivée. Elle a demandé si on pouvait cuire sur le feu.", tomaz: "Tomaz est arrivé. Il a posé une poutre.",
  ruben: "Ruben et Nine sont arrivés. Il a choisi le point le plus haut. Elle a choisi un caillou.", nine: "Nine est arrivée. Elle a choisi un caillou.", thais: "Thaïs est arrivée. Elle traînait une enclume.",
  odile: "Odile est arrivée. Elle a demandé s’il restait de la soupe.", solene: "Solène est arrivée. Elle suivait une odeur de menthe.", cyprien: "Cyprien est arrivé, sur une charrette qui grince.",
  sacha: "une lanterne a avancé toute seule dans le noir. C’était Sacha.", basile: "Basile est arrivé. Il a sorti une marmite plus grande.", gil: "Gil est arrivé. Il dormait dans sa barque.",
  maia: "Maïa est arrivée. On avait entendu sa musique avant.", anselme: "Anselme est arrivé. Il a demandé qui avait réparé le puits.",
};

/* ---------------------------------------------------------------- le sport */
const FEM = { course: "course", marche: "marche", velo: "sortie à vélo", natation: "nage" };
const EN = { course: "en courant", marche: "en marchant", velo: "à vélo", natation: "à la nage" };
const PREMIERE = { course: "Une première course", marche: "Une première marche", velo: "Une première sortie à vélo", natation: "Une première nage", muscu: "Une première séance de musculation", yoga: "Une première séance de yoga", danse: "Une première séance de danse", grimpe: "Une première séance d’escalade" };
const NOUVELLE = { course: "La première course", marche: "La première marche", velo: "La première sortie à vélo", natation: "La première nage" };
const maj = (t) => t[0].toUpperCase() + t.slice(1), min = (t) => t[0].toLowerCase() + t.slice(1);
/** À tour de rôle : la deuxième « plus longue course » n'a pas la phrase de la première. */
const tour = (k, ...l) => l[k % l.length];
/** k : la combien de ce genre. Rend [titre, phrase, la même chose quand le village a le titre (« Le même jour, … ») ou null, ce qui reste devant une phrase du village]. */
const SPORT = {
  premiere: () => ["Ta première séance", "Le feu était déjà allumé.", "ta première séance."],
  compte: ({ nombre, date, k }) => [`${nombre} séances`, tour(k, `La toute première, c’était le ${date}.`, `Tout a commencé le ${date}, sans faire de bruit.`, `Il y a eu le ${date}. Et puis toutes les autres.`, `Depuis le ${date}, chacune a laissé quelque chose ici.`, `La première date du ${date}. Celle-ci lui ressemble un peu.`), null],
  retour: ({ k }) => ["Te revoilà", tour(k, "Quelqu’un a poussé le banc pour te faire de la place.", "Il restait de la soupe, comme par hasard.", "Ta chaise n’avait pas bougé."), "tu reprenais. On avait gardé ta place."],
  "nouveau-sport": ({ famille, jour, k }) => [PREMIERE[famille] || "Un sport tout neuf", tour(k, `C’était un ${jour}. On a ouvert une page exprès.`, `Un ${jour}. On ne savait pas encore ce que ça donnerait.`, `Un ${jour}, juste pour voir.`), PREMIERE[famille] ? `${min(PREMIERE[famille])}.` : "un sport tout neuf."],
  seuil: ({ famille, seuil, valeur, jour }) => { const x = { course: `ton premier ${seuil} km`, marche: `ta première marche de ${seuil} km`, velo: `ta première sortie de ${seuil} km à vélo`, natation: `tes premiers ${seuil} m à la nage` }[famille]; return [maj(x), `${valeur} exactement, un ${jour}.`, `${x}.`]; },
  "plus-loin": ({ famille, valeur, jour, k }) => [`${valeur} ${EN[famille]}`, `Un ${jour}, ta plus longue ${FEM[famille]} jusque-là. ${tour(k, "On avait laissé une lanterne allumée.", "On en a parlé jusqu’au dessert.", "Il restait du pain, et on l’avait gardé.", "La route avait l’air plus courte, au retour.", "Quelqu’un a voulu voir ça sur une carte.", "Le banc n’a jamais semblé aussi bon.", "Tout le monde a demandé comment c’était, là-bas.", "Personne n’a rien dit, mais on a sorti le fromage.", "Le soir, on t’a laissé le meilleur bout du banc.", "On a voulu savoir ce qu’il y avait au bout.", "La soupe avait attendu au chaud.", "Quelqu’un avait compté les virages. Pas toi.")}`, `ta plus longue ${FEM[famille]} : ${valeur}.`, `Ta plus longue ${FEM[famille]} jusque-là.`],
  "plus-lourd": ({ valeur, jour, k }) => [`${valeur} soulevés`, `Un ${jour}, ta plus grosse charge jusque-là. ${tour(k, "Le sol n’a rien dit.", "Une poutre s’est sentie légère.", "Reposée tout doucement.", "Même l’enclume a regardé.", "Deux personnes ont essayé de soulever pareil. Elles se sont assises.", "On a pesé Joren et ses deux seaux, pour comparer.", "Un petit bruit sourd, puis le calme.")}`, `ta plus grosse charge : ${valeur}.`, "Ta plus grosse charge jusque-là."],
  "plus-haut": ({ valeur, jour, k }) => [`${valeur} de montée`, `Un ${jour}, ta plus grande montée jusque-là. ${tour(k, "Et puis la descente.", "De là-haut, on devait tout voir.", "Le vent était du voyage.")}`, `ta plus grande montée : ${valeur}.`, "Ta plus grande montée jusque-là."],
  cap: ({ quoi, valeur, mois, k }) => [`${valeur} ${quoi} en tout`, tour(k, `Depuis ${mois}, sans se presser.`, `Depuis ${mois}, un bout de chemin après l’autre.`, `Tout ça depuis ${mois}. Bout à bout, ça ferait une belle route.`, `Depuis ${mois}. On a cherché sur une carte : ça dépasse.`, `Depuis ${mois}. Personne ne l’a vu passer, sauf la route.`), `${valeur} ${quoi} en tout, depuis ${mois}.`],
  semaines: ({ nombre, k }) => [`${nombre} semaines`, tour(k, "C’est le nombre de semaines où tu as bougé. Pas forcément de suite.", "Autant de semaines où tu as bougé. Autant de dimanches pour en parler.", "Des semaines où tu as bougé, chacune à sa façon.", "Des pleines, des petites. Toutes les semaines où tu as bougé comptent pareil.", "Des semaines où tu as bougé. Celles d’avant et celles d’après attendent leur tour."), null],
  annee: ({ famille, an, jour, k }) => [`${NOUVELLE[famille]} de ${an}`, tour(k, `Un ${jour}. On n’avait rien oublié.`, `Un ${jour}. L’année pouvait commencer.`, `Un ${jour}. Ça sentait le neuf.`), null],
};
/** Un mois où il ne s'est presque rien passé garde quand même un jour. Six par mois, à tour de rôle : trois ans sans reprise. */
const ORDINAIRE = [
  ["Dans la neige, des traces de pattes tournaient autour de la marmite.", "Il faisait nuit tôt. Il y avait de la lumière partout.", "Le puits avait un chapeau de neige, ou presque.", "On a trouvé un gant. Personne ne l’a réclamé.", "Le pain était encore chaud. La journée était faite.", "On entendait la neige tomber du toit, par paquets."],
  ["Une odeur de beurre, sans qu’on sache d’où.", "Le ciel est resté blanc jusqu’au soir. On a joué aux cartes.", "Les bottes séchaient en rang devant le feu.", "Un rouge-gorge est entré, a fait le tour, est ressorti.", "Il a fait jour un peu plus longtemps. Tout le monde l’a remarqué.", "On a raconté trois fois la même histoire. Elle change toujours."],
  ["On a ressorti le banc au soleil. Il y a eu la queue.", "Il a plu, puis non, puis si. On a laissé le linge.", "Un seau oublié dehors s’est rempli tout seul.", "La boue gardait les pas de tout le monde.", "On a mis le nez dehors, et on y est resté.", "Une giboulée. On s’est serrés à cinq sous le même toit."],
  ["Le pré a changé de vert dans la semaine.", "On a mangé dehors, avec les manteaux.", "Quelqu’un sifflait. On n’a jamais su qui.", "Il y avait des pétales jusque dans la soupe.", "On a cherché le coucou. Il chantait juste au-dessus.", "Un merle a découvert le potager. Il a invité du monde."],
  ["On a dormi sans rien fermer. L’air sentait l’herbe.", "Une chaise a passé la journée à suivre le soleil.", "Il y avait des hannetons, et beaucoup d’avis sur les hannetons.", "Ça sentait l’herbe coupée d’un bout à l’autre.", "On a oublié d’allumer les lanternes. Il faisait trop beau.", "Quelqu’un a dormi contre le mur, puis de l’autre côté, pour l’ombre."],
  ["À dix heures du soir, il faisait encore jour.", "Il y avait des noyaux de cerise partout.", "On a parlé bas, parce que quelqu’un dormait déjà dehors.", "Quelqu’un a dit qu’il ferait chaud. Il a fait chaud.", "On a mis les pieds dans l’eau. Personne n’est allé plus loin.", "Des lucioles, cinq ou six. On a éteint pour les voir."],
  ["Le puits était l’endroit le plus frais. Tout le monde y avait à faire.", "Un orage est passé à côté. On a quand même rentré les chaises.", "La poussière du chemin gardait la trace des pas.", "On a mangé des tomates comme des pommes.", "La sieste a duré jusqu’au soir. On ne s’est pas excusés.", "Il y avait des grillons. Quand on approchait, il n’y en avait plus."],
  ["Personne ne s’est pressé. Même l’âne.", "On a compté des étoiles filantes, avec des erreurs.", "Le banc était chaud jusqu’à la nuit.", "On a ramassé des mûres. Il en est arrivé la moitié.", "Le lac était si plat qu’on voyait deux villages.", "Une guêpe a voulu goûter à tout. On l’a laissée faire."],
  ["La lumière est devenue un peu plus dorée.", "On a rentré du bois, en riant de le faire si tôt.", "Il y avait une araignée sur la porte. On a pris l’autre.", "Les hirondelles se sont mises en rang, puis elles sont parties.", "On a fait des confitures. Il y en a une qui n’a pas pris.", "Le matin, l’herbe mouillait les chaussures."],
  ["Les feuilles tombaient plus vite qu’on ne balayait.", "On a ressorti les couvertures. Elles sentaient encore l’hiver d’avant.", "La soupe est revenue. Personne ne s’est plaint.", "On a trouvé un hérisson dans le tas de feuilles. On a gardé le tas.", "Des châtaignes ont sauté hors du feu. On a sauté aussi.", "Le vent a emporté un chapeau. On l’a vu passer deux fois."],
  ["Le brouillard a mangé la route, puis l’a rendue.", "On se reconnaissait aux lanternes.", "Il a plu toute la journée. On a réparé des paniers.", "Quelqu’un a toussé dans le noir. C’était l’âne.", "On est restés à table longtemps après avoir fini.", "Il ne restait qu’une feuille à l’arbre. On a parié dessus."],
  ["Le feu a brûlé du matin au soir.", "On parlait d’une fête, à voix basse.", "Il y avait du givre sur la corde du puits.", "On a compté les couvertures. Il y en avait une de trop, et c’était très bien.", "Il a fait nuit à cinq heures. On a mangé à six.", "Une étoile très basse. C’était la lanterne d’en face."],
];
return { PREMIER_JOUR, ARRIVE, BATI, HUITIEME, RANGS, COMPLET, ATTAQUE, AN, SAISON, TEMPS, MOMENT, AUSSI, SPORT, ORDINAIRE };
  })();
  M["memoire/langues/fr-souvenirs.mjs"] = (() => {
/* Les souvenirs en français : les textes de ../textes-souvenirs.mjs et du village, et ce qui les accorde. À part : l'arbre à souvenirs n'a besoin que d'eux. Pur. */
const { FETES, SAISONS, TEMPS_QUI_PASSE } = M["progression/annee.mjs"];
const { MOMENTS } = M["progression/habitants.mjs"];
const { moisDe, nomDuJour } = M["memoire/mots.mjs"];
const S = M["memoire/textes-souvenirs.mjs"];

const parId = (l, f) => Object.fromEntries(l.map((x) => [x.id, f(x)]));
const petite = (t) => t.replace(/^(Un|Une|Le|La|Les|L’|Il|On|Des|De|Quelqu’un|Quelques|Tout|Chacun|Cette) ?/, (x) => x.toLowerCase());
const souvenirs = {
  ...S,
  CAP: { pied: "à pied", velo: "à vélo" },
  SAISONS, FETES: parId(FETES, (f) => [f.nom, f.ans]), TEMPS_TEXTE: parId(TEMPS_QUI_PASSE, (t) => t.texte), MOMENT_TEXTE: parId(MOMENTS, (m) => m.texte),
  memeJour: (texte) => `Le même jour, ${texte}`,
  /** Ce que faisait le village ce jour-là, quand le titre est pris par le sport. avecTitre : la phrase seule ne dirait pas de quoi elle parle. */
  suite: (titre, phrase, avecTitre) => `Le même jour, ${avecTitre ? `${petite(titre)}. ${phrase}` : petite(phrase)}`,
  jourDe: (jour) => `Un ${nomDuJour(jour)} de ${moisDe(jour)}`.replace(/de (?=[ao])/, "d’"),
};
return { souvenirs };
  })();
  M["memoire/langues/arbre/fr.mjs"] = (() => {
/* Ce que l'arbre à souvenirs demande au français, et rien d'autre : pas les lettres, pas le bilan. en.mjs et de.mjs rendent le même paquet. */
const mots = M["memoire/mots.mjs"];
const bulles = M["memoire/textes-bulles.mjs"];
const { souvenirs } = M["memoire/langues/fr-souvenirs.mjs"];

const fr = { code: "fr", mots, souvenirs, bulles };
return { fr };
  })();
  M["memoire/tri.mjs"] = (() => {
/* Les cinq rangements des bulles. Sans dépendance : l'écran s'en sert à chaque toucher. La liste arrive du plus récent au plus ancien, et le reste. Pur. */
const TRIS = Object.freeze(["tout", "premieres", "records", "sports", "village"]);
/** L'ordre d'un tri. « sports » range par sport, le plus présent d'abord ; les autres gardent le temps. */
function trier(liste, tri = "tout") {
  const l = liste.filter((b) => b.tris.includes(tri));
  if (tri !== "sports") return l;
  const n = {};
  for (const b of l) n[b.groupe] = (n[b.groupe] || 0) + 1;
  return [...l].sort((a, b) => n[b.groupe] - n[a.groupe] || (a.groupe < b.groupe ? -1 : a.groupe > b.groupe ? 1 : 0));
}
return { TRIS, trier };
  })();
  M["memoire/bulles.mjs"] = (() => {
/* Les bulles de l'arbre à souvenirs. Toutes les vraies premières fois, tous les paliers, tous les records et la vie du village, sans limite de nombre.
   Tout est recalculé à chaque lecture : une séance supprimée ou corrigée emporte ou corrige ses bulles. Une séance n'en fait qu'une : la plus grande
   donne le nom, les autres se lisent dedans et comptent quand même pour le tri.
   Jamais inventé : sans le journal complet, aucune première fois ni aucun record. Jamais triste : ni pause, ni retour, ni baisse, ni casse.
   La langue ne choisit rien : mêmes bulles, mêmes identifiants. L'appelant donne son paquet (langues/arbre/), pour ne charger que la sienne. Pur. */
const { genreDe } = M["phrases/sports.mjs"];
const { chronique } = M["memoire/chronique.mjs"];
const { duVillage } = M["memoire/vie-du-village.mjs"];
const { remplir } = M["memoire/mots.mjs"];
const { RECORD_ECART } = M["memoire/regles.mjs"];
const { PALIERS } = M["memoire/mesures.mjs"];
const { fr } = M["memoire/langues/arbre/fr.mjs"];
const { TRIS, trier } = M["memoire/tri.mjs"];


const COMPTES = [10, 25, 50, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000];
const CUMULS = { pied: [50, 100, 250, 500, 1000, 1500, 2000, 3000, 5000], velo: [100, 250, 500, 1000, 2000, 3000, 5000, 7500, 10000], natation: [10, 25, 50, 100, 200] };
const cumulDe = { course: "pied", marche: "pied", velo: "velo", natation: "natation" };
/** Ce que vaut chaque moment : 3 grand, 2 moyen, 1 petit. */
const GRANDS = { "course 10": 3, "course 21.1": 3, "course 42.2": 3, "velo 100": 3, "velo 200": 3, "natation 3": 3, "marche 30": 3 };
const enKm = (s) => (s.famille === "natation" ? (s.metres ? s.metres / 1000 : s.km) : s.km) || null;
const sur = (d, km) => d + 0.005 >= ({ 21.1: 21.0975, 42.2: 42.195 }[km] || Number(km));

/** Les vrais chiffres d'une séance, tels qu'ils ont été mesurés ou notés. */
function chiffres(s, { mots: { enChiffres }, bulles: T }) {
  return [enKm(s) && longueur(s, enChiffres), s.minutes && T.duree(s.minutes), s.denivele >= 50 && !["natation", "muscu"].includes(s.famille) && T.montee(s.denivele), s.charge && `${enChiffres(s.charge)} kg`, s.series && !enKm(s) && T.series(s.series)].filter(Boolean).slice(0, 3).map((x) => x.replace(/ /g, "\u00a0"));
}
const longueur = (s, enChiffres) => (s.famille === "natation" ? `${enChiffres(s.metres || s.km * 1000, 0)} m` : `${enChiffres(s.km, 2)} km`);

/** Ce que le sport a de datable : { s, id, taille, tri, nom, phrase }. */
function moments(seances, jour, complet, nomDuSport, { mots: { enChiffres }, bulles: T }) {
  const c = chronique(seances, { jour, complet }), out = [];
  if (!c.sur) return out;
  const dire = (s, id, taille, tri, nom, phrase, v = {}) => out.push({ s, id, taille, tri, nom: remplir(nom, v), phrase: remplir(phrase, v) });
  const genres = new Set(), loin = {}, vite = {}, total = {};
  c.seances.forEach((s, k) => {
    const g = genreDe(s.sport), cle = g === "yoga" || !T.PREMIER[g] ? s.sport : g, d = enKm(s), n = k + 1;
    if (!genres.has(cle) && s.famille !== "multi") {
      genres.add(cle);
      const [nom, phrase] = s.sport === "yoga" ? T.ARTICLE_YOGA : T.PREMIER[g] || T.PREMIER.autre;
      dire(s, `premier ${cle}`, k ? 2 : 3, "premieres", nom, k ? phrase : `${phrase} ${T.TOUTE_PREMIERE}`, T.sport(nomDuSport(s.sport)));
    }
    const x = T.DISTANCE[s.famille];
    if (x && d) {
      const avant = loin[s.famille] || 0, cap = Object.keys(x).map(Number).sort((a, b) => a - b).findLast((km) => sur(d, km) && !sur(avant, km));
      if (cap) dire(s, `distance ${s.famille} ${cap}`, GRANDS[`${s.famille} ${cap}`] || 2, "premieres", ...x[cap]);
      loin[s.famille] = Math.max(avant, d);
    }
    for (const [km, t] of Object.entries(s.temps || {})) {
      const cles = PALIERS[s.famille][km], avant = vite[`${s.famille} ${km}`] ?? Infinity, p = cles.findLast((m) => t < m && avant >= m);
      if (p) dire(s, `temps ${s.famille} ${km} ${p}`, 3, "records premieres", T.SOUS, sur(Number(km) + 0.1, d) ? T.SOUS_PHRASE : t < s.minutes - 0.5 ? T.SOUS_DEDANS : T.SOUS_PHRASE, { quoi: T.QUOI[s.famille][km], temps: T.palier(p), km: longueur(s, enChiffres) });
      vite[`${s.famille} ${km}`] = Math.min(avant, t);
    }
    if (COMPTES.includes(n)) dire(s, `compte ${n}`, n % 100 ? 1 : 3, "", ...T.COMPTE, { n: T.ORDINAL(n), avant: enChiffres(n - 1) });
    const q = cumulDe[s.famille];
    if (q && d) { const avant = total[q] || 0; total[q] = avant + d; const cap = CUMULS[q].findLast((m) => avant < m && total[q] >= m); if (cap) dire(s, `cumul ${q} ${cap}`, cap >= 1000 ? 3 : 1, "", ...T.CUMUL[q], { valeur: `${enChiffres(cap)} km` }); }
  });
  const dernier = {};
  for (const j of c.jalons) {
    if (!T.RECORD[j.type]) continue;
    const s = j.seance, k = `${j.type} ${j.famille || ""}`, texte = j.type === "plus-loin" ? T.RECORD[j.type][j.famille] : T.RECORD[j.type];
    if (dernier[k] !== undefined && j.n - dernier[k] < RECORD_ECART) continue; // deux records de suite n'en font qu'un
    dernier[k] = j.n;
    dire(s, `${j.type} ${s.id}`, 2, "records", ...texte, { valeur: j.type === "plus-lourd" ? `${enChiffres(j.charge)} kg` : j.type === "plus-haut" ? `${enChiffres(j.denivele, 0)} m` : longueur(s, enChiffres) });
    // « 1 575 m à la nage, ton record » : seulement si rien n'a été plus long depuis.
    if (j.type === "plus-loin" && enKm(s) >= loin[j.famille]) out.at(-1).record = true;
  }
  return out;
}

/** Qui donne son nom à la séance : une première fois passe toujours avant un temps. */
const RANG = ["premier", "distance", "temps", "plus", "cumul", "compte"];
const rang = (m) => RANG.findIndex((r) => m.id.startsWith(r));
/** Ce qui n'a pas sa place dans une bulle : une vague de monstres raconte des dégâts, une saison revient toute seule. */
const PAS_ICI = /^(vague|saison-)/;

/**
 * Toutes les bulles, de la plus récente à la plus ancienne.
 * @param {object} o
 * @param {object[]} o.seances  Lues par seanceDeSouvenir() de mesures.mjs. Une séance sans « temps » marche aussi : elle n'a pas de bulle de temps.
 * @param {boolean} o.complet  La liste contient tout le journal.
 * @param {string} o.jour  Aujourd'hui, AAAA-MM-JJ.
 * @param {object|null} [o.village]  Comme pour souvenirs(). null : pas de village, seulement le sport.
 * @param {string[]} [o.masques]  Les identifiants masqués par la personne.
 * @param {(sport: string) => string} [o.nomDuSport]  Le nom d'un sport, dans la langue du paquet.
 * @param {object} [o.langue]  Le paquet de langue : fr, en ou de de langues/arbre/.
 * @returns {{ id: string, quoi: string, jour: string, nom: string, phrase: string, chiffres: string[], taille: 1|2|3, tris: string[], groupe: string, seance: string|null }[]}
 *   id : la séance ou le moment du village. Il ne change pas quand le nom de la bulle change : un souvenir masqué le reste. quoi : ce qui lui donne son nom.
 */
function bulles({ seances, complet, jour, village = null, masques = [], nomDuSport = (s) => s, langue = fr }) {
  const T = langue.bulles;
  const parSeance = new Map(), out = [], caches = new Set(masques);
  for (const m of moments(seances, jour, complet, nomDuSport, langue)) (parSeance.get(m.s.id) || parSeance.set(m.s.id, []).get(m.s.id)).push(m);
  for (const liste of parSeance.values()) {
    const [m, ...reste] = liste.sort((a, b) => rang(a) - rang(b) || b.taille - a.taille), s = m.s;
    const autres = reste.filter((x) => !(x.id.startsWith("plus-loin") && liste.some((y) => y.id.startsWith("distance")))).map((x) => T.petit(x.nom));
    out.push({
      id: `seance ${s.id}`, quoi: m.id, jour: s.jour, debut: s.debut, nom: m.record ? remplir(T.TON_RECORD, { nom: m.nom }) : m.nom, phrase: autres.length ? `${m.phrase} ${remplir(T.AUSSI, { liste: autres.join(", ") })}` : m.phrase, chiffres: chiffres(s, langue),
      taille: Math.max(...liste.map((x) => x.taille)), tris: ["tout", "sports", ...new Set(liste.flatMap((x) => x.tri.split(" ")).filter(Boolean))], groupe: s.famille, genre: genreDe(s.sport), seance: s.id,
    });
  }
  if (village) for (const v of duVillage(village, jour, langue).out) {
    if (PAS_ICI.test(v.type) || v.taille < 1) continue;
    out.push({ id: `village ${v.type}`, quoi: `village ${v.type}`, jour: v.jour, debut: Date.parse(`${v.jour}T21:00:00Z`), nom: remplir(v.titre, {}), phrase: remplir(v.phrase, {}), chiffres: [], taille: v.taille, tris: ["tout", "village"], groupe: "village", genre: "village", seance: null });
  }
  return out.filter((b) => !caches.has(b.id)).sort((a, b) => b.debut - a.debut || (a.id < b.id ? -1 : 1));
}

/**
 * Ce que l'écran de l'arbre reçoit (arbre/vue.mjs) : tout est déjà écrit, rien à calculer, et l'objet passe tel quel dans un message.
 * @param {object} o  Comme bulles(), sauf masques, et :
 * @param {string[]} [o.masques]  Rendus tels quels à l'écran, qui sait les remettre. Un souvenir masqué part avec les autres, jamais ailleurs.
 * @param {string[]} [o.pages]  Les jours des pages de l'album, dans l'ordre. Vide : aucun bouton « Page de l'album ».
 */
function arbreSouvenirs({ masques = [], pages = [], langue = fr, nomDuSport = (s) => s, ...o }) {
  const { mots: { dateDe, grand, moisDe }, bulles: T } = langue, la = new Set(pages);
  const souvenirs = bulles({ ...o, nomDuSport, langue }).map(({ debut, ...b }) => {
    const an = b.jour.slice(0, 4);
    return { ...b, date: `${dateDe(b.jour)} ${an}`, mois: `${grand(moisDe(b.jour))} ${an}`, rayon: T.GROUPES[b.groupe] || grand(nomDuSport(b.groupe)), page: la.has(b.jour) };
  });
  const ids = new Set(souvenirs.map((b) => b.id));
  return { langue: langue.code, textes: T.ECRAN, attend: !o.complet, souvenirs, masques: masques.filter((id) => ids.has(id)) };
}
return { TRIS, trier, bulles, arbreSouvenirs };
  })();
  M["memoire/acces.mjs"] = (() => {
/* Ce qui est gratuit et ce qui est dans TITAN+. Une seule table, lue par tout le monde : ni écran, ni serveur ne redécide.
   La mémoire se calcule pour tous, dès le premier jour : quelqu'un qui s'abonne après un an trouve son année entière.
   À la résiliation, rien de reçu n'est repris. TITAN+ n'ajoute ni pièce, ni étape, ni vitesse : il ne fait que relire.
   Un compte Coach ou Coach Ultra comprend TITAN+ : c'est l'appelant qui le sait. Pur. */
const TOUS = "gratuit", ABONNES = "titan+";
const ACCES = Object.freeze({
  boite: { pour: TOUS, nom: "La boîte aux lettres, et ce qu’elle contient déjà" },
  mot: { pour: TOUS, nom: "Le mot de chaque habitant quand il arrive" },
  souvenirLong: { pour: TOUS, nom: "Les habitants qui se souviennent de plus loin" },
  registre: { pour: TOUS, nom: "Le registre des habitants" },
  temps: { pour: TOUS, nom: "Le temps de construction" },
  arbre: { pour: TOUS, nom: "L’arbre, ses lanternes, la date et le nom de chaque souvenir" },
  premierePage: { pour: TOUS, nom: "La première page de l’album, entière" },
  lettre: { pour: ABONNES, garde: true, nom: "Les lettres des habitants" },
  bilan: { pour: ABONNES, garde: true, nom: "Le bilan du mois d’Isaure" },
  page: { pour: ABONNES, garde: true, nom: "Les pages de l’album" },
  film: { pour: ABONNES, garde: false, nom: "Le film de l’album" },
});
/**
 * Peut-on l'ouvrir ? { oui, partage } : partage, si on peut aussi l'envoyer à quelqu'un.
 * @param {keyof typeof ACCES} quoi
 * @param {{ plus?: boolean, garde?: boolean }} [o]  plus : TITAN+ en cours. garde : cette lettre a déjà été reçue, cette page déjà ouverte.
 */
function acces(quoi, { plus = false, garde = false } = {}) {
  if (!Object.hasOwn(ACCES, quoi)) throw new TypeError(`inconnu : ${quoi}`);
  const a = ACCES[quoi], oui = a.pour === TOUS || plus || (a.garde && garde);
  return { oui, partage: oui && ["page", "premierePage", "lettre", "bilan", "film"].includes(quoi) };
}
/** Une page de l'album : la première est à tout le monde. */
const accesPage = (souvenirs, jour, o) => acces(souvenirs[0]?.jour === jour ? "premierePage" : "page", o);
/** De nouvelles lettres n'arrivent qu'avec TITAN+. En attendant, rien ne s'accumule et rien n'est annoncé : une lettre parle du jour où elle part. */
const recoitDesLettres = ({ plus = false } = {}) => plus;
return { TOUS, ABONNES, ACCES, acces, accesPage, recoitDesLettres };
  })();
  const api = Object.assign({ M }, M["memoire/langues/arbre/fr.mjs"], M["memoire/acces.mjs"], M["memoire/mesures.mjs"], M["memoire/bulles.mjs"]);
  root.TitanVillageSouvenirs = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
