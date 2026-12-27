/* TITAN · Un geste pour plusieurs sportifs (mission N9, offre Coach Ultra). Le serveur calcule chaque effet (titan_coach_series_v1) ; ici, les
   périodes proposées, ce que l'écran de vérification compte, et ce qui part. Rien ne part sans avoir été vérifié : l'envoi rend au serveur la
   clé de ce que le coach a lu, sportif par sportif. Aucun texte, aucun appel, aucun droit. Les jours sont ceux de la personne qui lit. */
(function (root) {
  "use strict";
  const F = () => root.TitanFormat, T = () => root.TitanCoachTableau;
  const liste = (v) => (Array.isArray(v) ? v : []);
  /** Les limites du serveur : soixante sportifs, sept séances. */
  const MAX = 60, SEANCES = 7, SUITE = 84;
  const ECARTS = [-7, -2, -1, 1, 2, 3, 7, 14], PARTS = [10, 20, 30, 40, 50], PERIODES = ["cette", "prochaine", "suite"];
  const plus = (jour, n) => F().dateKey(F().addDays(T().midi(jour), n));

  /** Les séances visées : ce qui reste de cette semaine, la semaine prochaine, ou tout ce qui suit. Jamais un jour passé. */
  function periode(quelle, now = new Date()) {
    const today = F().dateKey(now), lundi = F().dateKey(F().weekStart(now));
    if (quelle === "prochaine") return { from: plus(lundi, 7), to: plus(lundi, 13) };
    return { from: today, to: quelle === "suite" ? plus(today, SUITE) : plus(lundi, 6) };
  }

  /** Ce que fait une ligne : elle change, attend sa réponse, s'ajoute, se retire, part ; ou reste comme avant (« garde ») ; ou le coach l'a laissée. */
  const GENRES = { updated: "change", change_proposed: "attend", created: "nouvelle", cancelled: "retire", message: "message", program: "version", skipped: "laisse" };
  const genre = (effet) => GENRES[effet] || "garde";
  const agit = (e) => Boolean(GENRES[e?.effect]) && e.effect !== "skipped";
  /** Une séance que le coach peut encore laisser de côté, ou reprendre. */
  const decochable = (e) => ["change", "attend", "nouvelle", "retire", "laisse"].includes(genre(e?.effect));
  /** Chez un sportif, ce qui tomberait un jour où il a déjà une séance : les références à laisser de côté d'un seul geste. */
  const prises = (r) => (r?.error ? [] : liste(r?.effects).filter((e) => e.clash && agit(e) && decochable(e)).map((e) => e.ref));
  /** Les champs qui changent : { quoi, avant, apres }. Une séance ajoutée n'a pas d'avant. */
  function ecarts(e) {
    const a = e?.before, b = e?.after;
    if (!a || !b) return [];
    return ["title", "sport", "planned_date", "instructions"].filter((k) => b[k] !== undefined && String(a[k] ?? "") !== String(b[k] ?? "")).map((k) => ({ quoi: k, avant: a[k] ?? "", apres: b[k] ?? "" }));
  }

  /** Ce que la vérification dit en tête. ecartes : les sportifs que le coach a retirés. */
  function bilan(rows, ecartes = new Set()) {
    const n = { sportifs: 0, change: 0, attend: 0, nouvelle: 0, retire: 0, message: 0, garde: 0, laisse: 0, version: 0, prises: 0, erreurs: 0 };
    for (const r of liste(rows)) {
      if (ecartes.has(r.link_id)) continue;
      if (r.error) { n.erreurs++; continue; }
      const effets = liste(r.effects);
      if (effets.some(agit)) n.sportifs++;
      for (const e of effets) { n[genre(e.effect)]++; if (e.clash && agit(e)) n.prises++; }
    }
    return n;
  }
  /** Ce qui part : les sportifs dont quelque chose change, chacun avec la clé de ce qui a été lu. */
  function envoi(rows, ecartes = new Set()) {
    const partants = liste(rows).filter((r) => !r.error && !ecartes.has(r.link_id) && liste(r.effects).some(agit));
    return { links: partants.map((r) => r.link_id), keys: Object.fromEntries(partants.map((r) => [r.link_id, r.key])) };
  }
  /** Après l'envoi : qui l'a reçu, chez qui les faits ont changé entre-temps, et ce qui a échoué. */
  function resultat(rows) {
    const l = liste(rows);
    return { envoyes: l.filter((r) => r.status === "sent"), changes: l.filter((r) => r.error === "COACH_CONFLICT"), erreurs: l.filter((r) => r.error && r.error !== "COACH_CONFLICT"), rien: l.filter((r) => r.status === "nothing") };
  }

  /** « [nom] » dans un message devient le prénom de chacun. Sans prénom sûr, il s'efface avec l'espace d'avant : « Bonjour [nom], » devient « Bonjour, ». */
  const NOM = "[nom]";
  const nommer = (texte, nom) => { const dit = String(nom || "").trim(), t = String(texte || ""); return (dit ? t.replaceAll(NOM, dit) : t.replace(/[ \u00a0]*\[nom\]/g, "")).trim(); };
  /** Les séances préparées, dans l'ordre des jours, telles que le serveur les attend. */
  const preparer = (seances) => liste(seances).map(({ title, sport, planned_date, instructions }) => ({ title: String(title || "").trim(), sport, planned_date, instructions: String(instructions || "").replace(/\r\n/g, "\n") })).sort((a, b) => a.planned_date.localeCompare(b.planned_date));

  /** L'identifiant d'un envoi vit jusqu'à la réponse : les mêmes mots, pour les mêmes sportifs, gardent le même. Une réponse perdue se rejoue. */
  function registre() {
    const ops = new Map();
    return {
      pour(demande) { const cle = JSON.stringify(demande); if (!ops.has(cle)) ops.set(cle, root.crypto.randomUUID()); return ops.get(cle); },
      oublier(demande) { ops.delete(JSON.stringify(demande)); },
      vider() { ops.clear(); },
    };
  }

  const api = { MAX, SEANCES, ECARTS, PARTS, PERIODES, NOM, periode, genre, agit, decochable, prises, ecarts, bilan, envoi, resultat, nommer, preparer, registre };
  root.TitanCoachSerie = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
