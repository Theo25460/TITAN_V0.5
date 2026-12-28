/* TITAN · Le repère de chaque sport (F6). Même code sur le site et dans l'application (mobile/scripts/sync-web-core.mjs).
   Une seule question : « est-ce que je progresse ? ». La table dit, sport par sport, la mesure qui compte, son sens et ce que deux séances
   doivent avoir en commun pour se comparer. pour(sport, journal) rend
     { etat, mesure, sens, unite, recent, avant, k, n, conditions, points, manque, prudence }
   etat : « progresse », « stable », « baisse », « manque » (trop peu : manque dit quoi), « sans » (ces séances ne se comparent pas : raison
   dit pourquoi) ou « absent » (rien du tout : parachutisme, parapente, plongée, apnée, palmes-masque-tuba, par sécurité).
   Règles : jamais deux séances de conditions différentes ; une condition notée d'un seul côté écarte la séance ; jamais une durée estimée ;
   jamais un verdict plus petit que l'écart ordinaire entre deux séances ; aucun conseil, aucune cible. Pur : rien n'est changé ni envoyé.
   Les phrases sont écrites par le site et l'application ; seuls les noms français des records sont ici, comme dans js/sport-insights.js. */
(function (root) {
  "use strict";
  const T = () => root.TitanTraining, S = () => root.TitanSports, I = () => root.TitanInsights, G = () => root.TitanProgression;
  const JOUR = 86400000;
  /** Huit séances comparables, dix matchs : en dessous, le hasard donne trop de faux verdicts (rejoué dans tests/repere.test.mjs). */
  const SEUILS = Object.freeze({ seances: 8, matchs: 10, bouts: 5, dernieres: 10, jours: 365, actif: 45, references: 12, ecartMatchs: 3, variation: 0.8 });

  /* ---------- Lire une valeur ---------- */
  const rempli = (v) => v !== undefined && v !== null && v !== "";
  const nombre = (v) => { if (!rempli(v) || typeof v === "boolean") return null; const n = Number(typeof v === "string" ? v.replace(",", ".") : v); return Number.isFinite(n) ? n : null; };
  const positif = (v) => { const n = nombre(v); return n !== null && n > 0 ? n : null; };
  const norme = (v) => String(v ?? "").trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/\s+/g, " ").toLocaleLowerCase("fr-FR");
  const quand = (l) => new Date(l?.date).getTime();
  const idDe = (l) => String(l?.client_event_id || l?.details?.client_event_id || l?.id || "");
  const trier = (xs) => [...xs].sort((a, b) => a - b);
  function quantile(xs, q) {
    if (!xs.length) return 0;
    const s = trier(xs), i = (s.length - 1) * q, bas = Math.floor(i);
    return s[bas] + (s[Math.min(bas + 1, s.length - 1)] - s[bas]) * (i - bas);
  }
  const arrondi = (v, d = 4) => Math.round(v * 10 ** d) / 10 ** d;
  const metresDe = (l) => { const v = positif(l?.val); return v === null ? null : l.unit === "m" ? v : l.unit === "km" ? v * 1000 : null; };
  const monteeDe = (l) => nombre(l?.details?.elevation) ?? nombre(l?.details?.gpxStats?.ascent) ?? nombre(l?.details?.extras?.elevation);
  /** Ce qui se lit hors des champs du sport. */
  const RONDE = 20;
  const ronde = (min) => min > 0 && Math.abs(min - Math.round(min)) < 1e-6;
  const LUS = {
    minutes: (l) => T().duration(l),
    // La durée d'une allure : sous vingt minutes, une minute ronde n'a pas ses secondes, et une demi-minute change la réponse.
    temps: (l) => { const min = T().duration(l); return ronde(min) && min < RONDE ? null : min; },
    metres: metresDe,
    km: (l) => { const m = metresDe(l); return m === null || l.details?.extras?.distance_unknown ? null : m / 1000; },
    pente: (l) => { const m = metresDe(l), e = monteeDe(l); return m > 0 && e !== null && e >= 0 ? e / (m / 1000) : null; },
    rpe: (l) => positif(l?.details?.bio?.rpe),
    montee: (l) => (monteeDe(l) > 0 ? monteeDe(l) : null),
  };
  const CALCULES = [...Object.keys(LUS), "exercices", "max_done", "grade_system"];
  const lireChamp = (l, champ) => (LUS[champ] ? LUS[champ](l) : l?.details?.extras?.[champ]);

  /* ---------- Les mesures ----------
     besoins : sans eux, rien ne se lit. memes : identiques. ecarts : [champ, écart, relatif]. accord : identiques, ou absents des deux côtés ;
     accordEcarts : proches, ou absents des deux côtés. pas : le plus petit changement qui se dit, dans l'unité ; pasRel : en part de la valeur.
     marque : la meilleure valeur, dans ces conditions exactes, est un record ; [] : une partie ou une série se suffit, quel que soit leur nombre. */
  const champ = (id) => (l) => nombre(lireChamp(l, id));
  /** Une mesure tenue par une seule valeur notée. */
  const simple = (id, valeur, sens, unite, memes, o = {}) => ({ id, sens, unite, besoins: [valeur, ...memes], memes, valeur: champ(valeur), ...o });
  const DEHORS = ["surface", "terrain", "session_type", "ride_type", "technique", "water", "snow", "surface_state", "conditions", "bike_type", "route_type"];
  const SORTIE = { besoins: ["km", "temps"], ecarts: [["km", 0.1, true]], accord: DEHORS, accordEcarts: [["pente", 20], ["rpe", 1], ["pack_kg", 2]], pasRel: 0.01, prudence: "rpe" };
  const PARTIES = { accordEcarts: [["pente", 20], ["swim_m", 0.05, true], ["bike_km", 0.05, true], ["run_km", 0.05, true]], ecarts: [["km", 0.05, true]], accord: ["session_type"], prudence: null };
  const surEpreuve = (nom) => ({ besoins: ["event"], si: (l) => l.details?.extras?.event === nom });
  const epreuve = (nom, regle) => ({ ...regle, besoins: ["event", ...regle.besoins], si: surEpreuve(nom).si });
  const M = {
    coups: simple("coups", "strokes", -1, "coups", ["holes"], { pas: 1, marque: true, prudence: "parcours" }),
    fleche: simple("fleche", "avg_score", 1, "points", ["distance_m", "bow"], { pas: 0.1, marque: true }),
    tir: simple("tir", "score", 1, "points", ["shots", "distance_m", "position"], { pasRel: 0.01, marque: true }),
    partie: simple("partie", "best_score", 1, "points", ["games"], { pas: 2, marque: [] }),
    flechettes: simple("flechettes", "avg_3darts", 1, "points", [], { pas: 0.5, marque: true }),
    serie: { ...simple("serie", "best_break", 1, "points", []), besoins: ["best_break", "frames"], ecarts: [["frames", 0.34, true]], pas: 1, marque: [] },
    allure: { id: "allure", sens: -1, unite: "min/km", memes: [], valeur: (l) => LUS.minutes(l) / LUS.km(l), ...SORTIE },
    vitesse: { id: "vitesse", sens: 1, unite: "km/h", memes: [], valeur: (l) => LUS.km(l) / (LUS.minutes(l) / 60), ...SORTIE },
    nage: { id: "nage", sens: -1, unite: "min/100 m", besoins: ["metres", "temps"], memes: [], valeur: (l) => LUS.minutes(l) / (LUS.metres(l) / 100), ecarts: [["metres", 0.1, true]], accord: ["stroke", "pool", "conditions"], accordEcarts: [["rpe", 1]], pasRel: 0.01, prudence: "rpe" },
    rame: { id: "rame", sens: -1, unite: "min/500 m", besoins: ["distance_m", "temps"], memes: [], valeur: (l) => LUS.minutes(l) / (positif(l.details.extras.distance_m) / 500), ecarts: [["distance_m", 0.01, true]], pasRel: 0.005 },
    puissance: { ...simple("puissance", "avg_power", 1, "W", []), besoins: ["avg_power", "minutes"], ecarts: [["minutes", 0.1, true]], accord: ["bike_type"], accordEcarts: [["rpe", 1]], pasRel: 0.02, prudence: "rpe" },
    chrono: simple("chrono", "best_time_s", -1, "chrono", ["rep_distance_m"], { pasRel: 0.005, marque: true }),
    course: epreuve("Course", simple("course", "best_time_s", -1, "chrono", ["race_distance_m"], { pasRel: 0.005, marque: true })),
    saut: epreuve("Saut", simple("saut", "best_distance_m", 1, "metres", ["jump_type"], { pas: 0.02, marque: true })),
    lancer: epreuve("Lancer", simple("lancer", "best_distance_m", 1, "metres", ["throw_type"], { pas: 0.1, marque: true, prudence: "engin" })),
    tour: simple("tour", "best_lap_s", -1, "chrono", ["venue"], { pasRel: 0.003, marque: true }),
    manche: simple("manche", "best_run_s", -1, "chrono", ["venue"], { pasRel: 0.003, marque: true }),
    tremplin: simple("tremplin", "best_distance_m", 1, "metres", ["venue"], { pas: 0.5, marque: true }),
    reprise: simple("reprise", "avg_score", 1, "%", ["focus"], { pas: 0.5, marque: true }),
    plongeon: simple("plongeon", "avg_score", 1, "points", ["height"], { pas: 0.1, marque: true }),
    fautes: simple("fautes", "faults", -1, "points", ["height_cm", "courses"], { pas: 1, zero: true }),
    fautesObstacle: { ...simple("fautes", "faults", -1, "points", ["height_cm"], { pas: 1, zero: true }), besoins: ["work", "faults", "height_cm"], si: (l) => l.details?.extras?.work === "Obstacle" },
    fautesPhase: simple("fautes", "faults", -1, "points", ["phase"], { pas: 1, zero: true }),
    epreuve: simple("epreuve", "top_load", 1, "kg", ["event"], { accord: ["distance_m", "hold_seconds"], pasRel: 0.02, marque: true }),
    jet: { ...simple("jet", "distance_m", 1, "metres", ["event"], { pas: 0.1, marque: true }), si: (l) => !positif(l.details?.extras?.top_load) },
    maintien: { ...simple("maintien", "hold_seconds", 1, "s", ["event"], { pas: 1, marque: true }), si: (l) => !positif(l.details?.extras?.top_load) && !positif(l.details?.extras?.distance_m) },
    porte: simple("porte", "load_per_hand", 1, "kg", ["metres"], { pasRel: 0.02, marque: true }),
    cibles: simple("cibles", "targets_hit", 1, "cibles", ["shots"], { pas: 1, marque: true, zero: true }),
    balises: { id: "balises", sens: 1, unite: "%", besoins: ["controls", "controls_missed"], memes: [], valeur: (l) => part(l, "controls", "controls_missed"), ecarts: [["controls", 0.25, true]], pas: 2 },
    obstacles: { id: "obstacles", sens: 1, unite: "%", besoins: ["obstacles", "obstacles_failed"], memes: [], valeur: (l) => part(l, "obstacles", "obstacles_failed"), ecarts: [["km", 0.1, true]], pas: 2 },
    montee: { id: "montee", sens: 1, unite: "m/min", besoins: ["montee", "temps"], memes: [], valeur: (l) => LUS.montee(l) / LUS.minutes(l), ecarts: [["minutes", 0.1, true]], accordEcarts: [["rpe", 1]], pasRel: 0.02 },
    ateliers: { id: "ateliers", sens: -1, unite: "min", besoins: ["stations", "temps"], memes: ["stations"], valeur: LUS.minutes, accord: ["rounds", "session_type"], accordEcarts: [["rpe", 1]], pasRel: 0.01 },
    corde: simple("corde", "repetitions", 1, "sauts", ["work_time"], { accord: ["rounds"], pasRel: 0.02 }),
    charge: { id: "charge", sens: 1, unite: "kg", besoins: ["exercices"], memes: ["exercice"], ecarts: [["reps", 2]], pasRel: 0.02, lire: charges },
    repetitions: { id: "repetitions", sens: 1, unite: "reps", besoins: ["exercices"], memes: ["exercice"], accord: ["assistance"], pas: 1, lire: repetitions },
    tenue: { id: "tenue", sens: 1, unite: "s", besoins: ["exercices"], memes: ["exercice", "lest"], accord: ["assistance"], pas: 2, lire: (l) => tenues(l) },
    cotation: { id: "cotation", sens: 1, unite: "cotation", besoins: ["max_done", "grade_system"], memes: ["grade_system"], accord: ["climbing_discipline", "location", "belay"], pas: 1, lire: cotations, montre: ["grade_system", "climbing_discipline", "location"] },
  };
  M.trajet = { ...M.vitesse, ...PARTIES };
  M.lancers = { ...M.coups, id: "lancers", unite: "lancers" };
  // La même distance, ou la même durée (« 30 min ») : deux groupes à part. Une durée choisie est ronde ; 2 000 m en 8 min tout juste sont une distance, sans ses secondes.
  M.rameDuree = { ...M.rame, besoins: ["distance_m", "minutes"], ecarts: [["minutes", 0.01, true]], si: (l) => { const min = LUS.minutes(l); return ronde(min) && (min >= RONDE || positif(l.details?.extras?.distance_m) % 500 !== 0); } };
  function part(l, fait, rate) { const a = nombre(lireChamp(l, fait)), b = nombre(lireChamp(l, rate)); return a + b > 0 ? (100 * a) / (a + b) : null; }

  /* Un exercice est son nom, sa variante et son matériel. Une séance donne une entrée par exercice. */
  const exercicesDe = (l) => (Array.isArray(l?.details?.exercises) ? l.details.exercises : []).filter((e) => e?.name);
  const aide = (l) => { const a = String(l.details?.extras?.assistance || ""); return a === "Sans aide" ? "" : a; };
  function charges(l) {
    return [...(G()?.exercisesOf?.(l).values() || [])].filter((e) => e.loaded).map((e) => ({ v: e.topWeight, c: { exercice: e.key, reps: e.topReps }, nom: e.name }));
  }
  function repetitions(l) {
    return exercicesDe(l).filter((e) => e.kind !== "hold").flatMap((e) => {
      const rows = I().sets(e);
      return rows.length && rows.every((r) => !(r.weight > 0)) ? [{ v: Math.max(...rows.map((r) => r.reps)), c: { exercice: I().exerciseKey(e), assistance: aide(l) }, nom: e.name }] : [];
    });
  }
  const tenues = (l) => I().tenues(l).map((x) => ({ v: x.secondes, c: { exercice: x.key, lest: x.lest, assistance: x.aide }, nom: x.name }));
  function cotations(l) {
    const x = l.details?.extras || {}, g = I().grade(x.max_done, x.grade_system);
    return g ? [{ v: g.score, texte: g.label, c: { grade_system: x.grade_system, climbing_discipline: x.climbing_discipline || "", location: x.location || "", belay: x.belay || "" } }] : [];
  }

  /* ---------- La table ---------- */
  const TABLE = new Map();
  const poser = (ids, decision) => { for (const id of ids.split(",")) { if (TABLE.has(id)) throw new Error(`Sport décidé deux fois : ${id}`); TABLE.set(id, decision); } };
  const sans = (raison) => ({ raison });
  // Rien : aucune invitation à aller plus profond, plus haut ou plus longtemps sans respirer.
  poser("skydiving,paragliding,diving,freediving,snorkeling", { absent: true });
  // Un résultat : gagné, nul ou perdu.
  poser("tennis,padel,beach_tennis,platform_tennis,real_tennis,wheelchair_tennis,badminton,table_tennis,squash,pickleball,racquetball,racketlon", { matchs: true });
  poser("volleyball,beach_volleyball,sitting_volleyball,futnet,sepak_takraw,football,futsal,beach_soccer,blind_football,basketball,basketball_3x3,wheelchair_basketball,netball,korfball,handball,beach_handball,tchoukball,rugby,rugby_sevens,wheelchair_rugby,american_football,flag_football,australian_rules_football,gaelic_football,hurling,camogie", { matchs: true });
  poser("ice_hockey,field_hockey,inline_hockey,floorball,bandy,ringette,underwater_hockey,underwater_rugby,water_polo,canoe_polo,lacrosse,lacrosse_sixes,baseball,softball,cricket,ultimate,dodgeball,goalball,kabaddi,kho_kho,cycle_ball,cycle_polo,polo,roller_derby", { matchs: true });
  poser("boxing,thaiboxing,kickboxing,savate,mma,bjj,grappling,judo,wrestling,freestyle_wrestling,greco_roman_wrestling,sambo,sumo,hapkido,kung_fu,wushu,karate,taekwondo,fencing,kendo,arnis_eskrima,arm_wrestling,tug_of_war", { matchs: true });
  poser("petanque,bocce,boccia,croquet,curling", { matchs: true });
  // Une mesure, dans ses conditions.
  poser("golf", [M.coups]);
  poser("disc_golf", [M.lancers]);
  poser("archery", [M.fleche]);
  poser("shooting", [M.tir]);
  poser("bowling", [M.partie]);
  poser("darts", [M.flechettes]);
  poser("billiards_pool,snooker", [M.serie]);
  poser("running,treadmill,race_walking,walking,nordic_walk,trail,fell_running,rucking", [M.allure]);
  poser("cycling,cycling_road,gravel,mountain_bike,cyclocross,para_cycling,handbike,rowing,coastal_rowing,kayak,canoe_sprint,outrigger_canoe,dragon_boat,surfski,paddle,cross_country_skiing,roller_ski,roller", [M.vitesse]);
  poser("triathlon,duathlon,aquathlon,swimrun,adventure_racing", [M.trajet]);
  poser("cycling_indoor,spinning", [M.puissance]);
  poser("rowing_machine", [M.rame, M.rameDuree, M.puissance]);
  poser("swimming,para_swimming,finswimming,open_water_swimming", [M.nage]);
  poser("sprint,hurdles", [M.chrono]);
  poser("athletics,para_athletics", [M.course, M.saut, M.lancer]);
  poser("cycling_track,speed_skating,short_track_speed_skating,ice_skating,inline_speed_skating,karting,motocross", [M.tour]);
  poser("bmx_racing,bobsleigh,luge,skeleton", [M.manche]);
  poser("ski_jumping", [M.tremplin]);
  poser("dressage", [M.reprise]);
  poser("show_jumping", [M.fautes]);
  poser("equestrian", [M.fautesObstacle]);
  poser("eventing", [M.fautesPhase]);
  poser("springboard_diving", [M.plongeon]);
  poser("strongman,highland_games", [M.epreuve, M.jet, M.maintien]);
  poser("grip_sport", [M.epreuve, { ...M.maintien, si: (l) => !positif(l.details?.extras?.top_load) }]);
  poser("farmers_walk", [M.porte]);
  poser("biathlon", [M.cibles]);
  poser("orienteering,rogaining,ski_orienteering", [M.balises]);
  poser("obstacle_course", [M.obstacles]);
  poser("stair_climbing", [M.montee]);
  poser("hyrox", [M.ateliers]);
  poser("rope_jump", [M.corde]);
  poser("muscu_gym,muscu_home,muscu_builder,powerlifting,weightlifting,para_powerlifting,kettlebell", [M.charge, M.repetitions, M.tenue]);
  poser("bodyweight,abs_session,dips,pompes,tractions,squat,street_workout", [M.repetitions, M.tenue, M.charge]);
  poser("plank", [M.tenue, M.repetitions, M.charge]);
  poser("climbing,bouldering,climbing_route,sport_climbing,ice_climbing", [M.cotation]);
  // Ces séances ne se comparent pas entre elles.
  poser("yoga,yoga_mobility,pilates,stretching,qigong,taichi,aquagym,aikido,krav_maga", sans("douce"));
  poser("surfing,bodyboarding,skimboarding,sailing,windsurf,kitesurf,wakeboard,water_skiing,alpine_skiing,snowboard,telemark_skiing,freestyle_skiing,ski_touring,ski_mountaineering,nordic_combined,speed_skiing,rafting,canyoning,canoe_slalom", sans("conditions"));
  poser("skateboarding,parkour,bmx,bmx_freestyle,artistic_cycling,dance,ballet,hiphop,salsa,zumba,pole_dance,breakdance,gymnastics,artistic_gymnastics,acrobatic_gymnastics,aerobic_gymnastics,rhythmic_gymnastics,trampoline_gymnastics,cheerleading,circus,figure_skating,artistic_swimming,capoeira", sans("figures"));
  poser("crossfit,hiit,fitness_class,elliptical,sandbag,trx,modern_pentathlon,lifesaving_sport", sans("circuit"));
  poser("velotaf,hiking,trekking,snowshoeing,alpinism,via_ferrata,horse_racing", sans("trajet"));

  const decide = (sport) => TABLE.get(sport) || null;
  const regles = (sport) => { const d = decide(sport); return Array.isArray(d) ? d : []; };
  const champsDe = (regle) => [...new Set([...regle.besoins, ...regle.memes.filter((m) => !regle.lire)])];
  /** Le catalogue en ligne fait foi : un champ qu'il ne connaît pas encore n'est ni demandé ni attendu. */
  const connu = (sport, id) => CALCULES.includes(id) || (root.SPORTS_CONFIG?.[sport]?.extraFields || []).some((f) => f?.id === id);

  /* ---------- Une séance, lue par une règle ---------- */
  /** Sans durée du tout, c'est elle qui manque, pas ses secondes. */
  const manquants = (regle, l) => absentsDe(regle, l).map((b) => (b === "temps" && !LUS.minutes(l) ? "minutes" : b));
  const proches = (a, b, ecart, relatif = false) => Math.abs(a - b) <= (relatif ? ecart * Math.max(Math.abs(a), Math.abs(b)) : ecart) + 1e-9;
  function absentsDe(regle, l) {
    if (regle.besoins[0] === "event" && !rempli(lireChamp(l, "event"))) return ["event"];
    if (regle.besoins[0] === "work" && !rempli(lireChamp(l, "work"))) return ["work"];
    if (regle.lire) return regle.lire(l).length ? [] : regle.besoins[0] === "exercices" ? ["exercices"] : regle.besoins.filter((b) => !rempli(l.details?.extras?.[b]));
    return regle.besoins.filter((b) => { const v = lireChamp(l, b); return !rempli(v) || (typeof v !== "string" ? !(v > 0) && !(v === 0 && (regle.zero || /_missed$|_failed$/.test(b))) : !v.trim()); });
  }
  /** @returns {{ v: number, texte?: string, nom?: string, c: Record<string, any>, t: number, id: string, log: any }[]} */
  function lire(regle, l) {
    if (regle.si && !regle.si(l)) return [];
    const base = { t: quand(l), id: idDe(l), log: l };
    const autres = Object.fromEntries([...(regle.accord || []), ...(regle.accordEcarts || []).map(([c]) => c)].map((c) => [c, lireChamp(l, c) ?? ""]));
    if (regle.lire) return regle.lire(l).map((e) => ({ ...base, ...e, c: { ...autres, ...e.c } })).filter((e) => Number.isFinite(e.v));
    if (manquants(regle, l).length) return [];
    const v = regle.valeur(l), lus = [...regle.memes, ...(regle.ecarts || []).map(([c]) => c), ...(regle.montre || [])];
    return v !== null && Number.isFinite(v) && (v > 0 || (v === 0 && regle.zero)) ? [{ ...base, v, c: { ...autres, ...Object.fromEntries(lus.map((c) => [c, lireChamp(l, c)])) } }] : [];
  }
  const egal = (a, b) => (nombre(a) !== null && nombre(b) !== null ? nombre(a) === nombre(b) : norme(a) === norme(b));
  function comparables(regle, a, b) {
    if (regle.memes.some((c) => !egal(a.c[c], b.c[c])) || (regle.accord || []).some((c) => !egal(a.c[c], b.c[c]))) return false;
    if ((regle.ecarts || []).some(([c, e, r]) => !proches(nombre(a.c[c]), nombre(b.c[c]), e, r))) return false;
    return (regle.accordEcarts || []).every(([c, e, r]) => { const x = nombre(a.c[c]), y = nombre(b.c[c]); return x === null || y === null ? x === y : proches(x, y, e, r); });
  }

  /* ---------- Le journal d'un sport ---------- */
  const duJournal = (sport, logs, now) => (Array.isArray(logs) ? logs : []).filter((l) => {
    const t = quand(l);
    return l?.sport === sport && !l.partieDe && Number.isFinite(t) && t <= now && t > now - SEUILS.jours * JOUR && T().counted(l) && T().plausible(l);
  }).sort((a, b) => quand(b) - quand(a) || (idDe(a) < idDe(b) ? 1 : -1));

  /** Le groupe de séances comparables à lire : le plus fourni de ceux qui vivent encore, sinon le plus fourni. */
  function choisir(liste, logs) {
    const groupes = [];
    liste.forEach((regle, rang) => {
      const lues = logs.flatMap((l) => lire(regle, l)), vues = new Set();
      let essais = 0;
      for (const ref of lues) {
        if (vues.has(ref)) continue;
        if (++essais > SEUILS.references) break;
        const groupe = lues.filter((x) => x === ref || comparables(regle, ref, x));
        for (const x of groupe) vues.add(x);
        groupes.push({ regle, rang, ref, groupe });
      }
    });
    if (!groupes.length) return null;
    const recent = Math.max(...groupes.map((g) => g.ref.t)), assez = (g) => (g.groupe.length >= SEUILS.seances ? 1 : 0), vit = (g) => (g.ref.t >= recent - SEUILS.actif * JOUR ? 1 : 0);
    return groupes.sort((a, b) => assez(b) - assez(a) || vit(b) - vit(a) || b.groupe.length - a.groupe.length || b.ref.t - a.ref.t || a.rang - b.rang)[0];
  }

  /** Le milieu d'un groupe de valeurs ; pour une cotation, une vraie cotation du groupe. */
  function milieu(points, exact) {
    const s = points.slice().sort((a, b) => a.v - b.v), n = s.length;
    return n % 2 || exact ? s[Math.floor((n - 1) / 2)] : { v: arrondi((s[n / 2 - 1].v + s[n / 2].v) / 2) };
  }
  function lireTendance(regle, points) {
    const n = points.length, k = Math.min(SEUILS.bouts, Math.floor(n / 2)), exact = regle.unite === "cotation";
    const recent = milieu(points.slice(n - k), exact), avant = milieu(points.slice(n - 2 * k, n - k), exact);
    const ecarts = points.slice(1).map((p, i) => Math.abs(p.v - points[i].v)), ecart = recent.v - avant.v;
    const pas = Math.max(regle.pas || 0, (regle.pasRel || 0) * Math.abs(avant.v)), net = Math.abs(ecart) > quantile(ecarts, SEUILS.variation) && Math.abs(ecart) >= pas - 1e-9;
    return { etat: !net ? "stable" : ecart * regle.sens > 0 ? "progresse" : "baisse", k, recent: arrondi(recent.v), avant: arrondi(avant.v), ...(exact ? { recentTexte: recent.texte, avantTexte: avant.texte } : {}) };
  }
  /** Ce que ces séances ont en commun, à dire avec la réponse : [{ champ, valeur }] ou [{ champ, de, a }]. */
  function conditionsDe(regle, groupe, ref) {
    const out = (regle.montre || regle.memes).filter((c) => c !== "exercice" && rempli(ref.c[c]) && !(c === "lest" && !ref.c[c])).map((c) => ({ champ: c, valeur: ref.c[c] }));
    for (const [c] of regle.ecarts || []) { const xs = groupe.map((g) => nombre(g.c[c])); out.push({ champ: c, de: arrondi(Math.min(...xs), 2), a: arrondi(Math.max(...xs), 2) }); }
    return out;
  }

  /* ---------- Les matchs ---------- */
  const RESULTATS = { Victoire: "gagne", Nul: "nul", Defaite: "perdu" };
  const HORS_MATCH = new Set(["Entrainement", "Technique"]);
  /** Le résultat noté, sinon celui que le score donne. null : ce n'est pas un match, ou rien ne le dit. */
  function resultat(l) {
    const x = l?.details?.extras || {};
    if (rempli(x.match_result)) return RESULTATS[x.match_result] || null;
    return HORS_MATCH.has(x.session_type) ? null : parScores(x);
  }
  function parScores(x) {
    const a = nombre(x.score_for), b = nombre(x.score_against);
    if (a !== null && b !== null) return a > b ? "gagne" : a < b ? "perdu" : "nul";
    const c = nombre(x.sets_won), d = nombre(x.sets_lost);
    return c === null || d === null || c === d ? null : c > d ? "gagne" : "perdu";
  }
  /** Le résultat à montrer quand un score change : celui que donnent les deux scores, tant que la personne n'en a pas choisi un autre (tirs au
      but, forfait, entraînement). @returns {string} une option du champ, ou "" */
  function suivre(sport, avant = {}, apres = {}) {
    const options = (root.SPORTS_CONFIG?.[sport]?.extraFields || []).find((f) => f?.id === "match_result")?.options || [], garde = apres.match_result;
    if (rempli(garde) && RESULTATS[garde] !== parScores(avant)) return garde;
    const donne = parScores(apres), mot = Object.keys(RESULTATS).find((m) => RESULTATS[m] === donne);
    return mot && options.includes(mot) ? mot : "";
  }
  /** Toucher le résultat que donnent les scores le confirme : il était déjà choisi, il ne s'efface pas. */
  const confirme = (sport, x = {}, choix = "") => rempli(choix) && String(x.match_result) === String(choix) && suivre(sport, {}, { ...x, match_result: "" }) === choix;
  const compter = (xs) => ({ gagne: xs.filter((x) => x === "gagne").length, nul: xs.filter((x) => x === "nul").length, perdu: xs.filter((x) => x === "perdu").length });
  const pointsDe = (c) => c.gagne + c.nul / 2;
  function bilan(sport, logs) {
    const joues = logs.flatMap((l) => { const r = resultat(l); return r ? [{ r, t: quand(l), id: idDe(l) }] : []; }).slice(0, SEUILS.dernieres).reverse();
    const n = joues.length, cinq = joues.slice(-SEUILS.bouts), base = { mesure: "matchs", sens: 1, unite: "", n, prudence: ["adversaires"] };
    if (!n && !connu(sport, "match_result") && !connu(sport, "score_for") && !connu(sport, "sets_won")) return { etat: "sans", raison: "champ" };
    if (!n) return { etat: "manque", ...base, derniers: [], compte: compter([]), avant: null, manque: { quoi: "champs", n: SEUILS.matchs, champs: [["match_result", "score_for", "sets_won"].find((c) => connu(sport, c))] } };
    const compte = compter(cinq.map((x) => x.r)), dit = { ...base, derniers: cinq.map((x) => x.r), seances: cinq.map((x) => x.id), dates: cinq.map((x) => x.t), compte };
    if (n < SEUILS.matchs) return { etat: "manque", ...dit, avant: null, manque: { quoi: "seances", n: SEUILS.matchs - n, champs: [] } };
    const avant = compter(joues.slice(0, n - SEUILS.bouts).slice(-SEUILS.bouts).map((x) => x.r)), ecart = pointsDe(compte) - pointsDe(avant);
    return { etat: ecart >= SEUILS.ecartMatchs ? "progresse" : ecart <= -SEUILS.ecartMatchs ? "baisse" : "stable", ...dit, avant, manque: null };
  }

  /* ---------- La réponse ---------- */
  /** @param {string} sport @param {any[]} logs @param {{ now?: Date | number }} [options] @returns {any} */
  function pour(sport, logs, { now = Date.now() } = {}) {
    const d = decide(sport);
    if (!d || d.absent) return { etat: "absent" };
    if (d.raison) return { etat: "sans", raison: d.raison };
    const siens = duJournal(sport, logs, now instanceof Date ? now.getTime() : Number(now));
    if (d.matchs) return bilan(sport, siens);
    const possibles = d.filter((r) => champsDe(r).every((c) => connu(sport, c)));
    if (!possibles.length) return { etat: "sans", raison: "champ" };
    const choix = choisir(possibles, siens), derniere = siens[0];
    // Ce qui manque à la dernière séance, selon la règle qui en demande le moins.
    const absents = derniere ? possibles.filter((r) => !r.si || r.besoins[0] === "event" || r.besoins[0] === "work" || r.si(derniere)).map((r) => ({ r, champs: r.si && manquants(r, derniere)[0] !== r.besoins[0] && !r.si(derniere) ? null : manquants(r, derniere) })).filter((x) => x.champs).sort((a, b) => a.champs.length - b.champs.length)[0] : null;
    const commun = (r) => ({ mesure: r.id, sens: r.sens, unite: r.unite });
    if (!choix) {
      if (derniere && !absents) return { etat: "sans", raison: "epreuve" };
      const r = absents?.r || possibles[0];
      return { etat: "manque", ...commun(r), n: 0, conditions: [], points: [], prudence: [], manque: { quoi: absents?.champs.length ? "champs" : "seances", n: SEUILS.seances, champs: absents?.champs || [] } };
    }
    const { regle, ref, groupe } = choix, tous = groupe.slice().reverse(), points = tous.slice(-SEUILS.dernieres).map((p) => ({ t: p.t, v: arrondi(p.v), id: p.id, ...(p.texte ? { texte: p.texte } : {}) }));
    const n = points.length, gardees = tous.slice(-SEUILS.dernieres), prudence = regle.prudence && (regle.prudence !== "rpe" || !rempli(ref.c.rpe)) ? [regle.prudence] : [];
    const dit = { ...commun(regle), n, conditions: conditionsDe(regle, gardees, ref), points, prudence, ...(ref.nom ? { nom: ref.nom } : {}) };
    if (n < SEUILS.seances) return { etat: "manque", ...dit, manque: { quoi: "seances", n: SEUILS.seances - n, champs: lire(regle, derniere).length ? [] : (absents?.champs || []) } };
    return { ...lireTendance(regle, points), ...dit, manque: null };
  }

  /* ---------- Les records d'une séance ----------
     Seules les conditions exactes donnent un record : le même parcours de trous, la même distance, le même arc, le même circuit. */
  const RAMEUR = [500, 1000, 2000, 5000, 6000, 10000], DEMI_HEURE = 30;
  function marquesDe(l) {
    const out = [];
    for (const regle of regles(l?.sport)) {
      if (!regle.marque || regle.lire) continue;
      for (const e of lire(regle, l)) {
        const conditions = (Array.isArray(regle.marque) ? regle.marque : [...regle.memes, ...(regle.accord || [])]).filter((c) => rempli(e.c[c])).map((c) => ({ champ: c, valeur: e.c[c] }));
        out.push({ id: `mesure:${l.sport}:${regle.id}:${conditions.map((c) => `${c.champ}=${norme(c.valeur)}`).join("|")}`, mesure: regle.id, sens: regle.sens, unite: regle.unite, valeur: arrondi(e.v), conditions });
      }
    }
    if (l?.sport === "rowing_machine") {
      const m = positif(l.details?.extras?.distance_m), min = T().duration(l), pres = m && LUS.temps(l) ? RAMEUR.find((d) => proches(m, d, 0.002, true)) : null;
      if (pres) out.push({ id: `mesure:rowing_machine:rameur:distance_m=${pres}`, mesure: "rameur", sens: -1, unite: "chrono", valeur: arrondi(min * 60), conditions: [{ champ: "distance_m", valeur: pres }] });
      if (m && min && proches(min, DEMI_HEURE, 0.02)) out.push({ id: "mesure:rowing_machine:demiheure:", mesure: "demiheure", sens: 1, unite: "m", valeur: m, conditions: [] });
    }
    return out;
  }

  /* ---------- Les noms français des records ---------- */
  const NOMS = {
    coups: "Meilleur score", lancers: "Meilleur score", fleche: "Moyenne par flèche", tir: "Meilleur score", partie: "Meilleure partie", flechettes: "Moyenne sur trois fléchettes", serie: "Meilleure série", chrono: "Meilleur temps", course: "Meilleur temps", saut: "Meilleur saut", lancer: "Meilleur lancer",
    tour: "Meilleur tour", manche: "Meilleure manche", tremplin: "Meilleur saut", reprise: "Meilleure reprise", plongeon: "Meilleure note", epreuve: "Charge la plus lourde", jet: "Plus grande distance", maintien: "Plus longue tenue", porte: "Charge par main", cibles: "Cibles touchées",
    rameur: "Meilleur temps", demiheure: "Distance en 30 min",
  };
  const n0 = (v) => Number(v).toLocaleString("fr-FR").replace(/ /g, " ");
  const DIRE = {
    holes: (v) => `${n0(v)} trous`, distance_m: (v) => `${n0(v)} m`, rep_distance_m: (v) => `${n0(v)} m`, race_distance_m: (v) => `${n0(v)} m`, metres: (v) => `${n0(v)} m`, shots: (v) => `${n0(v)} tirs`, games: (v) => (Number(v) > 1 ? `${n0(v)} parties` : "1 partie"), hold_seconds: (v) => `${n0(v)} s`,
  };
  const direCondition = ({ champ: c, valeur }) => (DIRE[c] ? DIRE[c](valeur) : String(valeur).trim());
  const nom = (m) => [NOMS[m.mesure] || m.mesure, ...m.conditions.map(direCondition)].join(", ");

  /** La durée de ce sport se compare à la seconde : sa saisie en demande (rameur, hyrox, montée de marches). Une course ou une nage en ont déjà. */
  const secondes = (sport) => regles(sport).some((r) => r.besoins.includes("temps"));

  const api = { SEUILS, CALCULES, secondes, pour, decide, regles, champsDe, connu, lire, manquants, comparables, milieu, arrondi, resultat, suivre, confirme, marquesDe, nom, NOMS };
  root.TitanRepere = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
