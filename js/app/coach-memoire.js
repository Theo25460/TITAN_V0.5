/* TITAN · Ce que cet appareil retient du coach d'un sportif (HUMAN DESIGN III, lot L8). Le Profil sait s'il y a un coach, le Planning
   met son portrait sur ses séances, sans aucune lecture de plus : la page Mon coach et la cloche déposent ici ce qu'elles viennent de lire.
   Un appareil qui ne sait rien demande une seule fois, après le premier affichage du Planning, de l'Accueil ou du Profil (apprendre) : y
   a-t-il un coach, et cette personne en accompagne-t-elle d'autres ? L'Accueil lit ensuite les messages qui attendent (nonLus).
   Par compte : le nom du coach, le titre, le sport et le jour de ses séances, et la ligne du planning où chacune est posée. Ni message, ni
   consigne, ni note. Effacé quand le suivi s'arrête, au changement de compte, à la déconnexion et par « Vider le cache ». */
(function (root) {
  "use strict";
  const CLE = "titan_mon_coach_v1:", PLACES = 40, SUIVIE = 35, COACHS = 3;
  const JOUR = /^\d{4}-\d{2}-\d{2}$/, LIGNE = /^\d{4}-\d{2}-\d{2}\/[0-6]$/;
  const PV = () => root.TitanPrevision, W = () => root.TitanWeekPlan, D = () => root.TitanData;
  const liste = (v) => (Array.isArray(v) ? v : []);
  const mot = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const aujourdhui = () => root.TitanFormat.dateKey(new Date());
  const plusTot = (jour, n) => { const d = new Date(`${jour}T12:00:00`); d.setDate(d.getDate() - n); return root.TitanFormat.dateKey(d); };
  const visiteur = (id) => !id || String(id).startsWith("guest_");
  const planning = () => root.state?.user?.schedule || {};

  /** posee : TITAN a écrit cette ligne ; sinon elle était déjà là, à la personne, sous le titre du coach (sure). ne : l'instant où la ligne
      est née, qui la suit. Avant F3, une séance du coach prenait la première ligne du même sport ce jour-là, quel que soit son titre :
      ces liaisons-là, ni posées ni sûres, ne se lisent plus. */
  const ligneLue = (l) => (l && LIGNE.test(l.id) && (l.posee === true || l.sure === true) ? { id: l.id, ne: mot(l.ne, 40), posee: l.posee === true, ...(l.posee === true ? {} : { sure: true }) } : null);
  /** Les séances à venir, proposées ou acceptées ; les consignes ne passent jamais. Une séance posée au planning reste un peu après son
      jour : sa ligne a pu partir plus loin. Annulée, elle attend que sa ligne soit retirée (nettoyer). */
  function trier(seances, today) {
    const depuis = plusTot(today, SUIVIE), encore = (s) => (s.jour >= today && (s.etat === "proposed" || s.etat === "accepted")) || (Boolean(s.ligne) && ["accepted", "cancelled", "declined"].includes(s.etat) && s.jour >= depuis);
    return liste(seances).filter((s) => s && JOUR.test(s.jour) && mot(s.sport, 80) && mot(s.titre, 100))
      .map((s) => { const ligne = ligneLue(s.ligne); return { id: mot(s.id, 64), lien: mot(s.lien, 64), titre: mot(s.titre, 100), sport: mot(s.sport, 80), jour: s.jour, etat: s.etat, ...(ligne ? { ligne } : {}) }; })
      .filter(encore).slice(0, PLACES);
  }
  /** Lu strictement : une mémoire abîmée ne dit rien. null : cet appareil ne sait pas encore. */
  function lire(id, today = aujourdhui()) {
    if (visiteur(id)) return null;
    try {
      const v = JSON.parse(root.localStorage.getItem(CLE + id) || "null");
      if (!v || !Array.isArray(v.coachs)) return null;
      const coachs = v.coachs.filter((c) => c && mot(c.id, 64)).map((c) => ({ id: mot(c.id, 64), nom: mot(c.nom, 80) })).slice(0, 5);
      return { coachs, seances: trier(v.seances, today).filter((s) => coachs.some((c) => c.id === s.lien)) };
    } catch { return null; }
  }
  /** Le rôle a été lu avec le coach : js/app/shell-nav.js sait si la personne accompagne. Un appareil d'avant F3 ne l'a pas noté. */
  const roleSu = (id) => { try { return JSON.parse(root.localStorage.getItem(CLE + id) || "null")?.role === true; } catch { return false; } };
  function ecrire(id, v) {
    try { if (v) root.localStorage.setItem(CLE + id, JSON.stringify(v.role || roleSu(id) ? { ...v, role: true } : v)); else root.localStorage.removeItem(CLE + id); } catch { /* mémoire fermée : les écrans s'en passent */ }
  }
  /** liens : les suivis où ce compte est le sportif, tels que le serveur vient de les donner. seances : { idDuLien: propositions } pour
      ceux qui viennent d'être lus ; les autres gardent les leurs. Un suivi arrêté emporte ses séances ; en pause, il emporte celles qui
      attendent une réponse, que personne ne peut plus donner. */
  function retenir(id, { liens, seances = {} }, today = aujourdhui()) {
    if (visiteur(id) || !Array.isArray(liens)) return;
    const avant = lire(id, today), coachs = liens.filter((l) => l?.id && !l.revoked_at).map((l) => ({ id: String(l.id), nom: mot(l.coach_name, 80) })).slice(0, 5);
    const enPause = new Set(liens.filter((l) => l?.paused).map((l) => String(l.id)));
    const posee = (t) => (t?.id && (avant?.seances || []).find((s) => s.id === t.id)?.ligne) || null;
    const suite = coachs.flatMap((c) => (c.id in seances
      ? liste(seances[c.id]).map((t) => ({ id: t?.id, lien: c.id, titre: t?.title, sport: t?.sport, jour: jourDe(t), etat: t?.status, ligne: posee(t) }))
      : (avant?.seances || []).filter((s) => s.lien === c.id && !(enPause.has(c.id) && s.etat === "proposed"))));
    // Un appareil qui a su qu'il y avait un coach garde « plus de coach » : le Profil propose alors d'en inviter un.
    ecrire(id, { coachs, seances: trier(suite, today), role: true });
  }
  /** Faite et reliée : elle n'attend plus, comme après une lecture du coaching. */
  function faite(id, seance) {
    const v = lire(id);
    if (v) ecrire(id, { ...v, seances: v.seances.filter((s) => s.id !== seance) });
  }
  const oublier = (id) => ecrire(id, null);
  /** Les autres comptes de cet appareil ne laissent rien. */
  function balayer(garde) {
    try { for (const cle of Object.keys(root.localStorage)) if (cle.startsWith(CLE) && cle !== CLE + (garde || "")) root.localStorage.removeItem(cle); } catch { /* rien à balayer */ }
  }
  const coachs = (id) => lire(id)?.coachs || [];

  /* ---------- Une séance du coach a une place au planning, et une seule ---------- */
  const naissance = (schedule, cle) => mot(schedule?.weeks?.[String(cle).slice(0, 10)]?.poses?.[cle]?.ne, 40);
  /** Le jour d'une séance du coach : celui où la personne l'a déplacée, sinon celui du coach. */
  const jourDe = (t) => t?.moved_date || t?.planned_date;
  /** La séance t vient d'être acceptée, et la ligne cle du planning est la sienne. */
  function lier(id, t, cle, posee, today = aujourdhui()) {
    const v = lire(id, today), ligne = { id: cle, ne: naissance(planning(), cle), posee, ...(posee ? {} : { sure: true }) };
    if (!v || !t?.id) return;
    const s = { id: t.id, lien: t.link_id || v.seances.find((x) => x.id === t.id)?.lien, titre: t.title, sport: t.sport, jour: jourDe(t), etat: "accepted", ligne };
    ecrire(id, { ...v, seances: trier([...v.seances.filter((x) => x.id !== t.id), s], today) });
  }
  /** La ligne gardée pour cette proposition, ou null. */
  const ligneDe = (id, proposition) => lire(id)?.seances.find((s) => s.id === proposition)?.ligne || null;
  const lignes = (id) => (lire(id)?.seances || []).flatMap((s) => (s.ligne ? [identite(planning(), s.ligne)] : []));
  /** Où est la ligne maintenant : née à cet instant, elle a pu changer de place. "" : elle n'existe plus. */
  function identite(schedule, { id, ne }) {
    if (!ne || naissance(schedule, id) === ne) return id;
    for (const s of Object.values(schedule?.weeks || {})) for (const [cle, p] of Object.entries(s?.poses || {})) if (p?.ne === ne) return cle;
    return "";
  }
  const vivante = (schedule, cle) => Boolean(cle) && W().decisionOf(schedule?.weeks?.[cle.slice(0, 10)], cle)?.kind !== "skip";
  /** Le titre du coach, tel qu'une ligne du planning le garde. */
  const memeTitre = (p, s) => p.sport === s.sport && [p.note, PV().ecrireMesure(p.km ? { km: p.km, note: p.note } : { note: p.note }).note].includes(PV().ecrireMesure({ note: s.titre }).note);
  /** Ce que des jours du planning montrent du coach. sur : la ligne, puis le nom du coach ; seances : la ligne, puis la séance du coach ;
      seules : le jour, puis les séances qui n'ont pas de ligne. Posée ici, une séance suit sa ligne : déplacée, elle est là-bas ; retirée,
      elle n'est nulle part. Posée sur un autre appareil, le même titre et le même sport dans la semaine suffisent. Le même sport ce
      jour-là ne suffit pas : c'est la séance de la personne, et celle du coach a sa ligne. Un jour passé ne montre rien. */
  function placer(id, jours, schedule = planning(), today = aujourdhui()) {
    const v = lire(id, today), sur = new Map(), seules = new Map(), seances = new Map();
    if (!v?.seances.length) return { sur, seules, seances };
    const montres = jours.filter((j) => !j.passe && j.jour >= today), dit = (s) => v.coachs.find((c) => c.id === s.lien)?.nom || "";
    const prendre = (s, juste) => { const p = montres.flatMap((j) => j.prevues).find((x) => !sur.has(x.id) && juste(x)); if (p) { sur.set(p.id, dit(s)); seances.set(p.id, { ...s, coach: dit(s) }); } return Boolean(p); };
    const acceptees = v.seances.filter((s) => s.etat === "accepted"), sues = acceptees.filter((s) => s.ligne), autres = acceptees.filter((s) => !s.ligne), perdues = [];
    for (const s of sues) {
      const cle = identite(schedule, s.ligne);
      if (vivante(schedule, cle)) prendre(s, (p) => p.id === cle && p.sport === s.sport); else perdues.push(s);
    }
    // Partie dans une autre semaine, la ligne y est née à nouveau : son titre la dit.
    for (const s of perdues) prendre(s, (p) => memeTitre(p, s));
    const reste = autres.filter((s) => !prendre(s, (p) => W().weekOf(p.jour) === W().weekOf(s.jour) && memeTitre(p, s)));
    for (const s of [...reste, ...v.seances.filter((x) => x.etat === "proposed")]) {
      const j = montres.find((x) => x.jour === s.jour);
      if (j && (s.etat === "proposed" || !j.faites.some(({ log }) => log.sport === s.sport))) seules.set(s.jour, [...(seules.get(s.jour) || []), { ...s, coach: dit(s) }]);
    }
    return { sur, seules, seances };
  }
  const joursDe = (jour, today) => PV().semaine(D().weekPlan(new Date(`${jour}T12:00:00`)), D().logs(), { today, zone: null }).jours;
  const prevuesDu = (jour, today) => joursDe(jour, today).find((j) => j.jour === jour)?.prevues || [];
  /** La séance t peut-elle prendre son jour ? « deja » : elle y est, sous son titre (la). « occupee » : la personne y a déjà ce sport
      (autres), elle choisit. « libre », « passee », ou « non » : cet écran ne peut pas écrire le planning. */
  function place(id, t, today = aujourdhui()) {
    const jour = jourDe(t), non = (etat) => ({ etat, la: null, autres: [] });
    if (!PV() || !D()?.weekPlan || !JOUR.test(jour || "") || !root.SPORTS_CONFIG?.[t.sport]) return non("non");
    if (jour < today) return non("passee");
    const jours = joursDe(jour, today), { sur, seances } = placer(id, jours, planning(), today), s = { titre: t.title, sport: t.sport };
    const du = jours.find((j) => j.jour === jour)?.prevues || [], sienne = jours.flatMap((j) => j.prevues).find((p) => seances.get(p.id)?.id === t.id), libres = du.filter((p) => p.sport === t.sport && !sur.has(p.id));
    const la = sienne || libres.find((p) => memeTitre(p, s)) || null;
    return la ? { etat: "deja", la, autres: [] } : { etat: libres.length ? "occupee" : "libre", la: null, autres: libres };
  }
  /** Pose la séance acceptée à son jour, sous son titre, et retient sa ligne. remplace : la séance de la personne qu'elle prend, sur son
      choix ; sans lui, les deux restent. "posee", "deja", "pleine", "passee" ou "non". */
  function poser(id, t, { remplace = "" } = {}, today = aujourdhui()) {
    try {
      const { etat, la } = place(id, t, today);
      if (etat === "non" || etat === "passee") return etat;
      if (la) { if (!ligneDe(id, t.id)) lier(id, t, la.id, false, today); return "deja"; }
      const r = PV().prevoir(planning(), { jour: jourDe(t), sport: t.sport, note: t.title, remplace }, { today });
      D().scenarioSave(r.schedule);
      lier(id, t, r.id, true, today);
      return "posee";
    } catch (e) { return /PLEINE/.test(e?.message || "") ? "pleine" : "non"; }
  }
  /** La règle, à un seul endroit : TITAN ne retire et ne déplace que la ligne identique à celle qu'il poserait pour cette séance. Même
      sport, même jour, même note, mêmes minutes, mêmes km, et pas « chaque semaine ». cle : cette ligne-là, sinon la première qui convient.
      Rend sa clé, ou "" : la ligne est à la personne, elle reste. */
  function ligneIntacte(schedule, { titre, sport, jour }, cle = "", today = aujourdhui()) {
    const m = PV().lireMesure(PV().ecrireMesure({ note: titre }));
    return prevuesDu(jour, today).find((p) => (!cle || p.id === cle) && p.sport === sport && p.note === m.note && p.minutes === m.minutes && p.km === m.km && !PV().chaqueSemaine(schedule, p.id))?.id || "";
  }
  /** Partie dans une autre semaine, la ligne y est née à nouveau : son titre la dit, comme pour le portrait (placer). */
  const partieAilleurs = (schedule, s, today) => Object.keys(schedule?.weeks || {}).some((lundi) => W().addDays(lundi, 6) >= today
    && PV().semaine(D().weekPlan(new Date(`${lundi}T12:00:00`)), D().logs(), { today, zone: null }).jours.some((j) => j.jour >= today && j.prevues.some((p) => memeTitre(p, s))));
  /** Refusée, sur un appareil qui ne sait pas quelle ligne est la sienne : la ligne intacte de ce jour-là s'en va. */
  function retirerDuPlanning(id, t, today = aujourdhui()) {
    const schedule = planning(), jour = jourDe(t), cle = jour >= today && ligneIntacte(schedule, { titre: t.title, sport: t.sport, jour }, "", today);
    if (cle && !lignes(id).includes(cle)) D().scenarioSave(PV().retirer(schedule, cle, { today }).schedule);
  }
  /** La séance acceptée change de jour ou de titre : sa ligne intacte la suit. Changée ou prévue par la personne, elle reste.
      "suit", "reste", ou "" : rien ne change au planning. */
  function suivre(id, avant, apres, today = aujourdhui()) {
    const vise = { jour: jourDe(apres), sport: apres.sport, note: apres.title };
    if (!PV() || !D()?.weekPlan || (jourDe(avant) === vise.jour && avant.title === vise.note && avant.sport === vise.sport)) return "";
    const schedule = planning(), sue = ligneDe(id, avant.id), prises = lignes(id), cle = sue ? identite(schedule, sue) : "";
    const s = { titre: avant.title, sport: avant.sport, jour: jourDe(avant) };
    if (sue && !vivante(schedule, cle)) return partieAilleurs(schedule, s, today) ? "reste" : "";
    const sienne = !sue || sue.posee ? ligneIntacte(schedule, s, cle, today) : "";
    if (sienne && (sue || !prises.includes(sienne))) try {
      const r = PV().prevoir(schedule, { ...vise, remplace: sienne }, { today });
      D().scenarioSave(r.schedule);
      lier(id, apres, r.id, true, today);
      return "suit";
    } catch { return "reste"; } // un jour passé, une semaine pleine
    return sue || prevuesDu(s.jour, today).some((p) => memeTitre(p, s)) ? "reste" : "";
  }
  /** Annulée par le coach, ou refusée : la ligne que TITAN avait posée et que la personne n'a pas touchée s'en va (ligneIntacte). Toute
      autre reste, sans portrait. Le planning du compte doit être arrivé : rien ne s'écrit sur une vieille copie. */
  function nettoyer(id, today = aujourdhui()) {
    const v = lire(id, today), finies = (v?.seances || []).filter((s) => s.etat === "cancelled" || s.etat === "declined");
    if (!finies.length || !PV() || !D()?.weekPlan || D().owner?.() !== id || !root.titanCloudHistoryLoadedAt || root.titanAccountTransition?.active) return;
    const schedule = planning(), intactes = finies.filter((s) => s.ligne.posee && s.jour >= today).map((s) => { const cle = identite(schedule, s.ligne); return cle && ligneIntacte(schedule, s, cle, today); }).filter(Boolean);
    ecrire(id, { ...v, seances: v.seances.filter((s) => !finies.includes(s)) });
    if (intactes.length) D().scenarioSave(intactes.reduce((suite, cle) => PV().retirer(suite, cle, { today }).schedule, schedule));
  }

  /* ---------- Un appareil neuf ---------- */
  const inscriptible = () => { try { root.localStorage.setItem(`${CLE}essai`, "1"); root.localStorage.removeItem(`${CLE}essai`); return true; } catch { return false; } };
  let demande = "";
  /** Le compte du moment, et de quoi savoir s'il est toujours là quand le serveur répond. */
  function contexte() {
    const id = root.state?.user?.id, client = root.titanClient, epoque = root.titanAccountTransition?.epoch;
    return { id, client, encore: () => id === root.state?.user?.id && client === root.titanClient && epoque === root.titanAccountTransition?.epoch && !root.titanAccountTransition?.active };
  }
  /** Accompagner : une offre de coach, ou un suivi actif. La règle de coaching.js (coachAccess) et de la cloche. */
  const accompagne = (id, s) => Boolean(s?.plan) || liste(s?.links).some((l) => l?.coach_id === id && !l.paused);
  /** Cet appareil ne sait pas s'il y a un coach, ou si la personne accompagne : une lecture, et la réponse se garde, même « aucun coach ».
      Tant qu'elle est là, plus rien n'est demandé. Rend vrai quand la mémoire vient d'arriver. */
  async function apprendre() {
    const { id, client, encore } = contexte(), savait = lire(id);
    if (visiteur(id) || demande === id || !client?.rpc || !root.navigator?.onLine || !encore() || (savait && roleSu(id)) || !inscriptible()) return false;
    demande = id;
    const portail = async (p_action, p_data = {}) => { const { data, error } = await client.rpc("titan_coach_portal", { p_action, p_data }); if (error) throw error; return data; };
    try {
      const s = await portail("snapshot"), liens = liste(s?.links).filter((l) => l.athlete_id === id);
      if (!encore()) return false;
      root.titanShellNav?.coach?.(id, accompagne(id, s));
      if (savait) { retenir(id, { liens }); return true; } // ses séances sont déjà là : seul le rôle manquait
      const lus = await Promise.allSettled(liens.filter((l) => !l.paused).slice(0, COACHS).map(async (l) => [l.id, (await portail("assignments", { link_id: l.id, offset: 0 }))?.rows]));
      // La page Mon coach, ouverte ailleurs, a pu écrire entre-temps : sa lecture est plus récente.
      if (!encore() || lire(id)) return false;
      retenir(id, { liens, seances: Object.fromEntries(lus.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []))) });
      return true;
    } catch { return false; }
  }
  /** Les conversations non lues, des deux côtés : { coachs: [{ id, nom }], sportifs: n }. Une lecture, et seulement pour un compte dont cet
      appareil sait qu'il a un coach ou qu'il accompagne. La cloche en garde le nombre. null : rien à dire, ou pas de réponse. */
  async function nonLus() {
    const { id, client, encore } = contexte(), siens = coachs(id), coach = root.titanShellNav?.estCoach?.(root.state?.user) === true;
    if (visiteur(id) || (!siens.length && !coach) || root.titanFlags?.enabled?.("screens.coachtools", false) !== true || !client?.rpc || !root.navigator?.onLine || !encore()) return null;
    try {
      const { data, error } = await client.rpc("titan_coach_unread_v1", {});
      if (error || !encore() || !data || typeof data !== "object" || Array.isArray(data)) return null;
      const attend = Object.keys(data).filter((l) => Number(data[l]) > 0), nom = (l) => siens.find((c) => c.id === l);
      // Un suivi que cet appareil ne connaît pas : un sportif pour un coach, sinon un coach accepté sur un autre appareil.
      const lus = { coachs: attend.filter((l) => nom(l) || !coach).map((l) => nom(l) || { id: l, nom: "" }), sportifs: coach ? attend.filter((l) => !nom(l)).length : 0 };
      root.titanShellNav?.avis?.(id, { messages: attend.length });
      return lus;
    } catch { return null; }
  }

  root.TitanCoachMemoire = { lire, retenir, faite, oublier, balayer, coachs, lier, ligneDe, lignes, place, placer, poser, retirerDuPlanning, suivre, nettoyer, apprendre, nonLus };
  if (typeof module !== "undefined") module.exports = root.TitanCoachMemoire;
  if (typeof root.addEventListener !== "function") return;
  root.addEventListener("titan:account-changing", () => balayer(root.titanAccountTransition?.owner));
  root.addEventListener("titan:account-changed", () => balayer(root.state?.user?.id));
})(typeof window === "undefined" ? globalThis : window);
