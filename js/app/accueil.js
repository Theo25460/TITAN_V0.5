/* TITAN · L'Accueil (HUMAN DESIGN III, lot L4 : ACC-01 à ACC-16, ACC-21 ; mission F39). De haut en bas : la semaine en un chiffre et ses
   sept jours ; une seule proposition pour aujourd'hui ; la dernière séance, racontée avec sa carte ou son dessin (js/app/publication.js) ;
   un objectif ; la mission de l'aventure ; les séances d'avant ; un ami. Sur un ordinateur, la semaine traverse l'écran et la crête s'ajoute.
   js/core/accueil.js choisit ce qui se montre ; ce fichier le lit, l'écrit, et ne redessine que la partie qui change. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, texte } = UI;
  const T = (cle, v) => texte(`accueil.${cle}`, v);
  const F = () => root.TitanFormat, P = () => root.TitanProgress, D = () => root.TitanData, A = () => root.TitanAccueil, K = () => root.TitanFiche, SP = () => root.TitanSports, N = () => root.TitanNouvelle, Y = () => root.TitanPublication, Q = () => root.TitanProchaine;
  const majuscule = (s) => s.charAt(0).toLocaleUpperCase("fr-FR") + s.slice(1);
  const COURT = 10;

  /* ---------- Écrire : chaque partie reçoit ce qu'elle montre et rend du HTML ---------- */
  const visuel = (id) => UI.sport({ icone: SP().iconOf(id), famille: SP().familyOf(id) });
  const V = () => root.TitanPrevoir;
  /** Ce qui se touche sur l'Accueil, hors des liens. */
  const GESTES = ["relire", "cadence", "ecarter", "reunir", "bravo", "refaire", "demarrer", "deja", "quand", "combien", "suite", "calendrier", "changer"].map((nom) => `[data-${nom}]`).join(", ");

  /** Le grand chiffre et le temps de la semaine. Toucher le chiffre règle les jours visés. */
  function teteHtml(t, habitude, { premier = false } = {}) {
    const dire = t.jours ? (t.cible && t.jours <= t.cible ? T("sur", { jours: T("jours", { n: t.jours }), de: t.cible }) : T("jours", { n: t.jours })) : "";
    const dedans = t.etat === "jours" ? UI.chiffre({ valeur: t.jours, unite: dire, taille: "grand" }) : t.etat === "cible" ? `<span class="t-section">${ecrire(T("objectif", { n: t.cible }))}</span>` : t.etat === "pause" ? `<span class="t-section">${ecrire(T("pause"))}</span>` : "";
    if (!dedans) return "";
    return `<div class="ac-chiffres"><button type="button" class="ac-jours" data-cadence aria-haspopup="dialog">${dedans}<span class="hors-ecran">, ${esc(T("regler"))}</span></button>${premier ? `<h2 class="t-section ac-premier">${ecrire(T("premier"))}</h2>` : t.minutes ? `<a class="ac-temps" href="/stats" aria-label="${esc(T("temps", { duree: F().duration(t.minutes) }))}"><strong class="t-section">${ecrire(F().duration(t.minutes))}</strong><span class="t-secondaire">${ecrire(T("cetteSemaine"))}</span></a>` : ""}</div>${habitude ? `<p class="t-secondaire ac-habitude">${ecrire(T("habitude", { duree: F().duration(habitude.minutes) }))}</p>` : ""}`;
  }

  /** La crête : vingt-six semaines, sur un ordinateur. Elle ouvre les Statistiques. Au téléphone, le temps de la semaine y mène. */
  function creteHtml(sommets, { vide = false, reperes = [], pousse = false } = {}) {
    if (vide) return "";
    const dessin = UI.crete({ nom: "", minutes: sommets.map((s) => s.minutes), reperes, pousse, seul: true });
    return `<a class="ac-crete" href="/stats" aria-label="${esc(T("crete", { n: sommets.length }))}">${dessin}</a>`;
  }

  /** Les séances d'un coach qui n'ont pas de ligne au planning (js/app/coach-memoire.js) : le jour, puis ses séances. */
  const duCoach = (semaine) => root.TitanCoachMemoire?.placer(D()?.owner?.(), semaine.jours).seules || new Map();
  const acceptees = (coach, jour) => (coach.get(jour) || []).filter((s) => s.etat === "accepted");
  /** Les sept jours, chacun vers le Planning. Une séance manquée ne se montre pas ici : la case reste vide. */
  function joursHtml(semaine, coach = new Map(), { large = false } = {}) {
    const jours = semaine.jours.map((j) => {
      const d = new Date(`${j.jour}T12:00:00`), faite = j.faites[j.faites.length - 1], prevue = j.prevues.find((p) => ["avenir", "aujourdhui"].includes(p.etat)) || acceptees(coach, j.jour)[0], sport = faite?.log.sport || prevue?.sport || "";
      return { nom: d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric" }), lettre: d.toLocaleDateString("fr-FR", { weekday: "narrow" }).toUpperCase(), numero: d.getDate(), aujourdhui: j.aujourdhui, etat: faite ? "fait" : prevue ? "prevu" : "",
        sport: sport ? SP().iconOf(sport) : "", famille: sport ? SP().familyOf(sport) : "", detail: sport ? SP().label(sport) : "", href: "/prevoir",
        mesure: !large || !sport ? "" : faite ? K().mesure(faite.log).valeur : V().mesure(prevue) };
    });
    return large ? bandeHtml(jours) : UI.semaine({ jours });
  }

  /** La semaine d'un bord à l'autre d'un ordinateur : le signe du sport et sa mesure. Un lecteur d'écran entend le sport en toutes lettres. */
  const bandeHtml = (jours) => `<ol class="jours ac-bande" aria-label="${esc(texte("semaine.nom"))}">${jours.map((j) => {
    const dit = `${j.nom}${j.aujourdhui ? `, ${texte("semaine.aujourdhui")}` : ""}, ${j.etat ? `${texte(`semaine.${j.etat}`)} : ${j.detail}` : texte("semaine.repos")}`;
    return `<li${j.etat ? ` data-etat="${j.etat}"` : ""}${j.aujourdhui ? " data-auj" : ""}><a href="${j.href}"><span aria-hidden="true"><b>${ecrire(majuscule(j.nom.split(" ")[0]))}</b>${j.etat ? `<span class="ac-fait">${UI.icone(j.sport)}<strong>${ecrire(j.mesure || j.detail)}</strong></span>` : ""}</span><span class="hors-ecran">${esc(dit)}</span></a></li>`;
  }).join("")}</ol>`;

  const prevuePar = (nom) => (nom ? T("prevuePar", { nom }) : T("prevue"));
  /** La séance d'un coach acceptée pour aujourd'hui, quand le bloc en propose une autre : une rangée la dit et mène au Planning. */
  const coachHtml = (seances) => seances.map((s) => UI.rangee({ visuel: visuel(s.sport), titre: s.titre, detail: prevuePar(s.coach), href: "/prevoir", attrs: { "data-coach": true } })).join("");
  /** Le bloc d'aujourd'hui : un titre, un détail, deux boutons au plus. */
  function aujourdhuiHtml(r, { importer = "" } = {}) {
    if (!r) return "";
    const bloc = (sport, titre, detail, boutons) => `${r.absent ? `<p class="t-texte" data-retour>${ecrire(T("retourPrevu"))}</p>` : ""}<section class="bloc ac-bloc" aria-labelledby="ac-titre"><div class="ac-quoi">${visuel(sport)}<div class="c"><h2 class="t-section" id="ac-titre" tabindex="-1">${ecrire(titre)}</h2>${detail ? `<p class="t-secondaire">${ecrire(detail)}</p>` : ""}</div></div><div class="${boutons.length > 1 ? "duo a" : ""}">${boutons.map(UI.bouton).join("")}</div></section>`;
    if (r.etat === "premiere")
      return `<section class="ac-premiere" aria-labelledby="ac-titre"><h2 class="t-section" id="ac-titre" tabindex="-1">${ecrire(T("premiere"))}</h2><p class="t-secondaire">${ecrire(T("premierePhrase"))}</p>${UI.bouton({ libelle: T("noter"), seance: true, icone: "plus", href: "/training" })}${importer ? UI.bouton({ libelle: T("historique"), genre: "second", icone: "upload", href: importer }) : ""}</section>`;
    if (r.etat === "reprendre") {
      const adresse = { sortie: `/sortie?sport=${encodeURIComponent(r.sport)}`, direct: "/seance-live", brouillon: `/training?sport=${encodeURIComponent(r.sport)}` }[r.quoi];
      return bloc(r.sport, texte(`nouvelle.attente.${r.quoi === "brouillon" ? "brouillon" : r.statut}`), SP().label(r.sport), [{ libelle: T("reprendre"), seance: true, href: adresse, attrs: { "data-reprendre": r.quoi } }, ...(r.quoi === "brouillon" ? [{ libelle: T("ecarter"), genre: "second", attrs: { "data-ecarter": true } }] : [])]);
    }
    if (r.etat === "refaire") {
      const j = F().relativeDay(root.TitanTraining.at(r.log)), jour = /^\d/.test(j) ? T("le", { jour: j }) : j, id = K().idOf(r.log), court = V().liens({ sport: r.log.sport, minutes: COURT }).demarrer;
      return bloc(r.log.sport, SP().label(r.log.sport), T("comme", { jour, mesures: N().resume(r.log) }), [{ libelle: texte("nouvelle.refaire"), seance: true, href: `/training?sport=${encodeURIComponent(r.log.sport)}`, attrs: { "data-refaire": id } },
        // Peu de temps : le même sport, dix minutes pour but.
        { libelle: T("courtBouton", { duree: F().duration(COURT) }), genre: "second", href: court.href, attrs: { ...court.attrs, "aria-label": T("courtNom", { sport: SP().label(r.log.sport).toLocaleLowerCase("fr-FR") }) } }]);
    }
    // Prévue, par la personne ou par son coach, ou une reprise courte : la même séance se démarre ou se note.
    const p = r.etat === "retour" ? { sport: r.sport, minutes: r.minutes, km: null, note: "" } : r.etat === "coach" ? { sport: r.seance.sport, minutes: null, km: null, note: r.seance.titre } : r.prevue, nom = SP().label(p.sport), mesure = V().mesure(p);
    const avec = (t) => [t, mesure].filter(Boolean).join(", ");
    const { demarrer, dejaFait } = V().liens(p), boutons = [{ libelle: T("demarrer"), seance: true, icone: "play", ...demarrer }, { libelle: T("dejaFait"), genre: "second", ...dejaFait }];
    const prevue = r.etat === "coach" ? prevuePar(r.seance.coach) : T("prevue");
    return r.etat === "retour" ? bloc(p.sport, T("retour"), avec(nom), boutons) : bloc(p.sport, avec(p.note || nom), p.note ? `${prevue}, ${nom.toLocaleLowerCase("fr-FR")}` : prevue, boutons);
  }

  /** Avec une seule séance, son nombre est déjà dans la rangée du dessous : seul ce qu'il reste s'écrit. */
  const resteHtml = (e, { premier = false } = {}) => root.TitanObjectif.reste(e, { seul: premier });
  const objectifHtml = (o, options) => (o ? root.TitanObjectif.rangeeHtml(o, resteHtml(o.etat, options)) : "");

  /** Une question de la première semaine (js/core/prochaine.js) : des réponses en une touche, dont celle de ne pas répondre. */
  const reponse = (libelle, attrs, href = "") => `<${href ? `a href="${href}"` : `button type="button"`} class="puce"${UI.attributs(attrs)}>${ecrire(libelle)}</${href ? "a" : "button"}>`;
  const questionHtml = (titre, reponses, phrase = "") => `<section class="ac-question" aria-labelledby="ac-titre"><h2 class="t-section" id="ac-titre" tabindex="-1">${ecrire(titre)}</h2>${phrase ? `<p class="t-secondaire">${ecrire(phrase)}</p>` : ""}<div class="puces">${reponses.join("")}</div></section>`;
  const quandHtml = () => questionHtml(T("quand.question"), [reponse(T("quand.demain"), { "data-quand": 1 }), reponse(T("quand.deuxJours"), { "data-quand": 2 }), reponse(T("quand.autre"), { "data-suite": true, "aria-haspopup": "dialog" }, "/prevoir"), reponse(T("quand.saisPas"), { "data-quand": "non" })]);
  /** Deux d'abord : les jours déjà faits comptent. Rien n'est choisi d'avance. */
  const combienHtml = () => questionHtml(T("combien.question"), [...[2, 3, 4].map((n) => reponse(T("combien.jours", { n }), { "data-combien": n })), reponse(T("combien.autre"), { "data-combien": "autre", "aria-haspopup": "dialog" }), reponse(T("combien.tard"), { "data-combien": "non" })]);
  /** La séance qui vient d'être prévue, en une rangée : la toucher la change, le bouton la met dans son propre calendrier. */
  const poseeHtml = (p, today) => `<div class="lig ac-posee" data-posee="${esc(p.id)}">${visuel(p.sport)}<button type="button" class="c" data-changer="${esc(p.id)}" aria-haspopup="dialog"><span class="t-ligne">${ecrire(p.note || SP().label(p.sport))}</span><span class="t-secondaire">${ecrire(T("quand.prevue", { jour: V().jourDit(p.jour, today) }))}</span></button>${UI.bouton({ libelle: T("quand.calendrier"), genre: "second", petit: true, attrs: { "data-calendrier": p.id, "aria-haspopup": "dialog" } })}</div>`;

  /** La mission de l'aventure : la même que sur son écran (js/app/aventure-carte.js), avec le tableau du monde. */
  function aventureHtml(a, large = false) {
    if (!a) return "";
    const { monde, mission: m } = a;
    // Le nom d'une étape ne dit rien à qui ne la connaît pas : la rangée dit « L'aventure », puis ce qu'il reste à faire.
    const titre = texte("aventure.titre"), detail = m.phrase ? texte(`aventure.mission.${m.phrase}`, m.valeurs) : m.etat === "preparation" ? texte("aventure.mission.depart") : m.etat === "fini" ? texte("aventure.suivant.fini") : m.etat === "choix" ? texte("aventure.suivant.question") : "";
    if (m.etat === "ferme") return "";
    return UI.rangee({ visuel: `<span class="sp">${UI.icone("aventure")}</span>`, titre, detail, href: "/adventure", attrs: { "data-aventure": monde.id, "data-balise": m.chapitre || null } });
  }

  /* Atlas ouvert (N6) : l'ancienne mission ne s'écrit plus. L'Accueil lit seulement ce que l'écran de l'Atlas a déjà gardé sur cet appareil. */
  const atlasOuvert = () => root.titanFlags?.enabled?.("screens.atlas", false) === true;
  /** Les balises allumées dans la vallée : 0 si cet appareil n'en a aucune copie lisible. */
  function atlas(id, garde = root.localStorage) {
    let faits = null;
    try { faits = JSON.parse(garde.getItem(`titan_atlas_v1:${id}`) || "null")?.base?.etat?.regions?.aube?.faits; } catch { /* sans copie, la ligne reste vraie */ }
    return { balises: Object.keys(faits || {}).filter((k) => k.startsWith("balise.")).length };
  }
  /** Le village (« screens.village ») a pris la place de l'ancienne mission. Son état reste dans son écran : l'Accueil n'en demande rien. */
  const villageOuvert = () => root.titanFlags?.enabled?.("screens.village", false) === true;
  const villageHtml = () => UI.rangee({ visuel: `<span class="sp">${UI.icone("home")}</span>`, titre: texte("aventure.village.titre"), detail: texte("aventure.village.ouvrir"), href: "/adventure", attrs: { "data-aventure": "village" } });
  const atlasHtml = ({ balises: n }) => UI.rangee({ visuel: '<img class="ac-monde atlas" src="/assets/atlas/monde/aube.webp" alt="" width="640" height="486" loading="lazy" decoding="async">',
    titre: texte(n ? "aventure.atlas.vallee" : "aventure.titre"), detail: n ? texte("aventure.atlas.balises", { n }) : texte("aventure.atlas.ouvrir"), href: "/adventure", attrs: { "data-aventure": "atlas" } });

  /** Les séances d'avant : deux rangées au téléphone, un tableau de trois lignes sur un ordinateur. */
  function dernieresHtml(liste, { large = false } = {}) {
    if (!liste.length) return "";
    // Au téléphone, la dernière séance est racontée au-dessus : une seule d'avant suffit, « Toutes » mène aux autres.
    // Une seule séance au téléphone : sa rangée se suffit, sans titre ni « Toutes ».
    if (!large && liste.length === 1) return `<section class="ac-dernieres seule" aria-label="${esc(T("dernieres"))}">${K().rangee(liste[0])}</section>`;
    const tete = `<header><h2 class="t-section" id="ac-dernieres">${ecrire(T("dernieres"))}</h2><a class="ac-tout" href="/journal">${ecrire(T("toutes"))}</a></header>`;
    if (!large) return `<section class="ac-dernieres" aria-labelledby="ac-dernieres">${tete}<div>${K().rangee(liste[0])}</div></section>`;
    const c = (cle) => `<th scope="col">${ecrire(T(`colonnes.${cle}`))}</th>`;
    const lignes = liste.slice(0, 3).map((l) => { const m = K().mesure(l); return `<tr><th scope="row"><a href="${esc(K().adresse(K().idOf(l)))}" data-open="${esc(K().idOf(l))}">${visuel(l.sport)}<span class="t-ligne">${ecrire(root.TitanNouvelle?.titre(l) ?? SP().label(l.sport))}</span></a></th><td>${ecrire(majuscule(F().relativeDay(root.TitanTraining.at(l))))}</td><td class="t-ligne">${ecrire(m.valeur)}</td></tr>`; }).join("");
    return `<section class="ac-dernieres" aria-labelledby="ac-dernieres">${tete}<table><thead><tr>${["seance", "date", "mesure"].map(c).join("")}</tr></thead><tbody>${lignes}</tbody></table></section>`;
  }

  /** `court` : à côté du menu, qui mène au Fil, un prénom et une mesure suffisent. */
  function rangeeAmi(m, bravo, court = false) {
    const nom = m.author?.name || "", jour = majuscule(F().relativeDay(m.created_at)), titre = String(m.title || "").replace(/ · /g, ", "), detail = String(m.detail || "").replace(/ · /g, ", ");
    return `<div class="lig"><img class="av" src="${root.TitanCime.adresse(m.author?.avatar, m.author?.id)}" alt="" width="44" height="44" loading="lazy" decoding="async"><a class="c" href="/social"><span class="t-ligne deux">${ecrire(court && nom ? nom.split(" ")[0] : [nom, titre].filter(Boolean).join(", "))}</span><span class="t-secondaire">${ecrire([jour, court ? (detail || titre).split(", ")[0] : detail].filter(Boolean).join(", "))}</span></a>${bravo ? UI.bouton({ libelle: T("bravo"), genre: "second", petit: true, attrs: { "data-bravo": m.id, "aria-label": T("bravoPour", { nom: nom || T("ami") }) } }) : ""}</div>`;
  }
  const amiHtml = (m) => (m ? `<section class="ac-ami" aria-label="${esc(T("ami"))}">${rangeeAmi(m, true)}</section>` : "");
  /** Un ordinateur a la place de trois amis, de deux quand une séance est prévue. Un seul bravo se propose à la fois, comme au téléphone. */
  function amisHtml(liste, m, max = 3) {
    const tous = [...(m ? [m] : []), ...liste.filter((x) => x.id !== m?.id && (x.author?.id || x.author?.name) !== (m?.author?.id || m?.author?.name))].slice(0, max);
    return tous.length ? `<section class="ac-ami" aria-labelledby="ac-amis"><header><h2 class="t-section" id="ac-amis">${ecrire(T("amis"))}</h2><a class="ac-tout" href="/social">${ecrire(T("fil"))}</a></header>${tous.map((x) => rangeeAmi(x, x === m, true)).join("")}</section>` : "";
  }
  /** Les séances notées avant le compte : la question se pose une fois, en haut. */
  const reunirHtml = (n, enCours) => (n ? `<section class="bloc ac-reunir" aria-labelledby="ac-reunir"><h2 class="t-ligne" id="ac-reunir">${ecrire(T("reunir.titre", { n }))}</h2><p class="t-secondaire">${ecrire(T("reunir.phrase"))}</p>${UI.bouton({ libelle: T("reunir.oui"), genre: "second", petit: true, inactif: enCours, attrs: { "data-reunir": true, "aria-busy": enCours ? "true" : null } })}</section>` : "");
  /** Le carnet n'est pas arrivé et cet appareil n'en a aucune copie. relit : la nouvelle lecture est partie. */
  const panneHtml = (relit) => (relit ? UI.squelette({ nombre: 1 }) : `<div role="status">${UI.vide({ phrase: T("panne"), bouton: { libelle: texte("commun.reessayer"), genre: "second", attrs: { "data-relire": true } } })}</div>`);
  /** F3 : une conversation du coaching attend. Un coach voit combien de ses sportifs lui ont écrit, un sportif voit qui. */
  function messagesHtml(m) {
    const ligne = (titre, href) => UI.rangee({ visuel: `<span class="sp">${UI.icone(href === "/coaching" ? "shield" : "group")}</span>`, titre, href, attrs: { "data-messages": true } });
    return m ? [...(m.sportifs ? [ligne(texte("notifications.sportifs", { n: m.sportifs }), "/coaching?vue=coach&onglet=messages")] : []),
      ...m.coachs.map((c) => ligne(texte("notifications.message", { coach: c.nom || texte("notifications.tonCoach") }), "/coaching"))].join("") : "";
  }
  const visiteurHtml = () => UI.rangee({ visuel: `<span class="sp">${UI.icone("shield")}</span>`, titre: T("visiteur"), detail: T("visiteurPhrase"), href: "/login?mode=signup&next=%2Faujourdhui", attrs: { "data-compte": true } });

  /** Le monde en cours et sa mission. Une seule source, la même que l'écran Aventure (ACC-07). */
  function aventure(snapshot, codex = root.TitanCodex) {
    const C = root.TitanCarte;
    if (!snapshot || !codex || !C) return null;
    const campagnes = snapshot.campaigns || [], c = campagnes.find((x) => x.id === snapshot.selected_world && x.chapter > 0) || campagnes.find((x) => x.chapter > 0 && x.chapter <= 9);
    const monde = codex.worlds.find((w) => w.id === (c?.id || snapshot.selected_world)) || codex.worlds[0];
    return { monde, mission: C.mission({ monde, p: c || campagnes.find((x) => x.id === monde.id), acces: "open", lancee: campagnes.some((x) => x.chapter > 0) }) };
  }

  const api = { teteHtml, quandHtml, combienHtml, poseeHtml, creteHtml, joursHtml, aujourdhuiHtml, coachHtml, resteHtml, objectifHtml, aventureHtml, atlas, atlasHtml, villageHtml, dernieresHtml, amiHtml, amisHtml, bandeHtml, reunirHtml, messagesHtml, visiteurHtml, panneHtml, aventure };
  root.TitanAccueilVues = api;
  if (typeof module !== "undefined") module.exports = api;
  if (typeof document === "undefined") return;

  /* ---------- La page ---------- */
  const zone = document.getElementById("qg"), titre = document.getElementById("qg-title");
  if (!zone) return;
  const grand = matchMedia("(min-width: 1000px)");
  let contexte = null, sequence = 0, tri = 0, objectifs = [], aReunir = 0, reunion = null, ami = null, messages = null, messagesLus = null, messagesFermes = null, attendu = false, pousse = true, cadence = null, panne = "", posee = "";

  const courant = (c) => Boolean(c) && contexte === c && c.compte === D().owner() && c.client === root.titanClient && c.epoque === root.titanAccountTransition?.epoch && !root.titanAccountTransition?.active;
  function oublier() {
    sequence++; tri++; contexte = null; objectifs = []; aReunir = 0; reunion = null; ami = null; messages = null; pousse = true; panne = ""; posee = "";
    const d = cadence; cadence = null; if (d?.open) d.close();
    zone.innerHTML = UI.ouverture(zone, { nombre: 3 });
    zone.removeAttribute("data-pret");
    zone.setAttribute("aria-busy", "true");
  }
  function adopter() {
    if (courant(contexte)) return contexte;
    if (contexte || zone.hasAttribute("data-pret")) oublier();
    if (!D()?.owner() || root.titanAccountTransition?.active) return null;
    contexte = { compte: D().owner(), client: root.titanClient, epoque: root.titanAccountTransition?.epoch };
    return contexte;
  }
  /** Les séances du compte ne sont pas encore là : ni « première séance », ni chiffre. */
  const inconnu = () => !D().logs().length && !D().isGuest() && !root.titanCloudHistoryLoadedAt;

  /* Chaque partie garde sa place : un dessin identique ne touche à rien, et le clavier retrouve le même bouton. */
  const PARTIES = ["soin", "tete", "crete", "jours", "reunir", "aujourdhui", "pub", "messages", "objectif", "jeu", "aventure", "dernieres", "ami"];
  const ecrits = new WeakMap(), partie = (nom) => /** @type {HTMLElement} */ (zone.querySelector(`[data-partie="${nom}"]`));
  const SUITE = ["objectif", "jeu", "aventure"];
  /** Où va chaque partie. L'ordre du document est celui qui se lit : au téléphone, une seule colonne ; sur un ordinateur, la semaine en
      travers, la séance à gauche, le reste à droite. `apres` : rien n'attend aujourd'hui, la dernière séance passe donc devant. */
  const PLACES = {
    petit: ["soin", ["ac-semaine", ["tete", "jours"]], "reunir", "aujourdhui", "pub", "messages", ["ac-suite", SUITE], "dernieres", "ami"],
    apres: ["soin", ["ac-semaine", ["tete", "jours"]], "reunir", "pub", "aujourdhui", "messages", ["ac-suite", SUITE], "dernieres", "ami"],
    large: ["jours", ["ac-fil", ["pub", "dernieres"]], ["ac-cote", ["soin", "tete", "crete", "reunir", "aujourdhui", "messages", ["ac-suite", SUITE], "ami"]]],
    premier: [["ac-fil", ["pub", "aujourdhui"]], ["ac-cote", ["soin", "tete", "crete", "jours", "reunir", "messages", ["ac-suite", SUITE], "dernieres", "ami"]]],
  };
  function charpente(forme) {
    if (zone.dataset.forme === forme && zone.hasAttribute("data-pret")) return;
    const actif = zone.contains(document.activeElement) ? /** @type {HTMLElement} */ (document.activeElement) : null, pret = zone.hasAttribute("data-pret");
    const la = new Map(PARTIES.map((nom) => { const el = (pret && partie(nom)) || document.createElement("div"); el.dataset.partie = nom; return [nom, el]; }));
    const monter = (l) => l.map((x) => { if (typeof x === "string") return la.get(x); const d = document.createElement("div"); d.className = x[0]; d.append(...monter(x[1])); return d; });
    zone.replaceChildren(...monter(PLACES[forme]));
    zone.dataset.forme = forme; zone.setAttribute("data-pret", "");
    if (actif && document.activeElement !== actif) actif.focus({ preventScroll: true });
  }
  const REPERES = ["data-cadence", "data-reprendre", "data-ecarter", "data-refaire", "data-demarrer", "data-deja", "data-objectif", "data-personnage", "data-trouvailles", "data-hameau", "data-aventure", "data-open", "data-bravo", "data-reunir", "data-compte", "data-suite", "data-quand", "data-combien", "data-calendrier", "data-changer", "data-relire", "id"];
  function poser(nom, html) {
    const el = partie(nom);
    if (!el) return; // la crête n'a pas de place au téléphone
    if (ecrits.get(el) === html) return;
    const actif = el.contains(document.activeElement) ? document.activeElement : null;
    const repere = actif && REPERES.filter((a) => actif.hasAttribute(a)).map((a) => `[${a}="${CSS.escape(actif.getAttribute(a))}"]`)[0], rang = actif ? [...el.querySelectorAll("a[href], button")].indexOf(actif) : -1;
    el.innerHTML = html;
    ecrits.set(el, html);
    if (actif) /** @type {HTMLElement | null} */ ((repere && el.querySelector(repere)) || el.querySelectorAll("a[href], button")[rang])?.focus({ preventScroll: true });
  }
  const IMPORTER = () => (root.titanFlags?.enabled?.("screens.activityhub", false) ? "/reglages#importer" : "");
  function dessiner() {
    if (root.titanAvance?.attendu(D()?.owner())) return; // le compte arrive : pas l'écran d'un visiteur
    if (!adopter() || !root.state?.user || !P()) return;
    const now = new Date();
    if (titre) { const j = majuscule(now.toLocaleDateString("fr-FR", { weekday: "long" })); titre.textContent = j; }
    const vi = villageOuvert(), la = atlasOuvert(), av = vi || la ? null : aventure(root.TitanAdventure?.snapshot);
    const perdu = inconnu();
    if (perdu && !panne && navigator.onLine) return;
    const logs = D().logs(), comptees = P().activeLogs(logs, now), large = grand.matches, semaine = root.TitanPrevision.semaine(D().weekPlan(null, now), comptees, { today: F().dateKey(now), zone: null });
    const reglages = D().cadenceSettings(), siennes = comptees.slice().sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
    const { sortie, direct, brouillon } = N().etat().attente, sommets = A().sommets(logs, { now, semaines: large ? 26 : 12 }), visiteur = D().isGuest(), premier = siennes.length === 1;
    const coach = duCoach(semaine), ceJour = acceptees(coach, F().dateKey(now));
    // Convalescence (lot K) : seulement ce qui est fait. Ni objectif, ni séance prévue, ni question ; une séance commencée reste à finir.
    const calme = Boolean(repos()), possible = A().aujourdhui({ logs, semaine, sortie, direct, brouillon, coach: ceJour, now }), propose = calme && possible?.etat !== "reprendre" ? null : possible;
    const suite = calme ? null : apresSeance({ propose, perdu, premier, logs, now });
    // Une séance prévue ou commencée passe avant l'image ; « Refaire », une question ou rien viennent après elle.
    const attend = !suite && propose && !["refaire", "premiere"].includes(propose.etat);
    charpente(large ? (perdu || siennes.length ? "large" : "premier") : attend || perdu ? "petit" : "apres");
    poser("soin", soin?.ligneHtml() || "");
    poser("reunir", visiteur ? "" : reunirHtml(aReunir, Boolean(reunion)));
    poser("tete", perdu ? panneHtml(panne === "relit") : teteHtml(A().tete(logs, { cible: calme ? null : reglages.target, choisie: reglages.choisie, pauses: reglages.pauses, now }), siennes.length && !large && !calme ? A().comparaison(logs, { now }) : null, { premier }));
    poser("crete", perdu || !large ? "" : creteHtml(sommets, { vide: !siennes.length, reperes: [], pousse }));
    if (siennes.length) pousse = false;
    poser("jours", !perdu && (siennes.length || semaine.prevues || coach.size) ? joursHtml(calme ? { ...semaine, jours: semaine.jours.map((j) => ({ ...j, prevues: [] })) } : semaine, calme ? new Map() : coach, { large: large && siennes.length > 0 }) : "");
    // Sans le carnet, seul ce qui n'en dépend pas se propose : une séance commencée, ou celle qui est prévue.
    poser("aujourdhui", perdu && propose?.etat === "premiere" ? "" : suite?.html || aujourdhuiHtml(propose, { importer: IMPORTER() }));
    poser("pub", perdu ? "" : siennes.length ? Y().html(siennes[0], { qui: moi(visiteur), large, now, phrase: phraseHtml(siennes[0], logs, now) }) : Y().departHtml({ large }));
    poser("messages", (calme ? "" : coachHtml(propose?.etat === "coach" ? ceJour.slice(1) : ceJour)) + messagesHtml(messages));
    poser("objectif", perdu || calme ? "" : objectifHtml(A().prochainObjectif(objectifs, logs, { now }), { premier }));
    poser("jeu", perdu ? "" : jeuHtml(logs, { seance: siennes.length > 0 }));
    // Une question à la fois : la mission parle aussi de la prochaine séance, elle revient après la réponse.
    poser("aventure", suite?.question ? "" : vi ? villageHtml() : la ? atlasHtml(atlas(root.state.user.id)) : aventureHtml(av, large));
    poser("dernieres", dernieresHtml(siennes.slice(1), { large }));
    poser("ami", visiteur ? (siennes.length ? visiteurHtml() : "") : large ? amisHtml(A().amis(ami?.moments, { now }), A().ami(ami?.moments, { now }), partie("aujourdhui").firstChild ? 2 : 3) : amiHtml(A().ami(ami?.moments, { now })));
    // Une partie vide ne laisse pas d'espace : dit par un attribut, tous les navigateurs ne suivent pas « :has(:empty) ».
    for (const g of zone.querySelectorAll(".ac-semaine, .ac-suite, .ac-cote")) g.toggleAttribute("data-vide", ![...g.querySelectorAll("[data-partie]")].some((x) => x.firstChild));
    zone.setAttribute("aria-busy", "false");
    if (!large) Y().cadrer(partie("pub").querySelector(".im"), zone.querySelectorAll('[data-partie]:not([data-partie="pub"]) :is(.lig, h2, .bt)'), siennes[0]);
    carte(siennes[0], large);
  }
  /** « Tu te reposes » (js/app/convalescence.js) : demandé après l'écran, pour un compte connecté et le village ouvert seulement. */
  let soin = null, soinDemande = false;
  function repos() {
    if (!soin && !soinDemande && villageOuvert()) { soinDemande = true; void root.titanConvalescence?.().then((c) => { soin = c; soinDemande = false; if (c?.depuis()) redessiner(); }); }
    return soin?.depuis() || null;
  }
  /** Le même portrait que dans la colonne et en haut de l'écran. */
  const moi = (visiteur) => ({ nom: texte("image.moi"), avatar: root.titanShell?.user?.().avatar, id: visiteur ? null : root.state.user.id });
  /** Une séance notée à la main n'a rien à dessiner : la phrase de son détail, vraie ou absente. Un record se sait déjà ici ; le reste se
      lit après l'écran, et seulement si ce sport a déjà de quoi comparer. La ligne garde sa place en attendant. */
  const COMPARER = { TitanQuestions: "/js/core/questions.js?v=300.1", TitanProgression: "/js/core/progression.js?v=2", TitanReponses: "/js/core/reponses.js?v=1" };
  let comparer = null, sansReponse = false;
  function phraseHtml(log, logs, now) {
    if (!Y().muette(log)) return "";
    const ligne = (x) => (x ? `<p class="t-texte pub-phrase" data-phrase><strong>${ecrire(x.fort)}</strong>${ecrire(x.suite)}</p>` : "");
    const reussie = root.TitanMoment.reussite(log, { logs, maintenant: now });
    if (reussie?.genre === "record") return ligne(reussie.phrase);
    if (root.TitanReponses && root.TitanProgression && root.TitanQuestions) return ligne(K().phrase(log, logs, now));
    if (sansReponse || logs.filter((l) => l.sport === log.sport).length < 3) return "";
    comparer ||= N().charger(COMPARER).catch(() => { comparer = null; sansReponse = true; }).then(() => redessiner());
    return '<p class="t-texte pub-phrase" aria-hidden="true"></p>';
  }
  /** La carte de la dernière sortie arrive après l'écran, une fois. */
  function carte(log, large) {
    const el = /** @type {HTMLElement | null} */ (partie("pub").querySelector("[data-carte-de]:not([data-demandee])")), c = contexte;
    if (!el || !log) return;
    el.dataset.demandee = "";
    void Y().poserCarte(el, log, { compte: c.compte, large, vivant: () => courant(c) });
  }
  /** Le personnage (F23), les trouvailles (F25) et le hameau (F24) : une seule ligne, choisie par A().jeu ; les autres restent dans l'Aventure. Elle arrive
      après l'écran, une fois que tous ceux qui sont ouverts ont répondu : elle ne change pas en route. Rien n'est demandé drapeau fermé. */
  const JEUX = { personnage: () => root.titanPersonnage?.(), trouvailles: () => root.titanTrouvailles?.(), hameau: () => root.titanHameau?.() };
  const jeux = {}, enRoute = {}, rates = new Set();
  const LIGNES = {
    personnage: (v, id, logs, raison) => { const e = v.lireEtat(id, logs), neuve = v.nouvelle(id, e); return { neuf: Boolean(neuve), part: root.TitanPersonnage.part(e), html: () => v.ligneHtml(e, v.apparence(id), neuve, raison) }; },
    trouvailles: (v, id, logs, raison) => { const e = v.lireEtat(id, logs), n = v.neuves(id, e); return { neuf: n.length > 0, part: root.TitanTrouvailles.part(e.carnet), html: () => v.ligneHtml(e, n, raison) }; },
    hameau: (v, id, logs, raison) => { const e = v.lireEtat(id, logs), n = v.nouveau(id, e); return { neuf: Boolean(n), part: root.TitanHameau.part(e), html: () => v.ligneHtml(e, n, raison) }; },
  };
  function demander(nom) {
    if (jeux[nom] || enRoute[nom]) return;
    enRoute[nom] = Promise.resolve(JEUX[nom]()).catch(() => null).then((v) => {
      const premier = v ? !jeux[nom] : !rates.has(nom);
      enRoute[nom] = null;
      if (v) jeux[nom] = v; else rates.add(nom); // pas venu : les autres n'attendent pas, et le prochain dessin le redemande
      if (premier) redessiner();
    });
  }
  function jeuHtml(logs, { seance }) {
    if (villageOuvert()) return ""; // Le village est le jeu de l'Accueil : le personnage garde sa place dans le Profil.
    const noms = Object.keys(JEUX).filter((nom) => ouvert(`screens.${nom}`) && (seance || nom === "personnage"));
    noms.forEach(demander);
    if (noms.some((nom) => !jeux[nom] && !rates.has(nom))) return ecrits.get(partie("jeu")) || "";
    const id = D().owner(), cle = `titan_accueil_v1:${id}`, jour = F().dateKey(new Date());
    const lignes = Object.fromEntries(noms.filter((nom) => jeux[nom]).map((nom) => { const raison = jeux[nom].attente(id), l = LIGNES[nom](jeux[nom], id, logs, raison); return [nom, raison ? { html: l.html, attente: true } : l]; }));
    let memoire = null;
    try { memoire = JSON.parse(localStorage.getItem(cle) || "{}")?.jeu; } catch { /* illisible : on repart de rien */ }
    const choix = A().jeu(Object.entries(lignes).map(([nom, l]) => ({ id: nom, neuf: l.neuf, part: l.part })), memoire, { jour, actifs: root.TitanProgress.activeDays(logs).size });
    if (!choix.id) return "";
    // Tant que le journal arrive, son compte de jours actifs ne veut rien dire : le choix n'est pas gardé.
    if (choix.memoire !== memoire && !Object.values(lignes).some((l) => l.attente)) try { localStorage.setItem(cle, JSON.stringify({ jeu: choix.memoire })); } catch { /* sans mémoire, la ligne reste juste */ }
    return lignes[choix.id].html();
  }
  /** Une séance vient d'être faite : la prochaine, quand elle est prévue, ou la question. Rien si une autre séance attend déjà ici. */
  function apresSeance({ propose, perdu, premier, logs, now }) {
    const vient = D().vientDeNoter();
    if (perdu || (propose && !(vient && propose.etat === "refaire"))) return null;
    const { target: cible, pauses } = D().cadenceSettings(), refus = D().premieres(), demander = (prevue) => Q().question({ logs, cible, prevue, refus, vient, now });
    // Cinq semaines ne se relisent que si l'une des deux réponses en dépend.
    if (!premier && !posee && !demander(false)) return null;
    const today = F().dateKey(now), prevues = Q().avenir(root.state.user.schedule || {}, P().activeLogs(logs, now), { today, pauses, apres: true });
    const p = prevues.find((x) => x.id === posee) || (premier ? prevues[0] : null), q = demander(prevues.length > 0);
    if (p && q !== "but") return { html: poseeHtml(p, today), question: false };
    return q ? { html: q === "jour" ? quandHtml() : combienHtml(), question: true } : null;
  }
  /** Cinq repères de mois au plus, sous la crête de l'ordinateur. */
  function mois(sommets) {
    const vus = [];
    sommets.forEach((s, index) => { const d = new Date(`${s.lundi}T12:00:00`), t = d.toLocaleDateString("fr-FR", { month: "short" }); if (!vus.length ? index > 0 && d.getDate() <= 7 : d.getDate() <= 7) vus.push({ index, texte: t }); });
    return vus.filter((_, i) => i % Math.ceil(vus.length / 3 || 1) === 0);
  }
  function redessiner() {
    if (attendu) return;
    attendu = true;
    requestAnimationFrame(() => { attendu = false; dessiner(); });
  }

  /* ---------- Les lectures ---------- */
  async function lireObjectifs() {
    const c = adopter(), n = ++sequence;
    if (!c) return;
    let lus = [];
    try { lus = await D().goals(); } catch { /* sans réponse, aucun objectif ne se montre */ }
    if (!courant(c) || n !== sequence) return;
    objectifs = Array.isArray(lus) ? lus : [];
    redessiner();
  }
  /** Les séances notées sans compte se trient avec les règles de l'aventure : cette lecture vient après elles. */
  async function lireAReunir() {
    const c = adopter(), n = ++tri;
    if (!c) return;
    let lues = [];
    try { lues = await D().guestCandidates(); } catch { /* la question se posera à la prochaine visite */ }
    if (!courant(c) || n !== tri) return;
    aReunir = Array.isArray(lues) ? lues.length : 0;
    redessiner();
  }
  const lire = () => { void lireObjectifs(); void lireAReunir(); };
  /** L'ami vient en dernier : l'écran n'attend jamais cette lecture. Elle dit aussi à la cloche ce qui attend une réponse. */
  async function lireAmis() {
    const c = adopter();
    if (!c || D().isGuest() || !root.TitanCercle) return;
    const v = await root.TitanCercle.lire();
    if (!v || !courant(c)) return;
    ami = v;
    root.titanShellNav?.auMoins?.(c.compte, v.attend);
    redessiner();
  }

  /** Le coaching, après l'écran : un appareil neuf apprend une fois s'il y a un suivi, puis une lecture dit qui a écrit. Un compte sans suivi
      ne demande rien. L'ouverture de la page et l'arrivée du compte la demandent toutes les deux : une seule part. */
  async function lireMessages(encore = false) {
    const c = adopter(), M = root.TitanCoachMemoire;
    if (!c || !M || D().isGuest() || (messagesLus === c && !encore)) return;
    messagesLus = c; messagesFermes = null;
    const su = await M.apprendre();
    if (!courant(c)) return;
    if (su) redessiner(); // la séance d'un coach vient d'arriver sur cet appareil
    await lireNonLus(c);
  }
  const ouvert = (drapeau) => root.titanFlags?.enabled?.(drapeau, false) === true;
  /** Sans son drapeau, rien n'est demandé, et l'écran s'en souvient : les drapeaux du compte arrivent parfois juste après cette lecture. */
  async function lireNonLus(c) {
    messagesFermes = ouvert("screens.coachtools") ? null : c;
    const lus = messagesFermes ? null : await root.TitanCoachMemoire.nonLus();
    if (!courant(c) || !lus) return;
    messages = lus;
    redessiner();
  }
  /** Les drapeaux arrivent : ce qui n'a pas pu être demandé l'est maintenant, une fois. Ce qui a déjà été lu ne se relit pas. */
  function rattraper() {
    if (messagesFermes && courant(messagesFermes) && ouvert("screens.coachtools")) void lireNonLus(messagesFermes);
    if (ami?.sansDuo && ouvert("screens.buddy")) void lireAmis();
  }

  /* ---------- Les gestes ---------- */
  async function relire() {
    const c = contexte;
    if (!c && root.titanAccountTransition?.active) return void location.reload();
    if (!courant(c) || panne === "relit") return;
    panne = "relit"; dessiner();
    try { await root.syncWithSupabase?.(); } catch { /* la phrase revient */ }
    if (!courant(c)) return;
    panne = inconnu() ? "oui" : ""; dessiner();
    if (document.activeElement === document.body) /** @type {HTMLElement | null} */ (zone.querySelector("[data-relire]") || titre)?.focus({ preventScroll: true });
  }
  function reglerCadence() {
    const c = adopter();
    if (!c || cadence?.open) return;
    const semaine = F().dateKey(F().weekStart(new Date()));
    const contenu = () => { const r = D().cadenceSettings(); return `<p class="t-texte">${ecrire(T("cadence.question"))}</p><p class="t-secondaire">${ecrire(T("cadence.compte"))}</p>${UI.choix({ nom: T("cadence.question"), options: [1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: n, libelle: n })), actif: r.target, attrs: { "data-jours-vises": true } })}${UI.interrupteur({ libelle: T("cadence.pause"), detail: T("cadence.pausePhrase"), coche: r.pauses.includes(semaine), attrs: { "data-semaine-pause": true } })}`; };
    const d = UI.feuille({ titre: T("cadence.titre"), contenu: `<div class="ac-cadence">${contenu()}</div>`, surFermeture: () => {
      if (cadence === d) cadence = null;
      // Le chiffre a pu être redessiné sous la feuille : le clavier revient sur lui, pas en haut de la page.
      if (courant(c)) requestAnimationFrame(() => { if (document.activeElement === document.body) /** @type {HTMLElement | null} */ (zone.querySelector("[data-cadence]"))?.focus({ preventScroll: true }); });
    } });
    cadence = d;
    const permis = () => { if (courant(c)) return true; d.close(); return false; };
    d.addEventListener("titan:choix", (e) => { if (!permis()) return; D().setCadenceTarget(Number(/** @type {CustomEvent} */ (e).detail.choix)); redessiner(); });
    d.addEventListener("change", (e) => { if (!(e.target instanceof HTMLInputElement) || !e.target.matches("[data-semaine-pause]") || !permis()) return; if (D().cadenceSettings().pauses.includes(semaine) !== e.target.checked) D().togglePause(semaine); redessiner(); });
  }
  /** Le clavier et le lecteur d'écran arrivent sur la réponse, là où était la question. */
  const versLeBloc = () => /** @type {HTMLElement | null} */ (partie("aujourdhui").querySelector("#ac-titre, [data-changer]") || zone.querySelector("[data-cadence]") || titre)?.focus({ preventScroll: true });
  /** « Demain », « Dans 2 jours » : le sport et la durée de la séance qui vient d'être faite. « Autre jour » : la feuille de « Prévoir ». */
  function repondreQuand(quoi) {
    if (!courant(contexte)) return;
    if (quoi === "non") { D().repondrePremiere({ jour: Date.now() }); dessiner(); versLeBloc(); return void UI.message({ texte: T("quand.daccord") }); }
    const now = new Date(), today = F().dateKey(now), logs = P().activeLogs(D().logs(), now).filter((l) => root.SPORTS_CONFIG?.[l.sport]).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)), sport = logs[0]?.sport || "";
    const jour = F().dateKey(F().addDays(now, Number(quoi) || 1));
    if (quoi === "autre" || !sport) return feuilleQuand({ jour, sport });
    try {
      const r = root.TitanPrevision.prevoir(root.state.user.schedule || {}, { jour, sport, minutes: V().habituelle(V().mesures(sport, logs)).minutes }, { today });
      posee = r.id;
      D().scenarioSave(r.schedule);
    } catch { return feuilleQuand({ jour, sport }); }
    dessiner(); versLeBloc();
  }
  /** « Combien de jours par semaine te conviennent ? » : la semaine en cours compte tout de suite. */
  function repondreCombien(quoi) {
    if (!courant(contexte)) return;
    if (quoi === "autre") return reglerCadence();
    if (quoi === "non") { D().repondrePremiere({ but: Date.now() }); dessiner(); return void versLeBloc(); }
    D().setCadenceTarget(Number(quoi));
    dessiner(); versLeBloc();
    const { target, pauses } = D().cadenceSettings(), c = P().cadence(D().logs(), { target, pauses });
    UI.message({ texte: T(c.currentDays >= c.target ? "combien.tenue" : "combien.visee") });
  }
  function feuilleQuand(depart) {
    const c = contexte;
    V().ouvrir({ ...depart, surPose: (id) => { if (courant(c)) posee = id; }, surFin: () => { if (courant(c)) requestAnimationFrame(() => { dessiner(); if (document.activeElement === document.body) versLeBloc(); }); } });
  }
  /** La séance prévue que montre le bloc, telle que le Planning la lit maintenant. */
  const prevueDe = (id) => Q().avenir(root.state.user.schedule || {}, P().activeLogs(D().logs(), new Date()), { today: F().dateKey(new Date()), pauses: D().cadenceSettings().pauses }).find((p) => p.id === id);
  async function ecarter() {
    const c = contexte, b = D().sessionDraft();
    if (!b || !courant(c)) return;
    const oui = await UI.demander({ titre: T("ecarterTitre"), phrase: T("ecarterPhrase", { sport: SP().label(b.sport).toLocaleLowerCase("fr-FR") }), oui: T("ecarter"), danger: true, espace: "seance" });
    if (!oui || !courant(c)) return;
    D().discardSessionDraft();
    dessiner();
    UI.message({ texte: T("ecartee") });
    /** @type {HTMLElement | null} */ (zone.querySelector("#ac-titre") || titre)?.focus({ preventScroll: true });
  }
  async function reunir() {
    const c = contexte, n = aReunir;
    if (!courant(c) || reunion || !n || D().isGuest()) return;
    const tour = reunion = {};
    dessiner();
    try {
      const fait = await D().importGuestSessions();
      if (!courant(c) || reunion !== tour) return;
      aReunir = 0;
      UI.message({ texte: T("reunir.fait", { n: fait }) });
    } catch {
      if (courant(c) && reunion === tour) UI.message({ texte: T("reunir.non") });
    } finally {
      if (reunion === tour) { reunion = null; if (courant(c)) redessiner(); }
    }
  }
  async function feliciter(id) {
    const c = contexte, b = zone.querySelector("[data-bravo]");
    if (!b || !courant(c)) return;
    /** @type {HTMLButtonElement} */ (b).disabled = true;
    const oui = await root.TitanCercle.feliciter(id);
    if (!courant(c)) return;
    UI.message({ texte: T(oui ? "felicite" : "nonFelicite") });
    const m = ami?.moments.find((x) => x.id === id);
    if (oui && m) m.cheered = true; else /** @type {HTMLButtonElement} */ (b).disabled = false;
    redessiner();
  }
  /** Ce que la page de la séance lit à son ouverture. Sans mémoire, elle s'ouvre sur le bon sport, sans rien de plus. */
  const confier = (cle, valeur) => { try { sessionStorage.setItem(cle, JSON.stringify(valeur)); } catch { /* le lien suffit */ } };
  zone.addEventListener("click", (e) => {
    const b = e.target instanceof Element ? e.target.closest(GESTES) : null;
    if (!(b instanceof HTMLElement)) return;
    const d = b.dataset;
    if ("relire" in d) return void relire();
    if ("cadence" in d) return reglerCadence();
    if ("ecarter" in d) return void ecarter();
    if ("reunir" in d) return void reunir();
    if (d.bravo) return void feliciter(d.bravo);
    if (d.quand) return repondreQuand(d.quand);
    if (d.combien) return repondreCombien(d.combien);
    if (d.calendrier || d.changer) {
      const p = courant(contexte) ? prevueDe(d.calendrier || d.changer) : null;
      if (!p) return dessiner();
      return d.calendrier ? void V().auCalendrier(p) : feuilleQuand({ jour: p.jour, prevue: p });
    }
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !courant(contexte)) return;
    if ("suite" in d) { e.preventDefault(); return repondreQuand("autre"); }
    const compte = contexte.compte;
    if (d.refaire) confier("titan_duplicate_session", { ownerId: compte, log: D().logs().find((l) => K().idOf(l) === d.refaire) || null, routine: null, replaces: null });
    else V().confier(d, compte);
  });

  /* ---------- Ce qui réveille l'écran ---------- */
  for (const ev of ["titan:pending-changed", "titan:flags-updated", "titan:journal-attente", "titan:convalescence", "online", "offline", "pageshow"]) root.addEventListener(ev, redessiner);
  root.addEventListener("titan:flags-updated", rattraper);
  /* Une autre page de ce compte a changé ce que l'écran lit : la saisie, la séance en direct, la sortie. */
  const cles = () => { const id = D()?.owner?.(); return id ? [D().sessionDraftKey(), `titan_seance_timer_v3:${id}`, `titan_live_v1:${id}`, D().outingKey?.()] : []; };
  root.addEventListener("storage", (e) => { if (e.key === null || cles().includes(e.key)) redessiner(); });
  // Le navigateur rend une page gardée telle quelle : un bravo a pu partir entre-temps.
  root.addEventListener("pageshow", (e) => { if (/** @type {PageTransitionEvent} */ (e).persisted) { void lireAmis(); void lireMessages(true); } });
  root.addEventListener("titan:history-updated", () => { lire(); redessiner(); });
  root.addEventListener("titan:history-error", () => { panne = "oui"; redessiner(); });
  root.addEventListener("titan:adventure-updated", redessiner);
  // Un nouvel appareil, et le compte n'a pas répondu : la page le dit et propose de réessayer, au lieu de charger sans fin.
  root.addEventListener("titan:avance-finie", () => {
    if (!root.titanAccountTransition?.active || !D()?.isGuest()) return redessiner();
    zone.innerHTML = panneHtml(false);
    zone.setAttribute("aria-busy", "false");
  });
  root.addEventListener("titan:account-changing", oublier);
  root.addEventListener("titan:account-changed", () => { lire(); void lireAmis(); void lireMessages(); redessiner(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) redessiner(); });
  grand.addEventListener("change", redessiner);
  async function partir() {
    const c = adopter();
    SP()?.ensure?.();
    dessiner();
    void lireObjectifs();
    await Promise.resolve(root.TitanAdventure?.refresh?.()).catch(() => {});
    if (courant(c)) { redessiner(); void lireAReunir(); }
    void lireAmis(); void lireMessages();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(partir, 0)); else setTimeout(partir, 0);
})(typeof window === "undefined" ? globalThis : window);
