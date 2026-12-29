/* TITAN · Le carnet de trouvailles (F25). Une journée active rapporte une trouvaille ; le sport du jour choisit le milieu, donc la page.
   - Une page a huit trouvailles que ses journées donnent dans l'ordre, et deux qui demandent de la variété, ou deux journées de plus chacune.
   - Quand la page d'un sport est pleine, deux journées de ce sport donnent une trouvaille ailleurs, page après page : la collection entière se fait
     donc avec un seul sport, debout ou en fauteuil.
   Rien au hasard, rien à acheter, aucun double. La durée, la distance, l'heure, la météo et la régularité ne comptent jamais. Une pause ne coûte rien.
   Tout se calcule depuis le journal : il n'y a rien à garder sur un serveur. L'appareil retient ce qui est acquis (retenir()), pour qu'une séance
   supprimée ne reprenne rien. Les jours actifs sont ceux du reste de TITAN (TitanProgress.activeDays), comme pour le personnage et le hameau.
   Pur : ni page, ni réseau. Copie exacte dans l'application (mobile/scripts/sync-web-core.mjs). */
(function (root) {
  "use strict";
  const P = () => root.TitanProgress;
  const T = () => root.TitanTraining;
  const S = () => root.TitanSports;

  /** Combien de journées en plus donnent une trouvaille, quand la page du sport est pleine. */
  const PAS = 2;
  /** Les pages, dans l'ordre du sentier. Une trouvaille simple est un nom ; [nom, genre, sur] demande de la variété. L'ordre d'une page déjà en ligne ne change pas. */
  const PAGES = [
    ["chemin", "rougegorge", "coquelicot", "fer", "gland", "escargot", "borne", "geai", "cle", ["herisson", "familles-mois", 2], ["boussole", "mois", 3]],
    ["clairiere", "machaon", "fougere", "coccinelle", "ambre", "pomme-de-pin", "muguet", "cepe", "clochette", ["ecureuil", "repos", 2], ["flute", "saisons", 2]],
    ["rive", "nenuphar", "galet", "libellule", "coquillage", "grenouille", "ancre", "etoile-de-mer", "bouteille", ["martin-pecheur", "sports", 2], ["perle", "mois", 6]],
    ["pre", "ballon", "trefle", "sauterelle", "marguerite", "bille", "sifflet", "pissenlit", "cerf-volant", ["lievre", "familles", 2], ["coupe", "sports-mois", 2]],
    ["cretes", "edelweiss", "ammonite", "gentiane", "cristal", "piton", "corne", "plume-aigle", "geode", ["marmotte", "sports", 3], ["meteorite", "saisons", 4]],
    ["forge", "pepite", "marteau", "pyrite", "houille", "enclume", "chaine", "clou", "salamandre", ["corbeau", "familles-mois", 3], ["lingot", "mois", 9]],
    ["place", "masque", "lanterne", "rose", "ruban", "fleche", "tambourin", "hirondelle", "jeton", ["chat", "sports-mois", 3], ["boite-a-musique", "sports", 4]],
    ["ruines", "monnaie", "lierre", "bouclier", "lezard", "amphore", "mosaique", "de", "casque", ["chouette", "familles", 3], ["sceau", "mois", 12]],
  ].map(([id, ...t]) => ({
    id: String(id),
    trouvailles: t.map((x) => (Array.isArray(x) ? { id: String(x[0]), condition: { genre: String(x[1]), sur: Number(x[2]) } } : { id: String(x), condition: null })),
  }));
  const CONDITIONS = [...new Set(PAGES.flatMap((p) => p.trouvailles).filter((t) => t.condition).map((t) => t.condition.genre))];
  const PAR_ID = new Map(PAGES.flatMap((p) => p.trouvailles.map((t) => [t.id, { ...t, page: p.id }])));
  const trouvaille = (id) => PAR_ID.get(id) || null;
  /** Ce que chaque page donne par ses journées, puis ce qui demande de la variété. */
  const SIMPLES = Object.fromEntries(PAGES.map((p) => [p.id, p.trouvailles.filter((t) => !t.condition).map((t) => t.id)]));
  const VARIEES = Object.fromEntries(PAGES.map((p) => [p.id, p.trouvailles.filter((t) => t.condition).map((t) => t.id)]));

  /** Le milieu de chaque profil de sport ; ceux qui manquent ici, et un sport inconnu, sont du chemin. */
  const MILIEU_PROFIL = {
    swimming: "rive", water: "rive",
    trail: "cretes", mountain_endurance: "cretes", hiking: "cretes", climbing: "cretes", glide: "cretes",
    strength: "forge", strength_max: "forge", calisthenics: "forge",
    mobility: "clairiere", mindbody: "clairiere",
    team: "pre", football: "pre", rugby: "pre", hockey_team: "pre", contact_team: "pre", racket: "pre",
    combat: "ruines", combat_grappling: "ruines", combat_striking: "ruines", combat_weapon: "ruines",
    skill: "place", precision: "place", gym_skill: "place", dance: "place",
  };
  /** Les sports que leur profil range mal ici : la marche est du chemin, le water-polo se joue dans l'eau, le roller roule en ville. */
  const MILIEU_SPORT = {
    walking: "chemin", nordic_walk: "chemin", water_polo: "rive", springboard_diving: "rive", canyoning: "rive",
    roller: "chemin", inline_speed_skating: "chemin", roller_ski: "chemin", skateboarding: "place", bmx_freestyle: "place", figure_skating: "place", ice_skating: "place",
    skydiving: "cretes", paragliding: "cretes", karting: "chemin", motocross: "chemin", sepak_takraw: "pre", kabaddi: "pre", parkour: "place",
  };
  const COURANTS = {
    chemin: ["running", "walking", "cycling"], clairiere: ["yoga", "pilates", "stretching"], rive: ["swimming", "kayak", "rowing"], pre: ["football", "tennis", "basketball"],
    cretes: ["hiking", "climbing", "alpine_skiing"], forge: ["muscu_gym", "pompes", "kettlebell"], place: ["dance", "skateboarding", "golf"], ruines: ["boxing", "judo", "karate"],
  };
  const milieuDe = (sport) => (Object.hasOwn(MILIEU_SPORT, sport) ? MILIEU_SPORT[sport] : MILIEU_PROFIL[S().profileOf(sport)] || "chemin");

  const objet = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const idDe = (l) => l?.client_event_id || l?.details?.client_event_id || l?.id;
  /** Les séances qui comptent : confirmées par le serveur, ou celles de l'appareil quand il n'y a pas de compte. La même règle que le personnage. */
  const comptees = (logs, { visiteur = false, now = new Date() } = {}) => P().activeLogs(logs, now).filter((l) => visiteur || !l.syncStatus || l.syncStatus === "confirmed");
  const connues = (v) => (Array.isArray(v) ? [...PAR_ID.keys()].filter((id) => v.includes(id)) : []);
  /** La mémoire de l'appareil, relue sans confiance : { eues, vues }. vues : celles qui ont déjà été montrées. */
  const lire = (memoire) => ({ eues: connues(objet(memoire).eues), vues: connues(objet(memoire).vues) });

  /** Les journées actives, dans l'ordre : [{ jour, milieu, sports, familles }]. Le milieu est celui de la séance qui rend la journée active. */
  function journees(liste) {
    const actifs = P().activeDays(liste), parJour = new Map();
    for (const l of liste) { const j = T().dayOf(l); if (actifs.has(j)) parJour.set(j, [...(parJour.get(j) || []), l]); }
    return [...parJour].sort(([a], [b]) => (a < b ? -1 : 1)).map(([jour, seances]) => {
      const ordre = seances.length > 1 ? seances.map((l) => ({ l, t: Date.parse(l.date), id: String(idDe(l)) })).sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1)).map((x) => x.l) : seances;
      const cle = ordre.length > 1 ? ordre.find((_, i) => P().activeDays(ordre.slice(0, i + 1)).has(jour)) : ordre[0];
      return { jour, milieu: milieuDe(cle.sport), sports: [...new Set(ordre.map((l) => l.sport))], familles: [...new Set(ordre.map((l) => S().familyOf(l.sport)))] };
    });
  }

  const midi = (jour) => Date.parse(`${jour}T12:00:00Z`);
  const plusGrand = (groupes) => Math.max(0, ...[...groupes.values()].map((g) => g.size));
  /** Où en est chaque sorte de condition : le plus grand nombre atteint. */
  function mesures(jours) {
    const sports = new Set(), familles = new Set(), mois = new Set(), saisons = new Set(), sportsMois = new Map(), famillesMois = new Map();
    let repos = 0;
    const ranger = (groupes, cle, valeurs) => { if (!groupes.has(cle)) groupes.set(cle, new Set()); for (const v of valeurs) groupes.get(cle).add(v); };
    jours.forEach((j, i) => {
      const m = j.jour.slice(0, 7);
      for (const s of j.sports) sports.add(s);
      for (const f of j.familles) familles.add(f);
      mois.add(m);
      saisons.add(Math.floor((Number(j.jour.slice(5, 7)) % 12) / 3));
      ranger(sportsMois, m, j.sports);
      ranger(famillesMois, m, j.familles);
      if (i) repos = Math.max(repos, Math.round((midi(j.jour) - midi(jours[i - 1].jour)) / 86400000) - 1);
    });
    return { sports: sports.size, familles: familles.size, mois: mois.size, saisons: saisons.size, "sports-mois": plusGrand(sportsMois), "familles-mois": plusGrand(famillesMois), repos };
  }

  /** Ce que donnent tant de journées par milieu, avec ces trouvailles de variété déjà gagnées. Une journée de plus n'enlève jamais rien. */
  function donnees(parMilieu, variees) {
    const eues = new Set(variees);
    let enPlus = 0;
    for (const { id } of PAGES) {
      const n = parMilieu[id] || 0;
      for (const t of SIMPLES[id].slice(0, n)) eues.add(t);
      let reste = n - SIMPLES[id].length;
      for (const t of VARIEES[id]) if (!variees.has(t)) { if (reste >= PAS) eues.add(t); reste -= PAS; }
      enPlus += Math.max(0, reste);
    }
    let unites = Math.floor(enPlus / PAS);
    for (const { id } of PAGES) for (const t of [...SIMPLES[id], ...VARIEES[id]]) if (unites && !eues.has(t)) { eues.add(t); unites -= 1; }
    return eues;
  }

  /** La prochaine trouvaille que donneraient des journées dans ce milieu : { dans, page, id }, ou null quand tout est trouvé. */
  function annonce(milieu, parMilieu, variees, eues) {
    for (let dans = 1; dans <= 400; dans++) {
      const la = donnees({ ...parMilieu, [milieu]: (parMilieu[milieu] || 0) + dans }, variees);
      const page = PAGES.find((p) => p.trouvailles.some((t) => la.has(t.id) && !eues.has(t.id)));
      if (page) return { dans, page: page.id, id: [...SIMPLES[page.id], ...VARIEES[page.id]].find((id) => la.has(id) && !eues.has(id)) };
      if (eues.size >= PAR_ID.size) return null;
    }
    return null;
  }

  /** Le carnet d'aujourd'hui. o : { memoire, visiteur, entier, now }. entier : le journal du compte est là en entier ; sinon, aucun nombre n'est annoncé.
      { entier, jours, total, sur, pages: [{ id, journees, eues, sur, complete, trouvailles: [{ id, eue, condition, fait }] }], annonces: { milieu: { dans, page, id } | null } }
      annonces : pour chaque milieu, la trouvaille que donneront ses prochaines journées, et dans combien. Une trouvaille de variété peut l'avancer, rien ne la retarde. */
  function etat(logs, o = {}) {
    const entier = o.entier !== false, m = lire(o.memoire), jours = journees(comptees(logs || [], o)), fait = mesures(jours), parMilieu = {};
    for (const j of jours) parMilieu[j.milieu] = (parMilieu[j.milieu] || 0) + 1;
    const variees = new Set([...PAR_ID.values()].filter((t) => t.condition && fait[t.condition.genre] >= t.condition.sur).map((t) => t.id));
    const eues = new Set([...donnees(parMilieu, variees), ...m.eues]);
    const pages = PAGES.map((p) => {
      const trouvailles = p.trouvailles.map((t) => ({ id: t.id, eue: eues.has(t.id), condition: t.condition, ...(t.condition && entier ? { fait: Math.min(fait[t.condition.genre], t.condition.sur) } : {}) }));
      const nombre = trouvailles.filter((t) => t.eue).length;
      return { id: p.id, ...(entier ? { journees: parMilieu[p.id] || 0 } : {}), eues: nombre, sur: trouvailles.length, complete: nombre === trouvailles.length, trouvailles };
    });
    return {
      entier, jours: entier ? jours.length : null, total: eues.size, sur: PAR_ID.size, pages,
      annonces: entier ? Object.fromEntries(PAGES.map((p) => [p.id, annonce(p.id, parMilieu, variees, eues)])) : {},
    };
  }
  const euesDe = (e) => e.pages.flatMap((p) => p.trouvailles.filter((t) => t.eue).map((t) => t.id));

  /** Comment avancer sur cette page, ou null quand elle est finie : { ici, ailleurs }. ici : { dans, id }, avec les sports de son milieu.
      ailleurs : { milieu, dans, id }, par un autre milieu dont la page est pleine, d'abord un que la personne pratique, puis le plus court ; null sans cela. */
  function versLaPage(e, id) {
    if (!e.entier || e.pages.find((p) => p.id === id)?.complete !== false) return null;
    const la = e.annonces[id], [a] = e.pages.map((p) => ({ milieu: p.id, connu: p.journees > 0, ...e.annonces[p.id] }))
      .filter((x) => x.milieu !== id && x.page === id).sort((x, y) => Number(y.connu) - Number(x.connu) || x.dans - y.dans);
    return { ici: la?.page === id ? { dans: la.dans, id: la.id } : null, ailleurs: a ? { milieu: a.milieu, dans: a.dans, id: a.id } : null };
  }

  /** Comment trouver celle-ci, ou null si elle est déjà là : { page, ici, ailleurs, condition }. ici : le nombre de journées avec les sports de son milieu.
      ailleurs : { milieu, dans }, le chemin le plus court par un milieu que la personne pratique déjà, quand ce n'est pas celui de la page.
      condition : { genre, sur, fait } pour une trouvaille de variété, qui peut aussi venir de ces journées-là. */
  function chemins(e, id) {
    const t = trouvaille(id), toutes = e.pages.flatMap((p) => p.trouvailles), la = toutes.find((x) => x.id === id);
    if (!t || !e.entier || la.eue) return null;
    const parMilieu = Object.fromEntries(e.pages.map((p) => [p.id, p.journees])), variees = new Set(toutes.filter((x) => x.condition && x.fait >= x.condition.sur).map((x) => x.id));
    const dans = (milieu) => { for (let k = 1; k <= 400; k++) if (donnees({ ...parMilieu, [milieu]: parMilieu[milieu] + k }, variees).has(id)) return k; return null; };
    const [autre] = e.pages.filter((p) => p.journees && p.id !== t.page).map((p) => ({ milieu: p.id, dans: dans(p.id) })).filter((x) => x.dans).sort((a, b) => a.dans - b.dans);
    return { page: t.page, ici: dans(t.page), ailleurs: parMilieu[t.page] ? null : autre || null, condition: t.condition ? { ...t.condition, fait: la.fait } : null };
  }

  /** Ce que l'on peut aller chercher maintenant : la suivante de chaque milieu pratiqué, trois au plus (sans aucune séance, celles de trois milieux
      courants), puis les deux trouvailles de variété les plus proches. [{ id, dans, milieu }] ; dans et milieu : null pour une trouvaille de variété. */
  function aChercher(e) {
    if (!e.entier) return [];
    const pratiques = e.pages.filter((p) => p.journees), parId = new Map();
    for (const milieu of pratiques.length ? pratiques.map((p) => p.id) : ["chemin", "forge", "clairiere"]) {
      const a = e.annonces[milieu];
      if (a && !(parId.get(a.id)?.dans <= a.dans)) parId.set(a.id, { id: a.id, dans: a.dans, milieu });
    }
    const manque = (t) => t.condition.sur - t.fait, variees = e.pages.flatMap((p) => p.trouvailles).filter((t) => t.condition && !t.eue && t.fait && !parId.has(t.id)).sort((a, b) => manque(a) - manque(b) || a.condition.sur - b.condition.sur);
    return [...[...parId.values()].sort((a, b) => a.dans - b.dans).slice(0, 3), ...variees.slice(0, 2).map((t) => ({ id: t.id, dans: null, milieu: null }))];
  }

  /** La part déjà remplie de la page où va la prochaine, de 0 à 1 ; null quand rien n'est annoncé. */
  function part(e) {
    const [x] = aChercher(e), p = x && e.pages.find((q) => q.trouvailles.some((t) => t.id === x.id));
    return p ? p.eues / p.sur : null;
  }

  /** Trois sports de ce milieu à nommer dans une condition : d'abord ceux que la personne y pratique, du plus au moins fréquent, puis les plus courants. */
  function exemples(milieu, logs) {
    const n = new Map();
    for (const l of logs || []) if (l?.sport && milieuDe(l.sport) === milieu) n.set(l.sport, (n.get(l.sport) || 0) + 1);
    return [...new Set([...[...n].sort((a, b) => b[1] - a[1]).map(([sport]) => sport), ...COURANTS[milieu]])].slice(0, 3);
  }

  /** Les paysages que l'on peut mettre derrière le compagnon : celui de l'aube, puis celui de chaque page complète. */
  const decors = (e) => ["aube", ...e.pages.filter((p) => p.complete).map((p) => p.id)];
  /** Celui à montrer : le choix gardé par l'appareil s'il est gagné, l'aube sinon. */
  const decor = (e, choix) => (decors(e).includes(choix) ? choix : "aube");

  /** Ce que cette séance a rapporté et que l'appareil n'a pas encore montré, ou null : { trouvailles, page, etat }. page : celle qu'elle vient de finir. */
  function scene(log, logs, o = {}) {
    if (o.entier === false) return null;
    // Ce que la séance a changé se lit dans le journal seul ; la mémoire dit seulement ce qui a déjà été montré.
    const nu = { ...o, memoire: null }, m = lire(o.memoire), avant = etat((logs || []).filter((l) => idDe(l) !== idDe(log)), nu), apres = etat(logs, nu), deja = new Set([...euesDe(avant), ...m.vues]);
    const trouvailles = euesDe(apres).filter((id) => !deja.has(id));
    if (!trouvailles.length) return null;
    return { trouvailles, page: apres.pages.find((p, i) => p.complete && !avant.pages[i].complete && p.trouvailles.some((t) => trouvailles.includes(t.id)))?.id ?? null, etat: etat(logs, o) };
  }
  /** La mémoire à garder : ce qui est acquis le reste. vue : la personne vient de voir son carnet, ou la scène de fin de séance. */
  function retenir(memoire, e, { vue = false } = {}) {
    const m = lire(memoire), eues = connues([...m.eues, ...euesDe(e)]);
    return { eues, vues: vue ? connues([...m.vues, ...euesDe(e)]) : m.vues };
  }

  root.TitanTrouvailles = { PAGES, CONDITIONS, PAS, milieuDe, trouvaille, etat, versLaPage, chemins, aChercher, part, exemples, decors, decor, scene, retenir };
  if (typeof module !== "undefined") module.exports = root.TitanTrouvailles;
})(typeof window === "undefined" ? globalThis : window);
