/* TITAN · Les tracés que des amis ont choisi de montrer (mission F41) : demander, garder le temps de la page, dessiner, retirer. Demandé quand le drapeau
   « screens.traces_amis » est ouvert, avec js/core/trace-amis.js et css/titan/trace-amis.css.
     lire(ids)      → { partage: dessin }, pour les partages montrés. Vingt par demande, chacun une fois ; relu après cinq minutes : un tracé retiré s'en va ;
     connu(id)      → ce qui est déjà lu, sans rien demander : un dessin, null s'il n'y en a pas, undefined si on ne sait pas encore ;
     apercu(seance) → { cache, entier, reelKm, reelMin } : le dessin exact que les amis verraient, départ caché ou non, avec les chiffres que les mots diront ; ou null ;
     retirer(id)    → par son auteur ; vrai si un tracé est parti ;
     dessin(d, { nom }) → le <svg>, toujours aux mêmes proportions : la place peut être gardée avant la réponse.
   Rien ne s'écrit sur l'appareil. Un serveur sans la migration, une panne ou une absence de réseau : pas de tracé, et le reste ne change pas. */
(function (root) {
  "use strict";
  const T = root.TitanTraceAmis, FRAIS = 5 * 60_000, UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const LARGE = 1700, HAUT = 1060; // la boîte du dessin : 1 000 au plus de côté, et de l'air autour
  let absent = false, compte = null, vus = new Map(), vols = new Map(); // partage → { d, t } ; partage → la demande en cours
  const contexte = () => ({ owner: root.state?.user?.id || null, client: root.titanClient || null, epoch: root.titanAccountTransition?.epoch });
  const courant = (j) => { const c = contexte(); return Boolean(j.owner && j.client) && !String(j.owner).startsWith("guest_") && !root.titanAccountTransition?.active && j.owner === c.owner && j.client === c.client && j.epoch === c.epoch; };
  const ouverte = () => !absent && root.titanFlags?.enabled?.("screens.traces_amis", false) === true;
  const manque = (e) => e?.code === "PGRST202" || /Could not find/.test(String(e?.message || ""));

  async function rpc(nom, params) {
    const j = contexte();
    if (!courant(j) || !root.navigator.onLine) throw new Error("TRACE_OFFLINE");
    const { data, error: refus } = await j.client.auth.getSession(), session = data?.session;
    if (refus || !session?.access_token || session.user?.id !== j.owner || !courant(j)) throw new Error("TRACE_SESSION");
    const r = await j.client.rpc(nom, params).setHeader("Authorization", `Bearer ${session.access_token}`);
    if (!courant(j)) throw new Error("TRACE_SESSION");
    if (r.error) { if (manque(r.error)) absent = true; throw r.error; }
    return r.data;
  }
  /** Ce qui est gardé appartient à un seul compte. */
  function pour() {
    const moi = contexte().owner;
    if (moi !== compte) { compte = moi; vus = new Map(); vols = new Map(); }
    return { vus, vols };
  }

  async function lire(ids) {
    const mien = pour(), voulus = [...new Set((Array.isArray(ids) ? ids : []).filter((id) => UUID.test(String(id || ""))))];
    if (!ouverte()) return {};
    const manquants = voulus.filter((id) => !mien.vols.has(id) && !(mien.vus.has(id) && Date.now() - mien.vus.get(id).t < FRAIS));
    for (let i = 0; i < manquants.length; i += T.BORNES.page) {
      const lot = manquants.slice(i, i + T.BORNES.page);
      const vol = rpc("titan_moment_traces_v1", { p_ids: lot }).then((r) => { const lus = T.lire(r); for (const id of lot) mien.vus.set(id, { d: lus[id] || null, t: Date.now() }); }, () => {})
        .then(() => { for (const id of lot) mien.vols.delete(id); });
      for (const id of lot) mien.vols.set(id, vol);
    }
    await Promise.all(voulus.map((id) => mien.vols.get(id)));
    if (pour().vus !== mien.vus) return {};
    return Object.fromEntries(voulus.map((id) => [id, mien.vus.get(id)?.d]).filter(([, d]) => d));
  }
  const connu = (id) => pour().vus.get(id)?.d;
  async function apercu(seance) {
    if (!ouverte() || !UUID.test(String(seance || ""))) return null;
    try { return T.apercu(await rpc("titan_moment_trace_preview_v1", { p_log_id: seance })); } catch { return null; }
  }
  async function retirer(id) {
    const { vus: miens } = pour(), parti = (await rpc("titan_moment_trace_remove_v1", { p_moment: id })) === true;
    miens.set(id, { d: null, t: Date.now() });
    return parti;
  }

  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  function dessin(d, { nom = "" } = {}) {
    const bon = T.valide(d);
    if (!bon) return "";
    return `<svg class="tr-amis" viewBox="${Math.round((bon.w - LARGE) / 2)} ${Math.round((bon.h - HAUT) / 2)} ${LARGE} ${HAUT}" role="img" aria-label="${esc(nom)}"><path d="${T.chemin(bon)}"/></svg>`;
  }
  root.TitanTracesAmis = { ouverte, lire, connu, apercu, retirer, dessin };
})(window);
