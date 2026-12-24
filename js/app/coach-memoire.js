/* TITAN · Ce que cet appareil retient du coach d'un sportif (HUMAN DESIGN III, lot L8). Le Profil sait s'il y a un coach, le Planning
   met son portrait sur ses séances, sans aucune lecture de plus : la page Mon coach et la cloche déposent ici ce qu'elles viennent de lire.
   Par compte : le nom du coach, le titre, le sport et le jour de ses séances. Ni message, ni consigne, ni note. Une séance passée ne
   ressort jamais. Effacé quand le suivi s'arrête, au changement de compte, à la déconnexion et par « Vider le cache ». */
(function (root) {
  "use strict";
  const CLE = "titan_mon_coach_v1:", PLACES = 40;
  const JOUR = /^\d{4}-\d{2}-\d{2}$/;
  const liste = (v) => (Array.isArray(v) ? v : []);
  const mot = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const aujourdhui = () => root.TitanFormat.dateKey(new Date());
  const visiteur = (id) => !id || String(id).startsWith("guest_");

  /** Seules les séances à venir, proposées ou acceptées, restent ; les consignes ne passent jamais. */
  function trier(seances, today) {
    return liste(seances).filter((s) => s && JOUR.test(s.jour) && s.jour >= today && (s.etat === "proposed" || s.etat === "accepted") && mot(s.sport, 80) && mot(s.titre, 100))
      .map((s) => ({ lien: mot(s.lien, 64), titre: mot(s.titre, 100), sport: mot(s.sport, 80), jour: s.jour, etat: s.etat })).slice(0, PLACES);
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
  function ecrire(id, v) {
    try { if (v) root.localStorage.setItem(CLE + id, JSON.stringify(v)); else root.localStorage.removeItem(CLE + id); } catch { /* mémoire fermée : les écrans s'en passent */ }
  }
  /** liens : les suivis où ce compte est le sportif, tels que le serveur vient de les donner. seances : { idDuLien: propositions } pour
      ceux qui viennent d'être lus ; les autres gardent les leurs. Un suivi arrêté emporte ses séances. */
  function retenir(id, { liens, seances = {} }, today = aujourdhui()) {
    if (visiteur(id) || !Array.isArray(liens)) return;
    const avant = lire(id, today), coachs = liens.filter((l) => l?.id && !l.revoked_at).map((l) => ({ id: String(l.id), nom: mot(l.coach_name, 80) })).slice(0, 5);
    const suite = coachs.flatMap((c) => (c.id in seances
      ? liste(seances[c.id]).map((t) => ({ lien: c.id, titre: t?.title, sport: t?.sport, jour: t?.planned_date, etat: t?.status }))
      : (avant?.seances || []).filter((s) => s.lien === c.id)));
    // Un appareil qui a su qu'il y avait un coach garde « plus de coach » : le Profil propose alors d'en inviter un.
    ecrire(id, { coachs, seances: trier(suite, today) });
  }
  const oublier = (id) => ecrire(id, null);
  /** Les autres comptes de cet appareil ne laissent rien. */
  function balayer(garde) {
    try { for (const cle of Object.keys(root.localStorage)) if (cle.startsWith(CLE) && cle !== CLE + (garde || "")) root.localStorage.removeItem(cle); } catch { /* rien à balayer */ }
  }
  const coachs = (id) => lire(id)?.coachs || [];
  /** Les séances d'un jour, avec le nom de leur coach. */
  function duJour(id, jour, today = aujourdhui()) {
    const v = lire(id, today);
    return (v?.seances || []).filter((s) => s.jour === jour).map((s) => ({ ...s, coach: v.coachs.find((c) => c.id === s.lien)?.nom || "" }));
  }

  root.TitanCoachMemoire = { lire, retenir, oublier, balayer, coachs, duJour };
  if (typeof module !== "undefined") module.exports = root.TitanCoachMemoire;
  if (typeof root.addEventListener !== "function") return;
  root.addEventListener("titan:account-changing", () => balayer(root.titanAccountTransition?.owner));
  root.addEventListener("titan:account-changed", () => balayer(root.state?.user?.id));
})(typeof window === "undefined" ? globalThis : window);
