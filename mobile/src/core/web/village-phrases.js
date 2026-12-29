/* TITAN · Le village : ce que disent les habitants quand on les touche. PRODUIT par tools/build-village.mjs depuis tools/grand-jeu/ : ne pas modifier ici.
   Pur : ni page, ni réseau, ni horloge, ni hasard. Sert au site et à l'application (copie dans mobile/src/core/web/). */
(function (root) {
  "use strict";
  const M = {};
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
  M["phrases/situations.mjs"] = (() => {
/* Les situations, de la plus rare à la plus courante. rang 1 : un jalon. 2 : un progrès mesuré. 3 : un trait de la séance ou de la semaine.
   4 : le sport, ou le lendemain. 5 : ce qui est toujours vrai. La fonction prend le plus petit rang où l'habitant a quelque chose à dire.
   RARES : TITAN récompense la régularité, jamais le surentraînement. Ces réactions sont tendres, sans admiration, et sortent peu.
   Ajouter une situation : une ligne ici, puis des phrases dans voix/. L'ordre d'ici est celui de PHRASES.md. */
const { AUSSI } = M["phrases/sports.mjs"];

const APIED = ["course", "trail", "tapis", "marche", "rando"], EN_ROUTE = ["course", "trail", "marche", "rando", "velo"];
const RARES = ["semaine-pleine", "deux-jours", "deux-fois"];
const est = (...genres) => (f) => genres.includes(f.genre);
const sport = (g) => (f) => Boolean(f.recente) && (f.genre === g || AUSSI[f.genre] === g);
const jour = (nom) => (f) => f.nomDuJour === nom && f.age <= 7;
const nouveau = (famille) => (f) => Boolean(f.premierDuSport) && f.famille === famille;

const SITUATIONS = [
  ["aucune", 1, "Aucune séance encore", (f) => f.aucune],
  ["absence", 1, "Rien depuis deux semaines ou plus", (f) => Boolean(f.absence)],
  ["retour", 1, "Une séance après une longue pause", (f) => Boolean(f.retour) && f.age <= 6],

  ["premiere", 1, "La toute première séance", (f) => f.total === 1],
  ["deuxieme", 1, "La deuxième séance", (f) => f.total === 2],
  ["cap10", 1, "La dixième séance", (f) => f.total === 10],
  ["cap50", 1, "La cinquantième séance", (f) => f.total === 50],
  ["cap100", 1, "La centième séance", (f) => f.total === 100],
  ["premier-5", 1, "Premier 5 km en courant", (f) => f.famille === "course" && f.premiereDe?.(5, 7.5)],
  ["premier-10", 1, "Premier 10 km en courant", (f) => f.famille === "course" && f.premiereDe?.(10, 15)],
  ["premier-semi", 1, "Premier semi-marathon", (f) => f.famille === "course" && f.premiereDe?.(21, 25)],
  ["premier-marathon", 1, "Premier marathon", (f) => f.famille === "course" && f.premiereDe?.(42, 45)],
  ["velo-50", 1, "Première sortie à vélo de 50 km", (f) => f.genre === "velo" && f.premiereDe?.(50, 75)],
  ["velo-100", 1, "Première sortie à vélo de 100 km", (f) => f.genre === "velo" && f.premiereDe?.(100, 130)],
  ["nage-1000", 1, "Premier kilomètre à la nage", (f) => f.famille === "natation" && f.premiereDe?.(1000, 1500)],
  ["premier-course", 1, "Première course", nouveau("course")],
  ["premier-velo", 1, "Premier vélo", nouveau("velo")],
  ["premier-nage", 1, "Première natation", nouveau("natation")],
  ["premier-muscu", 1, "Première musculation", (f) => nouveau("muscu")(f) && f.genre === "muscu"],
  ["premier-yoga", 1, "Premier yoga, Pilates ou étirements", nouveau("yoga")],
  ["premier-grimpe", 1, "Première escalade", nouveau("grimpe")],
  ["premier-sport", 1, "Premier essai d’un autre sport", (f) => Boolean(f.premierDuSport) && !["course", "marche", "velo", "natation", "muscu", "yoga", "grimpe"].includes(f.famille)],

  ["allure-record", 2, "Meilleure allure sur cette distance", (f) => Boolean(f.recordAllure) && est(...APIED)(f)],
  ["longue-course", 2, "Plus longue course", (f) => Boolean(f.plusLoin) && est("course", "trail")(f)],
  ["longue-velo", 2, "Plus longue sortie à vélo", (f) => Boolean(f.plusLoin) && f.genre === "velo"],
  ["longue-marche", 2, "Plus longue marche", (f) => Boolean(f.plusLoin) && f.famille === "marche"],
  ["longue-nage", 2, "Plus longue nage", (f) => Boolean(f.plusLoin) && f.famille === "natation"],
  ["longue-duree", 2, "Plus longue séance d’un sport", (f) => Boolean(f.plusLong)],
  ["charge-record", 2, "Jamais soulevé aussi lourd", (f) => Boolean(f.plusLourd)],
  ["denivele-record", 2, "Jamais autant de montée", (f) => Boolean(f.plusHaut) && est(...EN_ROUTE)(f)],
  ["allure-mieux", 2, "À pied, plus vite que d’habitude", (f) => Boolean(f.plusVite) && est(...APIED)(f)],
  ["velo-vite", 2, "À vélo, plus vite que d’habitude", (f) => Boolean(f.plusVite) && f.genre === "velo"],
  ["nage-vite", 2, "À la nage, plus vite que d’habitude", (f) => Boolean(f.plusVite) && f.famille === "natation"],

  ["semaine-1", 3, "Première séance de la semaine", (f) => f.cetteSemaine && f.dansLaSemaine === 1],
  ["semaine-2", 3, "Deuxième séance de la semaine", (f) => f.cetteSemaine && f.dansLaSemaine === 2],
  ["semaine-3", 3, "Troisième séance de la semaine", (f) => f.cetteSemaine && f.dansLaSemaine === 3],
  ["semaine-pleine", 3, "Cinq séances ou plus dans la semaine", (f) => f.cetteSemaine && f.dansLaSemaine >= 5],
  ["deux-jours", 3, "Deux jours de suite", (f) => f.recente && f.deuxJours],
  ["deux-fois", 3, "Deux séances le même jour", (f) => f.recente && f.deuxFois],
  ["regularite", 3, "Au moins quatre semaines de suite", (f) => f.cetteSemaine && f.semainesDeSuite >= 4],
  ["plusieurs-sports", 3, "Plusieurs sports dans la semaine", (f) => f.cetteSemaine && f.sportsDeLaSemaine >= 2],
  ["retour-sport", 3, "Un sport retrouvé", (f) => f.recente && f.retourSport],
  ["ensemble", 3, "Une séance à plusieurs", (f) => f.recente && f.ensemble],
  ["allure-egale", 3, "Même allure que d’habitude", (f) => Boolean(f.memeAllure) && est(...APIED)(f)],
  ["compte-rond", 3, "Une distance toute ronde", (f) => est(...EN_ROUTE, "tapis")(f) && f.enKm >= 5 && Math.abs(f.enKm / 5 - Math.round(f.enKm / 5)) < 0.0005],
  ["denivele", 3, "De la montée (300 m et plus)", (f) => est(...EN_ROUTE)(f) && f.monte >= 300 && f.monte < 1000],
  ["grand-denivele", 3, "Beaucoup de montée (1 000 m et plus)", (f) => est(...EN_ROUTE)(f) && f.monte >= 1000],
  ["plat", 3, "Un parcours tout plat", (f) => est(...EN_ROUTE)(f) && f.enKm >= 5 && f.pente !== null && f.pente <= 3],
  ["tot", 3, "Très tôt (avant 7 h)", (f) => typeof f.debut === "number" && f.debut >= 240 && f.debut < 420],
  ["tard", 3, "Tard le soir (après 21 h)", (f) => typeof f.debut === "number" && f.debut >= 1260],
  ["lundi", 3, "Un lundi", jour("lundi")],
  ["samedi", 3, "Un samedi", jour("samedi")],
  ["dimanche", 3, "Un dimanche", jour("dimanche")],
  ["courte", 3, "Une séance courte (15 minutes ou moins)", (f) => f.enMinutes >= 5 && f.enMinutes <= 15],
  ["heure-pile", 3, "Une heure pile", (f) => f.enMinutes === 60 && f.seance.minutes === 60],
  ["longue", 3, "Une longue séance (1 h 30 et plus)", (f) => f.enMinutes >= 90 && f.enMinutes < 180],
  ["tres-longue", 3, "Une très longue séance (3 h et plus)", (f) => f.enMinutes >= 180],

  ["course", 4, "Course à pied", sport("course")],
  ["marche", 4, "Marche", sport("marche")],
  ["velo", 4, "Vélo", sport("velo")],
  ["muscu", 4, "Musculation", sport("muscu")],
  ["trail", 4, "Trail", sport("trail")],
  ["tapis", 4, "Tapis de course", sport("tapis")],
  ["rando", 4, "Randonnée", sport("rando")],
  ["velo-salle", 4, "Vélo d’intérieur", sport("velo-salle")],
  ["natation", 4, "Natation", sport("natation")],
  ["eau-libre", 4, "Nage en eau libre", sport("eau-libre")],
  ["corps", 4, "Exercices sans matériel", (f) => sport("corps")(f) && !f.charges],
  ["yoga", 4, "Yoga, Pilates, étirements", sport("yoga")],
  ["danse", 4, "Danse", sport("danse")],
  ["grimpe", 4, "Escalade", sport("grimpe")],
  ["equipe", 4, "Sport d’équipe", sport("equipe")],
  ["raquette", 4, "Tennis, padel, badminton", sport("raquette")],
  ["combat", 4, "Sport de combat", sport("combat")],
  ["neige", 4, "Ski et snowboard", sport("neige")],
  ["glisse", 4, "Roller, skate, patin", sport("glisse")],
  ["bateau", 4, "Kayak, aviron, voile, surf", sport("bateau")],
  ["rameur", 4, "Rameur", sport("rameur")],
  ["cardio", 4, "HIIT, CrossFit, cours collectif", sport("cardio")],
  ["precision", 4, "Golf, tir à l’arc, pétanque", sport("precision")],
  ["cheval", 4, "Équitation", sport("cheval")],
  ["multi", 4, "Triathlon, plusieurs sports à la suite", sport("multi")],
  ["lendemain", 4, "Le lendemain, sans séance", (f) => Boolean(f.hier)],

  ["ordinaire", 5, "Une séance comme les autres", (f) => Boolean(f.recente)],
  ["calme", 5, "Un jour sans séance", (f) => Boolean(f.calme)],
].map(([id, rang, titre, vraie]) => ({ id, rang, titre, rare: RARES.includes(id), vraie: (f) => Boolean(vraie(f)) }));

const SITUATION = Object.fromEntries(SITUATIONS.map((s) => [s.id, s]));
return { SITUATIONS, SITUATION };
  })();
  M["phrases/voix/isaure.mjs"] = (() => {
// Isaure : éclaireuse, garde le feu. Phrases sèches. Elle constate, ne dit jamais « bravo » ni « il faut ». Sa joie se voit à ce qu’elle fait : une bûche, un bol de plus.
const defaut = {
  id: "isaure",
  nom: "Isaure",
  phrases: {
    aucune: ["Entre. La soupe est chaude et personne ne pose de questions."],
    absence: [
      "Te revoilà. Justement je venais de remettre une bûche.",
      "Ta place au coin du feu est libre. Je l’ai défendue contre le renard.",
    ],
    retour: ["Tu as repris. Je n’ai rien dit, mais j’ai sorti deux bols."],
    premiere: ["Ta première séance. J’ai remis une bûche, on y verra mieux."],
    deuxieme: ["Deuxième séance. J’ai sorti le bon bol."],
    cap10: ["Dix séances. Je ne compte jamais, mais là j’ai compté."],
    cap50: ["Cinquante séances. J’ai fait recompter, pour le plaisir."],
    cap100: ["Cent séances. Je vais chercher le bon bois."],
    "premier-5": ["Ton premier 5 km. Garde-le bien, moi aussi je le garde."],
    "premier-semi": ["Ton premier semi. J’ai sifflé tout bas, mais j’ai sifflé."],
    "premier-marathon": ["Ton premier marathon. Prends ma place, c’est la plus près du feu."],
    "velo-100": ["Ton premier 100 km à vélo. Je cherche quelque chose à redire, je ne trouve pas."],
    "nage-1000": ["Ton premier kilomètre à la nage. Je t’ai gardé la place près du feu."],
    "premier-muscu": [["Des poids, maintenant ? La marmite se cache déjà.", "charges"]],
    "premier-grimpe": ["Tu grimpes, c’est nouveau. Dis-moi si tu vois quelqu’un arriver."],
    "premier-sport": ["Un nouveau sport. Moi aussi, j’aime bien changer de soupe."],
    "allure-record": ["Ta meilleure allure sur cette distance. Je l’ai dit au feu, il a crépité."],
    "longue-course": ["{km} km. Tu n’avais jamais couru aussi loin, j’ai gardé la soupe au chaud."],
    "longue-marche": ["{km} km de marche, jamais autant. Une éclaireuse remarque ces choses-là."],
    "longue-duree": ["{duree}, ta plus longue dans ce sport. Le feu a tenu aussi."],
    "charge-record": ["Jamais aussi lourd. J’ai vérifié que la marmite était toujours là."],
    "allure-mieux": ["Ton allure {deQuand}. J’ai levé le nez de la soupe, et c’est rare."],
    "nage-vite": ["Plus vite que d’habitude dans l’eau. Je ne demande pas quel poisson te suivait."],
    "semaine-pleine": ["Assieds-toi. C’est au tour de la soupe de travailler."],
    "semaine-2": [
      "Deux cette semaine. J’ai souri, ne le répète pas.",
      "Deuxième de la semaine. La soupe a meilleur goût, va savoir pourquoi.",
    ],
    "semaine-3": ["Trois cette semaine. Le feu est de bonne humeur, et moi aussi."],
    regularite: ["Toutes ces semaines de suite. Je m’y habitue, et ça me plaît."],
    ensemble: ["Une séance à plusieurs. Ça fait plus de bruit, et c’est mieux."],
    "allure-egale": ["Même allure que d’habitude. Je pourrais cuire un œuf en comptant tes pas."],
    denivele: ["{denivele} m de montée. De là-haut, tu as dû voir la fumée de mon feu."],
    "grand-denivele": ["{denivele} m de montée. J’ai regardé là-haut un bon moment."],
    tot: ["À {heure}, j’ai cru que c’était le renard. C’était toi."],
    tard: ["Une séance à {heure}. Le feu et moi, on n’avait pas sommeil non plus."],
    lundi: ["Une séance un lundi. Même le feu démarre mal, le lundi."],
    courte: ["{minutes} minutes. C’est ce qu’il me faut pour faire prendre le feu."],
    longue: ["{duree}. J’ai remis deux bûches, l’air de rien."],
    course: [
      ["Tu as couru {quand}. J’ai reconnu la poussière.", "dehors"],
      "Quelqu’un courait. J’ai dit que c’était toi, et j’avais raison.",
    ],
    marche: [
      "Tu as marché. C’est comme ça que je travaille aussi.",
      "Une marche. Tu as regardé derrière toi ? Moi, je le fais toujours.",
    ],
    velo: [
      "J’ai entendu une chaîne, {quand}. C’était toi à vélo, j’étais contente.",
      "Du vélo. Ça va loin et ça ne mange pas de foin, j’approuve.",
    ],
    muscu: [
      ["Tu as soulevé des poids, puis tu les as reposés. Rien à redire.", "charges"],
      "De la muscu. Ma marmite est lourde aussi, mais elle sent bon.",
    ],
    trail: ["Un trail. Tu me diras quels passages sont encore bons."],
    rando: ["Une randonnée. Dis-moi ce que tu as vu, je complète la carte."],
    natation: ["Tu as nagé {quand}. Je t’ai mis une serviette près du feu."],
    "eau-libre": ["Tu as nagé en pleine eau. J’ai gardé un œil sur la rive."],
    yoga: [["Un tapis, du calme et personne qui crie. Je vois très bien l’intérêt.", "auSol"]],
    grimpe: ["Tu grimpes. De là-haut on voit qui arrive, ça m’intéresse."],
    equipe: ["Une équipe. C’est comme un village, avec un sifflet."],
    combat: ["Un sport de combat, avec des règles et quelqu’un pour dire stop. J’approuve."],
    neige: ["De la neige. Il y a une place près du feu, côté chaud."],
    bateau: ["Sur l’eau, on ne laisse pas de traces. Une éclaireuse déteste ça."],
    multi: ["Plusieurs sports à la suite. J’ai perdu le fil, et ça m’a plu."],
    lendemain: [
      "Hier, tu as bougé. Aujourd’hui, c’est le feu qui travaille.",
      "J’ai repensé à ta séance d’hier. La soupe a failli attacher.",
      "Viens près du feu. J’ai choisi une bûche qui prend son temps.",
    ],
    ordinaire: [
      "Ta séance {deQuand}. Je n’ai rien dit, mais j’ai vu.",
      "Séance faite. Le feu a applaudi, ou alors c’était du bois sec.",
      "J’ai su pour ta séance. J’ai fait semblant de rien, c’est mon caractère.",
    ],
    calme: [
      "Rien à signaler. C’est bon signe, rien.",
      "Le feu, la soupe, toi là-haut. Tout le monde est là.",
      "Tu regardes le feu ou la soupe ? Les deux sont à moi.",
    ],
  },
};
return { default: defaut };
  })();
  M["phrases/voix/tomaz.mjs"] = (() => {
// Tomaz : charpentier. Le moins de mots possible. Tout est une poutre, un clou, un niveau. Chez lui, poser le marteau est un grand compliment.
const defaut = {
  id: "tomaz",
  nom: "Tomaz",
  phrases: {
    aucune: ["Bonjour. Je répare pendant que tu regardes, ça me va."],
    absence: [
      "Ah. Bonjour. Le banc est solide, assieds-toi.",
      "Te voilà. J’ai refait la porte, elle ne grince plus.",
    ],
    retour: ["Bon. Ça repart. J’aime bien quand ça repart."],
    premiere: ["Ta première séance. J’ai fait une encoche dans la poutre."],
    deuxieme: ["Deux séances. Avec deux planches, on fait déjà un banc."],
    cap10: ["Dix séances, dix encoches. La poutre est plus jolie comme ça."],
    cap100: ["Cent séances. Là, j’arrête de raboter."],
    "premier-5": ["Premier 5 km, posé. Celui-là ne bougera plus."],
    "premier-semi": ["Ton premier semi. Chapeau. Et je n’ai pas de chapeau."],
    "velo-50": ["Premier 50 km à vélo. J’ai compté les roues, il y en a toujours deux."],
    "premier-velo": ["Un vélo, c’est nouveau. Je peux voir les freins ?"],
    "premier-muscu": ["De la muscu, c’est nouveau. Bien. J’ai des poutres."],
    "premier-grimpe": ["Tu grimpes, c’est nouveau. Je compte mes échelles."],
    "allure-record": ["Ta meilleure allure sur cette distance. Rien à raboter."],
    "longue-velo": ["{km} km à vélo, ta plus longue sortie. C’est du solide, ce vélo."],
    "longue-duree": ["{duree}. Ta plus longue dans ce sport, c’est du bon bois."],
    "charge-record": ["Tu n’avais jamais soulevé aussi lourd. Si j’ai une poutre, je t’appelle."],
    "denivele-record": ["{denivele} m de montée, jamais autant. Je n’ai pas d’échelle pour ça."],
    "allure-mieux": ["Impressionnant. J’ai posé le marteau pour regarder ton allure {deQuand}."],
    "velo-vite": ["Tu roulais plus vite que d’habitude. J’ai entendu les roues chanter."],
    "semaine-pleine": ["Pose tes outils. Je t’ai gardé un bout de banc, côté soleil."],
    "semaine-1": ["La semaine a sa première poutre. Bon."],
    "semaine-2": [
      "Deux cette semaine. Une poutre à chaque bout, ça tient.",
      "Deuxième de la semaine. Hm. Joli.",
    ],
    "semaine-3": ["Trois cette semaine. Avec trois pieds, un tabouret ne boite pas."],
    regularite: ["Des semaines que ça dure et rien ne grince. Bon travail."],
    "plusieurs-sports": ["Plusieurs sports dans la semaine. Ça, c’est une caisse à outils bien remplie."],
    "retour-sport": ["Tu as ressorti cet outil-là. Il coupe toujours."],
    ensemble: ["À plusieurs, tout est plus léger. Même les poutres."],
    "allure-egale": ["Même allure que d’habitude. Droit comme une règle."],
    "compte-rond": ["{km} km pile. C’est du travail propre."],
    denivele: ["{denivele} m de montée. Moi je m’arrête au toit."],
    plat: ["Tout plat, ton parcours. J’ai posé le niveau, rien à dire."],
    lundi: ["Une séance un lundi. Mes clous faisaient la tête, eux."],
    courte: ["{minutes} minutes. Un clou, c’est encore plus court, et ça tient un toit."],
    "heure-pile": ["Une heure, ni plus ni moins. C’est bien scié."],
    "tres-longue": ["{duree}. Pendant ce temps, j’ai monté un mur. Petit."],
    course: [
      "J’ai entendu courir, {quand}. Ça m’a donné la cadence pour clouer.",
      "Toi, tu cours. Mes planches ne vont nulle part, c’est reposant.",
    ],
    marche: [
      "Tu as marché. Un chemin, ça s’entretient comme ça.",
      "Une marche. Et la barrière n’a pas claqué, merci.",
    ],
    velo: [
      "Un vélo. J’ai regardé comment c’est fait, et c’est bien fait.",
      "Ton vélo n’a pas grincé. Je l’aurais entendu.",
    ],
    muscu: [
      "De la muscu. Si tu ranges tes poids après, on va s’entendre.",
      "Tu as fait de la muscu, {quand}. La grosse poutre a demandé ton nom.",
    ],
    tapis: ["Un tapis qui roule. Je voudrais voir comment c’est monté."],
    "velo-salle": ["Un vélo qui n’avance pas. J’ai regardé dessous, c’est fait exprès."],
    corps: ["Pas d’outils, juste toi. C’est de l’ouvrage soigné."],
    yoga: [["Du yoga. De l’équilibre sans cale ni clou, respect.", "yoga"]],
    danse: ["De la danse. Le plancher a tenu ?"],
    grimpe: ["Tu grimpes. Mon échelle va s’ennuyer."],
    equipe: ["En équipe, chacun tient son bout de la poutre. J’aime ça."],
    raquette: ["Une raquette. Le manche est en bois ? Fais voir."],
    neige: [["Deux planches et ça descend. Je n’y avais jamais pensé.", "ski"]],
    glisse: ["Des roues ou des lames, c’est du beau travail. Fais voir."],
    rameur: ["Une rame et pas de barque. Il m’en reste une, un peu trouée."],
    precision: ["Tu vises, moi je mesure. On fait presque le même métier."],
    multi: ["Plusieurs sports d’un coup. Il faut de bons assemblages."],
    lendemain: [
      "La colle sèche. On ne touche à rien.",
      "Ta séance d’hier tient toujours. J’ai vérifié.",
      "J’ai fini le banc. Reste à l’essayer, et ça peut durer.",
    ],
    ordinaire: [
      "Séance faite. Bon. C’est du solide.",
      "Hm. Pas mal, ta séance. Pas mal du tout.",
      "J’ai entendu que ça travaillait, {quand}. J’ai tapé un coup pour toi.",
    ],
    calme: [
      "Le toit tient, le banc tient. Tout va bien.",
      "Assieds-toi. J’ai justement un banc à essayer.",
      "De là-haut, ça a l’air droit ? Tant mieux.",
    ],
  },
};
return { default: defaut };
  })();
  M["phrases/voix/joren.mjs"] = (() => {
// Joren : porteur d’eau et de nouvelles. Ses seaux, son âne, et des nouvelles qui arrivent en retard ou de travers. Il s’étonne de tout, franchement.
const defaut = {
  id: "joren",
  nom: "Joren",
  phrases: {
    aucune: ["Il paraît que quelqu’un regarde d’en haut. C’est donc toi."],
    absence: [
      "Ah, c’est toi ! J’ai plein de nouvelles, elles sont juste un peu vieilles.",
      "Il paraît que te voilà. Pour une fois, je l’ai su tout de suite.",
    ],
    retour: ["Il paraît que tu as repris. Même l’âne a levé une oreille."],
    premiere: ["J’ai annoncé ta première séance à tout le monde. Et deux fois à l’âne."],
    deuxieme: ["Ta deuxième séance ? Attends, je finis d’annoncer la première."],
    cap50: ["Cinquante séances ! J’ai bu un seau rien que pour l’annoncer."],
    cap100: ["Cent séances ! Je l’ai crié dans le puits, et il l’a répété."],
    "premier-10": ["Ton premier 10 km ! Je l’ai raconté au puits, à l’âne et au puits."],
    "premier-marathon": ["Ton premier marathon ! J’ai posé mes seaux. Les deux."],
    "velo-50": ["Ton premier 50 km à vélo ! Je l’ai dit à la charrette, elle rêve."],
    "velo-100": ["Cent kilomètres à vélo, ta première fois ! L’âne demande à s’asseoir."],
    "nage-1000": ["Ton premier kilomètre à la nage ! Ça fait combien de seaux, tout ça ?"],
    "premier-course": ["Alors comme ça, tu cours aussi ? Je préviens l’âne."],
    "premier-velo": ["C’est nouveau, ce vélo ! Je vais l’annoncer, mais moi j’y vais à pied."],
    "premier-nage": ["Tu nages, maintenant ? L’eau et moi, on ne s’y attendait pas."],
    "premier-grimpe": ["Tu grimpes, maintenant ? Et on redescend par où ?"],
    "premier-sport": ["Un nouveau sport ! Je l’ai déjà raconté de travers, pardon."],
    "longue-course": ["Ta plus longue course ! Pour la raconter en entier, il me faut un banc."],
    "longue-marche": ["Ta plus longue marche ! Sans seaux, j’espère ?"],
    "longue-nage": ["Tu n’avais jamais nagé aussi loin ! Et tu as laissé l’eau en place, merci."],
    "charge-record": ["Tu n’avais jamais soulevé aussi lourd ! Mes seaux font semblant de dormir."],
    "denivele-record": ["Tu n’avais jamais autant grimpé ! Laisse-moi l’imaginer avec les seaux."],
    "allure-mieux": [
      "On m’a dit ton allure {deQuand}. J’ai fait répéter deux fois.",
      "Avec ton allure {deQuand}, j’ai failli renverser un seau. Moi !",
    ],
    "velo-vite": ["Il paraît que ça roulait fort, {quand}. L’âne est vexé."],
    "nage-vite": ["Tu nages plus vite que d’habitude ! L’eau n’a rien vu venir."],
    "semaine-2": [
      "Deux séances cette semaine ? On m’avait dit une, je vais corriger.",
      "C’est ta deuxième de la semaine ? J’étais encore en train de raconter la première.",
    ],
    "semaine-3": ["Trois séances cette semaine, il paraît. Et cette fois j’en suis sûr."],
    "deux-jours": ["Deux jours de suite ! Je n’avais pas fini de raconter le premier."],
    "deux-fois": ["Deux dans la même journée ? Alors j’ai une nouvelle de retard."],
    "compte-rond": ["{km} km tout rond ! Je croyais qu’on me l’avait arrondi. Même pas."],
    denivele: ["{denivele} m de montée ! Heureusement que tu n’avais pas mes seaux."],
    "grand-denivele": ["{denivele} m de montée. Je vais m’asseoir pour toi."],
    plat: ["Un parcours tout plat ? Le rêve ! Pas une goutte de perdue."],
    tot: ["À {heure} ? Mes seaux dormaient encore, et moi dedans."],
    tard: ["À {heure} ! C’est pour ça que je l’apprends seulement maintenant."],
    samedi: [["Une séance samedi. Dimanche tout le monde le savait, grâce à moi.", "samediPasse"]],
    "heure-pile": ["Une heure pile ? On m’avait dit « à peu près », je vais corriger."],
    "tres-longue": ["{duree} ? J’ai rempli tous les seaux, et tu n’avais pas fini !"],
    course: [
      "Tu as couru sans rien porter ? Les deux mains libres ? Quelle vie !",
      "Il paraît que tu as couru. Moi aussi, mais c’était après l’âne.",
    ],
    marche: [
      "Tu as marché ? Moi aussi, mais avec vingt litres d’eau.",
      "Une bonne marche, il paraît. Et rien de renversé, je respecte.",
    ],
    velo: [
      "Tu as roulé ! Deux roues et aucun seau, il fallait y penser.",
      "À vélo, tu pourrais tirer la charrette ? C’est l’âne qui demande.",
    ],
    muscu: [
      ["Tu soulèves de la fonte pour le plaisir ? Moi c’est de l’eau, et on me la boit.", "charges"],
      "De la muscu, il paraît. J’ai raconté que tu avais soulevé le puits.",
    ],
    trail: ["Un trail ? Avec deux seaux, je ne tenterais pas."],
    tapis: ["Tu as couru sans avancer ? Ça, il faudra qu’on me l’explique."],
    "velo-salle": ["Tu as pédalé sans quitter la pièce ? L’âne veut essayer."],
    natation: ["Tu nages ? Moi, l’eau, je me contente de la porter."],
    "eau-libre": ["Toute cette eau, et personne pour la porter ! Ça me fait rêver."],
    corps: ["Pas de poids, pas de seaux ? Alors ça, ça m’intéresse."],
    danse: ["Tu danses ? Avec deux seaux, ça ferait une fontaine."],
    grimpe: ["Tu grimpes ? Moi j’attends en bas, avec de l’eau."],
    equipe: ["C’était un match ou un entraînement ? On m’a donné les deux versions."],
    raquette: ["La balle, tu tapes dedans et elle revient ? Mes seaux, jamais."],
    combat: ["Un sport de combat ? Je vais dire du bien de toi, par prudence."],
    neige: ["De la neige ! C’est mon eau, mais en vacances."],
    glisse: ["Quand je glisse, il y a toujours un seau dans l’histoire. Et toi ?"],
    bateau: ["Toi, tu voyages sur l’eau. Moi, c’est elle qui voyage avec moi."],
    rameur: ["Un rameur sans eau ? Je peux en apporter."],
    cardio: ["On m’a expliqué ta séance. J’ai dû poser les seaux pour suivre."],
    cheval: ["Un cheval ? Ne le dis pas à l’âne, il est sensible."],
    multi: [["Nager, rouler, courir : on m’a tout raconté dans le désordre.", "tri"]],
    lendemain: [
      "On parle encore de ta séance d’hier. Enfin, surtout moi.",
      "Ta séance d’hier ? Je viens de l’apprendre, je suis presque à l’heure.",
      "Mes seaux sont vides et le banc est à l’ombre. Quelle belle nouvelle !",
    ],
    ordinaire: [
      "Il paraît que tu as fait une séance. Je confirme à tout le monde ?",
      "Ta séance {deQuand} ? J’ai raconté qu’il y avait un dragon, pardon.",
      "J’ai une grande nouvelle : tu as fait ta séance. Ah, tu savais ?",
    ],
    calme: [
      "Rien de neuf. Ou alors on ne me l’a pas encore dit.",
      "Il paraît que tu nous regardes. J’ai remis mon chapeau droit.",
      "Tu as soif ? J’ai deux seaux et aucun rendez-vous.",
    ],
  },
};
return { default: defaut };
  })();
  M["phrases/voix/lison.mjs"] = (() => {
// Lison : boulangère. Elle rit, s’exclame, fait goûter, a de la farine partout. Le pain s’offre : il ne se gagne jamais.
const defaut = {
  id: "lison",
  nom: "Lison",
  phrases: {
    aucune: ["Bonjour toi, là-haut ! Tu préfères la croûte ou la mie ?"],
    absence: [
      "Te voilà ! Assieds-toi, j’ai du pain chaud et mille choses à raconter.",
      "Oh, c’est toi ! Je te fais signe avec le coude, j’ai de la farine partout.",
    ],
    retour: ["Tu as repris ! De joie, j’ai lâché la farine."],
    premiere: ["Ta première séance ! Ça se fête, prends le croûton, il est encore chaud."],
    cap10: ["Ta dixième séance ! J’ai écrit un dix en farine, et quelqu’un a éternué."],
    cap100: ["Cent séances ! Je voulais faire cent petits pains, j’en ai mangé deux."],
    "premier-5": ["Ton premier 5 km ! J’ai planté une bougie dans une brioche."],
    "premier-semi": ["Ton premier semi-marathon ! J’ai pleuré dans la farine, maintenant ça colle."],
    "velo-100": ["Ton premier 100 km à vélo ! Tu as vu la mer, au moins ?"],
    "premier-velo": ["Un vélo, c’est nouveau ! Et il a un panier ?"],
    "premier-muscu": ["De la muscu, c’est nouveau ! Attends, j’ai un sac de farine à te présenter."],
    "premier-yoga": [["Du calme sur un tapis, c’est nouveau ! Je chante moins fort, promis.", "auSol"]],
    "premier-sport": ["Un nouveau sport ! Raconte vite, avant que le pain soit cuit."],
    "allure-record": ["Ta meilleure allure sur cette distance ! Viens là, que je t’enfarine !"],
    "longue-course": ["Ta plus longue course ! Moi je m’arrête discuter au premier voisin."],
    "longue-nage": ["Ta plus longue nage ! Moi, je flotte comme un pain trop cuit."],
    "longue-duree": ["Ta plus longue séance dans ce sport ! La tarte a eu le temps de refroidir."],
    "charge-record": ["Tu n’avais jamais soulevé aussi lourd ! Mon sac de farine te salue."],
    "allure-mieux": ["Impressionnante, ton allure {deQuand} ! J’en ai oublié mon pain au four."],
    "velo-vite": ["À vélo, à cette vitesse, mon pain arriverait encore brûlant !"],
    "semaine-pleine": ["Quelle semaine ! Viens t’asseoir. Je pétris et toi, tu ne fais rien."],
    "semaine-1": ["Première séance de la semaine ! Ça sent la première fournée."],
    "semaine-2": [
      "Déjà la deuxième de la semaine ? J’ai encore la farine d’hier sur le nez !",
      "Deux séances cette semaine ! J’ai fait une brioche à deux têtes, regarde.",
    ],
    "semaine-3": ["Trois séances cette semaine ! J’ai mis trois graines sur ton petit pain."],
    "deux-fois": ["Deux séances le même jour ? Assieds-toi, il y a une tarte à surveiller."],
    ensemble: ["Une séance à plusieurs ! Vous étiez combien, que je compte les parts ?"],
    tot: ["Une séance à {heure} ! Moi qui croyais parler toute seule à mon four."],
    tard: ["Une séance à {heure} ? Je ronflais déjà dans la farine."],
    samedi: ["Une séance le samedi ! Chez moi, c’est le jour des tartes."],
    dimanche: ["Une séance le dimanche ! C’est aussi le jour de la brioche, avoue."],
    courte: ["{minutes} minutes ! Comme mes sablés, et on se bat pour mes sablés."],
    longue: ["{duree} ! J’ai eu le temps de brûler une tarte et d’en refaire une."],
    "tres-longue": ["{duree} ! Assieds-toi. Non, pas là, c’est la pâte."],
    course: [
      "Tu as couru {quand} ! Moi aussi, j’avais un pain qui roulait vers le lac.",
      "Alors, cette course ? Raconte, j’ai les mains dans la pâte mais j’écoute.",
    ],
    marche: [
      "Tu as marché ! C’est parfait pour discuter avec tout le monde.",
      "Tu as marché ? Moi je fais trois pas et quelqu’un me demande du pain.",
    ],
    velo: [
      "Tu as fait du vélo {quand} ? Et la sonnette, elle marche ?",
      "Du vélo ! Avec un panier devant, je te confie mes baguettes.",
    ],
    muscu: [
      "Tu fais de la muscu ? Tu m’ouvrirais ce bocal ?",
      "De la muscu ! Moi je pétris, c’est mes séries à moi.",
    ],
    "velo-salle": ["Du vélo à l’intérieur ! Et le paysage, tu l’imagines ?"],
    natation: ["Tu as nagé ! Moi, l’eau, je la mets dans la pâte."],
    corps: ["Du sport sans matériel ? Attention par terre, j’ai fariné."],
    yoga: [["Du yoga ! Ici, il n’y a que la pâte qui se repose.", "yoga"]],
    danse: ["Tu as dansé ! Attends, je pousse la table !"],
    equipe: ["Un sport d’équipe ! C’est toi qui apportes le goûter ?"],
    combat: ["Un sport de combat ? Mais tu dis bonjour si gentiment !"],
    neige: ["La neige ! On dirait de la farine, mais ça ne lève pas."],
    glisse: ["Ça glisse, ton sport ! Comme mon carrelage les jours de farine."],
    cardio: ["Tu as bougé dans tous les sens ! Moi, c’est pareil les matins de brioche."],
    cheval: ["Un cheval ! Il aime le pain dur ? J’en ai plein !"],
    lendemain: [
      "La pâte repose. Viens, on la regarde gonfler.",
      "Ta séance d’hier, tu me la racontes ? La pâte a tout son temps.",
      "Rien ne presse. J’ai du pain tiède et de la confiture.",
    ],
    ordinaire: [
      "Tu as fait ta séance et moi des petits pains. Belle équipe !",
      "Ta séance {deQuand}, elle était comment ? Je ne répète rien, ou presque.",
      "Ta séance, je l’ai racontée au four. Il a chauffé tout de suite.",
    ],
    calme: [
      "Approche ! Non, tu es là-haut. Je souffle l’odeur vers toi.",
      "Tu regardes mes petits pains ? Je t’en mets un de côté.",
      "Dis, j’ai de la farine dans les cheveux ? Toi, tu vois le dessus.",
    ],
  },
};
return { default: defaut };
  })();
  M["phrases/voix/odile.mjs"] = (() => {
// Odile : messagère. Lettres, pommes, chapeau perdu. Elle marche beaucoup, et s’intéresse aux gens plus qu’aux chiffres.
const defaut = {
  id: "odile",
  nom: "Odile",
  phrases: {
    aucune: ["Je n’ai pas encore de lettre pour toi. J’ai une pomme, par contre."],
    absence: [
      "Tiens, bonjour ! J’ai gardé une pomme rouge, elle est pour toi.",
      "Te voilà ! Viens, je te raconte les autres hameaux.",
    ],
    retour: ["Te revoilà en route ! Moi aussi, mais moi c’est pour le courrier."],
    premiere: ["Ta première séance ! Je l’écris au dos d’une lettre pour ne pas l’oublier."],
    cap50: ["Cinquante séances ! Si c’étaient des lettres, mon panier serait plein."],
    "premier-10": ["Ton premier 10 km ! Je connais des lettres qui ont mis trois semaines."],
    "velo-50": ["Ton premier 50 km à vélo ! Tu prends aussi le courrier ?"],
    "premier-course": ["Tiens, tu cours aussi ? Alors on va se croiser !"],
    "allure-record": ["Ta meilleure allure sur cette distance ! Ça, je le porte en main propre."],
    "longue-course": ["{km} km, ta plus longue course ! Tu as croisé combien d’ânes ?"],
    "longue-velo": ["{km} km à vélo, jamais autant ! Tu n’aurais pas vu passer une lettre ?"],
    "longue-marche": ["{km} km de marche, jamais autant ! Là, on parle la même langue."],
    "denivele-record": ["{denivele} m de montée, jamais autant ! La vue était comment ?"],
    "allure-mieux": ["Ton allure {deQuand}, quel courant d’air ! Mes lettres se sont envolées."],
    "velo-vite": ["Plus vite que d’habitude à vélo ! Mon chapeau te cherche encore."],
    "semaine-pleine": ["Ta semaine est remplie comme mon panier. On le pose et on croque une pomme ?"],
    "semaine-1": ["Ta semaine est partie ! Mon courrier aussi, mais du mauvais côté."],
    "semaine-2": [
      "Deuxième de la semaine ! J’en glisse un mot à chaque porte.",
      "Deux séances cette semaine ! Moi j’ai deux pommes, prends-en une.",
    ],
    ensemble: ["Vous étiez plusieurs ? Alors il y a plusieurs versions, je les veux toutes."],
    "allure-egale": ["Même allure que d’habitude ! Je vais régler ma tournée sur toi."],
    denivele: ["{denivele} m de montée ? Moi je contourne, j’ai des lettres fragiles."],
    "grand-denivele": ["{denivele} m de montée ! Les nuages t’ont fait une petite place ?"],
    dimanche: ["Une séance un dimanche ! Ce jour-là, je ne livre que des pommes."],
    longue: [["{duree} ! Tu as dû en voir, des choses.", "dehors"]],
    course: [
      "Tu as couru ? Tu as sûrement doublé une de mes lettres.",
      "En courant, tu dis bonjour aux gens ? Ou tu fais juste un signe ?",
    ],
    marche: [
      "Une marche ! Enfin quelqu’un qui va à la bonne vitesse.",
      "Tu as marché ? Moi aussi, on aurait pu partager une pomme.",
    ],
    velo: [
      "À vélo, ma tournée durerait une heure. Je ne saurais plus rien sur personne.",
      "Tu as roulé ? Si tu croises mon chapeau, il est vert.",
    ],
    muscu: [
      ["Tu soulèves des poids et tu les laisses sur place ? Moi, je livre.", "charges"],
      "De la muscu ! Tu me dirais combien pèse ce colis ?",
    ],
    trail: ["Un trail ! Des cailloux, de la boue et pas une boîte aux lettres."],
    tapis: ["Courir et rester au même endroit ! Pour le courrier, ça n’irait pas."],
    rando: ["Une rando ! Il y avait bien une pomme dans le sac ?"],
    "velo-salle": ["Un vélo qui reste sur place ! Au moins, on ne perd pas son chapeau."],
    rameur: ["Tu rames sans quitter la rive ? C’est pratique pour recevoir du courrier."],
    cheval: ["À cheval, on voit par-dessus les haies. Tu me raconteras ?"],
    lendemain: [
      "Pas de courrier pour l’instant. Je te pèle une pomme ?",
      "Ta séance d’hier est arrivée avec le courrier. Elle avait un joli timbre.",
      "Je fais une pause sous le pommier. Il y a de la place.",
    ],
    ordinaire: [
      "Ta séance {deQuand} a fait le tour des portes. C’est moi, pardon.",
      "Des nouvelles de toi, et des bonnes ! Je les garde sur le dessus.",
      "J’ai parlé de ta séance trois maisons plus loin. On te salue.",
    ],
    calme: [
      "J’ai une lettre pour le ciel. C’est toi qui la prends ?",
      "Toi qui vois tout, tu sais où est mon chapeau ?",
      "Je pars livrer. Dès que j’ai fini ma pomme.",
    ],
  },
};
return { default: defaut };
  })();
  M["phrases/voix/sacha.mjs"] = (() => {
// Sacha : tout est un jeu, et la règle change en route. Aucun genre dans ses phrases quand Sacha parle de soi.
const defaut = {
  id: "sacha",
  nom: "Sacha",
  phrases: {
    aucune: ["On ne se connaît pas encore. Moi c’est Sacha, et toi, tu joues à quoi ?"],
    absence: [
      "C’est toi ! Vite, choisis une main. Perdu, c’était l’autre.",
      "Te voilà ! Tiens, prends l’autre bout de la corde.",
    ],
    retour: ["Tu rejoues ? On avait gardé ton pion !"],
    premiere: ["Première séance ! J’accroche une lanterne de travers pour fêter ça."],
    deuxieme: ["Deux séances ! À deux, on peut faire des équipes."],
    cap10: ["Dix séances ! Je n’ai plus de doigts pour la suite."],
    cap50: ["Cinquante séances ! J’ai aligné cinquante galets, un canard en a pris un."],
    "premier-5": ["Ton premier 5 km ! Tape-m’en cinq ! Ah non, c’est trop haut."],
    "premier-marathon": ["Un marathon ? En entier ? J’accroche toutes les lanternes !"],
    "velo-50": ["Ton premier 50 km à vélo ! Moi, j’aurais tourné en rond sans le savoir."],
    "nage-1000": ["Ton premier kilomètre à la nage ! Tu parles canard, maintenant ?"],
    "premier-course": ["Tu cours, c’est nouveau ! C’est quoi, les règles ?"],
    "premier-nage": ["Tu nages, c’est nouveau ! Moi, dans l’eau, je fais très bien le caillou."],
    "premier-muscu": [["De la muscu, c’est nouveau ! Ils ont des noms, tes poids ?", "charges"]],
    "premier-yoga": ["C’est nouveau, tout ce calme ! On a le droit de rire ?"],
    "premier-sport": ["C’est quoi, ce sport ? Je n’y ai jamais joué ! Explique !"],
    "allure-record": ["Record battu ! Et le record était à toi, donc tu gagnes deux fois."],
    "longue-course": ["Ta plus longue course ! Moi, je me perds déjà derrière le puits."],
    "longue-velo": ["Tu n’avais jamais roulé aussi loin ! Tu as vu le bord de la carte ?"],
    "longue-nage": ["Ta plus longue nage ! Moi, je compte les canards et je m’embrouille."],
    "longue-duree": ["Ta plus longue dans ce sport ! Même ma partie de cache-cache était finie."],
    "charge-record": ["Plus lourd que jamais ! Le banc a eu peur, il s’est mis derrière moi."],
    "allure-mieux": [
      "Ton allure {deQuand} ! Attends, refais voir au ralenti !",
      "Plus vite que d’habitude ! Avoue, tu as mis des ressorts.",
    ],
    "velo-vite": ["Ta vitesse à vélo, {quand} ! J’ai tourné la tête et hop, plus personne."],
    "nage-vite": ["Plus vite que d’habitude à la nage ! Avoue, un canard te poussait."],
    "semaine-1": ["Ta semaine est lancée ! Moi j’ai lancé un galet, il a coulé."],
    "semaine-2": [
      "Deux cette semaine ! C’est une paire, et j’adore les paires.",
      "C’est ta deuxième de la semaine ! Tu joues double, là.",
    ],
    "semaine-3": ["Trois séances ! Ça fait un triangle, et personne ne bat un triangle."],
    "deux-jours": ["Deux jours de suite ! Moi, j’ai perdu mon chapeau deux jours de suite."],
    "deux-fois": ["Deux fois le même jour ? Moi, ce que je fais deux fois, c’est la sieste."],
    "plusieurs-sports": ["Tu changes de jeu dans la semaine ! On va bien s’entendre."],
    "retour-sport": ["Oh, ce jeu-là ! Il est ressorti du coffre !"],
    ensemble: ["Une séance à plusieurs ! C’est qui, l’arbitre ?"],
    "compte-rond": ["{km} km pile ! Tu as freiné sur la ligne, avoue."],
    denivele: ["{denivele} m de montée ! Et en haut, tu as crié ton nom ?"],
    tot: ["À {heure} ? Moi je ne sais même plus mon nom à cette heure-là."],
    tard: ["Une séance à {heure} ! Tout le monde dort, on a le terrain pour nous."],
    lundi: ["Une séance un lundi ! Tu as battu le lundi !"],
    samedi: ["Une séance un samedi ! C’est le jour des grands jeux, tu le savais ?"],
    courte: ["{minutes} minutes ? Pile une partie de palets, j’ai compté !"],
    longue: ["{duree} ! J’ai inventé un jeu, j’y ai joué et j’ai perdu."],
    course: [
      "Tu courais après quoi ? Dis ! Je peux jouer ?",
      "J’ai voulu courir aussi. J’ai vu un beau caillou, et j’ai joué avec.",
    ],
    marche: [
      "Tu as marché sans toucher les lignes ? Moi, je n’y arrive jamais.",
      "Tu comptes tes pas ? Moi, je m’arrête à douze et après j’invente.",
    ],
    velo: [
      "Tu as fait du vélo sans les mains ? Non ? Ouf, moi non plus.",
      "Deux roues ! Moi j’en ai trouvé une, on n’est pas loin du vélo.",
    ],
    muscu: [
      ["C’était lourd ? Lourd comment ? Lourd comme un âne ?", "charges"],
      "Tu fais des séries ? Moi aussi, j’ai perdu onze parties de suite.",
    ],
    trail: ["Un trail ! Tu as vu ma cabane ? Je l’ai perdue par là."],
    tapis: ["Un tapis de course ! Et si on pose un galet dessus, il part en voyage ?"],
    rando: ["Une rando ! Tu as fait une pile de cailloux ? Moi j’en fais partout."],
    natation: ["Dis, tu as gardé les yeux ouverts sous l’eau ?"],
    "eau-libre": ["Nager là où il n’y a pas de bord ! Et tu fais demi-tour comment ?"],
    corps: ["Aucun matériel ! Et moi qui cherche toujours ma balle."],
    yoga: [["Au yoga, il y a la posture du chien. Et celle de l’âne ?", "yoga"]],
    danse: ["Tu danses ? Moi aussi ! Personne n’appelle ça comme ça, mais si !"],
    grimpe: ["Tu grimpes ! Tu as vu mon cerf-volant, là-haut ?"],
    equipe: ["Un jeu avec une équipe ! Avec des vraies règles et tout ?"],
    raquette: ["Tu as essayé avec un galet à la place de la balle ? Moi oui. Mauvaise idée."],
    combat: ["La garde, c’est comme ça ? Zut, mon chapeau."],
    neige: ["Tu glisses sur la neige exprès ? Moi, c’est toujours par surprise."],
    glisse: ["Ça glisse, ton sport ! Moi je m’arrête avec un mur."],
    bateau: ["Tu vas sur l’eau ! Si tu es pirate, tu peux me le dire."],
    cardio: ["Ta séance, on dirait un de mes jeux ! Ça change tout le temps !"],
    precision: ["Il faut viser ? J’adore viser ! Je rate, mais j’adore."],
    multi: ["Plusieurs sports à la suite ! C’est moi qui ai inventé ça, non ?"],
    lendemain: [
      "Je joue à ne rien faire. Je perds déjà.",
      "Hier, c’était ton tour. Aujourd’hui je jongle, regarde ! Raté.",
      "On regarde les nuages ? Celui-là, c’est un âne ou une chaussure.",
    ],
    ordinaire: [
      "Tu as fait ta séance, et moi un château de galets. Il penche !",
      "Séance finie ? À moi ! Regarde ma roue, elle est presque ronde.",
      "Ta séance {deQuand}, c’était quoi le score ? Il n’y a pas de score ?",
    ],
    calme: [
      "Cache-toi, je compte ! Ah non, tu es partout.",
      "Je saute, et tu me dis si ça se voit de là-haut !",
      "Tu vois mon cerf-volant ? Moi non plus. C’est embêtant.",
    ],
  },
};
return { default: defaut };
  })();
  M["phrases/voix/marthe.mjs"] = (() => {
// Marthe : jardinière. Radis, limaces, salades. Elle parle de toi comme d’une plante qui se porte bien.
const defaut = {
  id: "marthe",
  nom: "Marthe",
  phrases: {
    aucune: ["Bonjour, là-haut. Attention où tu poses ton ombre, c’est semé."],
    absence: ["Bonjour toi ! Viens voir, il y a des choses qui ont poussé."],
    retour: ["Ça repart. Comme mes fraises, sans prévenir personne."],
    premiere: ["Ta première séance est sortie de terre ! J’en parle à mes radis."],
    deuxieme: ["Et de deux ! C’est comme les radis, ça ne vient jamais seul."],
    "premier-10": ["Ton premier 10 km ! Choisis un radis, et prends le gros."],
    "premier-course": ["Tu cours, c’est nouveau ! Je vais prévenir les limaces."],
    "premier-grimpe": ["Tu grimpes, c’est nouveau ! Mes pois te souhaitent la bienvenue."],
    "longue-marche": ["Ta plus longue marche. Secoue tes semelles ici, cette terre a voyagé."],
    "allure-mieux": ["Tu files plus vite que d’habitude ! Mes salades se sont couchées."],
    "semaine-1": ["Première séance de la semaine. Moi, j’ai planté trois salades."],
    "semaine-2": [
      "Deux séances cette semaine. Ça pousse bien, chez toi.",
      "La deuxième de la semaine est sortie de terre. Je mets un petit piquet.",
    ],
    "semaine-3": ["Trois cette semaine. Il va me falloir une étiquette plus grande."],
    "deux-jours": ["Deux jours de suite. On dirait mes courgettes."],
    regularite: ["Une semaine, puis une autre, puis une autre. Mes pommiers font pareil."],
    "plusieurs-sports": ["Plusieurs sports dans la semaine ? On dirait mon potager."],
    denivele: ["{denivele} m de montée. Il pousse quoi, là-haut ?"],
    plat: ["Un parcours bien plat. Mes carottes auraient adoré."],
    tot: ["Une séance à {heure} ! On a dû réveiller le même oiseau."],
    dimanche: ["Une séance un dimanche. Mes haricots non plus ne connaissent pas les jours."],
    courte: ["{minutes} minutes. C’est un rang de radis, et j’adore les radis."],
    course: [
      "Tu as couru, et tu as fait le tour du potager. Merci.",
      "Quand tu cours, les limaces te regardent avec envie.",
    ],
    marche: [
      "Tu as marché ? Montre la boue, je te dirai si elle est bonne.",
      "Tu as marché. Les pissenlits se sont redressés derrière toi.",
    ],
    velo: [
      "Du vélo, et pas une trace dans mes plates-bandes. Je t’aime bien.",
      ["Ton vélo a laissé une belle ligne. J’y sème des petits pois.", "dehors"],
    ],
    muscu: [
      "De la muscu ? J’ai des pommes de terre qui feraient de très bons poids.",
      ["Tu soulèves des poids, moi des citrouilles. On se comprend.", "charges"],
    ],
    trail: ["Un trail ! Enfin quelqu’un qui s’y connaît en boue."],
    rando: ["En rando, tu as vu des champignons ? Ne me dis pas où. Si, dis-le."],
    natation: ["Tu as nagé ? C’est bien, l’arrosage."],
    yoga: [["Tu t’étires ? Mes haricots font pareil, vers quatre heures.", "etire"]],
    grimpe: ["Tu grimpes comme mes pois de senteur. C’est un compliment."],
    combat: ["Un sport de combat ? Il y a une limace que j’aimerais te présenter."],
    cheval: ["Un cheval ! Et le crottin, tu en fais quoi ? C’est pour mes roses."],
    lendemain: [
      "Hier j’ai semé. Aujourd’hui je regarde la terre, c’est passionnant.",
      "Ta séance d’hier est bien plantée. On n’y touche pas.",
      "Je me suis assise entre les salades. On est très bien, entre salades.",
    ],
    ordinaire: [
      "Ta séance a bien pris. Je m’y connais.",
      "Ta séance {deQuand}, je l’ai dite aux tomates. Elles ont rougi.",
      "Tu as fait ta séance. Moi j’ai de la terre jusqu’aux coudes, on est bien.",
    ],
    calme: [
      "Pousse un peu ton nuage. Voilà, merci pour les salades.",
      "Le rouge-gorge te regarde aussi. Il croit que tu as des miettes.",
      "Tu ne dis rien, les radis non plus. J’aime cette compagnie.",
    ],
  },
};
return { default: defaut };
  })();
  M["phrases/voix/gil.mjs"] = (() => {
// Gil : pêcheur. Il parle bas et il écoute. Il reconnaît les gens à leur bruit, et ne pêche presque rien.
const defaut = {
  id: "gil",
  nom: "Gil",
  phrases: {
    aucune: ["Tiens, du monde là-haut. Les poissons l’ont dit avant moi."],
    absence: [
      "Bonjour. Le lac est calme, tu tombes bien.",
      "Te revoilà. Parle bas, il y a une truite qui réfléchit.",
    ],
    retour: ["J’ai entendu que tu avais repris. Le lac aussi, il a fait un rond."],
    premiere: ["Ta première séance. J’ai relâché un brochet pour fêter ça."],
    cap100: ["Cent séances. Même les grenouilles se sont tues."],
    "premier-marathon": ["Ton premier marathon. J’ai demandé au lac de faire une vague."],
    "nage-1000": ["Ton premier kilomètre à la nage. Le brochet te laisse le passage."],
    "premier-nage": ["Tiens, tu nages. Je vais te présenter aux poissons."],
    "premier-yoga": ["C’est nouveau, ce calme. Bienvenue, on est peu nombreux."],
    "longue-velo": ["Ta plus longue sortie à vélo. Pendant ce temps, ma barque a fait un tour."],
    "longue-nage": ["{metres} m. Tu n’avais jamais nagé aussi loin, les poissons ont fait la haie."],
    "allure-mieux": ["Plus vite que d’habitude. Tes pas faisaient un joli bruit serré."],
    "nage-vite": ["Plus vite que d’habitude dans l’eau. Les truites en parlent."],
    "semaine-2": [
      "Deux cette semaine. Comme un bon ricochet, ça repart tout seul.",
      "Deuxième de la semaine. Je l’ai dit au lac, tout bas.",
    ],
    "deux-jours": ["Deux jours de suite. Viens, on va regarder l’eau ne rien faire."],
    regularite: ["Chaque semaine, j’entends que ça bouge. J’aime bien ce bruit."],
    "retour-sport": ["Ce sport-là, je connaissais son bruit. Ça fait plaisir de le réentendre."],
    "allure-egale": ["Même allure que d’habitude. Tes pas, je les reconnais sans me retourner."],
    denivele: ["{denivele} m de montée. Moi je préfère l’eau, elle descend toute seule."],
    plat: ["Un parcours tout plat. On dirait le lac avant le vent."],
    tot: ["À {heure}, il n’y avait que toi et les poissons. C’est la belle heure."],
    tard: ["À {heure}, la chouette a demandé qui bougeait. J’ai dit que c’était toi."],
    samedi: ["Un samedi. Il y avait du bruit partout, et j’ai reconnu le tien."],
    dimanche: ["Une séance un dimanche. Le lac aussi était de sortie."],
    courte: ["{minutes} minutes. J’ai vu des truites mettre plus longtemps à dire non."],
    "heure-pile": ["Une heure juste. Je l’ai entendue passer."],
    longue: ["{duree}. C’est le temps qu’il me faut pour ne rien pêcher."],
    "tres-longue": ["{duree}. Même le héron a changé de patte."],
    course: [
      "J’ai entendu courir, {quand}. Les grenouilles se sont tues pour écouter.",
      "Toi tu cours, moi je ne bouge pas. Les poissons préfèrent.",
    ],
    marche: [
      "Tu as marché. C’est un bruit qui va bien avec le lac.",
      "Tu as marché, {quand}. Le lac ne s’est même pas réveillé.",
    ],
    velo: [
      "Un vélo, ça fait tic tic tic. J’aime mieux ça que les bottes.",
      "Tu as roulé, {quand}. J’ai entendu la chaîne, puis le vent.",
    ],
    muscu: [
      "J’ai entendu un gros « pouf ». C’était toi ou un brochet ?",
      "De la muscu. Moi, ma plus grosse prise c’était une botte.",
    ],
    natation: ["Tu nages ? Alors on a des connaissances en commun."],
    "eau-libre": ["Tu as nagé dehors. L’eau fait un autre bruit quand elle est grande."],
    yoga: ["Tout ce calme, {quand}. Même les canards parlaient moins fort."],
    danse: ["Tu as dansé. J’ai battu la mesure avec ma rame."],
    raquette: ["Ploc, ploc, ploc. Je me suis endormi, c’était parfait."],
    bateau: ["Tu étais sur l’eau. Je t’aurais prêté ma barque, enfin, presque."],
    rameur: ["Ramer sans quitter la pièce. Et les poissons, on les prévient ?"],
    precision: ["Un sport où on attend avant de bouger. Je connais bien."],
    lendemain: [
      "Chut. Aujourd’hui, on écoute.",
      "Hier, ça bougeait. Aujourd’hui le lac est lisse, j’aime les deux.",
      "Aujourd’hui, je n’ai même pas mis d’hameçon. C’est encore mieux.",
    ],
    ordinaire: [
      "J’ai senti une petite vague, {quand}. C’était ta séance.",
      "Une séance. Je l’ai dit à la barque, elle a bougé un peu.",
      "Ta séance {deQuand} s’entendait jusqu’au ponton. C’était un joli bruit.",
    ],
    calme: [
      "Ça ne mord pas. C’est parfait.",
      "Je ne pêche pas, j’écoute. Toi, tu fais un petit bruit de nuage.",
      "Il y a un poisson qui te regarde. Il fait semblant que non.",
    ],
  },
};
return { default: defaut };
  })();
  M["phrases/voix/anselme.mjs"] = (() => {
// Anselme : le plus âgé, tient le cahier du village. Précis, tendre, cherche ses lunettes.
const defaut = {
  id: "anselme",
  nom: "Anselme",
  phrases: {
    aucune: [
      "J’ouvre une page à ton nom. Il s’écrit comment ?",
      "Ta page est toute blanche. J’en ai profité pour tailler mon crayon.",
    ],
    absence: [
      "Bonjour ! Je cherchais justement quelqu’un pour retrouver mes lunettes.",
      "Te revoilà ! Assieds-toi, je te lis la page du jour.",
    ],
    retour: ["Tu as repris ! J’ai retrouvé ta page du premier coup."],
    premiere: ["Page une, ligne une : ta première séance. J’ai fait une belle majuscule."],
    deuxieme: ["Deuxième séance. Ça devient une histoire, je vais chercher l’encre."],
    cap10: ["Dix séances. Il a fallu tourner la page."],
    cap50: ["Cinquante séances. Il me faut un deuxième cahier."],
    cap100: ["Cent séances. J’ai souligné deux fois, à la règle."],
    "premier-10": ["Ton premier 10 km. Deux chiffres, j’ai élargi la colonne."],
    "premier-semi": ["Ton premier semi-marathon. J’ai sorti l’encre bleue, elle ne sert jamais."],
    "premier-marathon": ["Ton premier marathon. Je t’ai laissé toute la page."],
    "velo-100": ["Ton premier 100 km à vélo. J’ai compté les zéros deux fois."],
    "premier-course": ["Première course du cahier. J’ai ouvert une colonne."],
    "premier-velo": ["Premier vélo du cahier. J’ai dessiné les roues, elles sont presque rondes."],
    "premier-nage": ["Première nage du cahier. J’ai renversé l’encre, pour l’ambiance."],
    "premier-muscu": ["Première muscu du cahier. J’ai appuyé plus fort sur le crayon."],
    "premier-yoga": ["Un nouveau mot dans le cahier. Je l’ai écrit tout doucement."],
    "premier-sport": ["Un sport nouveau dans le cahier. J’ai demandé comment ça s’écrit."],
    "allure-record": ["Ta meilleure allure sur cette distance. J’ai relu tout le cahier, c’est bien ça."],
    "longue-course": ["{km} km, ta plus longue course. Ça ne tenait pas sur la ligne."],
    "longue-marche": ["Ta plus longue marche, {km} km. J’ai usé un crayon rien qu’à l’écrire."],
    "denivele-record": ["{denivele} m de montée, jamais autant. J’ai tourné le cahier dans la hauteur."],
    "allure-mieux": ["Quelle allure, {quand} ! J’ai mis un point d’exclamation, je n’en mets jamais."],
    "semaine-pleine": ["Ta semaine prend toute la page. Laisse-moi le temps de sécher l’encre."],
    "semaine-1": ["Première séance de la semaine. J’ai mis la date, et du premier coup."],
    "semaine-2": [
      "Deuxième de la semaine. J’avais laissé de la place, figure-toi.",
      "Deux séances cette semaine. J’ai deux lignes, et elles sont droites.",
    ],
    "semaine-3": ["Trois séances cette semaine. J’écris plus petit pour que tout rentre."],
    "deux-jours": ["Deux jours de suite. J’ai mis une petite flèche entre les deux."],
    "deux-fois": ["Deux séances le même jour. J’ai essuyé mes lunettes, il y en a bien deux."],
    regularite: ["J’ai toute une colonne avec tes semaines. Elle est bien droite."],
    "plusieurs-sports": ["Plusieurs sports la même semaine. Il me faut des crayons de couleur."],
    "retour-sport": ["Ce sport-là avait déjà sa page. La voilà qui ressert."],
    "allure-egale": ["Même allure que d’habitude, à un cheveu. J’ai mesuré le cheveu."],
    "compte-rond": ["{km} km tout rond, sans virgule. Merci pour le cahier."],
    "grand-denivele": ["{denivele} m de montée. J’ai relu le chiffre, puis j’ai nettoyé mes lunettes."],
    tot: ["Une séance à {heure}. Je l’ai écrite en bâillant."],
    lundi: ["Une séance un lundi. Ma semaine de cahier commence bien."],
    "heure-pile": ["Une heure pile. Tu me facilites les additions."],
    longue: ["{duree}. J’ai eu le temps de remplir la page et de renverser l’encre."],
    "tres-longue": ["{duree}. J’ai cru que mon sablier était bouché."],
    course: [
      "« A couru. » J’ai mis un point, puis j’ai rajouté « et bien ».",
      "Tu as couru ? Moi j’ai couru après mes lunettes, elles étaient sur moi.",
    ],
    marche: [
      "Une marche. J’ai noté le départ et le retour, et j’ai ajouté un chien.",
      "Tu as marché. Moi, je cherche encore mon autre chaussure.",
    ],
    velo: [
      "Tu as fait du vélo. J’ai dessiné une roue, on dirait un fromage.",
      "« Vélo ». Avec un accent, c’est mon mot préféré de la journée.",
    ],
    muscu: [
      ["Tes séries, je les recopie à voix basse. Ça fait une chanson.", "series"],
      "De la muscu. J’ai soulevé mon cahier pour comparer.",
    ],
    rando: ["Une randonnée. J’ai laissé une marge pour dessiner les montagnes."],
    natation: ["Tu as nagé. J’ai écrit loin du bord, pour ne pas mouiller la page."],
    yoga: ["J’ai voulu faire comme toi. J’ai retrouvé mon crayon sous le banc."],
    danse: ["« A dansé. » C’est la plus jolie ligne de la page."],
    raquette: [["Quinze, trente, quarante. Je cherche encore qui a compté comme ça.", "tennis"]],
    cardio: ["Ta séance va plus vite que mon crayon. J’ai mis des flèches."],
    precision: ["Un jeu d’adresse ! Moi je vise l’encrier. Parfois."],
    multi: ["Plusieurs sports dans une séance. J’ai sorti la grande règle."],
    lendemain: [
      "Hier, j’ai écrit une demi-page sur toi. Aujourd’hui, je corrige les fautes.",
      "Aujourd’hui, page blanche. C’est joli aussi, une page blanche.",
      "J’ai fermé le cahier et ouvert un pot de miel. Belle journée.",
    ],
    ordinaire: [
      "Ta séance {deQuand} est dans le cahier. Juste entre la pluie et un fromage.",
      "J’ai noté ta séance. J’hésite juste sur l’orthographe de « épatant ».",
      "Ta séance {deQuand}, je l’ai notée deux fois. Une fois pour le plaisir.",
    ],
    calme: [
      "Tu vois mes lunettes, de là-haut ? Sur mon front ? Ah.",
      "Je note : « Quelqu’un nous regarde, et c’est agréable. »",
      "Attends, je finis ma phrase. Voilà. Bonjour.",
    ],
  },
};
return { default: defaut };
  })();
  M["phrases/voix/ruben.mjs"] = (() => {
// Ruben : guetteur, la quarantaine, un cor et une longue-vue. Annonce tout comme un événement, avec un grand sérieux. Voit loin, rate ce qu’il a sous le nez. Jamais militaire.
const defaut = {
  id: "ruben",
  nom: "Ruben",
  phrases: {
    aucune: ["J’ai vu quelqu’un là-haut ! C’est toi ? Enchanté, moi c’est Ruben."],
    absence: [
      "Te voilà ! Je sonne du cor, mais doucement, quelqu’un dort.",
      "Te voilà ! Je t’ouvre la barrière. Elle était déjà ouverte.",
    ],
    retour: ["Tu as repris ! Je l’annonce au nord, au sud et au chat."],
    premiere: ["Ta première séance ! J’ai sonné du cor, et trois poules ont pondu."],
    deuxieme: ["Deuxième séance ! J’ai sonné deux fois. Les poules ont déménagé."],
    cap10: ["Dix séances ! Dix coups de cor, et un voisin qui ferme ses volets."],
    cap100: ["Cent séances ! J’ai tant sonné qu’on a mis une écharpe à mon cor."],
    "premier-10": ["Ton premier 10 km ! Même ma longue-vue ne va pas si loin."],
    "premier-marathon": ["Ton premier marathon ! Je sonne du cor jusqu’à ce qu’on me l’enlève."],
    "premier-course": ["Tu cours, c’est nouveau ! Je refais tous mes réglages."],
    "premier-sport": ["Un nouveau sport en vue ! Je ne sais pas lequel, mais je l’annonce."],
    "allure-record": ["Ta meilleure allure sur cette distance ! Ma longue-vue tourne encore."],
    "longue-course": ["Ta plus longue course ! J’ai changé trois fois de fenêtre pour tout voir."],
    "longue-velo": ["Ta plus longue sortie à vélo ! À la fin, je voyais un petit pois."],
    "denivele-record": ["Tu n’avais jamais autant grimpé ! J’ai eu le vertige pour toi."],
    "allure-mieux": [
      "Ton allure {deQuand} ! Je n’ai même pas eu le temps de régler ma longue-vue.",
      "Plus vite que d’habitude ! J’ai annoncé un cheval, pardon.",
    ],
    "velo-vite": ["À vélo, plus vite que d’habitude ! J’ai vu passer un trait, je l’ai salué."],
    "semaine-1": ["Première séance de la semaine, droit devant ! Enfin, derrière, maintenant."],
    "semaine-2": [
      "Deux séances cette semaine ! J’ai vérifié avec l’autre œil.",
      "Deuxième de la semaine en vue ! C’est officiel, j’ai mis mon beau chapeau.",
    ],
    "semaine-3": ["Trois cette semaine ! J’ai levé trois doigts, on a cru que je saluais."],
    regularite: ["Toutes ces semaines de suite ! Je règle ma montre sur toi."],
    denivele: ["{denivele} m de montée ! Entre guetteurs, dis-moi tout : la vue était belle ?"],
    plat: ["Un parcours tout plat. Pour un guetteur, c’est le grand confort."],
    tot: ["À {heure}, j’ai failli sonner du cor. Puis j’ai pensé aux voisins."],
    tard: ["À {heure}, il faisait noir. J’ai salué un buisson, je croyais que c’était toi."],
    dimanche: ["Une séance un dimanche ! Je l’annonce à voix basse, ça dort."],
    longue: ["{duree} ! J’ai eu le temps de confondre trois nuages avec toi."],
    course: [
      "Quelqu’un court au loin ! Ah, c’est toi. Fausse alerte.",
      "Tu courais {quand} ! J’avais la longue-vue à l’envers, c’était minuscule.",
    ],
    marche: [
      "Tu as marché ! J’ai fait de grands signes à un arbre, je crois.",
      "Une marche, vue d’ici, c’est très beau. Surtout avec le bon œil.",
    ],
    velo: [
      "Un vélo à l’horizon ! J’ai d’abord cru à une paire de lunettes.",
      "Tu as roulé {quand} ! J’ai voulu suivre à la longue-vue, j’ai vu des vaches.",
    ],
    muscu: [
      ["De la muscu ! Je surveille les poids, pour l’instant ils ne bougent pas.", "charges"],
      "Tu as fait de la muscu ? Ma longue-vue est lourde aussi, surtout le soir.",
      "De la muscu en vue ! J’ai regardé d’un peu loin, par prudence.",
    ],
    rando: ["Une rando ! Tu as vu ma tour, de là-haut ? Je faisais coucou."],
    natation: ["Tu as nagé ! J’ai vu un chapeau flotter, c’était le mien."],
    yoga: ["Plus rien ne bougeait. J’ai regardé trois fois avant de comprendre."],
    grimpe: ["Tu grimpes ! Enfin quelqu’un à ma hauteur."],
    neige: ["De la neige en vue ! Je l’annonce, et je remets mon écharpe."],
    bateau: ["Quelque chose flotte à l’horizon ! J’attends de dire ça depuis toujours."],
    lendemain: [
      "Rien à l’horizon, et c’est très bien. J’ai posé ma longue-vue.",
      "Je guette un papillon. Il ne va nulle part, moi non plus.",
      "Ta séance d’hier, je viens de l’annoncer. Le vent était contre moi.",
    ],
    ordinaire: [
      "Séance faite ! J’ai sonné du cor, et j’ai avalé un moucheron.",
      "Ta séance {deQuand}, je l’ai annoncée partout. Une vache a répondu.",
      "J’ai tout vu de ta séance. Enfin, surtout de la buée.",
    ],
    calme: [
      "Rien à l’horizon. Par contre, ma longue-vue a une miette dedans.",
      "Je te vois, tu me vois. Voilà une affaire bien surveillée.",
      "J’annonce un nuage en forme de canard. C’est tout pour l’instant.",
    ],
  },
};
return { default: defaut };
  })();
  M["phrases/voix/solene.mjs"] = (() => {
// Solène : guérisseuse, la trentaine, des herbes et un mortier. Douce, tête en l’air ; elle parle d’odeurs et de tisanes ratées. Jamais un mot sur la santé, jamais un conseil.
const defaut = {
  id: "solene",
  nom: "Solène",
  phrases: {
    aucune: ["Bonjour, toi. Assieds-toi où tu veux, sauf sur la menthe."],
    absence: [
      "Te revoilà ! J’ai une tisane toute chaude. Elle est bleue, ne demande pas.",
      "Oh, bonjour ! Viens sentir, la lavande vient de s’ouvrir.",
    ],
    retour: ["Tu as repris ! Attends, j’ai du basilic plein les mains."],
    premiere: ["Ta première séance ! Je glisse une fleur dans un livre pour m’en souvenir."],
    deuxieme: ["Deuxième séance ! J’ai mis une deuxième fleur à sécher."],
    cap10: ["Dix séances ! Ça fait un joli bouquet."],
    cap50: ["Cinquante séances ! J’ai compté avec une marguerite, elle n’a plus rien."],
    "premier-5": ["Ton premier 5 km ! Tiens, mon plus beau brin de romarin."],
    "premier-nage": ["Tu nages, c’est nouveau ! Ça sent quoi, un nénuphar, de près ?"],
    "premier-yoga": ["Tout ce calme, c’est nouveau ! Mes plantes t’adorent déjà."],
    "premier-sport": ["Un nouveau sport ! C’est comme une tisane, on goûte et on fait une tête."],
    "allure-record": ["Ta meilleure allure sur cette distance ! J’en ai mis du sel dans la tisane."],
    "longue-course": ["Ta plus longue course ! Ma tisane a eu le temps de refroidir deux fois."],
    "longue-marche": ["Ta plus longue marche ! Il doit y avoir dix chemins sous tes semelles."],
    "denivele-record": ["Jamais autant de montée ! Là-haut, ça sentait le thym, non ?"],
    "allure-mieux": ["Ton allure {deQuand} ! Toute ma sauge s’est penchée pour regarder."],
    "semaine-pleine": ["Quelle semaine ! Viens, on regarde la tisane changer de couleur."],
    "semaine-1": ["Première séance de la semaine. J’ouvre un nouveau bocal."],
    "semaine-2": [
      "Deux séances cette semaine. J’ai mis deux brins de thym dans l’eau, pour le geste.",
      "Deuxième de la semaine ! J’ai souri à mon mortier, il n’a rien compris.",
    ],
    "semaine-3": ["Trois cette semaine ! Comme les feuilles du trèfle."],
    "deux-jours": ["Deux jours de suite ? Assieds-toi dans l’herbe, elle est tiède."],
    regularite: ["Toutes ces semaines de suite ! On dirait mon jasmin, il ne saute jamais un printemps."],
    "plusieurs-sports": ["Plusieurs sports dans la semaine ! Moi aussi je mélange, et parfois ça mousse."],
    ensemble: ["Une séance à plusieurs ! C’est comme les herbes, toutes seules elles s’ennuient."],
    denivele: ["{denivele} m de montée ! Tu as vu de la bruyère, là-haut ?"],
    tot: ["À {heure}, mes fleurs dormaient encore, toutes fermées."],
    tard: ["À {heure}, la belle-de-nuit venait de s’ouvrir. Vous étiez deux."],
    longue: ["{duree} ! J’ai trié tout mon thym, et le chat l’a mélangé."],
    course: [
      "Tu as couru ? Moi j’ai couru après une graine de pissenlit.",
      ["Tu as couru {quand} ! On sent la menthe, puis le pain, puis la vache.", "dehors"],
      "Tu cours ? Mes fleurs aussi aimeraient bien, elles me l’ont dit.",
    ],
    marche: [
      "Tu as marché ? Ça sentait plutôt le thym ou la menthe ?",
      "Tu as marché {quand}. J’espère que tu as salué les orties, de loin.",
    ],
    velo: [
      "Tu as fait du vélo ? À cette hauteur, on sent très bien les tilleuls.",
      "Du vélo ! J’accroche un brin de lavande à ta sonnette, en pensée.",
    ],
    muscu: [
      "De la muscu ! Moi je soulève un pilon, et il gagne souvent.",
      "Tu as fait de la muscu ? Viens écraser ces graines, elles se moquent de moi.",
    ],
    trail: ["Un trail ! Tu as des graines collées aux chaussettes, j’en suis sûre. Donne !"],
    rando: ["Une rando ! Si tu as vu une fleur jaune, je veux tout savoir."],
    natation: ["Tu as nagé ? L’eau, moi, je la fais chauffer avec des feuilles."],
    yoga: ["Ça, c’est le rythme de mes plantes. Elles trouvent que c’est déjà beaucoup."],
    danse: ["Tu as dansé ! Mes coquelicots aussi, mais eux, c’était le vent."],
    cheval: ["Un cheval ! Cache-lui ma menthe, s’il te plaît."],
    lendemain: [
      "Viens, on ne fait rien. Je connais un carré d’herbe très bien pour ça.",
      "J’ai mis de l’eau à chauffer. On la regarde ?",
      "Hier, tu bougeais. Aujourd’hui, on écoute pousser le basilic.",
    ],
    ordinaire: [
      "Ta séance {deQuand}, je l’ai racontée à la sauge. Elle écoute bien.",
      "Tu as fait ta séance, et moi j’ai renversé l’anis. Ça embaume !",
      "Une séance ! J’ai mis une fleur à la fenêtre. Une jaune.",
    ],
    calme: [
      "Goûte ça. Ce n’est pas un remède, c’est juste très mauvais.",
      "Tu sens, de là-haut ? C’est moi qui ai brûlé le romarin.",
      "J’étiquette mes bocaux. Celui-ci s’appelle « je ne sais plus ».",
    ],
  },
};
return { default: defaut };
  })();
  M["phrases/voix/basile.mjs"] = (() => {
// Basile : aubergiste, la cinquantaine, un tonneau et une marmite. Grosse voix, bonne table ; chaque histoire grossit quand il la raconte. Dans le tonneau, du jus de pomme : pas d’alcool, pas de clin d’œil.
const defaut = {
  id: "basile",
  nom: "Basile",
  phrases: {
    aucune: ["Bonjour, toi ! Assieds-toi, ici il y a une chaise pour chacun."],
    absence: [
      "Te voilà ! Pousse le chat et prends la bonne chaise.",
      "Te voilà ! J’ai une histoire pour toi. Elle a beaucoup grandi.",
    ],
    retour: ["Tu as repris ! Je remets une assiette, et la grande cuillère."],
    premiere: ["Ta première séance ! Dans dix ans, je dirai que j’étais là."],
    deuxieme: ["Deuxième séance ! J’ai dit vingt-deux à la table du fond. On a applaudi."],
    cap10: ["Dix séances ! Bon, moi j’ai annoncé cent, ça sonne mieux."],
    cap50: ["Cinquante séances ! Pour une fois, je n’ai rien eu à exagérer."],
    cap100: ["Cent séances ! Je voulais en rajouter, mais il n’y a plus de place."],
    "premier-5": ["Ton premier 5 km ! J’ai tapé sur la marmite, tout le monde est venu."],
    "premier-10": ["Ton premier 10 km ! Aujourd’hui, la soupe porte ton nom."],
    "premier-semi": ["Ton premier semi-marathon ! J’ai raconté ça debout sur une chaise, paix à la chaise."],
    "premier-course": ["Tu cours, c’est nouveau ! Dans ma version, c’était déjà un marathon."],
    "premier-muscu": ["De la muscu, c’est nouveau ! Mes tonneaux sont très contents."],
    "premier-sport": ["Un nouveau sport ! Ne m’explique pas, je préfère inventer."],
    "allure-record": ["Ta meilleure allure sur cette distance ! Cette fois, je raconte sans rien ajouter."],
    "longue-course": ["{km} km, ta plus longue course ! À ma table, ce soir, ça en fera le double."],
    "longue-velo": ["{km} km à vélo, jamais autant ! Dans ma version, tu traverses un désert."],
    "longue-marche": ["Ta plus longue marche ! Dans ma version, il y a un ours."],
    "charge-record": ["Tu n’avais jamais soulevé aussi lourd ! Dans ma version, c’était l’auberge."],
    "allure-mieux": [
      "Ton allure {deQuand} ! J’ai juré à tous qu’il y avait des étincelles.",
      "Plus vite que d’habitude ! Ma soupe en a fait des vagues.",
    ],
    "velo-vite": ["Plus vite que d’habitude à vélo ! J’ai raconté que les canards applaudissaient."],
    "semaine-pleine": ["Quelle semaine ! Pose-toi là, c’est moi qui fais le service."],
    "semaine-1": ["Première séance de la semaine ! J’ai sorti la grande marmite."],
    "semaine-2": [
      "Deux séances cette semaine ! J’ai dit trois, mais on me connaît.",
      "Deuxième de la semaine ! Je coupe la tarte en deux, ça tombe bien.",
    ],
    "semaine-3": ["Trois cette semaine ! À la table du fond, on parle déjà de trente."],
    regularite: ["Toutes ces semaines de suite ! On dirait ma soupe du jeudi."],
    "plusieurs-sports": ["Plusieurs sports dans la semaine ! C’est comme mon ragoût, tout va ensemble."],
    ensemble: ["Une séance à plusieurs ! Je raconterai qu’il y avait une foule."],
    denivele: ["{denivele} m de montée ! Moi, j’ai un escalier, et j’en parle encore."],
    tot: ["À {heure} ? Je venais à peine de finir une histoire."],
    dimanche: ["Une séance un dimanche ! Ce jour-là, mon sport à moi, c’est la louche."],
    longue: ["{duree} ! C’est le temps de mon ragoût, et lui ne bouge pas."],
    "tres-longue": ["{duree} ! Même mes histoires sont plus courtes. Enfin, presque."],
    course: [
      "Tu as couru ! J’ai raconté que la pluie n’arrivait pas à te toucher.",
      "Tu as couru {quand} ? Moi aussi, la marmite débordait.",
    ],
    marche: [
      "Une marche ! Toutes mes bonnes histoires commencent comme ça.",
      "Tu as marché ? Assieds-toi et raconte, j’ajouterai les loups.",
    ],
    velo: [
      "Du vélo ! Range-le près du chat, il aime la compagnie.",
      "Tu as roulé {quand} ! Dans ma version, il y avait un taureau.",
    ],
    muscu: [
      "De la muscu ? J’ai un tonneau de jus de pomme à déplacer.",
      "Tu as fait de la muscu ! Viens tourner mon ragoût, la cuillère tient debout.",
    ],
    rando: ["Une rando ! Et le casse-croûte, il y avait quoi dedans ? C’est pour l’histoire."],
    natation: ["Tu as nagé ! J’ai dit que tu avais parlé à une baleine."],
    equipe: ["Un sport d’équipe ! J’ai une grande table, ça tombe bien."],
    combat: ["Un sport de combat ! Ici, on se bat pour le dernier beignet."],
    neige: ["La neige ! Dans ma version, elle t’arrivait au chapeau."],
    lendemain: [
      "Assieds-toi, on ne fait rien. Je suis très fort à ça.",
      "La soupe mijote, et moi aussi. Prends une chaise.",
      "J’ai raconté ta séance d’hier. Il y a un géant, maintenant.",
    ],
    ordinaire: [
      "Ta séance {deQuand} ! Chez moi, elle a déjà trois versions.",
      "Tu as fait ta séance ! Prends une chaise, je m’occupe du reste.",
      "Belle séance, paraît-il. Le « paraît-il », c’est moi qui l’ai lancé.",
    ],
    calme: [
      "Je t’enverrais bien de la soupe, mais ma cuillère est trop courte.",
      "Le chat a pris ma chaise. On est en pourparlers.",
      "J’ai une histoire vraie. Enfin, elle l’était au début.",
    ],
  },
};
return { default: defaut };
  })();
  M["phrases/voix/thais.mjs"] = (() => {
// Thaïs : forgeronne, jeune, une enclume et un marteau. Directe, enthousiaste ; parle fort et entend de travers, à cause de l’enclume.
const defaut = {
  id: "thais",
  nom: "Thaïs",
  phrases: {
    aucune: ["Salut, là-haut ! Parle fort, j’ai l’enclume dans les oreilles."],
    absence: [
      "Hé, c’est toi ! Viens voir, j’ai fait un clou presque droit.",
      "Te revoilà ! Je pose le marteau. Bonjour !",
    ],
    retour: ["Tu as repris ! J’avais compris « du riz », c’est encore mieux !"],
    premiere: ["Ta première séance ! Je te forge un clou, un clou de fête."],
    deuxieme: ["Deuxième séance ! Je te forge un deuxième clou, ça fera une paire."],
    cap10: ["Dix séances ! J’ai tapé dix fois sur l’enclume, le chien est parti."],
    cap100: ["Cent séances ! J’ai tapé cent coups, maintenant je n’entends plus rien."],
    "premier-10": ["Ton premier 10 km ! J’ai fait sonner l’enclume jusqu’au lac."],
    "velo-50": ["Ton premier 50 km à vélo ! Et la chaîne a tenu ? Bonne chaîne."],
    "premier-velo": ["Un vélo, c’est nouveau ! Je peux le démonter un tout petit peu ?"],
    "premier-muscu": [["De la muscu, c’est nouveau ! J’adore, il y a du métal.", "charges"]],
    "premier-sport": ["Un nouveau sport ! J’avais compris « un nouveau porc », je préparais la paille."],
    "allure-record": ["Ta meilleure allure sur cette distance ! Ça, je le grave dans le fer."],
    "longue-velo": ["{km} km à vélo, jamais autant ! Donne cette chaîne, je la fais briller."],
    "longue-duree": ["Ta plus longue dans ce sport ! Mon feu s’est éteint avant."],
    "charge-record": ["Tu n’avais jamais soulevé aussi lourd ! Mon enclume fait moins la fière."],
    "allure-mieux": [
      "Ton allure {deQuand} ! On aurait dit une étincelle.",
      "Plus vite que d’habitude ? J’ai bien entendu ? Ouah !",
    ],
    "velo-vite": ["Plus vite que d’habitude à vélo ! Les roues ont dû chauffer."],
    "semaine-pleine": ["Quelle semaine ! Assieds-toi. Moi aussi, je laisse refroidir le fer."],
    "semaine-1": ["Première séance de la semaine ! J’allume la forge, on fait la paire."],
    "semaine-2": [
      "Deux séances cette semaine ! Ding, ding. C’était l’enclume.",
      "Deuxième de la semaine ! J’avais compris « deux zèbres », je les cherche encore.",
    ],
    "semaine-3": ["Trois cette semaine ! J’ai tapé trois coups, et le chat a changé de maison."],
    "deux-jours": ["Deux jours de suite ? Le fer aussi, je le laisse tiédir un peu."],
    regularite: ["Toutes ces semaines de suite ! C’est régulier comme un marteau, en plus joli."],
    ensemble: ["Une séance à plusieurs ! Ça devait faire du bruit, j’adore."],
    denivele: ["{denivele} m de montée ! Avec mon enclume, je fais trois marches."],
    tot: ["À {heure} ? Pour une fois que ce n’était pas moi, le bruit."],
    "heure-pile": ["Une heure pile ! C’est droit, c’est net, on dirait du métal."],
    longue: ["{duree} ! J’ai eu le temps de forger une grille, elle penche un peu."],
    course: [
      "Tu as couru ? J’ai cru que c’était mon marteau, ça tapait pareil.",
      "Tu courais {quand} ! Moi je cours après mes clous, ils roulent.",
    ],
    marche: [
      "Tu as marché ! Avec des clous aux semelles, ça ferait clic clic.",
      "Une marche ? J’ai regardé par terre, je cherchais l’escalier.",
    ],
    velo: [
      "Du vélo ! Si la chaîne fait un drôle de bruit, je tape dessus. Doucement.",
      "Tu as fait du vélo ! J’avais compris « un chameau », j’étais impatiente.",
    ],
    muscu: [
      ["De la muscu ! Toi tu lèves le fer, moi je tape dessus.", "charges"],
      "Tu as fait de la muscu ? L’enclume demande si elle peut venir.",
      "De la muscu ! Quoi, « plus bas » ? Je parle toujours comme ça !",
    ],
    natation: ["Tu as nagé ? Le fer chaud, dans l’eau, il fait « pschitt ». Et toi ?"],
    yoga: [["Du yoga ? En silence ? Complètement en silence ?", "yoga"]],
    danse: ["Tu as dansé ! Je fais la musique, j’ai deux marteaux."],
    combat: ["Un sport de combat ! Moi, je me bats avec une charnière."],
    glisse: ["Ça roule, ça glisse ! Je peux graisser quelque chose ?"],
    cheval: ["Un cheval ! Montre ses fers. Oh, ils sont jolis !"],
    lendemain: [
      "La forge est éteinte. Écoute ce silence, je l’ai fait moi-même.",
      "Aujourd’hui, je ne tape sur rien. Même les clous ont l’air contents.",
      "Ta séance d’hier ? J’en parle encore, un peu trop fort.",
    ],
    ordinaire: [
      "Quoi ? Une séance ? Attends, je pose le marteau !",
      "Ta séance {deQuand} ! J’ai tapé un grand coup pour toi, ça résonne encore.",
      "Tu as fait ta séance ! Moi j’ai fait une cuillère, elle ressemble à un clou.",
    ],
    calme: [
      "Quoi ? Rien ? Ah, d’accord !",
      "J’ai forgé un crochet pour la lune. Tu me tiens l’échelle ?",
      "Tu as dit quelque chose ? Ah non, c’était l’enclume.",
    ],
  },
};
return { default: defaut };
  })();
  M["phrases/voix/cyprien.mjs"] = (() => {
// Cyprien : marchand, la soixantaine, des tissus et une balance. Beau parleur, marchande tout, surtout avec lui-même. Ne propose jamais rien à acheter.
const defaut = {
  id: "cyprien",
  nom: "Cyprien",
  phrases: {
    aucune: ["Bonjour ! Je t’échange un bonjour contre un autre. Affaire conclue."],
    absence: [
      "Te voilà ! Assieds-toi sur les coussins. Les beaux, pas les autres.",
      "Te revoilà ! J’ai marchandé un rayon de soleil pour l’occasion.",
    ],
    retour: ["Tu as repris ! Je déroule ma plus belle étoffe, juste pour le plaisir."],
    premiere: ["Ta première séance ! La première pièce d’une collection, on la garde."],
    deuxieme: ["Deuxième séance ! J’en demandais une et demie, j’ai perdu."],
    cap10: ["Dix séances ! Moi qui compte par douzaines, je fais une exception."],
    cap50: ["Cinquante séances ! J’ai sorti le velours. On ne touche pas, on admire."],
    cap100: ["Cent séances ! Je n’ai rien d’assez beau à mettre à côté."],
    "premier-10": ["Ton premier 10 km ! J’ai posé ça sur la balance, elle a salué."],
    "premier-marathon": ["Ton premier marathon ! Je déroule le tapis rouge. Enfin, bordeaux."],
    "premier-velo": ["Un vélo, c’est nouveau ! Je l’échangerais bien contre ma mule. Elle refuse."],
    "premier-sport": ["Un nouveau sport ! Belle trouvaille, et je m’y connais en trouvailles."],
    "allure-record": ["Ta meilleure allure sur cette distance ! Ça, ça se range sous verre."],
    "longue-course": ["{km} km, ta plus longue course ! Mon mètre à ruban s’est enfui."],
    "longue-marche": ["Ta plus longue marche ! Ma mule réclame une carte et des explications."],
    "charge-record": ["Tu n’avais jamais soulevé aussi lourd ! Ma balance s’est cachée sous un tapis."],
    "allure-mieux": ["Ton allure {deQuand}, c’est de la soie ! Et je m’y connais."],
    "velo-vite": ["Plus vite que d’habitude à vélo ! Mes foulards ont changé d’étagère."],
    "semaine-pleine": ["Quelle semaine ! Prends le grand coussin, il est fait pour ça."],
    "semaine-1": ["Première séance de la semaine ! J’accroche le premier foulard."],
    "semaine-2": [
      "Deux séances cette semaine ! Une sur chaque plateau, la balance est ravie.",
      "Deuxième de la semaine ! On m’en propose trois poules, j’ai dit non.",
    ],
    "semaine-3": ["Trois cette semaine ! Le lot est complet, je fais un nœud autour."],
    regularite: ["Toutes ces semaines de suite ! C’est solide, ce tissu-là."],
    "plusieurs-sports": ["Plusieurs sports dans la semaine ! Quel bel assortiment."],
    ensemble: ["Une séance à plusieurs ! Vous avez eu un prix de groupe ?"],
    "compte-rond": ["{km} km tout rond ! Pas de monnaie à rendre, j’adore."],
    denivele: ["{denivele} m de montée ! Ma mule demande s’il y avait un autre chemin."],
    lundi: ["Une séance un lundi ! Personne ne veut jamais m’échanger un lundi."],
    courte: ["{minutes} minutes ! Les petits formats, ça part toujours en premier."],
    "heure-pile": ["Une heure pile ! Moi, j’aurais demandé une heure dix, pour négocier."],
    longue: ["{duree} ! C’est le temps que je mets à annoncer un prix."],
    course: [
      "Tu as couru ! Moi, je cours quand mes étoffes s’envolent.",
      "Tu as couru {quand}, et gratuitement ? Je ne m’en remets pas.",
    ],
    marche: [
      "Tu as marché ! J’ai fait ma vie comme ça, avec une mule bavarde.",
      "Une marche ! Le chemin ne coûte rien, c’est ma meilleure affaire.",
    ],
    velo: [
      "Du vélo ! J’ai proposé ma mule en échange. L’idée venait de la mule.",
      "Tu as roulé {quand} ! Deux roues te suffisent, moi j’en ai quatre et une mule.",
    ],
    muscu: [
      ["De la muscu ! Je pèse des plumes, et toi des haltères. Beau métier.", "charges"],
      "Tu as fait de la muscu ? J’ai un coffre de rideaux qui refuse de bouger.",
      "De la muscu ! Mes tapis se font tout légers, par politesse.",
    ],
    rando: ["Une rando ! Et personne à qui marchander, là-haut ? Quel calme."],
    natation: ["Tu as nagé ! Mes tissus aussi, une fois, et ils ont rétréci."],
    yoga: [["Un tapis ! J’en ai vu des milliers, et le tien sert à quelque chose.", "auSol"]],
    raquette: ["Un échange, puis un autre échange ! Voilà un sport de marchand."],
    precision: ["Viser juste, c’est tout mon métier. Surtout pour les prix."],
    lendemain: [
      "L’étal est fermé. Je fais la sieste sur le velours, il reste un coin.",
      "Aujourd’hui, je ne marchande rien. Enfin si, cinq minutes de soleil.",
      "Ta séance d’hier ? On m’en a offert deux chèvres, j’ai refusé.",
    ],
    ordinaire: [
      "Ta séance, je ne l’échange pas. Même contre deux tapis.",
      "Ta séance {deQuand}, quelle belle pièce ! Regarde-moi ces finitions.",
      "Tu as fait ta séance ! Je l’ai pesée, et la balance a souri.",
    ],
    calme: [
      "Touche ce tissu. Ah oui, de là-haut, c’est difficile.",
      "Je te laisse regarder le village pour rien. Zut, j’ai encore mal négocié.",
      "Bleu ou vert, ce foulard ? Tu as raison, je garde les deux.",
    ],
  },
};
return { default: defaut };
  })();
  M["phrases/voix/maia.mjs"] = (() => {
// Maïa : musicienne, vingt ans, un luth et un tambour. Entend du rythme partout, ne finit jamais ses chansons, rate ses rimes.
const defaut = {
  id: "maia",
  nom: "Maïa",
  phrases: {
    aucune: ["Salut, là-haut ! Je te cherche une chanson. Tu préfères les tristes ou les idiotes ?"],
    absence: [
      "C’est toi ! J’ai gardé ta chanson au chaud. Enfin, le début.",
      "Te revoilà ! Boum, boum, tsoin. C’était pour ton entrée.",
    ],
    retour: ["Tu as repris ! Le refrain aussi, du coup."],
    premiere: ["Ta première séance ! Voilà mon premier couplet."],
    deuxieme: ["Deuxième séance ! J’ai déjà le refrain, mais j’ai perdu les paroles."],
    cap10: ["Dix séances ! J’en ai fait une chanson en dix couplets, le public dort."],
    cap50: ["Cinquante séances ! J’ai cassé une corde en jouant ça."],
    cap100: ["Cent séances ! Ça rime avec danse, alors on danse."],
    "premier-5": ["Ton premier 5 km ! J’ai fait un roulement de tambour, la peau a tenu."],
    "premier-10": ["Ton premier 10 km ! J’écris la chanson, mais rien ne rime avec kilomètre."],
    "premier-marathon": ["Ton premier marathon ! Là, ce n’est plus une chanson, c’est un opéra."],
    "premier-course": ["Tu cours, c’est nouveau ! Je cherche ton tempo."],
    "premier-yoga": ["Tout ce calme, c’est nouveau ! Je range le tambour et je sors le luth."],
    "premier-sport": ["Un nouveau sport ! Ça se joue en trois temps ou en quatre ?"],
    "allure-record": ["Ta meilleure allure sur cette distance ! J’ai joué si vite que le luth fume."],
    "longue-course": ["Ta plus longue course ! J’ai chanté tout mon répertoire, deux fois."],
    "longue-nage": ["Ta plus longue nage ! Les grenouilles ont tenu la note pour toi."],
    "allure-mieux": [
      "Ton allure {deQuand} ! Mon tambour n’a pas suivi, il boude.",
      "Plus vite que d’habitude ! J’ai dû sauter un couplet.",
    ],
    "velo-vite": ["Plus vite que d’habitude à vélo ! Ça sifflait comme une flûte."],
    "semaine-pleine": ["Quelle semaine ! Viens, je te joue la chanson la plus molle du monde."],
    "semaine-1": ["Première séance de la semaine ! Et un, et deux, je prends le tambour."],
    "semaine-2": [
      "Deux séances cette semaine ! Boum, boum. J’ai déjà le rythme.",
      "Deuxième de la semaine ! Ça fait un écho, j’adore les échos.",
    ],
    "semaine-3": ["Trois cette semaine ! C’est une valse."],
    "deux-jours": ["Deux jours de suite ? Dans ma chanson, juste après, il y a un long silence."],
    regularite: ["Toutes ces semaines de suite ! Toi, tu as le sens du rythme."],
    ensemble: ["Une séance à plusieurs ! C’est un chœur, et quelqu’un chantait faux, non ?"],
    "allure-egale": ["Même allure que d’habitude ! J’ai rangé mon métronome, tu fais mieux."],
    tard: ["À {heure}, je jouais une berceuse. Raté, on dirait."],
    dimanche: ["Une séance un dimanche ! Ça rime avec branche, je note."],
    longue: ["{duree} ! Ma chanson du mouton est encore plus longue, demande au mouton."],
    course: [
      "Tu as couru ? J’ai mis tes pas au tambour, l’âne danse déjà.",
      "Tu courais {quand} ! Ça fait tap tap tap, c’est déjà une chanson.",
    ],
    marche: [
      "Tu as marché ! Une marche, ça se joue au tambour, j’étais prête.",
      "Tu as marché {quand} ! Ça rime avec « archer », mais je n’en connais aucun.",
    ],
    velo: [
      "Du vélo ! Ta sonnette, elle est en do ou en ré ?",
      "Tu as roulé ! J’en ai fait une chanson qui tourne, elle ne s’arrête plus.",
    ],
    muscu: [
      ["De la muscu ! Un poids qui se pose, ça fait un beau « boum ».", "charges"],
      "De la muscu ! Pour la rime, j’ai mis « laitue », pardon.",
      "Tu as fait de la muscu ? Moi, je porte le tambour, ça compte.",
    ],
    natation: ["Tu as nagé ! « Plouf », c’est ma note préférée."],
    danse: ["Tu as dansé ! J’arrive, je prends le tambour."],
    cardio: ["Ta séance change de rythme sans arrêt ! J’ai perdu une baguette."],
    rameur: ["Tu rames ! Un, deux, un, deux. Voilà une chanson facile."],
    cheval: ["Un cheval ! Tagada, tagada. Il compose tout seul."],
    lendemain: [
      "Aujourd’hui, je joue tout bas. C’est pour le chat, et pour toi.",
      "Dans une chanson, il y a aussi des silences. Écoute, celui-là est joli.",
      "J’ai mis ta séance d’hier en musique. Ça s’écoute les pieds dans l’herbe.",
    ],
    ordinaire: [
      "Ta séance {deQuand}, je l’ai dans la tête. Avec des paroles bizarres.",
      "Tu as fait ta séance ! Je la joue au luth ou au tambour ?",
      "Séance faite ! Ça rime avec fête, et cette fois je n’ai pas triché.",
    ],
    calme: [
      "J’ai trois chansons et une corde cassée. Choisis vite.",
      "La la la. Ne fais pas attention, je cherche la suite.",
      "Tu connais une rime pour « là-haut » ? J’ai déjà mis « chapeau ».",
    ],
  },
};
return { default: defaut };
  })();
  M["phrases/voix/nine.mjs"] = (() => {
// Nine : sept ans. Demande la suite de tout, compte de travers avec aplomb, joue à l’adulte. Simple et drôle, jamais mièvre.
const defaut = {
  id: "nine",
  nom: "Nine",
  phrases: {
    aucune: ["Moi c’est Nine. Tu peux me voir même si je me cache ?"],
    absence: [
      "C’est toi ! J’ai perdu une dent, tu veux voir le trou ?",
      "Te voilà ! On joue à la ferme ? Moi, je fais la vache.",
    ],
    retour: ["Tu as repris ! C’est comme quand je reprends du gâteau ?"],
    premiere: ["Ta première séance ! Première, ça fait combien ? Un ?"],
    deuxieme: ["Deuxième séance ! Alors ça fait un, et encore un. Onze !"],
    cap10: ["Dix séances ! C’est tous mes doigts, et il me reste les pieds."],
    cap50: ["Cinquante séances ! C’est plus que mille ?"],
    cap100: ["Cent séances ! Je sais compter jusqu’à cent, mais j’en saute."],
    "premier-5": ["Ton premier 5 km ! Moi j’ai cinq cailloux. C’est pareil ?"],
    "premier-10": ["Ton premier 10 km ! C’est loin comme la lune, ou après ?"],
    "premier-marathon": ["Un marathon, c’est où ? Et tu as dormi là-bas ?"],
    "premier-velo": ["Un vélo, c’est nouveau ! Il s’appelle comment ?"],
    "premier-nage": ["Tu nages, c’est nouveau ! Et les poissons, ils ont dit quoi ?"],
    "premier-sport": ["C’est un nouveau sport ? On a le droit de se rouler par terre ?"],
    "allure-record": ["Ta meilleure allure sur cette distance ! Tiens, un caillou en or, presque."],
    "longue-course": ["Ta plus longue course ! Et au bout du monde, il y a une barrière ?"],
    "longue-marche": ["Ta plus longue marche ! Tu as demandé combien de fois « c’est encore loin » ?"],
    "charge-record": ["Tu n’avais jamais soulevé aussi lourd ! Lourd comme moi avec mes bottes ?"],
    "denivele-record": ["Jamais autant de montée ! Tu as touché un nuage ? C’est mouillé ?"],
    "allure-mieux": [
      "C’est quoi, ton allure {deQuand} ? Tout le monde fait « oh » !",
      "Plus vite que d’habitude ! Tu avais un loup derrière ?",
    ],
    "semaine-pleine": ["Quelle semaine ! Tu veux t’asseoir ? Je te prête mon caillou."],
    "semaine-1": ["C’est la première de la semaine ! Et la semaine, elle finit où ?"],
    "semaine-2": [
      "Deux cette semaine ! Deux, c’est facile : un, deux, trois.",
      "C’est ta deuxième de la semaine ? Moi, j’ai sauté deux fois. Ou neuf.",
    ],
    "semaine-3": ["Trois séances ! Attends, je compte : un, deux, cinq. C’est ça."],
    "deux-fois": ["Deux fois le même jour ? Moi, c’est le goûter que je fais deux fois."],
    regularite: ["Toutes les semaines ! Comme le bain, sauf que toi, tu veux bien."],
    ensemble: ["Vous étiez plusieurs ? Et c’est qui qui commandait ?"],
    denivele: ["{denivele} m de montée ! Et pour redescendre, il y avait un toboggan ?"],
    tot: ["À {heure} ? Même le soleil était en pyjama !"],
    tard: ["À {heure} ? Et personne ne t’a dit d’aller au lit ?"],
    courte: ["{minutes} minutes ! C’est comme se brosser les dents, mais en mieux."],
    longue: ["{duree} ! C’est long comme une sieste ou comme un repas de grands ?"],
    course: [
      "Tu cours jusqu’où ? Jusqu’au bout ? Et après le bout ?",
      "Tu as couru ? Moi, je cours plus vite que les escargots. Des fois.",
    ],
    marche: [
      "Tu as marché ? Tu as donné la main à qui ?",
      "Moi aussi je marche ! Je fais des grands pas, comme les grands.",
    ],
    velo: [
      "Tu as fait du vélo ? Il mange quoi, ton vélo ?",
      "Ton vélo, il a combien de roues ? Moi, j’en veux sept.",
    ],
    muscu: [
      "C’est quoi, la muscu ? Tu portes un truc et tu le reposes ?",
      "Moi aussi je fais de la muscu ! Regarde, je porte le chat.",
    ],
    natation: ["Tu as nagé ! Et le lac, il a un bouchon au fond ?"],
    yoga: [["Moi aussi, je fais l’arbre ! Zut, l’arbre est tombé.", "yoga"]],
    danse: ["Tu as dansé ! Moi je tourne, et après c’est le village qui tourne."],
    grimpe: ["Tu grimpes ! Et le chat, tu l’as trouvé ?"],
    equipe: ["Une équipe ! Moi aussi j’en ai une, avec deux poules et un bâton."],
    neige: ["De la neige ! Tu en as mangé ? Moi oui."],
    cheval: ["Un cheval ! Il sait qu’il est un cheval ?"],
    lendemain: [
      "On ne fait rien ? Chouette, je sais très bien le faire.",
      "Je regarde une fourmi. Elle ne sait pas que je suis là.",
      "Hier, c’était toi. Aujourd’hui, c’est moi : je fais la statue. J’ai bougé ?",
    ],
    ordinaire: [
      "Tu as fait ta séance ? Et après ? Et après ?",
      "Ta séance {deQuand}, elle est rangée où, maintenant ?",
      "J’ai dit « belle séance », comme les grands. Je l’ai bien dit ?",
    ],
    calme: [
      "Moi aussi je travaille. Je fais « hm » et je regarde le toit.",
      "Pourquoi tu es en haut ? Tu as une échelle ?",
      "J’ai compté les canards. Il y en a sept, ou douze, ou un.",
    ],
  },
};
return { default: defaut };
  })();
  M["phrases/voix/commun.mjs"] = (() => {
// Commun : tout habitant qui n’a pas encore sa voix. Des phrases que n’importe qui dirait, sans métier ni manie.
const defaut = {
  id: "commun",
  nom: "",
  phrases: {
    aucune: ["Bonjour, toi là-haut. Bienvenue au village."],
    absence: [
      "Te revoilà. Ça fait plaisir.",
      "Tiens, bonjour ! Installe-toi, on a de la place.",
    ],
    retour: ["Tu as repris ? Ça, c’est une bonne nouvelle."],
    premiere: ["Ta première séance ! On en parle dans tout le village."],
    "allure-mieux": [
      "Impressionnante, ton allure {deQuand} ! Tout le monde s’est retourné.",
      "Plus vite que d’habitude ! On a senti le vent jusqu’ici.",
    ],
    "semaine-2": ["Deux séances cette semaine ? Ça se sait, ici."],
    course: [
      "Tu as couru ? Il m’avait bien semblé entendre passer quelqu’un.",
      "Alors, cette course ? Tu as vu du monde ?",
    ],
    marche: ["Tu as marché ? Raconte, qu’est-ce que tu as vu ?"],
    velo: [
      "Du vélo ? J’ai cru entendre une sonnette.",
      "Tu as roulé {quand} ? La route était bonne ?",
    ],
    muscu: [
      "De la muscu ? Il y a de belles pierres à porter, ici.",
      "Tu as fait de la muscu {quand} ? Le banc te laisse la place.",
    ],
    natation: ["Tu as nagé ? L’eau était bonne ?"],
    lendemain: [
      "On m’a raconté ta séance d’hier. J’ai demandé les détails.",
      "Tu regardes le village ? Prends ton temps, on est bien.",
      "On prend l’air devant la porte. Il y a une chaise de plus.",
    ],
    ordinaire: [
      "Ta séance {deQuand} ? On m’en a parlé, en bien.",
      "Une séance ! Ça s’entend jusqu’ici, tu sais.",
      "Tu as fait ta séance ? Raconte un peu.",
    ],
    calme: [
      "Bonjour, là-haut. Ici, tout va bien.",
      "Tu nous regardes ? Attends, je me recoiffe.",
      "Ça doit être joli, vu d’en haut.",
    ],
  },
};
return { default: defaut };
  })();
  M["phrases/voix/index.mjs"] = (() => {
/* Les voix du village. Un nouvel habitant : son fichier, puis son nom dans cette liste. Rien d'autre ne change.
   Sans fichier à lui, il parle déjà : voix/commun.mjs. */
const isaure = M["phrases/voix/isaure.mjs"].default;
const tomaz = M["phrases/voix/tomaz.mjs"].default;
const joren = M["phrases/voix/joren.mjs"].default;
const lison = M["phrases/voix/lison.mjs"].default;
const odile = M["phrases/voix/odile.mjs"].default;
const sacha = M["phrases/voix/sacha.mjs"].default;
const marthe = M["phrases/voix/marthe.mjs"].default;
const gil = M["phrases/voix/gil.mjs"].default;
const anselme = M["phrases/voix/anselme.mjs"].default;
const ruben = M["phrases/voix/ruben.mjs"].default;
const solene = M["phrases/voix/solene.mjs"].default;
const basile = M["phrases/voix/basile.mjs"].default;
const thais = M["phrases/voix/thais.mjs"].default;
const cyprien = M["phrases/voix/cyprien.mjs"].default;
const maia = M["phrases/voix/maia.mjs"].default;
const nine = M["phrases/voix/nine.mjs"].default;
const commun = M["phrases/voix/commun.mjs"].default;

const COMMUN = commun;
const VOIX = Object.fromEntries([isaure, tomaz, joren, lison, odile, sacha, marthe, gil, anselme, ruben, solene, basile, thais, cyprien, maia, nine].map((v) => [v.id, v]));
return { COMMUN, VOIX };
  })();
  M["phrases/remplir.mjs"] = (() => {
/* Poser des valeurs dans un texte, avec les espaces qui ne se coupent pas. Sans dépendance : la mémoire du village s'en sert sans charger les phrases. Pur. */
const TROUS = /\{(\w+)\}/g;
/** L'espace qui ne se coupe pas : « 12 km », « 5 h 40 », « Impressionnante ! ». */
const insecable = (t) => t.replace(/(\d) (?=[\dhkm]|minutes)/g, "$1\u00a0").replace(/(h) (?=\d)/g, "$1\u00a0").replace(/ (?=[!?:»])/g, "\u00a0").replace(/« /g, "«\u00a0");
const remplir = (modele, f) => insecable(modele.replace(TROUS, (_, nom) => f[nom]));
return { TROUS, remplir };
  })();
  M["phrases/choisir.mjs"] = (() => {
/* Ce que dit un habitant quand on le touche. Une fonction pure : même entrée, même phrase. Elle ne lit ni l'horloge, ni le stockage, ni le
   réseau, et n'écrit nulle part. Voir README.md pour l'appel, faits.mjs pour ce qui a le droit d'être dit. */
const { faits } = M["phrases/faits.mjs"];
const { SITUATIONS, SITUATION } = M["phrases/situations.mjs"];
const { VOIX, COMMUN } = M["phrases/voix/index.mjs"];
const { TROUS, remplir } = M["phrases/remplir.mjs"];


const MEMOIRE = 40; // assez pour faire le tour du village sans réentendre une phrase
const empreinte = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.codePointAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };
/** Une phrase s'écrit "texte", ou ["texte", "condition", …] quand elle demande plus que sa situation. */
const lire = (p) => (Array.isArray(p) ? { modele: p[0], si: p.slice(1) } : { modele: p, si: [] });

/** Le texte d'une phrase déjà choisie, dans une autre langue. Une traduction ou une valeur qui manque arrête tout : jamais du français en silence. */
function traduire(langue, { habitant, situation, i }, f) {
  const modele = langue?.textes?.[habitant]?.[situation]?.[i], v = modele && langue.valeurs(f);
  if (!modele) throw new TypeError(`sans traduction (${langue?.code || langue}) : ${habitant}/${situation}/${i}`);
  return langue.finir(modele.replace(TROUS, (_, nom) => { if (!v[nom]) throw new TypeError(`valeur manquante (${langue.code}) : ${nom}`); return v[nom]; }));
}

/** Toutes les phrases vraies pour cet habitant, à cet instant. Une phrase dont une valeur manque n'y est pas. */
function possibles(habitant, f, voix = VOIX) {
  const v = voix[habitant] || COMMUN, liste = dansLaVoix(v, f);
  // Une voix toute neuve n'a que quelques phrases : le fonds commun complète.
  return liste.length > 1 || v === COMMUN ? liste : [...liste, ...dansLaVoix(COMMUN, f)];
}
function dansLaVoix(v, f) {
  const liste = [];
  for (const s of SITUATIONS) {
    const phrases = v.phrases[s.id];
    if (!phrases?.length || !s.vraie(f)) continue;
    for (const [i, p] of phrases.entries()) {
      const { modele, si } = lire(p);
      if (si.every((c) => f[c]) && [...modele.matchAll(TROUS)].every(([, nom]) => f[nom])) liste.push({ id: `${v.id}/${s.id}/${empreinte(modele).toString(36)}`, situation: s.id, rang: s.rang, modele, habitant: v.id, i });
    }
  }
  return liste;
}

/** De quoi parle une phrase déjà dite : « km », « duree », « quand »… Deux phrases de suite ne citent pas le même chiffre ni le même jour. */
const reperes = (modele) => new Set([...[...modele.matchAll(TROUS)].map(([, nom]) => ({ minutes: "duree", deQuand: "quand" })[nom] || nom), ...(/\d km|ilom/.test(modele) ? ["km"] : [])]);
function modeleDe(id, voix) {
  const [v, s, h] = String(id || "").split("/");
  return ((v === COMMUN.id ? COMMUN : voix[v])?.phrases[s] || []).map((p) => lire(p).modele).find((m) => empreinte(m).toString(36) === h) || "";
}
/** Une préférence : elle s'efface si elle ne laisse plus rien à dire. */
const garder = (liste, test) => { const reste = liste.filter(test); return reste.length ? reste : liste; };

/**
 * @param {object} entree
 * @param {string} entree.habitant « joren », « lison »… Un habitant sans voix à lui parle avec voix/commun.mjs.
 * @param {object|null} [entree.derniere] La dernière séance, lue par depuis-titan.mjs ; null s'il n'y en a pas.
 * @param {object[]} [entree.historique] Les séances d'avant, les plus récentes, sans trou.
 * @param {boolean} [entree.complet] Vrai seulement si l'historique contient tout le journal.
 * @param {string} entree.jour Le jour de la personne : « 2026-12-29 ».
 * @param {string[]} [entree.dites] Les « id » déjà rendus, du plus ancien au plus récent. UNE liste pour tout le village, pas une par habitant.
 * @param {object|null} [entree.langue] Le paquet langues/en/index.mjs ou langues/de/index.mjs ; rien pour le français. Ne change que le texte, jamais l'identifiant.
 * @returns {{id: string, situation: string, texte: string}}
 */
function phrase({ habitant, derniere = null, historique = [], complet = false, jour, dites = [], voix = VOIX, langue = null }) {
  const f = faits({ derniere, historique, complet, jour }), recentes = dites.slice(-MEMOIRE), avant = recentes.at(-1) || "", sujet = avant.split("/")[1];
  const cites = reperes(modeleDe(avant, voix)), tirage = (n, ...sel) => empreinte([habitant, jour, f.seance?.id || "", avant, recentes.length, ...sel].join("|")) % n;
  const rare = (p) => SITUATION[p.situation].rare, permis = !recentes.some((id) => SITUATION[id.split("/")[1]]?.rare) && tirage(4, "rare") === 0;
  let reste = garder(possibles(habitant, f, voix), (p) => p.id !== avant);
  reste = garder(reste, (p) => ![...reperes(p.modele)].some((r) => cites.has(r)));
  reste = garder(reste, (p) => permis || !rare(p));
  const neuves = reste.filter((p) => !recentes.includes(p.id));
  if (!neuves.length) reste = [[...reste].sort((a, b) => recentes.lastIndexOf(a.id) - recentes.lastIndexOf(b.id))[0]]; // tout a été dit : la plus ancienne revient
  else { // deux voisins ne commentent pas la même chose l'un après l'autre
    reste = garder(neuves, (p) => p.situation !== sujet || SITUATION[sujet].rang >= 4);
    const rang = Math.min(...reste.map((p) => p.rang));
    reste = reste.filter((p) => p.rang === rang);
  }
  const p = reste[tirage(reste.length)];
  return { id: p.id, situation: p.situation, texte: langue ? traduire(langue, p, f) : remplir(p.modele, f) };
}
return { remplir, MEMOIRE, lire, traduire, possibles, phrase };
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
  const api = Object.assign({ M }, M["phrases/depuis-titan.mjs"], M["phrases/choisir.mjs"]);
  root.TitanVillagePhrases = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
