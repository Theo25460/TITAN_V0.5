/* TITAN · Une lecture de la vue d'ensemble de la Communauté (HUMAN DESIGN III, lot L4) : la nouvelle d'un ami sur l'Accueil et le point
   de la cloche viennent du même appel. Elle est gardée cinq minutes dans cet onglet, pour ce compte seulement ; un geste fait dans la
   Communauté, qui lit toujours la sienne, l'oublie. Rien n'est gardé d'une réponse qui arrive après un changement de compte. */
(function (root) {
  "use strict";
  const CLE = "titan_cercle_v1", FRAICHE = 5 * 60000, PATIENCE = 12000;
  const contexte = () => ({ owner: root.state?.user?.id || null, client: root.titanClient || null, epoch: root.titanAccountTransition?.epoch });
  const visiteur = (c) => !c.owner || String(c.owner).startsWith("guest_");
  const courant = (j) => { const c = contexte(); return Boolean(j) && !root.titanAccountTransition?.active && !visiteur(c) && j.owner === c.owner && j.client === c.client && j.epoch === c.epoch; };
  /** Ce qu'un écran en montre, et rien d'autre : ni les codes, ni les messages, ni les défis ne restent dans l'onglet. */
  const garder = (vue) => ({
    moments: (Array.isArray(vue?.moments) ? vue.moments : []).slice(0, 12).map((m) => ({ id: m.id, mine: m.mine === true, cheered: m.cheered === true, title: m.title, detail: m.detail, sport: m.sport, created_at: m.created_at, author: { id: m.author?.id, name: m.author?.name, avatar: m.author?.avatar } })),
    attend: (Array.isArray(vue?.requests_in) ? vue.requests_in.length : 0) + (Array.isArray(vue?.challenges) ? vue.challenges : []).filter((c) => c?.my_status === "invited" && c.status !== "ended").length,
  });
  const oublier = () => { try { sessionStorage.removeItem(CLE); } catch { /* rien n'était gardé */ } };
  function memoire() {
    try { const v = JSON.parse(sessionStorage.getItem(CLE) || "null"); return v?.compte === contexte().owner && Date.now() - v.le < FRAICHE && v.le <= Date.now() ? v.vue : null; } catch { return null; }
  }
  /** La vue entière, telle que le serveur l'a donnée à une page. */
  function poser(vue, duo = null) {
    const c = contexte();
    if (visiteur(c) || !vue) return null;
    const v = garder(vue);
    if (duo?.status === "pending" && duo.role === "invitee") v.attend++;
    try { sessionStorage.setItem(CLE, JSON.stringify({ compte: c.owner, le: Date.now(), vue: v })); } catch { /* sans mémoire, la page suivante relira */ }
    return v;
  }
  let vol = null;
  /** @returns {Promise<null | { moments: any[], attend: number }>} null : visiteur, hors ligne, ou le serveur n'a pas répondu. */
  function lire() {
    const j = contexte();
    if (!courant(j) || !j.client || !navigator.onLine) return Promise.resolve(null);
    const gardee = memoire();
    if (gardee) return Promise.resolve(gardee);
    if (vol && courant(vol.j)) return vol.promesse;
    const tour = vol = { j, promesse: null };
    const appel = (async () => {
      const { data: auth, error: refus } = await j.client.auth.getSession(), session = auth?.session;
      if (refus || !session?.access_token || session.user?.id !== j.owner || !courant(j)) return null;
      const demander = (nom) => j.client.rpc(nom, {}).setHeader("Authorization", `Bearer ${session.access_token}`);
      // Le duo a sa propre lecture, que l'ancien Accueil faisait déjà. Sans réponse, elle ne change rien au reste.
      const [{ data, error }, duo] = await Promise.all([demander("titan_social_overview"), root.titanFlags?.enabled?.("screens.buddy", false) === true ? Promise.resolve(demander("titan_buddy_v1")).then((r) => (r?.error ? null : r?.data), () => null) : null]);
      return error || !courant(j) || data?.me?.id !== j.owner ? null : poser(data, duo);
    })().catch(() => null);
    tour.promesse = Promise.race([appel, new Promise((ok) => root.setTimeout(() => ok(null), PATIENCE))]).finally(() => { if (vol === tour) vol = null; });
    return tour.promesse;
  }
  /** « Bravo » sur un partage : la même écriture que la Communauté, qui bascule. D'ici, un bravo se donne et ne se retire jamais : s'il
      l'était déjà, donné ailleurs entre-temps, il est rendu aussitôt. @returns {Promise<boolean>} */
  async function feliciter(id) {
    const j = contexte();
    if (!courant(j)) return false;
    try {
      const { data: auth } = await j.client.auth.getSession(), session = auth?.session;
      if (!session?.access_token || session.user?.id !== j.owner || !courant(j)) return false;
      const basculer = () => j.client.rpc("titan_moment_cheer", { p_id: id }).setHeader("Authorization", `Bearer ${session.access_token}`);
      let { data, error } = await basculer();
      if (!error && data?.cheered === false) ({ data, error } = await basculer());
      if (error || !courant(j)) return false;
      const v = memoire(), m = v?.moments.find((x) => x.id === id);
      if (m) { m.cheered = data?.cheered === true; try { sessionStorage.setItem(CLE, JSON.stringify({ compte: j.owner, le: Date.now(), vue: v })); } catch { /* la page suivante relira */ } }
      return data?.cheered === true;
    } catch { return false; }
  }
  root.TitanCercle = { lire, poser, oublier, feliciter, garder };
  if (typeof module !== "undefined") module.exports = root.TitanCercle;
  if (typeof document === "undefined") return;
  root.addEventListener("titan:account-changing", oublier);
})(typeof window === "undefined" ? globalThis : window);
