/* TITAN · Le Planning (/prevoir ; HUMAN DESIGN III, lot L4 : PLA-01 à PLA-04, PLA-06, PLA-07, PLA-12, NAV-17). La semaine en sept lignes,
   le fait et le prévu au même endroit ; le mois en tableau, ouvert par défaut sur un ordinateur ; en bas, l'objectif et le programme.
   js/core/prevision.js lit la semaine et le mois ; js/app/prevoir-seance.js ouvre les feuilles ; js/app/programme.js a ses propres vues. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, texte } = UI;
  const T = (cle, v) => texte(`planning.${cle}`, v);
  const F = () => root.TitanFormat, W = () => root.TitanWeekPlan, S = () => root.TitanSports, N = () => root.TitanNouvelle, D = () => root.TitanData, P = () => root.TitanPrevision, V = () => root.TitanPrevoir, O = () => root.TitanObjectif, K = () => root.TitanProgress;
  const date = (k) => new Date(`${k}T12:00:00`);
  const majuscule = (s) => s.charAt(0).toLocaleUpperCase("fr-FR") + s.slice(1);
  const visuel = (id, cadre = false) => UI.sport({ icone: S().iconOf(id), famille: S().familyOf(id), cadre });
  const cache = (t) => `<span class="hors-ecran">, ${esc(t)}</span>`;
  const quantieme = (d) => (d.getDate() === 1 ? "1er" : String(d.getDate()));

  /* ---------- Les noms ---------- */
  /** Ce qui se voit d'abord, en peu de mots ; ce que le lecteur d'écran entend ensuite, en toutes lettres. */
  const deux = (vu, dit) => (vu === dit ? ecrire(vu) : `<span aria-hidden="true">${ecrire(vu)}</span><span class="hors-ecran">${ecrire(dit)}</span>`);
  /** On voit « 21–27 décembre », « 30 novembre – 6 décembre » ; on entend « du 21 au 27 décembre » (`dit`, seul). */
  function nomSemaine(lundi, dit = false) {
    const du = date(lundi), au = date(W().addDays(lundi, 6)), mois = (d) => d.toLocaleDateString("fr-FR", { month: "long" }), meme = du.getMonth() === au.getMonth();
    const debut = `${quantieme(du)}${meme ? "" : ` ${mois(du)}`}`, fin = `${quantieme(au)} ${mois(au)}`;
    const entendu = T("semaine", { du: debut, au: fin });
    return dit ? entendu : deux(`${debut}${meme ? "–" : " – "}${fin}`, entendu);
  }
  /** « Décembre » ; l'année seulement quand ce n'est pas celle d'aujourd'hui. */
  const nomMois = (cle, today) => majuscule(date(`${cle}-01`).toLocaleDateString("fr-FR", { month: "long", ...(cle.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }) }));
  /** « 2 sur 4 faites », sous la semaine. Jamais un zéro : une semaine sans séance dit ce qui est prévu.
      Le lundi, « Semaine dernière : 5 sur 8 » est écrit juste au-dessus : « 1 sur 5 » se lit pareil, et « faites » reste dit au lecteur d'écran. */
  function compte(s, sousLundi = false) {
    const de = s.prevues + s.enPlus;
    if (!s.faites) return s.prevues ? ecrire(T("prevues", { n: s.prevues })) : "";
    return de > s.faites ? deux(T(sousLundi ? "sur" : "faitesSur", { n: s.faites, de }), T("faitesSur", { n: s.faites, de })) : ecrire(T("faites", { n: s.faites }));
  }
  const compteMois = (m) => ecrire([m.faites ? T("faites", { n: m.faites }) : "", m.prevues ? T("prevues", { n: m.prevues }) : ""].filter(Boolean).join(", "));

  /* ---------- Les séances d'un coach ---------- */
  /** Où vont, dans ces jours, les séances que la page Mon coach a gardées (js/app/coach-memoire.js, L8) : le portrait du coach sur la ligne
      de la personne, ou une ligne à elles quand elles n'en ont pas. */
  const duCoach = (jours) => root.TitanCoachMemoire?.placer(D()?.owner?.(), jours) || { sur: new Map(), seules: new Map(), seances: new Map() };
  const visage = (nom) => (nom ? `<span class="av pl-coach" aria-hidden="true">${esc(Array.from(nom)[0].toLocaleUpperCase("fr-FR"))}</span>${cache(T("duCoach", { nom }))}` : "");

  /* ---------- Les sept jours ---------- */
  const texteDe = (titre, detail, plus = "") => `<span class="c"><span class="t-ligne">${ecrire(titre)}</span>${detail ? `<span class="t-secondaire">${ecrire(detail)}</span>` : ""}${plus}</span>`;
  /** Une séance faite montre une seule mesure, la première de son sport, et sa durée quand elle n'en a pas d'autre. Tout le reste est sur sa fiche. */
  const mesureDe = (log) => N().resume(log).split(/,\s/)[0];
  const faite = ({ log }) => `<a class="lig pl-seance faite" href="/journal?session=${encodeURIComponent(W().sessionId(log))}" data-open="${esc(W().sessionId(log))}">${visuel(log.sport, true)}${texteDe(S().label(log.sport), mesureDe(log), cache(T("faite")))}${UI.icone("check", "fin")}</a>`;
  /** « À accepter » demande un geste : il se voit. « Acceptée » n'en demande aucun : le portrait suffit à l'œil, le lecteur d'écran l'entend. */
  /** Un jour à venir où la personne a déjà ce sport, sans avoir encore choisi : une seule ligne porte les deux noms. Sa fiche propose de
      remplacer la sienne ou de garder les deux ; gardées, chacune a sa ligne. */
  const ensemble = (j, seules, sur) => {
    const s = seules.length === 1 && !j.aujourdhui && seules[0].etat === "accepted" ? seules[0] : null, siennes = s ? j.prevues.filter((p) => p.sport === s.sport && !sur.has(p.id)) : [];
    return siennes.length === 1 ? siennes[0] : null;
  };
  const coachSeul = (s, avec = null) => `<a class="lig pl-seance prevue" href="/coaching" data-du-coach="${esc(s.etat)}" data-seance-coach="${esc(s.id)}" data-le="${esc(s.jour)}" aria-haspopup="dialog">${visuel(s.sport, true)}${texteDe(s.titre, s.etat === "proposed" ? T("aAccepter") : avec ? T("avec", { quoi: [V().nom(avec), V().mesure(avec)].filter(Boolean).join(", ") }) : "", s.etat === "proposed" ? "" : cache(T("acceptee")))}${visage(s.coach)}${UI.icone("chevron", "fin")}</a>`;
  function prevue(p, coach = "", rang = 0) {
    // Une séance qui a un nom montre son sport par l'icône ; le lecteur d'écran l'entend en toutes lettres.
    const sport = p.note ? S().label(p.sport).toLocaleLowerCase("fr-FR") : "";
    const dedans = `${visuel(p.sport, p.etat !== "manquee")}${texteDe(V().nom(p), V().mesure(p), cache([sport, T(p.etat === "manquee" ? "manquee" : "prevue")].filter(Boolean).join(", ")))}`;
    // Une séance non faite : grise, sans phrase. La toucher ouvre « Déplacée ? ».
    if (p.etat === "manquee") return `<button type="button" class="lig pl-seance manquee" data-manquee="${esc(p.id)}" aria-haspopup="dialog">${dedans}</button>`;
    if (p.etat !== "aujourdhui") return `<button type="button" class="lig pl-seance prevue" data-seance="${esc(p.id)}" aria-haspopup="dialog">${dedans}${visage(coach)}${UI.icone("chevron", "fin")}</button>`;
    const { demarrer } = V().liens(p);
    return `<div class="lig pl-seance prevue"><button type="button" class="pl-quoi" data-seance="${esc(p.id)}" aria-haspopup="dialog">${dedans}${visage(coach)}</button>${UI.bouton({ libelle: T("demarrer"), genre: rang ? "second" : "principal", seance: true, petit: true, href: demarrer.href, attrs: { ...demarrer.attrs, "aria-label": T("demarrerQuoi", { quoi: V().nom(p) }) } })}</div>`;
  }
  function jourHtml(j, c) {
    const d = date(j.jour), long = V().jourLong(j.jour);
    const seules = c.seules.get(j.jour) || [], avec = ensemble(j, seules, c.sur);
    const seances = [...j.faites.map(faite), ...j.prevues.filter((p) => p !== avec).map((p, i) => prevue(p, c.sur.get(p.id), i)), ...seules.map((s) => coachSeul(s, avec))].join("");
    const dedans = seances || (j.passe ? `<div class="lig pl-repos"><span class="c t-secondaire">${ecrire(T("repos"))}</span></div>`
      : `<button type="button" class="lig pl-repos" data-prevoir="${j.jour}" aria-haspopup="dialog" aria-label="${esc(T("prevoirLe", { jour: long }))}"><span class="c t-secondaire">${ecrire(T("repos"))}</span>${UI.icone("plus", "fin")}</button>`);
    return `<li class="pl-jour${j.aujourdhui ? " auj" : ""}${j.passe && !seances ? " sans" : ""}" data-jour="${j.jour}"${j.aujourdhui ? ' aria-current="date"' : ""}><p class="pl-date"><span aria-hidden="true">${ecrire(majuscule(d.toLocaleDateString("fr-FR", { weekday: "short" })).replace(".", ""))}<b>${d.getDate()}</b></span>${cache(long)}</p><div class="pl-suite">${dedans}</div></li>`;
  }
  const joursHtml = (s, { vide = false } = {}) => `<ol class="pl-jours${vide ? " rien" : ""}">${((c) => s.jours.map((j) => jourHtml(j, c)))(duCoach(s.jours)).join("")}</ol>`;

  /* ---------- Le mois ---------- */
  const PLACES = 2;
  const adresseSemaine = (jour, today) => `/prevoir?vue=semaine&semaine=${W().daysBetween(W().weekOf(jour), W().weekOf(today)) / 7}`;
  const famille = (id) => ` data-famille="${esc(S().familyOf(id))}"`;
  const puceCoach = (s) => `<a class="pl-puce prevue" href="/coaching"${famille(s.sport)} data-du-coach="${esc(s.etat)}" data-seance-coach="${esc(s.id)}" data-le="${esc(s.jour)}" aria-haspopup="dialog" draggable="false">${visuel(s.sport)}<span>${ecrire(s.titre)}</span>${visage(s.coach)}</a>`;
  function puce(x, coach = "") {
    if (x.log) {
      const m = mesureDe(x.log);
      return `<a class="pl-puce faite"${famille(x.log.sport)} href="/journal?session=${encodeURIComponent(W().sessionId(x.log))}" data-open="${esc(W().sessionId(x.log))}" draggable="false">${visuel(x.log.sport)}<span>${ecrire(m || S().label(x.log.sport))}</span>${cache(`${S().label(x.log.sport)}, ${T("faite")}`)}</a>`;
    }
    const manquee = x.etat === "manquee", dit = `${visuel(x.sport)}<span>${ecrire(x.note || V().mesure(x) || N().nomCourt(x.sport))}</span>${cache([S().label(x.sport), T(x.etat === "manquee" ? "manquee" : "prevue")].join(", "))}${visage(coach)}`;
    if (manquee) return `<button type="button" class="pl-puce manquee" data-manquee="${esc(x.id)}" aria-haspopup="dialog">${dit}</button>`;
    return `<button type="button" class="pl-puce prevue${x.etat === "aujourdhui" ? " auj" : ""}" data-seance="${esc(x.id)}" draggable="true" aria-haspopup="dialog" aria-keyshortcuts="Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown" aria-describedby="pl-aide">${dit}</button>`;
  }
  function caseLarge(j, today, c) {
    const tout = [...j.faites.map((x) => puce(x)), ...j.prevues.map((p) => puce(p, c.sur.get(p.id))), ...(c.seules.get(j.jour) || []).map(puceCoach)], avenir = j.jour >= today, long = V().jourLong(j.jour), montrees = tout.length > PLACES ? PLACES - 1 : PLACES;
    return `<td data-jour="${j.jour}"${avenir ? " data-depot" : ""} class="${[j.dehors ? "dehors" : "", j.aujourdhui ? "auj" : ""].filter(Boolean).join(" ")}"${j.aujourdhui ? ' aria-current="date"' : ""}><div class="pl-case"><p class="pl-num"><span aria-hidden="true">${date(j.jour).getDate()}</span><span class="hors-ecran">${esc(long)}</span></p>${avenir ? UI.boutonIcone({ icone: "plus", nom: T("prevoirLe", { jour: long }), attrs: { "data-prevoir": j.jour, "aria-haspopup": "dialog" } }) : ""}${tout.slice(0, montrees).join("")}${tout.length > montrees ? `<a class="pl-autres" href="${esc(adresseSemaine(j.jour, today))}">${ecrire(T("autres", { n: tout.length - montrees }))}</a>` : ""}</div></td>`;
  }
  /** Au téléphone, un jour montre ses sports et ouvre sa semaine. */
  function caseEtroite(j, today, c) {
    const tout = [...j.faites.map(({ log }) => ({ sport: log.sport, faite: true })), ...j.prevues.filter((p) => p.etat !== "manquee"), ...(c.seules.get(j.jour) || [])], dit = [V().jourLong(j.jour), ...tout.map((x) => `${S().label(x.sport)} ${T(x.faite ? "faite" : "prevue")}`)].join(", ");
    return `<td data-jour="${j.jour}" class="${[j.dehors ? "dehors" : "", j.aujourdhui ? "auj" : ""].filter(Boolean).join(" ")}"${j.aujourdhui ? ' aria-current="date"' : ""}><a class="pl-case" href="${esc(adresseSemaine(j.jour, today))}" aria-label="${esc(dit)}"><span class="pl-num">${date(j.jour).getDate()}</span><span class="pl-signes" aria-hidden="true">${tout.slice(0, PLACES).map((x) => `<span class="carre ${x.faite ? "fait" : "prevu"}" data-famille="${UI.famille(S().familyOf(x.sport))}">${UI.icone(S().iconOf(x.sport))}</span>`).join("")}</span></a></td>`;
  }
  function moisHtml(m, { today, large = false }) {
    const c = duCoach(m.semaines.flat()), noms = m.semaines[0].map((j) => date(j.jour)), corps = m.semaines.map((s) => `<tr>${s.map((j) => (large ? caseLarge : caseEtroite)(j, today, c)).join("")}</tr>`).join("");
    return `<table class="pl-mois${large ? " large" : ""}" data-rangs="${m.semaines.length}"><caption class="hors-ecran">${esc(nomMois(m.mois, today))}</caption><thead><tr>${noms.map((d) => `<th scope="col"><abbr title="${esc(d.toLocaleDateString("fr-FR", { weekday: "long" }))}">${ecrire(large ? d.toLocaleDateString("fr-FR", { weekday: "short" }) : d.toLocaleDateString("fr-FR", { weekday: "narrow" }))}</abbr></th>`).join("")}</tr></thead><tbody>${corps}</tbody></table>${large ? `<p class="hors-ecran" id="pl-aide">${esc(T("deplacerAide"))}</p>` : ""}`;
  }

  /* ---------- Autour des jours ---------- */
  const signe = (nom) => `<span class="sp">${UI.icone(nom)}</span>`;
  /** Le carnet n'est pas arrivé et cet appareil n'en a aucune copie. relit : la nouvelle lecture est partie. */
  const panneHtml = (relit) => (relit ? UI.squelette({ nombre: 1 }) : `<div role="status">${UI.vide({ phrase: texte("accueil.panne"), bouton: { libelle: texte("commun.reessayer"), genre: "second", attrs: { "data-relire": true } } })}</div>`);
  /** objectifs : en cours, l'échéance la plus proche d'abord ; mene : où mènent les séances déjà prévues ; perdu : sans le carnet, aucun nombre ;
      illisibles : les objectifs ne se sont pas lus, ce qui n'est pas « aucun objectif ». */
  function basHtml({ objectifs = [], programme = null, modeles = "", perdu = false, illisibles = false }) {
    const o = objectifs[0], rangs = [];
    if (o) {
      // Plusieurs objectifs : la rangée ouvre leur liste, et le dit au lecteur d'écran.
      const autres = objectifs.length - 1, titre = o.objectif.title, detail = perdu ? "" : o.mene ? T("objectifMene", { n: o.mene.seances, valeur: O().valeur(o.etat.mesure, o.mene.valeur) }) : O().reste(o.etat);
      rangs.push(UI.rangee({ visuel: signe("target"), titre, detail, href: autres ? "/objectifs" : `/objectifs?objectif=${encodeURIComponent(o.objectif.id)}`,
        attrs: { "data-objectif": o.objectif.id, ...(autres ? { "aria-label": [titre, detail, T("tousObjectifs", { n: autres })].filter(Boolean).join(", ") } : {}) } }));
    }
    if (illisibles) rangs.push(UI.rangee({ visuel: signe("target"), titre: texte("objectifs.panne"), detail: texte("commun.reessayer"), action: true, attrs: { "data-relire-objectifs": true } }));
    if (programme) {
      const p = programme, ici = p.state === "active" && p.currentIndex >= 0, n = ici ? (p.weeks[p.currentIndex].days || []).filter(Boolean).length : 0;
      rangs.push(UI.rangee({ visuel: signe("route"), titre: ici ? T("programme", { nom: p.title, n: p.currentIndex + 1, de: p.weeks.length }) : p.title, detail: ici ? (n ? T("programmeSeances", { n }) : "") : T("programmeAvenir", { jour: V().jourLong(p.start) }), href: `/prevoir?programme=${encodeURIComponent(p.id)}`, attrs: { "data-programme": p.id } }));
    } else if (modeles) rangs.push(modeles);
    // Puis de quoi créer. Sans la liste des objectifs, on propose d'abord de la relire.
    if (!illisibles) rangs.push(UI.rangee({ visuel: signe("target"), titre: T("nouvelObjectif"), href: "/objectifs?nouveau", attrs: { "data-nouvel-objectif": true } }));
    if (!programme && !modeles) rangs.push(UI.rangee({ visuel: signe("route"), titre: T("nouveauProgramme"), href: "/prevoir?programme=nouveau", attrs: { "data-nouveau-programme": true } }));
    return rangs.join("");
  }
  /** « Semaine dernière : 3 sur 4, 3 h 10 » : une ligne, le lundi, jusqu'à ce qu'elle soit ouverte. */
  function lundiHtml(r) {
    if (!r?.faites) return "";
    const fait = r.sur > r.faites ? T("sur", { n: r.faites, de: r.sur }) : T("faites", { n: r.faites });
    return UI.rangee({ titre: T("lundi", { fait: [fait, r.minutes ? F().duration(r.minutes) : ""].filter(Boolean).join(", ") }), action: true, attrs: { "data-lundi": true, "aria-haspopup": "dialog", class: undefined } });
  }

  const api = { nomSemaine, nomMois, compte, compteMois, joursHtml, moisHtml, basHtml, lundiHtml, panneHtml, adresseSemaine };
  root.TitanPlanning = api;
  if (typeof module !== "undefined") module.exports = api;
  if (typeof document === "undefined") return;

  /* ---------- La page ---------- */
  const zone = document.getElementById("prevoir"), outils = document.querySelector("[data-outils]"), h1 = document.querySelector(".asc-page-head > h1"), NOM = h1?.innerHTML || "";
  if (!zone) return;
  // large : une seule ligne en tête, et le titre de la page est la période que l'on voit. Plus étroit, la période a sa barre sous « Planning ».
  const grand = matchMedia("(min-width: 1100px)"), large = matchMedia("(min-width: 1000px)"), LOIN = 25;
  let contexte = null, objectifs = [], illisibles = false, sequence = 0, attendu = false, vus = "", panne = "";
  const lireAdresse = () => {
    const q = new URLSearchParams(location.search), n = Math.trunc(Number(q.get("semaine"))) || 0, m = q.get("mois") || "";
    return { programme: q.get("programme") || q.get("comparer") || (q.has("programmes") ? "tous" : ""), vue: q.get("vue") === "mois" || q.get("vue") === "semaine" ? q.get("vue") : q.has("semaine") ? "semaine" : "", recul: Math.max(-LOIN, Math.min(LOIN, n)), mois: /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? m : "" };
  };
  let ou = lireAdresse();
  // « Ma séance est prévue plus tard » (premier écran, R8) ou « Prévoir » un modèle (N2) : la feuille s'ouvre seule, une fois, sur demain.
  // L'adresse ne le garde pas.
  let demandee = null;
  { const q = new URLSearchParams(location.search); if (q.get("seance") === "demain") { const n = (nom) => { const v = Number(q.get(nom)); return v > 0 && Number.isFinite(v) ? v : null; }; demandee = { sport: q.get("sport") || "", minutes: n("minutes"), km: n("km"), note: (q.get("note") || "").slice(0, 80) }; for (const nom of ["seance", "sport", "minutes", "km", "note"]) q.delete(nom); history.replaceState(history.state, "", `${location.pathname}${q.size ? `?${q}` : ""}${location.hash}`); } }
  // Le programme et la comparaison ont leurs propres écrans, à la même adresse : ouverts depuis le Planning, ils y ramènent, sur ordinateur aussi.
  if (ou.programme) return void document.querySelector("[data-retour]")?.classList.remove("coq-etroit");

  const courant = (c) => Boolean(c) && contexte === c && c.compte === D()?.owner() && c.client === root.titanClient && c.epoque === root.titanAccountTransition?.epoch && !root.titanAccountTransition?.active;
  function oublier() {
    sequence++; contexte = null; objectifs = []; illisibles = false; panne = "";
    zone.innerHTML = UI.ouverture(zone, { nombre: 7 });
    if (outils) outils.innerHTML = "";
    titrer();
    zone.removeAttribute("data-pret");
    zone.setAttribute("aria-busy", "true");
  }
  function adopter() {
    if (courant(contexte)) return contexte;
    if (contexte || zone.hasAttribute("data-pret")) oublier();
    if (!D()?.owner() || root.titanAccountTransition?.active) return null;
    contexte = { compte: D().owner(), client: root.titanClient, epoque: root.titanAccountTransition?.epoch };
    // L'adresse vaut pour le compte qui l'a ouverte ; un autre compte commence par sa semaine en cours.
    if (vus && vus !== contexte.compte) aller({ recul: 0, mois: "" }, { garder: true });
    vus = contexte.compte;
    return contexte;
  }
  const aujourdhui = () => F().dateKey(new Date());
  const vue = () => ou.vue || (grand.matches ? "mois" : "semaine");
  const lundi = () => W().addDays(W().weekOf(aujourdhui()), -7 * ou.recul);
  const fuseau = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return null; } };
  const lireSemaine = (k) => { const v = D().weekPlan(date(k)); return { vue: v, s: P().semaine(v, K().activeLogs(D().logs(), new Date()), { today: aujourdhui(), zone: fuseau() }) }; };
  const inconnu = () => !D().logs().length && !D().isGuest() && !root.titanCloudHistoryLoadedAt;

  /** Change de semaine, de mois ou de vue. L'adresse suit, sans ajouter une page à l'historique. */
  function aller(plus, { garder = false } = {}) {
    Object.assign(ou, plus);
    ou.recul = Math.max(-LOIN, Math.min(LOIN, ou.recul));
    const q = new URLSearchParams();
    if (ou.vue && ou.vue !== (grand.matches ? "mois" : "semaine")) q.set("vue", ou.vue);
    if (vue() === "semaine" && ou.recul) q.set("semaine", String(ou.recul));
    if (vue() === "mois" && ou.mois && ou.mois !== aujourdhui().slice(0, 7)) q.set("mois", ou.mois);
    history.replaceState(history.state, "", `${location.pathname}${q.size ? `?${q}` : ""}${garder ? location.hash : ""}`);
  }
  const partie = (nom) => /** @type {HTMLElement} */ (zone.querySelector(`[data-partie="${nom}"]`));
  function charpente() {
    if (zone.hasAttribute("data-pret")) return;
    zone.innerHTML = `${["lundi", "barre", "jours", "bas"].map((n) => `<div data-partie="${n}"></div>`).join("")}<p class="hors-ecran" role="status" data-annonce></p>`;
    zone.setAttribute("data-pret", "");
  }
  const dire = (t) => { const a = zone.querySelector("[data-annonce]"); if (a) a.textContent = t; };

  const fleche = (sens, nom) => UI.boutonIcone({ icone: sens < 0 ? "chevronLeft" : "chevron", nom, attrs: { "data-sens": sens } });
  const PREVOIR = { "data-prevoir": "", "aria-haspopup": "dialog" };
  const bascule = () => { const vers = vue() === "mois" ? "semaine" : "mois"; return UI.bouton({ libelle: T(vers === "mois" ? "vueMois" : "vueSemaine"), genre: "second", petit: true, attrs: { "data-vers": vers } }); };
  /** La période, déjà écrite en HTML, comme son compte ; ou ce que le lecteur d'écran en entend, sans balise. */
  const mois = () => nomMois(ou.mois || aujourdhui().slice(0, 7), aujourdhui());
  const periode = () => (vue() === "mois" ? ecrire(mois()) : nomSemaine(lundi())), periodeDite = () => (vue() === "mois" ? mois() : nomSemaine(lundi(), true));
  const titrePeriode = () => document.getElementById("pl-titre");
  /** Le titre de la page : « Planning » au téléphone ; la période en grand, « Planning, » restant dit au lecteur d'écran. */
  function titrer() {
    if (!h1) return;
    UI.poser(h1, large.matches ? `<span class="hors-ecran">${NOM}, </span>${periode()}` : NOM);
    if (large.matches) { h1.id = "pl-titre"; h1.tabIndex = -1; } else { h1.removeAttribute("id"); h1.removeAttribute("tabindex"); }
  }
  /** La barre se pose sous le titre ; en grand, ses commandes rejoignent la ligne du titre. seul : aucun autre bouton plein sur la page ;
      la séance du jour, ou le grand « Prévoir une séance » d'une semaine vide, passe avant. */
  function barre(titre, sous, { ici, noms, seul = true }) {
    const nom = `<h2 class="t-section" id="pl-titre" tabindex="-1">${titre}</h2>`, detail = sous ? `<p class="t-secondaire">${sous}</p>` : "", fleches = `<div class="pl-fleches">${fleche(-1, noms[0])}${fleche(1, noms[1])}</div>`, retour = ici ? "" : UI.bouton({ libelle: T("retour"), genre: "texte", petit: true, attrs: { "data-ici": true } });
    const ajouter = large.matches ? UI.bouton({ libelle: T("prevoir"), genre: seul ? "principal" : "second", icone: "plus", petit: true, attrs: PREVOIR }) : UI.boutonIcone({ icone: "plus", nom: T("prevoirSeance"), attrs: PREVOIR });
    titrer();
    if (outils) UI.poser(outils, large.matches ? `${fleches}${retour}${detail}${bascule()}${ajouter}` : `${bascule()}${ajouter}`);
    UI.poser(partie("barre"), large.matches ? "" : `<div class="pl-barre"><div class="c">${nom}${detail}</div>${retour}${fleches}</div>`);
  }

  /** Une séance à faire aujourd'hui est pleine : « Démarrer » dans la semaine, son nom dans le mois. */
  const aFaire = (jours) => jours.some((j) => j.prevues.some((p) => p.etat === "aujourdhui"));
  function dessiner() {
    if (!adopter() || !root.state?.user || !K()) return;
    const perdu = inconnu();
    if (perdu && !panne && navigator.onLine) return;
    charpente();
    const today = aujourdhui(), enMois = vue() === "mois", schedule = root.state.user.schedule || {};
    zone.dataset.vue = enMois ? "mois" : "semaine";
    const cetteSemaine = lireSemaine(W().weekOf(today)), programme = (D().blocks?.() || []).filter((b) => ["active", "upcoming"].includes(b.state)).sort((a, b) => a.start.localeCompare(b.start))[0] || null;
    // Sans le carnet, on sait ce qui est prévu, pas ce qui a été fait : ni jour passé, ni séance dite manquée, ni nombre.
    const connus = (jours) => (perdu ? jours.map((j) => ({ ...j, prevues: j.prevues.filter((p) => p.etat !== "manquee") })) : jours), haut = perdu ? panneHtml(panne === "relit") : "";
    // Ce qui parle d'une semaine se lit dans les deux vues : l'ordinateur ouvre le mois d'office.
    const decide = (k) => `${root.TitanBilanSemaine?.choixHtml(k) || ""}${root.TitanComparer?.suiviHtml(D().scenarioFollowUp(k)) || ""}`, arrivent = (jour, cle) => (!perdu && partielle(jour) ? `<p class="t-secondaire" role="status" data-partielle>${ecrire(T(cle))}</p>` : "");
    if (enMois) {
      const cle = ou.mois || today.slice(0, 7), ici = cle === today.slice(0, 7), m = P().mois(schedule, K().activeLogs(D().logs(), new Date()), { mois: cle, today, zone: fuseau(), pauses: D().cadenceSettings().pauses });
      UI.poser(partie("lundi"), haut || (ici ? lundiHtml(semaineDerniere(today)) : ""));
      barre(periode(), compteMois(m), { ici, noms: [T("moisAvant"), T("moisApres")], seul: !grand.matches || !aFaire(m.semaines.flat()) });
      UI.poser(partie("jours"), `${ici ? pauseHtml(cetteSemaine.vue) : ""}${moisHtml({ ...m, semaines: m.semaines.map(connus) }, { today, large: grand.matches })}${arrivent(m.semaines[0][0].jour, "partielleMois")}`);
      UI.poser(partie("bas"), (ici ? decide(W().weekOf(today)) : "") + basHtml({ objectifs: enCours(cetteSemaine.s), programme, perdu, illisibles }));
    } else {
      const k = lundi(), { vue: v, s } = ou.recul ? lireSemaine(k) : cetteSemaine, rien = !perdu && !ou.recul && !s.prevues && !s.faites && !programme, jours = perdu ? connus(s.jours.filter((j) => !j.passe)) : s.jours;
      const derniere = haut || ou.recul ? "" : lundiHtml(semaineDerniere(today));
      UI.poser(partie("lundi"), haut || derniere);
      barre(periode(), perdu ? "" : compte(s, Boolean(derniere)), { ici: !ou.recul, noms: [T("avant"), T("apres")], seul: !rien && !aFaire(jours) });
      UI.poser(partie("jours"), `${pauseHtml(v)}${jours.length ? joursHtml({ jours }, { vide: rien }) : ""}${arrivent(k, "partielle")}${rien ? UI.bouton({ libelle: T("prevoirSeance"), attrs: { "data-prevoir": "", "aria-haspopup": "dialog" } }) : ""}`);
      UI.poser(partie("bas"), `${decide(k)}${ou.recul > 0 ? "" : basHtml({ objectifs: enCours(cetteSemaine.s), programme, perdu, illisibles, modeles: rien ? root.TitanProgramme.modelesHtml({ logs: D().logs(), favoris: root.state?.user?.favoriteSports, schedule: root.state?.user?.schedule || {}, today }) : "" })}`);
    }
    zone.setAttribute("aria-busy", "false");
    if (demandee) { const voulue = demandee; demandee = null; requestAnimationFrame(() => { if (courant(contexte)) V().ouvrir({ jour: W().addDays(aujourdhui(), 1), ...voulue, surFin: revenir("[data-prevoir]") }); }); }
    setTimeout(() => void coachs(), 0);
  }
  /** Après l'affichage : une séance que le coach a annulée libère sa ligne ; un appareil qui ne sait rien du coach le demande, une fois. */
  async function coachs() {
    const c = contexte, M = root.TitanCoachMemoire;
    if (!M || !courant(c) || !root.titanCloudHistoryLoadedAt) return;
    M.nettoyer(c.compte);
    if ((await M.apprendre()) && courant(c)) redessiner();
  }
  /** Une semaine que cet appareil n'a pas encore chargée le dit : ses jours vides ne sont pas des jours de repos. */
  function partielle(k) {
    const H = root.TitanHistoryWindow, c = root.titanHistoryCoverageOf?.(root.state?.user?.id) || null;
    return Boolean(H?.covers) && !H.covers(c, Date.parse(`${k}T00:00:00`));
  }
  const pauseHtml = (v) => (v.paused ? `<div class="lig pl-pause"><span class="c t-ligne">${ecrire(T("pause"))}</span>${v.week >= W().weekOf(aujourdhui()) ? UI.bouton({ libelle: T("reprendre"), genre: "second", petit: true, attrs: { "data-pause": v.week } }) : ""}</div>` : "");
  const enCours = (s) => {
    const A = root.TitanAccueil, prevues = s.jours.flatMap((j) => j.prevues), logs = D().logs();
    return objectifs.filter((g) => g && !g.archived_at).map((g) => { const etat = A.objectif(g, logs); return { objectif: g, etat, mene: A.avecPrevues(g, etat, prevues, logs) }; }).filter((x) => x.etat.etat === "encours")
      .sort((a, b) => String(a.objectif.end_date).localeCompare(String(b.objectif.end_date)) || b.etat.part - a.etat.part);
  };

  /* ---------- Le lundi ---------- */
  const CLE_LUNDI = () => `titan_semaine_vue:${D().owner()}`;
  function semaineDerniere(today) {
    if (W().dayIndex(today) !== 0) return null;
    try { if (localStorage.getItem(CLE_LUNDI()) === today) return null; } catch { /* sans mémoire, la ligne reste la journée */ }
    const { s } = lireSemaine(W().addDays(today, -7));
    return { faites: s.faites, sur: s.prevues + s.enPlus, minutes: Math.round(s.jours.flatMap((j) => j.faites).reduce((n, x) => n + (K().minutesOf(x.log).minutes || 0), 0)) };
  }

  /* ---------- Les gestes ---------- */
  function redessiner() {
    if (attendu) return;
    attendu = true;
    requestAnimationFrame(() => { attendu = false; dessiner(); });
  }
  async function lireObjectifs(force = illisibles) {
    const c = adopter(), n = ++sequence;
    if (!c) return;
    let lus = [], rate = false;
    try { lus = await D().goals({ force }); rate = D().goalsFailed?.() === true; } catch { rate = true; }
    if (!courant(c) || n !== sequence) return;
    illisibles = rate; objectifs = Array.isArray(lus) ? lus : [];
    redessiner();
  }
  async function relire() {
    const c = contexte;
    if (!courant(c) || panne === "relit") return;
    panne = "relit"; dessiner();
    try { await root.syncWithSupabase?.(); } catch { /* la phrase revient */ }
    if (!courant(c)) return;
    panne = inconnu() ? "oui" : ""; dessiner();
    if (document.activeElement === document.body) /** @type {HTMLElement | null} */ (zone.querySelector("[data-relire]") || titrePeriode())?.focus({ preventScroll: true });
  }
  /** La séance prévue que nomme une rangée, relue au moment du geste. */
  function trouver(id) {
    const k = String(id).slice(0, 10), { vue: v, s } = lireSemaine(k);
    return { prevue: s.jours.flatMap((j) => j.prevues).find((p) => p.id === id) || null, v };
  }
  /** Après une feuille, la rangée a pu être redessinée : le clavier revient sur elle, ou sur le jour. */
  const revenir = (selecteur) => () => requestAnimationFrame(() => requestAnimationFrame(() => { if (document.activeElement === document.body && !document.querySelector("dialog[open]")) /** @type {HTMLElement | null} */ (document.querySelector(selecteur) || titrePeriode())?.focus({ preventScroll: true }); }));
  /** Le premier jour libre à partir d'aujourd'hui : « + » le propose. */
  function jourLibre() {
    const today = aujourdhui();
    for (let i = 0; i < 14; i++) { const k = W().addDays(today, i), j = lireSemaine(k).s.jours[W().dayIndex(k)]; if (!j.faites.length && !j.prevues.length) return k; }
    return today;
  }
  function ouvrirSeance(id) {
    const { prevue: p, v } = trouver(id), surFin = revenir(`[data-seance="${CSS.escape(id)}"], [data-manquee="${CSS.escape(id)}"]`);
    if (!p) return redessiner();
    const changer = (x) => V().ouvrir({ jour: x.jour, prevue: x, surFin }), du = duCoach(lireSemaine(W().weekOf(p.jour)).s.jours).seances.get(id);
    // La séance d'un coach s'ouvre sur ce qu'il a écrit ; la changer reste à un toucher.
    if (du && root.TitanCoachFiche) return ficheCoach({ seance: du, prevue: p, changer, surFin });
    if (p.etat !== "manquee") return changer(p);
    const logs = new Map(D().logs().map((l) => [W().sessionId(l), l])), autres = v.extra.map((e) => e.id).filter((x) => !p.candidats.includes(x));
    V().deplacee(p, [...p.candidats, ...autres].map((x) => logs.get(x)).filter(Boolean).slice(0, 4), { surFin });
  }
  function ficheCoach(o) { const c = contexte; return root.TitanCoachFiche.ouvrir({ ...o, encore: () => courant(c) }); }
  /** La séance d'un coach qui n'a pas de ligne au planning. Sans la fiche, le lien mène à Mon coach. */
  function ouvrirDuCoach(e, { seanceCoach: id, le }) {
    if (!root.TitanCoachFiche || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const seance = (duCoach(lireSemaine(W().weekOf(le)).s.jours).seules.get(le) || []).find((s) => s.id === id);
    e.preventDefault();
    if (!seance) return redessiner();
    ficheCoach({ seance, surFin: revenir(`[data-seance-coach="${CSS.escape(id)}"]`) });
  }
  function deplacer(id, jour) {
    const c = contexte, today = aujourdhui();
    if (!courant(c)) return;
    if (jour < today) return dire(T("passe"));
    const { prevue: p } = trouver(id);
    if (!p || p.jour === jour) return;
    let r;
    try { r = P().reporter(root.state.user.schedule || {}, id, jour, { today }); } catch (e) { return void UI.message({ texte: T(`erreurs.${/PLEINE/.test(e.message) ? "pleine" : "non"}`) }); }
    D().scenarioSave(r.schedule);
    // Le mois peut avoir changé : la case d'arrivée reste à l'écran.
    if (vue() === "mois" && !zone.querySelector(`[data-jour="${jour}"]`)) aller({ mois: jour.slice(0, 7) });
    dessiner();
    dire(T("depose", { quoi: V().nom(p), jour: V().jourLong(jour) }));
    /** @type {HTMLElement | null} */ (zone.querySelector(`[data-seance="${CSS.escape(r.id)}"]`))?.focus({ preventScroll: true });
  }

  const clic = (e) => {
    const b = e.target instanceof Element ? e.target.closest(["relire", "relire-objectifs", "prevoir", "seance", "seance-coach", "manquee", "sens", "ici", "vers", "demarrer", "pause", "lundi", "choix-bilan"].map((n) => `[data-${n}]`).join()) : null;
    if (!(b instanceof HTMLElement) || !courant(contexte)) return;
    const d = b.dataset;
    if (d.demarrer) { if (!e.button && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) V().confier(d, contexte.compte); return; }
    if (d.seanceCoach) return ouvrirDuCoach(e, d);
    if ("relire" in d) return void relire();
    if ("relireObjectifs" in d) return void lireObjectifs(true).then(revenir("[data-relire-objectifs], [data-objectif], [data-nouvel-objectif]"));
    if ("prevoir" in d) return void V().ouvrir({ jour: d.prevoir || jourLibre(), surFin: revenir(`[data-prevoir="${d.prevoir}"], [data-jour="${d.prevoir}"] button`) });
    if (d.seance || d.manquee) return ouvrirSeance(d.seance || d.manquee);
    if (d.sens) {
      const sens = Number(d.sens);
      if (vue() === "mois") { const m = date(`${ou.mois || aujourdhui().slice(0, 7)}-01`); m.setMonth(m.getMonth() + sens); aller({ mois: F().dateKey(m).slice(0, 7) }); } else aller({ recul: ou.recul - sens });
      dessiner();
      return dire(periodeDite());
    }
    if ("ici" in d) { aller({ recul: 0, mois: "" }); dessiner(); return void /** @type {HTMLElement | null} */ (titrePeriode())?.focus({ preventScroll: true }); }
    if (d.vers) { aller({ vue: d.vers, recul: 0, mois: "" }); dessiner(); return void /** @type {HTMLElement | null} */ (document.querySelector("[data-vers]"))?.focus({ preventScroll: true }); }
    if (d.pause) return void D().togglePause(d.pause);
    if (d.choixBilan) return void root.TitanBilanSemaine.annuler(d.choixBilan);
    if ("lundi" in d) {
      // Les nombres se lisent avant de noter la lecture : après, la ligne du lundi n'existe plus.
      const nombres = semaineDerniere(aujourdhui());
      if (!nombres) return dessiner();
      try { localStorage.setItem(CLE_LUNDI(), aujourdhui()); } catch { /* la ligne reviendra */ }
      return void root.TitanBilanSemaine.ouvrir(W().addDays(aujourdhui(), -7), { nombres, surFin: () => { dessiner(); revenir("#pl-titre")(); } });
    }
  };
  zone.addEventListener("click", clic);
  outils?.addEventListener("click", clic);

  /* Déplacer dans le mois : à la souris, ou avec Maj et une flèche. */
  let porte = "";
  zone.addEventListener("dragstart", (e) => {
    const b = e.target instanceof Element ? e.target.closest("[data-seance]") : null;
    if (!(b instanceof HTMLElement) || !e.dataTransfer) return;
    porte = b.dataset.seance || "";
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", porte);
    zone.toggleAttribute("data-porte", true);
  });
  const caseDe = (e) => (porte && e.target instanceof Element ? /** @type {HTMLElement | null} */ (e.target.closest("[data-depot]")) : null);
  const eteindre = () => zone.querySelectorAll(".vise").forEach((x) => x.classList.remove("vise"));
  zone.addEventListener("dragover", (e) => { const c = caseDe(e); if (!c) return eteindre(); e.preventDefault(); if (!c.classList.contains("vise")) { eteindre(); c.classList.add("vise"); } });
  zone.addEventListener("drop", (e) => { const c = caseDe(e); if (!c) return; e.preventDefault(); const id = porte; porte = ""; eteindre(); zone.removeAttribute("data-porte"); deplacer(id, c.dataset.jour || ""); });
  zone.addEventListener("dragend", () => { porte = ""; eteindre(); zone.removeAttribute("data-porte"); });
  zone.addEventListener("keydown", (e) => {
    const b = e.shiftKey && e.target instanceof Element ? e.target.closest("[data-seance][draggable]") : null, pas = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!(b instanceof HTMLElement) || !pas) return;
    e.preventDefault();
    deplacer(b.dataset.seance || "", W().addDays(b.closest("[data-jour]")?.getAttribute("data-jour") || aujourdhui(), pas));
  });

  /* ---------- Ce qui réveille l'écran ---------- */
  root.addEventListener("titan:history-updated", () => { void lireObjectifs(); redessiner(); });
  for (const ev of ["titan:pending-changed", "pageshow"]) root.addEventListener(ev, redessiner);
  root.addEventListener("popstate", () => { ou = lireAdresse(); redessiner(); });
  root.addEventListener("titan:account-changing", oublier);
  root.addEventListener("titan:account-changed", () => { void lireObjectifs(); redessiner(); });
  root.addEventListener("titan:history-error", () => { panne = "oui"; redessiner(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) redessiner(); });
  for (const m of [grand, large]) m.addEventListener("change", redessiner);
  titrer();
  const partir = () => { S()?.ensure?.(); void lireObjectifs(); dessiner(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(partir, 0)); else setTimeout(partir, 0);
})(typeof window === "undefined" ? globalThis : window);
