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
export const AUSSI = { trail: "course", rando: "marche", "eau-libre": "natation" };

const mots = (t) => t.split(" ");
export const GENRE_DE = Object.fromEntries(Object.entries(GENRES).flatMap(([g, ids]) => mots(ids).map((id) => [id, g])));
export const genreDe = (sport) => GENRE_DE[sport] || "autre";
export const familleDe = (sport) => FAMILLES[genreDe(sport)] || sport;

const parmi = (ids) => { const s = new Set(mots(ids)); return (sport) => s.has(sport); };
/** Ce qu'une phrase peut demander au sport lui-même : le mot « yoga », un tapis au sol, des skis, le compte du tennis, les trois épreuves. */
export const PRECISIONS = {
  yoga: parmi("yoga yoga_mobility"),
  etire: parmi("yoga yoga_mobility stretching"),
  auSol: parmi("yoga yoga_mobility pilates stretching"),
  ski: (sport) => genreDe(sport) === "neige" && sport !== "snowboard",
  tennis: parmi("tennis padel beach_tennis wheelchair_tennis"),
  tri: parmi("triathlon"),
};
