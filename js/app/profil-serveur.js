/* TITAN · Ce que le serveur garde du Profil (L7) : la carte publique, le titre porté, la vitrine, les titres gagnés, l'insigne Pionnier.
   Cinq lectures à l'ouverture, jamais une de plus. Chaque lecture et chaque écriture reste liée au compte, au client et à l'époque qui
   l'ont demandée : un changement de compte en cours de route annule le résultat. Aucun texte ici ; les écrans écoutent
   « titan:profil-serveur » et se redessinent. */
(function (root) {
  "use strict";
  const guest = () => root.TitanData.isGuest();
  const vierge = () => ({ carte: null, carteAbsente: false, carteEnPanne: false, vitrineEnPanne: false, titres: null, porte: null, vitrine: null, pionnier: null, lu: false });
  let etat = vierge();
  let contexte = null;
  let lecture = null;
  /** Une écriture à la fois par sujet : { carte, porte, vitrine }. */
  let travaux = {};
  const annoncer = () => root.dispatchEvent(new CustomEvent("titan:profil-serveur"));

  const contexteServeur = () => ({ owner: root.state?.user?.id, client: root.titanClient, epoch: root.titanAccountTransition?.epoch });
  const memeContexte = (a, b) => a && b && a.owner === b.owner && a.client === b.client && a.epoch === b.epoch;
  const courant = (job) => Boolean(job && job.contexte === contexte && memeContexte(job.contexte, contexteServeur()) && !root.titanAccountTransition?.active && !guest());
  /** Vrai si ce que l'écran montre appartient encore à la personne connectée. */
  const encore = (c = contexte) => courant({ contexte: c });

  function vider() {
    contexte = null; lecture = null; travaux = {}; etat = vierge();
  }
  function suivreCompte() {
    const suivant = contexteServeur();
    if (memeContexte(contexte, suivant)) return;
    vider();
    contexte = suivant;
  }

  async function lireSession(job) {
    const { data, error } = await job.contexte.client.auth.getSession();
    if (!courant(job)) throw new Error("PROFILE_READ_CONTEXT_CHANGED");
    const session = data?.session;
    if (error || !session?.access_token || session.user?.id !== job.contexte.owner) throw new Error("PROFILE_READ_SESSION_CHANGED");
    return session;
  }
  const avant = (p, ms = 8000) => {
    let minuterie;
    return Promise.race([p, new Promise((_, non) => { minuterie = setTimeout(() => non(new Error("timeout")), ms); })]).finally(() => clearTimeout(minuterie));
  };
  const absente = (e) => e?.code === "PGRST202" || /Could not find/.test(e?.message || "");
  const nommes = (liste) => (Array.isArray(liste) ? liste : []).filter((x) => x && typeof x.key === "string").map((x) => ({ key: x.key, label: x.label || null }));

  /** encore une fois : seulement à la demande de la personne ou au retour du réseau. Une panne ne redemande rien d'elle-même : l'écran, qui se
      redessine à chaque annonce, appelle cette fonction à chaque fois. */
  async function lire(encoreUneFois = false) {
    suivreCompte();
    if (lecture || ((etat.lu || etat.carte || etat.carteAbsente) && !encoreUneFois) || guest() || !root.titanClient || !navigator.onLine || root.titanAccountTransition?.active) return;
    const job = { contexte };
    lecture = job;
    try {
      const session = await lireSession(job);
      const rpc = (nom) => avant(job.contexte.client.rpc(nom).setHeader("Authorization", `Bearer ${session.access_token}`));
      const [carte, titres] = await Promise.allSettled([rpc("titan_public_card_settings"), rpc("titan_expedition_titles")]);
      if (!courant(job)) return;
      // La bibliothèque peut changer de session sans l'annoncer pendant qu'une lecture attend.
      await lireSession(job);
      const panne = carte.status === "fulfilled" ? carte.value.error : carte.reason;
      if (!panne && carte.value.data) etat.carte = carte.value.data;
      else if (absente(panne)) etat.carteAbsente = true;
      etat.carteEnPanne = !etat.carte && !etat.carteAbsente;
      if (titres.status === "fulfilled" && !titres.value.error && Array.isArray(titres.value.data)) etat.titres = titres.value.data;
      // Trois lectures facultatives : un serveur plus ancien ne les a pas, l'écran s'en passe.
      const ensuite = async (nom, garder) => {
        try {
          const r = await rpc(nom);
          if (!courant(job)) return;
          await lireSession(job);
          if (courant(job) && !r.error) garder(r.data);
          return r.error;
        } catch (e) { return e; }
      };
      await ensuite("titan_displayed_title", (d) => { if (d && typeof d === "object") etat.porte = { key: d.key || null, label: d.label || null }; });
      const sansVitrine = await ensuite("titan_showcase_v1", (d) => { if (Array.isArray(d)) etat.vitrine = nommes(d); });
      if (courant(job)) etat.vitrineEnPanne = Boolean(sansVitrine) && !etat.vitrine && !absente(sansVitrine);
      await ensuite("titan_pioneer_v1", (d) => { if (d && typeof d === "object") etat.pionnier = { cohort: d.granted === true ? String(d.cohort || "").slice(0, 40) : null }; });
    } catch {
      if (courant(job)) { etat.carteEnPanne = true; etat.vitrineEnPanne = !etat.vitrine; }
    } finally {
      // La fin d'un ancien compte ne libère pas les lectures du suivant et ne redessine pas son écran.
      if (lecture === job) {
        lecture = null;
        if (courant(job)) { etat.lu = true; annoncer(); }
      }
    }
  }
  const relire = () => { if (etat.carteEnPanne || etat.vitrineEnPanne) { etat.carteEnPanne = etat.vitrineEnPanne = etat.lu = false; annoncer(); } return lire(true); };

  /** Une écriture confirmée par le serveur. Rend vrai si elle est faite, faux si le compte a changé, lève l'erreur du serveur sinon. */
  async function ecrire(sujet, nom, parametres, garder) {
    if (travaux[sujet] || !encore()) return false;
    const job = { contexte };
    travaux[sujet] = job;
    const tient = () => travaux[sujet] === job && courant(job);
    annoncer();
    try {
      const session = await lireSession(job);
      if (!tient()) return false;
      const { data, error } = await job.contexte.client.rpc(nom, parametres).setHeader("Authorization", `Bearer ${session.access_token}`);
      if (!tient()) return false;
      if (error) throw error;
      await lireSession(job);
      if (!tient()) return false;
      garder(data);
      return true;
    } catch (error) {
      if (tient()) throw error;
      return false;
    } finally {
      // La réponse d'un ancien compte ne libère pas l'écriture du suivant.
      if (travaux[sujet] === job) { const la = courant(job); delete travaux[sujet]; if (la) annoncer(); }
    }
  }
  const occupe = (...sujets) => sujets.some((s) => Boolean(travaux[s]));
  /** @param {{ active?: boolean | null, montre?: Record<string, boolean> | null, nouveauLien?: boolean }} v */
  function carte({ active = null, montre = null, nouveauLien = false }) {
    if (!etat.carte) return Promise.resolve(false);
    return ecrire("carte", "titan_public_card_save", { p_enabled: active, p_show: { ...(montre || {}) }, p_new_link: nouveauLien }, (data) => {
      if (!data) throw new Error("PUBLIC_CARD_EMPTY_RESPONSE");
      etat.carte = data;
      root.TitanCard?.resetLink?.();
    });
  }
  function porter(key) {
    if (!etat.porte || occupe("carte")) return Promise.resolve(false);
    return ecrire("porte", "titan_set_displayed_title", { p_key: key || null }, (data) => { etat.porte = { key: data?.key || null, label: data?.label || null }; });
  }
  /** Trois insignes au plus ; en toucher un l'ajoute ou le retire. */
  function vitrine(key) {
    if (!etat.vitrine || occupe("porte", "carte")) return Promise.resolve(false);
    const cles = etat.vitrine.map((x) => x.key);
    const suite = cles.includes(key) ? cles.filter((k) => k !== key) : [...cles, key].slice(0, 3);
    return ecrire("vitrine", "titan_set_showcase_v1", { p_keys: suite }, (data) => { etat.vitrine = nommes(data); });
  }

  root.addEventListener("titan:account-changing", vider);
  root.addEventListener("online", () => { if (etat.carteEnPanne || etat.vitrineEnPanne) void relire(); });
  root.TitanProfilServeur = { etat: () => etat, contexte: () => contexte, encore, occupe, lire, relire, carte, porter, vitrine, absente };
})(window);
