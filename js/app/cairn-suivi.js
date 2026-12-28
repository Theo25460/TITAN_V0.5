/* TITAN · Ce que le cairn reçoit du journal (F15) : les séances où la mesure choisie est notée, le mot gagné, et le chiffre seulement si quelqu'un peut le
   lire. Aucune file à part : le journal du compte est comparé à ce que le serveur a déjà (js/core/cairn.js, suivi), et ce qui manque part. Une séance
   faite hors ligne pose donc sa pierre quand le serveur l'a reçue, et un double envoi ne pose rien de plus.
   Demandé par la page du cairn, et par js/app/shell-nav.js après une séance confirmée, pour un compte qui a choisi sa mesure. */
(function (root) {
  "use strict";
  const CLE = "titan_cairn_v1:";
  const contexte = () => ({ owner: root.state?.user?.id || null, client: root.titanClient || null, epoch: root.titanAccountTransition?.epoch });
  const courant = (j) => { const c = contexte(); return Boolean(j?.owner && j.client) && !String(j.owner).startsWith("guest_") && !root.titanAccountTransition?.active && j.owner === c.owner && j.client === c.client && j.epoch === c.epoch; };
  async function rpc(nom, params, j) {
    const { data, error: refus } = await j.client.auth.getSession(), session = data?.session;
    if (refus || !session?.access_token || session.user?.id !== j.owner || !courant(j)) return null;
    const r = await j.client.rpc(nom, params).setHeader("Authorization", `Bearer ${session.access_token}`);
    if (r.error) throw r.error;
    return courant(j) ? r.data : null;
  }
  /** Le journal de cet appareil remonte jusqu'à cet instant : sans cela, aucun nouveau mot ne se calcule. */
  const couvre = (t) => root.TitanHistoryWindow?.covers?.(root.titanHistoryCoverageOf?.(root.state?.user?.id || ""), t) !== false;
  const suivi = (vue) => root.TitanCairn.suivi(vue, root.state?.history || [], { couvre });

  /** Cet appareil retient, pour ce compte, jusqu'à quel jour une séance peut encore poser sa pierre : les autres pages ne demandent rien sans cela. */
  function retenir(vue) {
    const id = root.state?.user?.id, c = vue?.cairn;
    if (!id) return;
    try {
      if (c?.mine) root.localStorage.setItem(CLE + id, new Date(Date.parse(c.endsOn) + (root.TitanCairn.REGLES.retardJours + 1) * 86400000).toISOString().slice(0, 10));
      else root.localStorage.removeItem(CLE + id);
    } catch { /* sans stockage, la pierre se pose à la prochaine visite du cairn */ }
  }

  let vol = null, refuse = "";
  /** Envoie ce que le serveur ne sait pas encore. Rend sa réponse, la vue à jour, ou null : rien à dire, hors ligne, ou refusé. Un envoi que le serveur
      n'a pas pris ne repart pas à l'identique. */
  function envoyer(vue) {
    const j = contexte(), e = courant(j) && root.navigator.onLine ? suivi(vue)?.envoi : null, corps = e ? `${j.owner}:${JSON.stringify(e)}` : "";
    if (!e || corps === refuse) return vol || Promise.resolve(null);
    return (vol ||= (async () => {
      try {
        const neuve = await rpc("titan_cairn_note_v1", { p: e }, j);
        if (neuve) { refuse = corps; retenir(neuve); }
        return neuve;
      } catch (x) {
        if (x?.code) refuse = corps;
        return null;
      } finally { vol = null; }
    })());
  }

  let attente = 0;
  /** Une séance vient d'être confirmée, sur n'importe quelle page. Plusieurs à la suite n'envoient qu'une fois. */
  function apresSeance() {
    clearTimeout(attente);
    attente = setTimeout(async () => {
      const j = contexte();
      if (!courant(j) || !root.navigator.onLine) return;
      try { const vue = await rpc("titan_cairn_v1", {}, j); if (vue) { retenir(vue); await envoyer(vue); } } catch { /* la prochaine visite du cairn s'en charge */ }
    }, 1500);
  }
  root.TitanCairnSuivi = { suivi, envoyer, retenir, apresSeance, oublier: () => { vol = null; refuse = ""; clearTimeout(attente); } };
})(window);
