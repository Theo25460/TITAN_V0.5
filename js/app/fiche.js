/* TITAN · Une séance écrite (HUMAN DESIGN III, lot L3 : PRO-16 à PRO-23, ACS-01) : sa rangée dans une liste, puis sa page. Le tracé ou le
   sport, six mesures au plus, une phrase ou rien, le découpage, la note. Les nombres viennent des modules partagés (js/app/moment.js,
   js/core/reponses.js, js/core/gps-engine.js) ; ce fichier les choisit et les écrit, sans rien lire ailleurs ni rien changer. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, V = root.TitanProgres;
  const { esc, ecrire, texte } = UI;
  const F = () => root.TitanFormat, SP = () => root.TitanSports, M = () => root.TitanMoment;
  const T = (cle, v) => texte(`progres.${cle}`, v), D = (cle, v) => T(`fiche.${cle}`, v);
  const majuscule = (s) => s.charAt(0).toLocaleUpperCase("fr-FR") + s.slice(1);
  const rempli = (v) => v !== undefined && v !== null && v !== "";
  const accents = (mot) => root.TITAN_TEXTES.accents[mot] || String(mot);
  const idOf = (l) => String(l?.client_event_id || l?.details?.client_event_id || l?.partieDe || l?.id || "");
  /** Le nom de la séance : son sport, ou ceux d'une séance combinée (N2). */
  const nommer = (log) => root.TitanNouvelle?.titre(log) ?? SP().label(log.sport);
  const adresse = (id) => `/journal?session=${encodeURIComponent(id)}`;

  /* ---------- Une rangée ---------- */
  /** « Aujourd’hui », « Hier », puis « Mardi 3 » : le mois est déjà le titre de la liste. */
  function jour(date, now = new Date()) {
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return T("sansDate");
    const recul = Math.round((F().startOfDay(now).getTime() - F().startOfDay(d).getTime()) / 86400000);
    if (recul === 0) return T("aujourdhui");
    return recul === 1 ? T("hier") : majuscule(d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric" })).replace(/ 1$/, " 1er");
  }
  /** Ce que la séance vaut en un nombre, ce qui le précise, et sa durée. Une durée qui est la mesure ne se répète pas. */
  function mesure(log) {
    const m = new Map(M().metrics(log)), { minutes, estimated } = root.TitanProgress.minutesOf(log), x = log.details?.exercises || [];
    const duree = minutes ? (estimated ? T("duree", { duree: F().duration(minutes) }) : F().duration(minutes)) : "";
    const series = Number(String(m.get("Séries") || "").replace(/\D/g, "")) || 0, sous = series ? T("series", { n: series }) : "";
    if (m.has("Distance")) return { valeur: m.get("Distance"), sous: m.get("Allure") || m.get("Vitesse") || "", duree };
    if (m.has("Volume")) return { valeur: m.get("Volume"), sous, duree };
    if (m.has("Répétitions")) return { valeur: V.valeur("reps", x.reduce((n, e) => n + (Number(e.totalReps) || 0), 0)), sous, duree };
    if (m.has("Meilleure")) { const n = parseInt(m.get("Réussites"), 10); return { valeur: m.get("Meilleure"), sous: n > 0 ? T("reussies", { n }) : "", duree }; }
    if (m.has("Sauts")) return { valeur: F().quantity(log.val, log.unit), sous: "", duree };
    if (m.has("Exercices")) return { valeur: T("exercices", { n: x.length }), sous, duree };
    return duree ? { valeur: duree, sous: "", duree: "" } : { valeur: m.get("Valeur") || "", sous: "", duree: "" };
  }
  /** « 8,2 km » s'écrit à deux tailles ; « 1 h 05 » et « 6b » restent d'un bloc. */
  const couper = (ecrit) => (/ h(?= |$)/.test(ecrit) ? null : /^(.*\d) (\D+)$/.exec(ecrit)) || [ecrit, ecrit, ""];
  /** dite : la date entière à la place du jour, quand la liste n'est pas rangée par mois. */
  function rangee(log, { now = new Date(), record = false, alerte = "", sources = "", actif = false, dite = "" } = {}) {
    const m = mesure(log), [, valeur, unite] = couper(m.valeur), id = idOf(log);
    return UI.rangee({
      visuel: UI.sport({ icone: SP().iconOf(log.sport), famille: SP().familyOf(log.sport) }), titre: nommer(log), signe: record ? { icone: "trophy", dit: T("record") } : null,
      detail: [dite || jour(root.TitanTraining.at(log), now), m.duree, sources].filter(Boolean).join(", "), alerte, valeur, unite, complement: m.sous, href: adresse(id), chevron: false, attrs: { "data-open": id, "aria-current": actif ? "true" : null },
    });
  }

  /* ---------- Les mesures ---------- */
  const DITES = ["max_done", "successful_routes", "climbing_discipline", "location"];
  /** Une mesure du sport : son nom, sa valeur, son unité. Une ancienne clé que le catalogue ne connaît plus garde son nom d'origine. */
  function ecrireChamp(f, v) {
    if (typeof v === "boolean") return { valeur: D(v ? "oui" : "non"), unite: "" };
    if (f.id === "pool") return v === "open" ? { valeur: D("eauLibre"), unite: "" } : { valeur: String(v), unite: "m" };
    return { valeur: rempli(v) && Number.isFinite(Number(v)) ? F().number(Number(v), 2) : accents(v), unite: Math.abs(Number(v)) < 2 ? String(f.unit || "").replace(/^(but|point)s$/, "$1") : f.unit || "" };
  }
  const ANCIENNES = { pool: "Bassin", attempts: "Essais", grades: "Cotations", climbing_discipline: "Pratique", grade_system: "Échelle", location: "Lieu" };
  /** La mesure principale d'abord, puis cinq autres au plus ; le ressenti ferme la grille. Le reste va dans « Autres mesures ». */
  function mesures(log) {
    const d = log.details || {}, x = d.extras || {}, rpe = Number(d.bio?.rpe), effort = rpe >= 1 && rpe <= 10;
    const grille = M().mesures(log), autres = [], connus = Object.fromEntries((root.SPORTS_CONFIG?.[log.sport]?.extraFields || []).map((f) => [f.id, root.TitanSportContracts?.named(log.sport, f) || f]));
    const cles = Object.keys(x).filter((k) => rempli(x[k]) && !(DITES.includes(k) && rempli(x.max_done)) && !(k === "attempts" && rempli(x.successful_routes)) && typeof x[k] !== "object");
    // Le cardio est la mesure que tous les sports partagent : il passe avant les mesures propres au sport.
    for (const k of [...cles.filter((c) => c === "avg_hr"), ...cles.filter((c) => c !== "avg_hr").sort((a, b) => (connus[a]?.priority || 99) - (connus[b]?.priority || 99))]) {
      const f = connus[k] || { id: k }, { valeur, unite } = ecrireChamp(f, x[k]), nom = k === "avg_hr" ? D("cardio") : accents(f.label || ANCIENNES[k] || k);
      if (k !== "pool" && typeof x[k] !== "boolean" && Number.isFinite(Number(x[k])) && grille.length < (effort ? 5 : 6)) grille.push({ nom, valeur, unite: k === "avg_hr" ? "" : unite });
      else autres.push([nom, unite ? `${valeur} ${unite}` : valeur]);
    }
    if (effort) grille.push({ nom: "Ressenti", valeur: String(rpe), unite: D("sur10"), dit: UI.ressenti(rpe) });
    return { grille, autres: [...autres, ...duGps(d)] };
  }
  const horloge = (s) => F().clock(s / 60);
  /** Ce que le GPS a mesuré autour de l'effort : seulement ce qui apprend quelque chose. */
  function duGps(d) {
    const g = d.gps, x = d.gpxStats, lignes = [], dire = (cle, s) => { if (Number(s) >= 30) lignes.push([D(cle), horloge(Number(s))]); };
    if (g && typeof g === "object" && Number(g.elapsedS) > 0) {
      if (Number(g.elapsedS) - Number(g.movingS) >= 30) dire("tempsTotal", g.elapsedS);
      dire("arret", g.stoppedS); dire("pause", g.pausedS); dire("sansPosition", g.missingS);
    }
    if (x?.movingMinutes) dire("mouvement", x.movingMinutes * 60);
    if (x?.durationSource === "declared") lignes.push([D("dureeDeclaree"), D("aLaMain")]);
    if (Number(x?.descent) > 0) lignes.push([D("descente"), `${F().number(x.descent)} m`]);
    const montee = root.titanFlags?.enabled?.("screens.gpxterrain") !== false && x?.terrainVersion === "gpx-terrain-v1" ? x.primaryClimb : null;
    if (Number(montee?.gainMeters) > 0 && Number(montee?.distanceKm) > 0) lignes.push([D("montee"), D("monteeValeur", { gain: F().number(montee.gainMeters), km: F().number(montee.distanceKm, 1) }), "data-gpx-climb"]);
    return lignes;
  }
  /** « Bloc, en salle » : ce que la cotation ne dit pas seule, en deux informations (DES-10). */
  function lieu(log) {
    const x = log.details?.extras || {}, dits = [x.climbing_discipline, x.location].filter(rempli).map((v) => accents(v));
    return rempli(x.max_done) || x.climbing_discipline ? dits.map((v, k) => (k ? v.replace(/^(En|À|Sur|Dans|Bloc|Voie)(?= |$)/, (mot) => mot.toLocaleLowerCase("fr-FR")) : v)).join(", ") : "";
  }

  /* ---------- La phrase, ou rien (PRO-17, PRO-18) ---------- */
  const leJour = (d, now) => `${d.getDate() === 1 ? "1er" : d.getDate()} ${d.toLocaleDateString("fr-FR", { month: "long", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) })}`;
  const R = (cle, v) => texte(`resultat.${cle}`, v);
  function phrase(log, logs, now = new Date()) {
    const p = log.archived_at ? null : root.TitanReponses.seance(log, logs);
    if (!p) return null;
    if (p.id === "cotation") return { fort: p.valeur, suite: D("cotation", { avant: p.avant }) };
    if (p.id === "charge") return { fort: R("plusLourd", { nom: p.nom, n: F().number(p.ecart, 2) }), suite: R("que", { jour: leJour(p.depuis, now) }) };
    if (p.id === "repetitions") return { fort: R("plusDeFois", { nom: p.nom, n: p.ecart }), suite: R("que", { jour: leJour(p.depuis, now) }) };
    if (p.id === "meilleure") {
      const d = p.depuis, ici = root.TitanTraining.at(log), memeMois = d.getFullYear() === ici.getFullYear() && d.getMonth() === ici.getMonth();
      const quand = memeMois ? leJour(d, now) : d.toLocaleDateString("fr-FR", { month: "long", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
      return { fort: D(p.mesure === "swimPace" ? "rapideNage" : "rapide"), suite: D(memeMois ? "depuisJour" : "depuisMois", { quand }) };
    }
    const suite = D("dernieres", { n: p.sur });
    if (p.id === "pareil") return { fort: D(p.mesure === "speed" ? "memeVitesse" : "memeAllure"), suite };
    if (p.mesure === "speed") return { fort: R("vitesse", { n: F().number(p.ecart, 1) }), suite };
    // Une allure est en minutes : une seconde au moins, sinon il n'y a rien à dire.
    const n = Math.round(p.ecart * 60);
    return n > 0 ? { fort: R(p.mesure === "swimPace" ? "allureNage" : "allure", { n }), suite } : null;
  }

  /* ---------- L'XP : « +886 XP » et rien d'autre (PRO-22) ---------- */
  function xp(log) {
    const d = log.details || {}, recu = d.serverReward && typeof d.serverReward === "object" ? d.serverReward : null, gagnee = Number(recu?.xp ?? log.xp) || 0;
    if (log.syncStatus === "error") return "";
    // Ce que le compte a donné passe avant l'âge de la séance : elle a pu être envoyée à temps et relue plus tard.
    if (!gagnee && !recu?.reward_held && (d.historical || root.TitanEffort.isHistorical(log.date, log.created_at))) return R("sansXp");
    if (log.syncStatus && log.syncStatus !== "confirmed") { const x = M().xp(log); return [x.titre, x.note].filter(Boolean).join(", "); }
    if (recu?.reward_held) return Number(recu.held_xp) > 0 ? R("verification", { n: F().number(recu.held_xp) }) : R("seanceVerification");
    const plafond = Boolean(d.dailyCapped || d.weeklyCapped || Number(recu?.requested_xp ?? d.requestedXp) > gagnee);
    if (!gagnee) return R(plafond ? "plafondXp" : "sansXp");
    return D(plafond ? "plafond" : "xp", { n: F().number(gagnee) });
  }

  /* ---------- Kilomètre par kilomètre ---------- */
  const chrono = (s) => { const t = Math.round(s), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60); return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(t % 60).padStart(2, "0")}`; };
  /** Les kilomètres gardés avec la séance, sinon ceux que le moteur GPS lit dans son tracé. Il en faut deux pour comparer.
      @param {any} log @param {{ segs: any[], timed: boolean } | null} [trace] */
  function kilometres(log, trace = null) {
    const gardes = log.details?.gpxStats?.splits;
    let lus = (Array.isArray(gardes) ? gardes : []).map((s) => ({ km: Number(s?.distanceKm), s: Number(s?.durationSeconds) }));
    if (!lus.length && trace?.timed) {
      try { lus = root.TitanGpsEngine.analyse({ sport: log.sport, segs: trace.segs }, { autoPause: log.details?.gps?.autoPause !== false }).splits.map((s) => ({ km: s.distanceM / 1000, s: s.movingS })); } catch { lus = []; }
    }
    const bons = lus.filter((x) => x.km > 0 && x.s > 0);
    if (bons.length < 2) return [];
    const entier = (x) => x.km >= 0.999, vite = Math.max(...bons.filter(entier).map((x) => x.km / x.s));
    const monte = montees(log, trace, bons.length);
    return bons.map((x, k) => ({ monte: monte?.[k] >= 5 ? D("monte", { n: F().number(monte[k]) }) : "", nom: entier(x) ? String(k + 1) : F().number(x.km, 1), dit: entier(x) ? D("km", { n: k + 1 }) : `${F().number(x.km, 1)} km`, temps: chrono(x.s), vitesse: x.km / x.s, rapide: entier(x) && x.km / x.s === vite }));
  }
  const VISIBLES = 12;
  const dessinKm = (km, famille) => UI.kilometres({ lignes: km, famille, rapide: D("plusRapide") });

  /* ---------- Le relief et le cardio ---------- */
  const COLONNES = 200;
  /** Ce qui dessine la sortie, le long de sa distance : le profil gardé avec un fichier, sinon les points du tracé. Une altitude ou un pouls
      absents restent absents. @returns {{ km: number, alt: number|null, fc: number|null, seg: any }[]} */
  function points(log, trace = null) {
    const segs = trace?.segs || [], hr = trace?.doc?.v === 2 && Array.isArray(trace.doc.hr) && trace.doc.hr.length === segs.reduce((n, s) => n + s.length, 0) ? trace.doc.hr : null, d = root.TitanGpsNav?.haversine;
    const sain = (a) => (Number.isFinite(a) && a >= -500 && a <= 10000 ? a : null);
    if (segs.length && d) {
      const lus = []; let m = 0, k = 0;
      segs.forEach((s, seg) => s.forEach((p, i) => { if (i) m += d(s[i - 1], p); const fc = hr?.[k++]; lus.push({ km: m / 1000, alt: sain(p.alt), fc: fc >= 30 && fc <= 250 ? fc : null, seg }); }));
      if (lus.some((p) => p.alt !== null || p.fc !== null)) return lus;
    }
    let coupe = 0;
    return (Array.isArray(log.details?.gpxStats?.profile) ? log.details.gpxStats.profile.slice(0, 160) : []).flatMap((p) => { if (!Number.isFinite(p?.distanceKm) || sain(p.altitude) === null) { coupe++; return []; } return [{ km: p.distanceKm, alt: p.altitude, fc: null, seg: `${coupe}-${p.segment}` }]; });
  }
  /** Le relief en aplat, le pouls en ligne par-dessus : deux échelles séparées, chacune dite par ses bornes. */
  function relief(log, trace = null) {
    const p = points(log, trace), x1 = p.at(-1)?.km || 0, x0 = p[0]?.km || 0;
    if (p.length < 2 || !(x1 > x0)) return "";
    const bornes = (cle) => { const v = p.map((q) => q[cle]).filter((n) => n !== null); return v.length > 1 ? [Math.min(...v), Math.max(...v)] : null; };
    const alt = bornes("alt"), fc = bornes("fc"), haut = Boolean(alt) && alt[1] - alt[0] >= 1, bat = Boolean(fc) && fc[1] - fc[0] >= 5;
    if (!haut && !bat) return "";
    const pas = Math.max(1, Math.floor(p.length / COLONNES)), garde = p.filter((q, i) => i % pas === 0 || i === p.length - 1 || q.seg !== p[i + 1]?.seg || q.seg !== p[i - 1]?.seg);
    const suites = (cle) => { const l = []; let avant = null; for (const q of garde) { if (q[cle] === null) { avant = null; continue; } if (avant !== q.seg) l.push([]); l.at(-1).push(q); avant = q.seg; } return l.filter((t) => t.length > 1); };
    const x = (q) => ((q.km - x0) / (x1 - x0) * 100).toFixed(2), y = (v, [bas, dessus], marge) => (94 - (v - bas) / Math.max(dessus - bas, marge) * 84).toFixed(1);
    const trait = (l, cle, b, marge) => l.map((q) => `${x(q)},${y(q[cle], b, marge)}`).join(" ");
    const aires = haut ? suites("alt").map((l) => `<polygon points="${x(l[0])},100 ${trait(l, "alt", alt, 20)} ${x(l.at(-1))},100"/><polyline points="${trait(l, "alt", alt, 20)}"/>`).join("") : "", pouls = bat ? suites("fc").map((l) => `<polyline class="fc" points="${trait(l, "fc", fc, 20)}"/>`).join("") : "";
    const n = (v) => F().number(Math.round(v)), quart = [0, 1 / 3, 2 / 3, 1].map((k) => F().number(x0 + (x1 - x0) * k, k === 1 || x1 - x0 < 10 ? 1 : 0));
    const dits = [haut && ["alt", D("profil", { bas: n(alt[0]), haut: n(alt[1]) })], bat && ["fc", D("pouls", { bas: n(fc[0]), haut: n(fc[1]) })]].filter(Boolean);
    return section(D(haut && bat ? "reliefPouls" : haut ? "relief" : "courbePouls"), `<ul class="pg-cles">${dits.map(([c, dit]) => `<li class="t-secondaire" data-cle="${c}">${ecrire(dit)}</li>`).join("")}</ul><svg class="pg-relief"${haut ? " data-gpx-profile" : ""} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">${aires}${pouls}</svg><p class="pg-axe t-legende" aria-hidden="true">${quart.map((q, i) => `<span>${ecrire(i === 3 ? `${q} km` : q)}</span>`).join("")}</p>`, " data-relief");
  }
  /** Ce que chaque kilomètre a fait monter. Trois mètres au moins entre deux altitudes : en dessous, c'est le bruit de la montre. */
  function montees(log, trace, n) {
    const p = points(log, trace).filter((q) => q.alt !== null), monte = new Array(n).fill(0); let repere = null;
    if (p.length < n * 4) return null;
    for (const q of p) { if (repere === null || q.alt < repere) { repere = q.alt; continue; } if (q.alt - repere >= 3) { monte[Math.min(n - 1, Math.floor(q.km))] += q.alt - repere; repere = q.alt; } }
    return monte.map(Math.round);
  }

  /* ---------- Les séries ---------- */
  const horlogeRepos = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`, MO = (cle, v) => texte(`modeles.${cle}`, v);
  const N = () => root.TitanNouvelle;
  /** Une séance structurée : ce qui était prévu à côté de ce qui a été fait, sport par sport. Les autres se lisent comme avant. */
  function series(log) {
    const St = root.TitanStructure, s = log.details?.structure && St ? St.lire(log) : null;
    if (!s) return (log.details?.exercises || []).map((e) => tableau(e)).join("");
    const seule = s.parts.length === 1;
    return s.parts.map((p) => {
      const plan = N().direMesures(p.plan), fait = seule ? "" : N().direMesures(p.done), nom = p.sport === St.TRANSITION ? MO("transition") : SP().label(p.sport);
      const blocs = (p.blocks || []).map((b) => (b.kind === "effort"
        ? `<section class="pg-bloc"><header class="pg-exercice"><h3 class="t-ligne">${ecrire(N().direEffort(b))}</h3><p class="t-secondaire">${ecrire(b.sets.every((x) => x.done) ? MO("commePrevu") : MO("nonFait"))}</p></header>${b.rest ? `<p class="t-secondaire">${ecrire(MO("reposDe", { v: horlogeRepos(b.rest) }))}</p>` : ""}</section>`
        : tableau({ name: b.name, variant: b.variant, remplace: b.swap, setRows: b.sets.map((x) => ({ weight: x.done?.kg, reps: x.done?.reps, seconds: x.done?.s, rir: x.done?.rir, prevu: x.plan, fait: Boolean(x.done) })), volume: b.sets.reduce((n, x) => n + (x.done?.kg || 0) * (x.done?.reps || 0), 0) }))).join("");
      const mesures = [fait, plan ? MO("ditPrevu", { v: plan }) : ""].filter(Boolean).map((v) => `<p class="t-secondaire">${ecrire(v)}</p>`).join("");
      return seule ? `${mesures ? `<section class="pg-bloc" data-prevu>${mesures}</section>` : ""}${blocs}` : `<section class="pg-bloc" data-partie><h3 class="t-section">${ecrire(nom)}</h3>${mesures}</section>${blocs}`;
    }).join("");
  }
  function tableau(e) {
      const lignes = e.setRows || [], colonnes = [
        [MO("prevu"), (x) => N().direSerie(x.prevu)],
        [D("kilos"), (s) => (Number(s.weight) ? F().number(s.weight, 2) : "")], [D("repetitions"), (s) => (Number(s.reps) && !s.seconds ? F().number(s.reps) : "")],
        [D("temps"), (s) => (s.seconds ? `${s.seconds} s` : "")], [D("reserve"), (s) => (rempli(s.rir) ? String(s.rir) : "")],
      ].filter(([, de]) => lignes.some((s) => de(s)));
      const nom = [e.name, e.variant].filter(Boolean).join(", "), total = Number(e.volume) ? F().weight(e.volume) : !lignes.length && e.sets ? T("series", { n: e.sets }) : "";
      const table = lignes.length ? `<table class="pg-series" data-series><caption class="hors-ecran">${esc(nom)}</caption><thead><tr>${[D("serie"), ...colonnes.map(([c]) => c)].map((c) => `<th scope="col">${ecrire(c)}</th>`).join("")}</tr></thead><tbody>${lignes
        .map((s, k) => `<tr><th scope="row">${k + 1}</th>${colonnes.map(([, de]) => `<td class="n">${ecrire(de(s))}</td>`).join("")}</tr>`).join("")}</tbody></table>` : "";
      const manquent = lignes.filter((x) => x.prevu && !x.fait).length;
      return `<section class="pg-bloc"><header class="pg-exercice"><h3 class="t-ligne">${ecrire(nom)}</h3>${total ? `<p class="t-secondaire">${ecrire(total)}</p>` : ""}</header>${e.remplace ? `<p class="t-secondaire">${ecrire(MO("alaplace", { nom: e.remplace }))}</p>` : ""}${table}${manquent ? `<p class="t-secondaire">${ecrire(MO("ditReste", { n: manquent }))}</p>` : ""}</section>`;
  }

  /* ---------- La page ---------- */
  const section = (titre, corps, attrs = "") => `<section class="pg-bloc"${attrs}><h3 class="t-section">${ecrire(titre)}</h3>${corps}</section>`;
  const dateDite = (log, now) => { const d = root.TitanTraining.shown(log), an = d.getFullYear() === now.getFullYear() ? {} : /** @type {const} */ ({ year: "numeric" }); return `${majuscule(d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", ...an })).replace(/ 1 (?=\p{L})/u, " 1er ")}, ${F().time(d)}`; };
  /** trace : null (aucune), "attend" (sa place est gardée) ou le dessin. envoi : ce qui empêche la séance d'être dans le compte.
      records : [{ nom, detail, valeur, href }]. origines : d'où viennent les valeurs ajoutées par une autre source (R9). @param {any} log @param {any} [o] */
  function corps(log, { logs = [], trace = null, points: lus = null, parcours = false, carte: carte_ = false, revoir = false, envoi = "", verifier = false, records = [], origines = [], actions = "", large = false, now = new Date() } = {}) {
    const { grille, autres } = mesures(log), dit = phrase(log, logs, now), km = kilometres(log, lus), famille = SP().familyOf(log.sport), ou = lieu(log), gagne = xp(log), note = log.details?.note;
    const carte = trace === "attend" ? '<div class="trace" data-trace="attend"></div>' : trace ? (carte_ ? `<div class="trace"><div data-plan>${trace}</div><button type="button" class="ct-ouvrir" data-trace data-menu="parcours" aria-label="${esc(texte("carte.apercu"))}"></button>${revoir ? `<button type="button" class="pg-revoir" data-revoir aria-haspopup="dialog">${UI.icone("play")}<span>${ecrire(D("revoir"))}</span></button>` : ""}</div>` : parcours ? `<button type="button" class="trace" data-trace data-menu="parcours" aria-label="${esc(D("voirParcours"))}">${trace}</button>` : `<div class="trace" data-trace>${trace}</div>`) : "";
    const dessin = carte ? "" : root.TitanPublication?.imageHtml?.(log, { large, points: lus }) || "";
    const suite = `${relief(log, lus)}${km.length ? section(D("kilometres"), `${dessinKm(km.slice(0, VISIBLES), famille)}${km.length > VISIBLES ? UI.bouton({ libelle: D("tousKm", { n: km.length }), genre: "texte", petit: true, attrs: { "data-tous-km": true } }) : ""}`) : ""}${series(log)}`;
    return `${carte}${dessin ? `<div class="pg-image">${dessin}</div>` : ""}<div class="pg-corps${suite ? " deux" : ""}"><div class="pg-tete">
      <header class="pg-titre">${carte || dessin ? "" : UI.sport({ icone: SP().iconOf(log.sport), famille, cadre: true })}<h2 class="t-titre" tabindex="-1">${ecrire(nommer(log))}</h2>${actions}
        <p class="t-secondaire">${ecrire(dateDite(log, now))}</p>${ou ? `<p class="t-secondaire">${ecrire(ou)}</p>` : ""}${log.archived_at ? `<p class="t-secondaire alerte">${ecrire(D("archivee"))}</p>` : ""}${gagne ? `<p class="t-secondaire" data-xp>${ecrire(gagne)}</p>` : ""}</header>
      ${note ? `<section data-note><h3 class="hors-ecran">${ecrire(D("note"))}</h3><p class="t-texte">${esc(note)}</p></section>` : ""}
      <dl class="pg-grille">${grille.map((m) => `<div data-mesure><dd>${UI.chiffre({ valeur: m.valeur, unite: m.unite })}${m.dit ? `<span class="hors-ecran">, ${esc(m.dit)}</span>` : ""}</dd><dt class="t-secondaire">${ecrire(m.nom)}</dt></div>`).join("")}</dl>${origines.map((o) => `<p class="t-secondaire" data-origine>${ecrire(o)}</p>`).join("")}
      ${envoi}${verifier ? UI.rangee({ visuel: UI.icone("alert", "alerte"), titre: D("aVerifier"), action: true, attrs: { "data-verifier": true } }) : ""}
      ${records.length ? `<div class="pg-records" data-records>${records.map((r) => UI.rangee({ visuel: UI.icone("trophy", "marque"), titre: r.nom, detail: r.detail, valeur: couper(r.valeur)[1], unite: couper(r.valeur)[2], href: r.href, attrs: { "data-record": true } })).join("")}</div>` : ""}
      ${dit ? `<p class="t-texte pg-phrase" data-phrase><strong>${ecrire(dit.fort)}</strong>${ecrire(dit.suite)}</p>` : ""}</div>
      ${suite ? `<div class="pg-suite-fiche">${suite}</div>` : ""}
      <div class="pg-fin">${autres.length ? section(T("autres"), autres.map(([nom, valeur, marque]) => UI.rangee({ titre: nom, complement: valeur, attrs: marque ? { [marque]: true } : {} })).join("")) : ""}
      ${UI.bouton({ libelle: D("refaire"), genre: "second", attrs: { "data-refaire": true } })}${root.TitanNouvelle?.structuree?.() && root.TitanStructure ? UI.bouton({ libelle: MO("garder"), genre: "texte", attrs: { "data-garder-modele": true, "aria-haspopup": "dialog" } }) : ""}</div></div>`;
  }

  const api = { idOf, nommer, adresse, jour, mesure, couper, rangee, mesures, lieu, phrase, xp, kilometres, dessinKm, relief, series, corps };
  root.TitanFiche = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
