/* TITAN · L'aventure démarre toute seule (décision D3). L'appel « start » existant (La vallée de l'Aube, route « rhythm ») part une
   fois, au premier de ces deux moments : avant l'envoi de la première séance, ou à la première ouverture de l'onglet Aventure.
   Rien ici ne décide d'un gain : le serveur (ou, sans compte, js/renaissance-engine.js) garde ses règles. Un départ manqué ne retient
   jamais une séance : il est noté, puis refait à l'envoi suivant ou à l'ouverture de l'onglet. */
(function (root) {
  "use strict";
  const CLE = "titan_depart_v1";
  const ATTENTE = 6000;
  const A = () => root.TitanAdventure;
  const owner = () => root.state?.user?.id || null;
  const invite = (id) => String(id || "").startsWith("guest_");
  const lire = (cle) => { try { return JSON.parse(root.localStorage.getItem(cle) || "null"); } catch { return null; } };
  const marque = (id) => (id ? lire(`${CLE}:${id}`)?.etat || "" : "");
  let ecrite = 0; // l'heure de la dernière note de cet onglet : elle la distingue de celle d'un autre
  const noter = (id, etat) => { ecrite = Date.now(); try { root.localStorage.setItem(`${CLE}:${id}`, JSON.stringify({ etat, le: ecrite })); } catch { /* le serveur reste la seule preuve */ } };
  /** L'Atlas a pris la place (N6) : l'ancienne Aventure ne démarre plus. Si le serveur ne connaît pas encore l'Atlas, elle démarre comme avant. */
  const atlas = () => root.titanFlags?.enabled?.("screens.atlas", false) === true && (!root.TitanAtlasEtat || root.TitanAtlasEtat.ouvert());
  /** Le village aussi (« screens.village ») : l'ancienne Aventure reste telle quelle, sans départ. */
  const village = () => root.titanFlags?.enabled?.("screens.village", false) === true;
  const lance = (s) => (s?.campaigns || []).some((c) => c.chapter > 0);
  let vol = null;

  /** Le relevé du compte ouvert, ou rien : jamais celui d'un autre. Un relevé gardé sur l'appareil peut être ancien : il ne suffit pas. */
  const releve = (id) => { const s = A()?.snapshot; return s && s.owner === id && (invite(id) || A().status === "ready") ? s : null; };

  /** Le navigateur donne parfois le tour avant la note de l'onglet qui vient de partir (quelques millisecondes). Une note « à refaire »
      venue d'ailleurs laisse donc à la suivante le temps d'arriver, un quart de seconde au plus. Rien ne vient : l'autre a échoué. */
  async function laisserArriver(id) {
    for (let i = 0; i < 10; i++) {
      const note = lire(`${CLE}:${id}`);
      if (note?.etat !== "a-refaire" || note.le === ecrite) return;
      await new Promise((suite) => { setTimeout(suite, 25); });
    }
  }

  /** envoi : une séance attend. Un compte qui a déjà une histoire ne démarre alors pas : ce sera à l'ouverture de l'onglet. */
  async function partir(id, envoi) {
    if (!A() || owner() !== id) return "indisponible";
    let s = releve(id);
    if (s && lance(s)) { noter(id, "fait"); return "deja"; }
    await laisserArriver(id);
    if (owner() !== id) return "indisponible";
    s = releve(id);
    // Un autre onglet vient de partir, ou rien de frais ici : on relit avant de décider.
    const ailleurs = marque(id) === "fait";
    if (!s || ailleurs) { await A().refresh({ force: ailleurs }); s = releve(id); }
    if (owner() !== id) return "indisponible";
    if (!s) { noter(id, "a-refaire"); return "echec"; }
    if (lance(s)) { noter(id, "fait"); return "deja"; }
    if (envoi && !invite(id) && marque(id) !== "a-refaire" && (s.level > 1 || s.xp > 0)) return "plus-tard";
    // Noté avant l'appel : une page fermée pendant l'attente ne perd pas le départ.
    noter(id, "a-refaire");
    try {
      await A().action("start", { world: "aube", route: "rhythm" });
    } catch (e) {
      // Parti au même moment sur un autre appareil : le relevé suivant le dit. Pour tout autre échec, relire n'apprend rien : si le
      // départ est bien arrivé sans sa réponse, l'essai suivant tombe sur ce même conflit.
      if (e?.message !== "ADVENTURE_CONFLICT") return "echec";
      if (owner() === id) await A().refresh({ force: true });
      if (owner() !== id || !lance(releve(id))) return "echec";
    }
    noter(id, "fait");
    return "parti";
  }
  /** Un seul départ à la fois pour un compte, tous onglets confondus ; jamais d'erreur vers l'appelant. */
  function demander(id, envoi = false) {
    if (!id) return Promise.resolve("indisponible");
    if (atlas()) return Promise.resolve("atlas");
    if (village()) return Promise.resolve("village");
    if (vol?.id === id) return vol.promesse;
    const locks = root.navigator?.locks, faire = () => partir(id, envoi);
    const promesse = Promise.resolve(locks ? locks.request(`titan-depart:${id}`, faire) : faire()).catch(() => "echec").finally(() => { if (vol?.promesse === promesse) vol = null; });
    vol = { id, promesse };
    return promesse;
  }
  /** Avant l'envoi de la première séance : rend la main au plus tard après six secondes. */
  async function avant(id) {
    const m = marque(id);
    if (!id || m === "fait") return "deja";
    const connues = (root.state?.history || []).some((l) => !l.archived_at && (invite(id) || !["pending", "failed", "error", "local"].includes(l.syncStatus)));
    if (m !== "a-refaire" && connues) return "plus-tard";
    return Promise.race([demander(id, true), new Promise((suite) => { setTimeout(() => suite("lent"), ATTENTE); })]);
  }

  /* Une balise allumée sans compte se rallume sur le serveur après la reprise des séances : son moment ne se rejoue pas. */
  function dejaVue(monde, chapitre) {
    const id = owner();
    if (!id || invite(id)) return false;
    try {
      const appareil = root.localStorage.getItem("titan_guest_device_id_v1"), reprise = lire("titan_guest_imported_v1");
      const s = appareil && lire(`titan_adventure_v1:${appareil}`);
      return Boolean(reprise?.account === id && s?.owner === appareil && (s.rewards || []).some((r) => r.world === monde && r.chapter === chapitre));
    } catch { return false; }
  }

  root.TitanDepart = { avant, ouverture: (id) => demander(id), dejaVue };
  if (typeof module !== "undefined") module.exports = root.TitanDepart;
})(typeof window === "undefined" ? globalThis : window);
