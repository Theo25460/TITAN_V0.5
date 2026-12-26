/* TITAN · Prévoir une séance (HUMAN DESIGN III, lot L4 : PLA-02, PLA-06). Une feuille : le jour, le sport, une durée ou une distance,
   « Chaque semaine ». La même sert à changer une séance prévue, à la reporter, à la retirer. js/core/prevision.js écrit ; ici, on choisit
   et on dit. Le Planning, l'Accueil, un objectif et le programme ouvrent cette feuille. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, texte } = UI;
  const T = (cle, v) => texte(`planning.${cle}`, v);
  const F = () => root.TitanFormat, S = () => root.TitanSports, N = () => root.TitanNouvelle, D = () => root.TitanData, P = () => root.TitanPrevision;
  const date = (k) => new Date(`${k}T12:00:00`);
  const majuscule = (s) => s.charAt(0).toLocaleUpperCase("fr-FR") + s.slice(1);
  /** « vendredi 25 décembre » */
  const jourLong = (k) => date(k).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }).replace(/ 1 /, " 1er ");
  /** « demain », sinon « vendredi 25 décembre ». */
  const jourDit = (k, today) => (k === root.TitanWeekPlan.addDays(today, 1) ? T("demain") : jourLong(k));
  const jourNom = (k) => date(k).toLocaleDateString("fr-FR", { weekday: "long" });
  const visuel = (id, cadre = false) => UI.sport({ icone: S().iconOf(id), famille: S().familyOf(id), cadre });
  const connu = (id) => Boolean(id && root.SPORTS_CONFIG?.[id]);

  /* ---------- Les mots ---------- */
  /** « de course », « d'escalade ». Un sigle garde ses majuscules ; un h ne s'élide que là où il est muet. */
  function de(nom) {
    const mot = dansPhrase(nom);
    return /^([aeiouàâéèêëîïôûœ]|halt|hipp|hydro)/i.test(mot) ? `d’${mot}` : `de ${mot}`;
  }
  /** « 45 min » ou « 8 km ». */
  const mesure = (p) => (p.km ? F().distance(p.km) : p.minutes ? F().duration(p.minutes) : "");
  const phrase = (v) => (!connu(v.sport) ? T("prevoirSeance") : mesure(v) ? T("prevoirQuoi", { mesure: mesure(v), de: de(N().nomCourt(v.sport)) }) : T("prevoirSport", { sport: N().nomCourt(v.sport) }));
  /** « course à pied », dans une phrase ; un sigle garde ses majuscules. */
  const dansPhrase = (mot) => (/^\p{Lu}{2}/u.test(mot) ? mot : mot.charAt(0).toLocaleLowerCase("fr-FR") + mot.slice(1));
  /** Le nom d'une séance prévue, et ce qui le précise. */
  const nom = (p) => p.note || S().label(p.sport);
  const detail = (p) => [mesure(p), p.note ? S().label(p.sport).toLocaleLowerCase("fr-FR") : ""].filter(Boolean).join(", ");

  /* ---------- Les mesures proposées ---------- */
  const DUREES = [15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300, 360], KMS = [3, 5, 8, 10, 15, 20, 30, 40, 50, 60, 80, 100, 120, 150, 200];
  const AU_DEPART = { running: 8, trail: 10, walking: 5, hiking: 10, cycling: 30, gravel: 30, mountain_bike: 20 };
  const proche = (liste, v) => liste.reduce((b, x, i) => (Math.abs(x - v) < Math.abs(liste[b] - v) ? i : b), 0);
  const milieu = (liste) => (liste.length ? [...liste].sort((a, b) => a - b)[Math.floor(liste.length / 2)] : 0);
  const entre = (i, a, b) => Math.min(b, Math.max(a, i));
  /** Trois durées autour de celle d'habitude ; deux distances pour un sport qui se compte en kilomètres. */
  function mesures(sport, logs = []) {
    const siennes = (logs || []).filter((l) => l?.sport === sport).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 8);
    const temps = siennes.map((l) => root.TitanProgress.minutesOf(l)).filter((m) => m.minutes && !m.estimated).map((m) => m.minutes);
    const i = entre(proche(DUREES, milieu(temps) || 45), 1, DUREES.length - 2);
    const liste = [i - 1, i, i + 1].map((k) => ({ minutes: DUREES[k], km: null, libelle: F().duration(DUREES[k]), habitude: k === i }));
    if (root.SPORTS_CONFIG?.[sport]?.unit !== "km") return liste;
    const j = entre(proche(KMS, milieu(siennes.map((l) => (l.unit === "km" ? Number(l.val) : 0)).filter((v) => v > 0)) || AU_DEPART[sport] || 10), 0, KMS.length - 2);
    return [...liste, ...[j, j + 1].map((k) => ({ minutes: null, km: KMS[k], libelle: F().distance(KMS[k]), habitude: false }))];
  }
  const habituelle = (liste) => liste.find((m) => m.habitude) || liste[0];

  /* ---------- Le contenu ---------- */
  /** Sept sports, celui qui est choisi compris, puis tous les autres. */
  function sports(choisi, { logs = [], favoris = [] } = {}) {
    const huit = N().huitSports({ logs, favoris });
    return (choisi && !huit.slice(0, 7).includes(choisi) ? [choisi, ...huit] : huit).slice(0, 7);
  }
  const tuiles = (v, o) => {
    const liste = sports(v.sport, o), actif = liste.includes(v.sport) ? v.sport : "";
    return `<div class="grille4 pv-sports"><div class="choix pv-radios" role="radiogroup" aria-label="${esc(T("sport"))}">${liste.map((id, i) => `<button type="button" role="radio" data-choix="${esc(id)}" aria-checked="${id === actif}" tabindex="${actif ? (id === actif ? 0 : -1) : i ? -1 : 0}">${visuel(id, true)}<span class="t-etiquette">${ecrire(N().nomCourt(id))}</span></button>`).join("")}</div><button type="button" class="pv-tous" data-tous aria-haspopup="dialog" aria-label="${esc(texte("nouvelle.tousTitre"))}"><span class="sp cadre">${UI.icone("search")}</span><span class="t-etiquette">${ecrire(T("tous"))}</span></button></div>`;
  };
  const nombre = (v) => (v || v === 0 ? String(v).replace(".", ",") : "");
  const puces = (v, o) => (connu(v.sport) ? `<div class="puces" role="group" aria-label="${esc(T("mesure"))}">${mesures(v.sport, o.logs).map((m) => UI.filtre({ libelle: m.libelle, actif: !v.autre && ((m.minutes || null) === (v.minutes || null)) && ((m.km || null) === (v.km || null)), attrs: { "data-minutes": m.minutes, "data-km": m.km } })).join("")}${UI.filtre({ libelle: T("autre"), actif: v.autre, attrs: { "data-autre": true } })}</div>${v.autre ? `<div class="pv-autre">${UI.champ({ id: "pv-minutes", libelle: T("minutes"), valeur: nombre(v.minutes), unite: "min", clavier: "numeric" })}${root.SPORTS_CONFIG?.[v.sport]?.unit === "km" ? UI.champ({ id: "pv-km", libelle: T("distance"), valeur: nombre(v.km), unite: "km" }) : ""}</div>` : ""}` : "");
  const repeter = (v) => (v.sansRepetition ? "" : UI.interrupteur({ libelle: T("chaque"), detail: v.jour ? T("tousLes", { jour: jourNom(v.jour) }) : "", coche: v.chaque, attrs: { "data-chaque": true } }));
  /** v : ce qui est choisi. o : { logs, favoris, today }. */
  const contenu = (v, o) => `<form class="pv" novalidate><div data-pv="sports">${tuiles(v, o)}</div><div data-pv="mesures">${puces(v, o)}</div>
    <div data-pv="jour"${v.fixe ? " hidden" : ""}>${UI.champ({ id: "pv-jour", libelle: T("jour"), valeur: v.jour, type: "date", taille: "texte", clavier: "", attrs: { min: o.today, required: true } })}</div>
    <div data-pv="chaque">${repeter(v)}</div>
    <div data-pv="note">${UI.champ({ id: "pv-note", libelle: T("nom"), valeur: v.note, gris: T("nomExemple"), taille: "texte", clavier: "text", attrs: { maxlength: 70 } })}</div><button type="submit" hidden></button></form>`;

  /** @returns {null | { champ: string, phrase: string }} */
  function verifier(v, today) {
    const non = (champ, cle) => ({ champ, phrase: T(`erreurs.${cle}`) });
    if (!connu(v.sport)) return non("sport", "sport");
    if (v.autre && v.minutes !== null && v.minutes !== undefined && !(v.minutes >= 5 && v.minutes <= 600)) return non("minutes", "minutes");
    if (v.autre && v.km !== null && v.km !== undefined && !(v.km >= 0.1 && v.km <= 999)) return non("km", "distance");
    return /^\d{4}-\d{2}-\d{2}$/.test(v.jour || "") && v.jour >= today ? null : non("jour", "jour");
  }

  /* ---------- Partir ---------- */
  /** « Démarrer » et « Déjà fait » : la page suivante trouve la séance prête. Sans mémoire du navigateur, le lien ouvre le bon sport. */
  const liens = (p) => ({
    demarrer: { href: `/seance-live?sport=${encodeURIComponent(p.sport)}`, attrs: { "data-demarrer": p.sport, "data-minutes": p.minutes || null } },
    dejaFait: { href: `/training?sport=${encodeURIComponent(p.sport)}`, attrs: { "data-deja": p.sport, "data-minutes": p.minutes || null, "data-km": p.km || null } },
  });
  function confier(d, compte) {
    const poser = (cle, valeur) => { try { sessionStorage.setItem(cle, JSON.stringify(valeur)); } catch { /* le lien suffit */ } };
    if (d.demarrer) poser("titan_direct_depart", { compte, sport: d.demarrer, minutes: Number(d.minutes) || 0, at: Date.now() });
    else if (d.deja && (d.minutes || d.km)) poser("titan_duplicate_session", { ownerId: compte, log: { sport: d.deja, ...(d.km ? { val: Number(d.km), unit: "km" } : { val: Number(d.minutes), unit: "min" }), details: d.minutes ? { duration: Number(d.minutes) } : {} }, routine: null, replaces: null });
  }

  const api = { sports, tuiles, mesures, habituelle, mesure, nom, detail, de, dansPhrase, phrase, contenu, verifier, jourLong, jourDit, jourNom, liens, confier };
  root.TitanPrevoir = api;
  if (typeof module !== "undefined") module.exports = api;
  if (typeof document === "undefined") return;

  /* ---------- La feuille ---------- */
  let ouverte = null;
  const contexte = () => ({ compte: D().owner(), client: root.titanClient, epoque: root.titanAccountTransition?.epoch });
  const courant = (c) => c.compte === D().owner() && c.client === root.titanClient && c.epoque === root.titanAccountTransition?.epoch && !root.titanAccountTransition?.active;
  const aujourdhui = () => F().dateKey(new Date());
  const lireNombre = (champ) => { const s = champ.value.trim().replace(/\s/g, "").replace(",", "."); return s === "" ? null : Number(s); };

  /** Ce que la feuille montre au départ : la séance prévue qu'on change, sinon la dernière habitude. */
  function depart({ jour, prevue = null, sport = "", minutes = null, km = null, note = "", chaque = false, sansRepetition = false, sansJour = false }) {
    const logs = D().logs(), choisi = connu(prevue?.sport || sport) ? prevue?.sport || sport : sports("", { logs, favoris: root.state?.user?.favoriteSports })[0] || "";
    const v = { fixe: sansJour, jour, sport: choisi, minutes: prevue?.minutes ?? minutes, km: prevue?.km ?? km, note: prevue?.note ?? note, chaque, sansRepetition, autre: false };
    const liste = connu(choisi) ? mesures(choisi, logs) : [], connue = liste.some((m) => (m.minutes || null) === (v.minutes || null) && (m.km || null) === (v.km || null));
    if (!prevue && !v.minutes && !v.km && liste.length) Object.assign(v, { minutes: habituelle(liste).minutes, km: null });
    else if ((v.minutes || v.km) && !connue) v.autre = true;
    return v;
  }

  /** Ouvre la feuille. prevue : la séance à changer. surChoix(v) : l'appelant garde lui-même la réponse (le jour d'un programme) ; sans
      lui, la feuille écrit dans le planning, et surPose(id) dit laquelle. */
  function ouvrir({ jour = aujourdhui(), prevue = null, titre = "", surChoix = null, surPose = null, surFin = null, retirable = Boolean(prevue), ...reste } = {}) {
    if (ouverte?.open || !D()?.owner() || root.titanAccountTransition?.active) return null;
    S().ensure(); // la feuille peut s'ouvrir seule, avant que l'écran ait complété la liste des sports
    const c = contexte(), today = aujourdhui(), o = { logs: D().logs(), favoris: root.state?.user?.favoriteSports, today };
    const manquee = prevue && prevue.jour < today, v = depart({ jour: manquee ? today : jour, prevue, ...reste, chaque: prevue && !surChoix ? P().chaqueSemaine(root.state.user.schedule || {}, prevue.id) : false });
    if (manquee) v.chaque = false;
    // Dans une semaine de programme, ses jours sont écrits : « chaque semaine » n'y changerait rien.
    const sansQuestion = v.sansRepetition, relireRepetition = () => { v.sansRepetition = sansQuestion || (!surChoix && P().enProgramme(root.state.user.schedule || {}, v.jour)); };
    relireRepetition();
    // Un refus se lit au-dessus du bouton : dans la forme, le bouton collé en bas le couvrait.
    const pied = `<p class="pv-erreur" role="alert" data-erreur></p>${UI.bouton({ libelle: prevue || surChoix ? T("enregistrer") : phrase(v), attrs: { "data-poser": true } })}${retirable ? UI.bouton({ libelle: T("retirer"), genre: "texte", attrs: { "data-retirer": true } }) : ""}`;
    const d = UI.feuille({ titre: titre || majuscule(jourLong(v.jour)), espace: "planning", contenu: contenu(v, o), pied, surFermeture: () => { if (ouverte === d) ouverte = null; surFin?.(); } });
    d.classList.add("prevoir");
    ouverte = d;
    const forme = d.querySelector("form"), partie = (n) => forme.querySelector(`[data-pv="${n}"]`), erreur = d.querySelector("[data-erreur]");
    const permis = () => { if (courant(c) && d.open) return true; d.close(); return false; };
    const dire = () => { const b = d.querySelector("[data-poser] span"); if (b && !prevue && !surChoix) b.innerHTML = ecrire(phrase(v)); };
    const relire = () => {
      const m = forme.querySelector("#pv-minutes"), k = forme.querySelector("#pv-km");
      if (v.autre) { v.minutes = m ? lireNombre(m) : null; v.km = k ? lireNombre(k) : null; }
      v.jour = forme.querySelector("#pv-jour").value; v.note = forme.querySelector("#pv-note").value.trim();
    };
    const CHAMPS = { sport: "[data-tous]", minutes: "#pv-minutes", km: "#pv-km", jour: "#pv-jour" };
    const effacerErreur = () => { erreur.textContent = ""; for (const x of forme.querySelectorAll("[aria-invalid]")) { x.removeAttribute("aria-invalid"); x.removeAttribute("aria-errormessage"); x.closest(".champ")?.classList.remove("e"); } };
    /** Le champ refusé est marqué, relié à sa phrase, et l'écran va jusqu'à lui. */
    const refuser = ({ champ, phrase: dit }) => {
      effacerErreur();
      erreur.id = "pv-erreur"; erreur.textContent = UI.insecables(dit);
      const el = /** @type {HTMLElement | null} */ (forme.querySelector(CHAMPS[champ]));
      if (champ !== "sport") { el?.setAttribute("aria-invalid", "true"); el?.setAttribute("aria-errormessage", "pv-erreur"); el?.closest(".champ")?.classList.add("e"); }
      el?.focus();
    };
    const choisirSport = (id) => {
      const avant = mesure(v);
      v.sport = id;
      // Une mesure gardée ne convient peut-être plus au nouveau sport : l'habitude de ce sport la remplace, sauf si elle a été écrite.
      if (!v.autre || !avant) Object.assign(v, { ...{ minutes: null, km: null }, minutes: habituelle(mesures(id, o.logs)).minutes, autre: false });
      else if (root.SPORTS_CONFIG[id].unit !== "km") v.km = null;
      partie("mesures").innerHTML = puces(v, o);
      effacerErreur(); dire();
    };
    forme.addEventListener("titan:choix", (e) => { if (permis()) choisirSport(/** @type {CustomEvent} */ (e).detail.choix); });
    forme.addEventListener("input", (e) => {
      if (!(e.target instanceof HTMLInputElement) || !permis()) return;
      relire(); effacerErreur();
      if (e.target.id === "pv-jour" && v.jour) { const t = d.querySelector(".feuille-tete h2"); if (!titre && t) t.innerHTML = ecrire(majuscule(jourLong(v.jour))); relireRepetition(); partie("chaque").innerHTML = repeter(v); }
      if (e.target.matches("[data-chaque]")) v.chaque = e.target.checked;
      dire();
    });
    d.addEventListener("click", async (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-tous], [data-minutes], [data-km], [data-autre], [data-poser], [data-retirer]") : null;
      if (!(b instanceof HTMLElement) || !permis()) return;
      if (b.hasAttribute("data-tous")) { relire(); return void N().tous({ choisir: (id) => { if (!permis()) return; partie("sports").innerHTML = tuiles({ ...v, sport: id }, o); choisirSport(id); /** @type {HTMLElement | null} */ (forme.querySelector(`[data-choix="${CSS.escape(id)}"]`))?.focus(); } }); }
      if (b.hasAttribute("data-autre")) { v.autre = !v.autre; if (!v.autre) Object.assign(v, { minutes: habituelle(mesures(v.sport, o.logs)).minutes, km: null }); partie("mesures").innerHTML = puces(v, o); dire(); return void /** @type {HTMLElement | null} */ (forme.querySelector(v.autre ? "#pv-minutes" : "[data-autre]"))?.focus(); }
      if (b.matches(".puce")) {
        // Toucher la mesure déjà choisie la retire : une séance peut se prévoir sans mesure.
        const m = { minutes: Number(b.dataset.minutes) || null, km: Number(b.dataset.km) || null }, retirer = b.getAttribute("aria-pressed") === "true";
        Object.assign(v, retirer ? { minutes: null, km: null } : m, { autre: false });
        partie("mesures").innerHTML = puces(v, o);
        dire();
        return void /** @type {HTMLElement | null} */ (forme.querySelector(`.puce[data-${m.km ? "km" : "minutes"}="${m.km || m.minutes}"]`))?.focus();
      }
      if (b.hasAttribute("data-retirer")) return void (surChoix ? (d.close(), surChoix(null)) : (await retirer(prevue, c)) && d.close());
      poser();
    });
    forme.addEventListener("submit", (e) => { e.preventDefault(); if (permis()) poser(); });
    /** « Chaque jeudi » a déjà sa séance : la remplacer, ou prévoir celle-ci une seule fois. Rien ne s'efface sans le dire. */
    async function demanderPlace(choix) {
      const tenue = P().occupante(root.state.user.schedule || {}, choix);
      if (!tenue) return choix;
      const j = jourNom(v.jour), r = await UI.choisir({ titre: T("dejaChaque", { jour: j, quoi: P().lireMesure(tenue).note || dansPhrase(S().label(tenue.sport)) }), actif: "", espace: "planning", options: [{ id: "remplacer", libelle: T("remplacerChaque", { jour: j }) }, { id: "une", libelle: T("uneSeuleFois") }] });
      return !r || !permis() ? null : r === "remplacer" ? { ...choix, remplacer: true } : { ...choix, chaque: false };
    }
    async function poser() {
      relire();
      const faute = verifier(v, surChoix ? "0000-00-00" : today);
      if (faute) return refuser(faute);
      if (surChoix) { d.close(); return surChoix({ sport: v.sport, minutes: v.minutes, km: v.km, note: v.note }); }
      const demande = { jour: v.jour, sport: v.sport, minutes: v.minutes, km: v.km, note: v.note, chaque: v.chaque && !v.sansRepetition, remplace: prevue?.id || "" };
      const choix = demande.chaque ? await demanderPlace(demande) : demande;
      if (!choix) return;
      let r;
      try { r = P().prevoir(root.state.user.schedule || {}, choix, { today }); }
      catch (err) { erreur.textContent = UI.insecables(T(`erreurs.${/PLEINE/.test(err.message) ? "pleine" : "non"}`)); return; }
      surPose?.(r.id);
      D().scenarioSave(r.schedule);
      d.close();
      const posee = { id: r.id, jour: v.jour, sport: v.sport, minutes: v.minutes, km: v.km, note: v.note };
      UI.message({ ...(root.TitanProchaine && !choix.chaque ? { action: { libelle: T("calendrier.mien"), faire: () => { if (courant(c)) void auCalendrier(posee); } } } : {}), texte: !choix.chaque ? T("posee", { jour: jourLong(v.jour) }) : T(P().programmeApres(r.schedule, v.jour) ? "poseeChaqueSauf" : "poseeChaque", { jour: jourNom(v.jour) }) });
    }
    return d;
  }

  /** Le calendrier de la personne, avec ses propres rappels : TITAN lui remet un fichier et n'envoie rien. Le Planning garde un jour, pas
      une heure : elle se choisit ici. */
  async function auCalendrier(p) {
    const c = contexte(), heures = { matin: "08:00", midi: "12:30", soir: "18:00", journee: "" };
    const r = await UI.choisir({ titre: T("calendrier.titre"), actif: "", espace: "planning", options: Object.keys(heures).map((id) => ({ id, libelle: T(`calendrier.${id}`) })) });
    if (!r || !courant(c)) return false;
    const fichier = root.TitanProchaine.calendrier({ id: p.id, jour: p.jour, titre: [nom(p), mesure(p)].filter(Boolean).join(", "), minutes: p.minutes, heure: heures[r], adresse: `${location.origin}/prevoir` });
    const url = URL.createObjectURL(new Blob([fichier], { type: "text/calendar;charset=utf-8" })), a = document.createElement("a");
    a.href = url; a.download = `titan-${p.jour}.ics`; a.hidden = true;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    UI.message({ texte: T("calendrier.pret") });
    return true;
  }

  /** Le dit, avec « Annuler » : la séance prévue retrouve ce qu'elle avait avant ce geste. */
  function dire(phrase, id, avant, c) {
    UI.message({ texte: phrase, action: { libelle: texte("commun.annuler"), faire: () => {
      if (!courant(c)) return;
      try { D().scenarioSave(P().retablir(root.state.user.schedule || {}, id, avant, { today: aujourdhui() }).schedule); } catch { UI.message({ texte: T("erreurs.non") }); }
    } } });
  }

  /** Retire une séance prévue. Celle de chaque semaine demande laquelle : cette fois, ou toutes. @returns {Promise<boolean>} */
  async function retirer(prevue, c = contexte()) {
    const today = aujourdhui(), suivie = P().chaqueSemaine(root.state.user.schedule || {}, prevue.id);
    let chaque = false;
    if (suivie) {
      const r = await UI.choisir({ titre: T("retirerTitre"), actif: "", espace: "planning", options: [{ id: "une", libelle: T("cetteFois") }, { id: "toutes", libelle: T("chaqueFois", { jour: jourNom(F().dateKey(date(prevue.jour))) }) }] });
      if (!r || !courant(c)) return false;
      chaque = r === "toutes";
    }
    const avant = root.state.user.schedule || {};
    D().scenarioSave(P().retirer(avant, prevue.id, { today, chaque }).schedule);
    if (chaque) UI.message({ texte: T("retiree") }); else dire(T("retiree"), prevue.id, avant, c);
    return true;
  }

  /** Une séance prévue qui n'a pas eu lieu : « Déplacée ? », deux boutons, et rien si la personne ne touche pas (PLA-06).
      seances : celles de la semaine qui ne sont reliées à rien. */
  function deplacee(prevue, seances = [], { surFin = null } = {}) {
    if (ouverte?.open || !D()?.owner()) return null;
    const c = contexte(), rang = (l) => { const id = root.TitanWeekPlan.sessionId(l); return UI.rangee({ visuel: visuel(l.sport), titre: S().label(l.sport), detail: [majuscule(date(root.TitanTraining.dayOf(l)).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric" })), N().resume(l)].filter(Boolean).join(", "), action: true, chevron: false, attrs: { "data-relier": id } }); };
    const d = UI.feuille({
      titre: T("deplaceeTitre"), espace: "planning", surFermeture: () => { if (ouverte === d) ouverte = null; surFin?.(); },
      contenu: `<div class="lig pv-quoi">${visuel(prevue.sport)}<span class="c"><span class="t-ligne">${ecrire(nom(prevue))}</span><span class="t-secondaire">${ecrire([jourLong(prevue.jour), detail(prevue)].filter(Boolean).join(", "))}</span></span></div>${seances.length ? `<section class="pv-relier" aria-labelledby="pv-relier"><h3 class="t-ligne" id="pv-relier">${ecrire(T("cetait"))}</h3>${seances.map(rang).join("")}</section>` : ""}`,
      pied: `<div class="duo">${UI.bouton({ libelle: T("reporter"), attrs: { "data-reporter": true } })}${UI.bouton({ libelle: T("ignorer"), genre: "second", attrs: { "data-ignorer": true } })}</div>`,
    });
    d.classList.add("prevoir");
    ouverte = d;
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-relier], [data-reporter], [data-ignorer]") : null;
      if (!(b instanceof HTMLElement)) return;
      if (!courant(c)) return d.close();
      const today = aujourdhui(), avant = root.state.user.schedule || {};
      if (b.hasAttribute("data-reporter")) { d.addEventListener("close", () => requestAnimationFrame(() => { if (courant(c)) ouvrir({ prevue, surFin }); }), { once: true }); return d.close(); }
      if (b.hasAttribute("data-ignorer")) { D().scenarioSave(P().retirer(avant, prevue.id, { today }).schedule); d.close(); return dire(T("retiree"), prevue.id, avant, c); }
      try { D().decideOccurrence(prevue.id, { kind: "link", session: b.dataset.relier }); } catch { d.close(); return UI.message({ texte: T("erreurs.non") }); }
      d.close();
      dire(T("reliee"), prevue.id, avant, c);
    });
    return d;
  }

  root.addEventListener("titan:account-changing", () => ouverte?.close());
  Object.assign(api, { ouvrir, retirer, deplacee, auCalendrier });
})(typeof window === "undefined" ? globalThis : window);
