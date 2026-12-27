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
  function gardee() {
    try { const v = JSON.parse(sessionStorage.getItem(CLE) || "null"); return v?.compte === contexte().owner && Date.now() - v.le < FRAICHE && v.le <= Date.now() ? v : null; } catch { return null; }
  }
  const memoire = () => gardee()?.vue || null;
  const retenir = (compte, vue, le = Date.now()) => { try { sessionStorage.setItem(CLE, JSON.stringify({ compte, le, vue })); } catch { /* sans mémoire, la page suivante relira */ } return vue; };
  /** Une invitation reçue compte dans ce qui attend, comme ce que la Cordée attend (N8). undefined : son drapeau n'était pas ouvert, la
      lecture n'a donc pas été faite et se fera s'il s'ouvre. */
  const avec = ({ moments, attend }, { duo, cordee }) => ({ moments, attend: attend + (duo?.status === "pending" && duo.role === "invitee" ? 1 : 0) + compter(cordee),
    ...(duo === undefined ? { sansDuo: true } : {}), ...(cordee === undefined ? { sansCordee: true } : {}) });
  const compter = (r) => ["invites", "outings", "proposals", "defis", "shapes"].reduce((n, k) => n + (Array.isArray(r?.[k]) ? r[k].length : 0), 0);
  /** La vue entière, telle que le serveur l'a donnée à une page. */
  function poser(vue, duo = undefined, cordee = undefined) {
    const c = contexte();
    return visiteur(c) || !vue ? null : retenir(c.owner, avec(garder(vue), { duo, cordee }));
  }
  const drapeau = (nom) => root.titanFlags?.enabled?.(nom, false) === true, duoOuvert = () => drapeau("screens.buddy"), cordeeOuverte = () => drapeau("screens.cordee_commune");
  /** Ce qu'il reste à lire d'une mémoire faite avant l'arrivée d'un drapeau. */
  const manque = (v) => ({ duo: Boolean(v.sansDuo) && duoOuvert(), cordee: Boolean(v.sansCordee) && cordeeOuverte() });
  let vol = null;
  /** Les drapeaux du compte arrivent parfois après la vue d'ensemble : le duo ou la Cordée, restés sans lecture, se lisent alors seuls, une fois.
      @returns {Promise<null | { moments: any[], attend: number, sansDuo?: boolean, sansCordee?: boolean }>} null : visiteur, hors ligne, ou le serveur n'a pas répondu. */
  function lire() {
    const j = contexte();
    if (!courant(j) || !j.client || !navigator.onLine) return Promise.resolve(null);
    const deja = memoire();
    if (deja && !manque(deja).duo && !manque(deja).cordee) return Promise.resolve(deja);
    if (vol && courant(vol.j)) return vol.promesse;
    const tour = vol = { j, promesse: null };
    const appel = (async () => {
      const { data: auth, error: refus } = await j.client.auth.getSession(), session = auth?.session;
      if (refus || !session?.access_token || session.user?.id !== j.owner || !courant(j)) return null;
      const demander = (nom) => j.client.rpc(nom, {}).setHeader("Authorization", `Bearer ${session.access_token}`);
      // Le duo a sa propre lecture, que l'ancien Accueil faisait déjà. Sans réponse, elle ne change rien au reste.
      const seule = async (oui, nom) => { if (!oui) return undefined; try { const r = await demander(nom); return r?.error ? null : r?.data ?? null; } catch { return null; } };
      const lireDuo = () => seule(duoOuvert(), "titan_buddy_v1"), lireCordee = () => seule(cordeeOuverte(), "titan_waiting_v1");
      if (deja) {
        const m = manque(deja), [duo, cordee] = await Promise.all([m.duo ? lireDuo() : undefined, m.cordee ? lireCordee() : undefined]), g = courant(j) ? gardee() : null;
        if (!g) return null;
        const suite = avec(g.vue, { duo: g.vue.sansDuo ? duo : null, cordee: g.vue.sansCordee ? cordee : null });
        return retenir(j.owner, suite, g.le);
      }
      let [{ data, error }, duo, cordee] = await Promise.all([demander("titan_social_overview"), lireDuo(), lireCordee()]);
      if (error || !courant(j) || data?.me?.id !== j.owner) return null;
      if (duo === undefined) duo = await lireDuo();
      if (cordee === undefined) cordee = await lireCordee();
      return courant(j) ? poser(data, duo, cordee) : null;
    })().catch(() => null);
    tour.promesse = Promise.race([appel, new Promise((ok) => root.setTimeout(() => ok(null), PATIENCE))]).then((v) => v || (deja && courant(j) ? deja : null)).finally(() => { if (vol === tour) vol = null; });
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
