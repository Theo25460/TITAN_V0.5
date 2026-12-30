/* TITAN · Le résultat d'une séance (HUMAN DESIGN III, lot L2, SEA-21 à SEA-25). Un écran, dans cet ordre : le tracé ou le sport, une grande
   mesure et trois autres au plus, puis trois du sport lui-même, une phrase utile ou rien, l'XP, la balise si elle avance, « Terminer ».
   Rien n'est présenté comme gagné avant la réponse du serveur : une séance en attente dit « à confirmer », sans « + ».
   Une réussite (F7) se voit avant de se lire : un record prend le fond ambre, son chiffre et un sommet plus haut que les précédents ; une
   semaine tenue pose le sien. Une première marque, une séance refusée, supprimée ou corrigée n'en laisse aucune.
   metrics() et records() servent aussi au Journal et à l'image à partager. */
(function (root) {
  "use strict";
  const UI = () => root.TitanUI;
  const F = () => root.TitanFormat;
  const E = () => root.TitanEffort;
  const P = () => root.TitanProgress;
  const S = () => root.TitanSports;
  const t = (cle, valeurs) => UI().texte(`resultat.${cle}`, valeurs);
  const nombre = (n) => F().number(n);

  const idOf = (l) => l?.client_event_id || l?.details?.client_event_id || l?.id;
  const visiteur = (compte) => String(compte || "").startsWith("guest_");

  /* ---------- Les mesures ---------- */
  /** partie : { m, s }, la part d'un tracé qui se montre. Ses chiffres prennent la place de ceux de la séance ; sans temps connu, rien ne le remplace. */
  function metrics(log, partie = null) {
    const d = log.details || {};
    const out = [];
    const minutes = partie ? (partie.s || 0) / 60 : root.TitanTraining?.duration(log);
    const val = !partie ? log.val : log.unit === "km" ? (partie.m || 0) / 1000 : log.unit === "m" ? partie.m || 0 : log.val;
    if (log.unit === "km") {
      out.push(["Distance", F().distance(val)]);
      if (minutes) {
        out.push(["Durée", F().clock(minutes)]);
        out.push(S().paceMode(log.sport) === "pace" ? ["Allure", F().pace(val, minutes)] : ["Vitesse", F().speed(val, minutes)]);
      }
      const elev = Number(d.elevation || d.gpxStats?.ascent);
      if (elev > 0) out.push(["Dénivelé", `+${F().number(elev)} m`]);
    } else if (log.unit === "m") {
      out.push(["Distance", `${F().number(val)} m`]);
      if (minutes) out.push(["Durée", F().clock(minutes)]);
      // Une allure aux 100 m est celle d'une nage : une charge portée sur 200 m n'en a pas.
      if (minutes && root.TitanInsights?.swims?.(log.sport) !== false) {
        const sec = Math.round((minutes * 60) / (Number(val) / 100));
        out.push(["Allure", `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")} /100 m`]);
      }
    } else if (Array.isArray(d.exercises) && d.exercises.length) {
      const sets = d.exercises.reduce((n, e) => n + (e.setRows?.length || Number(e.sets) || 0), 0);
      const volume = d.exercises.reduce((n, e) => n + (Number(e.volume) || 0), 0);
      const reps = d.exercises.reduce((n, e) => n + (Number(e.totalReps) || 0), 0);
      out.push(["Exercices", F().number(d.exercises.length)]);
      out.push(["Séries", F().number(sets)]);
      if (volume > 0) out.push(["Volume", F().weight(volume)]);
      else if (reps > 0) out.push(["Répétitions", F().number(reps)]);
      if (minutes) out.push(["Durée", F().duration(minutes)]);
    } else {
      const sauts = log.unit === "saut" && Number(log.val) > 0;
      if (sauts) out.push(["Sauts", F().number(log.val)]);
      if (minutes) out.push(["Durée", F().duration(minutes)]);
      else if (!sauts && !partie) out.push(["Valeur", F().quantity(log.val, log.unit)]);
      const x = d.extras || {};
      if (x.max_done) out.push(["Meilleure", x.max_done]);
      if (Number.isFinite(Number(x.successful_routes)) && x.successful_routes !== undefined) out.push(["Réussites", x.attempts ? `${x.successful_routes}/${x.attempts}` : String(x.successful_routes)]);
    }
    const rpe = Number(d.bio?.rpe);
    if (rpe >= 1 && rpe <= 10) out.push(["Ressenti", `${rpe}/10`]);
    return out.slice(0, 5);
  }

  const UNITE = /^(.+?)[\s\u00a0\u202f](\/100[\s\u00a0\u202f]?m|\/km|km\/h|km|kg|min|m|t|s|coups|lancers|points|cibles|sauts|%|W)$/;
  /** « 8,2 km » donne la valeur et l'unité, écrites à deux tailles. « 1 h 05 » ou « 6b » restent d'un bloc. */
  function mesure([nom, texte]) {
    const v = String(texte).replace(/^\+/, ""), [, valeur, unite] = (/\dh? h|h\s/.test(v) ? null : UNITE.exec(v)) || [null, v, ""];
    return { nom: nom === "Meilleure" ? t("cotation") : nom, valeur, unite };
  }
  /** La mesure qui dit la séance d'abord, puis trois autres au plus. Le ressenti vient d'être donné : il n'est pas répété. */
  function mesures(log) {
    const toutes = metrics(log).filter(([nom, v]) => nom !== "Ressenti" && v && v !== "—");
    const tete = ["Distance", "Meilleure", "Volume", "Répétitions", "Sauts", "Durée"].map((nom) => toutes.find((m) => m[0] === nom)).find(Boolean) || toutes[0] || metrics(log)[0];
    const reste = toutes.filter((m) => m !== tete).sort((a, b) => Number(b[0] === "Durée") - Number(a[0] === "Durée"));
    return [tete, ...reste.slice(0, 3)].filter(Boolean).map(mesure);
  }

  /** Ce que la discipline mesure et que les mesures communes ne disent pas : « Résultat Victoire », « Sets 2 à 1 », « Puissance 212 W ».
      Trois au plus. À part de mesures() : la fiche et l'image à partager ajoutent déjà ces champs elles-mêmes. */
  function propres(log) {
    const textes = root.TITAN_TEXTES, accents = (mot) => textes.accents[mot] || String(mot), extras = log.details?.extras;
    const nommer = (f) => textes.saisie.courts[f.id] || accents(f.label || f.id), option = (f, v) => { const o = (f.options || []).find((x) => (x?.value ?? x) === v); return accents(o?.label ?? o ?? v); };
    return (root.TitanSportContracts?.ownFacts(log.sport, root.SPORTS_CONFIG?.[log.sport]?.extraFields, extras) || []).map((x) => {
      if (x.kind === "result") return { nom: t("issue"), valeur: accents(x.value), unite: "" };
      if (x.kind === "duel") return { nom: t(`duels.${x.id}`), valeur: t("duel", { a: nombre(x.value), b: nombre(x.against) }), unite: "" };
      if (x.kind === "choice") return { nom: nommer(x.field), valeur: option(x.field, x.value), unite: "" };
      return { nom: nommer(x.field), valeur: F().number(x.value, 2), unite: x.field.unit && !["points", "buts"].includes(x.field.unit) ? x.field.unit : "" };
    });
  }

  /* ---------- La phrase ---------- */
  function records(log, logs = root.state?.history || []) {
    const quand = new Date(log.date).getTime();
    if (!Number.isFinite(quand)) return [];
    // Sans borne de fin : une séance notée après coup n'annonce pas une marque déjà dépassée depuis.
    return P().newRecords(logs, quand, Infinity, Date.now() + 1000)
      .filter((r) => idOf(r.log) === idOf(log))
      .sort((a, b) => Number(a.kind === "duration") - Number(b.kind === "duration"))
      .slice(0, 3);
  }
  function jour(date, maintenant) {
    const d = new Date(date), autreAnnee = d.getFullYear() !== maintenant.getFullYear();
    return `${d.getDate() === 1 ? "1er" : d.getDate()} ${d.toLocaleDateString("fr-FR", { month: "long", ...(autreAnnee ? { year: "numeric" } : {}) })}`;
  }
  /** Le record que cette séance a battu, ou null. Une première marque n'en est pas un, ni une valeur qui s'écrit comme l'ancienne.
      La seule lecture pour l'écran, l'image, les amis et la mesure d'audience. */
  const recordBattu = (log, logs) => records(log, logs).find((r) => !r.first && r.previous && phraseDuRecord(r)) || null;
  const repere = (r) => F().markDistance(Number(String(r.id).split(":").pop()), root.TitanInsights.swims(r.sport));
  function phraseDuRecord(r) {
    const v = F().recordValue(r.unit, r.value), avant = F().recordValue(r.unit, r.previous.value);
    if (v === avant) return null;
    const contre = t("contre", { avant });
    if (r.kind === "distance") return { fort: t("distance"), suite: ` : ${v}${contre}` };
    if (r.kind === "time") return { fort: t("temps", { distance: repere(r) }), suite: ` : ${v}${contre}` };
    if (r.kind === "elevation") return { fort: t("denivele"), suite: ` : ${v}${contre}` };
    if (r.kind === "duration") return { fort: t("duree"), suite: ` : ${v}${contre}` };
    if (r.kind === "climbing") return { fort: t("cote"), suite: ` : ${v}${contre}` };
    if (r.kind === "mesure") return { fort: r.label, suite: ` : ${v}${contre}` };
    return { fort: t("record"), suite: ` : ${t(r.unit === "kg" ? "charge" : "repetitions", { nom: r.label, v })}${contre}` };
  }
  function phraseDeComparaison(log, logs, maintenant) {
    const c = root.TitanProgression?.compare?.(log, logs);
    if (!c || !c.previous) return null;
    // Le parcours n'est presque jamais renseigné : l'allure de deux jours nommés reste un fait. Une cotation de bloc et une de voie, non.
    if (c.selection?.status !== "ok" && !(c.selection?.status === "limited" && String(c.selection.rule?.id).startsWith("distance."))) return null;
    const mieux = c.items.filter((i) => i.direction === "better" && i.significant), le = jour(c.previous.date, maintenant), que = t("que", { jour: le });
    const de = (debut) => mieux.find((i) => String(i.id).startsWith(debut));
    const [allure, nage, vitesse, cote, charge, fois, volume] = ["pace", "swimPace", "speed", "grade", "top:", "reps:", "volume:"].map(de);
    const nom = (i) => String(i.label).replace(/ · [^·]*$/, "");
    const secondes = (i) => Math.round(i.previous * 60) - Math.round(i.current * 60);
    if (allure && secondes(allure) > 0) return { fort: t("allure", { n: secondes(allure) }), suite: que };
    if (nage && secondes(nage) > 0) return { fort: t("allureNage", { n: secondes(nage) }), suite: que };
    if (vitesse) return { fort: t("vitesse", { n: F().number(vitesse.current - vitesse.previous, 1) }), suite: que };
    if (cote) return { fort: String(cote.currentDisplay), suite: t("mieuxQue", { avant: cote.previousDisplay, jour: le }) };
    if (charge) return charge.current > charge.previous
      ? { fort: t("plusLourd", { nom: nom(charge), n: F().number(charge.current - charge.previous, 2) }), suite: que }
      : { fort: t("plusDeFois", { nom: nom(charge), n: charge.currentReps - charge.previousReps }), suite: que };
    if (fois) return { fort: t("plusDeFois", { nom: nom(fois), n: fois.current - fois.previous }), suite: que };
    if (volume) return { fort: t("plusDeSeries", { nom: nom(volume), n: nombre(volume.current - volume.previous) }), suite: que };
    return null;
  }
  /** Le but de la semaine, le jour où il est atteint, une seule fois. */
  function phraseDeSemaine(log, logs, semaine, maintenant) {
    if (!semaine?.target) return null;
    const c = P().cadence(logs, { target: semaine.target, pauses: semaine.pauses, now: maintenant });
    if (c.currentPaused || c.currentDays !== c.target || F().weekStart(root.TitanTraining.at(log)).getTime() !== F().weekStart(maintenant).getTime()) return null;
    const cle = root.TitanTraining.dayOf(log), comptees = P().activeLogs(logs, maintenant), autres = comptees.filter((l) => idOf(l) !== idOf(log));
    // Supprimée ou refusée entre-temps : la semaine ne doit rien à cette séance.
    if (autres.length === comptees.length || autres.some((l) => root.TitanTraining.dayOf(l) >= cle)) return null;
    return { fort: t("semaine"), suite: t("semaineSuite", { n: c.currentDays, de: c.target }) };
  }
  /** Ce que cette séance a réussi, ou null : un record battu, sinon la semaine tenue. { genre, phrase, record } */
  function reussite(log, { logs = root.state?.history || [], semaine = null, maintenant = new Date() } = {}) {
    const record = recordBattu(log, logs);
    if (record) return { genre: "record", record, phrase: phraseDuRecord(record) };
    const tenue = phraseDeSemaine(log, logs, semaine, maintenant);
    return tenue ? { genre: "semaine", record: null, phrase: tenue } : null;
  }
  /** Une phrase, ou null : la réussite, sinon mieux que la dernière séance semblable. Moins bien ne se dit jamais. */
  function phrase(log, { logs = root.state?.history || [], semaine = null, maintenant = new Date() } = {}) {
    return reussite(log, { logs, semaine, maintenant })?.phrase || phraseDeComparaison(log, logs, maintenant);
  }
  /** La toute première séance, et rien d'autre au journal, archives comprises. Elle se dit, elle ne se fête pas.
      entier : le journal du compte est là en entier ; sans cela, on ne sait pas si c'est la première. */
  const phrasePremiere = (log, logs, entier) => (entier && logs.length && logs.every((l) => idOf(l) === idOf(log)) ? { fort: t("premiere"), suite: t("premiereSuite") } : null);
  /** Le chiffre d'un record, écrit en très grand : sa valeur, et son nom si elle ne se comprend pas seule. */
  function chiffreDuRecord(r) {
    const nom = ["distance", "duration", "elevation", "climbing"].includes(r.kind) ? t(`mesureDuRecord.${r.kind}`) : r.label;
    // Un temps s'écrit comme sur un chronomètre : « 51:42 » tient en grand, « 51 min 42 s » non.
    return r.kind === "time" ? { nom: repere(r), valeur: F().clock(r.value), unite: "" } : mesure([nom, F().recordValue(r.unit, r.value)]);
  }
  /** Les mesures de l'écran. Sur un record, son chiffre passe devant ; la mesure qui dit la même chose n'est pas répétée. */
  function mesuresDe(log, gagne) {
    const toutes = [...mesures(log), ...propres(log)];
    if (!gagne?.record) return toutes;
    const tete = chiffreDuRecord(gagne.record), deja = (m) => m.nom === tete.nom || (m.valeur === tete.valeur && (m.unite === tete.unite || gagne.record.kind === "mesure")) || (gagne.record.kind === "time" && m.nom === t("mesureDuRecord.duration"));
    return [tete, ...toutes.filter((m) => !deja(m))];
  }
  /** Les sommets sous la réussite, en SVG ; vide tant que le dessin n'est pas là. largeur : celle de l'écran. */
  const HAUTEURS = { record: 150, semaine: 110 };
  function htmlSommets(gagne, logs, maintenant, largeur) {
    const A = root.TitanSommets;
    if (!gagne || !A) return "";
    const semaines = gagne.genre === "semaine" ? A.semaines(logs, maintenant) : null, hauteur = HAUTEURS[gagne.genre];
    const chaine = semaines ? A.chaine("semaine", semaines.slice(0, -1), { largeur, hauteur, dernier: semaines.at(-1) }) : A.chaine("record", A.marques(gagne.record, logs), { largeur, hauteur });
    const sommet = (s) => { const { transforme, faces } = A.trace(s, gagne.genre); return `<g${s.dernier ? ' class="dernier"' : ""}><g transform="${transforme}">${faces.map(([d, couleur]) => `<path d="${d}" fill="${couleur}"/>`).join("")}</g></g>`; };
    return `<svg viewBox="0 0 ${largeur} ${hauteur}" preserveAspectRatio="none" aria-hidden="true" focusable="false">${chaine.map(sommet).join("")}</svg>`;
  }

  /* ---------- L'XP ---------- */
  function estimation(log) {
    const e = E().effort({ sport: log.sport, profile: root.SPORTS_CONFIG?.[log.sport]?.balanceProfile, unit: log.unit, val: log.val, details: log.details || {} });
    return Math.min(E().DAILY_XP_CAP || 1800, Math.max(0, Math.round(Number(e?.xp) || 0)));
  }
  function xp(log, { compte = root.state?.user?.id, enLigne = root.navigator?.onLine !== false } = {}) {
    if (E().isHistorical(log.date)) return { etat: "ancienne", titre: t("sansXp"), note: t("ancienne") };
    if (visiteur(compte)) return { etat: "appareil", titre: t("estimee", { n: nombre(estimation(log)) }), note: t("appareil") };
    if (log.syncStatus !== "confirmed") return { etat: "attente", titre: enLigne ? t("confirmer", { n: nombre(estimation(log)) }) : t("plusTard"), note: "" };
    // Après un rechargement du compte, serverReward peut valoir « true » au lieu du reçu.
    const recu = log.details?.serverReward;
    const r = recu && typeof recu === "object" ? recu : { xp: log.xp, requested_xp: log.details?.requestedXp ?? log.xp };
    if (r.reward_held) {
      const heures = Math.max(1, Math.ceil((new Date(r.release_at).getTime() - Date.now()) / 3600000)) || 24;
      return { etat: "verification", titre: Number(r.held_xp) > 0 ? t("verification", { n: nombre(r.held_xp) }) : t("seanceVerification"), note: t("heures", { n: heures }) };
    }
    const gagnee = Number(r.xp) || 0, plafond = Number(r.requested_xp) > gagnee, niveau = Number(r.level_after) || 0;
    if (!gagnee) return { etat: "confirmee", titre: t(plafond ? "plafondXp" : "sansXp"), note: "" };
    const suivant = niveau && r.xp_after !== null && r.xp_after !== undefined ? Math.max(0, E().levelRequirement(niveau) - Number(r.xp_after)) : 0;
    const note = Number(r.leveled_up) > 0 ? t("niveauAtteint", { n: niveau }) : plafond ? t("plafond") : suivant ? t("niveau", { n: niveau, reste: nombre(suivant) }) : "";
    return { etat: "confirmee", titre: t("xp", { n: nombre(gagnee) }), note, monte: Number(r.leveled_up) > 0 };
  }

  /* ---------- La balise ---------- */
  /** L'aventure en cours : le monde choisi s'il est commencé, sinon le premier qui l'est. */
  function campagne(snapshot, compte) {
    if (!snapshot || !compte || snapshot.owner !== compte) return null;
    const actives = (snapshot.campaigns || []).filter((c) => c.chapter > 0 && c.chapter <= 9);
    return actives.find((c) => c.id === snapshot.selected_world) || actives[0] || null;
  }
  /** null si cette séance n'a rien fait avancer. gagnee : tout est réuni, la balise peut s'allumer. */
  function balise(log, { snapshot = root.TitanAdventure?.snapshot, compte = root.state?.user?.id } = {}) {
    if (E().isHistorical(log.date) || (!visiteur(compte) && log.syncStatus !== "confirmed")) return null;
    const c = campagne(snapshot, compte);
    if (!c || !(c.evidence?.source_ids || []).includes(log.id)) return null;
    const avancee = P().campaignProgress(c), de = (id) => avancee.objectives.find((o) => o.id === id), jours = de("days"), effort = de("effort");
    if (!jours) return null;
    const note = !jours.remaining && effort?.remaining ? t("effort", { n: nombre(effort.remaining) }) : t("jours", { n: jours.value, de: jours.target });
    return { monde: c.id, numero: c.chapter, titre: t("balise", { n: c.chapter }), note, gagnee: avancee.ready };
  }
  /** Cette séance pourrait-elle allumer la balise ? Tant que la réponse n'est pas là, « Terminer » lui laisse un instant. */
  function baliseProche(log, { snapshot = root.TitanAdventure?.snapshot, compte = root.state?.user?.id } = {}) {
    const c = E().isHistorical(log.date) ? null : campagne(snapshot, compte);
    return Boolean(c && (Number(c.target) || 0) - (Number(c.evidence?.days) || 0) <= 1);
  }

  /* ---------- L'Atlas (N5) ---------- */
  /** L'Élan de cette séance, et où il peut servir. bilan : ce que rend TitanAtlasEtat.bilan. Prend la place de la balise quand l'Atlas est ouvert. */
  function ligneAtlas(bilan) {
    if (!bilan) return null;
    const a = (cle, valeurs) => root.titanTexte(`atlas.${cle}`, valeurs), { k, id } = bilan.quoi || {};
    const quoi = k === "ouvrage" ? a(`ouvrage.${id}`) : k === "balise" ? a("feuilleBas.allumer") : k === "chemin" || k === "epreuve" ? a(`bilan.${k}`) : "";
    return { titre: a("bilan.gain", { n: bilan.n }), note: quoi ? a("bilan.quoi", { quoi: quoi.charAt(0).toLowerCase() + quoi.slice(1) }) : a("bilan.voir") };
  }

  /* ---------- L'écran ---------- */
  function quand(date, maintenant) {
    const d = new Date(date);
    return F().dateKey(d) === F().dateKey(maintenant) ? F().time(d) : F().relativeDay(d, maintenant);
  }
  /** Tout ce que l'écran montre, calculé sans le toucher. */
  function modele(log, o = {}) {
    const maintenant = o.maintenant || new Date(), compte = o.compte ?? root.state?.user?.id, refus = log.syncStatus === "error" && !visiteur(compte) ? o.refus || { motif: "", corrigible: false } : null;
    // Refusée par le serveur, supprimée ou écartée, la séance ne compte pas : ni record, ni semaine, ni comparaison.
    const logs = o.logs || root.state?.history || [], comptee = !refus && P().activeLogs(logs, maintenant).some((l) => idOf(l) === idOf(log)), gagne = comptee ? reussite(log, { logs, semaine: o.semaine, maintenant }) : null;
    return {
      titre: `${root.TitanNouvelle?.titre(log) ?? S().label(log.sport)}, ${quand(root.TitanTraining.shown(log), maintenant)}`, icone: S().iconOf(log.sport), famille: S().familyOf(log.sport), trace: o.trace || "", partage: Boolean(o.partage),
      mesures: mesuresDe(log, gagne), phrase: comptee ? gagne?.phrase || phraseDeComparaison(log, logs, maintenant) || phrasePremiere(log, logs, o.entier && (visiteur(compte) || log.syncStatus === "confirmed")) : null, refus,
      reussite: gagne?.genre || "", sommets: htmlSommets(gagne, logs, maintenant, o.largeur || 390), visiteur: visiteur(compte), sansNom: !visiteur(compte) && Boolean(root.TitanNom?.provisoire(root.state?.user?.name)),
      xp: refus ? null : xp(log, { compte, enLigne: o.enLigne }), balise: refus ? null : o.balise !== undefined ? o.balise : balise(log, { snapshot: o.snapshot, compte }),
      atlas: refus ? null : ligneAtlas(o.atlas),
    };
  }
  const htmlPhrase = (m) => (m.phrase ? `<p class="t-texte resultat-phrase"><strong>${UI().ecrire(m.phrase.fort)}</strong>${UI().ecrire(m.phrase.suite)}</p>` : "");
  function htmlSuite(m) {
    const u = UI();
    if (m.refus) return u.bandeau({ ton: "erreur", texte: m.refus.repart ? t("repart") : [t("refus"), m.refus.motif ? t("motif", { motif: m.refus.motif }) : ""].filter(Boolean).join(" ") })
      + (m.refus.corrigible ? u.bouton({ libelle: t("corriger"), genre: "second", attrs: { "data-resultat": "corriger" } }) : m.refus.repart ? "" : u.bouton({ libelle: t("voirSeances"), genre: "second", href: "/journal#attente", attrs: { "data-resultat": "voir" } }));
    const lignes = [u.rangee({ visuel: u.icone("ascent"), titre: m.xp.titre, complement: m.xp.note, attrs: { "data-xp": m.xp.etat } })];
    if (m.balise) lignes.push(u.rangee({
      visuel: m.balise.dessin && root.TitanCrest ? root.TitanCrest.signe(m.balise.dessin) : u.icone("compass"), titre: m.balise.titre, complement: m.balise.note, href: m.balise.href || "", action: Boolean(m.balise.allumee), attrs: { "data-balise": m.balise.allumee ? "allumee" : m.balise.gagnee ? "gagnee" : "avance", "data-resultat": m.balise.allumee ? "balise" : null },
    }));
    if (m.atlas) lignes.push(u.rangee({ visuel: u.icone("compass"), titre: m.atlas.titre, complement: m.atlas.note, href: "/adventure", attrs: { "data-resultat": "atlas" } }));
    if (m.sansNom) lignes.push(u.rangee({ visuel: u.icone("user"), titre: root.titanTexte("entree.nom"), href: "/reglages#identite", attrs: { "data-resultat": "nom" } }));
    return `<div class="rangees">${lignes.join("")}</div>${m.visiteur ? `<div class="resultat-compte"><p class="t-texte">${u.ecrire(t("compte"))}</p></div>` : ""}`;
  }
  /** F3 : la séance que le coach attendait. c : { taches, etat: "question" | "panne" | "faite", coach }. Rien n'est relié avant un oui. */
  function htmlCoach(c) {
    const u = UI();
    if (!c?.taches?.length) return "";
    if (c.etat === "faite") return `<p class="t-texte" data-coach-reliee>${u.ecrire(u.texte("coach.seances.reliee", { nom: c.coach || u.texte("notifications.tonCoach") }))}</p>`;
    const seule = c.taches.length === 1, jourDe = (x) => new Date(`${x.moved_date || x.planned_date}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }).replace(/ 1 /, " 1er ");
    const oui = (x) => ({ "data-resultat": "coach-oui", "data-seance-coach": x.id }), non = u.bouton({ libelle: t("coach.non"), genre: "texte", attrs: { "data-resultat": "coach-non" } });
    return `<section class="resultat-coach" aria-labelledby="resultat-coach">
      <h3 class="t-ligne" id="resultat-coach">${u.ecrire(t(seule ? "coach.question" : "coach.questions"))}</h3>
      ${seule ? `<p class="t-secondaire">${u.ecrire(t("coach.prevue", { seance: c.taches[0].title, jour: jourDe(c.taches[0]) }))}</p>` : `<div class="rangees">${c.taches.map((x) => u.rangee({ visuel: u.icone("check"), titre: x.title, detail: t("coach.prevueJour", { jour: jourDe(x) }), action: true, attrs: oui(x) })).join("")}</div>`}
      ${c.etat === "panne" ? u.bandeau({ ton: "erreur", texte: t("coach.panne") }) : ""}
      <div class="resultat-coach-choix">${seule ? u.bouton({ libelle: t("coach.oui"), genre: "second", attrs: oui(c.taches[0]) }) : ""}${non}</div>
    </section>`;
  }
  function htmlMesure(m) {
    const u = UI(), [tete, ...reste] = m.mesures, record = m.reussite === "record";
    const seule = !["Distance", "Durée"].includes(tete.nom), dit = String(tete.valeur) + tete.unite;
    const grand = u.chiffre({ valeur: tete.valeur, unite: tete.unite, taille: record ? "tres-grand" : "grand" });
    return `<p class="resultat-mesure" data-mesure>${seule ? "" : `<span class="hors-ecran">${u.esc(tete.nom)} : </span>`}${record && dit.length > 7 ? grand.replace("t-tres-grand-chiffre", "t-tres-grand-chiffre long") : grand}${seule ? `<span class="t-secondaire">${u.ecrire(tete.nom)}</span>` : ""}</p>
        ${reste.length ? `<dl class="resultat-mesures" aria-label="${u.esc(t("mesures"))}">${reste.map((x) => `<div><dt class="t-secondaire">${u.ecrire(x.nom)}</dt><dd>${u.chiffre({ valeur: x.valeur, unite: x.unite, taille: "rangee" })}</dd></div>`).join("")}</dl>` : ""}`;
  }
  function ecran(m) {
    const u = UI();
    return `<div class="resultat-corps"><div class="resultat-haut" data-famille="${u.esc(m.famille || "")}">
        <header class="resultat-tete${m.trace ? " avec-trace" : ""}">${m.trace ? `<div class="trace">${m.trace}</div>` : u.sport({ icone: m.icone, famille: m.famille, cadre: true })}
          ${m.partage ? u.boutonIcone({ icone: "share", nom: t("partager"), attrs: { "data-resultat": "partager", "aria-haspopup": "dialog" } }) : ""}</header>
        <h2 class="t-secondaire" id="resultat-titre" tabindex="-1" autofocus>${u.ecrire(m.titre)}</h2>
        <div data-zone="mesure">${htmlMesure(m)}</div>
        <div data-zone="phrase">${htmlPhrase(m)}</div>
        <div data-zone="sommets">${m.sommets}</div></div>
        <div data-zone="suite" aria-live="polite">${htmlSuite(m)}</div>
        <div data-zone="trouvaille" aria-live="polite"></div>
        <div data-zone="hameau" aria-live="polite"></div>
        <div data-zone="personnage" aria-live="polite"></div>
        <div data-zone="coach" aria-live="polite"></div>
      </div>
      <footer class="resultat-pied">${m.visiteur
    // Sans compte, la séance peut se perdre : c'est elle qu'on garde d'abord.
    ? `${u.bouton({ libelle: t("creer"), seance: true, href: "/login?mode=signup", attrs: { "data-resultat": "compte" } })}${u.bouton({ libelle: t("creerPlusTard"), genre: "texte", attrs: { "data-resultat": "terminer" } })}`
    : u.bouton({ libelle: t("terminer"), seance: true, attrs: { "data-resultat": "terminer" } })}</footer>`;
  }

  /** Où partager : une image, ou ses amis. Après une séance et sur la page d'une sortie (js/app/detail-seance.js). */
  function choisirPartage({ image, amis, surFermeture = null }) {
    const u = UI(), rang = (icone, cle, attrs) => u.rangee({ visuel: u.icone(icone), titre: t(cle), detail: t(`${cle}Detail`), action: true, attrs });
    const choix = u.feuille({ titre: t("partager"), espace: "seance", surFermeture, contenu: `<div class="rangees">${rang("share", "image", { "data-partage": "image" })}${rang("group", "amis", { "data-partage": "amis" })}</div>` });
    choix.classList.add("titan");
    choix.addEventListener("click", (e) => {
      const quoi = /** @type {Element} */ (e.target).closest("[data-partage]")?.getAttribute("data-partage");
      if (!quoi) return;
      choix.close();
      (quoi === "image" ? image : amis)();
    });
  }

  root.TitanMoment = Object.assign(root.TitanMoment || {}, { metrics, records, recordBattu, chiffreDuRecord, reussite, mesures, propres, phrase, xp, balise, baliseProche, ligneAtlas, modele, ecran, htmlCoach, choisirPartage });
  if (typeof module !== "undefined") module.exports = root.TitanMoment;
  if (typeof document === "undefined") return;

  /* ---------- Dans la page ---------- */
  const actuelle = (log) => (root.state?.history || []).find((l) => idOf(l) === idOf(log)) || log;
  const script = (adresse) => new Promise((ok, non) => {
    const s = document.createElement("script");
    s.src = adresse; s.onload = ok; s.onerror = non;
    document.head.append(s);
  });
  /** Un module lourd, demandé seulement quand il sert ; un échec (hors ligne) laisse réessayer la fois suivante. */
  const demandes = {};
  const module_ = (nom, adresse) => (root[nom] ? Promise.resolve(root[nom]) : (demandes[nom] ||= script(adresse).then(() => root[nom], (e) => { delete demandes[nom]; throw e; })));
  /** Ce que l'écran lit : les comparaisons, et le dessin des réussites. L'un peut manquer (hors ligne) sans l'autre. */
  const preparer = () => Promise.all([module_("TitanProgression", "/js/core/progression.js?v=2"), sommets()].map((p) => p.catch(() => null))).then((m) => m.find(Boolean) || null);
  const sommets = () => module_("TitanSommets", "/js/core/sommets.js?v=1");
  const BALISE = "/js/app/balise.js?v=1";
  const ATTENTE_MS = 2500;
  /** L'Atlas, demandé seulement si son drapeau est ouvert. Sans lui (hors ligne, serveur pas prêt), la ligne de la balise reste. */
  const atlasOuvert = () => root.titanFlags?.enabled?.("screens.atlas", false) === true && (!root.TitanAtlasEtat || root.TitanAtlasEtat.ouvert());
  /** L'ancienne Aventure n'avance plus toute seule quand l'Atlas ou le village a pris sa place : ni balise annoncée, ni fête. */
  const remplacee = () => atlasOuvert() || root.titanFlags?.enabled?.("screens.village", false) === true;
  const atlas = () => module_("TitanAtlas", "/js/core/atlas-moteur.js?v=1").then(() => module_("TitanAtlasAube", "/js/core/atlas-aube.js?v=1")).then(() => module_("TitanAtlasPassage", "/js/core/atlas-passage.js?v=1")).then(() => module_("TitanAtlasPartie", "/js/core/atlas-partie.js?v=1"))
    .then(() => root.TITAN_TEXTES.atlas || script("/js/textes/atlas.js?v=1")).then(() => module_("TitanAtlasEtat", "/js/app/atlas-etat.js?v=1"));

  /** Cet appareil connaît-il un coach (js/app/coach-memoire.js) ? Sans lui, rien n'est chargé ni demandé. */
  const aUnCoach = (compte) => { try { return JSON.parse(localStorage.getItem(`titan_mon_coach_v1:${compte}`) || "null")?.coachs?.length > 0; } catch { return false; } };

  const envoiDe = (log) => (root.TitanQueue?.list?.() || []).find((i) => i.payload?.details?.client_event_id === idOf(log)) || null;
  function refusDe(log) {
    if (log.syncStatus !== "error") return null;
    const envoi = envoiDe(log);
    return { envoi, motif: envoi?.reason || "", repart: Boolean(envoi?.deferred), corrigible: Boolean(envoi && !envoi.deferred && root.TitanSyncState?.replaceable(envoi)) };
  }

  function open(log, { trace = "", doc = null } = {}) {
    const compte = root.state?.user?.id;
    if (!log || !compte || root.titanAccountTransition?.active) return null;
    const client = root.titanClient, epoque = root.titanAccountTransition?.epoch;
    const memeCompte = () => compte === root.state?.user?.id && client === root.titanClient && epoque === root.titanAccountTransition?.epoch && !root.titanAccountTransition?.active;
    const u = UI();
    const parImage = () => Boolean(root.TitanStory) && actuelle(log).syncStatus !== "error";
    const parAmis = () => Boolean(root.TitanShare?.available()) && !E().isHistorical(actuelle(log).date);

    /** La balise allumée par cette séance ; elle se fête une fois. */
    let gain = null, fetee = false, envoi = null, ratee = null;
    const ligneBalise = (l) => {
      if (gain) return { titre: t("allumee", { n: gain.index }), note: t("voir"), allumee: true, dessin: `${gain.monde}-${gain.index}` };
      if (ratee) return { titre: t("balise", { n: ratee.numero }), note: t("allumer"), href: `/adventure?world=${encodeURIComponent(ratee.monde)}` };
      return envoi?.balise || balise(l);
    };
    const calculer = () => {
      const l = actuelle(log), la = atlasOuvert();
      return modele(l, { compte, trace, largeur: root.innerWidth < 700 ? root.innerWidth : 480, partage: parImage() || parAmis(), logs: root.state?.history || [], entier: visiteur(compte) || Boolean(root.titanHistoryCoverageOf?.(compte)?.complete), semaine: root.TitanData?.cadenceSettings?.(), refus: refusDe(l), balise: remplacee() ? null : ligneBalise(l),
        atlas: la && (visiteur(compte) || l.syncStatus === "confirmed") ? root.TitanAtlasEtat?.bilan(idOf(l)) : null });
    };

    const d = document.createElement("dialog");
    d.className = "titan resultat";
    d.dataset.space = "seance";
    d.dataset.test = "resultat";
    d.setAttribute("aria-labelledby", "resultat-titre");
    const premier = calculer();
    d.dataset.reussite = premier.reussite;
    d.innerHTML = ecran(premier);
    document.body.append(d);
    d.showModal();
    // N4 : le tracé coloré, sur son fond de carte, à la place du dessin nu.
    let plan = null;
    const nomCarte = () => root.titanTexte("carte.nom", { distance: root.TitanFormat.distance(log.unit === "m" ? log.val / 1000 : log.val) });
    if (trace && doc && root.titanFlags?.enabled?.("screens.carte", false) === true) void module_("TitanRoutes", "/js/app/parcours.js?v=302.0")
      .then((R) => R.apercu(d.querySelector(".resultat-tete .trace"), doc, { sport: log.sport, nom: nomCarte() }))
      .then((p) => { if (p && !d.open) p.detruire(); else plan = p; }, () => { /* le dessin nu reste */ });
    d.addEventListener("close", () => { plan?.detruire(); plan = null; }, { once: true });
    u.suivreRetour(d);
    const ouverteA = performance.now();
    const vivante = () => d.open && d.isConnected && memeCompte();

    /** Seules les zones qui changent sont redessinées : la touche ou le doigt posé sur « Terminer » ou « Partager » ne perd rien. */
    function poser(zone, html) {
      const hote = d.querySelector(`[data-zone="${zone}"]`);
      if (!hote || hote.innerHTML === html || hote.dataset.dernier === html) return;
      const avait = document.activeElement instanceof HTMLElement && hote.contains(document.activeElement) ? document.activeElement.dataset.resultat || "balise" : "";
      hote.dataset.dernier = html;
      hote.innerHTML = html;
      if (avait) (hote.querySelector(`[data-resultat="${avait}"]`) || d.querySelector('[data-resultat="terminer"]'))?.focus({ preventScroll: true });
    }
    let confirmee = actuelle(log).syncStatus === "confirmed";
    /** F23 : le personnage, chargé après l'écran. Son bilan est pris une fois confirmé, puis gardé : la scène ne dépend plus d'une relecture. */
    let perso = null, etape = null, jouee = false;
    const personnage = () => { if (!perso && root.titanFlags?.enabled?.("screens.personnage", false) === true) void source(root.titanPersonnage).then((v) => { if (v && !perso && vivante()) { perso = v; redessinerPersonnage(actuelle(log)); } }); };
    /** F24 : le hameau, source facultative (js/app/shell.js : root.titanHameau, null tant que son drapeau est fermé). Sa vue répond à
        moment(séance, journal, compte), null ou { ligne, detail } plus ce qu'elle veut, et à montrer({ moment, compte, suite }). */
    let village = null, vie = null;
    const hameau = () => { if (!village) void source(root.titanHameau).then((v) => { if (v && !village && vivante()) { village = v; redessinerHameau(actuelle(log)); } }); };
    /** F25 : la trouvaille du jour et ce que le compagnon y gagne. Même règle. */
    let carnet = null, trouvee = null;
    const trouvailles = () => { if (!carnet) void source(root.titanTrouvailles).then((v) => { if (v && !carnet && vivante()) { carnet = v; redessinerTrouvaille(actuelle(log)); } }); };
    /** Une source et le chef d'orchestre, qui choisit la seule grande scène : l'un sans l'autre ne sert à rien. */
    const source = async (demander) => { const v = await demander?.(); return v && await module_("TitanGrandeScene", "/js/core/grande-scene.js?v=1").then(() => v, () => null); };
    /** Rien ne se dit avant la réponse du serveur ; ce qui est dit reste, sauf si la séance est refusée ou supprimée. */
    function redessinerHameau(l) {
      if (!village) return;
      const logs = root.state?.history || [], local = visiteur(compte), la = P().activeLogs(logs).some((x) => idOf(x) === idOf(l));
      if (!la || (!local && l.syncStatus === "error")) vie = null;
      else if (!vie && (local || l.syncStatus === "confirmed")) vie = village.moment(l, logs, compte) || null;
      poser("hameau", vie ? `<div class="rangees">${u.rangee({ visuel: u.icone("home"), titre: vie.ligne, detail: vie.detail || "", attrs: { "data-moment": "hameau" } })}</div>` : "");
    }
    function redessinerTrouvaille(l) {
      if (!carnet) return;
      const logs = root.state?.history || [], local = visiteur(compte), la = P().activeLogs(logs).some((x) => idOf(x) === idOf(l));
      if (!la || (!local && l.syncStatus === "error")) trouvee = null;
      else if (!trouvee && (local || l.syncStatus === "confirmed")) trouvee = carnet.moment(l, logs, compte);
      poser("trouvaille", trouvee ? `<div class="rangees">${carnet.momentHtml(trouvee)}</div>` : "");
    }
    function redessinerPersonnage(l) {
      if (!perso) return;
      if (l.syncStatus === "error" && !visiteur(compte)) { etape = null; return poser("personnage", ""); }
      const logs = root.state?.history || [], la = P().activeLogs(logs).some((x) => idOf(x) === idOf(l));
      // Supprimée pendant que l'écran est ouvert : elle n'a plus rien fait gagner.
      if (!la) etape = null;
      else if (!etape?.scene) {
        etape = perso.bilan(l, logs, compte);
        if (!etape.scene && !["attente", "incomplet"].includes(etape.genre)) perso.lireEtat(compte, logs);
      }
      poser("personnage", etape ? perso.blocHtml(etape, perso.apparence(compte)) : "");
    }
    function redessiner() {
      if (!vivante()) return void (d.open && d.close());
      // Le journal se relit : actives et archivées sont vides jusqu'à la réponse. La séance n'est pas supprimée : l'écran reste tel quel, et la réponse le redessine.
      if ((perso || village || carnet) && !root.state?.history?.length && !root.state?.archivedHistory?.length) return;
      const l = actuelle(log);
      if (!confirmee && l.syncStatus === "confirmed") { confirmee = true; root.TitanAdventure?.refresh?.({ force: true }); }
      allumer(l);
      const m = calculer();
      // Corrigée, supprimée ou refusée pendant que l'écran est ouvert : la réussite s'en va avec elle.
      if (d.dataset.reussite !== m.reussite) d.dataset.reussite = m.reussite;
      poser("mesure", htmlMesure(m));
      poser("phrase", htmlPhrase(m));
      poser("sommets", m.sommets);
      poser("suite", htmlSuite(m));
      personnage(); redessinerPersonnage(l);
      trouvailles(); redessinerTrouvaille(l);
      hameau(); redessinerHameau(l);
      if (confirmee) void demanderCoach();
    }
    /** La séance est chez le serveur : celle du coach, prévue ce jour-là, a peut-être été faite. Une lecture, puis une question. */
    let coach = null, envoiCoach = false;
    async function demanderCoach() {
      if (coach || !aUnCoach(compte)) return;
      coach = { taches: [], etat: "question" };
      try {
        await module_("TitanCoachMemoire", "/js/app/coach-memoire.js?v=1");
        coach.taches = (await (await module_("TitanCoachApres", "/js/app/coach-apres.js?v=1")).chercher(actuelle(log))).slice(0, 3);
      } catch { /* sans réponse, pas de question */ }
      if (vivante()) poser("coach", htmlCoach(coach));
    }
    async function relierCoach(bouton) {
      const tache = coach?.taches.find((x) => x.id === bouton.dataset.seanceCoach);
      if (!tache || envoiCoach) return;
      envoiCoach = true;
      bouton.setAttribute("aria-busy", "true");
      try { await root.TitanCoachApres.relier(tache, actuelle(log)); coach = { taches: [tache], etat: "faite", coach: tache.coach }; } catch { coach.etat = "panne"; }
      envoiCoach = false;
      if (vivante()) poser("coach", htmlCoach(coach));
      if (bouton.isConnected) bouton.removeAttribute("aria-busy");
    }
    /** Tout est réuni : l'appel de validation existant part tout seul. Le serveur garde le dernier mot. */
    function allumer(l) {
      const b = !gain && !envoi && !ratee && !remplacee() ? balise(l) : null;
      if (!b?.gagnee) return;
      const promesse = root.TitanAdventure.action("claim", { world: b.monde, chapter: b.numero }).then(() => {
        gain = { monde: b.monde, index: b.numero };
        root.TitanAnalytics?.track("campaign_progress", { world: b.monde, chapter: b.numero });
        void module_("TitanBalise", BALISE).then((v) => v.preparer(b.monde, b.numero), () => null);
      }, (erreur) => {
        // Allumée au même moment sur un autre appareil : rien à redire. Sinon, l'Aventure garde le bouton.
        if (erreur?.message === "ADVENTURE_CONFLICT") void root.TitanAdventure.refresh?.({ force: true });
        ratee = b;
      }).finally(() => { envoi = null; if (vivante()) redessiner(); });
      envoi = { balise: b, promesse };
    }

    const partir = () => u.quitter(() => location.assign("/aujourdhui"));
    async function feter(suite) {
      const vue = await module_("TitanBalise", BALISE).catch(() => null);
      if (!vivante()) return;
      if (!vue) return suite();
      fetee = true;
      vue.montrer({ ...gain, suite });
    }
    let finit = false;
    async function terminer(bouton) {
      if (finit) return;
      finit = true;
      const attend = () => vivante() && (envoiCoach || attendBalise());
      const attendBalise = () => !remplacee() && !gain && !ratee && navigator.onLine && (envoi || (!visiteur(compte) && !["error"].includes(actuelle(log).syncStatus) && baliseProche(actuelle(log)) && !actuelleComptee()));
      if (attend()) {
        bouton.setAttribute("aria-busy", "true");
        for (const debut = performance.now(); attend() && performance.now() - debut < ATTENTE_MS;) await new Promise((suite) => setTimeout(suite, 60));
        bouton.removeAttribute("aria-busy");
      }
      finit = false;
      if (!vivante()) return;
      // F23 : une seule grande scène par séance, celle que choisit js/core/grande-scene.js ; le reste est déjà dit, une ligne chacun, sur cet écran.
      if (fetee || jouee) return partir();
      const allumee = gain && !remplacee() ? gain : null, etapeFetee = etape?.scene || null;
      const { grande } = root.TitanGrandeScene ? root.TitanGrandeScene.choisir({ sommet: allumee, personnage: etapeFetee, trouvaille: trouvee, hameau: vie }) : { grande: allumee && { quoi: "sommet" } };
      if (grande?.quoi === "sommet") return feter(partir);
      jouee = Boolean(grande);
      if (grande?.quoi === "personnage") return void perso.montrer({ scene: etapeFetee, compte, suite: partir });
      if (grande?.quoi === "trouvaille") return void carnet.montrer({ moment: trouvee, compte, suite: partir });
      if (grande?.quoi === "hameau") return void village.montrer({ moment: vie, compte, suite: partir });
      partir();
    }
    /** Le serveur a déjà dit ce que cette séance change à la balise. */
    const actuelleComptee = () => { const b = balise(actuelle(log)); return Boolean(b && !b.gagnee); };

    function corriger() {
      const l = actuelle(log), envoi_ = envoiDe(l);
      if (!envoi_) return;
      try { sessionStorage.setItem("titan_duplicate_session", JSON.stringify({ ownerId: compte, log: { ...envoi_.payload, id: idOf(l), client_event_id: idOf(l) }, routine: null, replaces: envoi_.key })); } catch { return; }
      u.quitter(() => location.assign("/training"));
    }

    const rendreFocus = () => { if (vivante() && [document.body, d].includes(/** @type {any} */ (document.activeElement))) d.querySelector('[data-resultat="partager"]')?.focus({ preventScroll: true }); };
    function image() {
      const l = actuelle(log);
      void root.TitanStory.open({ kind: "session", input: root.TitanStory.sessionInput(l) }, { isCurrent: vivante, route: root.TitanStory.routeOf(l) })
        .then((f) => { if (f?.open) f.addEventListener("close", rendreFocus, { once: true }); else rendreFocus(); });
    }
    function amis() {
      const l = actuelle(log), r = records(l).find((x) => !x.first && x.previous);
      root.TitanShare.open({ ...root.TitanShare.preparer(l, r), sport: l.sport, logId: l.syncStatus === "confirmed" ? l.id : null }).then(rendreFocus);
    }
    function partager() {
      if (!parAmis()) return image();
      if (!parImage()) return amis();
      choisirPartage({ image: () => { if (vivante()) image(); }, amis: () => { if (vivante()) amis(); }, surFermeture: () => setTimeout(rendreFocus, 0) });
    }

    d.addEventListener("click", (e) => {
      if (!vivante()) return void (d.open && d.close());
      // L'écran s'ouvre sous le doigt qui vient d'enregistrer : le second appui d'un double appui n'est pas un choix fait ici.
      if (e.detail > 1 && performance.now() - ouverteA < 700) return e.preventDefault();
      const cible = /** @type {Element} */ (e.target).closest("[data-resultat]"), quoi = cible?.getAttribute("data-resultat");
      if (quoi === "terminer") void terminer(cible);
      else if (quoi === "partager") partager();
      else if (quoi === "corriger") corriger();
      else if (quoi === "balise") void feter(() => {});
      else if (quoi === "coach-oui") void relierCoach(cible);
      else if (quoi === "coach-non" && !envoiCoach) poser("coach", "");
    });
    const fermer = () => { if (d.open) d.close(); };
    const ecoutes = [["titan:history-updated", redessiner], ["titan:adventure-updated", redessiner], ["titan:atlas-updated", redessiner], ["titan:flags-updated", redessiner], ["online", redessiner], ["offline", redessiner], ["titan:account-changing", fermer], ["titan:account-changed", fermer]];
    for (const [nom, f] of ecoutes) root.addEventListener(nom, f);
    d.addEventListener("close", () => {
      for (const [nom, f] of ecoutes) root.removeEventListener(nom, f);
      d.remove();
      // La page se redessine derrière : si l'élément qui avait le focus a disparu, le titre de la page le reçoit.
      setTimeout(() => { if (document.activeElement === document.body && !document.querySelector("dialog[open]")) document.querySelector("[data-pick-title]")?.focus({ preventScroll: true }); }, 0);
    });

    const battu = recordBattu(actuelle(log));
    if (battu) root.TitanAnalytics?.track("record_unlocked", { kind: battu.kind, family: S().familyOf(log.sport) });
    allumer(actuelle(log));
    personnage(); trouvailles(); hameau();
    void preparer().then((ok) => { if (ok && vivante()) redessiner(); });
    if (atlasOuvert()) void atlas().then(() => root.TitanAtlasEtat.relire()).then(() => { if (vivante()) redessiner(); }, () => null);
    if (confirmee) void demanderCoach();
    return d;
  }

  Object.assign(root.TitanMoment, { open, preparer });
})(typeof window === "undefined" ? globalThis : window);
