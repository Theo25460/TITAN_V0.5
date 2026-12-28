/* TITAN · Une partie de l'Atlas sur un appareil (mission N5) : ce qui est confirmé, ce qui attend de partir, et ce que l'écran en montre.
   Sans interface et sans réseau : le site et l'application s'en servent tous les deux (copie dans mobile/src/core/web/).

   Une partie : { base, file, actes }
   - base : ce que le serveur a confirmé, ou la vérité de l'appareil pour une personne sans compte. { etat, ouvert, livre, journal },
     où « ouvert » est le jour où la personne a ouvert l'Atlas ; et « passage » (N6), ce qui vient de l'ancienne Aventure : un relevé, null s'il n'y
     avait rien, absent tant que la question n'a pas été posée ;
   - file : les actions jouées ici et pas encore confirmées, dans l'ordre : [{ id, action, le }] ;
   - actes : sans compte seulement, tout ce qui a été joué, pour le rejouer à la création du compte.
   Une action s'affiche tout de suite. Si le serveur la refuse, elle disparaît, et ses conséquences avec elle : l'Élan revient de lui-même. */
(function (root) {
  "use strict";
  const A = () => root.TitanAtlas || (typeof require !== "undefined" ? require("./atlas-moteur.js") : null);
  const Passage = () => root.TitanAtlasPassage || (typeof require !== "undefined" ? require("./atlas-passage.js") : null);
  const JOURNAL_MAX = 400;

  /** Sans compte : une partie neuve, avec l'Élan des jours déjà actifs et ce que l'ancienne Aventure de l'appareil avait allumé. */
  function naitre(pack, seances, { aujourdhui, ancienne = null, jour }) {
    const base = Passage().passer(pack, { etat: A().nouveau(pack), ouvert: aujourdhui, livre: {}, journal: [] }, ancienne, { le: aujourdhui, jour });
    return { base: crediter(base, seances, aujourdhui).base, file: [], actes: [] };
  }
  const valeurs = (base, seances, aujourdhui) => A().cibles(A().semaines(seances, { ouvert: base.ouvert, aujourdhui }), base.ouvert);
  /** Sans compte : les comptes d'Élan mis d'accord avec les séances de l'appareil. */
  function crediter(base, seances, aujourdhui) {
    const r = A().solder(base.livre, valeurs(base, seances, aujourdhui), base.etat.elan, aujourdhui), gain = r.elan - base.etat.elan;
    return { base: r.mouvements.length ? { ...base, livre: r.livre, etat: { ...base.etat, elan: r.elan } } : base, gain };
  }
  /** Ce qu'une séance ajoute. Null tant que la base ne l'a pas comptée, ou si elle n'ajoute rien (un jour déjà actif, une semaine pleine).
      Une séance : { id, jour, minutes, cree }. */
  function gain(base, seances, id, aujourdhui) {
    const x = seances.find((l) => l.id === id);
    if (!x) return null;
    // Une séance ne change qu'une ligne du livre : sa semaine, ou l'accueil si elle date d'avant l'ouverture.
    const ligne = x.jour < base.ouvert ? A().semaineAccueil(base.ouvert) : A().lundi(x.jour);
    const avec = valeurs(base, seances, aujourdhui)[ligne] || 0, n = avec - (valeurs(base, seances.filter((l) => l !== x), aujourdhui)[ligne] || 0);
    return n > 0 && (base.livre[ligne] || 0) >= avec ? n : null;
  }
  /** Un état que cet écran sait montrer : sa région est connue ici, et la partie y est. */
  const lisible = (etat) => Boolean(etat && typeof etat === "object" && etat.regions?.[etat.region] && paquet(etat));
  /** La réponse du serveur devient la base ; null si elle n'est pas lisible. « hameau » (F24) : ce serveur sait garder le village arrangé. */
  function lireServeur(vue) {
    if (!lisible(vue?.state)) return null;
    return { etat: vue.state, ouvert: String(vue.opened || ""), livre: vue.weeks || {}, journal: Array.isArray(vue.journal) ? vue.journal : [], ...(vue.passage === undefined ? {} : { passage: vue.passage }), ...(vue.hameau === true ? { hameau: true } : {}) };
  }

  const paquet = (etat) => A().paquets[A().nomRegion(etat.region)];
  /** Une ligne de la chronique. Elle garde sa région : une autre région, ou une seconde lecture, s'écrit à côté. */
  const ligneDe = (r, le) => ({ ...r.note, region: r.etat.region, le, n: -r.cout });
  /** L'état affiché : la base, puis chaque action en attente. Une action devenue impossible est écartée et rendue dans « perdues ». */
  function projeter({ base, file }) {
    let etat = base.etat;
    const pack = paquet(etat), notes = [], gardees = [], perdues = [];
    for (const x of file) {
      if (x.action.v === "passage") { etat = Passage().poser(pack, etat, Passage().relu(x.action)); gardees.push(x); continue; }
      try {
        const r = A().agir(pack, etat, x.action);
        etat = r.etat;
        gardees.push(x);
        if (r.note) notes.unshift({ ...ligneDe(r, x.le), attend: true });
      } catch (e) { perdues.push({ ...x, code: e.code || "ATLAS_INCONNU" }); }
    }
    return { pack, etat, journal: [...notes, ...base.journal], gardees, perdues };
  }
  /** Joue une action. Avec un compte, elle attend son tour ; sans compte, elle entre tout de suite dans la base. Lève l'erreur du moteur. */
  function jouer(partie, action, { id, le, compte }) {
    const vu = projeter(partie), r = A().agir(vu.pack, vu.etat, action);
    if (compte) return { partie: { ...partie, file: [...vu.gardees, { id, action, le }] }, evenements: r.evenements, cout: r.cout };
    const journal = r.note ? [ligneDe(r, le), ...partie.base.journal].slice(0, JOURNAL_MAX) : partie.base.journal;
    return { partie: { ...partie, base: { ...partie.base, etat: r.etat, journal }, actes: [...(partie.actes || []), { id, action, le }] }, evenements: r.evenements, cout: r.cout };
  }
  /** Le compte vient d'être créé sur cet appareil : ce que le visiteur a joué part au serveur, si l'Atlas du compte n'a encore rien reçu.
      Les balises de son ancienne Aventure partent d'abord : ses gestes en dépendent. Le compte prend le meilleur des deux. */
  function reprendre(base, visiteur, { id = root.crypto?.randomUUID?.() } = {}) {
    if (base.journal.length || !visiteur) return { base, file: [], actes: [] };
    const passage = visiteur.base?.passage, action = passage ? Passage().envoi(passage, base.passage) : null;
    return { base, file: [...(action ? [{ id, action, le: passage.le }] : []), ...(visiteur.actes || [])], actes: [] };
  }

  /** « garder » : réseau coupé ou serveur occupé, l'action attend. « jeter » : le serveur a répondu non, elle ne passera jamais. */
  function verdict(erreur) {
    const m = String(erreur?.message || erreur || "");
    if (/^ATLAS_|EVENT_CONTENT_CONFLICT/.test(m)) return "jeter";
    if (/FEATURE_DISABLED/.test(m) || erreur?.code === "PGRST202") return "ferme";
    return "garder";
  }

  /* ------------------------------------------------------------------ ce que la carte montre */
  /** Les pièces à poser sur la nuit, dans l'ordre : le lieu en couleurs, puis le lieu relevé, dans la manière choisie. */
  function pieces(pack, etat) {
    const P = pack.carte.places, bas = [], haut = [];
    for (const lieu of Object.keys(pack.lieux)) {
      const e = A().etatDuLieu(pack, etat, lieu);
      if (e === "inconnu") continue;
      if (P[lieu]) bas.push(lieu);
      if (e !== "releve" || !P[`${lieu}-r`]) continue;
      const o = Object.keys(pack.ouvrages).find((k) => pack.ouvrages[k].lieu === lieu && pack.ouvrages[k].choix), maniere = o && A().faits(pack, etat)[`ouvrage.${o}`];
      haut.push(maniere && P[`${lieu}-${maniere}`] ? `${lieu}-${maniere}` : `${lieu}-r`);
    }
    return [...bas, ...haut];
  }
  /** Ce que les choix payants ont laissé, sur la carte et dans la phrase de leur lieu : [{ id, lieu, lueurs }]. */
  const marques = (pack, etat) => Object.entries(pack.carte.marques || {}).filter(([, m]) => A().si(pack, etat, m.si)).map(([id, m]) => ({ id, lieu: m.lieu, lueurs: m.lueurs }));
  const trace = (pack, id) => pack.carte.traces[id] || id.split("~").map((l) => pack.carte.lieux[l]);
  /** Le trait d'un chemin : chaque virage est arrondi, à quelques pixels près du sentier. */
  function trait(points, rayon = 26) {
    const vers = (de, a) => { const l = Math.hypot(a[0] - de[0], a[1] - de[1]), k = l ? Math.min(rayon, l / 2) / l : 0; return [0, 1].map((i) => Math.round((de[i] + (a[i] - de[i]) * k) * 10) / 10).join(" "); };
    return `M${points[0].join(" ")}${points.slice(1, -1).map((p, i) => `L${vers(p, points[i])}Q${p.join(" ")} ${vers(p, points[i + 2])}`).join("")}L${points.at(-1).join(" ")}`;
  }
  /** Les traits d'un chemin : à pied, puis en barque sur l'eau, puis à pied. */
  function traits(pack, id, points) {
    const [i, j] = pack.carte.eau?.[id] || [0, 0], fin = points.length - 1;
    if (!j) return [{ d: trait(points), eau: false }];
    return [[0, i, false], [i, j, true], [j, fin, false]].filter(([a, b]) => b > a).map(([a, b, eau]) => ({ d: trait(points.slice(a, b + 1)), eau }));
  }
  /** Les chemins dessinés : « fait » (ouvert), « suite » (possible d'ici), « ferme » (d'ici, mais bloqué). */
  function chemins(pack, etat) {
    const f = A().faits(pack, etat), out = Object.keys(f).filter((k) => k.startsWith("chemin.")).map((k) => ({ id: k.slice(7), etat: "fait" }));
    for (const s of A().sorties(pack, etat)) if (!s.ouvert) out.push({ id: s.id, etat: s.ok ? "suite" : "ferme" });
    return out.map((c) => { const points = trace(pack, c.id); return { ...c, points, traits: traits(pack, c.id, points) }; });
  }
  /** Les lieux dessinés, et ce qu'un toucher y fait. */
  function points(pack, etat) {
    const r = A().ici(pack, etat), d = new Map(A().sorties(pack, etat).map((s) => [s.vers, s])), rel = new Set(A().relais(pack, etat));
    const longuevue = etat.talisman === "longuevue", boussole = etat.talisman === "boussole" ? prochaineBalise(pack, etat) : "";
    const out = [];
    for (const lieu of Object.keys(pack.lieux)) {
      const vu = A().vrai(pack, etat, `vu.${lieu}`), s = d.get(lieu), ici = r.lieu === lieu;
      if (!vu && !s && boussole !== lieu) continue;
      out.push({
        lieu, xy: pack.carte.lieux[lieu], vu, ici, chemin: s?.id || "", cout: s ? s.cout : 0, relais: !ici && !(s && s.ok) && rel.has(lieu),
        etat: ici ? "ici" : s ? (s.ok ? (vu ? "ouvert" : "suite") : "ferme") : rel.has(lieu) ? "relais" : vu ? "vu" : "boussole",
        histoire: longuevue && !ici && A().scenesDe(pack, etat, lieu).length > 0, boussole: boussole === lieu, balise: A().vrai(pack, etat, `balise.${lieu}`),
      });
    }
    // Repérage, rang 2 : les lieux inconnus à deux chemins, par leur nature seulement.
    if (A().vrai(pack, etat, "savoir.reperage.2")) {
      const la = new Set(out.map((q) => q.lieu));
      for (const c of Object.values(pack.chemins)) for (const [pres, loin] of [[c.a, c.b], [c.b, c.a]]) if (d.has(pres) && !la.has(loin) && !c.cache) {
        la.add(loin);
        out.push({ lieu: loin, xy: pack.carte.lieux[loin], vu: false, ici: false, chemin: "", cout: 0, relais: false, etat: "loin", histoire: false, boussole: false, balise: false });
      }
    }
    return out;
  }
  /** La balise éteinte la plus proche, à vol d'oiseau. */
  function prochaineBalise(pack, etat) {
    const L = pack.carte.lieux, ici = L[A().ici(pack, etat).lieu];
    return Object.keys(pack.lieux).filter((l) => pack.lieux[l].balise && !A().vrai(pack, etat, `balise.${l}`) && L[l] !== ici)
      .sort((x, y) => Math.hypot(L[x][0] - ici[0], L[x][1] - ici[1]) - Math.hypot(L[y][0] - ici[0], L[y][1] - ici[1]))[0] || "";
  }

  /* ------------------------------------------------------------------ ce qu'il y a à faire ici */
  /** Les actions du lieu, la plus importante d'abord. « ok » : permise ; « riche » : l'Élan suffit ; « raison » : le premier motif de refus. */
  function choses(pack, etat) {
    const g = A().gestes(pack, etat), lieu = A().ici(pack, etat).lieu, out = [];
    const ligne = (k, x) => out.push({ k, ok: true, raison: null, ...x, riche: etat.elan >= (x.cout || 0) });
    for (const id of g.scenes) ligne("scene", { id, qui: pack.scenes[id].qui, cout: 0 });
    // Un chantier dont quelqu'un parle ici se décide en lui parlant.
    const parles = new Set(g.scenes.flatMap((id) => Object.values(pack.scenes[id].reponses).filter((r) => r.construire).map((r) => r.construire[0])));
    if (g.epreuve && !g.epreuve.issue) ligne("epreuve", { id: g.epreuve.id, cout: g.epreuve.cout });
    const chantiers = g.ouvrages.filter((o) => (!o.fait || o.refaire) && !parles.has(o.id)).map((o) => ({ id: o.id, cout: o.cout, choix: o.choix, refaire: !!o.fait, ok: o.ok, raison: o.raisons[0] || null }));
    const balise = g.balise && !g.balise.allumee ? { cout: g.balise.cout, ok: g.balise.ok, raison: g.balise.raisons[0] || null } : null;
    for (const o of chantiers) if (!o.refaire && o.ok) ligne("ouvrage", o);
    if (balise) ligne("balise", balise);
    for (const o of chantiers) if (o.refaire || !o.ok) ligne("ouvrage", o);
    if (g.libre && !g.libre.fait) ligne("libre", { cout: g.libre.cout, choix: g.libre.choix });
    if (g.raccourcis.length) ligne("raccourci", { cout: pack.couts.raccourci, choix: g.raccourcis });
    if (A().etatDuLieu(pack, etat, lieu) === "releve") ligne("serment", { id: A().faits(pack, etat)[`serment.${lieu}`] || "", cout: 0 });
    // Ce qui est possible passe devant ce qui attend encore quelque chose ; l'ordre ne change pas à l'intérieur de chaque groupe.
    return [...out.filter((x) => x.ok), ...out.filter((x) => !x.ok)];
  }
  /** Où l'Élan peut servir, d'ici : une épreuve, un chantier, une balise, un chemin. Null si rien n'est à portée. */
  function idee(pack, etat) {
    const x = choses(pack, etat).find((c) => c.ok && c.riche && c.cout > 0 && ["epreuve", "ouvrage", "balise"].includes(c.k));
    if (x) return { k: x.k, id: x.id || "" };
    return A().sorties(pack, etat).some((s) => s.ok && !s.ouvert && s.cout <= etat.elan) ? { k: "chemin", id: "" } : null;
  }
  /** Le bivouac : proposé les jours sans séance. « d'abord » : les sept derniers jours ont été chargés, il passe avant le reste. */
  function halte(seances, aujourdhui) {
    const jours = new Map();
    for (const x of seances) jours.set(x.jour, (jours.get(x.jour) || 0) + (Number(x.minutes) || 0));
    const actif = (j) => (jours.get(j) || 0) >= A().ACTIF_MINUTES, n = Math.floor(Date.parse(`${aujourdhui}T00:00:00Z`) / 864e5);
    if (actif(aujourdhui)) return null;
    let charge = 0;
    for (let i = 1; i <= 7; i++) if (actif(new Date((n - i) * 864e5).toISOString().slice(0, 10))) charge++;
    return { scene: (n % 7) + 1, dabord: charge >= 5 };
  }
  /** Les jours actifs de cette semaine, et ce que donnera le prochain. Ce que la semaine a déjà donné n'est pas promis deux fois. */
  function semaine(base, seances, aujourdhui) {
    const lundi = A().lundi(aujourdhui), jours = A().semaines(seances, { ouvert: base.ouvert, aujourdhui })[lundi] || [], n = jours.length;
    const avant = A().elanDe(jours.filter((j) => j < base.ouvert).length), acquis = Math.max(A().elanDe(n) - avant, base.livre[lundi] || 0);
    return { jours: Math.min(n, A().SEMAINE.length), prochain: Math.max(0, A().elanDe(n + 1) - avant - acquis) };
  }

  /* ------------------------------------------------------------------ la chronique, en mots */
  /** Une ligne de la chronique. t(clé, valeurs) lit les textes de l'Atlas, dans la langue de l'écran. */
  function dire(pack, note, t) {
    if (note.t === "vu" || note.t === "balise" || note.t === "serment") return t(`journal.${note.t}`, { lieu: t(`lieu.${note.lieu}`) });
    if (note.t === "ouvrage") return t(`ouvrageFait.${note.id}`) + (note.choix ? ` : ${bas(t(`maniere.${note.id}-${note.choix}`))}` : "");
    if (note.t === "scene") return t("journal.scene", { titre: t(`scene.${note.id}.titre`), reponse: t(`scene.${note.id}.${note.choix}`) });
    if (note.t === "epreuve") return t(`journal.${note.issue}`, { epreuve: t(`epreuve.${pack.lieux[note.lieu].epreuve}`) });
    if (note.t === "libre") return t("journal.libre", { libre: t(`libre.${note.id}`), lieu: t(`lieu.${note.lieu}`) });
    if (note.t === "savoir") return t("journal.savoir", { savoir: t(`savoir.${note.id}`) });
    return note.t === "raccourci" ? t("journal.raccourci") : "";
  }
  const bas = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  /** Les clés des phrases d'un lieu : ce qu'il est ou ce qu'il est devenu, dans la manière choisie, puis ce que les choix y ont laissé. */
  const decrire = (pack, etat, lieu) => [visage(pack, etat, lieu), ...marques(pack, etat).filter((m) => m.lieu === lieu).map((m) => `marque.${m.id}`), ...(lieu === pack.porte && bientot(pack, etat) ? ["carte.bientot"] : [])];
  function visage(pack, etat, lieu) {
    if (!pack.lieux[lieu].releve?.length || A().etatDuLieu(pack, etat, lieu) !== "releve") return `vue.${lieu}`;
    const o = Object.keys(pack.ouvrages).find((k) => pack.ouvrages[k].lieu === lieu && pack.ouvrages[k].choix && A().vrai(pack, etat, `ouvrage.${k}`));
    return o ? `refait.${lieu}-${A().faits(pack, etat)[`ouvrage.${o}`]}` : `refait.${lieu}`;
  }
  /** Ce que fait un geste de l'épreuve, avant de le jouer : { pas, confiance, souffle }, en plus ou en moins. */
  function effets(ep, e, geste) {
    const n = A().epreuveTour(ep, e, geste);
    return { pas: n.pas - e.pas, confiance: n.confiance - e.confiance, souffle: n.souffle - e.souffle };
  }
  /** Pourquoi c'est fermé, en une phrase. « raison » : une condition du paquet qui n'est pas remplie. */
  function pourquoi(pack, etat, raison, t) {
    if (!raison) return "";
    const m = A().motif(pack, etat, raison);
    return t(`ferme.${m.cle}`, m.n ? { n: m.n, count: m.n } : undefined);
  }

  /** Ce qu'il faut pour gagner, au premier tour ; puis, quand la confiance est là, les pas qui manquent encore pour être reconnu. */
  function consigne(ep, duel, t) {
    if (!duel.tour) return t("duel.regle", { pas: ep.pas, appui: ep.appui });
    const n = ep.appui - duel.pas;
    return duel.confiance >= ep.confiance && n > 0 ? t("duel.presque", { n, count: n }) : "";
  }
  /* ------------------------------------------------------------------ ce qui vient de l'ancienne Aventure (N6) */
  /** Les régions, dans l'ordre du voyage. Une région publiée a son paquet ; les autres disent « bientôt ». */
  const REGIONS = Object.freeze(["aube", "marees", "obsidienne", "aurores", "cime"]);
  const publiee = (region) => Object.hasOwn(A().paquets, region);
  /** La porte est ouverte, et la région de derrière n'est pas encore là. */
  function bientot(pack, etat) {
    const suite = REGIONS[REGIONS.indexOf(pack.id) + 1];
    return Boolean(suite) && !publiee(suite) && A().vrai(pack, etat, `balise.${pack.porte}`);
  }
  const repris = (pack, etat, fait) => A().faits(pack, etat)[fait] === Passage().ANCIEN;
  /** Les répliques écrites pour quelqu'un qui arrive, et ce qu'elles deviennent pour un ancien joueur. */
  const ANCIENNES = { "debut.commencerSuite": ["balise.hameau", "ancien.debut"], "pont.l1": ["ouvrage.pont", "ancien.pont"] };
  function parole(pack, etat, scene, cle) {
    const [fait, autre] = ANCIENNES[`${scene}.${cle}`] || [];
    return fait && repris(pack, etat, fait) ? autre : `scene.${scene}.${cle}`;
  }
  /** Arriver ici ouvre l'histoire du lieu : la première fois, et pour un lieu repris dont personne n'a encore parlé. */
  const aRaconter = (pack, etat, lieu) => !A().vrai(pack, etat, `vu.${lieu}`) || repris(pack, etat, `vu.${lieu}`);
  /** Les anciens mondes d'un passage qui ont au moins une balise, dans l'ordre du voyage. */
  function mondes(passage) {
    const de = Passage().REGIONS;
    return Object.entries(passage?.mondes || {}).filter(([id, m]) => Object.hasOwn(de, id) && m.n > 0)
      .map(([monde, m]) => ({ monde, region: de[monde], n: m.n, dates: m.dates || [] })).sort((x, y) => REGIONS.indexOf(x.region) - REGIONS.indexOf(y.region));
  }
  /** L'écran de passage : un titre, deux phrases (ce qui est gardé, ce qui est nouveau), et les nombres à montrer. region : celle de la carte. */
  function gardes(passage, region) {
    const tous = mondes(passage), total = tous.reduce((n, m) => n + m.n, 0), ici = tous.find((m) => m.region === region)?.n || 0, compte = { n: total, count: total };
    const chapitres = Object.values(passage.mondes || {}).filter((m) => m.commence).length, garde = total ? "balises" : chapitres ? "chapitre" : "recits";
    return {
      titre: ici ? { cle: "passage.brulent", valeurs: compte } : { cle: "passage.suit" },
      phrases: [{ cle: `passage.${garde}`, valeurs: compte }, { cle: "passage.neuf" }],
      ici, total, elan: passage.elan || 0, chapitres, ailleurs: tous.filter((m) => m.region !== region).map(({ region: r, n }) => ({ region: r, n, dit: { cle: publiee(r) ? "monde.gardees" : "passage.bientot", valeurs: { n, count: n } } })),
    };
  }
  /** La vallée de l'écran de passage : où poser l'image pour que chaque balise, son halo et tout le chemin parcouru se voient en entier. l et h :
      la place, en pixels. L'image la remplit tant que rien n'en sort. */
  function cadrer(pack, etat, feux, { l, h }) {
    const [L, H] = pack.carte.taille, MARGE = 28, MAX = 0.5; // un halo fait 22 px
    const vus = [...(feux.length ? feux : [pack.depart]).map((f) => pack.carte.lieux[f]), ...chemins(pack, etat).filter((c) => c.etat === "fait").flatMap((c) => c.points)];
    const axe = (k) => { const v = vus.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; }, [x0, x1] = axe(0), [y0, y1] = axe(1);
    const bord = Math.max(MARGE, Math.min(h * 0.12, 60)); // en haut et en bas, l'image s'efface : rien d'allumé ne s'y pose
    const z = Math.min(MAX, (l - 2 * MARGE) / (x1 - x0), (h - 2 * bord) / (y1 - y0));
    const caler = (taille, vue, marge, a, b) => Math.max(marge - a, Math.min(vue - marge - b, taille <= vue ? (vue - taille) / 2 : Math.min(0, Math.max(vue - taille, (vue - a - b) / 2))));
    return { z, x: caler(L * z, l, MARGE, x0 * z, x1 * z), y: caler(H * z, h, bord, y0 * z, y1 * z) };
  }
  /** « Avant l'Atlas », dans l'Histoire : les mondes et leurs balises, les fins des histoires, et les scènes d'un lieu déjà franchi. Null s'il n'y a rien. */
  function avant(pack, etat, passage) {
    const la = mondes(passage), regions = Passage().REGIONS;
    const fins = [...(passage?.gardiens || []).map((g) => ({ issue: g.issue, region: regions[g.monde] || "", le: g.le })), ...(passage?.quetes || []).map((q) => ({ issue: q.issue, region: "", le: q.le }))].sort((x, y) => String(x.le).localeCompare(String(y.le)));
    const scenes = Object.keys(pack.scenes).filter((id) => !A().vrai(pack, etat, `scene.${id}`) && (pack.scenes[id].si || []).some((c) => c.startsWith("!epreuve.") && repris(pack, etat, c.slice(1))));
    return la.length || fins.length || scenes.length ? { mondes: la, fins, scenes } : null;
  }

  const api = { REGIONS, publiee, bientot, parole, aRaconter, gardes, cadrer, avant, JOURNAL_MAX, naitre, crediter, gain, lisible, lireServeur, projeter, jouer, reprendre, verdict, pieces, marques, chemins, points, prochaineBalise, choses, idee, halte, semaine, dire, decrire, effets, consigne, pourquoi };
  root.TitanAtlasPartie = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
